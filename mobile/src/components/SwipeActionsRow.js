import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { COLORS, SPACING, TYPOGRAPHY } from '../utils/config';
import { haptics } from '../utils/haptics';
import HapticPressable from './HapticPressable';
import Icon from './Icon';

const settling = { mass: 1, damping: 38, stiffness: 420, overshootClamping: true };
const tones = {
  primary: [COLORS.primary, COLORS.white],
  muted: [COLORS.primaryMuted, COLORS.primaryDark],
  danger: [COLORS.danger, COLORS.white],
};
let openRow = null;
const tick = () => haptics.selection();

function RowButtons({ actions, translation, threshold, onChoose, disabled }) {
  const armed = useSharedValue(true);
  // Only cross to JS once as the row reaches the reveal threshold. The close
  // spring and small changes of direction must not play another tap.
  useAnimatedReaction(
    () => -(translation?.value || 0),
    distance => {
      if (distance <= 1) armed.value = true;
      else if (armed.value && distance >= threshold) {
        armed.value = false;
        runOnJS(tick)();
      }
    },
    [translation, threshold]
  );
  // Hide the tray completely at rest, even behind rounded card corners.
  const reveal = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.abs(translation?.value || 0) / 12) }));
  return (
    <Animated.View style={[styles.actions, reveal]}>
      {actions.map(action => {
        const [backgroundColor, color] = tones[action.tone] || tones.primary;
        const width = actions.length > 1 ? 72 : action.label.length > 9 ? 104 : 84;
        return <HapticPressable
          key={action.label}
          testID={action.testID}
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel || action.label}
          disabled={disabled || action.disabled}
          scaleDown={1}
          onPress={() => onChoose(action)}
          style={({ pressed }) => [styles.button, { backgroundColor, width, opacity: pressed ? 0.85 : 1 }]}
        >
          {action.icon && <Icon name={action.icon} illustrated={false} size={21} color={color} />}
          <Text maxFontSizeMultiplier={1.3} style={[styles.label, { color }]}>{action.label}</Text>
        </HapticPressable>;
      })}
    </Animated.View>
  );
}

// A left swipe only reveals controls. Even a long fling needs a separate tap
// for a state change. Leave the leading edge to the native back gesture.
export default function SwipeActionsRow({
  actions, children, backgroundColor = COLORS.surface, style, testID, disabled = false,
}) {
  const row = useRef(null);
  const threshold = actions.length > 1 ? 54 : 38;
  const forget = () => { if (openRow === row) openRow = null; };
  useEffect(() => forget, []);
  useEffect(() => { if (disabled) row.current?.close(); }, [disabled]);
  const closeOther = () => {
    if (openRow && openRow !== row) openRow.current?.close();
  };
  const choose = action => {
    if (disabled || action.disabled) return;
    row.current?.close();
    action.onPress();
  };
  return (
    <Swipeable
      ref={row}
      testID={testID}
      enabled={!disabled && actions.length > 0}
      hitSlop={{ left: -20 }}
      dragOffsetFromRight={-16}
      dragOffsetFromLeft={16}
      rightThreshold={threshold}
      animationOptions={settling}
      overshootRight={false}
      overshootLeft={false}
      enableTrackpadTwoFingerGesture
      onSwipeableOpenStartDrag={closeOther}
      onSwipeableWillOpen={() => { closeOther(); openRow = row; }}
      onSwipeableClose={forget}
      containerStyle={[styles.container, style]}
      childrenContainerStyle={{ backgroundColor, minWidth: 0 }}
      renderRightActions={(_, translation) => (
        <RowButtons actions={actions} translation={translation} threshold={threshold} onChoose={choose} disabled={disabled} />
      )}
    >
      {children}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  container: { minWidth: 0, overflow: 'hidden' },
  actions: { flexDirection: 'row', alignSelf: 'stretch' },
  button: { justifyContent: 'center', alignItems: 'center', gap: SPACING.xs, paddingHorizontal: SPACING.xs, minHeight: 44 },
  label: { ...TYPOGRAPHY.buttonCaption, textAlign: 'center' },
});
