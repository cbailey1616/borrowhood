import { useContentDimensions as useWindowDimensions } from '../context/MainViewportContext';
import { runWhenIdle } from '../utils/runWhenIdle';
import useReduceMotion from '../hooks/useReduceMotion';
import { listingIcon } from '../utils/listingPresentation';
import ListingTypeIcon from '../components/ListingTypeIcon';
import RequestTypeIcon from '../components/RequestTypeIcon';
import { activeLendingExchange, listingSharingDetails, lendingDetails } from '../utils/ownerListingSummary';
import { randomUUID } from 'expo-crypto';
import { listingAvailability } from '../utils/listingAvailability';
import { directFeeLabel, isTransferListing } from '../utils/directFee';
import { isBorrower } from '../utils/homeAction';
import { formatCalendarDate } from '../utils/calendarDate';
import { trackedExchanges, exchangeRows } from '../utils/exchangeTracking';
import ExchangeOverviewLink from '../components/ExchangeOverviewLink';
import { useState, useEffect, useCallback, useRef, useContext } from 'react';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import ShimmerImage from '../components/ShimmerImage';
import ItemPhotoPlaceholder from '../components/ItemPhotoPlaceholder';
import LayeredCard from '../components/LayeredCard';
import ListingOffer from '../components/ListingOffer';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Reanimated, { useAnimatedStyle, interpolate, Extrapolation } from 'react-native-reanimated';
import { Ionicons } from '../components/Icon';
import HeroIcon from '../components/HeroIcon';
import HapticPressable from '../components/HapticPressable';
import SegmentedControl from '../components/SegmentedControl';
import SavedScreen from './SavedScreen';
import WoodlandHeader from '../components/WoodlandHeader';
import BorrowhoodRefreshList from '../components/BorrowhoodRefreshList';
import ActionSheet from '../components/ActionSheet';
import { useError } from '../context/ErrorContext';
import { useAuth } from '../context/AuthContext';
import { haptics } from '../utils/haptics';
import api from '../services/api';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

const REQUEST_SECTIONS = ['needs-you', 'pickup', 'waiting', 'in-use'];
const shortDate = value => formatCalendarDate(value, { month: 'short', day: 'numeric' });
const requestTiming = item => {
  if (isTransferListing(item)) return directFeeLabel(item);
  const pickedUp = item.status === 'picked_up' && item.actualPickupAt && shortDate(new Date(item.actualPickupAt));
  if (pickedUp) return `Picked up ${pickedUp}`;
  return [shortDate(item.startDate), shortDate(item.endDate)].filter(Boolean).join(' – ');
};

function SwipeDeleteAction({ translation, onDelete, reduceMotion }) {
  const reveal = useAnimatedStyle(() => ({
    opacity: interpolate(translation.value, [-12, 0], [1, 0], Extrapolation.CLAMP),
  }));
  const animation = useAnimatedStyle(() => ({
    transform: [{ scale: reduceMotion ? 1 : interpolate(translation.value, [-100, 0], [1, 0.5], Extrapolation.CLAMP) }],
  }));
  return <Reanimated.View style={[styles.deleteAction, reveal]}><HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.deleteActionButton}
    accessibilityRole="button" accessibilityLabel="Delete" onPress={onDelete} haptic={null}>
    <Reanimated.View style={animation}>
      <Ionicons name="trash-outline" size={24} color={COLORS.white} />
      <Text maxFontSizeMultiplier={1.4} style={styles.deleteActionText}>Delete</Text>
    </Reanimated.View>
  </HapticPressable></Reanimated.View>;
}

export default function MyItemsScreen({ navigation }) {
  const reduceMotion = useReduceMotion();
  const tabBarHeight = useContext(BottomTabBarHeightContext) || 0;
  const { width, fontScale } = useWindowDimensions();
  const availableWidth = width;
  const columns = availableWidth >= 700 && fontScale < 1.5 ? (availableWidth >= 1200 ? 3 : 2) : 1;
  const gridWidth = availableWidth;
  const cellWidth = (gridWidth - SPACING.lg * 2 - SPACING.lg * (columns - 1)) / columns;
  const { showError } = useError();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(0);
  const [listings, setListings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const swipeableRefs = useRef({});
  const fetchId = useRef(0);
  const exchangeRequest = useRef(null);
  const [exchangeSummary, setExchangeSummary] = useState(null);


  const fetchData = useCallback(async (refreshExchanges = true) => {
    const currentFetch = ++fetchId.current;
    setLoadError(false);
    if(activeTab===3){setIsLoading(false);setIsRefreshing(false);return;}
    // All three tabs use the same account-wide exchanges. Reuse the request
    // across tab switches, and renew it on focus, pull-to-refresh, or retry.
    if (refreshExchanges || !exchangeRequest.current || exchangeRequest.current.userId !== user?.id) {
      exchangeRequest.current = {
        userId: user?.id,
        promise: api.getTransactions().then(data => data?.transactions ?? data).catch(() => null),
      };
    }
    const exchangeData = exchangeRequest.current.promise.then(rows => {
      if (currentFetch === fetchId.current) {
        const tracked = Array.isArray(rows) ? trackedExchanges(rows, user?.id) : null;
        setExchangeSummary({ userId: user?.id, count: tracked?.length });
        if (activeTab === 2 && tracked) {
          setSentRequests(tracked.filter(({ transaction }) => isBorrower(transaction, user?.id)));
        }
      }
      return rows;
    });
    try {
      if (activeTab === 0) {
        const data = await api.getMyListings();
        if (currentFetch !== fetchId.current) return;
        // Keep active and paused inventory visible while exchanges are in progress.
        // Completed transfers remain in History.
        const inventory = data.filter((listing) => ['active', 'paused'].includes(listing.status));
        const exchanges = inventory.some(item => !listingAvailability(item).available) ? await exchangeData : [];
        if (currentFetch !== fetchId.current) return;
        setListings(inventory.map(item => ({ ...item,
          activeExchange: activeLendingExchange(item, exchanges || [], user?.id),
          detailsUnavailable: !exchanges && ['borrowed', 'reserved'].includes(listingAvailability(item).state),
        })));
      } else if (activeTab === 1) {
        const data = await api.getMyRequests();
        if (currentFetch !== fetchId.current) return;
        setRequests(data);
      } else {
        const data = await exchangeData;
        if (currentFetch !== fetchId.current) return;
        if (!Array.isArray(data)) setLoadError('Couldn’t load your requests.');
      }
    } catch (error) {
      if (currentFetch === fetchId.current) setLoadError(activeTab === 0
        ? 'Couldn’t load this list. Your items haven’t been changed.'
        : activeTab === 1 ? 'Couldn’t load your wanted posts.' : 'Couldn’t load your requests.');
    } finally {
      if (currentFetch === fetchId.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [activeTab, user?.id]);

  useEffect(() => {
    setIsLoading(true);
    fetchData(false);
    return () => { fetchId.current += 1; };
  }, [fetchData]);

  useEffect(() => {
    let pending;
    const unsubscribe = navigation.addListener('focus', () => {
      pending?.cancel();
      // Delay fetch until modal dismiss animation completes
      pending = runWhenIdle(() => {
        fetchData();
      });
    });
    return () => { unsubscribe(); pending?.cancel(); };
  }, [navigation, fetchData]);

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchData();
  };

  const handleSwipeDelete = async (item, type) => {
    try {
      if (type === 'listing') {
        await api.deleteListing(item.id);
        setListings(prev => prev.filter(l => l.id !== item.id));
      } else {
        await api.deleteRequest(item.id);
        setRequests(prev => prev.filter(r => r.id !== item.id));
      }
    } catch (error) {
      swipeableRefs.current[item.id]?.close();
      showError({
        message: error.message || 'Couldn\'t delete this item right now. Please check your connection and try again.',
        type: 'network',
      });
    }
  };

  const requestDelete = (item, type) => {
    swipeableRefs.current[item.id]?.close();
    setPendingDelete({ item, type });
  };

  const renderRightActions = (_progress, translation, onDelete) => (
    <SwipeDeleteAction translation={translation} onDelete={onDelete} reduceMotion={reduceMotion} />
  );

  const renderListingItem = ({ item }) => {
    const availability = listingAvailability(item);
    const sharing = listingSharingDetails(item);
    const exchange = lendingDetails(item.activeExchange);
    return (
    <View style={styles.swipeRow}>
      <Swipeable
        containerStyle={styles.swipeContainer}
        overshootRight={!reduceMotion}
        ref={ref => { swipeableRefs.current[item.id] = ref; }}
        renderRightActions={(progress, dragX) =>
          renderRightActions(progress, dragX, () => requestDelete(item, 'listing'))
        }
      >
        <LayeredCard>
          <HapticPressable pressedBackgroundColor={COLORS.cardHover}
            style={styles.card}
            scaleDown={item.photoUrl ? 0.97 : 1}
            onPress={() => navigation.navigate('ListingDetail', { id: item.id })}
            haptic={null}
          >
            {item.photoUrl ? (
              <ShimmerImage source={{ uri: item.photoUrl }} placeholderIcon={listingIcon(item)} category={item.category} title={item.title} style={[styles.cardImage, columns > 1 && styles.cardImageWide]} />
            ) : (
              <ItemPhotoPlaceholder category={item.category} title={item.title} style={[styles.cardImage, columns > 1 && styles.cardImageWide]} />
            )}
            <View style={styles.cardContent}>
              <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
              <View style={styles.cardFooter}>
                <ListingOffer listing={item} />
                {!availability.available && <View style={[
                  styles.statusBadge,
                  availability.state === 'borrowed' && styles.borrowedBadge,
                  availability.state === 'reserved' && styles.reservedBadge,
                ]}>
                  <Text maxFontSizeMultiplier={1.4} style={[
                    styles.statusText,
                    availability.state === 'borrowed' && styles.borrowedText,
                    availability.state === 'reserved' && styles.reservedText,
                  ]}>{availability.label}</Text>
                </View>}
                <View style={styles.sharingRow} accessible accessibilityLabel={`Visible to: ${sharing.label}`}>
                  <Ionicons name={sharing.icon} size={16} />
                  <Text style={styles.summaryMeta}>{sharing.label}</Text>
                </View>
                {item.activeOffers > 0 && <Text style={styles.summaryMeta}>{item.activeOffers} private {item.activeOffers === 1 ? 'offer' : 'offers'}</Text>}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} style={{ alignSelf: 'center', marginRight: 12 }} />
          </HapticPressable>
          {exchange && <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.exchangeSummary} accessibilityRole="button"
            accessibilityLabel={`View exchange for ${item.title}: ${exchange.person}${exchange.timing ? `, ${exchange.timing}` : ''}`}
            onPress={() => navigation.navigate('TransactionDetail', { id: item.activeExchange.id })}>
            <Ionicons name="person" size={22} />
            <View style={styles.exchangeCopy}>
              <Text style={styles.exchangePerson}>{exchange.person}</Text>
              {!!exchange.timing && <Text style={[styles.summaryMeta, exchange.attention && styles.attentionText, exchange.overdue && styles.overdueText]}>{exchange.timing}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
          </HapticPressable>}
          {item.detailsUnavailable && <Text style={styles.detailsUnavailable}>Exchange details couldn’t load. Pull to refresh.</Text>}
          {item.pendingRequests > 0 && (
            <HapticPressable pressedBackgroundColor={COLORS.cardHover} accessibilityRole="button"
              accessibilityLabel={`Review ${item.pendingRequests} ${item.pendingRequests === 1 ? 'request' : 'requests'} for ${item.title}`}
              onPress={() => navigation.navigate('RequestQueue', { listingId: item.id })} style={styles.requestReview}>
              <ListingTypeIcon listing={item} size={20} />
              <Text style={styles.requestReviewText}>Review {item.pendingRequests === 1 ? 'request' : 'requests'} · {item.pendingRequests}</Text>
              <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
            </HapticPressable>
          )}
        </LayeredCard>
      </Swipeable>
    </View>
    );
  };

  const handleRenew = async (requestId) => {
    try {
      await api.renewRequest(requestId);
      fetchData();
    } catch (error) {
      showError({
        message: error.message || 'Couldn\'t renew your wanted post right now. Please check your connection and try again.',
        type: 'network',
      });
    }
  };

  const renderRequestItem = ({ item, index }) => (
    <View style={styles.swipeRow}>
      <Swipeable
        containerStyle={styles.swipeContainer}
        overshootRight={!reduceMotion}
        ref={ref => { swipeableRefs.current[item.id] = ref; }}
        renderRightActions={(progress, dragX) =>
          renderRightActions(progress, dragX, () => requestDelete(item, 'request'))
        }
      >
        <LayeredCard>
          <HapticPressable pressedBackgroundColor={COLORS.cardHover}
            style={[styles.requestCard, item.isExpired && styles.requestCardExpired]}
            onPress={() => navigation.navigate('RequestDetail', { id: item.id })}
            haptic={null}
          >
            <View style={styles.requestContent}>
              <View style={styles.requestHeader}>
                <View style={styles.requestTitleRow}>
                  <View style={styles.requestIconPanel}>
                    <RequestTypeIcon type={item.type} size={22} />
                  </View>
                  <Text style={styles.requestTitle} numberOfLines={2}>{item.title}</Text>
                </View>
                <View style={styles.requestBadges}>
                  {item.type === 'service' && (
                    <View style={styles.serviceBadge}>
                      <Text maxFontSizeMultiplier={1.4} style={styles.serviceBadgeText}>Help wanted</Text>
                    </View>
                  )}
                  <View style={[
                    styles.requestStatusBadge,
                    item.isExpired ? { backgroundColor: COLORS.dangerMuted }
                      : item.status === 'open' ? { backgroundColor: COLORS.primaryMuted }
                      : { backgroundColor: COLORS.surfaceElevated }
                  ]}>
                    <Text maxFontSizeMultiplier={1.4} style={[
                      styles.requestStatusText,
                      item.isExpired ? { color: COLORS.danger }
                        : item.status === 'open' ? { color: COLORS.primary }
                        : { color: COLORS.textMuted }
                    ]}>
                      {item.isExpired ? 'Expired' : item.status === 'open' ? 'Open' : 'Closed'}
                    </Text>
                  </View>
                </View>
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

              <View style={styles.requestFooter}>
                <View style={styles.requestTiming}>
                  {!item.neededFrom && !item.neededUntil && <>
                    <Ionicons name="time-outline" size={16} color={COLORS.textSecondary} />
                    <Text maxFontSizeMultiplier={1.4} style={styles.requestDate}>Flexible</Text>
                  </>}
                </View>
                {item.isExpired && item.status === 'open' && (
                  <HapticPressable pressedBackgroundColor={COLORS.cardHover}
                    style={styles.renewButton}
                    accessibilityRole="button"
                    accessibilityLabel={`Renew ${item.title}`}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      handleRenew(item.id);
                    }}
                    haptic="light"
                  >
                    <Ionicons name="refresh" size={16} color={COLORS.surface} />
                    <Text maxFontSizeMultiplier={1.4} style={styles.renewButtonText}>Renew</Text>
                  </HapticPressable>
                )}
              </View>
            </View>
          </HapticPressable>
        </LayeredCard>
      </Swipeable>
    </View>
  );

  const renderSentRequest = row => {
    if (row.type === 'section') return (
      <Text accessibilityRole="header" style={styles.requestSection}>
        {row.key === 'in-use' ? 'Borrowing' : row.title}
      </Text>
    );

    const { transaction, title, destination, due } = row;
    const { listing, lender } = transaction;
    const pickup = row.section === 'pickup' && !transaction.actualPickupAt && !transaction.hasDispute && !transaction.contactUnavailable;
    const status = pickup ? `Arrange pickup with ${lender?.firstName || 'your neighbor'}`
      : due && !due.soon && lender?.firstName ? `Return to ${lender.firstName} by ${shortDate(transaction.endDate)}`
      : due?.label || row.status;
    const showPerson = lender?.firstName && !pickup && (row.section === 'in-use' && !due || due?.soon || transaction.status === 'disputed');
    const detail = [showPerson && row.person, requestTiming(transaction)].filter(Boolean).join(' · ');

    return (
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.sentRequestCard}
        scaleDown={listing?.photoUrl ? 0.97 : 1}
        accessibilityRole="button" accessibilityLabel={[title, status, detail].filter(Boolean).join(', ')}
        onPress={() => navigation.navigate(destination.name, destination.params)}
        haptic={null}
      >
        {listing?.photoUrl ? (
          <ShimmerImage source={{ uri: listing.photoUrl }} placeholderIcon={listingIcon(transaction)} category={listing.category} title={title} style={styles.sentRequestImage} />
        ) : (
          <ItemPhotoPlaceholder category={listing?.category} title={title} style={styles.sentRequestImage} />
        )}
        <View style={styles.sentRequestInfo}>
          <Text style={styles.cardTitle} numberOfLines={2}>{title}</Text>
          <Text style={[styles.sentRequestStatusText, due?.overdue && styles.overdueText]}>{status}</Text>
          {!!detail && <Text style={styles.sentRequestMeta}>{detail}</Text>}
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
      </HapticPressable>
    );
  };

  // Keep tablet grids evenly sized. The status on each row stands on its own there.
  const visibleItems = activeTab === 0 ? listings : activeTab === 1 ? requests
    : columns === 1 ? exchangeRows(sentRequests, REQUEST_SECTIONS) : sentRequests;
  const browseItems = () => navigation.navigate('Feed', { browseItems: randomUUID() });
  const emptyState = activeTab === 0
    ? { title: 'Your listings start here', subtitle: 'List an item and choose who can see it.', action: 'Add an item', route: 'CreateListing' }
    : activeTab === 1
      ? { title: 'No wanted posts yet', subtitle: 'Tell neighbors what you’re looking for.', action: 'Post in Wanted', route: 'CreateRequest' }
      : { title: 'No requests yet',
        subtitle: 'Items you request will appear here.',
        action: 'Browse items', route: 'Feed' };
  const emptyContent = !isLoading && !loadError ? (
    <View style={styles.emptyContainer}>
      <HeroIcon icon={activeTab === 0 ? 'basket' : 'search'} size={80} />
      <Text style={styles.emptyTitle}>{emptyState.title}</Text>
      <Text style={styles.emptySubtitle}>{emptyState.subtitle}</Text>
      <HapticPressable scaleDown={0.97} style={styles.addButton} accessibilityRole="button" onPress={() => emptyState.route === 'Feed' ? browseItems() : navigation.navigate(emptyState.route)} haptic={null}>
        <Ionicons name={emptyState.route === 'Feed' ? 'search' : 'add'} size={20} color={COLORS.surface} />
        <Text style={styles.addButtonText}>{emptyState.action}</Text>
      </HapticPressable>
    </View>
  ) : null;
  const contentContainerStyle = [styles.listContent, { width: '100%', paddingBottom: tabBarHeight + SPACING.lg }];

  return (
    <View testID="MyItems.page" style={styles.container}>
      <WoodlandHeader title="My items" artwork={false} backgroundColor={COLORS.surface} style={styles.header}
        titleRowStyle={styles.headerTitleRow} rightElement={activeTab < 2 &&
        <HapticPressable pressedBackgroundColor={COLORS.cardHover} accessibilityRole="button" accessibilityLabel={activeTab === 0 ? 'Add an item' : 'Post in Wanted'}
          onPress={() => navigation.navigate(activeTab === 0 ? 'CreateListing' : 'CreateRequest')} style={styles.compactAdd}>
          <Ionicons name='add' size={20} color={COLORS.surface} />
          <Text style={styles.headerButtonText}>Add</Text>
        </HapticPressable>
      }>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          style={styles.tabScroll} contentContainerStyle={styles.tabContent}>
          <SegmentedControl
            testID="MyItems.segment"
            variant="underline"
            fitContent
            segments={['Items', 'Wanted posts', 'Requests sent', { label: 'Saved', icon: 'heart', color: COLORS.savedOutline, fillColor: COLORS.saved }]}
            selectedIndex={activeTab}
            onIndexChange={setActiveTab}
          />
        </ScrollView>
      </WoodlandHeader>

      {activeTab===3?<SavedScreen navigation={navigation} embedded/>:<>
      {!!loadError && <View style={{ padding: 16, backgroundColor: COLORS.primaryMuted }}><Text accessibilityRole="alert" style={{ color: COLORS.text }}>{loadError}</Text><HapticPressable pressedBackgroundColor={COLORS.cardHover} accessibilityRole="button" onPress={fetchData} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ ...TYPOGRAPHY.button, color: COLORS.primary }}>Try again</Text></HapticPressable></View>}

      <BorrowhoodRefreshList
        testID="MyItems.list"
        key={`posts-${activeTab}-${columns}`}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? { gap: SPACING.lg, alignItems: 'flex-start' } : undefined}
        data={visibleItems}
        renderItem={info => <View testID={`MyItems.cell.${info.item.id}`} style={columns > 1 ? { width: cellWidth } : undefined}>
          {activeTab === 0 ? renderListingItem(info) : activeTab === 1 ? renderRequestItem(info) : renderSentRequest(info.item)}
        </View>}
        keyExtractor={(item) => item.id}
        contentContainerStyle={contentContainerStyle}
        refreshing={isRefreshing}
        onRefresh={onRefresh}
        ListEmptyComponent={emptyContent}
        ListHeaderComponent={<ExchangeOverviewLink flat testID="MyItems.exchanges"
          count={exchangeSummary?.userId === user?.id ? exchangeSummary?.count : undefined} onPress={() => navigation.navigate('Exchanges')} />}
      />
      </>}
      <ActionSheet
        isVisible={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        variant="confirmation"
        title="Delete this post?"
        message={pendingDelete ? `“${pendingDelete.item.title}” will be removed. This can’t be undone.` : ''}
        actions={[
          { label: 'Keep post', onPress: () => setPendingDelete(null) },
          {
            label: 'Delete post',
            destructive: true,
            onPress: () => pendingDelete && handleSwipeDelete(pendingDelete.item, pendingDelete.type),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  header: { paddingHorizontal: SPACING.lg, paddingBottom: 0 },
  headerTitleRow: { marginBottom: SPACING.xs },
  tabScroll: { flexGrow: 0, flexShrink: 0 },
  tabContent: { flexGrow: 1 },
  listContent: {
    padding: SPACING.lg,
    paddingBottom: 100,
  },
  compactAdd: { minHeight: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: RADIUS.md, backgroundColor: COLORS.primary },
  requestReview: { marginHorizontal: SPACING.sm, marginBottom: SPACING.sm, padding: SPACING.md, minHeight: 48, borderRadius: RADIUS.md, backgroundColor: COLORS.primaryMuted, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  requestReviewText: { ...TYPOGRAPHY.subheadline, flex: 1, color: COLORS.primary },
  headerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.lg,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderStyle: 'solid',
  },
  headerButtonText: {
    ...TYPOGRAPHY.headline,
    color: COLORS.background,
  },
  swipeRow: { marginBottom: SPACING.xl },
  swipeContainer: { borderRadius: RADIUS.lg, overflow: 'hidden' },
  cardImageWide: { width: 104, height: 104 },
  sharingRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, alignSelf: 'stretch' },
  summaryMeta: { ...TYPOGRAPHY.caption1, color: COLORS.textSecondary, flexShrink: 1 },
  exchangeSummary: { marginHorizontal: SPACING.sm, marginBottom: SPACING.sm, padding: SPACING.md, borderTopWidth: 1, borderTopColor: COLORS.borderLight, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  exchangeCopy: { flex: 1, gap: SPACING.xs },
  exchangePerson: { ...TYPOGRAPHY.subheadline, color: COLORS.text },
  attentionText: { fontFamily: 'DMSans_500Medium', color: COLORS.primary, fontWeight: '500' },
  overdueText: { color: COLORS.danger },
  detailsUnavailable: { ...TYPOGRAPHY.caption1, color: COLORS.textSecondary, marginHorizontal: SPACING.md, marginBottom: SPACING.md },
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 0,
  },
  cardImage: {
    width: 84,
    height: 84,
    margin: SPACING.sm,
    marginRight: 0,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
  },
  cardContent: {
    flex: 1,
    padding: SPACING.md,
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  cardTitle: {
    ...TYPOGRAPHY.headline,
    color: COLORS.text,
  },
  cardStats: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  statText: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
  },
  cardFooter: {
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primaryMuted,
  },
  statusText: { ...TYPOGRAPHY.label,
    color: COLORS.primary,
  },
  borrowedBadge: { backgroundColor: COLORS.warningMuted },
  borrowedText: { color: COLORS.warning },
  reservedBadge: { backgroundColor: COLORS.infoMuted },
  reservedText: { color: COLORS.infoDark },
  pendingBadge: {
    backgroundColor: COLORS.primaryMuted,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.xs,
  },
  pendingText: { ...TYPOGRAPHY.label,
    color: COLORS.primary,
  },
  requestCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 0,
    borderRadius: RADIUS.lg,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  requestCardExpired: {
    backgroundColor: COLORS.surface,
  },
  requestAccent: {
    width: 4,
  },
  requestAccentOpen: {
    backgroundColor: COLORS.warning,
  },
  requestAccentExpired: {
    backgroundColor: COLORS.danger,
  },
  requestAccentClosed: {
    backgroundColor: COLORS.textMuted,
  },
  requestContent: {
    flex: 1,
    padding: SPACING.lg,
  },
  requestHeader: {
    alignItems: 'stretch',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  requestTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  requestIconPanel: {
    width: 22, height: 22,
    alignItems: 'center', justifyContent: 'center',
  },
  requestTitle: {
    flex: 1,
    ...TYPOGRAPHY.headline,
    fontFamily: 'DMSans_600SemiBold',
    fontSize: TYPOGRAPHY.title3.fontSize,
    lineHeight: 26,
    color: COLORS.primaryDark,
   fontWeight: '600'
  },
  requestBadges: {
    marginLeft: 34,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  serviceBadge: {
    backgroundColor: COLORS.tints.primary20,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
  },
  serviceBadgeText: { ...TYPOGRAPHY.label,
    color: COLORS.primary,
  },
  requestStatusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  requestStatusText: { ...TYPOGRAPHY.label, },
  requestDescription: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 2,
    marginBottom: SPACING.sm,
  },
  dateText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
  },
  requestFooter: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.borderLight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  requestDate: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
  },
  requestTiming: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  renewButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
    gap: SPACING.xs,
  },
  renewButtonText: { ...TYPOGRAPHY.buttonCaption,
    color: COLORS.surface,
  },
  emptyContainer: { ...CARD_SURFACE,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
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
    marginBottom: SPACING.xl,
    textAlign: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    gap: SPACING.sm,
  },
  addButtonText: {
    color: COLORS.white,
    ...TYPOGRAPHY.headline,
  },
  requestSection: {
    ...TYPOGRAPHY.subheadline, fontFamily: 'DMSans_600SemiBold', fontWeight: '600', color: COLORS.text,
    marginTop: SPACING.lg,
  },
  sentRequestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
    paddingVertical: SPACING.lg,
    gap: SPACING.md,
  },
  sentRequestImage: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
  },
  sentRequestInfo: {
    flex: 1,
    minWidth: 0,
    gap: SPACING.xs,
  },
  sentRequestMeta: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
  },
  sentRequestStatusText: { ...TYPOGRAPHY.bodySmall, color: COLORS.primary },
  deleteAction: {
    backgroundColor: COLORS.danger,
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    borderRadius: RADIUS.lg,
  },
  deleteActionButton: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  deleteActionText: {
    color: COLORS.white,
    ...TYPOGRAPHY.caption1,
    marginTop: SPACING.xs,
  },
});
