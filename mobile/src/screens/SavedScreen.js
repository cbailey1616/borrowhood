import { useContentDimensions as useWindowDimensions } from '../context/MainViewportContext';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { randomUUID } from 'expo-crypto';
import useSavedListings from '../hooks/useSavedListings';
import useTabReselect from '../hooks/useTabReselect';
import SwipeActionsRow from '../components/SwipeActionsRow';
import { listingIcon } from '../utils/listingPresentation';
import { useState, useRef, useContext } from 'react';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import ListingOffer from '../components/ListingOffer';
import LayeredCard from '../components/LayeredCard';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import ShimmerImage from '../components/ShimmerImage';
import { Ionicons } from '../components/Icon';
import HeroIcon from '../components/HeroIcon';
import HapticPressable from '../components/HapticPressable';
import WoodlandBackdrop from '../components/WoodlandBackdrop';
import WoodlandHeader from '../components/WoodlandHeader';
import BorrowhoodRefreshList from '../components/BorrowhoodRefreshList';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

const GRID_GAP = SPACING.md;

export default function SavedScreen({ navigation, embedded = false, savedOffsetRef }) {
  const tabBarHeight = useContext(BottomTabBarHeightContext) || 0;
  const { width, fontScale } = useWindowDimensions();
  const availableWidth = width;
  const columns = fontScale >= 1.5 ? (width >= 700 ? 2 : 1) : width >= 1200 ? 4 : width >= 900 ? 3 : 2;
  const gridWidth = availableWidth;
  const cardWidth = (gridWidth - SPACING.lg * 2 - GRID_GAP * (columns - 1)) / columns;
  const { user } = useAuth();
  const feedback = useError();
  const { listings, remove, refresh, pendingIds, status } = useSavedListings(navigation, user?.id, feedback, { includeListings: true });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const listRef = useRef(null);
  useTabReselect(navigation, animated => {
    if (savedOffsetRef) savedOffsetRef.current = 0;
    listRef.current?.scrollToOffset({ offset: 0, animated });
  });
  const isLoading = status === 'loading';
  const failed = status === 'error';

  const onRefresh = async () => {
    setIsRefreshing(true);
    try { await refresh(); } finally { setIsRefreshing(false); }
  };

  const renderItem = ({ item, index }) => (
    <LayeredCard style={[styles.cardWrap, { width: cardWidth }, index % columns !== columns - 1 ? { marginRight: GRID_GAP } : null]}>
      <SwipeActionsRow
        style={styles.swipeCard}
        disabled={pendingIds.has(item.id)}
        actions={[{
          label: 'Remove', accessibilityLabel: `Remove ${item.title} from Saved`,
          icon: 'heart-outline', onPress: () => remove(item.id),
        }]}
      >
        <HapticPressable scaleDown={item.photoUrl ? 0.97 : 1}
          onPress={() => navigation.navigate('ListingDetail', { id: item.id })}
          style={styles.card}
        >
          <View style={styles.imageWrap}>
            <ShimmerImage
              source={{ uri: item.photoUrl || null }} placeholderIcon={listingIcon(item)} category={item.category} title={item.title}
              style={styles.cardImage}
            />
            <HapticPressable
              accessibilityLabel={`Unsave ${item.title}`}
              style={styles.heartButton}
              scaleDown={0.93}
              disabled={pendingIds.has(item.id)}
              onPress={event => { event?.stopPropagation?.(); remove(item.id); }}
            >
              <Ionicons name="heart" size={24} color={COLORS.saved} illustrated={false} selected />
            </HapticPressable>
            {item.isAvailable === false && (
              <View style={styles.unavailableBadge}>
                <Text maxFontSizeMultiplier={1.4} style={styles.unavailableText}>{item.status === 'given_away' ? item.listingType === 'sell' ? 'Sold' : 'Claimed' : item.listingType === 'sell' || item.listingType === 'giveaway' ? 'Unavailable' : 'Borrowed'}</Text>
              </View>
            )}
          </View>
          <View style={styles.cardInfo}>
            <ListingOffer listing={item} />
            <Text maxFontSizeMultiplier={1.4} style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
            <View style={styles.ownerRow}>
              {item.owner?.profilePhotoUrl ? (
                <ShimmerImage placeholderIcon="person" source={{ uri: item.owner.profilePhotoUrl }} style={styles.ownerAvatar} />
              ) : (
                <View style={[styles.ownerAvatar, styles.ownerAvatarPlaceholder]}>
                  <Ionicons name="person" size={10} color={COLORS.textMuted} />
                </View>
              )}
              <Text maxFontSizeMultiplier={1.4} style={styles.ownerName} numberOfLines={1}>
                {item.owner?.firstName || 'Unknown'}
              </Text>
            </View>
          </View>
        </HapticPressable>
      </SwipeActionsRow>
    </LayeredCard>
  );

  return (
    <View style={styles.container}>
      {!embedded && !isLoading && !failed && listings.length === 0 && <WoodlandBackdrop fullScreen />}
      {!embedded && <WoodlandHeader title="Saved" />}

      <BorrowhoodRefreshList
        testID="Saved.list"
        ref={listRef}
        savedOffsetRef={savedOffsetRef}
        restoreReady={!isLoading && !failed}
        data={failed ? [] : listings}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        key={`saved-${columns}`}
        numColumns={columns}
        contentContainerStyle={[styles.listContent, { paddingBottom: tabBarHeight + SPACING.lg }]}
        refreshing={isRefreshing}
        onRefresh={onRefresh}
        ListEmptyComponent={
          failed ? (
            <View style={styles.emptyContainer}>
              <Text accessibilityRole="alert" style={styles.emptyTitle}>Couldn’t load Saved</Text>
              <HapticPressable style={styles.browseButton} onPress={onRefresh} disabled={isRefreshing}>
                <Text style={styles.browseButtonText}>Try again</Text>
              </HapticPressable>
            </View>
          ) : !isLoading && (
            <View style={styles.emptyContainer}>
              <HeroIcon icon="heart" size={80} />
              <Text style={styles.emptyTitle}>Nothing saved yet</Text>
              <Text style={styles.emptySubtitle}>
                Tap the heart on any listing to save it here
              </Text>
              <HapticPressable scaleDown={0.97}
                style={styles.browseButton}
                onPress={() => navigation.navigate('Feed', { browseItems: randomUUID() })}
              >
                <Text maxFontSizeMultiplier={1.4} style={styles.browseButtonText}>Browse Items</Text>
              </HapticPressable>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: 100,
    width: '100%',
    alignSelf: 'center',
  },
  // Card grid
  cardWrap: {
    marginBottom: SPACING.xl,
    alignSelf: 'flex-start',
  },
  swipeCard: { borderRadius: RADIUS.lg },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  // Image
  imageWrap: {
    position: 'relative',
    borderRadius: 0,
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    aspectRatio: 0.95,
    backgroundColor: COLORS.surfaceElevated,
  },
  heartButton: {
    position: 'absolute',
    top: SPACING.xs,
    right: SPACING.xs,
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableBadge: {
    position: 'absolute',
    bottom: SPACING.sm,
    left: SPACING.sm,
    backgroundColor: COLORS.photoOverlayStrong,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  unavailableText: {
    ...TYPOGRAPHY.caption2,
    color: COLORS.white,
  },
  // Info
  cardInfo: {
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  cardTitle: {
    ...TYPOGRAPHY.buttonSmall,
    color: COLORS.text,
  },
  ownerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  ownerAvatar: {
    width: 18,
    height: 18,
    borderRadius: 6,
    backgroundColor: COLORS.gray[700],
  },
  ownerAvatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerName: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    flex: 1,
  },
  // Empty state
  emptyContainer: {
    ...CARD_SURFACE,
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    margin: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginTop: SPACING.lg,
  },
  emptySubtitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  browseButton: {
    marginTop: SPACING.xl,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
  },
  browseButtonText: {
    color: COLORS.white,
    ...TYPOGRAPHY.headline,
  },
});
