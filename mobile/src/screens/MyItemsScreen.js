import { useContentDimensions as useWindowDimensions } from '../context/MainViewportContext';
import { runWhenIdle } from '../utils/runWhenIdle';
import useNavigationTask from '../hooks/useNavigationTask';
import useTabReselect from '../hooks/useTabReselect';
import { audienceNames, neighborhoodCountLabel, sameNeighborhoods } from '../utils/sharingAudiences';
import { listingIcon } from '../utils/listingPresentation';
import ListingTypeIcon from '../components/ListingTypeIcon';
import WantedDrawing from '../components/WantedDrawing';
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
  ActivityIndicator,
} from 'react-native';
import ShimmerImage from '../components/ShimmerImage';
import ItemPhotoPlaceholder from '../components/ItemPhotoPlaceholder';
import LayeredCard from '../components/LayeredCard';
import { ListingOfferLine } from '../components/ListingOffer';
import SwipeActionsRow from '../components/SwipeActionsRow';
import { Ionicons } from '../components/Icon';
import HeroIcon from '../components/HeroIcon';
import HapticPressable from '../components/HapticPressable';
import SegmentedControl from '../components/SegmentedControl';
import SavedScreen from './SavedScreen';
import WoodlandHeader from '../components/WoodlandHeader';
import BorrowhoodRefreshList from '../components/BorrowhoodRefreshList';
import ActionSheet from '../components/ActionSheet';
import { useError } from '../context/ErrorContext';
import { showPostWarning } from '../components/PostingRules';
import { useAuth } from '../context/AuthContext';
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

// Private offers and legacy sharing settings need review in Edit. Keep quick
// status changes off a row whose availability depends on a current handoff.
function quickAudience(item) {
  if (item.isOwner === false || item.sharingReviewRequired || item.activeExchange || item.detailsUnavailable ||
      item.isBorrowed || (item.activeTransaction && item.activeTransaction.status !== 'pending')) return '';
  const scopes = Array.isArray(item.visibility) ? item.visibility : (item.visibility || '').split(',');
  if (!scopes.every(scope => ['close_friends', 'neighborhood', 'town'].includes(scope))) return '';
  const state = listingAvailability(item).state;
  if (state !== (item.status === 'active' ? 'available' : 'paused')) return '';
  return audienceNames(scopes, neighborhoodCountLabel(item));
}

function rowAccessibility(actions) {
  return {
    accessibilityActions: actions.map(({ label, accessibilityLabel }) => ({ name: label, label: accessibilityLabel })),
    onAccessibilityAction: ({ nativeEvent }) => actions.find(action => action.label === nativeEvent.actionName)?.onPress(),
  };
}

export default function MyItemsScreen({ navigation, route }) {
  const { user } = useAuth();
  return <Inventory key={user?.id} navigation={navigation} user={user} openSaved={route?.params?.openSaved} />;
}

function Inventory({ navigation, user, openSaved }) {
  const tabBarHeight = useContext(BottomTabBarHeightContext) || 0;
  const { width, fontScale } = useWindowDimensions();
  const availableWidth = width;
  const columns = availableWidth >= 700 && fontScale < 1.5 ? (availableWidth >= 1200 ? 3 : 2) : 1;
  const gridWidth = availableWidth;
  const cellWidth = (gridWidth - SPACING.lg * 2 - SPACING.lg * (columns - 1)) / columns;
  const { showError, showToast } = useError();
  const [activeTab, setActiveTab] = useState(openSaved ? 3 : 0);
  useEffect(() => {
    if (openSaved) {
      setActiveTab(3);
      navigation.setParams?.({ openSaved: undefined });
    }
  }, [openSaved, navigation]);
  const compactTabs = width < 408 * (fontScale || 1);
  const [listings, setListings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const pendingRows = useRef(new Set());
  const startTask = useNavigationTask(navigation, activeTab);
  const listRef = useRef(null);
  const itemOffset = useRef(0);
  const wantedOffset = useRef(0);
  const sentOffset = useRef(0);
  const savedOffset = useRef(0);
  const offset = [itemOffset, wantedOffset, sentOffset, savedOffset][activeTab];
  useTabReselect(navigation, animated => {
    if (activeTab === 3) return; // Embedded Saved handles its own list.
    offset.current = 0;
    listRef.current?.scrollToOffset({ offset: 0, animated });
  });

  // An earlier refresh must not undo a confirmed edit to the displayed inventory.
  const inventoryVersion = useRef({ listing: 0, request: 0 });
  const fetchId = useRef(0);
  const exchangeRequest = useRef(null);
  const [exchangeSummary, setExchangeSummary] = useState(null);

  const fetchData = useCallback(async (refreshExchanges = true) => {
    const currentFetch = ++fetchId.current;
    const collection = activeTab === 0 ? 'listing' : 'request';
    const version = inventoryVersion.current[collection];
    setLoadError(false);
    if (activeTab === 3) {
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }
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
        setExchangeSummary({ userId: user?.id, count: tracked?.length,
          needsYou: tracked?.filter(row => row.section === 'needs-you').length });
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
        if (currentFetch !== fetchId.current || version !== inventoryVersion.current[collection]) return;
        setListings(inventory.map(item => ({ ...item,
          activeExchange: activeLendingExchange(item, exchanges || [], user?.id),
          detailsUnavailable: !exchanges && ['borrowed', 'reserved', 'paused'].includes(listingAvailability(item).state),
        })));
      } else if (activeTab === 1) {
        const data = await api.getMyRequests();
        if (currentFetch !== fetchId.current || version !== inventoryVersion.current[collection]) return;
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

  const deleteAction = (item, type) => ({
    label: 'Delete', icon: 'trash', tone: 'danger', accessibilityLabel: `Delete ${item.title}`,
    onPress: () => setConfirmation({ item, type }),
  });

  const runPostAction = async (item, action, type = 'listing') => {
    const key = `${type}:${item.id}`;
    if (pendingRows.current.has(key)) return;
    const isCurrent = startTask();
    pendingRows.current.add(key);
    setBusyIds(new Set(pendingRows.current));
    try {
      if (action === 'delete') {
        if (type === 'listing') {
          await api.deleteListing(item.id);
          setListings(rows => rows.filter(row => row.id !== item.id));
        } else {
          await api.deleteRequest(item.id);
          setRequests(rows => rows.filter(row => row.id !== item.id));
        }
        inventoryVersion.current[type] += 1;
        return;
      }

      if (action === 'renew') {
        await api.renewRequest(item.id);
        inventoryVersion.current.request += 1;
        if (isCurrent()) await fetchData();
        return;
      }

      if (action === 'edit' && type === 'request') {
        // The Wanted summary lacks the category ID needed to preserve the post.
        const request = await api.getRequest(item.id);
        if (!isCurrent()) return;
        if (!request?.isOwner || request.id !== item.id || request.status !== 'open') {
          throw new Error('This Wanted post is no longer available. Refresh your items.');
        }
        navigation.navigate('EditRequest', { request });
        return;
      }

      if (action === 'edit' || action === 'review') {
        // /mine returns a summary without the description or full photo list.
        // Read the current audience before offering to resume a paused post.
        const listing = await api.getListing(item.id);
        if (!isCurrent()) return;
        if (!listing?.isOwner || listing.id !== item.id || !['active', 'paused'].includes(listing.status)) {
          throw new Error('This listing is no longer available. Refresh your items.');
        }
        if (action === 'edit') {
          navigation.navigate('EditListing', { listing });
        } else {
          const audience = quickAudience(listing);
          if (listing.status !== 'paused' || !audience || audience !== quickAudience(item) ||
              !sameNeighborhoods(listing, item)) {
            throw new Error('This listing changed. Open the item to review it before resuming.');
          }
          setConfirmation({ item: listing, type: 'resume', audience });
        }
        return;
      }

      // Only status changes. Never rewrite an audience, fees or exchange data.
      if (action !== 'resume' && action !== 'pause') return;
      const resuming = action === 'resume';
      const status = resuming ? 'active' : 'paused';
      await api.updateListing(item.id, { status });
      inventoryVersion.current.listing += 1;
      setListings(rows => rows.map(row => row.id === item.id
        ? { ...row, status, availabilityStatus: resuming ? undefined : 'paused' } : row));
      if (isCurrent()) {
        showToast(resuming ? 'Listing resumed' : 'Listing paused', 'success', 'light');
        // Only the server can release an old reservation after a return.
        if (resuming && item.isAvailable === false) fetchData();
      }
    } catch (error) {
      if (!isCurrent()) return;
      if ((action === 'renew' || action === 'resume') && showPostWarning(error, showError, {
        action,
        onEdit: () => { if (isCurrent()) runPostAction(item, 'edit', type); },
      })) return;
      showError({ message: error.message || 'Couldn’t update this post. Please try again.' });
    } finally {
      pendingRows.current.delete(key);
      setBusyIds(new Set(pendingRows.current));
    }
  };

  const renderListingItem = ({ item }) => {
    const availability = listingAvailability(item);
    const sharing = listingSharingDetails(item);
    const exchange = lendingDetails(item.activeExchange);
    const busy = busyIds.has(`listing:${item.id}`);
    const paused = item.status === 'paused';
    const actions = [{
      label: 'Edit', icon: 'pencil', tone: 'primary', accessibilityLabel: `Edit ${item.title}`,
      onPress: () => runPostAction(item, 'edit'),
    }];
    if (quickAudience(item)) actions.push({
      label: paused ? 'Resume' : 'Pause', icon: paused ? 'play' : 'pause', tone: 'muted',
      accessibilityLabel: `${paused ? 'Resume' : 'Pause'} ${item.title}`,
      onPress: () => runPostAction(item, paused ? 'review' : 'pause'),
    });
    actions.push(deleteAction(item, 'listing'));
    return (
    <View style={styles.swipeRow}>
      <SwipeActionsRow style={styles.swipeContainer} actions={actions} disabled={busy}>
        <LayeredCard>
          <HapticPressable pressedBackgroundColor={COLORS.cardHover}
            style={styles.card}
            {...rowAccessibility(busy ? [] : actions)}
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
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
              <View style={styles.cardHeading}>
                <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
                <ListingOfferLine listing={item} compact />
              </View>
              <View style={styles.cardFooter}>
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
            {busy ? <ActivityIndicator size="small" color={COLORS.spinner} style={styles.cardIndicator} />
              : <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} style={styles.cardIndicator} />}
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
      </SwipeActionsRow>
    </View>
    );
  };

  const renderRequestItem = ({ item }) => {
    const busy = busyIds.has(`request:${item.id}`);
    const actions = [deleteAction(item, 'request')];
    return (
    <View style={styles.swipeRow}>
      <SwipeActionsRow style={styles.swipeContainer} actions={actions} disabled={busy}>
        <LayeredCard>
          <HapticPressable pressedBackgroundColor={COLORS.cardHover}
            {...rowAccessibility(busy ? [] : actions)}
            accessibilityState={{ busy, disabled: busy }}
            disabled={busy}
            style={[styles.requestCard, item.isExpired && styles.requestCardExpired]}
            onPress={() => navigation.navigate('RequestDetail', { id: item.id })}
            haptic={null}
          >
            <View style={styles.requestContent}>
              <View style={styles.requestHeader}>
                <View style={styles.requestTitleRow}>
                  <View style={styles.requestIconPanel}>
                    <WantedDrawing item={item} size={26} />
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
                {busy ? <ActivityIndicator size="small" color={COLORS.spinner} /> : item.isExpired && item.status === 'open' && (
                  <HapticPressable pressedBackgroundColor={COLORS.cardHover}
                    style={styles.renewButton}
                    accessibilityRole="button"
                    accessibilityLabel={`Renew ${item.title}`}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      runPostAction(item, 'renew', 'request');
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
      </SwipeActionsRow>
    </View>
    );
  };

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
      <WoodlandHeader title="My items" backgroundColor={COLORS.surface} style={styles.header}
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
            segments={compactTabs
              ? ['Items', { label: 'Wanted', accessibilityLabel: 'Wanted posts' }, { label: 'Sent', accessibilityLabel: 'Requests sent' }, 'Saved']
              : ['Items', 'Wanted posts', 'Requests sent', { label: 'Saved', icon: 'heart', color: COLORS.savedOutline, fillColor: COLORS.saved }]}
            selectedIndex={activeTab}
            onIndexChange={setActiveTab}
          />
        </ScrollView>
      </WoodlandHeader>

      {activeTab === 3 ? <SavedScreen navigation={navigation} embedded savedOffsetRef={savedOffset} /> : <>
      {!!loadError && <View style={{ padding: 16, backgroundColor: COLORS.primaryMuted }}><Text accessibilityRole="alert" style={{ color: COLORS.text }}>{loadError}</Text><HapticPressable pressedBackgroundColor={COLORS.cardHover} accessibilityRole="button" onPress={fetchData} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ ...TYPOGRAPHY.button, color: COLORS.primary }}>Try again</Text></HapticPressable></View>}

      <BorrowhoodRefreshList
        ref={listRef}
        savedOffsetRef={offset}
        restoreReady={!isLoading || visibleItems.length > 0}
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
        ListHeaderComponent={<ExchangeOverviewLink testID="MyItems.exchanges"
          needsYou={exchangeSummary?.userId === user?.id ? exchangeSummary?.needsYou : undefined}
          count={exchangeSummary?.userId === user?.id ? exchangeSummary?.count : undefined} onPress={() => navigation.navigate('Exchanges')} />}
      />
      </>}
      <ActionSheet
        isVisible={!!confirmation}
        onClose={() => setConfirmation(null)}
        variant="confirmation"
        title={confirmation?.type === 'resume' ? 'Resume this listing?' : 'Delete this post?'}
        message={confirmation?.type === 'resume'
          ? `“${confirmation.item.title}” will be visible again to ${confirmation.audience}.`
          : confirmation ? `“${confirmation.item.title}” will be removed. This can’t be undone.` : ''}
        actions={confirmation?.type === 'resume' ? [
          { label: 'Keep paused', onPress: () => setConfirmation(null) },
          { label: 'Resume listing', primary: true, onPress: () => runPostAction(confirmation.item, 'resume') },
        ] : [
          { label: 'Keep post', onPress: () => setConfirmation(null) },
          {
            label: 'Delete post',
            destructive: true,
            onPress: () => confirmation && runPostAction(confirmation.item, 'delete', confirmation.type),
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
  cardIndicator: { alignSelf: 'center', marginRight: SPACING.md },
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
  cardHeading: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between',
    columnGap: SPACING.sm, rowGap: SPACING.xs,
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
});
