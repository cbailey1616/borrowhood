import TextInput from '../components/AppTextInput';
import ShimmerImage from '../components/ShimmerImage';
import { useCallback, useRef, useState } from 'react';
import useUnsavedChanges from '../hooks/useUnsavedChanges';
import {
  View,
  Text,
  StyleSheet,
  Linking,
  useWindowDimensions,
  ActivityIndicator,
  Platform,
} from 'react-native';
import TownFields from '../components/TownFields';
import useNavigationTask from '../hooks/useNavigationTask';
import { normalizeUSState } from '../utils/usStates';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { Ionicons } from '../components/Icon';
import HapticPressable from '../components/HapticPressable';
import ActionButton from '../components/ActionButton';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import api from '../services/api';
import { haptics } from '../utils/haptics';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

export default function EditProfileScreen({ navigation }) {
  const { user, refreshUser } = useAuth();
  const { showError } = useError();
  const isVerified = user?.isVerified;
  const [isLoading, setIsLoading] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const stackNames = width < 355 || fontScale > 1.25;
  const action = useRef(null);
  const startTask = useNavigationTask(navigation, `${user?.id}:${isVerified}`);
  const [locationStatus, setLocationStatus] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [initialFormData] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    displayName: user?.displayName || '',
    phone: user?.phone || '',
    bio: user?.bio || '',
    city: user?.city || '',
    state: normalizeUSState(user?.state) || user?.state || '',
  });
  const [formData, setFormData] = useState(initialFormData);

  const finishSaving = useUnsavedChanges(navigation, { formData, selectedPhoto });
  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleChangePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setSelectedPhoto(result.assets[0].uri);
    }
  };

  const updateTown = useCallback(fields => {
    setFormData(prev => ({ ...prev, ...fields }));
  }, []);

  const requestCorrection = async () => {
    try {
      await Linking.openURL('mailto:chris@borrowhood.net?subject=Verified%20profile%20correction');
    } catch {
      showError({ message: 'Email chris@borrowhood.net to correct your verified name or town. Please don’t email a copy of your ID.' });
    }
  };

  const handleSave = async () => {
    if (action.current) return;
    const townChanged = formData.city !== initialFormData.city || formData.state !== initialFormData.state;
    if (!isVerified && townChanged && (!formData.city.trim() || !normalizeUSState(formData.state))) {
      showError({ message: 'Enter your town and choose a state.', type: 'validation' });
      return;
    }
    const nameChanged = formData.firstName !== initialFormData.firstName || formData.lastName !== initialFormData.lastName;
    if (!isVerified && nameChanged && (!formData.firstName.trim() || !formData.lastName.trim())) {
      showError({
        message: 'Your name helps neighbors know who they\'re borrowing from. Please fill in your first and last name.',
        type: 'validation',
      });
      return;
    }

    action.current = 'save';
    setIsLoading(true);
    try {
      // Verification may finish before the cached user refreshes. Sending only
      // edits keeps a display-name change from resubmitting locked ID details.
      const profileData = Object.fromEntries(
        Object.entries(formData).filter(([field, value]) => value !== initialFormData[field])
      );

      // Don't send verified fields — server will reject them
      if (isVerified) {
        delete profileData.firstName;
        delete profileData.lastName;
        delete profileData.city;
        delete profileData.state;
      } else if (townChanged) {
        if ('city' in profileData) profileData.city = formData.city.trim();
        if ('state' in profileData) profileData.state = normalizeUSState(formData.state);
      }

      // Upload new photo if selected
      if (selectedPhoto) {
        setIsUploadingPhoto(true);
        try {
          const photoUrl = await api.uploadImage(selectedPhoto, 'profiles');
          profileData.profilePhotoUrl = photoUrl;
        } finally {
          setIsUploadingPhoto(false);
        }
      }

      if (Object.keys(profileData).length) await api.updateProfile(profileData);
      if (refreshUser) await refreshUser();
      haptics.success();
      finishSaving();
    } catch (error) {
      haptics.error();
      showError({
        message: error.message || 'Couldn\'t save your profile changes. Please check your connection and try again.',
        type: 'network',
      });
    } finally {
      action.current = null;
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAwareScrollView
        style={styles.scrollView}
        keyboardShouldPersistTaps="handled"
        enableOnAndroid={true}
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 0}
      >
        <View style={styles.avatarSection}>
          <ShimmerImage placeholderIcon="person"
            source={{ uri: selectedPhoto || user?.profilePhotoUrl || null }}
            style={styles.avatar}
          />
          <ActionButton disabled={isLoading} label="Change photo" icon="camera-outline" style={styles.changePhotoButton} onPress={handleChangePhoto} />
          {selectedPhoto && (
            <Text style={styles.photoHint}>New photo will be saved when you save changes</Text>
          )}
        </View>

        <View style={styles.form}>
          {isVerified && (
            <View style={styles.verifiedBanner}>
              <View style={styles.row}>
                <Ionicons name="lock-closed-outline" size={18} color={COLORS.primary} illustrated={false} />
                <Text style={styles.verifiedBannerText}>Your legal name and town are locked after verification.</Text>
              </View>
              <HapticPressable accessibilityRole="link" accessibilityHint="Opens an email to Borrowhood support"
                onPress={requestCorrection} style={styles.correction}>
                <Text style={styles.verifiedChangeLink}>Request a correction</Text>
              </HapticPressable>
            </View>
          )}

          <View style={stackNames ? styles.stack : styles.row}>
            <View style={[styles.inputContainer, !stackNames && { flex: 1 }]}>
              <Text maxFontSizeMultiplier={1.4} style={styles.label}>First name</Text>
              <TextInput
                style={[styles.input, isVerified && styles.inputLocked]}
                maxLength={100} textContentType="givenName" accessibilityLabel="First name"
                value={formData.firstName}
                onChangeText={(v) => updateField('firstName', v)}
                placeholder="John"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="words"
                editable={!isVerified && !isLoading}
              />
            </View>
            <View style={[styles.inputContainer, !stackNames && { flex: 1 }]}>
              <Text maxFontSizeMultiplier={1.4} style={styles.label}>Last name</Text>
              <TextInput
                style={[styles.input, isVerified && styles.inputLocked]}
                maxLength={100} textContentType="familyName" accessibilityLabel="Last name"
                value={formData.lastName}
                onChangeText={(v) => updateField('lastName', v)}
                placeholder="Doe"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="words"
                editable={!isVerified && !isLoading}
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text maxFontSizeMultiplier={1.4} style={styles.label}>Display name</Text>
            <TextInput
              style={styles.input}
              editable={!isLoading} maxLength={100}
              accessibilityLabel="Display name"
              value={formData.displayName}
              onChangeText={(v) => updateField('displayName', v)}
              placeholder="Choose a name neighbors will see"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="words"
            />
            <Text style={styles.fieldHint}>
              Shown to neighbors. You can change it anytime.
            </Text>
          </View>

          <View style={styles.inputContainer}>
            <Text maxFontSizeMultiplier={1.4} style={styles.label}>Phone</Text>
            <TextInput
              style={styles.input}
              editable={!isLoading}
              accessibilityLabel="Phone"
              value={formData.phone}
              onChangeText={(v) => updateField('phone', v)}
              placeholder="(555) 123-4567"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text maxFontSizeMultiplier={1.4} style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              editable={!isLoading} maxLength={500}
              accessibilityLabel="Bio"
              value={formData.bio}
              onChangeText={(v) => updateField('bio', v)}
              placeholder="Tell neighbors a bit about yourself..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              autoCapitalize="sentences"
              autoCorrect={true}
              spellCheck={true}
            />
          </View>

          <TownFields city={formData.city} state={formData.state} onChange={updateTown}
            locked={isVerified} busy={isLoading} startTask={startTask} action={action}
            locationStatus={locationStatus} setLocationStatus={setLocationStatus} testID="EditProfile" />
          {!isVerified && <Text style={styles.locationNote}>
            Only your town and state are saved. We use them to find nearby items.
          </Text>}

          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Email</Text>
            <Text style={styles.infoValue}>{user?.email}</Text>
            <Text style={styles.infoNote}>Email cannot be changed</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <HapticPressable scaleDown={0.97}
            haptic={null}
            style={[styles.saveButton, (isLoading || locationStatus === 'locating') && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isLoading || locationStatus === 'locating'}
          >
            {isLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={COLORS.background} />
                {isUploadingPhoto && <Text style={styles.uploadingText}>Uploading photo...</Text>}
              </View>
            ) : (
              <Text maxFontSizeMultiplier={1.4} style={styles.saveButtonText}>Save changes</Text>
            )}
          </HapticPressable>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primaryMuted,
  },
  changePhotoButton: {
    marginTop: SPACING.md,
  },
  changePhotoText: {
    ...TYPOGRAPHY.button,
    color: COLORS.primary,
  },
  photoHint: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    marginTop: SPACING.sm,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  uploadingText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.background,
  },
  form: {
    padding: SPACING.lg,
    gap: 20,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  inputContainer: {
    gap: SPACING.sm,
  },
  label: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_500Medium',
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderBrown,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
    ...TYPOGRAPHY.body,
    backgroundColor: COLORS.card,
    color: COLORS.text,
  },
  inputLocked: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.borderLight,
    color: COLORS.textMuted,
  },
  stack: { gap: SPACING.lg },
  verifiedBanner: { paddingHorizontal: SPACING.md, paddingTop: SPACING.md, borderRadius: RADIUS.md, backgroundColor: COLORS.tints.primary15 },
  correction: { minHeight: 44, justifyContent: 'center' },
  verifiedBannerText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    flex: 1,
  },
  verifiedChangeLink: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, textDecorationLine: 'underline' },
  textArea: {
    minHeight: 100,
    paddingTop: 14,
  },
  fieldHint: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  locationNote: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textMuted,
    marginTop: -SPACING.sm,
  },
  infoBox: {
    padding: SPACING.lg,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderBrown,
  },
  infoTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
    fontFamily: 'DMSans_500Medium',
  },
  infoValue: {
    ...TYPOGRAPHY.body,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  infoNote: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
  },
  footer: {
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.separator,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.lg,
    borderRadius: RADIUS.full,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    ...TYPOGRAPHY.headline,
    color: COLORS.background,
  },
});
