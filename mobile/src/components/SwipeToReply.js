import React, { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { haptics } from '../utils/haptics';
import { COLORS, RADIUS } from '../utils/config';
import { Ionicons } from './Icon';

const DISTANCE = 52;
const tick = () => haptics.selection();

// Only the message body moves. Leave the avatar, reaction buttons and reply
// links in place, and give vertical scrolling and native back gestures priority.
export default function SwipeToReply({ children, onReply, disabled, reduceMotion, stretch }) {
  const distance = useSharedValue(0);
  const ticked = useSharedValue(false);
  const latest = useRef(null);
  useLayoutEffect(() => {
    latest.current = disabled ? null : onReply;
    return () => { latest.current = null; };
  }, [onReply, disabled]);
  const reply = useCallback(() => latest.current?.(), []);

  const gesture = useMemo(() => Gesture.Pan()
    .enabled(!disabled)
    .maxPointers(1)
    .activeOffsetX(12)
    .failOffsetX(-8)
    .failOffsetY([-9, 9])
    .onTouchesDown((event, manager) => {
      if (event.allTouches[0]?.absoluteX < 32) manager.fail();
    })
    .onUpdate(event => {
      distance.value = Math.max(0, event.translationX);
      if (!ticked.value && distance.value >= DISTANCE) {
        ticked.value = true;
        runOnJS(tick)();
      }
    })
    .onEnd((event, success) => {
      const { translationX: dx, translationY: dy, velocityX } = event;
      if (!success || dx <= 1.5 * Math.abs(dy)) return;
      // A short intentional flick works too. Dragging back cancels the reply.
      if (dx >= DISTANCE || (dx >= 26 && velocityX >= 700)) {
        if (!ticked.value) runOnJS(tick)();
        runOnJS(reply)();
      }
    })
    .onFinalize(() => {
      ticked.value = false;
      distance.value = reduceMotion ? 0 : withTiming(0, { duration: 125 });
    }), [disabled, reduceMotion, distance, ticked, reply]);

  const movement = useAnimatedStyle(() => ({
    transform: [{ translateX: reduceMotion ? 0 : Math.min(distance.value, DISTANCE) * 0.85 }],
  }));
  const cue = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, (distance.value - 12) / (DISTANCE - 12))),
    left: reduceMotion ? 0 : -38,
  }));
  return <GestureDetector gesture={gesture}>
    <Animated.View style={[stretch && styles.stretch, movement]} collapsable={false}>
      {children}
      <Animated.View style={[styles.arrow, cue]} accessible={false} accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants" pointerEvents="none">
        <Ionicons name="arrow-undo" size={18} color={COLORS.primary} illustrated={false} />
      </Animated.View>
    </Animated.View>
  </GestureDetector>;
}

const styles = StyleSheet.create({
  stretch: { alignSelf: 'stretch' },
  arrow: {
    position: 'absolute', top: '50%', marginTop: -15, width: 30, height: 30,
    alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryMuted, borderRadius: RADIUS.full,
  },
});
