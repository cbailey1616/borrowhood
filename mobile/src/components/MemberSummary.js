import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import HapticPressable from './HapticPressable';
import { Ionicons } from './Icon';
import NeighborRankBadge from './NeighborRankBadge';
import RankInfoSheet from './RankInfoSheet';
import { memberReputation } from '../utils/reputation';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../utils/config';

function profileFeedback({ ratingCount: count, positivePercent: percent }) {
  if (!count) return null;
  const ratings = `${count} ${count === 1 ? 'rating' : 'ratings'}`;
  return percent != null
    ? `${percent}% positive · ${ratings}` : ratings;
}

export default function MemberSummary({ user, children, centered = false, openRating = false, onRatingClose, profileHeader = false, profileMeta, isOwnProfile = false, showExchangeCount = true, compact = false, badgeSize = 16 }) {
  const [showRanks, setShowRanks] = useState(false);
  const reputation = memberReputation(user);
  const { completedCount, isNew, rank } = reputation;
  const exchangeLabel = Number.isInteger(completedCount) && completedCount >= 0
    ? `${completedCount} completed ${completedCount === 1 ? 'exchange' : 'exchanges'}`
    : 'Exchange count unavailable';
  const ratingLabel = rank ? `Neighbor rating: ${isNew ? rank.label : `${rank.tone}, ${rank.label}`}` : null;

  const feedbackLabel = profileHeader ? profileFeedback(reputation) : null;

  return <View style={[styles.summary, centered && styles.centered]}>
    <View testID="MemberSummary.identity" style={[styles.identityRow, centered && styles.identityCentered, profileHeader && styles.profileIdentity, compact && { gap: 4, flexWrap: 'nowrap' }]}>
      <View style={styles.nameRow}>{children}</View>
      {!profileHeader && <NeighborRankBadge rank={rank} size={badgeSize}
        accessibilityLabel={ratingLabel} onPress={() => setShowRanks(true)} />}
    </View>
    {profileHeader && <>
      {profileMeta}
      <HapticPressable style={styles.exchanges} onPress={() => setShowRanks(true)}
        pressedBackgroundColor={COLORS.cardHover}
        accessibilityLabel={[rank && (isNew ? rank.label : `Neighbor rank: ${rank.label}`), exchangeLabel, feedbackLabel].filter(Boolean).join('. ')}
        accessibilityHint="Shows how neighbor ranks work">
        {rank && <View style={styles.emblem}><Ionicons name={rank.icon} size={32} illustrated color={COLORS.primary} /></View>}
        <View style={styles.exchangeInfo}>
          {rank && <Text style={styles.rankName}>{rank.label}</Text>}
          <Text style={rank ? styles.secondary : styles.exchangeLabel}>{exchangeLabel}</Text>
          {feedbackLabel && <Text style={styles.secondary}>{feedbackLabel}</Text>}
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
      </HapticPressable>
    </>}
    {!profileHeader && showExchangeCount && <Text style={[styles.secondary, centered && styles.textCentered]}>{exchangeLabel}</Text>}
    {(showRanks || openRating) && <RankInfoSheet isVisible onClose={() => { setShowRanks(false); onRatingClose?.(); }} reputation={reputation} isOwnProfile={isOwnProfile} />}
  </View>;
}

const styles = StyleSheet.create({
  summary: { alignItems: 'flex-start', width: '100%', gap: SPACING.xs },
  centered: { alignItems: 'center' },
  identityRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.sm, maxWidth: '100%' },
  identityCentered: { justifyContent: 'center' },
  profileIdentity: { width: '100%', flexWrap: 'nowrap', gap: SPACING.xs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0 },
  exchanges: {
    flexDirection: 'row', alignItems: 'center', width: '100%', minHeight: 52,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.borderLight,
    paddingVertical: SPACING.lg, marginTop: SPACING.lg, gap: SPACING.md,
  },
  emblem: { width: 52, height: 52, borderRadius: RADIUS.full, backgroundColor: COLORS.requestSurface, alignItems: 'center', justifyContent: 'center' },
  exchangeInfo: { flex: 1, gap: 2 },
  rankName: { ...TYPOGRAPHY.headline, color: COLORS.primary },
  exchangeLabel: { ...TYPOGRAPHY.headline, color: COLORS.text },
  secondary: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  textCentered: { textAlign: 'center' },
});
