import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Keyboard, Platform, View, useWindowDimensions } from 'react-native';
import { useHeaderHeight } from '@react-navigation/elements';
import useReduceMotion from '../hooks/useReduceMotion';

// Keyboard frames use window coordinates. Measure the actual native screen
// instead of assuming the navigation library's estimated header height is its
// origin (the two can differ with newer iOS navigation bars).
export default function ComposerKeyboardView({ children, style, onKeyboardVisibilityChange, ...props }) {
  const reduceMotion = useReduceMotion();
  // Preference updates must not reset keyboard visibility or native listeners.
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const viewportRef = useRef(null);
  const mounted = useRef(true);
  const measurement = useRef(0);
  const [viewport, setViewport] = useState(null);
  const [keyboardFrame, setKeyboardFrame] = useState(() => Keyboard.metrics?.() || null);
  const { width, height } = useWindowDimensions();
  const headerHeight = useHeaderHeight();
  const isDocked = useCallback(frame => !!frame && frame.height > 0 && (
    Platform.OS !== 'ios' || (
      frame.screenY < height && frame.width >= width - 1 &&
      frame.screenY + frame.height >= height - 1
    )
  ), [width, height]);

  const measureViewport = useCallback(() => {
    const request = ++measurement.current;
    viewportRef.current?.measureInWindow((x, y, measuredWidth, measuredHeight) => {
      if (!mounted.current || request !== measurement.current || measuredHeight <= 0) return;
      if (![x, y, measuredWidth, measuredHeight].every(Number.isFinite)) return;
      setViewport(current => current?.y === y && current?.height === measuredHeight
        ? current : { y, height: measuredHeight });
    });
  }, []);

  // Layout fires for native header/viewport changes; remeasure after rotation
  // and navigation header updates too. Padding does not change this flex frame.
  useLayoutEffect(measureViewport, [measureViewport, width, height, headerHeight]);

  useEffect(() => {
    mounted.current = true;
    measureViewport();
    const initial = Keyboard.metrics?.();
    let previous = isDocked(initial) ? initial : null;
    // iOS can announce the same target frame in four events. Follow the
    // keyboard once, and only correct a changed final position on "did".
    const update = (event, animate = false, hide = false) => {
      const frame = event?.endCoordinates;
      const next = !hide && isDocked(frame) ? frame : null;
      if (!!previous === !!next && previous?.screenY === next?.screenY && previous?.height === next?.height) return;
      if (animate && !reduceMotionRef.current) Keyboard.scheduleLayoutAnimation(event);
      if (!!previous !== !!next) onKeyboardVisibilityChange?.(!!next);
      previous = next;
      setKeyboardFrame(next);
      if (next) measureViewport();
    };
    const willMove = event => update(event, true);
    const didMove = event => update(event);
    const didHide = event => update(event, false, true);
    const subscriptions = Platform.OS === 'ios'
      ? [
        Keyboard.addListener('keyboardWillShow', willMove),
        Keyboard.addListener('keyboardWillChangeFrame', willMove),
        Keyboard.addListener('keyboardDidShow', didMove),
        Keyboard.addListener('keyboardDidChangeFrame', didMove),
        Keyboard.addListener('keyboardWillHide', event => update(event, true, true)),
        Keyboard.addListener('keyboardDidHide', didHide),
      ]
      : [Keyboard.addListener('keyboardDidShow', didMove), Keyboard.addListener('keyboardDidHide', didHide)];
    setKeyboardFrame(previous);
    onKeyboardVisibilityChange?.(!!previous);
    return () => {
      mounted.current = false;
      measurement.current += 1;
      subscriptions.forEach(subscription => subscription.remove());
    };
  }, [isDocked, measureViewport, onKeyboardVisibilityChange]);

  // Android already resizes the window. Adding a keyboard inset there would
  // move the composer twice. Home-indicator spacing remains in the composer dock.
  // An iPad's floating keyboard should not push the entire conversation up.
  const bottom = Platform.OS === 'ios' && viewport && isDocked(keyboardFrame)
    ? Math.max(0, viewport.y + viewport.height - keyboardFrame.screenY) : 0;

  return <View {...props} ref={viewportRef} collapsable={false}
    onLayout={measureViewport} style={[style, { paddingBottom: bottom }]}>
    {children}
  </View>;
}
