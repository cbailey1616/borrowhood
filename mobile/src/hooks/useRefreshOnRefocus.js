import { useEffect } from 'react';
import { runWhenIdle } from '../utils/runWhenIdle';

// For screens that already fetch on mount. React Navigation may also emit
// focus on that visit. A real return always refreshes, even during a prior read.
export default function useRefreshOnRefocus(navigation, refresh, { defer = false } = {}) {
  useEffect(() => {
    let focused = navigation.isFocused?.() !== false;
    let pending;
    const onBlur = () => {
      focused = false;
      pending?.cancel();
      pending = undefined;
    };
    const offBlur = navigation.addListener('blur', onBlur);
    const offFocus = navigation.addListener('focus', () => {
      if (focused) return;
      focused = true;
      if (defer) pending = runWhenIdle(() => refresh());
      else refresh();
    });
    return () => {
      offFocus?.();
      offBlur?.();
      onBlur();
    };
  }, [navigation, refresh, defer]);
}
