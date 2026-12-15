import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useTopReservedSpace } from '../context/ReservedRegionsContext';
import useReduceMotion from '../hooks/useReduceMotion';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import PopupLayer from './PopupLayer';
import SheetDismissArea from './SheetDismissArea';
import HapticPressable from './HapticPressable';
import ActionButton from './ActionButton';
import { Ionicons } from './Icon';
import CategoryIcon from './CategoryIcon';

function Choice({ label, selected, onPress, icon, compact }) {
  return (
    <HapticPressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={label}
      style={[styles.choice, compact && styles.compact, selected && styles.selected]} onPress={onPress} haptic="selection">
      {icon}
      <Text style={styles.label}>{label}</Text>
      <Ionicons name={selected ? 'selection-check' : 'selection-check-empty'} size={22}
        illustrated={false} color={selected ? COLORS.primary : COLORS.textSecondary} />
    </HapticPressable>
  );
}

function toggle(values, key) {
  return values.includes(key) ? values.filter(value => value !== key) : [...values, key];
}

// A sheet mounts with the last applied filters. Dismissing it discards all edits.
export default function FeedFilterSheet({ categories, categoryFilters, visibilityFilters, neighborhood, onApply, onClose }) {
  const [selected, setSelected] = useState(categoryFilters);
  const [audience, setAudience] = useState(visibilityFilters);
  const [group, setGroup] = useState(neighborhood);
  const insets = useSafeAreaInsets();
  const reserved = useTopReservedSpace();
  const reduceMotion = useReduceMotion();
  const clear = () => { setSelected([]); setAudience([]); setGroup(null); };
  const changeAudience = key => {
    setGroup(null);
    setAudience(current => key ? toggle(current, key) : []);
  };
  const scopes = [
    ['close_friends', 'Friends'], ['neighborhood', group?.name || 'Neighborhood'], ['town', 'Town'],
  ];
  return (
    <PopupLayer visible onRequestClose={onClose}>
      <View style={[styles.container, { paddingTop: Math.max(insets.top, reserved) + SPACING.lg }]} onAccessibilityEscape={onClose}>
        <Pressable accessible={false} style={styles.backdrop} onPress={onClose} />
        <Animated.View entering={reduceMotion ? undefined : SlideInDown.duration(200)}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, SPACING.lg) }]}>
          <SheetDismissArea style={styles.heading} onDismiss={onClose}>
            <Text style={styles.title} accessibilityRole="header">Filter posts</Text>
            <HapticPressable accessibilityRole="button" accessibilityLabel="Close filters" onPress={onClose} style={styles.close}>
              <Ionicons name="close" color={COLORS.primary} size={22} />
            </HapticPressable>
          </SheetDismissArea>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            <Text style={styles.section} accessibilityRole="header">Shared with</Text>
            <View style={styles.scopes}>
              <Choice compact label="Everyone" selected={!audience.length} onPress={() => changeAudience(null)} />
              {scopes.map(([key, label]) => (
                <Choice compact key={key} label={label} selected={audience.includes(key)} onPress={() => changeAudience(key)} />
              ))}
            </View>
            {categories.length > 0 && <>
              <Text style={styles.section} accessibilityRole="header">Category</Text>
              <Choice label="All categories" selected={!selected.length} onPress={() => setSelected([])} />
              {categories.map(category => (
                <Choice key={category.id} label={category.name} selected={selected.includes(category.id)}
                  icon={<CategoryIcon icon={category.icon || 'pricetag-outline'} size={22} />}
                  onPress={() => setSelected(current => toggle(current, category.id))} />
              ))}
            </>}
          </ScrollView>
          <View style={styles.actions}>
            <HapticPressable accessibilityRole="button" accessibilityLabel="Clear filters" onPress={clear} style={styles.clear}>
              <Text style={styles.clearText}>Clear</Text>
            </HapticPressable>
            <ActionButton style={styles.apply} variant="primary" label="Apply" onPress={() => onApply(audience, selected, group)} />
          </View>
        </Animated.View>
      </View>
    </PopupLayer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: COLORS.overlay },
  sheet: { width: '100%', maxWidth: 560, flexShrink: 1, backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  heading: { flexDirection: 'row', alignItems: 'center', paddingTop: SPACING.md, paddingBottom: SPACING.sm },
  title: { ...TYPOGRAPHY.title3, color: COLORS.text, flex: 1 },
  close: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceElevated },
  scroll: { flexShrink: 1, flexGrow: 0 },
  content: { gap: SPACING.sm, paddingBottom: SPACING.lg },
  section: { ...TYPOGRAPHY.headline, color: COLORS.primaryDark, marginTop: SPACING.md, marginBottom: SPACING.xs },
  scopes: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  choice: { flexDirection: 'row', alignItems: 'center', minHeight: 48,
    borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, gap: SPACING.sm,
    borderWidth: 1, borderColor: COLORS.borderLight },
  compact: { minWidth: '47%', flexGrow: 1, flexBasis: '47%' },
  selected: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryMuted },
  label: { ...TYPOGRAPHY.buttonSmall, flex: 1, color: COLORS.text },
  actions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg, paddingTop: SPACING.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.separator },
  clear: { minHeight: 48, justifyContent: 'center', paddingHorizontal: SPACING.lg },
  clearText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary },
  apply: { flex: 1 },
});
