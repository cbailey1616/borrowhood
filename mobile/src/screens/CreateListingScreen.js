import { postReceipt, privateOfferReceipt, returnWithReceipt } from '../utils/postReceipt';
import useReduceMotion from '../hooks/useReduceMotion';
import TextInput from '../components/AppTextInput';
import GiveawayOptions from '../components/GiveawayOptions';
import SalePriceInput from '../components/SalePriceInput';
import usePostAudiences from '../hooks/usePostAudiences';
import SharingPicker from '../components/SharingPicker';
import PostingRules, { showPostWarning } from '../components/PostingRules';
import DirectFeePicker from '../components/DirectFeePicker';
import { directFeePayload } from '../utils/directFee';
import { ENABLE_PAYMENTS } from '../utils/config';
import { useState, useEffect, useRef, useCallback } from 'react';
import useFormDraft from '../hooks/useFormDraft';
import useNavigationTask from '../hooks/useNavigationTask';
import DraftStatus from '../components/DraftStatus';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform,
  Keyboard,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { Ionicons } from '../components/Icon';
import CategoryIcon from '../components/CategoryIcon';
import * as ImagePicker from 'expo-image-picker';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { useFocusEffect } from '@react-navigation/native';
import { CARD_SURFACE, COLORS, CONDITION_LABELS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import HapticPressable from '../components/HapticPressable';
import ActionSheet from '../components/ActionSheet';
import { haptics } from '../utils/haptics';

const CONDITIONS = ['like_new', 'good', 'fair', 'worn'];
const hasItemContent = item => Boolean(item.title?.trim() || item.description?.trim()
  || item.photos?.some(uri => uri?.trim())
  || String(item.salePrice ?? '').trim() || String(item.directFeeAmount ?? '').trim());

export default function CreateListingScreen({ navigation, route }) {
  const reduceMotion = useReduceMotion();
  const { user, refreshUser } = useAuth();
  const { showError, showToast } = useError();
  const scrollRef = useRef(null);
  const titleRef = useRef(null);
  const fieldPositions = useRef({});

  useFocusEffect(useCallback(() => { refreshUser(); }, [refreshUser]));
  const [categories, setCategories] = useState([]);
  const requestMatch = route?.params?.requestMatch;
  const requestMatchId = requestMatch?.id || null;
  // Feed shortcuts only seed a fresh item. Keep the same draft available from Post.
  const initialType = !requestMatch && !route?.params?.relistFrom && route?.params?.initialListingType;

  const draftScope = user?.id ? `${user.id}.item.${requestMatchId || route?.params?.relistFrom?.id || 'new'}` : null;
  const startNavigationTask = useNavigationTask(navigation, draftScope);
  const [formData, setFormData, draft] = useFormDraft(draftScope, {
    listingType: ['giveaway', 'sell'].includes(initialType) ? initialType : 'lend',
    salePrice: '',
    title: '',
    description: '',
    condition: 'good',
    categoryId: null,
    visibility: requestMatchId ? ['private'] : [],
    circleId: null,
    isFree: true,
    chargeFee: false,
    directFeeAmount: '',
    pricePerDay: '',
    requireDeposit: false,
    depositAmount: '',
    minDuration: '1',
    maxDuration: '14',
    photos: [],
  }, { restoreAutomatically: false, hasContent: hasItemContent });
  const listingType = formData.listingType;
  const isGiveaway = ['giveaway', 'sell'].includes(listingType);
  const isSale = listingType === 'sell';
  const setListingType = value => setFormData(prev => ({ ...prev, listingType: value }));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [showDescription, setShowDescription] = useState(false);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState({});
  const [showPhotoActionSheet, setShowPhotoActionSheet] = useState(false);
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [removePhotoIndex, setRemovePhotoIndex] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({ title: false, photos: false, categoryId: false, pricePerDay: false });

  // Pre-populate from relist data
  useEffect(() => {
    if (!draft.ready || draft.restored) return;
    const relistFrom = route?.params?.relistFrom;
    if (relistFrom) {
      setFormData(prev => ({
        ...prev,
        listingType: relistFrom.listingType || 'lend',
        salePrice: relistFrom.directFee?.amount?.toString() || '',
        title: relistFrom.title || '',
        description: relistFrom.description || '',
        condition: relistFrom.condition || 'good',
        categoryId: relistFrom.categoryId || null,
        visibility: [],
        circleId: null,
        isFree: relistFrom.isFree ?? true,
        pricePerDay: relistFrom.pricePerDay?.toString() || '',
        depositAmount: relistFrom.depositAmount?.toString() || '',
        minDuration: relistFrom.minDuration?.toString() || '1',
        maxDuration: relistFrom.maxDuration?.toString() || '14',
        photos: [], // Photos left empty — originals are S3 URLs
      }), { markChanged: false });
    }
  }, [route?.params?.relistFrom, draft.ready, draft.restored]);

  // Pre-populate from request match ("I Can Help" flow)
  useEffect(() => {
    if (requestMatch && draft.ready && !draft.restored) {
      setFormData(prev => ({
        ...prev,
        title: requestMatch.title || '',
        description: requestMatch.title ? `Re: ${requestMatch.title}` : '',
        categoryId: requestMatch.categoryId || null,
      }), { markChanged: false });
    }
  }, [requestMatch, draft.ready, draft.restored]);

  useEffect(() => {
    let active = true;
    let retry;
    const fetchCategories = async (canRetry = true) => {
      try {
        const rows = await api.getCategories();
        if (active) setCategories(rows || []);
      } catch {
        if (active && canRetry) retry = setTimeout(() => fetchCategories(false), 2000);
      }
    };
    fetchCategories();
    return () => { active = false; clearTimeout(retry); };
  }, []);

  const audience = usePostAudiences({ user, navigation, formData, setFormData, draft,
    initialCommunityId: route?.params?.initialCommunityId,
    keepPrivate: Boolean(requestMatchId || route?.params?.relistFrom) });
  const { communityId, communityIds } = audience;
  const submitLabel = requestMatchId ? 'Send private offer' : audience.label;
  const busy = isSubmitting || isSavingDraft || !draft.ready;
  const disabled = busy || (!requestMatchId && Boolean(audience.problem));
  const draftDisabled = busy || draft.hasPendingDraft || !hasItemContent(formData);

  const terms = [
    !isSale && (!isGiveaway && formData.chargeFee
      ? (formData.directFeeAmount ? `$${formData.directFeeAmount}/day` : 'Set fee') : 'Free'),
    `${CONDITION_LABELS[formData.condition]} condition`,
    !isGiveaway && `${formData.minDuration || 1}–${formData.maxDuration || 14} days`,
  ].filter(Boolean).join(' · ');

  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (field in fieldErrors) {
      setFieldErrors(prev => ({ ...prev, [field]: false }));
    }
  };

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.8,
        selectionLimit: 10 - formData.photos.length,
      });

      if (!result.canceled) {
        const newPhotos = result.assets.map(a => a.uri);
        const allPhotos = [...formData.photos, ...newPhotos].slice(0, 10);
        updateField('photos', allPhotos);
      }
    } catch (error) {
      haptics.error();
      showError({
        type: 'validation',
        title: 'Photo Error',
        message: 'Couldn\'t load photos from your library. Please try again.',
      });
    }
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      haptics.error();
      showError({
        type: 'validation',
        title: 'Camera Access Needed',
        message: 'BorrowHood needs camera access to take photos of your item. You can enable it in your device Settings.',
      });
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled) {
      const photoUri = result.assets[0].uri;
      const allPhotos = [...formData.photos, photoUri].slice(0, 10);
      updateField('photos', allPhotos);
    }
  };

  const handleRemovePhoto = (index) => {
    setRemovePhotoIndex(index);
    setShowPhotoActionSheet(true);
  };

  const confirmRemovePhoto = () => {
    if (removePhotoIndex !== null) {
      updateField('photos', formData.photos.filter((_, i) => i !== removePhotoIndex));
    }
    setRemovePhotoIndex(null);
  };

  const submitting = useRef(false);
  const handleSaveDraft = async () => {
    if (draftDisabled || submitting.current || requestMatchId) return;
    const isCurrent = startNavigationTask();
    submitting.current = true;
    setIsSavingDraft(true);
    Keyboard.dismiss();
    try {
      const saved = await draft.save();
      if (!isCurrent()) return;
      if (!saved) {
        showToast('Couldn’t save this draft. Keep the form open and try again.', 'error');
        return;
      }
      showToast('Draft saved on this device.', 'success');
      navigation.goBack();
    } finally {
      submitting.current = false;
      setIsSavingDraft(false);
    }
  };
  const handleSubmit = async (overrideData) => {
    if (disabled || submitting.current) return;
    const isCurrent = startNavigationTask();
    const data = overrideData || formData;
    let directFee;
    try { directFee = directFeePayload(data.listingType === 'sell' || (data.listingType === 'lend' && data.chargeFee), data.listingType === 'sell' ? data.salePrice : data.directFeeAmount, data.listingType === 'sell' ? 'flat' : 'day'); }
    catch (error) { if (!isSale) setShowDetails(true); showError({ message: error.message }); return; }

    const errors = {
      title: data.title.trim().length < 3,
      photos: data.photos.length === 0,
      categoryId: false,
    };

    if (errors.title || errors.photos || errors.categoryId) {
      setFieldErrors(errors);
      haptics.warning();

      // Scroll to the first field with an error
      const y = errors.photos ? fieldPositions.current.photos
        : errors.title ? fieldPositions.current.title
        : fieldPositions.current.categoryId;
      if (y != null && scrollRef.current) {
        scrollRef.current.scrollToPosition(0, Math.max(0, y - SPACING.xl), !reduceMotion);
      }

      if (errors.title && !errors.photos) titleRef.current?.focus();
      return;
    }

    // Validate rental fee when charging
    if (ENABLE_PAYMENTS && !isGiveaway && !data.isFree && !(parseFloat(data.pricePerDay) >= 5)) {
      setFieldErrors(prev => ({ ...prev, pricePerDay: true }));
      Keyboard.dismiss();
      haptics.warning();
      showError({
        type: 'validation',
        title: 'Borrow Fee Required',
        message: parseFloat(data.pricePerDay) > 0
          ? 'Minimum borrow fee is $5/day.'
          : 'Please enter a borrow fee amount (minimum $5/day).',
      });
      return;
    }

    // Auto-disable deposit if amount is $0
    if (data.requireDeposit && !(parseFloat(data.depositAmount) > 0)) {
      data.requireDeposit = false;
    }

    submitting.current = true;
    setIsSubmitting(true);
    try {
      const payload = await draft.prepareSubmission({ ...data, requestMatchId, communityId }, async () => {
        // Upload photos to S3 (skip if no photos - S3 not configured for testing)
        const photoUrls = data.photos.length > 0
          ? await api.uploadImages(data.photos, 'listings')
          : [];

        return {
          title: data.title.trim(),
          description: data.description.trim() || undefined,
          condition: data.condition,
          categoryId: data.categoryId || undefined,
          visibility: requestMatchId ? ['private'] : data.visibility,
          sharingConfirmed: true,
          townPreviewEnabled: !requestMatchId && data.visibility.includes('town'),
          directFee,
          circleId: !requestMatchId && data.visibility.includes('circle') ? data.circleId : undefined,
          isFree: !ENABLE_PAYMENTS || isGiveaway ? true : data.isFree,
          pricePerDay: (!ENABLE_PAYMENTS || isGiveaway || data.isFree) ? undefined : parseFloat(data.pricePerDay) || 0,
          depositAmount: (!ENABLE_PAYMENTS || isGiveaway || !data.requireDeposit) ? 0 : parseFloat(data.depositAmount) || 0,
          minDuration: isGiveaway ? undefined : parseInt(data.minDuration) || 1,
          maxDuration: isGiveaway ? undefined : parseInt(data.maxDuration) || 14,
          listingType,
          photos: photoUrls.length > 0 ? photoUrls : undefined,
          communityId: requestMatchId ? undefined : communityId || undefined,
          communityIds: requestMatchId ? undefined : communityIds,
          requestMatchId: requestMatchId || undefined,
        };
      });
      const result = await api.createListing(payload);

      Keyboard.dismiss();
      haptics.success();
      await draft.clear().catch(() => showToast('Item saved. The local draft could not be cleared.', 'info'));
      if (!isCurrent()) return;
      const receipt = requestMatchId ? { ...privateOfferReceipt(requestMatch, result?.id), closeChooser: true }
        : postReceipt(payload.title, audience.names, result?.id);
      if (result?.pricingDowngraded) receipt.message += ' Listed for free. Plus is required to charge borrow fees.';
      returnWithReceipt(navigation, showToast, receipt);
    } catch (error) {
      if (!isCurrent()) return;
      if (showPostWarning(error, showError, { titleRef, action: requestMatchId ? 'offer' : 'post' })) return;
      const errorMsg = error.message?.toLowerCase() || '';

      if (errorMsg.includes('network') || errorMsg.includes('fetch')) {
        haptics.error();
        showError({
          type: 'network',
          message: 'Your item couldn\'t be uploaded. Check your connection and try again. Your entries are still in this form.',
        });
      } else {
        haptics.error();
        showError({
          message: error.message || 'Something went wrong creating your listing. Please try again.',
        });
      }
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
    <KeyboardAwareScrollView
      ref={scrollRef}
      style={styles.scrollContainer}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      enableOnAndroid={true}
      extraScrollHeight={Platform.OS === 'ios' ? 20 : 0}
      enableResetScrollToCoords={false}
    >
      {/* Request Match Banner */}
      {requestMatch && (
        <View style={styles.requestMatchBanner}>
          <Ionicons name="request-note" size={18} color={COLORS.primary} />
          <Text style={styles.requestMatchText} numberOfLines={2}>
            Private offer for {requestMatch.requester?.firstName || requestMatch.requesterName || 'a neighbor'} · {requestMatch.title}
          </Text>
        </View>
      )}

      <DraftStatus draft={draft} quiet />
      {draft.hasPendingDraft && <HapticPressable accessibilityRole="button"
        accessibilityLabel={draft.pendingDraftTitle ? `Continue draft, ${draft.pendingDraftTitle}` : 'Continue draft'}
        onPress={draft.resume} style={styles.resumeDraft}>
        <Text style={styles.resumeDraftText}>Continue draft</Text>
        {!!draft.pendingDraftTitle && <Text numberOfLines={1} style={styles.draftTitle}>{draft.pendingDraftTitle}</Text>}
      </HapticPressable>}

      {/* Listing Type */}
      <View style={styles.section}>
        <Text maxFontSizeMultiplier={1.4} style={styles.label}>How are you sharing it?</Text>
        <View style={styles.options}>
          {[
            ['lend', 'Lend', 'They return it'],
            ['giveaway', 'Giveaway', 'Free to keep'],
            ['sell', 'Sell', 'Set your price'],
          ].map(([value, title, hint]) => (
            <HapticPressable key={value} style={[styles.typeChoice, listingType === value && styles.typeChoiceSelected]}
              accessibilityRole="radio" accessibilityLabel={title} accessibilityHint={hint} disabled={busy} accessibilityState={{ checked: listingType === value }}
              onPress={() => { setListingType(value); haptics.selection(); }} haptic={null}>
              <Text style={[styles.typeTitle, listingType === value && styles.activeTitle]}>{title}</Text>
            </HapticPressable>
          ))}
        </View>
        {listingType === 'giveaway' && <GiveawayOptions />}
        {isSale && <SalePriceInput amount={formData.salePrice || ''} onChange={value => updateField('salePrice', value)} />}
      </View>

      {/* Photos */}
      <View onLayout={(e) => { fieldPositions.current.photos = e.nativeEvent.layout.y; }} style={styles.section}>
        {formData.photos.some(uri => failedPhotos[uri]) && <Text accessibilityRole="alert" style={styles.hint}>A photo couldn’t load. Remove it and choose it again.</Text>}
        <View style={styles.photoRow}>
          {formData.photos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              style={styles.photoScroll} contentContainerStyle={styles.thumbnails}>
              {formData.photos.map((uri, index) => (
                <View key={index} style={styles.photoWrapper}>
                  <Image source={{ uri }} style={styles.photo} accessible accessibilityLabel={`Photo ${index + 1}`}
                    onError={() => setFailedPhotos(previous => ({ ...previous, [uri]: true }))}
                    onLoad={() => setFailedPhotos(previous => ({ ...previous, [uri]: false }))} />
                  <HapticPressable accessibilityRole="button" accessibilityLabel={`Remove photo ${index + 1}`}
                    style={styles.removePhoto} onPress={() => handleRemovePhoto(index)} disabled={busy} haptic={null}>
                    <View style={styles.removeIcon}><Ionicons name="close" size={16} color={COLORS.white} /></View>
                  </HapticPressable>
                </View>
              ))}
            </ScrollView>
          )}
          <View style={formData.photos.length ? styles.photoInfo : styles.emptyPhotos}>
            {formData.photos.length > 0 && <Text style={styles.photoCount}>{formData.photos.length} of 10 photos</Text>}
            {formData.photos.length < 10 &&
              <HapticPressable testID="CreateListing.button.addPhoto" accessibilityRole="button"
                accessibilityLabel="Add photos" accessibilityHint="Choose Camera or Gallery. At least one photo is required."
                style={[styles.addPhotoButton, !formData.photos.length && styles.firstPhoto, fieldErrors.photos && styles.fieldError]}
                onPress={() => { Keyboard.dismiss(); setAddingPhotos(true); }} disabled={busy} haptic="light">
                <View style={styles.photoAction}>
                  <Ionicons name="camera" size={24} color={COLORS.primary} />
                  <Text style={styles.addPhotoText}>Add photos</Text>
                </View>
                {!formData.photos.length && <Text style={styles.photoLimit}>1–10 photos</Text>}
              </HapticPressable>}
          </View>
        </View>
        {fieldErrors.photos && <Text accessibilityRole="alert" style={styles.errorText}>Add at least one photo.</Text>}
      </View>

      {/* Title */}
      <View onLayout={(e) => { fieldPositions.current.title = e.nativeEvent.layout.y; }}>
        <Text maxFontSizeMultiplier={1.4} style={[styles.label, fieldErrors.title && styles.fieldErrorLabel]}>Title</Text>
        <TextInput
          ref={titleRef}
          testID="CreateListing.input.title"
          accessibilityLabel="Listing title"
          style={[styles.input, fieldErrors.title && styles.fieldError]}
          value={formData.title}
          onChangeText={(v) => updateField('title', v)}
          placeholder="Cordless drill"
          placeholderTextColor={COLORS.textMuted}
          maxLength={255}
          autoCapitalize="sentences"
          autoCorrect={true}
          spellCheck={true}
        />
        {fieldErrors.title && <Text accessibilityRole="alert" style={styles.errorText}>{formData.title.trim()
          ? 'Use at least 3 characters for the title.' : 'Give this item a title.'}</Text>}
      </View>

      {showDescription || formData.description ? <View style={styles.description}>
        <Text maxFontSizeMultiplier={1.4} style={styles.label}>Description</Text>
        <TextInput
          testID="CreateListing.input.description"
          accessibilityLabel="Listing description"
          style={[styles.input, styles.textArea]}
          value={formData.description}
          onChangeText={(v) => updateField('description', v)}
          placeholder="What’s included? Anything to know before using it?"
          placeholderTextColor={COLORS.textMuted}
          multiline
          numberOfLines={4}
          maxLength={2000}
          autoCapitalize="sentences"
          autoCorrect={true}
          spellCheck={true}
        />
      </View> : (
        <HapticPressable accessibilityRole="button" accessibilityLabel="Add a description"
          style={styles.addDescription} onPress={() => setShowDescription(true)} disabled={isSavingDraft || isSubmitting}>
          <Ionicons name="add" size={20} color={COLORS.primary} />
          <Text style={styles.link}>Add a description</Text>
        </HapticPressable>
      )}

      <HapticPressable accessibilityRole="button" accessibilityState={{ expanded: showDetails }}
        accessibilityLabel={`${showDetails ? 'Hide' : 'Edit'} item details. ${terms}`}
        onPress={() => setShowDetails(value => !value)} style={styles.terms} disabled={isSavingDraft || isSubmitting}>
        <Text style={styles.summary}>{terms}</Text>
        <Text style={styles.link}>{showDetails ? 'Done' : 'Edit'}</Text>
      </HapticPressable>
      {/* Any fee is arranged directly between neighbors. */}
      {!isGiveaway && showDetails && <DirectFeePicker enabled={Boolean(formData.chargeFee)} amount={formData.directFeeAmount || ''}
        onToggle={value => updateField('chargeFee', value)} onAmountChange={value => updateField('directFeeAmount', value)} />}
      {/* Duration — hidden for giveaways */}
      {!isGiveaway && showDetails && (
      <View style={styles.section}>
        <Text maxFontSizeMultiplier={1.4} style={styles.label}>Borrow duration (days)</Text>
        <View style={styles.durationRow}>
          <View style={styles.durationInput}>
            <Text maxFontSizeMultiplier={1.4} style={styles.durationLabel}>Min</Text>
            <TextInput
              style={styles.durationField}
              accessibilityLabel="Minimum days"
              value={formData.minDuration}
              onChangeText={(v) => updateField('minDuration', v)}
              keyboardType="number-pad"
            />
          </View>
          <Text style={styles.durationSeparator}>to</Text>
          <View style={styles.durationInput}>
            <Text maxFontSizeMultiplier={1.4} style={styles.durationLabel}>Max</Text>
            <TextInput
              style={styles.durationField}
              accessibilityLabel="Maximum days"
              value={formData.maxDuration}
              onChangeText={(v) => updateField('maxDuration', v)}
              keyboardType="number-pad"
            />
          </View>
        </View>
      </View>
      )}

      {showDetails && <View>
        {draft.restored && !draft.error && <DraftStatus draft={draft} allowDiscard quiet />}
      {/* Category */}
      <View onLayout={(e) => { fieldPositions.current.categoryId = e.nativeEvent.layout.y; }} style={styles.section}>
        <Text maxFontSizeMultiplier={1.4} style={[styles.label, fieldErrors.categoryId && styles.fieldErrorLabel]}>Category (optional)</Text>
        {categories.length > 0 ? (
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
        ) : (
          <Text style={{ ...TYPOGRAPHY.footnote, color: COLORS.textMuted }}>Loading categories...</Text>
        )}
      </View>

      {/* Condition */}
      <View style={styles.section}>
        <Text maxFontSizeMultiplier={1.4} style={styles.label}>Condition</Text>
        <View style={styles.options}>
          {CONDITIONS.map((condition) => (
            <HapticPressable
              key={condition} accessibilityRole="radio" accessibilityState={{ checked: formData.condition === condition }}
              style={[styles.option, formData.condition === condition && styles.optionActive]}
              onPress={() => {
                updateField('condition', condition);
                haptics.selection();
              }}
              haptic={null}
            >
              <Text maxFontSizeMultiplier={1.4} style={[styles.optionText, formData.condition === condition && styles.optionTextActive]}>
                {CONDITION_LABELS[condition]}
              </Text>
            </HapticPressable>
          ))}
        </View>
      </View>

      </View>}
      {requestMatchId ? <Text style={styles.hint}>Only the requester can see your offer. It expires in 14 days or when the request closes.</Text> : (
        <SharingPicker {...audience.pickerProps} listingType={listingType} disabled={busy} />
      )}
      <PostingRules />

      {/* Submit */}
      <HapticPressable scaleDown={0.97}
        testID="CreateListing.button.submit"
        accessibilityLabel={submitLabel}
        accessibilityHint={requestMatchId ? undefined : audience.submitHint}
        accessibilityRole="button"
        style={[styles.submitButton, disabled && styles.submitButtonDisabled]}
        onPress={() => handleSubmit()}
        disabled={disabled}
        haptic="light"
      >
        {isSubmitting ? (
          <ActivityIndicator color={COLORS.white} />
        ) : (
          <Text maxFontSizeMultiplier={1.4} style={styles.submitButtonText}>{submitLabel}</Text>
        )}
      </HapticPressable>
      {!requestMatchId && (
        <HapticPressable
          testID="CreateListing.button.saveDraft"
          accessibilityLabel="Save as draft"
          accessibilityHint="Save this unfinished item on this device and close the form."
          style={styles.saveDraft}
          onPress={handleSaveDraft}
          disabled={draftDisabled}
          haptic="light"
        >
          {isSavingDraft ? <ActivityIndicator color={COLORS.primary} />
            : <Text style={styles.saveDraftText}>Save as draft</Text>}
        </HapticPressable>
      )}

    </KeyboardAwareScrollView>

    <ActionSheet isVisible={addingPhotos} onClose={() => setAddingPhotos(false)}
      title="Add photos" message={requestMatchId ? "Only the requester will see these photos." : "Choose up to 10 photos. The first one appears in the feed."}
      actions={[
        { label: 'Camera', icon: <Ionicons name="camera" size={22} />, onPress: () => handleTakePhoto().catch(() =>
          showError({ message: 'Couldn’t open the camera. Try again or choose a photo from your gallery.' })) },
        { label: 'Gallery', icon: <Ionicons name="image" size={22} />, onPress: handlePickImage },
      ]} />

    {/* Remove Photo Action Sheet */}
    <ActionSheet
      isVisible={showPhotoActionSheet}
      onClose={() => {
        setShowPhotoActionSheet(false);
        setRemovePhotoIndex(null);
      }}
      title="Remove Photo"
      message="Are you sure you want to remove this photo?"
      actions={[
        {
          label: 'Remove',
          destructive: true,
          onPress: confirmRemovePhoto,
        },
      ]}
      cancelLabel="Cancel"
    />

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


    </View>
  );
}

const styles = StyleSheet.create({
  resumeDraft: { minHeight: 44, maxWidth: '100%', flexDirection: 'row', alignItems: 'center',
    alignSelf: 'flex-start', gap: SPACING.sm },
  resumeDraftText: { ...TYPOGRAPHY.buttonCaption, color: COLORS.primary, textDecorationLine: 'underline' },
  draftTitle: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, flexShrink: 1 },
  typeChoice: { flexGrow: 1, flexBasis: 78, minHeight: 48, padding: SPACING.sm, alignItems: 'center',
    justifyContent: 'center', borderWidth: 1, borderRadius: RADIUS.md, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  typeChoiceSelected: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryMuted },
  activeTitle: { color: COLORS.primary },
  typeTitle: { ...TYPOGRAPHY.buttonSmall, color: COLORS.textSecondary },
  description: { marginVertical: SPACING.md },
  addDescription: { flexDirection: 'row', minHeight: 48, alignItems: 'center', gap: SPACING.xs },
  link: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary },
  terms: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 56, paddingVertical: SPACING.sm,
    borderColor: COLORS.border, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: SPACING.lg },
  summary: { ...TYPOGRAPHY.bodySmall, color: COLORS.text, flex: 1 },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContainer: {
    flex: 1,
  },
  content: {
    padding: SPACING.xl,
  },
  requestMatchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.tints.primary15,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.xl,
  },
  requestMatchText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.text,
    flex: 1,
  },
  section: {
    marginBottom: SPACING.xl,
  },
  label: {
    ...TYPOGRAPHY.headline,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  hint: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  photoRow: { flexDirection: 'row', gap: SPACING.md, alignItems: 'center' },
  photoScroll: { flexShrink: 1, flexGrow: 0 },
  thumbnails: { flexDirection: 'row', gap: SPACING.sm },
  photoWrapper: { position: 'relative' },
  photo: { width: 88, height: 88, borderRadius: RADIUS.md, backgroundColor: COLORS.gray[200] },
  removePhoto: { position: 'absolute', top: 0, right: 0, width: 44, height: 44, alignItems: 'flex-end', padding: 4 },
  removeIcon: { width: 24, height: 24, borderRadius: 12, backgroundColor: COLORS.danger, alignItems: 'center', justifyContent: 'center' },
  photoInfo: { flexShrink: 0, maxWidth: '52%', alignItems: 'center' },
  emptyPhotos: { flex: 1 },
  photoCount: { ...TYPOGRAPHY.headline, color: COLORS.text, textAlign: 'center' },
  addPhotoButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  firstPhoto: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, borderColor: COLORS.border,
    borderWidth: 1, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, gap: SPACING.xs, minHeight: 72 },
  photoAction: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  addPhotoText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, flexShrink: 1, textAlign: 'center' },
  photoLimit: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, textAlign: 'center' },
  input: {
    borderWidth: 1,
    borderColor: COLORS.separator,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
    ...TYPOGRAPHY.body,
    backgroundColor: COLORS.surface,
    color: COLORS.text,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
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
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 2,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  categoryPillActive: {
    backgroundColor: COLORS.primary,
  },
  categoryPillText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '500',
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_500Medium',
  },
  categoryPillTextActive: {
    color: COLORS.white,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  optionActive: {
    backgroundColor: COLORS.primary,
  },
  optionText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  optionTextActive: {
    color: COLORS.white,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  toggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  freeLabel: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  toggleText: {
    ...TYPOGRAPHY.body,
    color: COLORS.text,
  },
  toggleTextDisabled: {
    color: COLORS.textSecondary,
  },
  toggleDisabled: {
    opacity: 0.5,
  },
  payoutHintCard: {
    ...CARD_SURFACE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.tints.primary10,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
  },
  payoutHintText: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.primary,
    flex: 1,
  },
  payoutHint: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    marginBottom: SPACING.sm,
  },
  switch: {
    width: 50,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderBrown,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  switchActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  switchKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  switchKnobActive: {
    alignSelf: 'flex-end',
  },
  priceInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.separator,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    backgroundColor: COLORS.surface,
    marginTop: SPACING.sm,
  },
  currency: {
    ...TYPOGRAPHY.h3,
    color: COLORS.textSecondary,
  },
  priceField: {
    flex: 1,
    ...TYPOGRAPHY.h3,
    paddingVertical: 14,
    marginLeft: SPACING.xs,
    color: COLORS.text,
  },
  priceSuffix: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  priceHint: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  durationInput: {
    flex: 1,
  },
  durationLabel: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  durationField: {
    borderWidth: 1,
    borderColor: COLORS.separator,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    ...TYPOGRAPHY.body,
    textAlign: 'center',
    backgroundColor: COLORS.surface,
    color: COLORS.text,
  },
  durationSeparator: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xl,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.lg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  saveDraft: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.xs },
  saveDraftText: { ...TYPOGRAPHY.button, color: COLORS.primary },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    textAlign: 'center', paddingHorizontal: SPACING.md,
    ...TYPOGRAPHY.button,
    color: COLORS.white,
  },
  // Overlay styles for community join prompt
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.photoCaptionSurface,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 100,
    paddingHorizontal: SPACING.xl,
  },
  overlayCard: {
    ...CARD_SURFACE,
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  overlayCardInner: {
    padding: 28,
  },
  overlayIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.tints.primary20,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: SPACING.lg,
  },
  overlayTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 10,
  },
  overlayText: {
    ...TYPOGRAPHY.subheadline,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.xl,
  },
  overlayButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  overlayButtonText: {
    ...TYPOGRAPHY.button,
    color: COLORS.background,
  },
  overlayDismiss: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: SPACING.sm,
  },
  overlayDismissText: {
    ...TYPOGRAPHY.subheadline,
    color: COLORS.textSecondary,
  },
  errorText: { ...TYPOGRAPHY.bodySmall, color: COLORS.danger, marginTop: SPACING.sm },
  fieldError: {
    borderColor: COLORS.danger,
    borderWidth: 1.5,
  },
  fieldErrorLabel: {
    color: COLORS.danger,
  },
});
