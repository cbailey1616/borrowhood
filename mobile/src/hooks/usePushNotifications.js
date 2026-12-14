import { cancelLegacyReturnReminders } from '../utils/returnReminders';
import { notificationDestination } from '../utils/notificationDestination';
import { notifyInboxChanged } from '../utils/inboxUpdates';
import { useState, useEffect, useMemo, useRef } from 'react';
import { Platform, AppState } from 'react-native';
import { savePushRegistration, registrationGeneration, cancelPushRegistration, resumePushRegistration, revokePushRegistration } from '../utils/pushRegistration';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import api from '../services/api';
import { COLORS } from '../utils/config';

// Configure how notifications are handled when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async notification => {
    const data = notification.request.content.data || {};
    const allowed = data.type !== 'item_match' && hasAuthenticatedSession
      && (!data.recipientUserId || data.recipientUserId === currentUser?.id);
    return { shouldShowAlert: allowed, shouldPlaySound: allowed && !!notification.request.content.sound, shouldSetBadge: allowed };
  },
});

// Navigation ref will be set from App.js
let navigationRef = null;
let currentUser = null;
let hasAuthenticatedSession = false;
let pendingNotification = null;

export function resetPushSession() {
  currentUser = null;
  hasAuthenticatedSession = false;
  pendingNotification = null;
  cancelPushRegistration();
  return Promise.allSettled([
    Notifications.setBadgeCountAsync(0), Notifications.dismissAllNotificationsAsync(),
    Notifications.clearLastNotificationResponseAsync?.(),
  ]);
}

export function setNavigationRef(ref) {
  navigationRef = ref;
  if (pendingNotification) {
    flushPendingNotification();
    return;
  }
  // A cold-start tap may arrive before authentication or onboarding finishes.
  Notifications.getLastNotificationResponseAsync().then(response => {
    if (response) handleNotificationResponse(response.notification.request.content.data);
  }).catch(() => {});
}

const canOpenNotification = () => hasAuthenticatedSession && currentUser?.onboardingCompleted
  && navigationRef && navigationRef.isReady?.() !== false;

export function flushPendingNotification() {
  if (!pendingNotification || !canOpenNotification()) return;
  const data = pendingNotification;
  pendingNotification = null;
  handleNotificationResponse(data);
}

export default function usePushNotifications(isAuthenticated, user, isRestoringSession = false) {
  const [expoPushToken, setExpoPushToken] = useState(null);
  const [notification, setNotification] = useState(null);
  const notificationListener = useRef();
  const responseListener = useRef();
  // An old screen's async completion must never prompt the next account.
  const permissionSession = useMemo(() => ({}), [isAuthenticated, user?.id, user?.onboardingCompleted, isRestoringSession]);

  // Track the actual account, not only its onboarding flag.
  useEffect(() => {
    if (currentUser?.id && currentUser.id !== user?.id) pendingNotification = null;
    currentUser = user || null;
    hasAuthenticatedSession = isAuthenticated;
    flushPendingNotification();
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (isRestoringSession) return;
    if (!isAuthenticated) {
      setExpoPushToken(null); setNotification(null);
      // Retry a pending revocation after a forced session expiry while offline.
      const revoke = () => revokePushRegistration().catch(() => {});
      revoke();
      const listener = AppState.addEventListener('change', state => { if (state === 'active') revoke(); });
      return () => listener.remove();
    }
    resumePushRegistration();
    let active = true;
    let registration = null;
    let canPrompt = true;
    const canAskNow = () => active && user?.id && hasAuthenticatedSession
      && currentUser?.id === user.id && user.onboardingCompleted
      && (!AppState.currentState || AppState.currentState === 'active');
    let retryTimer;
    let retryCount = 0;
    cancelLegacyReturnReminders();

    // Flush any pending cold-start notification now that auth is ready
    if (pendingNotification && navigationRef) {
      flushPendingNotification();
    }

    // Startup, session changes and retries only register already-authorized devices.
    // A first request can follow a successful action in a category the user wants.
    const sync = async topic => {
      const generation = registrationGeneration();
      const isCurrent = () => active && generation === registrationGeneration();
      clearTimeout(retryTimer);
      try {
        const permission = await devicePermission();
        if (!isCurrent() || !permission) return;
        let { status } = permission;
        const undecided = status === 'undetermined' && permission.canAskAgain !== false;
        if (!undecided) canPrompt = false;
        if (topic && undecided && (canPrompt || topic === 'settings') && canAskNow()) {
          if (topic !== 'settings') {
            const preferences = await api.getNotificationPreferences();
            if (!preferences || preferences.push_enabled === false || preferences[topic] === false) return;
          }
          if (!isCurrent() || !canAskNow()) return;
          canPrompt = false;
          status = (await Notifications.requestPermissionsAsync()).status;
        }
        if (!isCurrent() || status !== 'granted') return;

        const projectId = Constants.expoConfig?.extra?.eas?.projectId;
        const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
        if (token && isCurrent()) {
          await savePushRegistration(token, generation, user?.id);
          if (isCurrent()) setExpoPushToken(token);
        }
        retryCount = 0;
      } catch {
        if (isCurrent()) retryTimer = setTimeout(() => register(), Math.min(60000, 5000 * 2 ** retryCount++));
      }
    };
    const register = topic => {
      if (!active) return;
      if (!registration) registration = sync(topic).finally(() => { registration = null; });
      return registration;
    };
    permissionSession.request = async topic => {
      // A send can finish during the initial silent permission check.
      await registration;
      if (canAskNow() && (canPrompt || topic === 'settings')) return register(topic);
    };
    register();
    const appStateListener = AppState.addEventListener('change', state => {
      if (state === 'active') register();
    });

    // Listen for incoming notifications
    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      const recipient = notification.request.content.data?.recipientUserId;
      if (!recipient || recipient === currentUser?.id) setNotification(notification);
    });

    // Listen for user interaction with notifications
    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data;
      handleNotificationResponse(data);
    });

    return () => {
      active = false;
      delete permissionSession.request;
      clearTimeout(retryTimer);
      cancelPushRegistration();
      appStateListener.remove();
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, [isAuthenticated, user?.id, user?.onboardingCompleted, isRestoringSession, permissionSession]);

  return { expoPushToken, notification, requestPushPermission: topic => permissionSession.request?.(topic) };
}

async function devicePermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: COLORS.notificationLED,
    });
  }

  if (!Device.isDevice) {
    console.log('Push notifications require a physical device');
    return null;
  }

  return Notifications.getPermissionsAsync();
}

async function acknowledgeNotification(data) {
  if (!data.notificationId) return;
  const accountId = currentUser?.id;
  try {
    // Only the alert that was tapped was seen. Other messages and requests
    // retain their unread status, including newer alerts in the same queue.
    await api.markNotificationRead(data.notificationId);
    if (!hasAuthenticatedSession || currentUser?.id !== accountId) return;
    if (notifyInboxChanged(accountId)) return;
    // Before the main tabs mount, keep the native icon in sync directly.
    const counts = await api.getBadgeCount();
    if (!hasAuthenticatedSession || currentUser?.id !== accountId) return;
    await Notifications.setBadgeCountAsync((counts.messages || 0) + (counts.notifications || 0));
  } catch {
    // Opening the exchange must still work if acknowledging the alert fails.
  }
}

function handleNotificationResponse(data) {
  if (!data?.type || data.type === 'item_match') return;
  if (hasAuthenticatedSession && data.recipientUserId && data.recipientUserId !== currentUser?.id) {
    pendingNotification = null;
    Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
    return;
  }
  if (!canOpenNotification()) {
    pendingNotification = data;
    return;
  }
  const destination = notificationDestination(data);
  if (!destination) return;
  navigationRef.navigate(destination.name, destination.params);
  acknowledgeNotification(data);
  // A handled notification must not reopen an old exchange next app launch.
  Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
}
