import { View, Text, StyleSheet } from 'react-native';
import ActionButton from './ActionButton';
import ActionRow from './ActionRow';
import HapticPressable from './HapticPressable';
import NeighborAvatar from './NeighborAvatar';
import ShimmerImage from './ShimmerImage';
import { Ionicons } from './Icon';
import { listingPrice } from './ListingPrice';
import { formatCalendarDate } from '../utils/calendarDate';
import { isTransferListing } from '../utils/directFee';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

const shortDate = value => formatCalendarDate(value, { month: 'short', day: 'numeric' });

export default function PendingRequestCard({ transaction: t, guidance, onMessage, onCancel, onViewItem, onViewProfile, busy, error, onRetry }) {
  const hasOtherRequests = t.queue?.hasOtherRequests ?? (t.queue?.aheadCount > 0);
  const owner = t.lender?.firstName || 'the owner';
  const queueNote = hasOtherRequests && 'Other neighbors have requested this item too.';
  const listing = { ...t.listing, listingType: t.listingType ?? t.listing.listingType,
    directFee: t.directFee ?? t.listing.directFee, pricePerDay: t.dailyRate, isFree: !t.dailyRate };
  const price = listingPrice(listing);
  const offer = [price.amount, price.unit].filter(Boolean).join(' ');
  const dates = !isTransferListing(listing) && [shortDate(t.startDate), shortDate(t.endDate)].filter(Boolean).join(' – ');
  const photo = listing.photos?.[0] || listing.photoUrl;

  return <View style={styles.page}>
    {!!photo && <ShimmerImage source={{ uri: photo }} category={listing.category} title={listing.title} style={styles.photo} />}
    <View style={styles.summary}>
      <Text accessibilityRole="header" style={styles.title}>{listing.title}</Text>
      <Text style={styles.body}>{[dates, offer].filter(Boolean).join(' · ')}</Text>
    </View>

    <View style={styles.status} testID="Transaction.nextStep" accessibilityLiveRegion="polite">
      <HapticPressable style={styles.row} onPress={onViewProfile} accessibilityLabel={`View ${owner}'s profile`}
        accessibilityValue={{ text: [`${guidance.title}. ${guidance.detail}`, queueNote].filter(Boolean).join(' ') }}>
        <NeighborAvatar name={t.lender.firstName} userId={t.lender.id}
          uri={t.lender.profilePhotoUrl} size={46} style={styles.avatar} />
        <View style={styles.copy}>
          <Text style={styles.heading}>{guidance.title}</Text>
          <Text style={styles.secondary}>{guidance.detail}</Text>
          {queueNote && <Text style={styles.secondary}>{queueNote}</Text>}
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
      </HapticPressable>
      {!!error && <>
        <Text style={styles.body}>Couldn’t refresh your request.</Text>
        <ActionButton label="Try again" onPress={onRetry} />
      </>}
    </View>
    {!!t.borrowerMessage && <View style={styles.note}>
      <Text style={styles.heading}>Your note</Text>
      <Text style={styles.body}>{t.borrowerMessage}</Text>
    </View>}
    <ActionRow label="View listing" icon="image" isLast onPress={onViewItem} style={styles.listingLink} />
    <View style={styles.actions}>
      {onMessage && <ActionButton label={`Message ${owner}`} accessibilityLabel={`Message ${owner} privately`}
        testID="Transaction.button.message" variant="primary" onPress={onMessage} disabled={busy} />}
      {onCancel && <HapticPressable accessibilityLabel="Cancel request" testID="Transaction.button.cancel"
        style={styles.cancel} disabled={busy} onPress={onCancel}>
        <Text style={styles.cancelLabel}>Cancel request</Text>
      </HapticPressable>}
    </View>
  </View>;
}

const divider = { borderBottomColor: COLORS.border, borderBottomWidth: StyleSheet.hairlineWidth };
const styles = StyleSheet.create({
  page: { flexGrow: 1 },
  photo: { width: '100%', aspectRatio: 2, maxHeight: 260, borderRadius: RADIUS.md, marginBottom: SPACING.lg },
  summary: { ...divider, gap: SPACING.xs, paddingBottom: SPACING.lg },
  title: { ...TYPOGRAPHY.h1, color: COLORS.text },
  body: { ...TYPOGRAPHY.body, color: COLORS.text },
  heading: { ...TYPOGRAPHY.headline, color: COLORS.text },
  secondary: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary },
  status: { ...divider, gap: SPACING.md, paddingVertical: SPACING.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  copy: { flex: 1, gap: SPACING.xs },
  note: { ...divider, gap: SPACING.sm, paddingVertical: SPACING.lg },
  listingLink: { ...divider, paddingHorizontal: 0 },
  actions: { marginTop: 'auto', paddingTop: SPACING.xl, gap: SPACING.sm },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  cancelLabel: { ...TYPOGRAPHY.buttonSmall, color: COLORS.danger },
});
