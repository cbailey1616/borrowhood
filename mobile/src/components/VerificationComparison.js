import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import HapticPressable from './HapticPressable';
import Icon from './Icon';
import { COLORS, RADIUS, TYPOGRAPHY } from '../utils/config';

function Benefit({ icon, title, children, compact }) {
  return (
    <View style={[styles.row, compact && styles.compactRow]} accessible>
      <Icon name={icon} size={28} color={COLORS.primary} />
      <View style={styles.copy}>
        <Text style={styles.heading}>{title}</Text>
        <Text style={styles.detail}>{children}</Text>
      </View>
    </View>
  );
}

// Keep the distinction readable even before native illustration decoding finishes.
export default function VerificationComparison({ collapsible = false, compact = false }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <View style={styles.card}>
        <Benefit compact={compact} icon="people" title="Meet more lenders">
          See who’s lending across town and ask to borrow their items.
        </Benefit>
        <View style={styles.rule} />
        <Benefit compact={compact} icon="identity-seal" title="A badge on your profile">
          Neighbors can see you’ve verified your identity.
        </Benefit>
      </View>
      <View style={styles.optional}>
        <Text style={styles.detail}>You can still borrow from friends and neighbors without verifying.</Text>
        {collapsible && (
          <HapticPressable onPress={() => setExpanded(value => !value)}
            accessibilityState={{ expanded }} style={styles.toggle}>
            <Text style={styles.link}>{expanded ? 'Show less' : 'What else can I do?'}</Text>
            <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.primary} />
          </HapticPressable>
        )}
        {(!collapsible || expanded) && (
          <Text style={[styles.detail, !collapsible && styles.extra]} accessibilityLiveRegion="polite">
            You can buy items, claim giveaways, post Wanted requests and preview Town listings. Lenders’ names stay hidden in previews unless they’ve shared with your circles.
          </Text>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, borderWidth: 1, borderColor: COLORS.borderLight, paddingHorizontal: 18 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 14 },
  compactRow: { paddingVertical: 9 },
  rule: { marginLeft: 42, height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border },
  copy: { flex: 1, gap: 4 },
  heading: { ...TYPOGRAPHY.headline, color: COLORS.text },
  detail: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary },
  optional: { marginTop: 14, paddingHorizontal: 6 },
  toggle: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', minHeight: 44 },
  link: { ...TYPOGRAPHY.buttonCaption, flexShrink: 1, color: COLORS.primary },
  extra: { marginTop: 8 },
});
