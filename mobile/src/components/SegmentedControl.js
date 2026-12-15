import React, { useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, ANIMATION } from '../utils/config';
import { haptics } from '../utils/haptics';
import HapticPressable from './HapticPressable';
import Icon from './Icon';
import useTabUnderline from '../hooks/useTabUnderline';
import useReduceMotion from '../hooks/useReduceMotion';

const segmentLabel = segment => typeof segment==='string'?segment:segment.label;
function SegmentLabel({segment,style}) {
  return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5}}>
    {typeof segment!=='string'&&segment.icon&&<Icon name={segment.icon} size={18} color={segment.color} fillColor={segment.fillColor} selected/>}
    <Text maxFontSizeMultiplier={1.4} style={style}>{segmentLabel(segment)}</Text>
  </View>;
}

export default function SegmentedControl({
  segments,
  selectedIndex,
  onIndexChange,
  style,
  testID,
  variant,
  fitContent = false,
}) {
  const reduceMotion = useReduceMotion();
  const containerWidth = useSharedValue(0);
  const segmentCount = segments.length;
  const underline = useTabUnderline(selectedIndex, reduceMotion);

  const onLayout = useCallback(
    (e) => {
      containerWidth.value = Math.max(0, e.nativeEvent.layout.width - 6);
    },
    []
  );

  const indicatorStyle = useAnimatedStyle(() => {
    const width = containerWidth.value / segmentCount;
    return {
      width: Math.max(0, width),
      transform: [
        {
          translateX: reduceMotion ? selectedIndex * width : withSpring(
            selectedIndex * width,
            ANIMATION.spring.default
          ),
        },
      ],
    };
  });

  const handlePress = useCallback(
    (index) => {
      if (index !== selectedIndex) {
        haptics.selection();
        onIndexChange(index);
      }
    },
    [selectedIndex, onIndexChange]
  );

  if (variant === 'underline') return (
    <View testID={testID} style={[styles.tabs, fitContent && { flexGrow: 1 }, style]}>
      {segments.map((segment, index) => (
        <HapticPressable key={index} onPress={() => handlePress(index)}
          testID={testID ? `${testID}.${index}` : undefined}
          onLayout={event => underline.measure(index, event)}
          accessibilityLabel={segment.accessibilityLabel || segmentLabel(segment)} accessibilityRole="tab"
          accessibilityState={{ selected: selectedIndex === index }}
          style={[styles.tab, fitContent && styles.naturalTab]}>
          <SegmentLabel segment={segment} style={[styles.segmentText, styles.tabText, segments.length>3&&{fontSize: TYPOGRAPHY.bodySmall.fontSize}, selectedIndex === index && styles.segmentTextActive]}/>
        </HapticPressable>
      ))}
      <Animated.View pointerEvents="none" accessible={false} style={[styles.underline, underline.style]} />
    </View>
  );

  return (
    <View style={[styles.container, style]} onLayout={onLayout} testID={testID}>
      <Animated.View style={[styles.indicator, indicatorStyle]} />
      {segments.map((segment, index) => (
        <HapticPressable
          key={index}
          onPress={() => handlePress(index)}
          style={styles.segment}
          haptic={null}
          scaleDown={1}
          testID={testID ? `${testID}.${index}` : undefined}
          accessibilityLabel={segment.accessibilityLabel || segmentLabel(segment)}
          accessibilityRole="tab"
          accessibilityState={{ selected: selectedIndex === index }}
        >
          <SegmentLabel segment={segment}
            style={[
              styles.segmentText,
              selectedIndex === index && styles.segmentTextActive,
            ]}
          />
        </HapticPressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  tab: { flex: 1, minWidth: 0, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.sm, paddingVertical: SPACING.sm, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  naturalTab: { flexBasis: 'auto', flexShrink: 0, flexGrow: 1, minWidth: 44, paddingHorizontal: SPACING.xs },
  underline: { position: 'absolute', bottom: 0, left: 0, height: 3, backgroundColor: COLORS.primary },
  tabText: { color: COLORS.primary },
  container: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.tints.primary80,
    borderRadius: RADIUS.md,
    padding: 2,
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    left: 2,
    top: 2,
    bottom: 2,
    backgroundColor: COLORS.primaryMuted,
    borderWidth: 1,
    borderColor: COLORS.tints.primary70,
    borderRadius: RADIUS.md - 2,
    zIndex: 0,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    minHeight: 44,
    zIndex: 1,
  },
  segmentText: {
    ...TYPOGRAPHY.buttonSmall,
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.primaryDark,
  },
});
