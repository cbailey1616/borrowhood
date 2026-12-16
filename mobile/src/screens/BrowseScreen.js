import RefreshControl from '../components/HapticRefreshControl';
import ItemPhotoPlaceholder from '../components/ItemPhotoPlaceholder';
import { listingIcon } from '../utils/listingPresentation';
import RequestTypeIcon from '../components/RequestTypeIcon';
import WantedDrawing from '../components/WantedDrawing';
import { requestPresentation } from '../utils/requestPresentation';
import TextInput from '../components/AppTextInput';
import ListingOffer from '../components/ListingOffer';
import { useState, useEffect, useCallback } from 'react';
import VerifiedBadge from '../components/VerifiedBadge';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
} from 'react-native';
import { Ionicons } from '../components/Icon';
import ShimmerImage from '../components/ShimmerImage';
import api from '../services/api';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY, ANIMATION } from '../utils/config';
import HapticPressable from '../components/HapticPressable';
import ActionSheet from '../components/ActionSheet';
import { haptics } from '../utils/haptics';

const TABS = [
  { key: 'items', label: 'Items' },
  { key: 'wanted', label: 'Wanted' },
];

const DISTANCE_FILTERS = [
  { key: 'all', label: 'All', maxDistance: null },
  { key: 'nearby', label: 'Walking', maxDistance: 1 },
  { key: 'driving', label: 'Driving', maxDistance: 10 },
];

export default function BrowseScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('items');
  const [listings, setListings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [distanceFilter, setDistanceFilter] = useState('all');
  const [selectedRequest, setSelectedRequest] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const params = {};
      if (search) params.search = search;

      const selectedFilter = DISTANCE_FILTERS.find(f => f.key === distanceFilter);
      if (selectedFilter?.maxDistance) {
        params.maxDistance = selectedFilter.maxDistance;
      }

      if (activeTab === 'items') {
        const data = await api.getListings(params);
        setListings(data);
      } else {
        const data = await api.getRequests(params);
        setRequests(data);
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeTab, search, distanceFilter]);

  useEffect(() => {
    setIsLoading(true);
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchData();
  };

  const handleSearch = () => {
    setIsLoading(true);
    fetchData();
  };

  const renderListingItem = ({ item, index }) => (
    <View style={styles.cardAnimated}>
      <HapticPressable scaleDown={item.photoUrl ? 0.97 : 1}
        style={styles.card}
        onPress={() => navigation.navigate('ListingDetail', { id: item.id })}
        haptic={null}
      >
        {item.photoUrl ? (
          <ShimmerImage category={item.category} title={item.title} source={{ uri: item.photoUrl }} placeholderIcon={listingIcon(item)} style={styles.cardImage} />
        ) : (
          <ItemPhotoPlaceholder category={item.category} title={item.title} style={styles.cardImage} />
        )}
        <View style={styles.cardContent}>
          <ListingOffer listing={item} />
          <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>

          {item.distanceMiles && (
            <View style={styles.distanceRow}>
              <Ionicons name="location-outline" size={12} color={COLORS.textSecondary} />
              <Text maxFontSizeMultiplier={1.4} style={styles.distanceText}>{item.distanceMiles} mi</Text>
            </View>
          )}

          <View style={styles.cardOwner}>
            {item.ownerMasked ? (
              <>
                <View style={[styles.ownerAvatar, styles.maskedOwnerAvatar]}>
                  <Ionicons name="shield-checkmark" size={12} color={COLORS.primary} />
                </View>
                <Text maxFontSizeMultiplier={1.4} style={styles.ownerName} numberOfLines={1}>Verified Lender</Text>
              </>
            ) : (
              <>
                {item.owner.profilePhotoUrl ? (
                  <Image source={{ uri: item.owner.profilePhotoUrl }} style={styles.ownerAvatar} />
                ) : (
                  <View style={[styles.ownerAvatar, styles.avatarPlaceholder]}>
                    <Ionicons name="person" size={12} color={COLORS.gray[400]} />
                  </View>
                )}
                <Text maxFontSizeMultiplier={1.4} style={styles.ownerName} numberOfLines={1}>
                  {item.owner.firstName} {item.owner.lastName[0]}.
                </Text>
                {item.owner.isVerified === true && <VerifiedBadge size={16} interactive />}
              </>
            )}
          </View>
        </View>
      </HapticPressable>
    </View>
  );

  const renderRequestItem = ({ item, index }) => (
    <View>
      <View style={[styles.cardBox, styles.requestCardOuter]}>
        <HapticPressable pressedBackgroundColor={COLORS.cardHover}
          style={styles.requestCard}
          onPress={() => navigation.navigate('RequestDetail', { id: item.id })}
          haptic={null}
        >
          <View style={styles.requestHeader}>
            {item.requester.profilePhotoUrl ? (
              <Image source={{ uri: item.requester.profilePhotoUrl }} style={styles.requesterAvatar} />
            ) : (
              <View style={[styles.requesterAvatar, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={20} color={COLORS.gray[400]} />
              </View>
            )}
            <View style={styles.requesterInfo}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text maxFontSizeMultiplier={1.4} style={[styles.requesterName, { flexShrink: 1 }]} numberOfLines={1}>
                {item.requester.firstName} {item.requester.lastName[0]}.
              </Text>
              {item.requester.isVerified === true && <VerifiedBadge size={16} interactive />}
              </View>
              <Text maxFontSizeMultiplier={1.4} style={styles.requestTime}>
                {new Date(item.createdAt).toLocaleDateString()}
              </Text>
            </View>
          </View>

          <Text style={styles.requestTitle}>{item.title}</Text>
          {!!item.photoUrl && <Image source={{ uri: item.photoUrl }} accessibilityLabel="Wanted item photo" resizeMode="contain" style={{ width: '100%', height: 180, marginBottom: SPACING.md }} />}
          <View style={styles.requestTypeBadge}>
            <WantedDrawing item={item} size={22} />
            <Text maxFontSizeMultiplier={1.4} style={[
              styles.requestTypeBadgeText,
              item.type === 'service' && { color: COLORS.primary },
            ]}>
              {requestPresentation(item.type).label}
            </Text>
          </View>
          {item.description && (
            <Text style={styles.requestDescription} numberOfLines={2}>
              {item.description}
            </Text>
          )}

          {(item.neededFrom || item.neededUntil) && (
            <View style={styles.dateRow}>
              <Ionicons name="calendar-outline" size={14} color={COLORS.textSecondary} />
              <Text maxFontSizeMultiplier={1.4} style={styles.dateText}>
                {item.neededFrom && new Date(item.neededFrom).toLocaleDateString()}
                {item.neededFrom && item.neededUntil && ' - '}
                {item.neededUntil && new Date(item.neededUntil).toLocaleDateString()}
              </Text>
            </View>
          )}

          <HapticPressable
            style={styles.haveThisButton}
            onPress={() => {
              setSelectedRequest(item);
            }}
            haptic={null}
          >
            <RequestTypeIcon type="service" size={18} />
            <Text style={styles.haveThisText}>I Can Help</Text>
          </HapticPressable>
        </HapticPressable>
      </View>
    </View>
  );

  const data = activeTab === 'items' ? listings : requests;

  return (
    <View style={styles.container}>
      {/* Tab Switcher */}
      <View style={styles.tabs}>
        {TABS.map((tab) => (
          <HapticPressable
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => {
              setActiveTab(tab.key);
              haptics.selection();
            }}
            haptic={null}
          >
            <Text maxFontSizeMultiplier={1.4} style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </HapticPressable>
        ))}
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder={activeTab === 'items' ? 'Search items...' : 'Search wanted posts...'}
            placeholderTextColor={COLORS.textMuted}
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <HapticPressable onPress={() => { setSearch(''); }} haptic={null}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </HapticPressable>
          )}
        </View>

        {/* Distance Filter */}
        {activeTab === 'items' && (
          <View style={styles.filterRow}>
            {DISTANCE_FILTERS.map((filter) => (
              <HapticPressable
                key={filter.key}
                style={[
                  styles.filterPill,
                  distanceFilter === filter.key && styles.filterPillActive,
                ]}
                onPress={() => {
                  setDistanceFilter(filter.key);
                  haptics.selection();
                }}
                haptic={null}
              >
                <Text maxFontSizeMultiplier={1.4}
                  style={[
                    styles.filterPillText,
                    distanceFilter === filter.key && styles.filterPillTextActive,
                  ]}
                >
                  {filter.label}
                </Text>
              </HapticPressable>
            ))}
          </View>
        )}
      </View>

      {activeTab === 'items' ? (
        <FlatList keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
          key="items-grid"
          data={listings}
          renderItem={renderListingItem}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.spinner}
              colors={[COLORS.spinner]}
            />
          }
          ListEmptyComponent={
            !isLoading && (
              <View style={styles.emptyContainer}>
                <RequestTypeIcon illustrated={true} size={64} />
                <Text style={styles.emptyTitle}>No items found</Text>
                <Text style={styles.emptySubtitle}>
                  {search ? 'Try a different search term' : 'Be the first to list an item!'}
                </Text>
              </View>
            )
          }
        />
      ) : (
        <FlatList keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
          key="requests-list"
          data={requests}
          renderItem={renderRequestItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.requestListContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={COLORS.spinner}
              colors={[COLORS.spinner]}
            />
          }
          ListEmptyComponent={
            !isLoading && (
              <View style={styles.emptyContainer}>
                <Ionicons illustrated={true} name="search-outline" size={64} color={COLORS.gray[700]} />
                <Text style={styles.emptyTitle}>No wanted posts</Text>
                <Text style={styles.emptySubtitle}>
                  {search ? 'Try a different search term' : 'No one is looking for anything yet'}
                </Text>
              </View>
            )
          }
        />
      )}

      <ActionSheet
        isVisible={!!selectedRequest}
        onClose={() => setSelectedRequest(null)}
        title="I Can Help"
        actions={[
          {
            label: 'Respond in Thread',
            icon: <Ionicons name="chatbubbles-outline" size={20} color={COLORS.text} />,
            onPress: () => {
              const req = selectedRequest;
              setSelectedRequest(null);
              navigation.navigate('ListingDiscussion', {
                requestId: req.id,
                request: req,
                autoFocus: true,
              });
            },
          },
          {
            label: 'Post My Item',
            icon: <Ionicons name="add-circle-outline" size={20} color={COLORS.text} />,
            onPress: () => {
              const req = selectedRequest;
              setSelectedRequest(null);
              navigation.navigate('CreateListing', { requestMatch: req });
            },
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
    gap: SPACING.sm,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: RADIUS.sm,
  },
  tabActive: {
    backgroundColor: COLORS.tints.primary15,
  },
  tabText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_500Medium',
  },
  tabTextActive: {
    color: COLORS.primary,
  },
  searchContainer: {
    padding: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    backgroundColor: COLORS.background,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.separator,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: SPACING.md,
    ...TYPOGRAPHY.body,
    color: COLORS.text,
  },
  filterRow: {
    flexDirection: 'row',
    marginTop: 10,
    gap: SPACING.sm,
  },
  filterPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.separator,
  },
  filterPillActive: {
    backgroundColor: COLORS.tints.primary20,
    borderColor: COLORS.primary,
  },
  filterPillText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '500',
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_500Medium',
  },
  filterPillTextActive: {
    color: COLORS.primary,
  },
  listContent: {
    padding: SPACING.sm,
    flexGrow: 1,
  },
  requestListContent: {
    padding: SPACING.lg,
    flexGrow: 1,
  },
  row: {
    justifyContent: 'space-between',
  },
  // Item card styles
  cardAnimated: {
    width: '48%',
    marginBottom: SPACING.md,
  },
  card: {
    ...CARD_SURFACE,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: 120,
    backgroundColor: COLORS.separator,
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    padding: SPACING.md,
  },
  cardTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.text,
    marginBottom: SPACING.xs,
    fontFamily: 'DMSans_500Medium',
  },
  cardCondition: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  cardPricing: {
    marginBottom: SPACING.sm,
  },
  freeLabel: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  priceLabel: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  distanceText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  cardOwner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 2,
  },
  ownerAvatar: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: COLORS.gray[700],
  },
  maskedOwnerAvatar: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.tints.primary20,
  },
  ownerName: {
    flex: 1,
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_500Medium',
    fontWeight: '500',
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  star: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.warning,
  },
  ratingText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '400',
    color: COLORS.textSecondary,
  },
  cardBox: { ...CARD_SURFACE },
  // Request card styles
  requestCardOuter: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surface,
    marginBottom: SPACING.md,
  },
  requestCard: {
    padding: SPACING.lg,
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  requesterAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.gray[700],
  },
  requesterInfo: {
    marginLeft: SPACING.md,
    flex: 1,
  },
  requesterName: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.text,
    fontFamily: 'DMSans_500Medium',
  },
  requestTime: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  requestTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  requestTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: SPACING.xs,
    backgroundColor: COLORS.separator,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.xs,
    marginBottom: SPACING.sm,
  },
  requestTypeBadgeText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '400',
    color: COLORS.textSecondary,
  },
  requestDescription: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SPACING.md,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 2,
    marginBottom: SPACING.md,
  },
  dateText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
  },
  haveThisButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: RADIUS.sm + 2,
    borderWidth: 1,
    borderColor: COLORS.primary,
    gap: SPACING.xs + 2,
  },
  haveThisText: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '400',
    color: COLORS.primary,
  },
  // Empty state
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginTop: SPACING.lg,
    marginBottom: SPACING.xs,
  },
  emptySubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
});
