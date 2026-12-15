import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import HapticPressable from './HapticPressable';
import PopupLayer from './PopupLayer';
import { Ionicons } from './Icon';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY, CARD_SURFACE } from '../utils/config';

export default function VerifiedBadge({ size = 18, interactive = false }) {
  if (interactive) return <IdentityInfoBadge size={size} />;
  return <View accessible accessibilityLabel="Verified identity" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Ionicons name="identity-seal" size={size} color={COLORS.primary} />
  </View>;
}
export function VerificationDetailsRow() {
  return <IdentityInfoBadge row />;
}

function IdentityInfoBadge({ size, row = false }) {
  const [visible, setVisible] = useState(false);
  const close = () => setVisible(false);
  return <>
    <HapticPressable accessibilityRole="button" accessibilityLabel={row ? 'Identity verified. About identity checks' : 'Verified identity'}
      accessibilityHint="Learn about identity verification" hitSlop={row ? 0 : 8}
      onPress={event => { event?.stopPropagation?.(); setVisible(true); }}
      style={row ? styles.row : { width: size + 4, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}>
      {row ? <>
        <Ionicons name="identity-seal" size={22} color={COLORS.primary} />
        <View style={styles.copy}>
          <Text style={styles.label}>Identity verified</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
      </> : <Ionicons name="identity-seal" size={size} color={COLORS.primary} />}
    </HapticPressable>
    {visible && <PopupLayer visible onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
        <View style={styles.card} accessibilityViewIsModal>
          <ScrollView bounces={false} contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>Identity verified</Text>
            <Text style={styles.body}>This person verified their identity through Stripe.</Text>
            <Text style={styles.body}>Their neighbor rank reflects past exchanges. An ID check doesn’t guarantee a good exchange.</Text>
            <HapticPressable accessibilityRole="button" onPress={close} style={styles.button}><Text maxFontSizeMultiplier={1.4} style={styles.buttonText}>Got it</Text></HapticPressable>
          </ScrollView>
        </View>
      </View>
    </PopupLayer>}
  </>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACING.md, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: COLORS.borderLight, paddingVertical: SPACING.lg },
  copy: { flex: 1, gap: SPACING.xs },
  label: { ...TYPOGRAPHY.headline, color: COLORS.text },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: COLORS.overlay },
  card: { ...CARD_SURFACE, width: '100%', maxWidth: 400, maxHeight: '85%', backgroundColor: COLORS.surface, borderRadius: RADIUS.xl, overflow: 'hidden' },
  content: { alignItems: 'flex-start', padding: 24, gap: 16 },
  title: { ...TYPOGRAPHY.title2, color: COLORS.text, textAlign: 'left' },
  body: { ...TYPOGRAPHY.body, color: COLORS.textSecondary, textAlign: 'left' },
  button: { alignSelf: 'stretch', backgroundColor: COLORS.primary, borderRadius: RADIUS.lg, minHeight: 48, justifyContent: 'center', padding: 12 },
  buttonText: { ...TYPOGRAPHY.button, textAlign: 'center', color: COLORS.surface },
});
