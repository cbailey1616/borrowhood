import { useEffect, useRef } from 'react';
import useReduceMotion from './useReduceMotion';

// tabPress fires before focus changes. Only a second tap on this tab should
// move its list. Navigating back to it must keep the previous reading position.
export default function useTabReselect(navigation, scrollToTop) {
  const reduceMotion = useReduceMotion();
  const callback = useRef(scrollToTop);
  callback.current = scrollToTop;
  useEffect(() => {
    if (!navigation?.addListener) return;
    return navigation.addListener('tabPress', event => {
      if (!event?.defaultPrevented && navigation.isFocused?.()) callback.current(!reduceMotion);
    });
  }, [navigation, reduceMotion]);
}
