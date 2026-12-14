import RefreshControl from '../components/HapticRefreshControl';
import { useState, useCallback, useRef } from 'react';
import { View, Text, FlatList, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '../components/Icon';
import { useFocusEffect } from '@react-navigation/native';
import HapticPressable from '../components/HapticPressable';
import ShimmerImage from '../components/ShimmerImage';
import VerifiedBadge from '../components/VerifiedBadge';
import ActionSheet from '../components/ActionSheet';
import api from '../services/api';
import { useError } from '../context/ErrorContext';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import { listingAvailability } from '../utils/listingAvailability';
import { memberReputation } from '../utils/reputation';
import { isTransferListing } from '../utils/directFee';
import { formatCalendarDate } from '../utils/calendarDate';

const date = value => formatCalendarDate(value, { month: 'short', day: 'numeric' });
const requestDates = (item, listing) => isTransferListing(listing) ? ''
  : [date(item.startDate), date(item.endDate)].filter(Boolean).join(' – ');

function reviewSummary(item, listing) {
  const { rank, isNew, completedCount } = memberReputation(item.borrower);
  const identity = [
    item.borrower.isVerified === true && 'Verified identity',
    isNew ? 'New neighbor' : rank && `${rank.tone} rating`,
    Number.isFinite(completedCount) && `${completedCount} completed ${completedCount === 1 ? 'exchange' : 'exchanges'}`,
  ].filter(Boolean).join(' · ');
  const details = [listing.title, requestDates(item, listing)].filter(Boolean).join(' · ');
  return [details, identity, item.message && `\n${item.message}`].filter(Boolean).join('\n');
}

export default function RequestQueueScreen({ route, navigation }) {
  const { listingId } = route.params;
  const [data, setData] = useState(null);
  const [errorListingId, setErrorListingId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(null);
  const [reviewId, setReviewId] = useState(null);
  const [declineId, setDeclineId] = useState(null);
  const action = useRef(null);
  const focusSession = useRef(null);
  const loadVersion = useRef(0);
  const currentListingId = useRef(listingId);
  currentListingId.current = listingId;
  const error = errorListingId === listingId;
  const { showError, showToast } = useError();
  const load = useCallback(async () => {
    const session = focusSession.current;
    if (!session?.active || session.listingId !== listingId || currentListingId.current !== listingId) return;
    const version = ++loadVersion.current;
    const isCurrent = () => session?.active && session === focusSession.current
      && currentListingId.current === listingId && version === loadVersion.current;
    try {
      const result = await api.getRequestQueue(listingId);
      if (isCurrent()) { setData(result); setErrorListingId(null); }
    } catch {
      if (isCurrent()) setErrorListingId(listingId);
    } finally {
      if (isCurrent()) setRefreshing(false);
    }
  }, [listingId]);
  useFocusEffect(useCallback(() => {
    const session = { listingId, active: true };
    focusSession.current = session;
    action.current = null;
    setBusy(null);
    setReviewId(null);
    setDeclineId(null);
    setRefreshing(false);
    load();
    return () => { session.active = false; };
  }, [listingId, load]));

  const decide = async (item, approve) => {
    const session = focusSession.current;
    const isCurrent = () => session?.active && session === focusSession.current
      && session.listingId === listingId && currentListingId.current === listingId;
    if (action.current || !isCurrent() || data?.listing.id !== listingId
      || error || !data.requests.some(request => request.id === item.id)
      || (approve && !(item.canChoose ?? listingAvailability(data.listing).available))) return;
    const decision = { session };
    action.current = decision;
    // A refresh started before this decision must not restore stale requests.
    loadVersion.current += 1;
    setRefreshing(false);
    setBusy(item.id);
    try {
      if (approve) await api.approveRental(item.id);
      else await api.declineRental(item.id);
      if (!isCurrent()) return;
      // A successful decision must not reappear if the following refresh fails.
      setData(current => current?.listing.id === listingId
        ? { ...current, requests: current.requests.filter(request => request.id !== item.id) } : current);
      await load();
      if (!isCurrent()) return;
      showToast(approve ? `Reserved for ${item.borrower.firstName}` : 'Request declined', 'success');
      if (approve) navigation.replace('TransactionDetail', { id: item.id });
    } catch (err) {
      if (!isCurrent()) return;
      showError({ message: err.message || 'Could not update this request. Refresh and try again.' });
      await load();
    } finally {
      if (action.current === decision) {
        action.current = null;
        if (isCurrent()) setBusy(null);
      }
    }
  };

  if (data?.listing.id !== listingId) return <View style={styles.center}>{error
    ? <View style={{ gap: SPACING.md }}><Text style={styles.body}>Couldn’t load requests.</Text><HapticPressable accessibilityRole="button" onPress={load} style={styles.outline}><Text maxFontSizeMultiplier={1.4} style={styles.action}>Try again</Text></HapticPressable></View>
    : <ActivityIndicator color={COLORS.spinner} />}</View>;
  const availability = listingAvailability(data.listing);
  const review = data.requests.find(item => item.id === reviewId);
  const declining = data.requests.find(item => item.id === declineId);
  const neighbor = review?.borrower;
  const name = neighbor?.firstName || 'Neighbor';
  return <View style={styles.screen}>
    <FlatList contentContainerStyle={styles.list}
      data={data.requests} keyExtractor={item => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.spinner} colors={[COLORS.spinner]} />}
      ListHeaderComponent={<View style={{ gap: SPACING.sm, marginBottom: SPACING.lg }}>
        <View style={styles.headingRow}>
          <Text style={styles.title}>{data.listing.title}</Text>
          <Text maxFontSizeMultiplier={1.4} style={styles.count}>{data.requests.length} waiting</Text>
        </View>
        {data.requests.length > 1 && <Text style={styles.body}>Oldest first</Text>}
        {!availability.available && <Text style={styles.body}>{availability.label}. Approve another request when it’s available.</Text>}
        {!!data.activeTransactionId && <HapticPressable accessibilityRole="button" onPress={() => navigation.replace('TransactionDetail', { id: data.activeTransactionId })} style={styles.outline}><Text maxFontSizeMultiplier={1.4} style={styles.action}>View current exchange</Text></HapticPressable>}
        {error && <Text accessibilityRole="alert" style={styles.body}>Couldn’t refresh. Pull down to try again.</Text>}
      </View>}
      ListEmptyComponent={<Text style={styles.body}>No requests waiting.</Text>}
      renderItem={({ item }) => {
        const dates = requestDates(item, data.listing);
        const verified = item.borrower.isVerified === true;
        return <HapticPressable style={styles.row} pressedBackgroundColor={COLORS.cardHover}
          testID={`Queue.review.${item.id}`} accessibilityLabel={`Review ${item.borrower.firstName}'s request`}
          accessibilityValue={{ text: [verified && 'Verified identity', dates, item.message].filter(Boolean).join('. ') }}
          disabled={!!busy} onPress={() => setReviewId(item.id)}>
          <ShimmerImage source={item.borrower.profilePhotoUrl ? { uri: item.borrower.profilePhotoUrl } : null}
            placeholderIcon="person" style={styles.avatar} />
          <View style={styles.summary}>
            <View style={styles.identity}>
              <Text style={styles.name}>{item.borrower.firstName}</Text>
              {verified && <VerifiedBadge size={18} />}
            </View>
            {!!dates && <Text style={styles.body}>{dates}</Text>}
            {!!item.message && <Text style={styles.preview} numberOfLines={2}>{item.message}</Text>}
          </View>
          {busy === item.id ? <ActivityIndicator color={COLORS.spinner} />
            : <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />}
        </HapticPressable>;
      }} />

    <ActionSheet isVisible={!!review} onClose={() => setReviewId(null)} variant="item"
      title={`${name}’s request`} message={review ? reviewSummary(review, data.listing) : ''}
      actions={review ? [
        { label: 'Approve request', accessibilityLabel: `Approve ${name}'s request`, testID: `Queue.approve.${review.id}`,
          icon: <Ionicons name="checkmark-circle-outline" color={COLORS.primary} />,
          disabled: !(review.canChoose ?? availability.available) || !!busy || error, onPress: () => decide(review, true) },
        { label: `Message ${name}`, icon: <Ionicons name="chatbubble-outline" color={COLORS.primary} />,
          onPress: () => navigation.navigate('Chat', { recipientId: neighbor.id, recipient: neighbor,
            listingId, listing: data.listing, threadContext: { id: listingId, type: 'listing', title: data.listing.title } }) },
        { label: `View ${name}'s profile`, icon: <Ionicons name="person-outline" color={COLORS.primary} />,
          accessibilityLabel: `View ${name}'s profile${neighbor.isVerified === true ? ', verified identity' : ''}`,
          onPress: () => navigation.navigate('UserProfile', { id: neighbor.id }) },
        { label: 'Decline request', accessibilityLabel: `Decline ${name}'s request`, testID: `Queue.decline.${review.id}`,
          icon: <Ionicons name="close" color={COLORS.danger} />, destructive: true, disabled: !!busy || error,
          onPress: () => setDeclineId(review.id) },
      ] : []} />
    <ActionSheet isVisible={!!declining} onClose={() => setDeclineId(null)} variant="confirmation"
      title="Decline this request?" message={declining ? `${declining.borrower.firstName}’s request for ${data.listing.title} will be declined.` : ''}
      actions={[{ label: 'Decline request', destructive: true, testID: 'Queue.confirmDecline', disabled: !!busy || error, onPress: () => declining && decide(declining, false) }]} />
  </View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.surface },
  list: { padding: SPACING.lg, paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  body: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  action: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary },
  headingRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  title: { ...TYPOGRAPHY.h2, color: COLORS.text, flexShrink: 1 },
  count: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 64, paddingVertical: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  summary: { flex: 1, minWidth: 0, gap: SPACING.xs },
  identity: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  name: { ...TYPOGRAPHY.headline, color: COLORS.text, flexShrink: 1 },
  preview: { ...TYPOGRAPHY.subheadline, color: COLORS.text },
  outline: { minHeight: 48, borderWidth: 1, borderColor: COLORS.borderGreenStrong, backgroundColor: COLORS.surface, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
});
