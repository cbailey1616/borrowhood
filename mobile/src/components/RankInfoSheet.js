import { useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { Image } from 'expo-image';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTopReservedSpace } from '../context/ReservedRegionsContext';
import PopupLayer from './PopupLayer';
import useSheetDrag from '../hooks/useSheetDrag';
import HapticPressable from './HapticPressable';
import { Ionicons } from './Icon';
import { NEIGHBOR_RANKS } from '../utils/reputation';
import { rankLandscape } from '../assets/rank-landscape';
import { svgDataUri } from '../utils/svgSource';
import useReduceMotion from '../hooks/useReduceMotion';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

const landscape = { uri: svgDataUri(rankLandscape) };
const MAX_WIDTH = 572;

function RatingCard({ reputation, stacked, narrow }) {
  const { rank, completedCount, ratingCount, positivePercent, isNew } = reputation;
  const exchanges = Number.isInteger(completedCount) && completedCount >= 0 ? completedCount : null;
  const stats = [
    { label: 'Exchanges', value: exchanges, description: `${exchanges} completed ${exchanges === 1 ? 'exchange' : 'exchanges'}` },
    { label: 'Positive', value: positivePercent == null ? null : `${positivePercent}%`, description: `${positivePercent}% positive` },
    { label: 'Ratings', value: ratingCount, description: `${ratingCount} ${ratingCount === 1 ? 'rating' : 'ratings'}` },
  ];
  return <View style={styles.card}>
    <View style={[styles.hero, narrow && styles.narrowHero, stacked && styles.stackedHero]}>
      {!stacked && <Image source={landscape} style={[styles.landscape, narrow && styles.smallLandscape]}
        contentFit="contain" transition={0} accessible={false} />}
      <View style={[styles.emblem, narrow && styles.smallEmblem]}>
        <Ionicons name={rank?.icon ?? 'leaf'} size={narrow ? 34 : 44} illustrated color={COLORS.primary} />
      </View>
      <View style={styles.summaryCopy}>
        <Text style={[styles.rank, (narrow || isNew || !rank) && styles.smallRank]}>{rank?.label ?? 'Rank unavailable'}</Text>
        {rank && <Text style={styles.standing} accessibilityLabel={!isNew ? `Rating level: ${rank.tone}` : undefined}>
          {isNew ? 'Getting started' : rank.tone === 'Needs work' ? rank.tone : `${rank.tone} standing`}
        </Text>}
      </View>
    </View>
    <View style={stacked ? styles.stackedStats : styles.stats}>
      {stats.map(({ label, value, description }, i) => (
        <View key={label} accessible accessibilityLabel={value == null ? `${label} unavailable` : description}
          style={stacked ? styles.statRow : [styles.stat, i > 0 && styles.statDivider]}>
          <Text style={styles.value}>{value ?? '—'}</Text>
          <Text style={styles.statLabel}>{label}</Text>
        </View>
      ))}
    </View>
  </View>;
}

function RankGuide({ currentRank, stacked }) {
  return <View style={stacked ? styles.list : styles.trail}>
    {!stacked && <View style={styles.line} />}
    {NEIGHBOR_RANKS.map(rank => {
      const current = rank.label === currentRank?.label;
      return <View key={rank.label} testID={`RankInfo.level.${rank.label}`} accessible
        accessibilityLabel={`${rank.label}, ${rank.tone}${current ? ', Current' : ''}`}
        style={stacked ? styles.levelRow : styles.level}>
        <View style={styles.stop}>
          <View style={[styles.circle, current && styles.selected]}>
            <Ionicons name={rank.icon} size={current ? 29 : 24} illustrated color={COLORS.primary} />
            {current && <View style={styles.check}>
              <Ionicons name="checkmark" size={13} color={COLORS.white} />
            </View>}
          </View>
        </View>
        <Text style={[styles.levelName, current && styles.activeName]}>{rank.label}</Text>
      </View>;
    })}
  </View>;
}

export default function RankInfoSheet({ isVisible, onClose, reputation, isOwnProfile = false }) {
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const reservedBottom = useTopReservedSpace();
  const { height, width, fontScale } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const scroll = useRef(null);
  const drag = useSheetDrag(onClose, reduceMotion, height);
  const available = Math.min(width, MAX_WIDTH) / Math.max(1, fontScale || 1);
  const stacked = available < 310;
  const narrow = available < 390 || !reputation.rank || reputation.isNew;

  return <PopupLayer visible={isVisible} onRequestClose={onClose}>
    <GestureHandlerRootView style={styles.container} onAccessibilityEscape={onClose}>
      <Animated.View pointerEvents="none" style={[styles.shade, drag.dimming]} />
      <Pressable testID="RankInfo.backdrop" style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
      <GestureDetector gesture={drag.pan}>
        <Animated.View testID="RankInfo.sheet" collapsable={false} onLayout={drag.measureSheet}
          entering={reduceMotion ? undefined : SlideInDown.duration(200)}
          accessibilityViewIsModal onAccessibilityEscape={onClose}
          style={[styles.sheet, drag.movement, { maxHeight: height - Math.max(insets.top, reservedBottom) - SPACING.md,
            paddingBottom: Math.max(insets.bottom, SPACING.md) }]}>
          <View onLayout={drag.measureHeader}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <Text style={styles.title} accessibilityRole="header">Neighbor rating</Text>
              <HapticPressable style={styles.close} onPress={onClose} accessibilityLabel="Close rank explanation">
                <Ionicons name="close" size={20} illustrated={false} color={COLORS.textSecondary} />
              </HapticPressable>
            </View>
          </View>
          <GestureDetector gesture={drag.scrollGesture}>
            <Animated.ScrollView ref={scroll} style={styles.scroll} bounces={false} contentContainerStyle={styles.content}
              onScroll={drag.onScroll} scrollEventThrottle={16}
              onContentSizeChange={() => { if (expanded) scroll.current?.scrollToEnd({ animated: !reduceMotion }); }}>
              <RatingCard reputation={reputation} narrow={narrow} stacked={stacked} />
              <Text style={styles.levelsTitle} accessibilityRole="header">{isOwnProfile ? 'Your neighbor journey' : 'Rating levels'}</Text>
              <RankGuide currentRank={reputation.rank} stacked={stacked} />
              <Text style={styles.explanation}>{isOwnProfile
                ? 'Follow through on exchanges and earn positive feedback to build trust with neighbors.'
                : 'Completed exchanges and feedback from neighbors shape this rating.'}</Text>
              <HapticPressable style={styles.disclosure} accessibilityState={{ expanded }}
                accessibilityLabel="How neighbor ratings work" onPress={() => setExpanded(open => !open)}>
                <Text style={styles.disclosureText}>How neighbor ratings work</Text>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.primary} />
              </HapticPressable>
              {expanded && <View style={styles.details}>
                <Text style={styles.detail}>Neighbors get their first rank after a few exchanges. Higher ranks take more ratings and a higher share of positive feedback. Negative ratings can lower a rank.</Text>
                <Text style={styles.detail}>Only thumbs up and thumbs down count toward the positive percentage. Neutral feedback and unrated exchanges are left out.</Text>
              </View>}
            </Animated.ScrollView>
          </GestureDetector>
        </Animated.View>
      </GestureDetector>
    </GestureHandlerRootView>
  </PopupLayer>;
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'flex-end' },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: COLORS.overlay },
  sheet: {
    width: '100%', maxWidth: MAX_WIDTH, flexShrink: 1, alignSelf: 'center', backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xxl, borderTopRightRadius: RADIUS.xxl,
    shadowColor: COLORS.gray[900], shadowOffset: { width: 0, height: -5 }, shadowOpacity: 0.14, shadowRadius: 16, elevation: 12,
  },
  handle: { width: 38, height: 4, marginTop: 10, alignSelf: 'center', borderRadius: RADIUS.full, backgroundColor: COLORS.border },
  header: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingLeft: 20, paddingRight: 13, paddingTop: 6, paddingBottom: 10 },
  title: { ...TYPOGRAPHY.title2, color: COLORS.text, flex: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 20 },
  card: { borderRadius: RADIUS.lg, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.borderLight, backgroundColor: COLORS.whiteOverlay },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 18, paddingRight: 120, paddingVertical: 20, backgroundColor: COLORS.requestSurface },
  narrowHero: { gap: 10, paddingLeft: 12, paddingRight: 84, paddingVertical: 18 },
  stackedHero: { paddingHorizontal: SPACING.lg, flexDirection: 'column', alignItems: 'flex-start' },
  landscape: { position: 'absolute', bottom: 0, right: 0, width: 174, height: 104 },
  smallLandscape: { width: 122, height: 73 },
  emblem: { width: 66, height: 66, borderRadius: RADIUS.full, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.borderGreen },
  smallEmblem: { width: 52, height: 52 },
  summaryCopy: { flexShrink: 1, gap: 2 },
  rank: { ...TYPOGRAPHY.largeTitle, color: COLORS.primaryDark },
  smallRank: { ...TYPOGRAPHY.title2 },
  standing: { ...TYPOGRAPHY.bodySmall, color: COLORS.primary },
  stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: SPACING.lg },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: COLORS.borderLight },
  stackedStats: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, gap: SPACING.sm },
  statRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: SPACING.sm },
  value: { ...TYPOGRAPHY.title2, color: COLORS.text, fontVariant: ['tabular-nums'] },
  statLabel: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  levelsTitle: { ...TYPOGRAPHY.button, color: COLORS.text, marginTop: SPACING.xl, marginBottom: 14 },
  trail: { flexDirection: 'row', marginHorizontal: -6 },
  line: { position: 'absolute', top: 24, left: '10%', right: '10%', height: 2, backgroundColor: COLORS.border },
  level: { flex: 1, alignItems: 'center', gap: 6 },
  list: { gap: SPACING.sm },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  stop: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderRadius: RADIUS.full },
  circle: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.full, backgroundColor: COLORS.gray[100] },
  selected: { width: 48, height: 48, borderWidth: 2, borderColor: COLORS.primary, backgroundColor: COLORS.primaryMuted },
  check: { position: 'absolute', right: -4, bottom: -3, width: 20, height: 20, backgroundColor: COLORS.primary, borderWidth: 2, borderColor: COLORS.surface, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center' },
  levelName: { ...TYPOGRAPHY.label, color: COLORS.textSecondary, flexShrink: 1 },
  activeName: { ...TYPOGRAPHY.h3, fontSize: TYPOGRAPHY.footnote.fontSize, lineHeight: TYPOGRAPHY.label.lineHeight, color: COLORS.primaryDark },
  explanation: { ...TYPOGRAPHY.bodySmall, lineHeight: 20, color: COLORS.textSecondary, marginVertical: SPACING.lg },
  disclosure: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.md, borderTopWidth: 1, borderTopColor: COLORS.separator },
  disclosureText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, flex: 1 },
  details: { gap: SPACING.sm, paddingBottom: SPACING.md },
  detail: { ...TYPOGRAPHY.bodySmall, lineHeight: 20, color: COLORS.textSecondary },
});
