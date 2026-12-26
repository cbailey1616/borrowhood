import RefreshControl from '../components/HapticRefreshControl';
import useReduceMotion from '../hooks/useReduceMotion';
import ListingTypeIcon from '../components/ListingTypeIcon';
import NeighborAvatar from '../components/NeighborAvatar';
import ShimmerImage from '../components/ShimmerImage';
import PendingRequestCard from '../components/PendingRequestCard';
import useNavigationTask from '../hooks/useNavigationTask';
import ExchangeEndorsement from '../components/ExchangeEndorsement';
import ActionButton from '../components/ActionButton';
import ActionRow from '../components/ActionRow';
import { isSaleListing, isTransferListing } from '../utils/directFee';
import { needsReturnResponse, returnResponseLabel } from '../utils/returnReport';
import { returnHelpGuidance } from '../utils/returnHelpGuidance';
import { borrowGuidance } from '../utils/borrowStatus';
import { exchangeDetailRows } from '../utils/exchangeDetails';
import { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '../components/Icon';
import HapticPressable from '../components/HapticPressable';
import LayeredCard from '../components/LayeredCard';
import ActionSheet from '../components/ActionSheet';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import api from '../services/api';
import { haptics } from '../utils/haptics';
import RentalProgress from '../components/RentalProgress';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, CONDITION_LABELS } from '../utils/config';
import { cancelReturnReminders } from '../utils/returnReminders';
import { formatCalendarDate, parseCalendarDate } from '../utils/calendarDate';

async function dismissRelatedNotifications(transactionId) {
  try {
    const delivered = await Notifications.getPresentedNotificationsAsync();
    for (const n of delivered) {
      if (n.request.content.data?.transactionId === transactionId) {
        await Notifications.dismissNotificationAsync(n.request.identifier);
      }
    }
  } catch (e) {
    // Ignore — notifications may not be available on simulator
  }
}

export default function TransactionDetailScreen({ route, navigation }) {
  const startNavigationTask = useNavigationTask(navigation, route.params.id);
  const { id } = route.params;
  const { user } = useAuth();
  const { showError, showToast } = useError();
  const reduceMotion = useReduceMotion();
  const [transaction, setTransaction] = useState(null);
  const fetchGeneration = useRef(0);
  const [unavailable, setUnavailable] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [returnCheck, setReturnCheck] = useState(null);
  const [pickupSheetVisible, setPickupSheetVisible] = useState(false);
  const [moreTimeSheetVisible, setMoreTimeSheetVisible] = useState(false);
  const [cancelSheetVisible, setCancelSheetVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [endorsementSavedFor, setEndorsementSavedFor] = useState(null);
  const focusSession = useRef(null);
  const transactionRequest = useRef(null);
  const actionInProgress = useRef(false);
  const scrollRef = useRef(null);
  const detailsY = useRef(0);
  const revealDetails = useRef(false);

  useFocusEffect(useCallback(() => {
    setTransaction(null); setIsLoading(true); setUnavailable(false); setReturnCheck(null);
    dismissRelatedNotifications(id);
    const session = { id, userId: user?.id, active: false, unavailable: false };
    focusSession.current = session;
    const pause = () => {
      session.active = false;
      fetchGeneration.current++;
      clearInterval(session.timer);
    };
    const resume = () => {
      if (session.active || session.unavailable) return;
      session.active = true;
      session.timer = setInterval(() => {
        if (!transactionRequest.current && !actionInProgress.current) fetchTransaction();
      }, 10000);
      fetchTransaction();
    };
    if (AppState.currentState == null || AppState.currentState === 'active') resume();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') resume();
      else if (session.active) pause();
    });
    return () => { pause(); subscription.remove(); };
  }, [id, user?.id]));

  const isGiveaway = isTransferListing(transaction);
  useEffect(() => { navigation.setOptions({ title: transaction?.isBorrower && transaction?.status === 'pending' ? 'Your request' : isGiveaway ? 'Exchange details' : 'Borrow details' }); }, [transaction?.isBorrower, transaction?.status, isGiveaway, navigation]);

  // The server schedules reminders and applies the saved push preferences.
  useEffect(() => { cancelReturnReminders(id); }, [id]);

  const fetchTransaction = async () => {
    const session = focusSession.current;
    if (!session?.active || session.id !== id || session.userId !== user?.id) return;
    const generation = ++fetchGeneration.current;
    const current = startNavigationTask();
    // A resume or confirmed action needs fresh data. Wait out any older read
    // and keep only the most recent refresh requested for this exchange.
    const previous = transactionRequest.current;
    if (previous && previous.id === id && previous.userId === user?.id) {
      await previous.promise.catch(() => {});
      if (!current() || generation !== fetchGeneration.current) return;
    }
    const request = { id, userId: user?.id };
    try {
      request.promise = api.getTransaction(id);
      transactionRequest.current = request;
      const data = await request.promise;
      if (!current() || generation !== fetchGeneration.current) return;
      setUnavailable(false); setTransaction(data);
      setReturnCheck(previous => previous && previous.status === data.status && previous.id === data.id ? previous : null);
      setFetchError(null);
    } catch (error) {
      if (!current() || generation !== fetchGeneration.current) return;
      setReturnCheck(null);
      const missing = [403,404].includes(error.status);
      if (missing) { setTransaction(null); setUnavailable(true); session.unavailable = true; clearInterval(session.timer); }
      setFetchError(missing ? 'This exchange is no longer available. You can still find your other exchanges in Activity.' : 'Could not load this exchange. Check your connection and try again.');
    } finally {
      if (transactionRequest.current === request) transactionRequest.current = null;
      if (current() && generation === fetchGeneration.current) { setIsLoading(false); setRefreshing(false); }
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchTransaction();
  };

  const handleConfirmPickup = async () => {
    if (actionInProgress.current) return;
    actionInProgress.current = true;
    setActionLoading(true);
    try {
      await api.confirmRentalPickup(id);
      await fetchTransaction();
      haptics.success();
      showToast('Pickup confirmed!', 'success');
    } catch (error) {
      showError({ message: error.message || 'Couldn\'t confirm the pickup right now. Please check your connection and try again.' });
    } finally {
      actionInProgress.current = false;
      setActionLoading(false);
    }
  };

  const handleConfirmReturn = async (condition) => {
    if (actionInProgress.current) return;
    actionInProgress.current = true;
    setActionLoading(true);
    try {
      const result = await api.confirmRentalReturn(id, condition);
      if (result.conditionDegraded) {
        haptics.warning();
        showError({ message: 'The return is not complete. Message your neighbor about the item’s condition before confirming.' });
      } else {
        await fetchTransaction();
        haptics.success();
        showToast(result.pendingOwner ? 'Return reported. Waiting for the owner.' : 'Return confirmed!', 'success');
      }
    } catch (error) {
      showError({ message: error.message || 'Couldn\'t confirm the return right now. Please check your connection and try again.' });
    } finally {
      actionInProgress.current = false;
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (actionInProgress.current) return;
    const isCurrent = startNavigationTask();
    actionInProgress.current = true;
    setActionLoading(true);
    try {
      await api.cancelRental(id);
      showToast(cancelAsRequest ? 'Request cancelled.' : 'Borrow cancelled.', 'success');
      if (isCurrent()) {
        if (needsPickupReview) viewQueue();
        else navigation.goBack();
      }
    } catch (error) {
      showError({ message: error.message || 'Couldn\'t cancel right now. Please check your connection and try again.' });
    } finally {
      actionInProgress.current = false;
      setActionLoading(false);
    }
  };

  const handleGiveMoreTime = async () => {
    if (actionInProgress.current) return;
    const isCurrent = startNavigationTask();
    actionInProgress.current = true;
    setActionLoading(true);
    try {
      await api.extendPickup(id, transaction.pickupReview.dueAt);
      if (!isCurrent()) return;
      await fetchTransaction();
      showToast('Pickup held for another 24 hours.', 'success');
    } catch (error) {
      if (isCurrent()) {
        await fetchTransaction();
        showError({ message: error.message || 'Couldn’t give more time. Please try again.' });
      }
    } finally {
      actionInProgress.current = false;
      if (isCurrent()) setActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.spinner} />
      </View>
    );
  }

  if (!transaction) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Exchange unavailable</Text>
        <Text style={styles.errorSubtext}>{fetchError || 'This exchange may have been removed or is no longer accessible.'}</Text>
        {!unavailable && <HapticPressable accessibilityRole="button" style={styles.errorButton} onPress={fetchTransaction}>
          <Text maxFontSizeMultiplier={1.4} style={styles.errorButtonText}>Try again</Text>
        </HapticPressable>}
        <HapticPressable
          style={styles.errorButton}
          onPress={() => navigation.goBack()}
        >
          <Text maxFontSizeMultiplier={1.4} style={styles.errorButtonText}>Go Back</Text>
        </HapticPressable>
      </View>
    );
  }

  const otherPerson = transaction.isBorrower ? transaction.lender : transaction.borrower;
  const roleLabel = isSaleListing(transaction) ? (transaction.isBorrower ? 'Seller' : 'Buyer') : isGiveaway
    ? (transaction.isBorrower ? 'Giver' : 'Recipient')
    : (transaction.isBorrower ? 'Owner' : 'Borrower');

  const messageNeighbor = async () => {
                const isCurrent = startNavigationTask();
                const params = { recipientId: otherPerson.id, recipient: otherPerson, listingId: transaction.listing.id,
                  listing: transaction.listing, threadContext: { id: transaction.listing.id, title: transaction.listing.title, type: 'listing' } };
                try {
                  const conversations = await api.getConversations();
                  if (!isCurrent()) return;
                  const existing = conversations.find(chat => chat.otherUser?.id === otherPerson.id);
                  navigation.navigate('Chat', { ...params, conversationId: existing?.id });
                } catch { if (isCurrent()) navigation.navigate('Chat', params); }
  };
  const needsReturn = !isGiveaway && ((transaction.isBorrower && transaction.status === 'picked_up')
    || (transaction.isLender && ['picked_up', 'return_pending', 'closed_not_returned', 'account_deleted'].includes(transaction.status))
    || (transaction.isLender && transaction.status === 'returned' && transaction.paymentStatus === 'authorized' && !transaction.hasDispute));
  const needsPickup = (transaction.isBorrower || transaction.isLender) && !transaction.actualPickupAt
    && !transaction.hasDispute && ['approved', 'paid'].includes(transaction.status);
  const needsPickupReview = transaction.isLender && needsPickup && transaction.pickupReview?.needed;
  const canContact = !transaction.contactUnavailable && !!otherPerson?.id;
  const arrangePickup = needsPickup && !needsPickupReview && canContact;
  const neighborName = otherPerson?.firstName || 'your neighbor';
  const nextStep = arrangePickup ? {
    title: `Arrange pickup with ${neighborName}`,
    detail: 'Agree on a time and place in chat. Confirm pickup after the handoff.',
  } : borrowGuidance({ ...transaction, isGiveaway });
  const primaryIsMessage = arrangePickup || (!needsPickup && !needsReturn && !(transaction.isLender && transaction.status === 'pending'));
  const finished = ['completed', 'cancelled', 'declined'].includes(transaction.status)
    || (transaction.status === 'returned' && transaction.paymentStatus !== 'authorized')
    || (isGiveaway && transaction.status === 'picked_up');
  const endorsementSubmitted = transaction.endorsement?.submitted || endorsementSavedFor === transaction.id;
  const showEndorsement = finished && (transaction.endorsement?.canRate || endorsementSubmitted);
  const allDone = finished && endorsementSubmitted && !transaction.hasDispute;
  const pendingRequest = transaction.isBorrower && transaction.status === 'pending'
    && canContact && !transaction.hasDispute;
  const activeReturn = !isGiveaway && !transaction.hasDispute && ['picked_up', 'return_pending'].includes(transaction.status);
  const onLoan = activeReturn && transaction.status === 'picked_up';
  const detailRows = exchangeDetailRows(transaction);
  if (onLoan && !transaction.actualPickupAt && transaction.startDate) {
    detailRows.push(['Scheduled pickup', formatCalendarDate(transaction.startDate, { month: 'short', day: 'numeric', year: 'numeric' })]);
  }
  const hasDetails = detailRows.length > 0 || transaction.borrowerMessage || transaction.lenderResponse || transaction.conditionNotes;
  const canCancel = !transaction.actualPickupAt && (
    (transaction.isBorrower && transaction.status === 'pending')
    || ((transaction.isBorrower || transaction.isLender) && ['approved', 'paid'].includes(transaction.status))
  );
  const cancelAsRequest = isGiveaway || transaction.status === 'pending';
  const cancelLabel = needsPickupReview ? 'Cancel pickup' : cancelAsRequest ? 'Cancel request' : 'Cancel borrow';
  const viewQueue = () => {
    const params = { listingId: transaction.listing.id };
    // Return to the queue we came from; old notification links can start here.
    if (navigation.getState().routes.some(route => route.name === 'RequestQueue')) {
      navigation.navigate('RequestQueue', params);
    } else {
      navigation.replace('RequestQueue', params);
    }
  };
  const openPickupSheet = () => setPickupSheetVisible(true);
  const confirmSameCondition = () => handleConfirmReturn(transaction.conditionAtPickup || transaction.listing.condition || 'good');
  const primaryAction = ((transaction.status === 'account_deleted' || !canContact) && !needsPickup && !needsReturn)
    ? { label: 'Contact support', testID: 'Transaction.button.support', onPress: async () => {
      try { await Linking.openURL(`mailto:chris@borrowhood.co?subject=${encodeURIComponent(`Help with exchange ${id}`)}`); }
      catch { showError({ message: 'Email chris@borrowhood.co for help with this exchange.' }); }
    } }
    : transaction.isLender && transaction.status === 'pending'
    ? { label: 'View queue', testID: 'Transaction.button.queue', onPress: viewQueue }
    : arrangePickup ? { label: `Message ${neighborName}`, accessibilityLabel: `Message ${neighborName} privately`, testID: 'Transaction.button.message', onPress: messageNeighbor }
    : needsPickup ? { label: 'Confirm pickup', testID: 'Transaction.button.confirmPickup', onPress: openPickupSheet }
    : needsReturn ? { label: transaction.isBorrower ? 'I returned it' : 'Confirm return', testID: 'Transaction.button.confirmReturn', onPress: transaction.isBorrower ? confirmSameCondition : () => setReturnCheck({ id, status: transaction.status }) }
    : !finished ? { label: `Message ${otherPerson.firstName} privately`, testID: 'Transaction.button.message', onPress: messageNeighbor }
    : null;
  const primaryButton = primaryAction && <ActionButton testID={primaryAction.testID} label={primaryAction.label}
    accessibilityLabel={primaryAction.accessibilityLabel} variant="primary"
    icon={onLoan ? undefined : primaryIsMessage ? 'chatbubble-outline' : needsPickup || needsReturn ? 'checkmark-circle-outline' : 'people-outline'}
    loading={actionLoading && !arrangePickup} disabled={actionLoading || (!!fetchError && !arrangePickup && (needsPickup || needsReturn))}
    onPress={primaryAction.onPress} />;
  const returnDue = formatCalendarDate(transaction.endDate, { weekday: 'short', month: 'short', day: 'numeric' });
  const showMessageRow = canContact && !primaryIsMessage && !finished && !needsPickupReview;
  const canReportDamage = !!transaction.actualPickupAt && !isGiveaway && ['picked_up','return_pending','returned','completed','closed_not_returned','account_deleted'].includes(transaction.status);
  const needsReply = needsReturnResponse(transaction);
  const hasReport = !!transaction.returnReport || transaction.status === 'closed_not_returned';
  const showReturnOptions = !hasReport && activeReturn && transaction.isLender && !!transaction.actualPickupAt;
  const viewReturn = () => navigation.navigate('ReturnHelp', { transaction });
  const viewDamage = () => navigation.navigate('ExchangeIssue', { transactionId: id, reason: 'damage' });
  const openIssue = () => navigation.navigate('ExchangeIssue', { transactionId: id });
  const damageLabel = transaction.damageSubmitted ? 'View damage report' : 'Report damage';
  const issueLabel = transaction.damageSubmitted || finished ? damageLabel : 'Report an issue';
  const openMissing = () => {
    if (hasReport) return viewReturn();
    if (!returnHelpGuidance(transaction)?.canReport) return navigation.navigate('ReturnHelp', { transaction, missing: true });
    navigation.navigate('ExchangeIssue', { transactionId: id, reason: 'non_return' });
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, (pendingRequest || onLoan) && styles.paper]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={100}
    >
      <ScrollView ref={scrollRef} contentContainerStyle={styles.pageContent} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => {
          if (revealDetails.current) {
            revealDetails.current = false;
            scrollRef.current?.scrollTo({ y: detailsY.current, animated: !reduceMotion });
          }
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.spinner} colors={[COLORS.spinner]} />
        }
      >
        {pendingRequest ? <PendingRequestCard
          transaction={transaction} guidance={nextStep} onMessage={messageNeighbor} onCancel={canCancel ? () => setCancelSheetVisible(true) : undefined}
          onViewProfile={() => navigation.navigate('UserProfile', { id: otherPerson.id })}
          onViewItem={() => navigation.navigate('ListingDetail', { id: transaction.listing.id })}
          busy={actionLoading} error={fetchError} onRetry={fetchTransaction} /> : <>
        {onLoan ? <View style={styles.loanSummary}>
          {!!transaction.listing.photos?.[0] && <ShimmerImage source={{ uri: transaction.listing.photos[0] }}
            category={transaction.listing.category} title={transaction.listing.title} style={styles.loanPhoto} />}
          <Text accessibilityRole="header" style={styles.loanTitle}>{transaction.listing.title}</Text>
          {canContact && <HapticPressable style={styles.loanNeighbor} accessibilityLabel={`View ${neighborName}'s profile`}
            onPress={() => navigation.navigate('UserProfile', { id: otherPerson.id })}>
            <Text style={[styles.detailText, { flexShrink: 1 }]}>{transaction.isBorrower ? 'Borrowed from' : 'Lent to'} {neighborName} {otherPerson.lastName}</Text>
            <Ionicons name="chevron-forward" color={COLORS.textSecondary} size={16} />
          </HapticPressable>}
        </View> : <LayeredCard radius={RADIUS.xl} accent>
          <View style={styles.detailCard}>
            <HapticPressable scaleDown={transaction.listing.photos?.[0] ? 0.97 : 1}  accessibilityRole="button" accessibilityLabel={`View ${transaction.listing.title}`}
              style={styles.itemSummary} onPress={() => navigation.navigate('ListingDetail', { id: transaction.listing.id })}>
              <ShimmerImage source={transaction.listing.photos?.[0] ? { uri: transaction.listing.photos[0] } : null}
                category={transaction.listing.category} title={transaction.listing.title} style={styles.itemPhoto} />
              <View style={{ flex: 1 }}>
                <Text maxFontSizeMultiplier={1.4} style={styles.smallLabel}>{isSaleListing(transaction) ? 'For sale' : isGiveaway ? 'Giveaway' : transaction.isLender ? 'Lending' : 'Borrowing'}</Text>
                <Text style={styles.itemName}>{transaction.listing.title}</Text>
                <Text style={styles.detailText}>{CONDITION_LABELS[transaction.listing.condition]}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
            </HapticPressable>
            <View style={styles.cardDivider} />
            {!['account_deleted','closed_not_returned'].includes(transaction.status) && <RentalProgress status={transaction.status} isBorrower={transaction.isBorrower} isGiveaway={isGiveaway} isSale={isSaleListing(transaction)} />}
          </View>
        </LayeredCard>}

        {hasReport && <LayeredCard radius={RADIUS.xl} style={styles.nextStepCard}>
          {needsReply && <>
            <Text style={styles.cardEyebrow}>Return report</Text>
            <Text style={styles.heroTitle}>{returnResponseLabel(transaction)}</Text>
            <Text style={styles.heroDescription}>{neighborName} reported that this item hasn’t come back.</Text>
          </>}
          <ActionButton label={needsReply ? 'View report and respond' : 'View return report'}
            variant={needsReply ? 'primary' : 'secondary'} testID="Transaction.button.returnHelp" onPress={viewReturn} />
        </LayeredCard>}

        <LayeredCard radius={RADIUS.xl} style={[allDone ? styles.completedEndorsement : styles.nextStepCard, arrangePickup && styles.pickupPlanning, onLoan && styles.flatSection]}
          accessibilityLiveRegion="polite" testID="Transaction.nextStep">
          {!!fetchError && <View style={{ gap: 8 }}>
            <Text style={styles.detailText}>Could not refresh this exchange.</Text>
            <ActionButton label="Try again" onPress={fetchTransaction} />
          </View>}
          {!allDone && !arrangePickup && !activeReturn && <Text maxFontSizeMultiplier={1.4} style={styles.cardEyebrow}>What happens next</Text>}
          {showEndorsement ? <>
            {transaction.hasDispute && <>
              <Text style={styles.heroTitle}>{nextStep.title}</Text>
              <Text style={styles.heroDescription}>{nextStep.detail}</Text>
            </>}
            <ExchangeEndorsement key={transaction.id} transaction={transaction} onSaved={async () => {
              setEndorsementSavedFor(transaction.id);
              await fetchTransaction();
            }} embedded />
          </> : <>
          <View style={styles.guidanceCopy}>
            <View style={styles.guidanceTitle}>
              {onLoan && <Ionicons name="calendar-outline" size={22} color={COLORS.primary} />}
              <Text style={styles.heroTitle}>{nextStep.title}</Text>
            </View>
            <Text style={styles.heroDescription}>{nextStep.detail}</Text>
          </View>
          {transaction.isLender && transaction.status === 'pending' && canContact && <HapticPressable accessibilityRole="button"
            accessibilityLabel={`View ${otherPerson.firstName}'s profile`} style={styles.outlinedAction}
            onPress={() => navigation.navigate('UserProfile', { id: otherPerson.id })}>
            <Text style={styles.neighborMessageTitle}>View {otherPerson.firstName}'s profile</Text>
          </HapticPressable>}
          {!onLoan && primaryButton}
          {arrangePickup && <ActionButton label="Confirm pickup" testID="Transaction.button.confirmPickup" variant="secondary"
            icon="checkmark-circle-outline" loading={actionLoading} disabled={!!fetchError} onPress={openPickupSheet} />}
          {needsPickupReview && <ActionButton label="Give more time" testID="Transaction.button.giveMoreTime"
            disabled={actionLoading || !!fetchError} style={styles.outlinedAction} onPress={() => setMoreTimeSheetVisible(true)} />}
          {canCancel && <HapticPressable accessibilityRole="button" accessibilityLabel={cancelLabel} testID="Transaction.button.cancel"
            style={[styles.outlinedAction, arrangePickup ? styles.pickupCancel : styles.cancelAction]} disabled={actionLoading} onPress={() => setCancelSheetVisible(true)}>
            <Text maxFontSizeMultiplier={1.4} style={[styles.cancelActionText, arrangePickup && styles.pickupCancelText]}>{cancelLabel}</Text>
          </HapticPressable>}
          {needsPickupReview && canContact && <ActionButton label={`Message ${otherPerson.firstName}`} accessibilityLabel={`Message ${otherPerson.firstName} privately`}
            disabled={actionLoading} style={styles.outlinedAction} onPress={messageNeighbor} />}
          </>}
          {canReportDamage && !onLoan && <ActionButton label={issueLabel} variant="secondary" icon="flag-outline"
            testID="Transaction.button.reportReturnIssue" disabled={actionLoading || !!fetchError}
            onPress={finished || transaction.damageSubmitted ? viewDamage : openIssue} />}
        </LayeredCard>

        {!showEndorsement && (showMessageRow || showReturnOptions || onLoan) && <LayeredCard radius={RADIUS.xl} style={[styles.groupedActions, onLoan && styles.flatSection]}>
          {showMessageRow && <ActionRow label={`Message ${otherPerson.firstName}`} icon="chatbubble-outline"
            accessibilityLabel={`Message ${otherPerson.firstName} privately`} onPress={messageNeighbor} isLast={!showReturnOptions && !onLoan} />}
          {onLoan && <ActionRow label="View listing" icon="image" onPress={() => navigation.navigate('ListingDetail', { id: transaction.listing.id })}
            isLast={!canReportDamage && !showReturnOptions} />}
          {onLoan && canReportDamage && <ActionRow label={issueLabel} icon="flag-outline" disabled={actionLoading || !!fetchError}
            testID="Transaction.button.reportReturnIssue" onPress={transaction.damageSubmitted ? viewDamage : openIssue} isLast={!showReturnOptions} />}
          {showReturnOptions && <ActionRow label="Return options" icon="return-down-back-outline"
            testID="Transaction.button.returnHelp" onPress={viewReturn} isLast />}
        </LayeredCard>}

        {!isGiveaway && !onLoan && <LayeredCard radius={RADIUS.xl}><View style={styles.detailCard}>
          <View style={styles.borrowDates}>
            <View style={styles.borrowDate}>
              <Text maxFontSizeMultiplier={1.4} style={styles.smallLabel}>Pickup</Text>
              <Text style={styles.borrowDateValue}>{formatCalendarDate(transaction.startDate, { weekday: 'short', month: 'short', day: 'numeric' })}</Text>
              <Text style={styles.detailText}>{parseCalendarDate(transaction.startDate)?.getFullYear()}</Text>
            </View>
            <Ionicons name="arrow-forward" size={22} color={COLORS.primary} />
            <View style={styles.borrowDate}>
              <Text maxFontSizeMultiplier={1.4} style={styles.smallLabel}>Return by</Text>
              <Text style={styles.borrowDateValue}>{returnDue}</Text>
              <Text style={styles.detailText}>{parseCalendarDate(transaction.endDate)?.getFullYear()}</Text>
            </View>
          </View>
        </View></LayeredCard>}

        {canContact && !onLoan && <LayeredCard radius={RADIUS.xl}>
          <View style={styles.detailCard}>
            <HapticPressable pressedBackgroundColor={COLORS.cardHover}  accessibilityRole="button" style={styles.neighborRow}
              accessibilityLabel={`View ${otherPerson.firstName}'s profile`}
              onPress={() => navigation.navigate('UserProfile', { id: otherPerson.id })}>
              <NeighborAvatar name={[otherPerson.firstName, otherPerson.lastName].filter(Boolean).join(' ')}
                userId={otherPerson.id} uri={otherPerson.profilePhotoUrl} size={48} style={styles.neighborAvatar} />
              <View style={{ flex: 1 }}>
                <Text style={styles.detailText}>{roleLabel}</Text>
                <Text style={styles.neighborName}>{otherPerson.firstName} {otherPerson.lastName}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
            </HapticPressable>
            {finished && <HapticPressable accessibilityRole="button" accessibilityLabel={`Message ${otherPerson.firstName} privately`}
              testID="Transaction.button.message" style={[styles.outlinedAction, styles.completedMessage]} onPress={messageNeighbor}>
              <Ionicons name="chatbubble-outline" size={20} color={COLORS.primary} />
              <Text style={styles.neighborMessageTitle}>Message {otherPerson.firstName}</Text>
            </HapticPressable>}
          </View>
        </LayeredCard>}

        {!!hasDetails && <View style={[styles.detailsSection, onLoan && styles.loanDetails]} onLayout={event => { detailsY.current = event.nativeEvent.layout.y; }}>
          <HapticPressable haptic="selection" pressedBackgroundColor={COLORS.cardHover} accessibilityRole="button" accessibilityLabel="Exchange details"
            accessibilityState={{ expanded: detailsExpanded }} style={styles.detailsToggle}
            onPress={() => {
              revealDetails.current = !detailsExpanded;
              setDetailsExpanded(value => !value);
            }}>
            <Text style={styles.neighborMessageTitle}>Exchange details</Text>
            <Ionicons name={detailsExpanded ? 'chevron-up' : 'chevron-down'} size={20} color={COLORS.primary} />
          </HapticPressable>
          {detailsExpanded && <View style={styles.detailsBody} testID="Transaction.detailsBody">
            {detailRows.map(([label, value]) => <View key={label} style={styles.factRow}>
              <Text maxFontSizeMultiplier={1.4} style={styles.factLabel}>{label}</Text>
              <Text style={styles.factValue}>{value}</Text>
            </View>)}
            {(transaction.borrowerMessage || transaction.lenderResponse) && <View style={styles.notesSection}>
              <Text maxFontSizeMultiplier={1.4} style={styles.smallLabel}>Request notes</Text>
              {!!transaction.borrowerMessage && <View style={styles.noteQuote}>
                <Text maxFontSizeMultiplier={1.4} style={styles.smallLabel}>{transaction.isBorrower ? 'You wrote' : `${neighborName} wrote`}</Text>
                <Text style={styles.noteText}>{transaction.borrowerMessage}</Text>
              </View>}
              {!!transaction.lenderResponse && <View style={styles.noteQuote}>
                <Text maxFontSizeMultiplier={1.4} style={styles.smallLabel}>{transaction.isLender ? 'You replied' : `${neighborName} replied`}</Text>
                <Text style={styles.noteText}>{transaction.lenderResponse}</Text>
              </View>}
            </View>}
            {!!transaction.conditionNotes && <View style={styles.notesSection}>
              <Text maxFontSizeMultiplier={1.4} style={styles.smallLabel}>Condition notes</Text>
              <Text style={styles.noteText}>{transaction.conditionNotes}</Text>
            </View>}
          </View>}
        </View>}
        {onLoan && <View style={styles.returnAction}>
          <Text style={styles.returnHint}>{transaction.isBorrower ? 'Confirm only after you’ve handed it back.' : 'Confirm once it’s back in the same condition.'}</Text>
          {primaryButton}
        </View>}
        </>}
      </ScrollView>

      <ActionSheet
        isVisible={!!returnCheck && returnCheck.id === id && needsReturn && transaction.isLender && !fetchError}
        onClose={() => setReturnCheck(null)}
        variant="confirmation"
        icon={<ListingTypeIcon listing={transaction} size={28} />}
        title="Is the item back?"
        message={`Check “${transaction.listing.title}” for damage and missing parts before confirming.`}
        actions={[
          { label: 'Yes, back in the same condition', testID: 'Transaction.confirmSameCondition', onPress: confirmSameCondition, primary: true },
          ...(canReportDamage ? [{ label: damageLabel, testID: 'Transaction.checkDamage', onPress: viewDamage }] : []),
          { label: 'I don’t have it yet', testID: 'Transaction.checkMissing', onPress: openMissing },
        ]}
      />

      <ActionSheet
        isVisible={pickupSheetVisible}
        onClose={() => setPickupSheetVisible(false)}
        variant="confirmation"
        icon={<ListingTypeIcon listing={transaction} size={28} />}
        title="Has the item been picked up?"
        message={transaction.isBorrower ? 'Confirm only after you have received the item.' : `Confirm only after you have handed the item to ${neighborName}.`}
        actions={[{ label: 'Confirm pickup', testID: 'Transaction.confirmPickup', onPress: handleConfirmPickup, primary: true }]}
      />

      <ActionSheet
        isVisible={moreTimeSheetVisible}
        onClose={() => setMoreTimeSheetVisible(false)}
        variant="confirmation"
        icon={<Ionicons name="time-outline" size={22} color={COLORS.primary} />}
        title="Give more time?"
        message={`Keep the item reserved. We’ll check again in 24 hours.${isGiveaway ? '' : ' The return date stays the same.'}`}
        actions={[{ label: 'Give 24 hours', testID: 'Transaction.confirmMoreTime', onPress: handleGiveMoreTime, primary: true }]}
      />

      <ActionSheet
        isVisible={cancelSheetVisible}
        onClose={() => setCancelSheetVisible(false)}
        title={needsPickupReview ? 'Cancel this pickup?' : cancelAsRequest ? 'Cancel this request?' : 'Cancel this borrow?'}
        message={needsPickupReview ? 'Confirm you still have the item. We’ll let your neighbor know and take you to the waiting requests.'
          : transaction.status === 'pending' ? 'This will withdraw your request and let your neighbor know.' : 'Plans changed? This will cancel the pickup and let your neighbor know.'}
        actions={[
          {
            label: cancelLabel,
            testID: 'Transaction.confirmCancel',
            onPress: handleCancel,
            destructive: true,
          },
        ]}
        cancelLabel={needsPickupReview ? 'Keep pickup' : cancelAsRequest ? 'Keep request' : 'Keep borrow'}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  decisionRow: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  outlinedAction: { minHeight: 50, paddingVertical: 14, paddingHorizontal: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface },
  cancelAction: { borderColor: COLORS.danger, backgroundColor: COLORS.danger },
  cancelActionText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.surface },
  pickupCancel: { backgroundColor: 'transparent', borderWidth: 0 },
  pickupCancelText: { color: COLORS.textSecondary },
  nextStepCard: { backgroundColor: COLORS.requestSurface, borderRadius: 24, padding: 20, gap: 14 },
  pickupPlanning: { backgroundColor: COLORS.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.separator, shadowOpacity: 0, elevation: 0 },
  completedEndorsement: { paddingHorizontal: 8, gap: SPACING.sm, backgroundColor: 'transparent', borderWidth: 0, shadowOpacity: 0, elevation: 0 },
  paper: { backgroundColor: COLORS.surface },
  loanSummary: { gap: SPACING.xs, paddingBottom: SPACING.xs, borderBottomColor: COLORS.border, borderBottomWidth: StyleSheet.hairlineWidth },
  loanNeighbor: { minHeight: 44, flexDirection: 'row', gap: SPACING.sm, alignItems: 'center' },
  loanDetails: { borderRadius: 0, borderWidth: 0, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, marginTop: -SPACING.lg },
  returnAction: { marginTop: 'auto', gap: SPACING.sm },
  returnHint: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, textAlign: 'center' },
  loanTitle: { ...TYPOGRAPHY.h1, color: COLORS.text },
  loanPhoto: { width: '100%', aspectRatio: 2, maxHeight: 260, borderRadius: RADIUS.md, marginBottom: SPACING.md },
  flatSection: { padding: 0, backgroundColor: COLORS.surface, borderRadius: 0, borderWidth: 0, shadowOpacity: 0, elevation: 0 },
  guidanceTitle: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  guidanceCopy: { gap: SPACING.sm },
  groupedActions: { overflow: 'hidden' },
  detailsSection: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, overflow: 'hidden' },
  detailsToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, padding: 16, gap: 12 },
  detailsBody: { padding: SPACING.lg, paddingTop: SPACING.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.separator, gap: SPACING.md },
  factRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: SPACING.md },
  factLabel: { ...TYPOGRAPHY.buttonCaption, color: COLORS.textSecondary, flex: 1 },
  factValue: { ...TYPOGRAPHY.footnote, color: COLORS.text, textAlign: 'right', flex: 1.5 },
  notesSection: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.separator, paddingTop: SPACING.md, gap: SPACING.sm },
  completedMessage: { marginTop: SPACING.lg, flexDirection: 'row', gap: SPACING.sm },
  pageContent: { flexGrow: 1, padding: 20, paddingBottom: 28, gap: 20, maxWidth: 720, width: '100%', alignSelf: 'center' },
  statusHero: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.primaryMuted, borderRadius: 24, padding: 20 },
  heroIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { ...TYPOGRAPHY.h2, flexShrink: 1, lineHeight: 28, color: COLORS.primary },
  heroDescription: { ...TYPOGRAPHY.bodySmall, lineHeight: 21, color: COLORS.textSecondary },
  detailCard: { backgroundColor: COLORS.surface, borderRadius: 24, padding: 18 },
  itemSummary: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  itemPhoto: { width: 74, height: 82, borderRadius: 17, backgroundColor: COLORS.primaryMuted },
  itemName: { color: COLORS.text, ...TYPOGRAPHY.title2, lineHeight: 27, marginVertical: 4 },
  smallLabel: { color: COLORS.textSecondary, ...TYPOGRAPHY.label, lineHeight: 17 },
  detailText: { color: COLORS.textSecondary, ...TYPOGRAPHY.footnote, lineHeight: 20 },
  cardDivider: { height: 1, backgroundColor: COLORS.border, marginVertical: 18 },
  borrowDates: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  borrowDate: { flex: 1 },
  borrowDateValue: { color: COLORS.text, ...TYPOGRAPHY.headline, lineHeight: 23, marginTop: 6 },
  durationNote: { color: COLORS.primary, ...TYPOGRAPHY.caption1, textAlign: 'center', marginTop: 12 },
  cardEyebrow: { ...TYPOGRAPHY.footnote, color: COLORS.primary },
  neighborRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  neighborAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.primaryMuted },
  neighborName: { color: COLORS.text, ...TYPOGRAPHY.headline, lineHeight: 23 },
  neighborMessage: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 17, backgroundColor: COLORS.primaryMuted, padding: 14, marginTop: 18 },
  neighborMessageTitle: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, flexShrink: 1 },
  neighborMessageHint: { ...TYPOGRAPHY.caption1, lineHeight: 17, color: COLORS.textSecondary, marginTop: 3 },
  noteQuote: { borderLeftWidth: 3, borderLeftColor: COLORS.primaryMuted, paddingLeft: 12, marginBottom: 12 },
  noteText: { ...TYPOGRAPHY.subheadline, lineHeight: 22, color: COLORS.text, marginTop: 6 },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  overdueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.tints.warning15,
    padding: SPACING.lg,
    marginTop: SPACING.md,
  },
  returnedBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: COLORS.tints.secondary15,
    padding: SPACING.lg,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    borderRadius: RADIUS.md,
  },
  returnedBannerText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.text,
    flex: 1,
    lineHeight: 20,
  },
  overdueText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.warning,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'stretch',
    padding: SPACING.xl,
    gap: SPACING.sm,
    backgroundColor: COLORS.background,
  },
  errorTitle: {
    ...TYPOGRAPHY.title3,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  errorSubtext: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'left',
    marginBottom: SPACING.xl,
  },
  errorButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
  },
  errorButtonText: {
    ...TYPOGRAPHY.button,
    color: COLORS.white,
  },
  listingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    gap: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderBrown,
  },
  listingImage: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.gray[200],
  },
  listingInfo: {
    flex: 1,
  },
  listingTitle: {
    ...TYPOGRAPHY.button,
    color: COLORS.text,
  },
  listingCondition: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusCard: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    marginTop: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderBrown,
  },
  statusBadge: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.xl,
  },
  statusText: {
    ...TYPOGRAPHY.bodySmall,
  },
  personCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    marginTop: SPACING.md,
    gap: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderBrown,
  },
  personAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.gray[200],
  },
  personInfo: {
    flex: 1,
  },
  personRole: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
  },
  personName: {
    ...TYPOGRAPHY.button,
    color: COLORS.text,
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.tints.primary10,
    padding: SPACING.md,
    marginTop: SPACING.sm,
    borderRadius: RADIUS.md,
  },
  messageButtonText: {
    ...TYPOGRAPHY.label,
    color: COLORS.primary,
    flex: 1,
  },
  section: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    marginTop: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderBrown,
  },
  sectionTitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.text,
    marginBottom: SPACING.md,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  dateItem: {
    alignItems: 'center',
  },
  dateLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },
  dateValue: {
    ...TYPOGRAPHY.button,
    color: COLORS.text,
    marginTop: SPACING.xs,
  },
  daysText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.md,
  },
  priceBreakdown: {
    gap: SPACING.sm,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  priceLabel: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_500Medium',
    fontWeight: '500',
  },
  priceValue: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.text,
  },
  totalRow: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.separator,
  },
  totalLabel: {
    ...TYPOGRAPHY.button,
    color: COLORS.text,
  },
  totalValue: {
    ...TYPOGRAPHY.button,
    color: COLORS.text,
  },
  messageText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  footer: {
    flexDirection: 'row',
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.separator,
    gap: SPACING.md,
  },
  declineButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.gray[700],
    alignItems: 'center',
  },
  declineButtonText: {
    ...TYPOGRAPHY.button,
    color: COLORS.text,
  },
  approveButton: {
    alignSelf: 'stretch',
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  approveButtonText: {
    ...TYPOGRAPHY.button,
    color: COLORS.white,
  },
  reportIssueButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.tints.danger40,
    backgroundColor: COLORS.tints.danger10,
  },
  reportIssueText: {
    ...TYPOGRAPHY.button,
    color: COLORS.danger,
  },
  disputeWindowText: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  disputeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.tints.danger15,
    padding: SPACING.lg,
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    borderRadius: RADIUS.md,
  },
  disputeBannerContent: {
    flex: 1,
  },
  disputeBannerTitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.danger,
  },
  disputeBannerSubtitle: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.danger,
    opacity: 0.8,
    marginTop: 2,
  },
  imagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.primaryMuted,
  },
});
