import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../utils/config';
import HapticPressable from './HapticPressable';
import Icon from './Icon';
import PopupLayer from './PopupLayer';
import SheetDismissArea from './SheetDismissArea';

// Explain the same audience choices and identity badge members see in the app.
// Opening the guide never starts an identity check or requests permissions.
const details = [
  {
    icon: 'people',
    title: 'Choose who sees your post',
    body: 'Share with friends, your neighborhood or your town. To keep an item private, choose Only me.',
  },
  {
    icon: 'identity-seal',
    title: 'Check a neighbor’s profile',
    body: 'The checkmark means Stripe verified their identity. You can also see completed exchanges and feedback from neighbors.',
  },
  {
    icon: 'calendar',
    title: 'Keep track of each loan',
    body: 'You approve requests for your items. Arrange pickup in a direct message, see the due date and confirm the return.',
  },
];

export default function BorrowingGuide({ disabled }) {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const close = () => setVisible(false);
  return <>
    <HapticPressable onPress={() => setVisible(true)} disabled={disabled}
      accessibilityLabel="Sharing and ID checks" accessibilityState={{ disabled: !!disabled, expanded: visible }}
      style={styles.link}>
      <Icon name="shield-outline" size={20} color={COLORS.primary} illustrated={false} />
      <Text style={styles.linkText}>Sharing and ID checks</Text>
      <Icon name="chevron-forward" size={16} color={COLORS.primary} illustrated={false} />
    </HapticPressable>
    {visible && <PopupLayer visible onRequestClose={close}>
      <View style={[styles.overlay, { paddingTop: insets.top + SPACING.lg, paddingLeft: insets.left, paddingRight: insets.right }]}
        onAccessibilityEscape={close}>
        <Pressable accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
        <View style={[styles.sheet, { paddingBottom: Math.max(SPACING.lg, insets.bottom) }]} accessibilityViewIsModal>
          <SheetDismissArea onDismiss={close} style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>How borrowing works</Text>
            <HapticPressable accessibilityLabel="Close guide" onPress={close} style={styles.close}>
              <Icon name="close" size={22} color={COLORS.primary} illustrated={false} />
            </HapticPressable>
          </SheetDismissArea>
          <ScrollView bounces={false} contentContainerStyle={styles.content}>
            {details.map(({icon, title, body}) => (
              <View key={icon} style={styles.row}>
                <Icon name={icon} color={COLORS.primary} size={26} illustrated={icon !== 'identity-seal'} />
                <View style={styles.copy}>
                  <Text accessibilityRole="header" style={styles.label}>{title}</Text>
                  <Text style={styles.body}>{body}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </PopupLayer>}
  </>;
}

const styles = StyleSheet.create({
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: SPACING.xs, marginBottom: SPACING.md },
  linkText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, flexShrink: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: COLORS.overlay },
  sheet: { width: '100%', maxWidth: 560, maxHeight: '100%', alignSelf: 'center', backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, paddingTop: SPACING.lg },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: SPACING.xl, paddingRight: SPACING.md },
  title: { ...TYPOGRAPHY.title2, color: COLORS.primaryDark, flex: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: SPACING.xl, gap: SPACING.xl },
  row: { flexDirection: 'row', gap: SPACING.md },
  copy: { flex: 1, gap: SPACING.xs },
  label: { ...TYPOGRAPHY.headline, color: COLORS.text },
  body: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary },
});
