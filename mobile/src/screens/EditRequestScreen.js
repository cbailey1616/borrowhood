import TextInput from '../components/AppTextInput';
import RequestFields from '../components/RequestFields';
import usePostAudiences from '../hooks/usePostAudiences';
import SharingPicker from '../components/SharingPicker';
import PostingRules, { showPostWarning } from '../components/PostingRules';
import { useState, useEffect, useRef } from 'react';
import useUnsavedChanges from '../hooks/useUnsavedChanges';
import {
  View,
  Text,
  StyleSheet,
  Keyboard,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { Ionicons } from '../components/Icon';
import CategoryIcon from '../components/CategoryIcon';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import HapticPressable from '../components/HapticPressable';
import ActionSheet from '../components/ActionSheet';
import { haptics } from '../utils/haptics';


const formatDate = (dateStr) => {
  if (!dateStr) return '';
  return dateStr.slice(0, 10);
};

export default function EditRequestScreen({ navigation, route }) {
  const { request } = route.params;
  const { user } = useAuth();
  const titleRef = useRef(null);
  const { showError } = useError();
  const [formData, setFormData] = useState({
    type: request.type || 'item',
    photoUri: request.photoUrl || null,
    title: request.title || '',
    description: request.description || '',
    categoryId: request.categoryId || null,
    visibility: (() => {
      // DB stores comma-separated scopes (e.g. 'close_friends,town')
      if (Array.isArray(request.visibility)) return request.visibility;
      if (typeof request.visibility === 'string') return request.visibility.split(',').filter(Boolean);
      return [];
    })(),
    neededFrom: formatDate(request.neededFrom),
    neededUntil: formatDate(request.neededUntil),
  });
  const audience = usePostAudiences({ user, navigation, formData, setFormData, request: true,
    originalCommunityId: request.communityId, originalCommunityIds: request.communityIds });
  const [categories, setCategories] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ title: false, categoryId: false });
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const finishSaving = useUnsavedChanges(navigation, formData);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const cats = await api.getCategories();
        setCategories(cats || []);
      } catch (e) {
        console.log('Failed to fetch categories:', e);
      }
    };
    fetchCategories();
  }, []);

  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (field in fieldErrors) {
      setFieldErrors(prev => ({ ...prev, [field]: false }));
    }
  };

  const formatDateInput = (text, field) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    let formatted = cleaned;
    if (cleaned.length > 4) {
      formatted = cleaned.slice(0, 4) + '-' + cleaned.slice(4);
    }
    if (cleaned.length > 6) {
      formatted = cleaned.slice(0, 4) + '-' + cleaned.slice(4, 6) + '-' + cleaned.slice(6, 8);
    }
    updateField(field, formatted);
  };

  const handleSubmit = async () => {
    if (isSubmitting || audience.problem) return;
    const errors = {
      title: !formData.title.trim(),
    };

    if (errors.title) {
      setFieldErrors(errors);
      haptics.warning();
      titleRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      let photoUrl;
      if (formData.type === 'service' || !formData.photoUri) photoUrl = null;
      else if (formData.photoUri !== request.photoUrl) [photoUrl] = await api.uploadImages([formData.photoUri], 'listings');
      const data = {
        ...(photoUrl !== undefined ? { photoUrl } : {}),
        title: formData.title.trim(),
        description: formData.description.trim() || (request.description ? '' : undefined),
        type: formData.type,
        categoryId: formData.categoryId,
        visibility: formData.visibility,
        townPreviewEnabled: formData.visibility.includes('town'),
        communityId: audience.communityId || undefined,
        communityIds: audience.communityIds,
        neededFrom: formData.neededFrom || null,
        neededUntil: formData.neededUntil || null,
        timeZone: request.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      };

      await api.updateRequest(request.id, data);

      haptics.success();
      finishSaving();
    } catch (error) {
      if (showPostWarning(error, showError, { titleRef, action: 'edit' })) return;
      showError({
        message: error.message || 'Couldn\'t save your changes right now. Please check your connection and try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
    <KeyboardAwareScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      enableOnAndroid={true}
      extraScrollHeight={Platform.OS === 'ios' ? 20 : 0}
    >
      <RequestFields formData={formData} updateField={updateField} titleRef={titleRef}
        titleError={fieldErrors.title} disabled={isSubmitting} />

      {/* Category */}
      {categories.length > 0 && (
        <View style={styles.section}>
          <Text maxFontSizeMultiplier={1.4} style={[styles.label, fieldErrors.categoryId && styles.fieldErrorLabel]}>Category (optional)</Text>
          <HapticPressable
            haptic={null}
            style={[styles.dropdownButton, fieldErrors.categoryId && styles.fieldError]}
            onPress={() => { Keyboard.dismiss(); setShowCategorySheet(true); }}
          >
            {formData.categoryId ? (
              <View style={styles.dropdownSelected}>
                <CategoryIcon
                  icon={categories.find(c => c.id === formData.categoryId)?.icon || 'pricetag-outline'}
                  size={22}
                />
                <Text style={styles.dropdownSelectedText}>
                  {categories.find(c => c.id === formData.categoryId)?.name}
                </Text>
              </View>
            ) : (
              <Text style={styles.dropdownPlaceholder}>Select a category</Text>
            )}
            <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
          </HapticPressable>
        </View>
      )}

      {/* Date Range */}
      <View style={styles.section}>
        <Text maxFontSizeMultiplier={1.4} style={styles.label}>When do you need it?</Text>
        <Text style={styles.hint}>Leave both dates blank if you’re flexible.</Text>

        <View style={styles.dateRow}>
          <View style={styles.dateInput}>
            <Text maxFontSizeMultiplier={1.4} style={styles.dateLabel}>From</Text>
            <TextInput
              style={styles.input}
              value={formData.neededFrom}
              onChangeText={(t) => formatDateInput(t, 'neededFrom')}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="number-pad"
              maxLength={10}
            />
          </View>
          <View style={styles.dateInput}>
            <Text maxFontSizeMultiplier={1.4} style={styles.dateLabel}>Until</Text>
            <TextInput
              style={styles.input}
              value={formData.neededUntil}
              onChangeText={(t) => formatDateInput(t, 'neededUntil')}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="number-pad"
              maxLength={10}
            />
          </View>
        </View>
      </View>

      <SharingPicker {...audience.pickerProps} disabled={isSubmitting} />
      <PostingRules />

      {/* Submit */}
      <HapticPressable scaleDown={0.97}
        style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
        onPress={handleSubmit}
        disabled={isSubmitting || Boolean(audience.problem)}
        accessibilityLabel={audience.label}
        accessibilityHint={audience.submitHint}
        haptic="light"
      >
        {isSubmitting ? (
          <ActivityIndicator color={COLORS.white} />
        ) : (
          <Text maxFontSizeMultiplier={1.4} style={styles.submitButtonText}>{audience.label}</Text>
        )}
      </HapticPressable>
    </KeyboardAwareScrollView>

    {/* Category Picker */}
    <ActionSheet
      isVisible={showCategorySheet}
      onClose={() => setShowCategorySheet(false)}
      title="Select Category"
      actions={categories.map(cat => ({
        label: cat.name,
        icon: <CategoryIcon icon={cat.icon || 'pricetag-outline'} size={28} />,
        onPress: () => {
          updateField('categoryId', cat.id);
          haptics.selection();
        },
      }))}
    />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.xl - 4,
  },
  section: {
    marginBottom: SPACING.xl,
  },
  label: {
    ...TYPOGRAPHY.headline,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  hint: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.separator,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md + 2,
    ...TYPOGRAPHY.body,
    fontSize: TYPOGRAPHY.body.fontSize,
    backgroundColor: COLORS.surface,
    color: COLORS.text,
  },
  dateRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  dateInput: {
    flex: 1,
  },
  dateLabel: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.separator,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md + 2,
    backgroundColor: COLORS.surface,
  },
  dropdownSelected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  dropdownSelectedText: {
    ...TYPOGRAPHY.body,
    color: COLORS.text,
  },
  dropdownPlaceholder: {
    ...TYPOGRAPHY.body,
    color: COLORS.textMuted,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.lg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    marginBottom: SPACING.xxl,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    textAlign: 'center', paddingHorizontal: SPACING.md,
    ...TYPOGRAPHY.button,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.white,
  },
  fieldError: {
    borderColor: COLORS.danger,
    borderWidth: 1.5,
  },
  fieldErrorLabel: {
    color: COLORS.danger,
  },
});
