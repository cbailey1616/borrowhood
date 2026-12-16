import ShimmerImage from '../components/ShimmerImage';
import BiometricIcon from '../components/BiometricIcon';
import useTabReselect from '../hooks/useTabReselect';
import { useState, useEffect, useContext, useRef } from 'react';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Linking,
  ActivityIndicator,
  Alert, } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Application from 'expo-application';
import appConfig from '../../app.json';
import { Ionicons } from '../components/Icon';
import MemberSummary from '../components/MemberSummary';
import VerifiedBadge from '../components/VerifiedBadge';
import HapticPressable from '../components/HapticPressable';
import { GroupedListSection, GroupedListItem } from '../components/GroupedList';
import WoodlandHeader from '../components/WoodlandHeader';
import ActionSheet from '../components/ActionSheet';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import useBiometrics from '../hooks/useBiometrics';
import { useContentDimensions } from '../context/MainViewportContext';
import api from '../services/api';
import { BASE_URL, COLORS, SPACING, RADIUS, TYPOGRAPHY, ENABLE_PAID_TIERS } from '../utils/config';

export default function ProfileScreen({ navigation, route }) {
  const scrollRef = useRef(null);
  useTabReselect(navigation, animated => scrollRef.current?.scrollTo({ y: 0, animated }));
  const { user, logout, refreshUser } = useAuth();
  const { width, fontScale } = useContentDimensions();
  const wide = width >= 700 && fontScale < 1.5;
  const tabBarHeight = useContext(BottomTabBarHeightContext) || 0;
  const { showError, showToast } = useError();
  const {
    isBiometricsAvailable,
    isBiometricsEnabled,
    biometricType,
    disableBiometrics,
    refreshBiometrics, } = useBiometrics();

  const [biometricToggle, setBiometricToggle] = useState(isBiometricsEnabled);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showPhotoSheet, setShowPhotoSheet] = useState(false);
  const [biometricSheet, setBiometricSheet] = useState(null);
  const [showLogoutSheet, setShowLogoutSheet] = useState(false);
  const [showDeleteSheet, setShowDeleteSheet] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const refreshProfile = () => { refreshUser().catch(() => {}); };
    refreshProfile();
    return navigation.addListener('focus', refreshProfile);
  }, [navigation, refreshUser]);

  useEffect(() => {
    setBiometricToggle(isBiometricsEnabled);
  }, [isBiometricsEnabled]);

  const handleChangePhoto = () => {

    setShowPhotoSheet(true);
  };

  const handlePickPhoto = async () => {
    // Wait for ActionSheet modal to fully dismiss before presenting picker
    await new Promise(resolve => setTimeout(resolve, 500));
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      exif: false,
    });

    if (!result.canceled) {
      await uploadPhoto(result.assets[0].uri);
    }
  };

  const handleTakePhoto = async () => {
    // Wait for ActionSheet modal to fully dismiss before presenting camera
    await new Promise(resolve => setTimeout(resolve, 500));
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showError({
        type: 'generic',
        title: 'Camera access needed',
        message: 'Borrowhood needs camera access to take a profile photo. You can enable it in your device Settings.',
      });
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      exif: false,
    });

    if (!result.canceled) {
      await uploadPhoto(result.assets[0].uri);
    }
  };

  const uploadPhoto = async (uri) => {
    setUploadingPhoto(true);
    try {
      const photoUrl = await api.uploadImage(uri, 'profiles');
      await api.updateProfile({ profilePhotoUrl: photoUrl });
      await refreshUser();
      showToast('Photo updated!', 'success');
    } catch (err) {
      showError({
        message: err.message || 'Couldn\'t upload your photo. Please check your connection and try again.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleBiometricToggle = async (value) => {
    if (value) {
      setBiometricSheet('enable');
    } else {
      setBiometricSheet('disable');
    }
  };

  const handleLogout = () => {
    setShowLogoutSheet(true);
  };

  const openDashboard = async () => {
    try {
      await Linking.openURL(`${BASE_URL}/admin`);
    } catch {
      showError({
        title: 'Couldn’t open the dashboard',
        message: `Open ${BASE_URL}/admin in your browser and sign in with your admin account.`,
        primaryAction: 'Try again',
        onPrimaryPress: openDashboard,
        secondaryAction: 'Cancel',
      });
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      const result = await api.deleteAccount();
      await disableBiometrics();

      await logout({ sessionExpired: true });
      if (result?.appleRevocation?.status === 'manual') {
        Alert.alert('Account deleted', 'Your Borrowhood account has been deleted. To also disconnect your earlier Apple sign-in, open Settings → your name → Sign in with Apple → Borrowhood → Delete.', [
          { text: 'Done', style: 'cancel' },
          { text: 'Apple instructions', onPress: () => Linking.openURL('https://support.apple.com/102571').catch(() => {}) },
        ]);
      }
    } catch (err) {
      showError({
        message: err.message || 'Failed to delete account. Please try again or contact support.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <View style={styles.container}>
      <WoodlandHeader title="Profile" backgroundColor={COLORS.surface} />

      <ScrollView
        ref={scrollRef}
        testID="Profile.scroll"
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarHeight + SPACING.lg }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <HapticPressable pressedBackgroundColor={COLORS.cardHover} onPress={handleChangePhoto} disabled={uploadingPhoto} haptic={null} accessibilityLabel="Change profile photo">
            <View style={styles.avatarContainer}>
              <ShimmerImage placeholderIcon="person"
                source={{ uri: user?.profilePhotoUrl || null }}
                style={styles.avatar}
              />
              {uploadingPhoto ? (
                <View style={styles.avatarOverlay}>
                  <ActivityIndicator color={COLORS.white} />
                </View>
              ) : (
                <View style={styles.avatarBadge}>
                  <Ionicons name="create-outline" size={14} color={COLORS.white} />
                </View>
              )}
            </View>
          </HapticPressable>
          <MemberSummary user={user || {}} profileHeader centered showRankProgress openRating={route?.params?.openRating === true}
            onRatingClose={() => { if (route?.params?.openRating) navigation.setParams({ openRating: false }); }}>
            <Text style={styles.name} testID="Profile.header.name" accessibilityRole="header">
              {user?.displayName || [user?.firstName, user?.lastName].filter(Boolean).join(' ')}
            </Text>
            {user?.isVerified === true && <VerifiedBadge size={18} interactive />}
          </MemberSummary>
        </View>

        {!user?.isVerified && (
          <HapticPressable pressedBackgroundColor={COLORS.cardHover}
            style={styles.verifyBanner}
            onPress={() => navigation.navigate('IdentityVerification', { source: 'profile' })}
            haptic={null}
            testID="Profile.verifyBanner"
            accessibilityLabel="Verify your identity"
            accessibilityHint="Use Stripe Identity to borrow across town"
          >
            <View style={styles.verifyBannerIcon}>
              <Ionicons name="shield-outline" size={22} color={COLORS.primary} />
            </View>
            <View style={styles.verifyBannerText}>
              <Text style={styles.verifyBannerTitle}>Verify your identity</Text>
              <Text style={styles.verifyBannerSubtitle}>Use Stripe Identity to borrow across town.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </HapticPressable>
        )}

        <View style={[styles.sections, wide && styles.sectionsWide]}>
        <View style={[styles.sectionColumn, wide && { flex: 1 }]}>
        {/* Account Section */}
        <GroupedListSection header="Account">
          <GroupedListItem
            icon="person-outline"
            title="Edit profile"
            subtitle={user?.email}
            onPress={() => navigation.navigate('EditProfile')}
          />
          <GroupedListItem
            icon="home-outline"
            title="My neighborhoods"
            onPress={() => navigation.navigate('MyCommunity')}
          />
          <GroupedListItem
            icon="history-ledger-outline"
            title="History"
            onPress={() => navigation.navigate('TransactionHistory')}
          />
          <GroupedListItem
            icon="handshake-outline"
            title="Your exchanges"
            onPress={() => navigation.navigate('Exchanges')}
          />
          <GroupedListItem
            icon="people-outline"
            title="Friends"
            onPress={() => navigation.navigate("Friends")}
          />
        </GroupedListSection>

        {user?.isAdmin === true && <GroupedListSection header="Admin">
          <GroupedListItem
            icon="grid-outline"
            title="Dashboard"
            accessibilityRole="link"
            accessibilityLabel="Dashboard, opens in your browser"
            chevron={false}
            rightElement={<Ionicons name="open-outline" size={17} color={COLORS.textMuted} illustrated={false} />}
            onPress={openDashboard}
          />
          <GroupedListItem icon="shield-checkmark-outline" title="Reports" onPress={() => navigation.navigate('AdminReports')} />
          <GroupedListItem icon="stats-chart-outline" title="30-day summary" onPress={() => navigation.navigate('Insights')} />
        </GroupedListSection>}
        {/* Community Section */}
        {ENABLE_PAID_TIERS && (
          <GroupedListSection header="Community">
            <GroupedListItem
              icon="gift-outline"
              title="Invite friends"
              onPress={() => navigation.navigate('Referral')}
            />
          </GroupedListSection>
        )}

        </View>
        <View style={[styles.sectionColumn, wide && { flex: 1 }]}>
        {/* Settings Section */}
        <GroupedListSection header="Settings">
          {isBiometricsAvailable && (
            <GroupedListItem
              icon={<BiometricIcon type={biometricType} size={20} color={COLORS.textSecondary} />}
              title={biometricType || 'Biometrics'}
              switchValue={biometricToggle}
              onSwitchChange={handleBiometricToggle}
              chevron={false}
            />
          )}
          <GroupedListItem
            icon="lock-closed-outline"
            title="Change password"
            onPress={() => navigation.navigate('ChangePassword', { email: user?.email, changeMode: true })}
          />
          <GroupedListItem
            icon="notifications-outline"
            title="Notifications"
            onPress={() => navigation.navigate('NotificationSettings')}
          />
          <GroupedListItem
            icon="shield-checkmark-outline"
            title="Privacy & safety"
            onPress={() => navigation.navigate('PrivacySafety')}
          />
          <GroupedListItem
            icon="help-circle-outline"
            title="Help & support"
            onPress={() => Linking.openURL('mailto:chris@borrowhood.net')
              .catch(() => showError({ message: 'Email chris@borrowhood.net for help.' }))}
          />
        </GroupedListSection>

        {/* Sign out section */}
        <GroupedListSection>
          <GroupedListItem
            icon="log-out-outline"
            title="Sign out"
            onPress={handleLogout}
            destructive
            testID="Profile.menu.signOut"
            accessibilityLabel="Sign out"
            accessibilityRole="button"
          />
          <GroupedListItem
            icon="trash-outline"
            title="Delete account"
            onPress={() => setShowDeleteSheet(true)}
            destructive
            accessibilityLabel="Delete account"
            accessibilityRole="button"
          />
        </GroupedListSection>

        </View>
        </View>
        <Text style={styles.version}>Borrowhood {Application.nativeApplicationVersion || appConfig.expo.version} · {Application.nativeBuildVersion ? `Build ${Application.nativeBuildVersion}` : 'Local preview'}</Text>
      </ScrollView>

      {/* Photo Action Sheet */}
      <ActionSheet
        isVisible={showPhotoSheet}
        onClose={() => setShowPhotoSheet(false)}
        title="Change photo"
        message="Choose a photo for your profile"
        actions={[
          { label: 'Take photo', onPress: handleTakePhoto },
          { label: 'Choose from library', onPress: handlePickPhoto },
        ]}
      />

      {/* Biometric Enable Sheet */}
      <ActionSheet
        isVisible={biometricSheet === 'enable'}
        onClose={() => setBiometricSheet(null)}
        title={`Enable ${biometricType}`}
        message={`To enable ${biometricType}, please sign out and sign back in with your password. You'll be prompted to enable it after login.`}
        actions={[
          { label: 'OK', onPress: () => {} },
        ]}
      />

      {/* Biometric Disable Sheet */}
      <ActionSheet
        isVisible={biometricSheet === 'disable'}
        onClose={() => setBiometricSheet(null)}
        title={`Disable ${biometricType}?`}
        message="You'll need to enter your password to sign in."
        actions={[
          {
            label: 'Disable',
            destructive: true,
            onPress: async () => {
              await disableBiometrics();
              setBiometricToggle(false);
              refreshBiometrics();
            },
          },
        ]}
      />

      {/* Sign out sheet */}
      <ActionSheet
        isVisible={showLogoutSheet}
        onClose={() => setShowLogoutSheet(false)}
        title="Sign out"
        message="Are you sure you want to sign out?"
        actions={[
          { label: "Sign out", destructive: true, onPress: logout },
        ]}
      />

      {/* Delete account sheet */}
      <ActionSheet
        isVisible={showDeleteSheet}
        onClose={() => setShowDeleteSheet(false)}
        title="Delete account"
        message="This permanently deletes your account and posts and removes your profile from view. Records needed to resolve active exchanges or disputes are kept. This cannot be undone."
        actions={[
          { label: isDeleting ? 'Deleting...' : 'Delete my account', destructive: true, onPress: handleDeleteAccount },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  sections: { marginTop: SPACING.xl, gap: SPACING.lg },
  sectionsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  sectionColumn: { minWidth: 0 },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    width: '100%', alignSelf: 'center',
    paddingTop: SPACING.xl,
    paddingHorizontal: SPACING.xl,
    paddingBottom: 120,
  },
  header: {
    width: '100%',
    alignSelf: 'center',
    alignItems: 'center',
    gap: SPACING.md,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.gray[700],
  },
  avatarOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.photoOverlayMedium,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 28,
    height: 28,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.card,
    zIndex: 10,
  },
  name: {
    ...TYPOGRAPHY.title2,
    flexShrink: 1,
    textAlign: 'center',
    color: COLORS.text,
  },
  verifyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    paddingVertical: SPACING.lg,
    gap: SPACING.md,
  },
  verifyBannerIcon: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyBannerText: {
    flex: 1,
  },
  verifyBannerTitle: { ...TYPOGRAPHY.headline, color: COLORS.text },
  verifyBannerSubtitle: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  version: {
    textAlign: 'center',
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    marginVertical: SPACING.xl,
  },
});
