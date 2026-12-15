import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, Easing, cancelAnimation } from 'react-native-reanimated';
import { haptics } from '../utils/haptics';
import useReduceMotion from '../hooks/useReduceMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESS_IN = { duration: 75, easing: Easing.out(Easing.quad) };
const RELEASE = { stiffness: 640, damping: 32, mass: 0.45, overshootClamping: true };

// Compress from the current scale so a quick second tap can interrupt the release.
export function usePressCompression(scaleDown, disabled = false) {
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(1);
  const active = !reduceMotion && !disabled;
  useEffect(() => {
    if (!active) {
      cancelAnimation(scale);
      scale.value = 1;
    }
  }, [active, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const onPressIn = useCallback(() => {
    if (active) scale.value = withTiming(scaleDown, PRESS_IN);
  }, [active, scale, scaleDown]);
  const onPressOut = useCallback(() => {
    if (active) scale.value = withSpring(1, RELEASE);
  }, [active, scale]);
  return { style, onPressIn, onPressOut };
}

function CompressiblePressable({ scaleDown, style, disabled, onPressIn, onPressOut, ...props }) {
  const compression = usePressCompression(scaleDown, disabled);
  return <AnimatedPressable {...props} disabled={disabled} style={[style, compression.style]}
    onPressIn={event => { compression.onPressIn(); onPressIn(event); }}
    onPressOut={event => { compression.onPressOut(); onPressOut(event); }} />;
}

export default function HapticPressable({
  onPress, onLongPress, onPressIn, onPressOut,
  haptic = null, longPressHaptic = null, scaleDown = 1,
  pressedBackgroundColor, disabled: unavailable, style, children, accessibilityState, ...rest
}) {
  const disabled = !!(unavailable || accessibilityState?.disabled);
  const [pressed, setPressed] = useState(false);
  // A submit may start loading before the delayed press-out callback runs.
  useEffect(() => { if (disabled) setPressed(false); }, [disabled]);
  const highlight = typeof style === 'function' || !!pressedBackgroundColor;
  const handlePressIn = useCallback(event => {
    if (disabled) return;
    if (highlight) setPressed(true);
    onPressIn?.(event);
  }, [disabled, highlight, onPressIn]);
  const handlePressOut = useCallback(event => {
    if (highlight) setPressed(false);
    onPressOut?.(event);
  }, [highlight, onPressOut]);
  const handlePress = useCallback(event => {
    if (disabled) return;
    if (haptic && haptics[haptic]) haptics[haptic]();
    onPress?.(event);
  }, [disabled, haptic, onPress]);
  const handleLongPress = useCallback(event => {
    if (disabled) return;
    if (longPressHaptic && haptics[longPressHaptic]) haptics[longPressHaptic]();
    onLongPress?.(event);
  }, [disabled, longPressHaptic, onLongPress]);

  // Scrolling rows and message bubbles don't need a motion listener or a worklet.
  const Control = scaleDown === 1 ? Pressable : CompressiblePressable;
  return <Control
    {...(scaleDown !== 1 && { scaleDown })}
    accessibilityRole="button" accessibilityState={{ ...accessibilityState, disabled }}
    onPress={handlePress} onLongPress={onLongPress ? handleLongPress : undefined}
    onPressIn={handlePressIn} onPressOut={handlePressOut} disabled={disabled}
    style={[disabled && styles.disabled, typeof style === 'function' ? style({ pressed: pressed && !disabled }) : style,
      pressed && !disabled && pressedBackgroundColor && { backgroundColor: pressedBackgroundColor }]}
    {...rest}>{children}</Control>;
}
const styles = StyleSheet.create({ disabled: { opacity: 0.5 } });
