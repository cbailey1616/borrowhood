import { useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import {
  Easing, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';

// Pair the sheet's pan with its native scroll view. Decide who owns a drag at
// touch-down so scrolling back to the top cannot also dismiss the sheet.
export default function useSheetDrag(onDismiss, reduceMotion, windowHeight) {
  const scrollY = useSharedValue(0);
  const headerHeight = useSharedValue(0);
  const sheetHeight = useSharedValue(windowHeight);
  const offset = useSharedValue(0);
  const origin = useSharedValue(0);
  const closing = useSharedValue(false);
  const scrollGesture = useMemo(() => Gesture.Native(), []);
  const onScroll = useAnimatedScrollHandler(event => {
    scrollY.value = event.contentOffset.y;
  });

  const pan = useMemo(() => Gesture.Pan()
    .simultaneousWithExternalGesture(scrollGesture)
    .maxPointers(1)
    .activeOffsetY(4)
    .failOffsetY(-5)
    .failOffsetX([-10, 10])
    .onTouchesDown((event, manager) => {
      const touch = event.allTouches[0];
      if (closing.value || (scrollY.value > 1 && touch?.y >= headerHeight.value)) manager.fail();
    })
    .onStart(() => {
      origin.value = offset.value;
    })
    .onUpdate(event => {
      offset.value = Math.max(0, origin.value + event.translationY);
    })
    .onEnd((event, success) => {
      const { translationY, velocityY } = event;
      if (!success || closing.value || velocityY < -150) return;
      if (translationY < 52 && !(translationY >= 14 && velocityY >= 550)) return;
      closing.value = true;
      if (reduceMotion) {
        runOnJS(onDismiss)();
        return;
      }
      offset.value = withTiming(sheetHeight.value + 20,
        { duration: 165, easing: Easing.out(Easing.quad) },
        finished => { if (finished) runOnJS(onDismiss)(); });
    })
    .onFinalize(() => {
      if (!closing.value) {
        offset.value = reduceMotion ? 0 : withTiming(0, { duration: 140, easing: Easing.out(Easing.cubic) });
      }
    }), [scrollGesture, closing, scrollY, headerHeight, sheetHeight, origin, offset, reduceMotion, onDismiss]);

  const movement = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const dimming = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, offset.value / Math.max(1, sheetHeight.value)) }));
  return {
    pan, scrollGesture, onScroll, movement, dimming,
    measureSheet: event => { sheetHeight.value = event.nativeEvent.layout.height; },
    measureHeader: event => { headerHeight.value = event.nativeEvent.layout.height; },
  };
}
