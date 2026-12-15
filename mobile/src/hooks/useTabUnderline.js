import { useCallback, useLayoutEffect, useRef } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const slide = { duration: 165, easing: Easing.out(Easing.cubic) };

// Measure in the tab strip's coordinates. Counts, localization and font size
// all change the label widths; equal fractions drift on scrollable strips.
export default function useTabUnderline(selected, reduceMotion, fixedWidth) {
  const frames = useRef(new Map());
  const current = useRef(null);
  const left = useSharedValue(0);
  const width = useSharedValue(0);

  const place = useCallback((key, frame) => {
    if (!frame || frame.width <= 0) return;
    const size = fixedWidth ?? frame.width;
    const x = frame.x + (frame.width - size) / 2;
    const previous = current.current;
    if (previous && previous.x === x && previous.size === size && !reduceMotion) return;
    const move = previous && previous.key !== key && !reduceMotion;
    left.value = move ? withTiming(x, slide) : x;
    width.value = move && previous.size !== size ? withTiming(size, slide) : size;
    current.current = { key, x, size };
  }, [fixedWidth, left, width, reduceMotion]);

  useLayoutEffect(() => {
    place(selected, frames.current.get(selected));
  }, [selected, place]);

  const measure = useCallback((key, event) => {
    const { x, width: measured } = event.nativeEvent.layout;
    const frame = { x, width: measured };
    frames.current.set(key, frame);
    if (key === selected) place(key, frame);
  }, [selected, place]);

  const style = useAnimatedStyle(() => ({ width: width.value, transform: [{ translateX: left.value }] }));
  return { measure, style };
}
