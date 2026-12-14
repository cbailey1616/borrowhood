import TextInput from '../../components/AppTextInput';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import HapticPressable from '../../components/HapticPressable';
import Icon from '../../components/Icon';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../utils/config';

export default function VerifySignupEmailScreen({ route, navigation }) {
  const { verifySignupCode } = useAuth();
  const challenge = route.params || {};
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [codeFocused, setCodeFocused] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible?.() || false);
  const codeInput = useRef(null);
  const [deadline, setDeadline] = useState(() => Date.now() + (challenge.resendAfter ?? 60) * 1000);
  const [remaining, setRemaining] = useState(challenge.resendAfter ?? 60);
  useEffect(() => {
    const update = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) clearInterval(timer);
    };
    const timer = setInterval(update, 1000);
    update();
    return () => clearInterval(timer);
  }, [deadline]);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const confirm = async () => {
    if (busyRef.current || code.length !== 6 || !challenge.challengeId) return;
    busyRef.current = true; setBusy('verify'); setError(''); setNotice('');
    try {
      await verifySignupCode(challenge.challengeId, code);
      Keyboard.dismiss();
      // RootNavigator opens onboarding only after verification stores a valid session.
    } catch (err) { setError(err.message || 'Could not confirm your code. Please try again.'); }
    finally { busyRef.current = false; setBusy(''); }
  };
  const resend = async () => {
    if (busyRef.current || remaining > 0 || !challenge.challengeId) return;
    busyRef.current = true; setBusy('resend'); setError(''); setNotice('');
    try {
      const response = await api.resendSignupCode(challenge.challengeId);
      setCode(''); setDeadline(Date.now() + (response.resendAfter || 60) * 1000);
      setNotice('New code sent. Use the latest email.');
      codeInput.current?.focus();
    } catch (err) {
      setError(err.message || 'Could not resend your code. Please try again.');
      if (err.retryAfter) setDeadline(Date.now() + err.retryAfter * 1000);
    } finally { busyRef.current = false; setBusy(''); }
  };

  const canConfirm = !busy && code.length === 6 && !!challenge.challengeId;
  const canResend = !busy && !remaining && !!challenge.challengeId;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <HapticPressable onPress={() => navigation.goBack()} disabled={!!busy} accessibilityLabel="Back to create account" accessibilityRole="button" style={styles.back}>
          <Icon name="chevron-back" size={22} />
        </HapticPressable>
        <HapticPressable onPress={() => Linking.openURL('mailto:chris@borrowhood.net').catch(() => setError('Email chris@borrowhood.net for help.'))} accessibilityRole="link" accessibilityLabel="Get help" style={styles.helpButton}>
          <Text maxFontSizeMultiplier={1.4} style={styles.link}>Help</Text>
        </HapticPressable>
      </View>
      <ScrollView style={styles.screen} automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[styles.content, keyboardVisible && styles.contentCompact]} showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
        <Text accessibilityRole="header" style={styles.title}>Check your email</Text>
        <Text style={styles.body}>Enter the six-digit code we sent to</Text>
        <View style={styles.emailRow}>
          <Text style={styles.email}>{challenge.email}</Text>
          <HapticPressable onPress={() => navigation.goBack()} disabled={!!busy} accessibilityLabel="Change email address" accessibilityRole="button" style={styles.changeEmail}>
            <Text maxFontSizeMultiplier={1.4} style={styles.link}>Change</Text>
          </HapticPressable>
        </View>
        <View style={styles.codeEntry}>
          <View style={styles.codeSlots} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {Array.from({ length: 6 }, (_, index) => {
              const active = codeFocused && index === Math.min(code.length, 5);
              return (
                <View key={index} style={[styles.codeSlot, !!code[index] && styles.codeSlotFilled, active && styles.codeSlotActive, !!error && styles.codeSlotError]}>
                  {code[index] ? <Text maxFontSizeMultiplier={1.4} style={styles.digit}>{code[index]}</Text> : <View style={active ? styles.caret : styles.emptyDigit} />}
                </View>
              );
            })}
          </View>
          {/* One native input preserves paste, autofill and a single accessible field. */}
          <TextInput maxFontSizeMultiplier={1.4}
            ref={codeInput}
            testID="VerifySignup.input.code" accessibilityLabel="Six-digit email verification code"
            style={styles.codeInput} value={code} onChangeText={value => { setCode(value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
            onFocus={() => setCodeFocused(true)} onBlur={() => setCodeFocused(false)}
            keyboardType="number-pad" textContentType="oneTimeCode" autoComplete={Platform.OS === 'ios' ? 'one-time-code' : 'sms-otp'}
            autoFocus maxLength={12} autoCorrect={false} editable={!busy} caretHidden selectionColor="transparent" underlineColorAndroid="transparent"
          />
        </View>
        <Text style={styles.expiry}>The code expires in 10 minutes.</Text>
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {!!notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text>}
        <HapticPressable scaleDown={0.97} onPress={confirm} disabled={!canConfirm}
          accessibilityRole="button" accessibilityLabel="Verify email and continue"
          accessibilityState={{ busy: busy === 'verify', disabled: !canConfirm }}
          style={[styles.button, !canConfirm && styles.buttonDisabled]}>
          {busy === 'verify' ? <ActivityIndicator color={COLORS.primary} /> :
            <Text style={[styles.buttonText, !canConfirm && styles.buttonTextDisabled]}>Verify email</Text>}
        </HapticPressable>
        <HapticPressable onPress={resend} disabled={!canResend} accessibilityRole="button"
          accessibilityLabel="Resend code" accessibilityState={{ busy: busy === 'resend', disabled: !canResend }}
          accessibilityValue={remaining ? { text: `Available in ${remaining} seconds` } : undefined}
          style={styles.resendButton}>
          <Text maxFontSizeMultiplier={1.4} style={[styles.link, !canResend && styles.muted]}>
            {busy === 'resend' ? 'Sending…' : remaining > 0 ? `Resend in ${remaining}s` : 'Resend code'}
          </Text>
        </HapticPressable>
        <Text style={styles.hint}>No email? Check your spam or junk folder.</Text>
        <View style={styles.footer}>
          <Text style={styles.hint}>This confirms your email. You can verify your identity separately in Profile.</Text>
          <HapticPressable onPress={() => navigation.navigate('Login')} disabled={!!busy} accessibilityRole="button" style={styles.linkButton}>
            <Text maxFontSizeMultiplier={1.4} style={styles.link}>Sign in instead</Text>
          </HapticPressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.surface },
  header: { width: '100%', maxWidth: 560, alignSelf: 'center', minHeight: 52,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.xl },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  helpButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center',
    paddingHorizontal: SPACING.xl, paddingTop: SPACING.lg, paddingBottom: SPACING.lg },
  contentCompact: { paddingTop: SPACING.sm },
  title: { ...TYPOGRAPHY.largeTitle, color: COLORS.primaryDark, marginBottom: SPACING.sm },
  body: { ...TYPOGRAPHY.body, color: COLORS.textSecondary },
  emailRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  email: { ...TYPOGRAPHY.headline, color: COLORS.text, flex: 1 },
  changeEmail: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  codeEntry: { marginTop: SPACING.lg },
  codeSlots: { flexDirection: 'row', gap: SPACING.sm },
  codeSlot: { flex: 1, minWidth: 0, minHeight: 56, paddingVertical: SPACING.sm, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white,
    alignItems: 'center', justifyContent: 'center' },
  codeSlotFilled: { borderColor: COLORS.borderGreenStrong },
  codeSlotActive: { borderColor: COLORS.primary, borderWidth: 2 },
  codeSlotError: { borderColor: COLORS.danger },
  digit: { ...TYPOGRAPHY.title2, color: COLORS.primaryDark, fontVariant: ['tabular-nums'] },
  emptyDigit: { width: 5, height: 5, borderRadius: RADIUS.full, backgroundColor: COLORS.borderGreenStrong },
  caret: { width: 2, height: 22, borderRadius: 1, backgroundColor: COLORS.primary },
  codeInput: { ...StyleSheet.absoluteFill, color: 'transparent', backgroundColor: 'transparent',
    ...TYPOGRAPHY.title2, padding: 0, ...Platform.select({ web: { outlineStyle: 'none' } }) },
  expiry: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, marginTop: SPACING.sm },
  error: { ...TYPOGRAPHY.bodySmall, color: COLORS.danger, marginTop: SPACING.md },
  notice: { ...TYPOGRAPHY.bodySmall, color: COLORS.primary, marginTop: SPACING.md },
  button: { width: '100%', minHeight: 52, borderRadius: RADIUS.md, backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center', marginTop: SPACING.xl, padding: SPACING.lg },
  buttonText: { ...TYPOGRAPHY.headline, color: COLORS.surface },
  buttonDisabled: { backgroundColor: COLORS.primaryMuted, opacity: 1 },
  buttonTextDisabled: { color: COLORS.primary },
  resendButton: { minHeight: 44, marginTop: SPACING.sm, justifyContent: 'center', alignItems: 'center', opacity: 1 },
  hint: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, textAlign: 'center' },
  linkButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACING.md },
  link: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, textAlign: 'center' },
  muted: { color: COLORS.textSecondary },
  footer: { alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border,
    marginTop: SPACING.xl, paddingTop: SPACING.lg, gap: SPACING.sm },
});
