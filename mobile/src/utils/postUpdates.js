// Re-query the current tab with its existing filters after a successful write.
// Only a listing type travels through the signal, never private post data.
function changes() {
  const listeners = new Set();
  function subscribe(listener) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }
  function notify(result, listingType) {
    for (const listener of listeners) listener(listingType);
    return result;
  }
  return { subscribe, notify };
}

export const { subscribe: subscribeWantedChanges, notify: notifyWantedChanged } = changes();
export const { subscribe: subscribeListingChanges, notify: notifyListingChanged } = changes();
