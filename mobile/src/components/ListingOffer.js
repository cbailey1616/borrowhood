import { View, Text, StyleSheet } from 'react-native';
import ListingPrice, { listingPrice } from './ListingPrice';
import ListingTypeIcon from './ListingTypeIcon';
import { Ionicons } from './Icon';
import { isSaleListing } from '../utils/directFee';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

// Cards use short units visually. Keep the full meaning for screen readers.
const shortUnits = { 'per day': '/ day', 'per hour': '/ hour', 'flat fee': 'flat' };

export function ListingOfferLine({ listing, compact = false }) {
  const { amount, unit, paid } = listingPrice(listing);
  if (!paid) {
    const free = amount === 'Free';
    const label = free ? `Free ${unit}` : amount;
    return <View accessible accessibilityLabel={label} style={styles.line}>
      {free && <Ionicons name={listing?.listingType === 'giveaway' ? 'giveaway-gift' : 'basket'} illustrated size={18} />}
      <Text maxFontSizeMultiplier={1.4} style={styles.lineText}>{label}</Text>
    </View>;
  }

  const price = amount.replace(/\.00$/, '');
  const suffix = shortUnits[unit];
  const spoken = isSaleListing(listing) ? `${amount} ${unit}`
    : unit === 'flat fee' ? `Borrow for a flat fee of ${price}` : `Borrow for ${price} ${unit}`;
  return <Text accessibilityLabel={spoken} maxFontSizeMultiplier={1.4} style={[styles.price, compact && styles.smallPrice]}>
    {price}{!!suffix && <Text style={[styles.unit, compact && styles.smallUnit]}>{` ${suffix}`}</Text>}
  </Text>;
}

// Free listings need one badge. Paid listings also need the amount and unit.
export default function ListingOffer({ listing, alignment = 'start', showPrice = true, plain = false }) {
  const price = listingPrice(listing);
  const free = price.amount === 'Free';
  const label = free ? `Free ${price.unit}` : isSaleListing(listing) ? 'For sale' : 'To borrow';
  return <View style={[styles.offer, alignment === 'end' && styles.end]}>
    <View accessible accessibilityLabel={label} style={plain ? styles.plain : styles.badge}>
      {!plain && <ListingTypeIcon listing={listing} />}
      <Text maxFontSizeMultiplier={1.4} style={styles.label}>{label}</Text>
    </View>
    {showPrice && !free && <ListingPrice listing={listing} compact alignment={alignment} />}
  </View>;
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, maxWidth: '100%' },
  lineText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, flexShrink: 1 },
  price: { ...TYPOGRAPHY.title3, fontSize: TYPOGRAPHY.headline.fontSize, lineHeight: TYPOGRAPHY.headline.lineHeight,
    color: COLORS.primary, fontVariant: ['tabular-nums'], maxWidth: '100%' },
  smallPrice: { fontSize: TYPOGRAPHY.buttonSmall.fontSize, lineHeight: TYPOGRAPHY.buttonSmall.lineHeight },
  unit: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary },
  smallUnit: { ...TYPOGRAPHY.footnote },
  offer: { gap: SPACING.sm, alignItems: 'flex-start' },
  end: { alignItems: 'flex-end' },
  plain: { maxWidth: '100%' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, paddingVertical: SPACING.xs, paddingHorizontal: SPACING.sm, backgroundColor: COLORS.primaryMuted, borderRadius: RADIUS.full, maxWidth: '100%' },
  label: { ...TYPOGRAPHY.label, color: COLORS.primary, flexShrink: 1 },
});
