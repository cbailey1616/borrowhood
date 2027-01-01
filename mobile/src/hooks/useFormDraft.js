import { useEffect, useRef, useState, useCallback } from 'react';
import { AppState } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { readDraft, saveDraft, deleteDraft } from '../utils/draftStorage';

export default function useFormDraft(scope, initial, { restoreAutomatically = true, hasContent, normalizeDraft } = {}) {
  const [value, setValue] = useState(initial);
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pendingDraft, setPendingDraft] = useState(null);
  const state = useRef({ scope, value, ready: false, changed: false, cleared: false });
  const latestInitial = useRef(initial);
  latestInitial.current = initial;
  const options = useRef();
  options.current = { hasContent, normalizeDraft };
  const mounted = useRef(true);
  const persist = useCallback(async ({ explicit = false } = {}) => {
    const snapshot = state.current;
    if (!snapshot.scope || !snapshot.ready || snapshot.cleared) return false;
    const empty = snapshot.hasContent && !snapshot.hasContent(snapshot.value);
    if (empty && explicit) return false;
    if (snapshot.persisted || (!empty && !snapshot.changed && !explicit)) return true;
    const { record } = snapshot;
    try {
      if (empty) {
        // Never erase an unresumed draft if the attempted replacement failed.
        if (record.unresumed && record.write) {
          const write = record.write;
          await write.catch(() => {});
          if (record.write !== write) return false;
        }
        if (record.owned) {
          // Storage serializes this deletion behind any in-flight autosave.
          record.owned = false;
          try { await deleteDraft(snapshot.scope); }
          catch (error) { record.owned = true; throw error; }
        } else if (!record.write) return true;
      } else {
        if (!record.unresumed) record.owned = true;
        const write = saveDraft(snapshot.scope, snapshot.value);
        record.write = write;
        await write;
        if (record.unresumed) { record.unresumed = false; record.owned = true; }
      }
      snapshot.persisted = true;
      if (mounted.current && state.current === snapshot) {
        setError(false); setSaved(!empty);
        if (empty) setRestored(false);
      }
      return true;
    } catch { if (mounted.current && state.current === snapshot) { setError(true); setSaved(false); } return false; }
  }, []);
  useEffect(() => {
    let active = true;
    const { hasContent, normalizeDraft } = options.current;
    const record = { owned: false };
    state.current = { scope, value: latestInitial.current, ready: false, changed: false, cleared: false, hasContent, record };
    setValue(latestInitial.current); setReady(false); setRestored(false); setSaved(false); setError(false); setPendingDraft(null);
    if (!scope) return;
    readDraft(scope).then(stored => {
      if (!active || !stored || (hasContent && !hasContent(stored))) return;
      record.unresumed = true;
      if (!state.current.edited && !state.current.cleared) {
        const draft = normalizeDraft ? normalizeDraft(stored) : stored;
        if (!draft) return;
        if (!restoreAutomatically) {
          // A new item starts empty; saved photos belong to the draft until resumed.
          setPendingDraft(draft);
          return;
        }
        const restoredValue = { ...latestInitial.current, ...draft };
        record.unresumed = false;
        record.owned = true;
        state.current.value = restoredValue;
        setValue(restoredValue); setRestored(true); setSaved(true);
      }
    }).catch(() => { if (active) setError(true); }).finally(() => {
      if (active) { state.current.ready = true; setReady(true); }
    });
    return () => { active = false; persist(); };
  }, [scope, persist, restoreAutomatically]);
  useEffect(() => {
    mounted.current = true;
    const sub = AppState.addEventListener('change', status => { if (status !== 'active') persist(); });
    return () => { mounted.current = false; sub.remove(); };
  }, [persist]);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(persist, 250);
    return () => clearTimeout(timer);
  }, [value, ready, persist]);
  const update = useCallback((next, { markChanged = true } = {}) => {
    if (state.current.scope !== scope) return;
    const updated = typeof next === 'function' ? next(state.current.value) : next;
    // Defaults and audience-only selections on a blank form must not
    // replace a saved item's text or photos.
    const empty = hasContent && !hasContent(updated);
    const changed = (state.current.changed || markChanged) && !empty;
    state.current = { ...state.current, value: updated, persisted: false, changed,
      edited: state.current.edited || changed, cleared: changed ? false : state.current.cleared };
    setValue(updated);
    if (markChanged) setSaved(false);
    if (changed) setPendingDraft(null);
  }, [scope, hasContent]);
  const resume = useCallback(() => {
    if (!pendingDraft || state.current.scope !== scope || !state.current.ready || state.current.edited || state.current.cleared) return;
    const restoredValue = { ...latestInitial.current, ...pendingDraft };
    state.current = { ...state.current, value: restoredValue, cleared: false, record: { owned: true } };
    setValue(restoredValue); setRestored(true); setSaved(true); setPendingDraft(null);
  }, [scope, pendingDraft]);
  const clear = useCallback(async () => {
    if (state.current.scope !== scope) return false;
    // Invalidate a delayed cleanup waiting for an earlier draft replacement.
    if (state.current.record) state.current.record.write = null;
    const clearing = { ...state.current, cleared: true, changed: false, record: { owned: false } };
    state.current = clearing;
    try {
      if (scope) await deleteDraft(scope);
      if (mounted.current && state.current === clearing) { setSaved(false); setRestored(false); setPendingDraft(null); }
      return true;
    } catch {
      if (mounted.current && state.current === clearing) setError(true);
      throw new Error('Could not remove the saved draft.');
    }
  }, [scope]);
  const discard = useCallback(async () => {
    if (!await clear() || state.current.scope !== scope || state.current.changed) return;
    state.current = { scope, value: latestInitial.current, ready: true, changed: false, cleared: false, hasContent, record: { owned: false } };
    setValue(latestInitial.current); setError(false);
  }, [clear, scope, hasContent]);
  const retry = useCallback(() => state.current.scope === scope ? persist() : Promise.resolve(false), [scope, persist]);
  // A prefilled relist can be saved without typing. Leave any unresumed
  // draft alone and never close over edits made while storage was busy.
  const save = useCallback(async () => {
    const snapshot = state.current;
    if (!mounted.current || snapshot.scope !== scope || pendingDraft) return false;
    const success = await persist({ explicit: true });
    return success && mounted.current && state.current === snapshot;
  }, [scope, pendingDraft, persist]);
  const prepareSubmission = useCallback(async (input, buildPayload) => {
    const assertScope = () => {
      if (!mounted.current || state.current.scope !== scope || !scope || !state.current.ready) {
        throw Object.assign(new Error('Your account changed. Please reopen this form.'), { code: 'SESSION_CHANGED' });
      }
      if (state.current.cleared || (hasContent && !hasContent(state.current.value))) {
        throw new Error('This draft is empty. Add details before posting.');
      }
    };
    assertScope();
    const { __submission, ...fields } = input;
    const fingerprint = JSON.stringify(fields);
    let pending = state.current.value.__submission;
    if (pending?.fingerprint !== fingerprint) {
      const payload = await buildPayload();
      assertScope();
      pending = { fingerprint, payload: { ...payload, clientRequestId: randomUUID() } };
      update(previous => ({ ...previous, __submission: pending }));
    }
    // Store the exact payload, including uploaded photo references, before POST.
    // Restoring this draft can then safely replay the original submission.
    if (!await persist()) throw new Error('Could not save your draft. Free some device storage and try again.');
    assertScope();
    return pending.payload;
  }, [scope, persist, update, hasContent]);
  // Don't expose a previous account's draft title while the new scope loads.
  const hasPendingDraft = state.current.scope === scope && Boolean(pendingDraft);
  const pendingDraftTitle = hasPendingDraft && typeof pendingDraft.title === 'string' ? pendingDraft.title.trim() : '';
  return [value, update, { ready, restored, error, saved, hasPendingDraft, pendingDraftTitle,
    resume, retry, save, clear, discard, prepareSubmission }];
}
