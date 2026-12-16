// No post data travels through this signal. The feed re-queries the server
// with its current search, audience and category after a successful change.
const listeners = new Set();

export function subscribeWantedChanges(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function notifyWantedChanged(result) {
  for (const listener of listeners) listener();
  return result;
}
