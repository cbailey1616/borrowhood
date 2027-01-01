import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { randomUUID } from 'expo-crypto';
import useNavigationTask from './useNavigationTask';
import useRefreshOnRefocus from './useRefreshOnRefocus';
import api from '../services/api';
import { haptics } from '../utils/haptics';

const empty = { savedIds: new Set(), pendingIds: new Set(), listings: [], status: 'loading' };
// Home and Saved can both be mounted. Keep a single set of in-flight mutations
// per account, discarded as soon as the last view unmounts.
const sessions = new Map();

// A detail screen can be dismissed while its write is in flight. In that case
// the tab's focus read may have run before the write reached the server.
export function refreshSavedListings(userId) {
  return reload(sessions.get(userId));
}

function publish(session) {
  const snapshot = {
    userId: session.userId,
    status: session.status,
    savedIds: new Set(session.saved),
    pendingIds: new Set([...session.pending, ...session.uncertain]),
    listings: session.rows.filter(row => session.saved.has(row.id)),
  };
  session.listeners.forEach(notify => notify(snapshot));
}

async function reload(session) {
  if (!session?.listeners.size) return;
  if (session.pending.size) {
    session.needsRefresh = true;
    return;
  }
  const revision = ++session.revision;
  session.reloading = true;
  session.needsRefresh = false;
  // Keep the last confirmed hearts on screen while revalidating on focus.
  try {
    const rows = await api.getSavedListings();
    if (session.revision !== revision || !session.listeners.size) return;
    if (!Array.isArray(rows)) throw new Error('Invalid saved items response');
    session.saved = new Set(rows.map(row => row.id));
    session.rows = rows;
    for (const id of session.saved) session.undo.delete(id);
    session.status = 'ready';
  } catch {
    if (session.revision !== revision || !session.listeners.size) return;
    session.status = 'error';
  }
  session.reloading = false;
  session.uncertain.clear();
  publish(session);
}

// Announce the destination only for an intentional, confirmed save. The
// account session disappears on sign-out, and Undo never calls this helper.
export function showSavedLocation(userId, navigation, showToast, isCurrent) {
  const session = sessions.get(userId);
  if (!session || session.locationShown || !isCurrent()) return;
  session.locationShown = true;
  return showToast('Saved to My items', 'success', null, {
    label: 'View saved',
    onPress: () => {
      if (sessions.get(userId) === session && isCurrent()) {
        navigation.navigate('Main', { screen: 'MyItems', params: { openSaved: randomUUID() } });
      }
    },
  });
}

async function change(session, id, save, feedback, onSaved) {
  if (!session?.listeners.size || session.pending.has(id) || session.uncertain.has(id)) return;
  if (session.status !== 'ready') return reload(session);
  if (session.saved.has(id) === save) return;
  // A read that started before this gesture must never overwrite it.
  ++session.revision;
  if (session.reloading) session.needsRefresh = true;
  session.pending.add(id);
  session.undo.get(id)?.dismiss?.();
  session.undo.delete(id);
  if (save) session.saved.add(id);
  else session.saved.delete(id);
  publish(session);
  haptics.selection();
  try {
    if (save) await api.saveListing(id);
    else await api.unsaveListing(id);
  } catch {
    if (!session.listeners.size) return;
    // Roll back only this item. A dropped response can follow a successful
    // server write, so block another toggle on this ID until we recheck it.
    if (save) session.saved.delete(id);
    else session.saved.add(id);
    session.uncertain.add(id);
    session.needsRefresh = true;
    feedback.showError({ message: 'Couldn’t confirm that change. We’ll check your saved items before you try again.' });
  } finally {
    session.pending.delete(id);
    if (session.listeners.size) publish(session);
  }
  if (!session.listeners.size) return;
  if (!session.uncertain.has(id)) {
    if (save) {
      onSaved?.();
      // Hydrate a newly saved listing from the access-filtered list, never
      // from a cached feed preview.
      if (session.listViews && !session.rows.some(row => row.id === id)) session.needsRefresh = true;
    } else {
      const undo = () => {
        if (session.undo.get(id) !== undo) return;
        return change(session, id, true, feedback);
      };
      session.undo.set(id, undo);
      undo.dismiss = feedback.showToast('Removed from Saved', 'success', null, {
        label: 'Undo', onPress: undo,
        onDismiss: () => { if (session.undo.get(id) === undo) session.undo.delete(id); },
      });
    }
  }
  if (!session.pending.size && session.needsRefresh) await reload(session);
}

export default function useSavedListings(navigation, userId, feedback, { includeListings = false } = {}) {
  const startTask = useNavigationTask(navigation, userId);
  const [snapshot, setSnapshot] = useState(empty);
  const current = useRef(null);
  const refresh = useCallback(() => {
    if (current.current?.userId === userId) return reload(current.current);
  }, [userId]);

  useLayoutEffect(() => {
    if (!userId) return;
    const session = sessions.get(userId) || {
      userId, listeners: new Set(), listViews: 0, rows: [], saved: new Set(), pending: new Set(),
      uncertain: new Set(), undo: new Map(), status: 'loading', revision: 0,
    };
    sessions.set(userId, session);
    current.current = session;
    session.listeners.add(setSnapshot);
    if (includeListings) session.listViews++;
    publish(session);
    refresh();
    return () => {
      current.current = null;
      session.listeners.delete(setSnapshot);
      if (includeListings) session.listViews--;
      if (!session.listeners.size) {
        session.undo.clear();
        sessions.delete(userId);
      }
    };
  }, [userId, refresh, includeListings]);

  useRefreshOnRefocus(navigation, refresh);

  return {
    ...(snapshot.userId === userId ? snapshot : empty),
    refresh,
    toggle: id => {
      const isCurrent = startTask();
      return current.current?.userId === userId && change(current.current, id, !current.current.saved.has(id), feedback,
        () => showSavedLocation(userId, navigation, feedback.showToast, isCurrent));
    },
    remove: id => current.current?.userId === userId && change(current.current, id, false, feedback),
  };
}
