import VerificationIntroduction, { useCompactVerification } from '../components/VerificationIntroduction';
import useNavigationTask from '../hooks/useNavigationTask';
import VerificationPurchaseActions from '../components/VerificationPurchaseActions';
import useVerificationOffer from '../hooks/useVerificationOffer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native';
import { ENABLE_PAYMENTS } from '../utils/config';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator, } from 'react-native';
import { Ionicons } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import api from '../services/api';
import HapticPressable from '../components/HapticPressable';
import GateStepper from '../components/GateStepper';
import { isUserVerified } from '../utils/auth';

export default function IdentityVerificationScreen({ navigation, route }) {
  const compact = useCompactVerification();
  const { user, refreshUser } = useAuth();
  const startNavigationTask = useNavigationTask(navigation, `${user?.id || ''}:${route?.params?.source || ''}`);
  const purchase = useVerificationOffer(navigation, startNavigationTask, user?.id);
  const source = route?.params?.source || 'generic';
  const insets = useSafeAreaInsets();
  const totalSteps = route?.params?.totalSteps;
  const hasAutoChained = useRef(false);
  const { showError } = useError();
  const [status, setStatus] = useState(null); // none, pending, processing, requires_input, verified
  const [loading, setLoading] = useState(true);

  const loadStatus = useCallback(async () => {
    const isCurrent = startNavigationTask();
    if (!isCurrent()) return;
    setLoading(true);
    try {
      const result = await api.getVerificationStatus();
      if (!isCurrent()) return;
      setStatus(result.status);
      if (isUserVerified(result)) {
        await refreshUser();
        if (!isCurrent()) return;
        // Auto-chain if source is provided and we haven't already
        if (source !== 'generic' && !hasAutoChained.current) {
          hasAutoChained.current = true;
          if (source === 'onboarding') {
            navigation.navigate('OnboardingComplete');
          } else if (source === 'town_browse') {
            navigation.goBack();
          }
        }
      }
    } catch (err) {
      if (!isCurrent()) return;
      console.error('Failed to load verification status:', err);
      setStatus('none');
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [source, totalSteps, navigation, refreshUser, startNavigationTask, user?.id]);

  useEffect(() => {
    loadStatus();
    const unsubscribe = navigation?.addListener?.('focus', loadStatus);
    return () => unsubscribe?.();
  }, [loadStatus, navigation]);

  const handleVerify = async () => {
    const isCurrent = startNavigationTask();
    try {
      const result = await purchase.verify(isCurrent);
      if (!result || !isCurrent()) return;

      setStatus(isUserVerified(result) ? 'verified' : 'submitted');
      await refreshUser();
    } catch (err) {
      if (!isCurrent()) return;

      showError({
        message: err.message || 'Couldn\'t start verification right now. Please check your connection and try again.',
        type: 'network',
      });
    }
  };

  if (loading || status === null) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.spinner} />
      </View>
    );
  }

  // Already verified
  if (status === 'verified') {
    const handleVerifiedDone = () => {
      if (source === 'onboarding') {
        navigation.navigate('OnboardingComplete');
      } else if (source === 'town_browse') {
        navigation.goBack();
      } else {
        navigation.goBack();
      }
    };

    return (
      <View style={styles.container}>
        {source !== 'generic' && totalSteps && (
          <GateStepper currentStep={2} totalSteps={totalSteps} source={source} />
        )}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} bounces={false}>
          <View style={styles.iconContainer} testID="Identity.status.verified" accessibilityLabel="Verified" accessibilityRole="image">
            <View style={styles.successCircle}>
              <Ionicons name="shield-checkmark" size={48} color={COLORS.primary} illustrated />
            </View>
          </View>
          <Text style={styles.title}>You’re verified</Text>
          <Text style={styles.subtitle}>
            You’re ready to borrow across town.
          </Text>
          <HapticPressable scaleDown={0.97}
            style={styles.primaryButton}
            onPress={handleVerifiedDone}
            haptic={null}
          >
            <Text style={styles.primaryButtonText}>
              {ENABLE_PAYMENTS && source === 'rental_listing' ? 'Continue' : 'Done'}
            </Text>
          </HapticPressable>
        </ScrollView>
      </View>
    );
  }

  // Submitted — processing is not a successful identity verification.
  if (status === 'submitted' || status === 'processing') {
    const handleContinue = () => {
      if (source === 'onboarding') {
        navigation.navigate('OnboardingComplete');
      } else if (source === 'town_browse') {
        navigation.goBack();
      } else {
        navigation.goBack();
      }
    };

    return (
      <View style={styles.container}>
        {source !== 'generic' && totalSteps && (
          <GateStepper currentStep={2} totalSteps={totalSteps} source={source} />
        )}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.content, styles.processingContent]} bounces={false}>
          <View style={styles.processingIndicator} testID="Identity.status.submitted" accessibilityLabel="Verification processing" accessibilityRole="image">
            <Ionicons name="time" size={22} color={COLORS.warning} />
          </View>
          <Text style={[styles.title, styles.processingCopy]}>We’re checking your ID</Text>
          <Text style={[styles.subtitle, styles.processingCopy]}>
            Stripe is reviewing your verification. You can keep browsing and posting while you wait.
          </Text>
          <Text style={[styles.graceNotice, styles.processingCopy]}>
            Your verified badge will appear once verification is complete.
          </Text>
          <HapticPressable scaleDown={0.97}
            style={styles.primaryButton}
            onPress={handleContinue}
            haptic={null}
          >
            <Text style={styles.primaryButtonText}>
              {ENABLE_PAYMENTS && source === 'rental_listing' ? 'Continue' : 'Start exploring'}
            </Text>
          </HapticPressable>
        </ScrollView>
      </View>
    );
  }

  // Needs input / failed — show retry
  const needsRetry = status === 'requires_input';

  const listing = ENABLE_PAYMENTS && source === 'rental_listing';
  const title = needsRetry ? 'Finish your ID check' : listing ? 'Verify to list items' : undefined;
  const subtitle = needsRetry ? 'Stripe needs a little more information. Please try again.' : undefined;

  const skip = () => source === 'onboarding' ? navigation.navigate('OnboardingComplete') : navigation.goBack();
  const actions = (
    <View style={[styles.actionFooter, { paddingBottom: Math.max(insets.bottom, SPACING.md) }]}>
      <View style={styles.readableWidth}>
        <VerificationPurchaseActions purchase={purchase} onVerify={handleVerify} testID="Identity.button.verify" />
        {!compact && <HapticPressable pressedBackgroundColor={COLORS.cardHover}
          style={styles.tertiaryButton}
          onPress={skip}
          haptic={null}
          testID="Identity.button.skipForNow"
          accessibilityLabel="Skip for now"
        >
          <Text maxFontSizeMultiplier={1.4} style={styles.tertiaryButtonText}>Skip for now</Text>
        </HapticPressable>}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {source !== 'generic' && totalSteps && (
        <GateStepper currentStep={2} totalSteps={totalSteps} source={source} />
      )}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.introductionContent}>
        <View style={styles.readableWidth}>
          <VerificationIntroduction title={title} subtitle={subtitle} onLater={skip} />
        </View>
        {actions}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  content: {
    flexGrow: 1,
    padding: SPACING.xl,
    justifyContent: 'center',
  },
  processingContent: { justifyContent: 'flex-start' },
  processingIndicator: { alignItems: 'flex-start', marginBottom: SPACING.lg },
  processingCopy: { textAlign: 'left' },
  introductionContent: { flexGrow: 1, paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm },
  readableWidth: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  actionFooter: { marginTop: 'auto', paddingTop: SPACING.lg },
  iconContainer: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  successCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.tints.primary20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...TYPOGRAPHY.h1,
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  subtitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: SPACING.md,
  },
  graceNotice: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.warning,
    textAlign: 'center',
    marginBottom: SPACING.xxl,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.lg,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: COLORS.white,
    ...TYPOGRAPHY.button,
    fontSize: TYPOGRAPHY.body.fontSize,
  },
  tertiaryButton: {
    minHeight: 44,
    borderRadius: RADIUS.full,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  tertiaryButtonText: {
    color: COLORS.primary,
    ...TYPOGRAPHY.buttonCaption,
  },
});
