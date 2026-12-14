import { View, Text, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTopReservedSpace } from '../context/ReservedRegionsContext';
import HapticPressable from './HapticPressable';
import Icon from './Icon';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../utils/config';

const steps = [1, 2];

export default function OnboardingLayout({
  step, title, description, children, buttonLabel, buttonTestID, onContinue,
  busy = false, disabled = false, error, note, secondaryActions,
  keyboardAvoiding = false, primaryAction, onBack, backDisabled = false,
}) {
  const insets = useSafeAreaInsets();
  const top = Math.max(insets.top, useTopReservedSpace());
  const { height, fontScale } = useWindowDimensions();
  const inlineActions = height < 600 || fontScale >= 1.4;
  const unavailable = busy || disabled;
  const actions = <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, SPACING.lg) }]}>
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {primaryAction || (buttonLabel && <HapticPressable scaleDown={0.97} accessibilityRole="button"
      testID={buttonTestID} accessibilityLabel={buttonLabel}
      accessibilityState={{ disabled: unavailable, busy }} disabled={unavailable}
      onPress={onContinue} style={styles.button}>
      {busy ? <ActivityIndicator color={COLORS.surface} /> :
        <Text style={styles.buttonText}>{buttonLabel}</Text>}
    </HapticPressable>)}
    {secondaryActions}
    {!!note && <Text style={styles.note}>{note}</Text>}
  </View>;

  return (
    <KeyboardAvoidingView style={[styles.page, { paddingLeft: insets.left, paddingRight: insets.right }]}
      enabled={keyboardAvoiding} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView key={step} style={styles.scroll} keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        contentContainerStyle={[styles.content, { paddingTop: top }]}>
        <View style={styles.column}>
          <View style={styles.navigation}>
            {onBack && <HapticPressable accessibilityRole="button" accessibilityLabel="Back"
              disabled={backDisabled || busy} onPress={onBack} style={styles.backButton}>
              <Icon name="chevron-back" size={22} color={COLORS.primary} />
            </HapticPressable>}
            <Text style={styles.navTitle}>Get started</Text>
          </View>
          {steps.includes(step) && <View style={styles.progress} accessible accessibilityRole="progressbar"
            accessibilityLabel="Getting started" accessibilityValue={{ min: 0, max: steps.length, now: step, text: `Step ${step} of ${steps.length}` }}>
            {steps.map(value => <View key={value} style={[styles.segment, value <= step && styles.segmentFilled]} />)}
          </View>}
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {!!description && <Text style={styles.description}>{description}</Text>}
          </View>
          {children}
        </View>
        {inlineActions && actions}
      </ScrollView>
      {!inlineActions && actions}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center' },
  column: { width: '100%', maxWidth: 568, paddingHorizontal: SPACING.xl, paddingBottom: SPACING.lg },
  navigation: { minHeight: 52, justifyContent: 'center', alignItems: 'center' },
  navTitle: { ...TYPOGRAPHY.headline, color: COLORS.text, textAlign: 'center', paddingHorizontal: 44 },
  backButton: { position: 'absolute', left: -10, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  progress: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: COLORS.border },
  segmentFilled: { backgroundColor: COLORS.primary },
  heading: { paddingTop: SPACING.xxl, paddingBottom: SPACING.xl, gap: SPACING.sm },
  title: { ...TYPOGRAPHY.largeTitle, color: COLORS.primaryDark },
  description: { ...TYPOGRAPHY.body, color: COLORS.textSecondary },
  footer: { width: '100%', maxWidth: 568, alignSelf: 'center', paddingHorizontal: SPACING.xl, paddingTop: SPACING.md },
  button: { minHeight: 52, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  buttonText: { ...TYPOGRAPHY.headline, color: COLORS.surface, textAlign: 'center' },
  note: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, textAlign: 'center', marginTop: SPACING.sm },
  error: { ...TYPOGRAPHY.bodySmall, color: COLORS.danger, marginBottom: SPACING.md },
});
