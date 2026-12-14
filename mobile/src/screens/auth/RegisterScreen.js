import TextInput from '../../components/AppTextInput';
import useNavigationTask from '../../hooks/useNavigationTask';
import { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import HapticPressable from '../../components/HapticPressable';
import { Ionicons } from '../../components/Icon';
import { useAuth } from '../../context/AuthContext';
import { useError } from '../../context/ErrorContext';
import { COLORS, BASE_URL, SPACING, RADIUS, TYPOGRAPHY, ENABLE_PAID_TIERS } from '../../utils/config';

export default function RegisterScreen({ navigation }) {
  const startNavigationTask = useNavigationTask(navigation);
  const { register } = useAuth();
  const { showError } = useError();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    referralCode: '',
  });
  const [showPhone, setShowPhone] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const submitting = useRef(false);
  const fieldProps = name => ({
    editable: !isLoading,
    onFocus: () => setFocusedField(name),
    onBlur: () => setFocusedField(current => current === name ? null : current),
  });

  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleRegister = async () => {
    if (submitting.current) return;
    const { password, confirmPassword } = formData;
    const firstName = formData.firstName.trim();
    const lastName = formData.lastName.trim();
    const email = formData.email.trim();

    if (!firstName || !lastName || !email || !password) {
      showError({
        type: 'validation',
        title: 'Complete your details',
        message: 'Enter your first and last name, email address and password.',
      });
      return;
    }

    if (password.length < 8) {
      showError({
        type: 'validation',
        title: 'Choose a longer password',
        message: 'Use at least 8 characters.',
      });
      return;
    }

    if (password !== confirmPassword) {
      showError({
        type: 'validation',
        title: 'Passwords don’t match',
        message: 'Enter the same password in both fields.',
      });
      return;
    }

    const isCurrent = startNavigationTask();
    submitting.current = true;
    setShowPassword(false);
    setIsLoading(true);
    try {
      const challenge = await register({ firstName, lastName, email, phone: formData.phone.trim() || undefined, password, referralCode: formData.referralCode.trim() || undefined });
      if (!isCurrent()) return;
      navigation.navigate('VerifySignupEmail', challenge);
    } catch (error) {
      if (!isCurrent()) return;
      showError({
        message: error.message || 'Couldn\'t create your account right now. Please check your connection and try again.',
      });
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          <HapticPressable
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={22} color={COLORS.primary} />
          </HapticPressable>

          <Text style={styles.title} accessibilityRole="header">Create account</Text>
          <Text style={styles.subtitle}>We’ll email you a six-digit code to confirm your address.</Text>

          <View style={styles.form}>
            <View style={styles.row}>
              <View style={[styles.inputContainer, styles.nameField]}>
                <Text style={styles.label}>First name</Text>
                <TextInput
                  {...fieldProps('firstName')}
                  style={[styles.input, focusedField === 'firstName' && styles.focusedInput]}
                  value={formData.firstName}
                  onChangeText={(v) => updateField('firstName', v)}
                  autoComplete="given-name"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="words"
                  testID="Register.input.firstName"
                  accessibilityLabel="First name"
                />
              </View>
              <View style={[styles.inputContainer, styles.nameField]}>
                <Text style={styles.label}>Last name</Text>
                <TextInput
                  {...fieldProps('lastName')}
                  style={[styles.input, focusedField === 'lastName' && styles.focusedInput]}
                  value={formData.lastName}
                  onChangeText={(v) => updateField('lastName', v)}
                  autoComplete="family-name"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="words"
                  testID="Register.input.lastName"
                  accessibilityLabel="Last name"
                />
              </View>
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                {...fieldProps('email')}
                style={[styles.input, focusedField === 'email' && styles.focusedInput]}
                value={formData.email}
                onChangeText={(v) => updateField('email', v)}
                placeholder="you@example.com"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect={false}
                testID="Register.input.email"
                accessibilityLabel="Email address"
              />
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Password</Text>
              <View style={[styles.passwordContainer, focusedField === 'password' && styles.focusedInput]}>
                <TextInput
                  {...fieldProps('password')}
                  style={styles.passwordInput}
                  value={formData.password}
                  onChangeText={(v) => updateField('password', v)}
                  placeholder="At least 8 characters"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  testID="Register.input.password"
                  accessibilityLabel="Password"
                />
                <HapticPressable
                  onPress={() => setShowPassword(value => !value)}
                  accessibilityLabel={showPassword ? 'Hide both passwords' : 'Show both passwords'}
                  disabled={isLoading}
                  style={styles.eyeButton}
                  haptic="selection"
                >
                  <Text maxFontSizeMultiplier={1.4} style={styles.eyeButtonText}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </HapticPressable>
              </View>
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Confirm password</Text>
              <TextInput
                {...fieldProps('confirmPassword')}
                style={[styles.input, focusedField === 'confirmPassword' && styles.focusedInput]}
                value={formData.confirmPassword}
                onChangeText={(v) => updateField('confirmPassword', v)}
                placeholder="Re-enter your password"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                testID="Register.input.confirmPassword"
                accessibilityLabel="Confirm password"
              />
            </View>
            {showPhone ? (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Phone (optional)</Text>
                <TextInput
                  {...fieldProps('phone')}
                  style={[styles.input, focusedField === 'phone' && styles.focusedInput]}
                  value={formData.phone}
                  onChangeText={(v) => updateField('phone', v)}
                  placeholder="(555) 123-4567"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  accessibilityLabel="Phone number"
                  autoFocus
                />
              </View>
            ) : (
              <HapticPressable disabled={isLoading} style={styles.addPhone} onPress={() => setShowPhone(true)}>
                <Ionicons name="add" size={18} color={COLORS.primary} />
                <Text style={styles.phoneText}>Add a phone number (optional)</Text>
              </HapticPressable>
            )}
            {ENABLE_PAID_TIERS && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Referral code (optional)</Text>
                <TextInput
                  {...fieldProps('referralCode')}
                  style={[styles.input, focusedField === 'referralCode' && styles.focusedInput]}
                  value={formData.referralCode}
                  onChangeText={(v) => updateField('referralCode', v)}
                  placeholder="BH-XXXXXXXX"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
              </View>
            )}
            <HapticPressable scaleDown={0.97}
              style={[styles.registerButton, isLoading && styles.registerButtonDisabled]}
              onPress={handleRegister}
              disabled={isLoading}
              testID="Register.button.createAccount"
              accessibilityState={{ busy: isLoading, disabled: isLoading }}
              accessibilityLabel="Create account"
              accessibilityRole="button"
            >
              {isLoading ? (
                <ActivityIndicator color={COLORS.surface} />
              ) : (
                <Text maxFontSizeMultiplier={1.4} style={styles.registerButtonText}>Create Account</Text>
              )}
            </HapticPressable>
            <Text style={styles.terms}>
              By creating an account, you agree to our{' '}
              <Text accessibilityRole="link" maxFontSizeMultiplier={1.4} style={styles.termsLink} onPress={() => Linking.openURL(`${BASE_URL}/terms`)}>
                Terms of Service
              </Text>
              {' '}and{' '}
              <Text accessibilityRole="link" maxFontSizeMultiplier={1.4} style={styles.termsLink} onPress={() => Linking.openURL(`${BASE_URL}/privacy`)}>
                Privacy Policy
              </Text>
            </Text>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <HapticPressable onPress={() => navigation.navigate('Login')} >
              <Text maxFontSizeMultiplier={1.4} style={styles.footerLink}>Sign in</Text>
            </HapticPressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    width: '100%', maxWidth: 560, alignSelf: 'center',
    paddingHorizontal: SPACING.xl,
  },
  backButton: {
    width: 44, height: 52, alignItems: 'center', justifyContent: 'center',
    marginLeft: -10, marginBottom: SPACING.lg,
  },
  title: {
    ...TYPOGRAPHY.largeTitle,
    color: COLORS.primaryDark,
    marginBottom: SPACING.sm,
  },
  subtitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xxl,
  },
  form: { gap: SPACING.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  nameField: { flexGrow: 1, flexBasis: 140 },
  addPhone: {
    minHeight: 44, alignSelf: 'flex-start', alignItems: 'center',
    flexDirection: 'row', gap: SPACING.xs,
  },
  phoneText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, flexShrink: 1 },
  inputContainer: {
    gap: SPACING.sm,
  },
  label: {
    ...TYPOGRAPHY.buttonSmall,
    color: COLORS.text,
  },
  focusedInput: { borderColor: COLORS.primary, backgroundColor: COLORS.surface },
  input: {
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
    ...TYPOGRAPHY.body,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    color: COLORS.text,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
    ...TYPOGRAPHY.body,
    color: COLORS.text,
  },
  eyeButton: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
  },
  eyeButtonText: {
    color: COLORS.primary,
    ...TYPOGRAPHY.buttonCaption,
  },
  registerButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.lg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  registerButtonDisabled: {
    opacity: 0.7,
  },
  registerButtonText: {
    color: COLORS.surface,
    ...TYPOGRAPHY.headline,
  },
  terms: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  termsLink: {
    color: COLORS.primary,
    textDecorationLine: 'underline',
    fontFamily: 'DMSans_500Medium',
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingVertical: SPACING.xl,
  },
  footerText: {
    color: COLORS.textSecondary,
    ...TYPOGRAPHY.footnote,
  },
  footerLink: {
    color: COLORS.primary,
    ...TYPOGRAPHY.buttonCaption,
  },
});
