import { listingIcon } from '../utils/listingPresentation';
import TextInput from '../components/AppTextInput';
import ShimmerImage from '../components/ShimmerImage';
import { useState, useEffect } from 'react';
import { directFeeLabel, isSaleListing, isTransferListing } from '../utils/directFee';
import ListingOffer from '../components/ListingOffer';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
  KeyboardAvoidingView,
  Keyboard,
  Linking,
  Image,
  ActivityIndicator,

  Platform,
} from 'react-native';
import { useHeaderHeight } from '@react-navigation/elements';
import useNavigationTask from '../hooks/useNavigationTask';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '../components/Icon';
import HapticPressable from '../components/HapticPressable';
import api from '../services/api';
import { resolveProjectSlot } from '../utils/projectRequest';
import { localDate } from '../utils/requestForm';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { haptics } from '../utils/haptics';
import { TERMS_URL, CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY, ENABLE_PAID_TIERS } from '../utils/config';

function directPaymentEstimate(listing, days) {
  const fee = listing.directFee;
  if (!fee || listing.listingType === 'giveaway') return null;
  const rate = directFeeLabel(listing);
  if (isSaleListing(listing) || fee.unit !== 'day') return rate;
  const cents = Math.round(Number(fee.amount) * 100);
  const money = value => `$${(value / 100).toFixed(2).replace(/\.00$/, '')}`;
  return `${days} ${days === 1 ? 'day' : 'days'} × ${money(cents)} = ${money(cents * days)} estimated`;
}

export default function BorrowRequestScreen({ route, navigation }) {
  const startNavigationTask = useNavigationTask(navigation, route.params.listing.id);
  const { listing } = route.params;
  const headerHeight = useHeaderHeight();
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const { user, isGracePeriodActive, requestPushPermission } = useAuth();
  const { showError } = useError();
  const isGiveaway = isTransferListing(listing);
  useEffect(() => { navigation.setOptions({ title: isSaleListing(listing) ? 'Request to buy' : isGiveaway ? 'Request this item' : 'Request to borrow' }); }, [listing.listingType, listing.directFee, navigation]);
  const [accessCheck, setAccessCheck] = useState({ loading: true, canAccess: true, reason: null });
  const minDays = Math.max(1, Number(listing.minDuration) || 1);
  const maxDays = Math.max(minDays, Number(listing.maxDuration) || 14);
  const addDays = (date, days) => { const result = new Date(date); result.setDate(result.getDate() + days); return result; };
  const clampEnd = (date, start) => new Date(Math.min(addDays(start, maxDays).getTime(), Math.max(addDays(start, minDays).getTime(), date.getTime())));
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [startDate, setStartDate] = useState(tomorrow);
  const [endDate, setEndDate] = useState(() => {
    const end = new Date(tomorrow);
    end.setDate(end.getDate() + minDays);
    return end;
  });
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  // Check if user can access this listing
  useEffect(() => {
    const checkAccess = async () => {
      try {
        const isPaid = !listing.isFree && parseFloat(listing.pricePerDay) > 0;

        // TODO: Restore tier check when re-enabling paid tiers (ENABLE_PAID_TIERS)
        if (ENABLE_PAID_TIERS && isPaid && user?.subscriptionTier !== 'plus' && !user?.isVerified && !isGracePeriodActive) {
          setAccessCheck({
            loading: false,
            canAccess: false,
            reason: 'subscription',
            requiredTier: 'plus',
          });
          return;
        }

        // The legacy tier check cannot distinguish Town borrowing from sales,
        // giveaways, or access granted through friends/a neighborhood. With
        // tiers disabled, listing reads and transaction creation enforce the
        // actual item-specific audience and verification requirements.
        if (ENABLE_PAID_TIERS) {
          const result = await api.checkSubscriptionAccess(listing.visibility);
          if (!result.canAccess) {
            setAccessCheck({
              loading: false,
              canAccess: false,
              reason: 'subscription',
              requiredTier: result.requiredTier,
            });
            return;
          }
        }

        // TODO: Restore verification gate when re-enabling paid tiers (ENABLE_PAID_TIERS)
        if (ENABLE_PAID_TIERS && (isPaid || listing.visibility === 'town') && !user?.isVerified && !isGracePeriodActive) {
          setAccessCheck({
            loading: false,
            canAccess: false,
            reason: 'verification',
          });
          return;
        }

        setAccessCheck({ loading: false, canAccess: true, reason: null });
      } catch (err) {
        // If check fails, allow the request and let backend handle it
        setAccessCheck({ loading: false, canAccess: true, reason: null });
      }
    };
    checkAccess();
  }, [listing.visibility, listing.isFree, user?.subscriptionTier, user?.isVerified, isGracePeriodActive]);

  const calculateDays = () => {
    return Math.round((Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()) - Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate())) / 86400000);
  };

  const days = calculateDays();
  const estimate = directPaymentEstimate(listing, days);
  const rentalFee = listing.isFree ? 0 : (listing.pricePerDay * days);
  const total = rentalFee + listing.depositAmount;

  const handleStartDateChange = (event, selectedDate) => {
    if (Platform.OS === 'android') setShowStartPicker(false);
    if (selectedDate) {
      setStartDate(selectedDate);
      setEndDate(current => clampEnd(current, selectedDate));
    }
  };

  const handleEndDateChange = (event, selectedDate) => {
    if (Platform.OS === 'android') setShowEndPicker(false);
    if (selectedDate) {
      setEndDate(clampEnd(selectedDate, startDate));
    }
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      ...(date.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}),
    });
  };

  const handleSubmit = async () => {
    if (!isGiveaway) {
      if (days < minDays || days > maxDays) {
        Alert.alert(
          'Adjust Your Dates',
          `This item can be borrowed for ${listing.minDuration}–${listing.maxDuration} days. Try picking a shorter or longer window.`
        );
        return;
      }
    }

    Keyboard.dismiss();
    setIsSubmitting(true);
    const isCurrent = startNavigationTask();
    try {
      const slot = await resolveProjectSlot(api, route.params);
      if (!isCurrent()) return;
      const result = await api.createTransaction({
        listingId: listing.id,
        ...(slot ? { projectItemId: slot.itemId } : {}),
        salePrice: isSaleListing(listing) ? Number(listing.directFee.amount) : undefined,
        ...(isGiveaway ? {} : {
          // The picker selects local calendar days, not instants in UTC.
          startDate: localDate(startDate),
          endDate: localDate(endDate),
        }),
        message: message.trim() || undefined,
      });

      if (!isCurrent()) return;
      haptics.success();
      navigation.replace('TransactionDetail', { id: result.id });
      requestPushPermission?.('borrow_updates');
    } catch (error) {
      if (!isCurrent() || error.code === 'LEGAL_CANCELLED') return;
      haptics.error();
      showError({
        message: error.message || 'Couldn\'t send your request right now. Please check your connection and try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Show loading while checking access
  if (accessCheck.loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.spinner} />
      </View>
    );
  }

  // Show subscription upgrade prompt
  if (!accessCheck.canAccess && accessCheck.reason === 'subscription') {
    return (
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.promptContent}>
          {/* Item Preview */}
          <View style={[styles.cardBox, styles.promptItemCard]}>
            <ShimmerImage category={listing.category} title={listing.title}
              source={{ uri: listing.photos?.[0] || null }} placeholderIcon={listingIcon(listing)}
              style={styles.promptItemImage}
            />
            <View style={styles.promptItemInfo}>
              <Text style={styles.promptItemTitle}>{listing.title}</Text>
              <Text maxFontSizeMultiplier={1.4} style={styles.promptItemOwner}>{listing.ownerMasked ? 'from a verified lender' : `from ${listing.owner.firstName}`}</Text>
            </View>
          </View>

          {/* Upgrade Card */}
          <View style={[styles.cardBox, styles.promptCard]}>
            <Text style={styles.promptTitle}>Verify to Unlock</Text>
            <Text style={styles.promptText}>
              {listing.isFree === false
                ? 'Paid rentals require verification. Verify to rent items from your neighbors.'
                : 'This item is shared town-wide. Verify to borrow from neighbors across your town.'}
            </Text>

            <View style={styles.promptBenefits}>
              <View style={styles.promptBenefit}>
                <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                <Text style={styles.promptBenefitText}>Everything in Free</Text>
              </View>
              <View style={styles.promptBenefit}>
                <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                <Text style={styles.promptBenefitText}>Request items shared with you</Text>
              </View>
              <View style={styles.promptBenefit}>
                <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                <Text style={styles.promptBenefitText}>Keep your inventory private</Text>
              </View>
            </View>

            <HapticPressable scaleDown={0.97}
              haptic={null}
              style={styles.promptButton}
              onPress={() => navigation.navigate('Subscription')}
            >
              <Text maxFontSizeMultiplier={1.4} style={styles.promptButtonText}>See verification options</Text>
              <Ionicons name="arrow-forward" size={18} color={COLORS.background} />
            </HapticPressable>
          </View>

          <HapticPressable
            haptic={null}
            style={styles.promptSecondaryButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.promptSecondaryText}>Maybe Later</Text>
          </HapticPressable>
        </ScrollView>
      </View>
    );
  }

  // Show verification prompt for town-level items
  if (!accessCheck.canAccess && accessCheck.reason === 'verification') {
    return (
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.promptContent}>
          {/* Item Preview */}
          <View style={[styles.cardBox, styles.promptItemCard]}>
            <ShimmerImage category={listing.category} title={listing.title}
              source={{ uri: listing.photos?.[0] || null }} placeholderIcon={listingIcon(listing)}
              style={styles.promptItemImage}
            />
            <View style={styles.promptItemInfo}>
              <Text style={styles.promptItemTitle}>{listing.title}</Text>
              <Text maxFontSizeMultiplier={1.4} style={styles.promptItemOwner}>{listing.ownerMasked ? 'from a verified lender' : `from ${listing.owner.firstName}`}</Text>
            </View>
          </View>

          {/* Verification Card */}
          <View style={[styles.cardBox, styles.promptCard]}>
            <Text style={styles.promptTitle}>Verify Your Identity</Text>
            <Text style={styles.promptText}>
              Town-wide sharing requires identity verification to keep everyone safe. This is a one-time process that only takes a minute.
            </Text>

            <View style={styles.promptBenefits}>
              <View style={styles.promptBenefit}>
                <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                <Text style={styles.promptBenefitText}>Request items explicitly shared with you</Text>
              </View>
              <View style={styles.promptBenefit}>
                <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                <Text style={styles.promptBenefitText}>Build trust with verified badge</Text>
              </View>
              <View style={styles.promptBenefit}>
                <Ionicons name="checkmark-circle" size={18} color={COLORS.primary} />
                <Text style={styles.promptBenefitText}>Quick and secure process</Text>
              </View>
            </View>

            <HapticPressable scaleDown={0.97}
              haptic={null}
              style={styles.promptButton}
              onPress={() => navigation.navigate('IdentityVerification', { source: 'town_browse', totalSteps: 2 })}
            >
              <Text maxFontSizeMultiplier={1.4} style={styles.promptButtonText}>Verify Now</Text>
              <Ionicons name="arrow-forward" size={18} color={COLORS.background} />
            </HapticPressable>
          </View>

          <HapticPressable
            haptic={null}
            style={styles.promptSecondaryButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.promptSecondaryText}>Maybe Later</Text>
          </HapticPressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}>
    <ScrollView style={styles.container} contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
      {/* Item Summary */}
      <View style={styles.itemCard}>
        <ShimmerImage category={listing.category} title={listing.title}
          source={{ uri: listing.photos?.[0] || null }} placeholderIcon={listingIcon(listing)}
          style={styles.itemImage}
        />
        <View style={styles.itemInfo}>
          <Text style={styles.itemTitle}>{listing.title}</Text>
          <Text maxFontSizeMultiplier={1.4} style={styles.itemOwner}>
            {listing.ownerMasked ? 'from a verified lender' : `from ${listing.owner?.firstName || 'the owner'}${listing.owner?.lastName ? ` ${listing.owner.lastName}` : ''}`}
          </Text>
          <ListingOffer listing={listing} showPrice={false} plain />
        </View>
      </View>

      {/* Dates — hidden for giveaways */}
      {!isGiveaway && (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Borrow dates</Text>
        <Text style={styles.hint}>
          {minDays === maxDays ? `${minDays} ${minDays === 1 ? 'day' : 'days'}` : `${minDays}–${maxDays} days`}
        </Text>

        <View style={[styles.dateRow, width / fontScale < 320 && styles.dateRowStacked]}>
          <HapticPressable
            haptic={null}
            accessibilityRole="button"
            accessibilityState={{ expanded: showStartPicker }}
            style={[styles.dateButton, showStartPicker && styles.dateButtonActive]}
            onPress={() => { Keyboard.dismiss(); setShowStartPicker(!showStartPicker); setShowEndPicker(false); }}
          >
            <Text maxFontSizeMultiplier={1.4} style={styles.dateLabel}>Pickup</Text>
            <Text maxFontSizeMultiplier={1.4} style={styles.dateValue}>{formatDate(startDate)}</Text>
          </HapticPressable>
          <HapticPressable
            haptic={null}
            accessibilityRole="button"
            accessibilityState={{ expanded: showEndPicker }}
            style={[styles.dateButton, showEndPicker && styles.dateButtonActive]}
            onPress={() => { Keyboard.dismiss(); setShowEndPicker(!showEndPicker); setShowStartPicker(false); }}
          >
            <Text maxFontSizeMultiplier={1.4} style={styles.dateLabel}>Return by</Text>
            <Text maxFontSizeMultiplier={1.4} style={styles.dateValue}>{formatDate(endDate)}</Text>
          </HapticPressable>
        </View>

        {showStartPicker && (
          <View style={styles.pickerContainer}>
            <DateTimePicker
              value={startDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              themeVariant="light"
              textColor={COLORS.text}
              accentColor={COLORS.primary}
              style={{ width: '100%', backgroundColor: COLORS.surface }}
              minimumDate={new Date()}
              onChange={handleStartDateChange}
            />
            {Platform.OS === 'ios' && (
              <HapticPressable
                haptic={null}
                style={styles.pickerDoneButton}
                onPress={() => setShowStartPicker(false)}
              >
                <Text style={styles.pickerDoneText}>Done</Text>
              </HapticPressable>
            )}
          </View>
        )}

        {showEndPicker && (
          <View style={styles.pickerContainer}>
            <DateTimePicker
              value={endDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              themeVariant="light"
              textColor={COLORS.text}
              accentColor={COLORS.primary}
              style={{ width: '100%', backgroundColor: COLORS.surface }}
              minimumDate={addDays(startDate, minDays)}
              maximumDate={addDays(startDate, maxDays)}
              onChange={handleEndDateChange}
            />
            {Platform.OS === 'ios' && (
              <HapticPressable
                haptic={null}
                style={styles.pickerDoneButton}
                onPress={() => setShowEndPicker(false)}
              >
                <Text style={styles.pickerDoneText}>Done</Text>
              </HapticPressable>
            )}
          </View>
        )}

        <Text style={styles.daysText}>{days} {days === 1 ? 'day' : 'days'}</Text>
      </View>
      )}

      {/* Message */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Note to owner (optional)</Text>
        <TextInput
          style={[styles.input, styles.messageInput]}
          accessibilityLabel="Private message to owner"
          value={message}
          onChangeText={setMessage}
          onFocus={() => { setShowStartPicker(false); setShowEndPicker(false); }}
          placeholder="Add a private note for pickup."
          placeholderTextColor={COLORS.textMuted}
          multiline
          numberOfLines={4}
          maxLength={500}
          autoCapitalize="sentences"
          autoCorrect={true}
          spellCheck={true}
        />
      </View>

      {!!estimate && <Text style={styles.hint}>Agree on payment before pickup. Borrowhood does not collect or process this fee.</Text>}
      {/* Pricing — hidden for giveaways and free rentals */}
      {!isGiveaway && total > 0 && (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Payment Summary</Text>
        <View style={styles.pricingCard}>
          {days > 0 && (
            <View style={styles.priceRow}>
              <Text maxFontSizeMultiplier={1.4} style={styles.priceLabel}>
                Rental fee ({days} days x ${listing.pricePerDay})
              </Text>
              <Text maxFontSizeMultiplier={1.4} style={styles.priceValue}>${rentalFee.toFixed(2)}</Text>
            </View>
          )}
          {listing.depositAmount > 0 && (
            <View style={styles.priceRow}>
              <Text maxFontSizeMultiplier={1.4} style={styles.priceLabel}>Refundable deposit</Text>
              <Text maxFontSizeMultiplier={1.4} style={styles.priceValue}>${listing.depositAmount.toFixed(2)}</Text>
            </View>
          )}
          <View style={[styles.priceRow, styles.totalRow]}>
            <Text maxFontSizeMultiplier={1.4} style={styles.totalLabel}>Total authorization hold</Text>
            <Text style={styles.totalValue}>${total.toFixed(2)}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="information-circle-outline" size={14} color={COLORS.gray[400]} />
          <Text style={[styles.depositNote, { flex: 1 }]}>Deposit is refunded when you return the item in good condition</Text>
        </View>
      </View>
      )}

      <HapticPressable accessibilityRole="link" onPress={() => Linking.openURL(TERMS_URL)
        .catch(() => showError({ message: 'Could not open the Terms of Service. Please try again.' }))}>
        <Text style={styles.termsText}>Review the Terms of Service and exchange risks</Text>
      </HapticPressable>
    </ScrollView>
    <View style={[styles.submitFooter, { paddingBottom: keyboardVisible ? SPACING.md : Math.max(insets.bottom, SPACING.md) }]}>
      {!!estimate && <View accessibilityLiveRegion="polite" style={styles.estimate}>
        <Text style={styles.estimateAmount}>{estimate}</Text>
        <Text style={styles.estimatePayee}>Pay {listing.ownerMasked ? 'the owner' : listing.owner?.firstName || 'the owner'} directly.</Text>
      </View>}
      {/* Submit stays above the keyboard so no dismissal toolbar is needed. */}
      <HapticPressable scaleDown={0.97}
        haptic="light"
        style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
        onPress={handleSubmit}
        disabled={isSubmitting}
        accessibilityRole="button"
        accessibilityState={{ busy: isSubmitting, disabled: isSubmitting }}
      >
        {isSubmitting ? (
          <ActivityIndicator color={COLORS.white} />
        ) : (
          <Text maxFontSizeMultiplier={1.4} style={styles.submitButtonText}>
            {isSaleListing(listing) ? 'Request to Buy' : isGiveaway ? 'Request Item' : total > 0 ? `Request & Pay $${total.toFixed(2)}` : 'Send Request'}
          </Text>
        )}
      </HapticPressable>
    </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  promptContent: {
    padding: SPACING.xl,
    paddingBottom: 40,
  },
  cardBox: { ...CARD_SURFACE },
  promptItemCard: {
    flexDirection: 'row',
    padding: SPACING.md,
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  promptItemImage: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.gray[700],
  },
  promptItemInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  promptItemTitle: {
    ...TYPOGRAPHY.headline,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.text,
  },
  promptItemOwner: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  promptCard: {
    padding: SPACING.xl,
  },
  promptTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    marginBottom: SPACING.md,
    textAlign: 'left',
  },
  promptText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'left',
    marginBottom: SPACING.xl,
  },
  promptBenefits: {
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  promptBenefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  promptBenefitText: {
    ...TYPOGRAPHY.bodySmall,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    color: COLORS.text,
  },
  promptButton: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  promptButtonText: {
    ...TYPOGRAPHY.button,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.background,
  },
  promptSecondaryButton: {
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    marginTop: SPACING.md,
  },
  promptSecondaryText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
  },
  content: {
    padding: SPACING.xl,
  },
  itemCard: {
    flexDirection: 'row',
    paddingBottom: SPACING.xl,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
    gap: SPACING.md,
    marginBottom: SPACING.xl,
  },
  itemImage: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.gray[200],
  },
  itemInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  itemTitle: {
    ...TYPOGRAPHY.headline,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.text,
  },
  itemOwner: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  giveawayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: SPACING.xs,
  },
  giveawayBadgeText: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.secondary,
    fontWeight: '400',
  },
  section: {
    marginBottom: SPACING.xl,
  },
  sectionTitle: {
    ...TYPOGRAPHY.headline,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  hint: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  dateRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  dateRowStacked: { flexDirection: 'column' },
  dateButton: {
    minHeight: 60,
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.separator,
  },
  dateButtonActive: {
    borderColor: COLORS.primary,
  },
  pickerContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.separator,
    marginTop: SPACING.sm,
    overflow: 'hidden',
  },
  pickerDoneButton: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
  },
  pickerDoneText: {
    ...TYPOGRAPHY.headline,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.primary,
  },
  dateLabel: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
    fontFamily: 'DMSans_500Medium',
    fontWeight: '500',
  },
  dateValue: {
    ...TYPOGRAPHY.headline,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.text,
  },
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
  daysText: {
    textAlign: 'center',
    ...TYPOGRAPHY.bodySmall,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    color: COLORS.primary,
    fontWeight: '400',
    marginTop: SPACING.md,
  },
  messageInput: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  pricingCard: {
    ...CARD_SURFACE,
    padding: SPACING.lg,
    backgroundColor: COLORS.primaryMuted,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  priceLabel: {
    ...TYPOGRAPHY.bodySmall,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_500Medium',
    fontWeight: '500',
  },
  priceValue: {
    ...TYPOGRAPHY.bodySmall,
    fontSize: TYPOGRAPHY.bodySmall.fontSize,
    color: COLORS.primary,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  totalRow: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.separator,
    marginBottom: 0,
  },
  totalLabel: {
    ...TYPOGRAPHY.headline,
    fontSize: TYPOGRAPHY.body.fontSize,
    color: COLORS.primary,
  },
  totalValue: {
    ...TYPOGRAPHY.h3,
    fontSize: TYPOGRAPHY.h3.fontSize,
    fontWeight: '600',
    color: COLORS.primary,
  },
  depositNote: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    marginTop: SPACING.sm,
  },
  estimate: { gap: SPACING.xs, paddingBottom: SPACING.xs },
  estimateAmount: { ...TYPOGRAPHY.headline, color: COLORS.text, textAlign: 'center' },
  estimatePayee: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, textAlign: 'center' },
  submitFooter: {
    backgroundColor: COLORS.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.lg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    ...TYPOGRAPHY.button,
    color: COLORS.white,
    fontSize: TYPOGRAPHY.body.fontSize,
  },
  termsText: {
    ...TYPOGRAPHY.footnote,
    textDecorationLine: 'underline',
    color: COLORS.primaryDark,
    textAlign: 'center',
    marginTop: SPACING.md,
    marginBottom: SPACING.md,
  },
});
import { ThemedAlert as Alert } from "../components/ThemedAlert";
