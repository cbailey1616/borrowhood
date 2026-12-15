import { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  ScrollView,
} from 'react-native';
import Animated, { FadeInUp, FadeOutUp, FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PopupLayer from '../components/PopupLayer';
import { BlurView } from 'expo-blur';
import { Ionicons } from '../components/Icon';
import HapticPressable from '../components/HapticPressable';
import { haptics } from '../utils/haptics';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, CARD_SURFACE } from '../utils/config';
import useReduceMotion from '../hooks/useReduceMotion';

const ErrorContext = createContext(null);


// Error type configurations
const ERROR_CONFIGS = {
  network: {
    icon: 'cloud-offline-outline',
    title: 'Connection Issue',
    defaultMessage: 'Please check your internet connection and try again.',
    primaryAction: 'Try Again',
  },
  auth: {
    icon: 'lock-closed-outline',
    title: 'Authentication Required',
    defaultMessage: 'Please sign in to continue.',
    primaryAction: 'Sign In',
  },
  validation: {
    icon: 'alert-circle-outline',
    title: 'Oops!',
    defaultMessage: 'Please check your input and try again.',
    primaryAction: 'Got It',
  },
  permission: {
    icon: 'shield-outline',
    title: 'Permission Needed',
    defaultMessage: 'This action requires additional permissions.',
    primaryAction: 'Got It',
  },
  verification: {
    icon: 'checkmark-shield-outline',
    title: 'Verification Required',
    defaultMessage: 'Please verify your identity to continue.',
    primaryAction: 'Verify Now',
  },
  subscription: {
    icon: 'star-outline',
    title: 'Upgrade Required',
    defaultMessage: 'This feature requires a subscription upgrade.',
    primaryAction: 'View Plans',
  },
  community: {
    icon: 'home-outline',
    title: 'Join a Neighborhood',
    defaultMessage: 'Join a neighborhood to access this feature.',
    primaryAction: 'Find Neighborhood',
  },
  notFound: {
    icon: 'search-outline',
    title: 'Not Found',
    defaultMessage: 'The item you\'re looking for doesn\'t exist.',
    primaryAction: 'Go Back',
  },
  success: {
    icon: 'checkmark-circle-outline',
    title: 'Success',
    defaultMessage: 'Operation completed successfully.',
    primaryAction: 'OK',
  },
  generic: {
    icon: 'warning-outline',
    title: 'Something Went Wrong',
    defaultMessage: 'An unexpected error occurred. Please try again.',
    primaryAction: 'Dismiss',
  },
};

// Helper to detect error type from message
function detectErrorType(message) {
  const msg = (message || '').toLowerCase();

  if (msg.includes('network') || msg.includes('connection') || msg.includes('fetch')) {
    return 'network';
  }
  if ((msg.includes('unauthorized') || msg.includes('sign in') || msg.includes('login') || msg.includes('token')) && !msg.includes('password')) {
    return 'auth';
  }
  if (msg.includes('verification') || msg.includes('verify')) {
    return 'verification';
  }
  if (msg.includes('subscription') || msg.includes('upgrade') || msg.includes('tier')) {
    return 'subscription';
  }
  if (msg.includes('neighborhood') || msg.includes('community')) {
    return 'community';
  }
  if (msg.includes('not found') || msg.includes('doesn\'t exist')) {
    return 'notFound';
  }
  if (msg.includes('required') || msg.includes('invalid') || msg.includes('please enter')) {
    return 'validation';
  }
  if (msg.includes('permission') || msg.includes('access denied')) {
    return 'permission';
  }

  return 'generic';
}

function Toast({ toast, onRemove }) {
  const reduceMotion = useReduceMotion();
  return (
    <Animated.View
      entering={reduceMotion ? undefined : (toast.actionLabel ? FadeInDown : FadeInUp).duration(150)}
      exiting={reduceMotion ? undefined : (toast.actionLabel ? FadeOutDown : FadeOutUp).duration(120)}
      style={[
        styles.toast,
        toast.type === 'success' && styles.toastSuccess,
      ]}
    >
      <Ionicons
        name={toast.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
        size={20}
        color={toast.type === 'success' ? COLORS.secondary : COLORS.danger}
      />
      <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.4} style={styles.toastText}>{toast.message}</Text>
      {toast.actionLabel && (
        <HapticPressable accessibilityLabel={toast.actionLabel} scaleDown={0.96}
          onPress={() => onRemove(toast.id, true)} style={styles.toastAction}>
          <Text maxFontSizeMultiplier={1.4} style={styles.actionLabel}>{toast.actionLabel}</Text>
        </HapticPressable>
      )}
      <HapticPressable accessibilityLabel="Dismiss notification" onPress={() => onRemove(toast.id)} haptic={null} style={styles.toastDismiss}>
        <Ionicons name="close" size={16} color={COLORS.textMuted} />
      </HapticPressable>
    </Animated.View>
  );
}

export function ErrorProvider({ children, navigationRef }) {
  const reduceMotion = useReduceMotion();
  const { top, bottom } = useSafeAreaInsets();
  const [error, setError] = useState(null);
  const pendingAction = useRef(null);
  const [toasts, setToasts] = useState([]);
  const toastSequence = useRef(0);
  const liveToasts = useRef(new Map());

  const showError = useCallback(({
    type,
    title,
    message,
    primaryAction,
    secondaryAction,
    onPrimaryPress,
    onPrimaryAction,
    onSecondaryPress,
    onDismiss,
    haptic = null,
  }) => {
    const detectedType = type || detectErrorType(message);
    const config = ERROR_CONFIGS[detectedType] || ERROR_CONFIGS.generic;

    if (haptic && haptics[haptic]) haptics[haptic]();

    setError({
      type: detectedType,
      icon: config.icon,
      title: title || config.title,
      message: message || config.defaultMessage,
      primaryAction: primaryAction || (detectedType === 'network' && !onPrimaryPress && !onPrimaryAction ? 'Got it' : config.primaryAction),
      secondaryAction,
      onPrimaryPress: onPrimaryPress || onPrimaryAction,
      onSecondaryPress,
      onDismiss,
    });
  }, []);

  const removeToast = useCallback((id, invoke = false) => {
    const entry = liveToasts.current.get(id);
    if (!entry) return;
    // Retire the callback before an asynchronous action can be tapped again.
    liveToasts.current.delete(id);
    clearTimeout(entry.timer);
    setToasts(prev => prev.filter(t => t.id !== id));
    if (invoke) entry.action?.onPress();
    else entry.action?.onDismiss?.();
  }, []);

  useEffect(() => {
    const live = liveToasts.current;
    return () => {
      for (const { timer, action } of live.values()) {
        clearTimeout(timer);
        action?.onDismiss?.();
      }
      live.clear();
    };
  }, []);

  // Auto-dismiss error modal on navigation change (e.g. swipe back)
  // so it never blocks touches on the underlying screen
  useEffect(() => {
    const nav = navigationRef?.current;
    if (!nav) return;
    const unsubscribe = nav.addListener('state', () => {
      setError(null);
      // An Undo belongs to its source screen/account.
      for (const [id, entry] of liveToasts.current) {
        if (entry.action) removeToast(id);
      }
    });
    return unsubscribe;
  }, [navigationRef, removeToast]);

  const showToast = useCallback((message, type = 'error', haptic = null, action = null) => {
    const id = ++toastSequence.current;
    if (haptic && haptics[haptic]) haptics[haptic]();
    // Keep only one undo and one informational message on screen.
    for (const [previous, entry] of liveToasts.current) {
      if (Boolean(action) === Boolean(entry.action)) removeToast(previous);
    }
    const timer = setTimeout(() => removeToast(id), action ? 6000 : 3000);
    liveToasts.current.set(id, { timer, action });
    setToasts(prev => [...prev, { id, message, type, actionLabel: action?.label }]);
    return () => removeToast(id);
  }, [removeToast]);

  const finishDismiss = useCallback(() => {
    const action = pendingAction.current; pendingAction.current = null; action?.();
  }, []);
  const closeError = useCallback(action => { pendingAction.current = action; setError(null); }, []);
  useEffect(() => { if (!error && Platform.OS !== 'ios') finishDismiss(); }, [error, finishDismiss]);
  const dismissError = useCallback(() => closeError(error?.onDismiss), [error, closeError]);

  const handlePrimaryPress = useCallback(() => {
    closeError(() => {
      if (error?.onPrimaryPress) return error.onPrimaryPress();
      if (!navigationRef?.current) return;
      const routes = { auth: 'Auth', verification: 'IdentityVerification', subscription: 'Subscription', community: 'JoinCommunity' };
      if (routes[error?.type]) navigationRef.current.navigate(routes[error.type]);
      else if (error?.type === 'notFound') navigationRef.current.goBack();
    });
  }, [error, navigationRef, closeError]);
  const handleSecondaryPress = useCallback(() => closeError(error?.onSecondaryPress), [error, closeError]);

  const getIconColor = () => {
    if (error?.type === 'success') return COLORS.secondary;
    if (error?.type === 'subscription') return COLORS.warning;
    return COLORS.danger;
  };

  return (
    <ErrorContext.Provider value={{ showError, showToast, dismissError }}>
      {children}

      {/* Error Modal with Blur Backdrop */}
      <PopupLayer
        visible={!!error}
        onRequestClose={dismissError}
        onDismiss={finishDismiss}
      >
        <View style={styles.overlay}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.overlay }]} />

          <Animated.View
            entering={reduceMotion ? undefined : FadeInUp.springify().damping(15).stiffness(150)}
            style={styles.modalContent}
          >
            <ScrollView bounces={false} contentContainerStyle={styles.modalInner}>
            <View style={styles.iconContainer}>
              <Ionicons
                name={error?.icon || 'warning-outline'}
                size={22}
                illustrated={false}
                color={getIconColor()}
              />
            </View>

            <Text maxFontSizeMultiplier={1.4} style={styles.title}>{error?.title}</Text>
            <Text style={styles.message}>{error?.message}</Text>

            <View style={styles.buttonContainer}>
              {error?.secondaryAction && (
                <HapticPressable
                  style={styles.secondaryButton}
                  onPress={handleSecondaryPress}
                  haptic={null}
                >
                  <Text maxFontSizeMultiplier={1.4} style={styles.secondaryButtonText}>{error.secondaryAction}</Text>
                </HapticPressable>
              )}

              <HapticPressable
                style={[
                  styles.primaryButton,
                  error?.type === 'subscription' && styles.upgradeButton,
                  error?.type === 'success' && styles.successButton,
                ]}
                onPress={handlePrimaryPress}
                haptic={null}
                scaleDown={0.97}
              >
                <Text maxFontSizeMultiplier={1.4} style={styles.primaryButtonText}>{error?.primaryAction}</Text>
              </HapticPressable>
            </View>

            <HapticPressable accessibilityLabel="Close alert" style={styles.dismissButton} onPress={dismissError} haptic={null}>
              <Ionicons name="close" size={20} color={COLORS.primary} />
            </HapticPressable>
            </ScrollView>
          </Animated.View>
        </View>
      </PopupLayer>

      {/* Toast Messages with Reanimated Entering/Exiting */}
      {toasts.map(toast => (
        <View key={toast.id} pointerEvents="box-none" style={[styles.toastContainer,
          toast.actionLabel ? { bottom: Math.max(bottom, 16) + 88 } : { top: Math.max(top, 16) + 4 }]}>
          <Toast toast={toast} onRemove={removeToast} />
        </View>
      ))}
    </ErrorContext.Provider>
  );
}

export function useError() {
  const context = useContext(ErrorContext);
  if (!context) {
    throw new Error('useError must be used within ErrorProvider');
  }
  return context;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  modalContent: {
    ...CARD_SURFACE,
    borderRadius: RADIUS.xxl,
    width: '100%',
    maxWidth: 540,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalInner: { padding: 20 },
  iconContainer: {
    width: 22,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    ...TYPOGRAPHY.h2,
    color: COLORS.primary,
    marginBottom: SPACING.md,
    textAlign: 'left',
  },
  message: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'left',
    lineHeight: 22,
    marginBottom: SPACING.xl + SPACING.xs,
  },
  buttonContainer: {
    flexDirection: 'column',
    gap: SPACING.md,
    width: '100%',
  },
  primaryButton: {
    minHeight: 52,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  upgradeButton: {
    backgroundColor: COLORS.warning,
  },
  successButton: {
    backgroundColor: COLORS.secondary,
  },
  primaryButtonText: {
    color: COLORS.white,
    ...TYPOGRAPHY.button,
    textAlign: 'center',
  },
  secondaryButton: {
    minHeight: 52,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderGreen,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: COLORS.primary,
    ...TYPOGRAPHY.button,
    textAlign: 'center',
  },
  dismissButton: {
    position: 'absolute',
    top: SPACING.lg,
    right: SPACING.lg,
    width: 44, height: 44, borderRadius: RADIUS.full,
    alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surfaceElevated,
  },
  toastContainer: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  toast: {
    ...CARD_SURFACE,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.lg,
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.tints.danger40,
    width: '100%',
    maxWidth: 440,
  },
  toastSuccess: {
    borderColor: COLORS.tints.secondary40,
  },
  toastText: {
    color: COLORS.text,
    ...TYPOGRAPHY.footnote,
    flex: 1,
  },
  toastAction: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primaryDark },
  toastDismiss: { width: 44, height: 44, marginRight: -SPACING.sm, alignItems: 'center', justifyContent: 'center' },
});
