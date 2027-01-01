import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import api from '../services/api';
import { subscribeInboxChanges } from '../utils/inboxUpdates';

const EMPTY_COUNTS = { messages: 0, notifications: 0, actions: 0, total: 0 };
export const FeedUpdateContext = createContext(false);
export const FeedSeenContext = createContext(() => {});
const timestamp = value => new Date(value).getTime() || 0;

// Navigation and timer ticks can share reads, but a completed write or push
// must supersede a read started before it. Ignore replies from superseded work.
function loadLatest(slot, load, apply, force) {
  if (slot.current && !force) return slot.current;
  const request = load().then(value => {
    if (slot.current === request) apply(value);
  }).finally(() => {
    if (slot.current === request) slot.current = null;
  });
  slot.current = request;
  return request;
}

export default function useInboxBadges(userId) {
  const [badgeCounts, setBadgeCounts] = useState(EMPTY_COUNTS);
  const [feedState, setFeedState] = useState({ userId, seenAt: 0, latestAt: 0, ready: false });
  const mounted = useRef(false);
  const mainFocused = useRef(false);
  const countsRequest = useRef(null);
  const summaryRequest = useRef(null);
  const activeUser = useRef(userId);
  const seenAt = useRef(0);
  const saves = useRef(Promise.resolve());
  const loaded = useRef(Promise.resolve(null));
  const storageKey = `bh_feed_seen_${userId}`;

  useEffect(() => {
    activeUser.current = userId;
    seenAt.current = 0;
    setBadgeCounts(EMPTY_COUNTS);
    setFeedState({ userId, seenAt: 0, latestAt: 0, ready: false });
    let active = true;
    loaded.current = SecureStore.getItemAsync(storageKey).catch(() => null);
    loaded.current.then(value => {
      if (!active) return;
      seenAt.current = Math.max(seenAt.current, Number(value) || 0);
      setFeedState(state => ({ ...state, seenAt: seenAt.current, ready: true }));
    });
    return () => { active = false; };
  }, [userId, storageKey]);

  const markFeedSeen = useCallback(latestPostAt => {
    if (latestPostAt === undefined || activeUser.current !== userId) return;
    const value = timestamp(latestPostAt);
    seenAt.current = Math.max(seenAt.current, value);
    setFeedState(state => ({ ...state, seenAt: seenAt.current, latestAt: Math.max(state.latestAt, value) }));
    const savedValue = seenAt.current;
    const accountLoad = loaded.current;
    saves.current = saves.current.catch(() => {}).then(async () => {
      const storedValue = Number(await accountLoad) || 0;
      await SecureStore.setItemAsync(storageKey, String(Math.max(storedValue, savedValue)));
    }).catch(() => {});
  }, [userId, storageKey]);

  const update = useCallback(({ force, countsOnly = false }) => {
    if (!mounted.current || activeUser.current !== userId) return;
    const counts = loadLatest(countsRequest, () => api.getBadgeCount(), data => {
      setBadgeCounts(data);
      Notifications.setBadgeCountAsync((data.messages || 0) + (data.notifications || 0)).catch(() => {});
    }, force);
    const summary = countsOnly ? null : loadLatest(summaryRequest, () => api.getFeed({ summary: 'true' }), data => {
      if (data.latestPostAt !== undefined) {
        setFeedState(state => ({ ...state, latestAt: timestamp(data.latestPostAt) }));
      }
    }, force);
    // Keep the last confirmed values if either endpoint is offline.
    return Promise.allSettled([counts, summary]);
  }, [userId]);

  const refresh = useCallback(() => update({ force: true }), [update]);
  const refreshIfIdle = useCallback(() => {
    // Main handles its own transition back from a detail screen. A child
    // focus event can arrive before the parent receives that transition.
    if (mainFocused.current) return update({ force: false });
  }, [update]);
  const refreshAfterRead = useCallback(() => update({ force: true, countsOnly: true }), [update]);

  useEffect(() => {
    mounted.current = true;
    let appState = AppState.currentState;
    const appStateListener = AppState.addEventListener('change', nextState => {
      if (nextState === 'active' && appState !== 'active') refresh();
      appState = nextState;
    });
    const received = Notifications.addNotificationReceivedListener(refresh);
    const opened = Notifications.addNotificationResponseReceivedListener(refresh);
    const unsubscribeInbox = subscribeInboxChanges(userId, refreshAfterRead);
    // Also works when push notifications are disabled; stop polling in the
    // background and refresh immediately when the app becomes active again.
    const interval = setInterval(() => {
      if (appState == null || appState === 'active') refreshIfIdle();
    }, 30000);
    return () => {
      mounted.current = false;
      countsRequest.current = null;
      summaryRequest.current = null;
      clearInterval(interval);
      appStateListener.remove();
      received.remove();
      opened.remove();
      unsubscribeInbox();
    };
  }, [refresh, refreshIfIdle, refreshAfterRead, userId]);

  // Returning from Chat to any main tab refreshes the server's read counts.
  // Merely opening Inbox does not mark any conversation as read.
  useFocusEffect(useCallback(() => {
    mainFocused.current = true;
    refresh();
    return () => { mainFocused.current = false; };
  }, [refresh]));

  return {
    badgeCounts, refresh, refreshIfIdle, refreshAfterRead, markFeedSeen,
    hasNewFeed: feedState.userId === userId && feedState.ready && feedState.latestAt > feedState.seenAt,
  };
}
