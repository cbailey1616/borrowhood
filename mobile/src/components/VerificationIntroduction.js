import React from 'react';
import { Text, View, StyleSheet, useWindowDimensions } from 'react-native';
import VerificationComparison from './VerificationComparison';
import FeedWoodlandBackdrop from './FeedWoodlandBackdrop';
import Icon from './Icon';
import { COLORS, SPACING, TYPOGRAPHY } from '../utils/config';

export default function VerificationIntroduction({
  title = 'Borrow across town',
  subtitle,
}) {
  const { width, height, fontScale } = useWindowDimensions();
  const compact = height < 740 || fontScale > 1.2;
  return (
    <>
      {!compact && (
        <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.scene}>
          <FeedWoodlandBackdrop sceneIndex={2} height={126} width={Math.min(width, 520)} />
          <Icon name="home" size={54} illustrated style={styles.house} />
        </View>
      )}
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      <Text style={styles.privacy}>Stripe checks your photo ID and a selfie. Other members won’t see either.</Text>
      <VerificationComparison collapsible />
    </>
  );
}

const styles = StyleSheet.create({
  scene: { height: 126, marginHorizontal: -SPACING.lg, alignItems: 'center' },
  house: { marginTop: 21 },
  title: { ...TYPOGRAPHY.h1, color: COLORS.text, textAlign: 'center', marginTop: 10 },
  subtitle: { ...TYPOGRAPHY.body, color: COLORS.text, textAlign: 'center', marginTop: 8 },
  privacy: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary, textAlign: 'center', paddingHorizontal: 10, marginTop: 10, marginBottom: 18 },
});
