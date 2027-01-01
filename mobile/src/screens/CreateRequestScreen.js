import RequestFields from '../components/RequestFields';
import { useState, useEffect, useRef, useCallback } from 'react';
import useFormDraft from '../hooks/useFormDraft';
import useNavigationTask from '../hooks/useNavigationTask';
import DraftStatus from '../components/DraftStatus';
import usePostAudiences from '../hooks/usePostAudiences';
import SharingPicker from '../components/SharingPicker';
import PostingRules, { showPostWarning } from '../components/PostingRules';
import { postReceipt, returnWithReceipt } from '../utils/postReceipt';
import {
  localDate, requestDatePreset, requestDeadlineLabel, hasRequestContent,
  defaultRequestExpiry, refreshRequestDates,
} from '../utils/requestForm';
import {
  View,
  Text,
  StyleSheet,
  Keyboard,
  AppState,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '../components/Icon';
import CategoryIcon from '../components/CategoryIcon';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import HapticPressable from '../components/HapticPressable';
import ActionSheet from '../components/ActionSheet';
import { haptics } from '../utils/haptics';


const PROJECT_ITEM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_OPTIONS = [['today', 'Today'], ['weekend', 'This weekend'], ['custom', 'Choose dates'], ['flexible', 'Flexible']];
const EXPIRATION_OPTIONS = [
  { value: '1d', label: '1 Day' },
  { value: '3d', label: '3 Days' },
  { value: '1w', label: '1 Week' },
  { value: 'never', label: "Doesn't Expire" },
  { value: 'custom', label: 'Custom' },
];

export default function CreateRequestScreen({ navigation, route }) {
  const startNavigationTask = useNavigationTask(navigation);
  const { user, requestPushPermission } = useAuth();
  const titleRef = useRef(null);
  const { showError, showToast } = useError();
  // Local template IDs may identify a draft but cannot be linked on the server.
  const projectItemId = PROJECT_ITEM_ID.test(route?.params?.projectItemId) ? route.params.projectItemId : undefined;
  const requestSource = route?.params?.projectItemId ? `project.${route.params.projectItemId}` : route?.params?.initialTitle ? `idea.${route.params.initialTitle}` : 'new';
  const draftScope = user?.id ? `${user.id}.request.${requestSource}` : null;
  const [datesAdjusted, setDatesAdjusted] = useState(false);
  const normalizeDraft = useCallback(stored => {
    const next = refreshRequestDates(stored);
    setDatesAdjusted(next !== stored);
    return next;
  }, []);
  const [formData, setFormData, draft] = useFormDraft(draftScope, {
    type: 'item',
    photoUri: null,
    title: route?.params?.initialTitle || '',
    description: '',
    categoryId: null,
    visibility: [],
    neededFrom: '',
    neededUntil: '',
    expiresIn: '1w',
    customExpiry: defaultRequestExpiry(),
  }, { hasContent: hasRequestContent, normalizeDraft });
  const [showDetails, setShowDetails] = useState(false);
  const [rangePicker, setRangePicker] = useState(null);
  const audience = usePostAudiences({ user, navigation, formData, setFormData, draft, request: true,
    initialCommunityId: route?.params?.initialCommunityId });
  const { communityId, communityIds } = audience;
  const [categories, setCategories] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ title: false, categoryId: false });
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const customExpiryDate = new Date(formData.customExpiry);
  const disabled = isSubmitting || Boolean(audience.problem) || !draft.ready;

  // A form can stay mounted overnight while the app is in the background.
  useEffect(() => {
    if (!draft.ready || isSubmitting) return;
    const subscription = AppState.addEventListener('change', status => {
      if (status !== 'active') return;
      const next = refreshRequestDates(formData);
      if (next === formData) return;
      setFormData(next, { markChanged: false });
      setDatesAdjusted(true);
      setRangePicker(null);
      setShowDatePicker(false);
    });
    return () => subscription.remove();
  }, [draft.ready, isSubmitting, formData, setFormData]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const cats = await api.getCategories();
        setCategories(cats || []);
      } catch (e) {
        console.log('Failed to fetch categories:', e);
      }
    };
    fetchData();
  }, []);

  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (field in fieldErrors) {
      setFieldErrors(prev => ({ ...prev, [field]: false }));
    }
  };

  const preset = ['today', 'weekend'].includes(formData.datePreset) && requestDatePreset(formData.datePreset);
  const selectedDate = rangePicker ? 'custom' : !formData.neededFrom && !formData.neededUntil ? 'flexible'
    : preset && preset.neededFrom === formData.neededFrom && preset.neededUntil === formData.neededUntil
      ? formData.datePreset : 'custom';
  const chooseDate = key => {
    Keyboard.dismiss();
    setDatesAdjusted(false);
    setShowDatePicker(false);
    if (key === 'custom') return setRangePicker('neededFrom');
    setRangePicker(null);
    const dates = key === 'flexible' ? { neededFrom: '', neededUntil: '' } : requestDatePreset(key);
    setFormData(prev => ({ ...prev, ...dates, datePreset: key }));
  };

  const submitting = useRef(false);
  const handleSubmit = async () => {
    if (disabled || submitting.current) return;
    const isCurrent = startNavigationTask();
    const currentDates = refreshRequestDates(formData);
    if (currentDates !== formData) {
      setFormData(currentDates, { markChanged: false });
      setDatesAdjusted(true);
      return showError({ message: 'Some dates have passed. Review the updated dates before posting.' });
    }
    const errors = {
      title: formData.title.trim().length < 3,
    };

    if (errors.title) {
      setFieldErrors(errors);
      haptics.warning();
      titleRef.current?.focus();
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    try {
      const payload = await draft.prepareSubmission({ ...formData, communityId, projectItemId }, async () => {
        const photoUrls = formData.type === 'item' && formData.photoUri ? await api.uploadImages([formData.photoUri], 'listings') : [];
        const requestData = {
          ...(projectItemId && { projectItemId }),
          photoUrl: photoUrls[0] || undefined,
          title: formData.title.trim(),
          description: formData.description.trim() || undefined,
          type: formData.type,
          categoryId: formData.categoryId,
          visibility: formData.visibility,
          townPreviewEnabled: formData.visibility.includes('town'),
          neededFrom: formData.neededFrom || undefined,
          neededUntil: formData.neededUntil || undefined,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          communityId: communityId || undefined,
          communityIds,
        };

        if (formData.expiresIn === 'never') {
          requestData.expiresIn = 'never';
        } else if (formData.expiresIn === 'custom') {
          requestData.expiresAt = customExpiryDate.toISOString();
        } else {
          requestData.expiresIn = formData.expiresIn;
        }

        return requestData;
      });
      const result = await api.createRequest(payload);
      await draft.clear().catch(() => showToast('Wanted post published. The local draft could not be cleared.', 'info'));
      haptics.success();
      if (isCurrent()) {
        returnWithReceipt(navigation, showToast, postReceipt(payload.title, audience.names, result?.id, true));
        requestPushPermission?.('post_replies');
      }
    } catch (error) {
      if (!isCurrent()) return;
      if (showPostWarning(error, showError, { titleRef })) return;
      showError({
        message: error.message || 'Couldn\'t publish your wanted post right now. Please check your connection and try again.',
      });
    } finally {
      submitting.current = false;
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
      <DraftStatus draft={draft} quiet />
      {draft.restored && !draft.error && <Text style={styles.hint}>Wanted draft restored.</Text>}

      <RequestFields formData={formData} updateField={updateField} titleRef={titleRef}
        titleError={fieldErrors.title} disabled={isSubmitting}>
        <HapticPressable accessibilityRole="button" accessibilityState={{ expanded: showDetails }}
          onPress={() => setShowDetails(value => !value)} style={styles.more}>
          <Ionicons name={showDetails ? 'chevron-up' : 'add'} size={20} color={COLORS.primary} />
          <Text style={styles.moreLabel}>{showDetails ? 'Hide options' : 'Category and expiry'}</Text>
        </HapticPressable>
      </RequestFields>
      {showDetails && <DraftStatus draft={draft} allowDiscard quiet />}

      {/* Category */}
      {showDetails && categories.length > 0 && (
        <View style={styles.section}>
          <Text maxFontSizeMultiplier={1.4} style={[styles.label, fieldErrors.categoryId && styles.fieldErrorLabel]}>Category</Text>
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
        {datesAdjusted && <Text accessibilityLiveRegion="polite" style={styles.hint}>Past dates were reset. Check the timing before posting.</Text>}
        <View style={styles.options}>
          {DATE_OPTIONS.map(([key, label]) => {
            const selected = selectedDate === key;
            return <HapticPressable key={key} haptic="selection" accessibilityRole="button"
              accessibilityLabel={label} accessibilityState={{ selected }} disabled={isSubmitting}
              style={[styles.option, selected && styles.optionActive]} onPress={() => chooseDate(key)}>
              <Text maxFontSizeMultiplier={1.4} style={[styles.optionText, selected && styles.optionTextActive]}>{label}</Text>
            </HapticPressable>;
          })}
        </View>

        {selectedDate === 'custom' ? <View style={styles.dateRow}>
          <View style={styles.dateInput}>
            <Text maxFontSizeMultiplier={1.4} style={styles.dateLabel}>From</Text>
            <HapticPressable accessibilityRole="button" accessibilityLabel="Choose needed from date" style={styles.input} onPress={() => setRangePicker('neededFrom')}><Text style={{ color: COLORS.text }}>{formData.neededFrom ? new Date(`${formData.neededFrom}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Any day'}</Text></HapticPressable>
          </View>
          <View style={styles.dateInput}>
            <Text maxFontSizeMultiplier={1.4} style={styles.dateLabel}>Until</Text>
            <HapticPressable accessibilityRole="button" accessibilityLabel="Choose needed until date" style={styles.input} onPress={() => setRangePicker('neededUntil')}><Text style={{ color: COLORS.text }}>{formData.neededUntil ? new Date(`${formData.neededUntil}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Flexible'}</Text></HapticPressable>
          </View>
        </View> : null}
        {rangePicker && <View style={styles.datePickerCard}><DateTimePicker
          value={formData[rangePicker] ? new Date(`${formData[rangePicker]}T12:00:00`) : new Date()}
          minimumDate={rangePicker === 'neededUntil' && formData.neededFrom ? new Date(`${formData.neededFrom}T00:00:00`) : new Date()}
          mode="date" display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          themeVariant="light"
          textColor={COLORS.text}
          accentColor={COLORS.primary}
          style={styles.datePicker}
          onChange={(event, date) => {
            if (date && event?.type !== 'dismissed') setFormData(prev => ({ ...prev, datePreset: 'custom', [rangePicker]: localDate(date), ...(rangePicker === 'neededFrom' && prev.neededUntil && prev.neededUntil < localDate(date) ? { neededUntil: localDate(date) } : {}) }));
            if (Platform.OS !== 'ios') setRangePicker(null);
          }} />
          <HapticPressable onPress={() => setRangePicker(null)} style={styles.inlineDateDone}><Text maxFontSizeMultiplier={1.4} style={styles.inlineDateDoneText}>Done</Text></HapticPressable></View>}
      </View>

      {/* Expires After */}
      <Text accessibilityLiveRegion="polite" style={styles.hint}>{requestDeadlineLabel(formData)}</Text>
      {showDetails &&
      <View style={styles.section}>
        <Text maxFontSizeMultiplier={1.4} style={styles.label}>Expires after</Text>
        <Text style={styles.hint}>Offers close after this time or on your last needed day, whichever comes first.</Text>
        <View style={styles.options}>
          {EXPIRATION_OPTIONS.map((opt) => {
            const isSelected = formData.expiresIn === opt.value;
            return (
              <HapticPressable
                key={opt.value} accessibilityRole="radio" accessibilityState={{ checked: isSelected }}
                style={[styles.option, isSelected && styles.optionActive]}
                onPress={() => {
                  setDatesAdjusted(false);
                  if (opt.value === 'custom') {
                    // Even a draft with the standard 1-week expiry can carry
                    // a months-old, unused date in its custom date picker.
                    setFormData(previous => ({ ...previous, expiresIn: 'custom',
                      customExpiry: new Date(previous.customExpiry) > new Date()
                        ? previous.customExpiry : defaultRequestExpiry() }));
                    Keyboard.dismiss();
                    setShowDatePicker(true);
                  } else updateField('expiresIn', opt.value);
                }}
                haptic="selection"
              >
                <Ionicons
                  name={isSelected ? "checkmark-circle" : "ellipse-outline"}
                  size={18}
                  color={isSelected ? COLORS.white : COLORS.textSecondary}
                  style={{ marginRight: SPACING.xs + 2 }}
                />
                <Text maxFontSizeMultiplier={1.4} style={[styles.optionText, isSelected && styles.optionTextActive]}>
                  {opt.label}
                </Text>
              </HapticPressable>
            );
          })}
        </View>
        {formData.expiresIn === 'custom' && (
          <View style={styles.customDateContainer}>
            <HapticPressable
              style={styles.customDateButton}
              onPress={() => { Keyboard.dismiss(); setShowDatePicker(true); }}
              haptic={null}
            >
              <Ionicons name="calendar-outline" size={18} color={COLORS.primary} />
              <Text maxFontSizeMultiplier={1.4} style={styles.customDateText}>
                {customExpiryDate.toLocaleDateString()}
              </Text>
              <Ionicons name="chevron-down" size={16} color={COLORS.textMuted} />
            </HapticPressable>
            {showDatePicker && (
              <View style={styles.datePickerCard}>
              <DateTimePicker
                value={customExpiryDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                themeVariant="light"
                textColor={COLORS.text}
                accentColor={COLORS.primary}
                style={styles.datePicker}
                minimumDate={new Date()}
                onChange={(event, date) => {
                  if (Platform.OS === 'android') setShowDatePicker(false);
                  if (date) updateField('customExpiry', date.toISOString());
                }}
              />
            {Platform.OS === 'ios' && (
              <HapticPressable
                style={styles.inlineDateDone}
                onPress={() => setShowDatePicker(false)}
                haptic={null}
              >
                <Text maxFontSizeMultiplier={1.4} style={styles.inlineDateDoneText}>Done</Text>
              </HapticPressable>
            )}
              </View>
            )}
          </View>
        )}
      </View>}

      {/* Visibility */}
      <SharingPicker {...audience.pickerProps} disabled={isSubmitting} />
      <PostingRules />

      {/* Submit */}
      <HapticPressable scaleDown={0.97}
        testID="CreateRequest.button.submit"
        accessibilityLabel={audience.label}
        accessibilityHint={audience.submitHint}
        style={[styles.submitButton, disabled && styles.submitButtonDisabled]}
        onPress={handleSubmit}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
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
  more: { flexDirection: 'row', minHeight: 44, alignItems: 'center', gap: SPACING.sm },
  moreLabel: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary },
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
  customDateContainer: {
    marginTop: SPACING.md,
  },
  customDateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.separator,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md + 2,
    backgroundColor: COLORS.surface,
  },
  customDateText: {
    ...TYPOGRAPHY.body,
    flex: 1,
    color: COLORS.text,
  },
  datePickerCard: {
    ...CARD_SURFACE,
    marginTop: SPACING.md,
    overflow: 'hidden',
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  datePicker: {
    alignSelf: 'stretch',
    backgroundColor: COLORS.surface,
  },
  inlineDateDone: {
    alignSelf: 'flex-end',
    minHeight: 44,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
    margin: SPACING.xs,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primaryMuted,
  },
  inlineDateDoneText: {
    ...TYPOGRAPHY.headline,
    color: COLORS.primary,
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
    marginTop: SPACING.md,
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
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.separator,
  },
  optionActive: {
    backgroundColor: COLORS.primary,
  },
  optionText: {
    ...TYPOGRAPHY.footnote,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    color: COLORS.textSecondary,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  optionTextActive: {
    color: COLORS.white,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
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
