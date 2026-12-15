import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ANIMATION, COLORS, SPACING, TYPOGRAPHY } from '../utils/config';
import { getDecodedImage } from '../utils/decodedImageCache';
import PopupLayer from './PopupLayer';
import HapticPressable from './HapticPressable';
import ShimmerImage from './ShimmerImage';
import { Ionicons } from './Icon';

const BAR = 52;
const SNAP = { duration: ANIMATION.timing.fast, easing: Easing.out(Easing.cubic) };

export default function ListingPhotoViewer({ photos, initialIndex, source, onPageChange, onClose, reduceMotion }) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const width = Math.max(1, window.width - insets.left - insets.right);
  const top = insets.top + BAR;
  const height = Math.max(1, window.height - top - insets.bottom);
  const [index, setIndex] = useState(initialIndex);
  const last = photos.length - 1;
  const closing = useRef(false);
  const origin = !reduceMotion && source?.windowWidth === window.width && source?.windowHeight === window.height ? source : null;
  const progress = useSharedValue(origin ? 0 : 1);
  const position = useSharedValue(initialIndex);
  const start = useSharedValue(initialIndex);
  const vertical = useSharedValue(null);
  const pull = useSharedValue(0);

  useEffect(() => {
    if (!closing.current) progress.value = origin ? withTiming(1, { ...SNAP, duration: 190 }) : 1;
  }, [origin, progress]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (!origin) return onClose();
    pull.value = withTiming(0, SNAP);
    progress.value = withTiming(0, SNAP, finished => {
      if (finished) runOnJS(onClose)();
    });
  }, [origin, onClose, progress, pull]);

  const select = useCallback(next => {
    if (closing.current) return;
    setIndex(next);
    // Keep the inline gallery underneath aligned before the viewer collapses.
    onPageChange(next);
  }, [onPageChange]);

  const step = delta => {
    const next = index + delta;
    if (next < 0 || next > last) return;
    position.value = reduceMotion ? next : withTiming(next, SNAP);
    select(next);
  };

  // One axis wins for the entire drag. A quick flick should take only a few
  // points, while a slow, tentative drag should settle back where it started.
  const pan = useMemo(() => Gesture.Pan().minDistance(10).maxPointers(1)
    .onStart(() => {
      vertical.value = null;
      start.value = position.value;
    })
    .onUpdate(event => {
      if (vertical.value == null) {
        if (Math.max(Math.abs(event.translationX), Math.abs(event.translationY)) < 3) return;
        vertical.value = Math.abs(event.translationY) > Math.abs(event.translationX);
      }
      if (vertical.value) {
        pull.value = Math.max(0, event.translationY);
      } else {
        const next = start.value - event.translationX / width;
        position.value = Math.max(Math.max(0, index - 1), Math.min(Math.min(last, index + 1), next));
      }
    })
    .onEnd((event, success) => {
      if (!success) return;
      if (vertical.value ?? (Math.abs(event.translationY) > Math.abs(event.translationX))) {
        if (event.translationY > Math.min(112, height * 0.2) || (event.translationY > 22 && event.velocityY > 850)) {
          runOnJS(close)();
        } else {
          pull.value = reduceMotion ? 0 : withSpring(0, ANIMATION.spring.stiff);
        }
        return;
      }
      const distance = event.translationX;
      const flick = Math.abs(distance) > 16 && Math.sign(distance) * event.velocityX > 550;
      const delta = flick || Math.abs(distance) > Math.min(width * 0.23, 96) ? -Math.sign(distance) : 0;
      const next = Math.min(last, Math.max(0, index + delta));
      position.value = reduceMotion ? next : withTiming(next, SNAP);
      if (next !== index) runOnJS(select)(next);
    })
    .onFinalize((_event, success) => {
      if (success) return;
      pull.value = reduceMotion ? 0 : withTiming(0, SNAP);
      position.value = reduceMotion ? index : withTiming(index, SNAP);
    }), [index, last, width, height, vertical, pull, position, start, close, select, reduceMotion]);

  // The inline image uses cover, the viewer uses contain. Animate the clipping
  // frame and the image independently so a portrait never stretches to fill it.
  const image = getDecodedImage(photos[index]);
  const initialScale = origin && image?.width && image?.height
    ? Math.max(origin.width / image.width, origin.height / image.height) / Math.min(width / image.width, height / image.height)
    : 1;
  const shade = useAnimatedStyle(() => ({ opacity: progress.value * (1 - Math.min(0.75, pull.value / height)) }));
  const frame = useAnimatedStyle(() => {
    const amount = origin ? 1 - progress.value : 0;
    return {
      left: insets.left + amount * ((origin?.x ?? 0) - insets.left),
      top: top + amount * ((origin?.y ?? 0) - top),
      width: width + amount * ((origin?.width ?? 0) - width),
      height: height + amount * ((origin?.height ?? 0) - height),
      borderRadius: amount * (origin?.radius ?? 0),
      transform: [{ translateY: reduceMotion ? 0 : pull.value }],
    };
  });
  const scale = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + (initialScale - 1) * (1 - progress.value) - (reduceMotion ? 0 : Math.min(0.15, pull.value / height * 0.4)) }],
  }));
  const strip = useAnimatedStyle(() => ({ transform: [{ translateX: -position.value * width }] }));

  return (
    <PopupLayer visible onRequestClose={close}>
      <GestureHandlerRootView style={styles.root} accessibilityViewIsModal onAccessibilityEscape={close}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} />
        <GestureDetector gesture={pan}>
          <View style={StyleSheet.absoluteFill} collapsable={false}>
            <Animated.View pointerEvents="none" style={[styles.frame, frame]}>
              <Animated.View style={[{ width, height, overflow: 'hidden' }, scale]}>
                <Animated.View style={[styles.strip, strip]}>
                  {photos.map((uri, i) => (
                    <View key={i} style={{ width, height }} accessibilityElementsHidden={i !== index}
                      importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}>
                      {Math.abs(i - index) <= 1 && <ShimmerImage source={{ uri }} contentFit="contain" contentPosition="center"
                        accessibilityLabel={index === i ? 'Full listing photo' : undefined} style={styles.photo} />}
                    </View>
                  ))}
                </Animated.View>
              </Animated.View>
            </Animated.View>
          </View>
        </GestureDetector>
        <Animated.View style={[styles.bar, { top: insets.top, left: insets.left, right: insets.right }, shade]}>
          {last > 0 && <>
            <HapticPressable accessibilityLabel="Previous photo" disabled={index === 0} style={styles.button} onPress={() => step(-1)}>
              <Ionicons name="chevron-back" size={22} illustrated={false} color={COLORS.white} />
            </HapticPressable>
            <Text maxFontSizeMultiplier={1.4} accessibilityLiveRegion="polite" style={styles.count}>{index + 1} of {photos.length}</Text>
            <HapticPressable accessibilityLabel="Next photo" disabled={index === last} style={styles.button} onPress={() => step(1)}>
              <Ionicons name="chevron-forward" size={22} illustrated={false} color={COLORS.white} />
            </HapticPressable>
          </>}
          <HapticPressable style={[styles.button, styles.close]} onPress={close} accessibilityLabel="Close photo">
            <Ionicons name="close" size={26} illustrated={false} color={COLORS.white} />
          </HapticPressable>
        </Animated.View>
      </GestureHandlerRootView>
    </PopupLayer>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  shade: { backgroundColor: COLORS.primaryDark },
  frame: { position: 'absolute', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  strip: { flexDirection: 'row' },
  photo: { flex: 1, width: '100%' },
  bar: { position: 'absolute', height: BAR, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  count: { ...TYPOGRAPHY.buttonSmall, color: COLORS.white, fontVariant: ['tabular-nums'] },
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', right: SPACING.sm },
});
