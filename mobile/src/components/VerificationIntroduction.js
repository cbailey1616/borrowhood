import React from 'react';
import { Text, View, StyleSheet, useWindowDimensions } from 'react-native';
import HapticPressable from './HapticPressable';
import VerificationComparison from './VerificationComparison';
import FeedWoodlandBackdrop from './FeedWoodlandBackdrop';
import Icon from './Icon';
import { COLORS, SPACING, TYPOGRAPHY } from '../utils/config';

export function useCompactVerification() {
  const { height, fontScale } = useWindowDimensions();
  return height < 740 || fontScale > 1.2;
}

export default function VerificationIntroduction({
  title = 'Borrow across town',
  subtitle,
  onLater,
}) {
  const { width } = useWindowDimensions();
  const compact = useCompactVerification();
  return (
    <>
      {compact && onLater && <HapticPressable style={styles.later} onPress={onLater}
        testID="Identity.button.skipForNow" accessibilityLabel="Later" accessibilityHint="Skip identity verification for now">
        <Text style={styles.laterLabel}>Later</Text>
      </HapticPressable>}
      {!compact && (
        <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.scene}>
          <FeedWoodlandBackdrop sceneIndex={2} height={126} width={Math.min(width, 520)} />
          <Icon name="home" size={54} illustrated style={styles.house} />
        </View>
      )}
      <Text style={[styles.title, compact && { marginTop: 0 }]} accessibilityRole="header">{title}</Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      <Text style={styles.privacy}>Stripe checks your photo ID and a selfie. Other members won’t see either.</Text>
      <VerificationComparison collapsible compact={compact} />
      <Text style={styles.lock}>You’ll keep the name you chose. Verification locks your first name, last name, and town. You can still edit your display name.</Text>
    </>
  );
}

const styles = StyleSheet.create({
  later: { alignSelf: 'flex-end', minHeight: 44, minWidth: 56, alignItems: 'center', justifyContent: 'center' },
  laterLabel: { ...TYPOGRAPHY.button, color: COLORS.primary },
  lock: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, marginTop: SPACING.md },
  scene: { height: 126, marginHorizontal: -SPACING.lg, alignItems: 'center' },
  house: { marginTop: 21 },
  title: { ...TYPOGRAPHY.h1, color: COLORS.text, textAlign: 'center', marginTop: 10 },
  subtitle: { ...TYPOGRAPHY.body, color: COLORS.text, textAlign: 'center', marginTop: 8 },
  privacy: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary, textAlign: 'center', paddingHorizontal: 10, marginTop: 10, marginBottom: 18 },
});
