import { useTopReservedSpace } from '../context/ReservedRegionsContext';
import { useContentDimensions as useWindowDimensions } from '../context/MainViewportContext';
import { runWhenIdle } from '../utils/runWhenIdle';
import useReduceMotion from '../hooks/useReduceMotion';
import { listingIcon } from '../utils/listingPresentation';
import { listingAvailability } from '../utils/listingAvailability';
import ActionButton from '../components/ActionButton';
import FeedEmptyState from '../components/FeedEmptyState';
import { requestPresentation } from '../utils/requestPresentation';
import WantedDrawing from '../components/WantedDrawing';
import ListingOffer from '../components/ListingOffer';
import LayeredCard from '../components/LayeredCard';
import { useState, useEffect, useLayoutEffect, useCallback, useRef, useContext } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { FeedSeenContext, FeedUpdateContext } from '../hooks/useInboxBadges';
import * as Notifications from 'expo-notifications';
import { randomUUID } from 'expo-crypto';
import { Image } from 'expo-image';
import BorrowhoodRefreshList from '../components/BorrowhoodRefreshList';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  Animated,
  ActivityIndicator,
  AppState,
  Platform,
} from 'react-native';
import { Ionicons } from '../components/Icon';
import FeedFilterSheet from '../components/FeedFilterSheet';
import VerifiedBadge from '../components/VerifiedBadge';
import NeighborRankBadge from '../components/NeighborRankBadge';
import RankInfoSheet from '../components/RankInfoSheet';
import { memberReputation } from '../utils/reputation';
import { takeWelcomeNeighborhood } from '../utils/welcomeNeighborhood';
import { subscribeListingChanges, subscribeWantedChanges } from '../utils/postUpdates';
import { nextHomeAction } from '../utils/homeAction';
import { trackedExchanges } from '../utils/exchangeTracking';
import useSavedListings from '../hooks/useSavedListings';
import Reanimated from 'react-native-reanimated';
import useTabUnderline from '../hooks/useTabUnderline';
import useFeedHeader from '../hooks/useFeedHeader';
import { useError } from '../context/ErrorContext';
import HeroIcon from '../components/HeroIcon';
import HapticPressable from '../components/HapticPressable';
import SearchBar from '../components/SearchBar';
import ActionSheet from '../components/ActionSheet';
import WoodlandHeader from '../components/WoodlandHeader';
import { SkeletonCard } from '../components/SkeletonLoader';
import ShimmerImage from '../components/ShimmerImage';
import { useAuth } from '../context/AuthContext';
import { haptics } from '../utils/haptics';
import api from '../services/api';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, SHADOWS, TYPOGRAPHY } from '../utils/config';
import { ENABLE_PAID_TIERS } from '../utils/config';


const FILTER_OPTIONS = [
  { key: 'all', label: 'All' },
  { key: 'listings', label: 'Borrow' },
  { key: 'giveaway', label: 'Giveaways' },
  { key: 'sell', label: 'For sale' },
  { key: 'requests', label: 'Wanted' },
];

// Feed surfaces follow the shared app theme.
const FEED = {
  bg: COLORS.surface, card: COLORS.card, cardBorder: COLORS.borderLight,
  body: COLORS.textSecondary, meta: COLORS.textMuted,
  thread: COLORS.gray[50], threadDeep: COLORS.surfaceElevated,
};

const isPreview = item => item?.ownerMasked || item?.previewOnly;
const LISTING_TABS = { listings: 'lend', giveaway: 'giveaway', sell: 'sell' };

// Start at the same inset as listing photos and let the next card peek out
// to the screen edge. Favor readable text over a fixed count at larger sizes.
function wantedLayout(width, fontScale, count) {
  const inset = SPACING.lg;
  const gap = SPACING.sm;
  const available = width - inset;
  const minWidth = 128 * Math.max(1, fontScale);
  const slots = Math.max(1, Math.floor((available + gap / 2) / (minWidth + gap) - 0.5));
  const fullCards = Math.min(slots, Math.max(2, Math.floor(available / 180)));
  const fits = count <= fullCards;
  const cardWidth = fits
    ? (available - inset - gap * (count - 1)) / count
    : Math.min(width - 2 * inset, Math.max(minWidth, (available - gap * fullCards) / (fullCards + 0.5)));
  const stride = cardWidth + gap;
  const end = count * stride - gap + 2 * inset - width;
  // The final stop is usually shorter than a full swipe. Align its trailing
  // edge to the same inset so the last request is completely visible.
  const offsets = Array.from({ length: count }, (_, index) => index * stride).filter(x => x < end - 1);
  return { cardWidth, offsets: fits ? [] : [...offsets, end] };
}

// Only dedicated tabs include your own posts. A free loan is not a giveaway.
// Older servers may omit isOwner or include unavailable posts.
function visibleOnHome(items, userId, type) {
  const visible = [];
  const listingType = LISTING_TABS[type];
  for (const item of items) {
    const authorId = item.user?.id ?? item.owner?.id ?? item.requester?.id ?? item.ownerId ?? item.userId;
    if (item.isOwner || (userId && authorId === userId)) {
      if (isPreview(item)) continue;
      const openRequest = type === 'requests' && item.type === 'request' &&
        !item.isExpired && (!item.status || item.status === 'open');
      const sharedListing = listingType && item.type === 'listing' && (item.listingType || 'lend') === listingType &&
        (!item.status || item.status === 'active') && !item.sharingReviewRequired &&
        !String(item.visibility).split(',').includes('private') && listingAvailability(item).available;
      if (openRequest || sharedListing) visible.push({ ...item, isOwner: true });
    } else if (item.type !== 'listing' || listingAvailability(item).available) {
      visible.push(item);
    }
  }
  return visible;
}

// Mounted only for an empty, unfiltered Home. An empty feed alone doesn't
// tell us whether this person already belongs to a neighborhood.
function EmptyFeedSharingHint({ navigation, refreshing, onJoined }) {
  const focused = useIsFocused();
  const [showJoin, setShowJoin] = useState(false);
  const openedJoin = useRef(false);

  useEffect(() => {
    if (!focused || refreshing) return;
    let active = true;
    const checkConnections = async () => {
      setShowJoin(false);
      try {
        const groups = await api.getCommunities({ member: true });
        if (!active || !Array.isArray(groups)) return;
        if (groups.length) {
          // Only a confirmed join from here should replace the empty feed.
          if (openedJoin.current) onJoined();
          openedJoin.current = false;
          return;
        }
        openedJoin.current = false;
        const friends = await api.getFriends();
        if (active && Array.isArray(friends) && !friends.length) setShowJoin(true);
      } catch {
        // Keep posting available when we can't confirm membership.
      }
    };
    checkConnections();
    return () => { active = false; };
  }, [focused, refreshing, onJoined]);

  if (!showJoin || !focused) return <Text style={styles.welcomePrivacy}>You choose who sees each post.</Text>;
  return <>
    <Text style={styles.welcomePrivacy}>Join a neighborhood to see posts shared only with members.</Text>
    <HapticPressable accessibilityRole="button" style={styles.emptyLink}
      onPress={() => { openedJoin.current = true; navigation.navigate('JoinCommunity'); }}>
      <Text style={styles.emptyLinkText}>Find a neighborhood</Text>
    </HapticPressable>
  </>;
}

export default function FeedScreen({ navigation, route }) {
  const reduceMotion = useReduceMotion();
  const hasNewFeed = useContext(FeedUpdateContext);
  const markFeedSeen = useContext(FeedSeenContext);
  const reservedBottom = useTopReservedSpace();
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const { user, refreshUser } = useAuth();
  const { showToast, showError } = useError();
  const saved = useSavedListings(navigation, user?.id, { showToast, showError });
  const [welcome, setWelcome] = useState(null);
  useEffect(() => {
    const joined = takeWelcomeNeighborhood(user?.id);
    if (joined) setWelcome({ ...joined, userId: user.id });
  }, [user?.id]);
  const [feed, setFeed] = useState([]);
  const [wantedBatch, setWantedBatch] = useState(null);
  const { width, height, fontScale } = useWindowDimensions();
  // The list starts below the header's reserved system area and can use the full window.
  const availableWidth = width;
  const columns = availableWidth >= 700 && fontScale < 1.5 ? (availableWidth >= 1200 ? 3 : 2) : 1;
  const feedWidth = availableWidth;
  const tileWidth = (feedWidth - SPACING.lg * 2 - SPACING.lg * (columns - 1)) / columns;
  // Let ordinary phone photos fill the card at their native ratio. Bound very
  // tall uploads and keep multi-column rows aligned on larger screens.
  const minPhotoRatio = Math.min(1.45, Math.max(columns === 1 ? 3 / 4 : 1, tileWidth / (height * 0.7)));
  const photoRange = { min: minPhotoRatio, max: columns === 1 ? 2 : minPhotoRatio };
  const requestTileWidth = columns > 1 ? tileWidth : Math.max(0, Math.min(feedWidth - SPACING.lg * 2, 360));
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [search, setSearch] = useState('');
  const [loadedSearch, setLoadedSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const feedHeader = useFeedHeader({ pinned: searchFocused || reduceMotion || reservedBottom > 0, columns });
  const [activeFilters, setActiveFilters] = useState([]);
  const postType = activeFilters[0] || 'all';
  const underline = useTabUnderline(postType, reduceMotion, 28);
  const consumedBrowse = useRef(route?.params?.browseItems);
  const [neighborhood, setNeighborhood] = useState(route?.params?.neighborhoodItems || null);
  const consumedNeighborhood = useRef(null);
  const [visibilityFilters, setVisibilityFilters] = useState(route?.params?.neighborhoodItems ? ['neighborhood'] : []);
  const [categories, setCategories] = useState([]);
  const [categoryFilters, setCategoryFilters] = useState([]);
  const [showActionSheet, setShowActionSheet] = useState(false);
  const [activeDisputes, setActiveDisputes] = useState([]);
  const [activeExchanges, setActiveExchanges] = useState([]);
  const [showFiltersSheet, setShowFiltersSheet] = useState(false);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [selectedRank, setSelectedRank] = useState(null);
  const listRef = useRef(null);
  const [focusedItemId, setFocusedItemId] = useState(null);


  const [feedError, setFeedError] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const feedRequest = useRef(0);
  const feedInFlight = useRef(false);
  const pendingSearch = useRef(null);
  const previousSearch = useRef(search);
  const filtersInitialized = useRef(false);
  const feedSession = useRef(null);
  const impressions = useRef(new Set());
  // Explicit browsing opens the default All feed even if Home last showed Wanted.
  // Consume each request once; ordinary returns preserve feed order and position.
  useLayoutEffect(() => {
    const request = route?.params?.browseItems;
    if (!request || request === consumedBrowse.current) return;
    consumedBrowse.current = request;
    feedRequest.current += 1;
    setFeed([]); setWantedBatch(null);
    setActiveFilters([]);
    setNeighborhood(null);
    setVisibilityFilters([]); setCategoryFilters([]);
    previousSearch.current = ''; setSearch('');
    setShowFiltersSheet(false);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [route?.params?.browseItems]);

  useLayoutEffect(() => {
    const selection = route?.params?.neighborhoodItems;
    if (!selection?.id || selection.requestId === consumedNeighborhood.current) return;
    consumedNeighborhood.current = selection.requestId;
    feedRequest.current += 1;
    setFeed([]); setWantedBatch(null);
    setNeighborhood(selection);
    setActiveFilters([]); setVisibilityFilters(['neighborhood']); setCategoryFilters([]);
    previousSearch.current = ''; setSearch('');
    setShowFiltersSheet(false);
    navigation.setParams?.({ neighborhoodItems: undefined, browseItems: undefined });
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [route?.params?.neighborhoodItems, navigation]);

  const wantedView = useRef({ inFeed: false, ids: new Set() });
  const recordSeen = useCallback(items => {
    const events = [];
    for (const item of items) {
      const key = `${item.type}:${item.id}`;
      if (item.isOwner || !['listing', 'request'].includes(item.type) || impressions.current.has(key)) continue;
      impressions.current.add(key);
      events.push({ id: item.id, type: item.type, event: 'seen' });
    }
    if (events.length) api.recordFeedEvents(events.slice(0, 30)).catch(() => {});
  }, []);
  // A nested list can report visible cards while its entire row is offscreen.
  // Count a request only when both the row and the card have come into view.
  const onFeedViewable = useCallback(({ viewableItems }) => {
    const visible = [];
    wantedView.current.inFeed = false;
    for (const { item, isViewable } of viewableItems) {
      if (!isViewable) continue;
      if (item.type !== 'request-summary') visible.push(item);
      else {
        wantedView.current.inFeed = true;
        visible.push(...item.requests.filter(request => item.requests.length <= 2 || wantedView.current.ids.has(request.id)));
      }
    }
    recordSeen(visible);
  }, [recordSeen]);
  const onWantedViewable = useCallback(({ viewableItems }) => {
    const visible = viewableItems.filter(entry => entry.isViewable).map(entry => entry.item);
    wantedView.current.ids = new Set(visible.map(item => item.id));
    // Tablet summaries live in ListHeaderComponent, outside the vertical rows.
    if (columns > 1 || wantedView.current.inFeed) recordSeen(visible);
  }, [columns, recordSeen]);
  const openFeedItem = item => {
    if (!item.isOwner) api.recordFeedEvents([{ id: item.id, type: item.type, event: 'click' }]).catch(() => {});
    navigation.navigate(item.type === 'request' ? 'RequestDetail' : 'ListingDetail', { id: item.id });
  };
  const extraFilterCount = visibilityFilters.length + categoryFilters.length;
  const unfiltered = postType === 'all' && !extraFilterCount && !neighborhood && !search.trim();
  const showUpdates = unfiltered && hasNewFeed && loadedSearch === '' && !isFetching && !feedError && !searchFocused;
  const showWelcome = unfiltered && !!welcome && welcome.userId === user?.id;
  const fetchFeed = useCallback(async (pageNum = 1, append = false, { resetScroll = true } = {}) => {
    if (append && feedInFlight.current) return;
    clearTimeout(pendingSearch.current);
    feedInFlight.current = true;
    const requestId = ++feedRequest.current;
    setIsFetching(true);
    setIsLoadingMore(append);
    try {
      if (pageNum === 1 || !feedSession.current) feedSession.current = randomUUID();
      const params = { layout: 'sections', page: pageNum, limit: 20, session: feedSession.current };
      if (search.trim()) params.search = search.trim();
      if (activeFilters.length > 0) params.type = activeFilters.join(',');
      if (neighborhood) {
        params.communityId = neighborhood.id;
        if (!params.type) params.type = 'listings,giveaway,sell';
      }
      if (visibilityFilters.length > 0) params.visibility = visibilityFilters.join(',');
      if (categoryFilters.length > 0) params.categoryId = categoryFilters.join(',');

      let data, nextItems, resolvedPage = pageNum;
      let nextRequests = [];
      // Consume empty/hidden pages from older servers, with a bounded retry.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        data = await api.getFeed({ ...params, page: resolvedPage });
        if (requestId !== feedRequest.current) return;
        if (data.requests) nextRequests = data.requests;
        nextItems = visibleOnHome(data.items || [], user?.id, params.type);
        resolvedPage = Math.max(resolvedPage, Number(data.page) || resolvedPage);
        if (nextItems.length || !data.hasMore || attempt === 2) break;
        resolvedPage += 1;
      }

      if (!append) {
        // A fresh session replaces a paginated list. Reset its offset before
        // shortening it, except during native pull-to-refresh: the list is
        // already at the top and must finish its own settling animation.
        if (resetScroll) listRef.current?.scrollToOffset({ offset: 0, animated: false });
        // Reset both viewports with the new batch, never during a failed refresh.
        impressions.current.clear();
        wantedView.current = { inFeed: false, ids: new Set() };
        setWantedBatch({ session: params.session, cards: visibleOnHome(nextRequests, user?.id) });
      }
      if (append) {
        setFeed(prev => [...prev, ...nextItems.filter(item => !prev.some(existing => existing.id === item.id && existing.type === item.type))]);
      } else {
        setFeed(nextItems);
      }
      setHasMore(!!data.hasMore);
      setFeedError(false);
      setPage(resolvedPage);
      if (pageNum === 1 && !params.search && !params.type && !params.visibility && !params.categoryId && !params.communityId &&
          navigation.isFocused?.() && (AppState.currentState == null || AppState.currentState === 'active')) {
        markFeedSeen(data.latestPostAt);
      }
    } catch (error) {
      if (requestId !== feedRequest.current) return;
      if (error.status === 401 || error.status === 403) {
        setFeed([]); setWantedBatch(null); setHasMore(false);
      }
      setFeedError(!append ? 'first' : error.status === 409 ? 'refresh' : 'more');
    } finally {
      if (requestId !== feedRequest.current) return;
      feedInFlight.current = false;
      if (!append) setLoadedSearch(search.trim());
      setIsFetching(false);
      setIsInitialLoad(false);
      setIsRefreshing(false);
      setIsLoadingMore(false);
    }
  }, [search, activeFilters, visibilityFilters, categoryFilters, neighborhood, navigation, markFeedSeen, user?.id]);

  // Returning from the composer or an edit keeps the same filters. Refresh
  // only when a change was committed, so ordinary back navigation stays put.
  useEffect(() => {
    if (postType === 'requests') return subscribeWantedChanges(() => fetchFeed());
    const listingType = LISTING_TABS[postType];
    if (listingType) return subscribeListingChanges(changedType => {
      // Edits and removals only return a success flag.
      if (!changedType || changedType === listingType) fetchFeed();
    });
  }, [postType, fetchFeed]);

  useEffect(() => {
    fetchFeed();
    // Fetch categories
    const loadCategories = async () => {
      try {
        const cats = await api.getCategories();
        setCategories(cats || []);
      } catch (e) {
        console.log('Failed to fetch categories:', e);
      }
    };
    loadCategories();
    fetchActiveDisputes();
    fetchBannerData();
  }, []);

  // Never show pages or Wanted cards under a different tab, query or audience.
  // Invalidate outstanding work before the search debounce, including appends.
  const criteria = JSON.stringify([user?.id, postType, search.trim(), neighborhood?.id, visibilityFilters, categoryFilters]);
  useLayoutEffect(() => {
    if (!filtersInitialized.current) return;
    feedRequest.current += 1;
    feedInFlight.current = false;
    setFeed([]); setWantedBatch(null); setHasMore(false); setPage(1);
    setFeedError(false); setLoadedSearch(null);
    setIsLoadingMore(false); setIsRefreshing(false);
  }, [criteria]);

  useLayoutEffect(() => {
    if (!filtersInitialized.current) { filtersInitialized.current = true; return; }
    previousSearch.current = search;
    fetchFeed(1, false);
  }, [activeFilters, visibilityFilters, categoryFilters, neighborhood, user?.id]);

  useEffect(() => {
    if (previousSearch.current === search) return;
    previousSearch.current = search;
    pendingSearch.current = setTimeout(() => fetchFeed(1, false), 350);
    return () => clearTimeout(pendingSearch.current);
  }, [search]);

  const fetchActiveDisputes = useCallback(async () => {
    try {
      const data = await api.getDisputes();
      const disputes = data?.disputes || data || [];
      const active = disputes.filter(d =>
        ['awaitingResponse', 'counterPending', 'underReview'].includes(d.status)
      );
      setActiveDisputes(active);
    } catch (e) {
      // Keep current state on error
    }
  }, []);

  const fetchBannerData = useCallback(async () => {
    try {
      const data = await api.getTransactions();
      setActiveExchanges(data?.transactions || data || []);
    } catch (_) {
      // Retain the last confirmed action while offline.
    }
  }, [user?.id]);

  useEffect(() => {
    let pending;
    const unsubscribe = navigation.addListener('focus', () => {
      if (isInitialLoad) return;
      // Returning from a post keeps the loaded pages, ranking session, and
      // scroll position. Only the independent account/exchange notices refresh.
      pending?.cancel?.();
      pending = runWhenIdle(() => {
        fetchActiveDisputes();
        fetchBannerData();
      });
    });
    return () => { unsubscribe(); pending?.cancel?.(); };
  }, [navigation, isInitialLoad, fetchActiveDisputes, fetchBannerData]);

  useEffect(() => {
    const refreshVisibleStatus = () => {
      if (!navigation.isFocused?.()) return;
      fetchActiveDisputes();
      fetchBannerData();
    };
    // The Home dot announces new posts; they enter this feed on manual refresh.
    const received = Notifications.addNotificationReceivedListener(refreshVisibleStatus);
    let previousState = AppState.currentState;
    const resumed = AppState.addEventListener('change', nextState => {
      if (nextState === 'active' && previousState !== 'active') refreshVisibleStatus();
      previousState = nextState;
    });
    return () => { received.remove(); resumed.remove(); };
  }, [navigation, fetchBannerData, fetchActiveDisputes]);

  useEffect(() => navigation.addListener('tabPress', () => {
    if (!navigation.isFocused?.()) return;
    listRef.current?.scrollToOffset({ offset: 0, animated: !reduceMotion });
    fetchActiveDisputes();
    fetchBannerData();
  }), [navigation, fetchBannerData, fetchActiveDisputes, reduceMotion]);

  const onRefresh = () => {
    setIsRefreshing(true);
    saved.refresh();
    fetchFeed(1, false, { resetScroll: false });
    refreshUser(); // Refresh user data on manual pull-to-refresh
    fetchActiveDisputes();
    fetchBannerData();
  };

  const now = new Date();
  const exchanges = trackedExchanges(activeExchanges, user?.id, now, activeDisputes);
  const firstExchange = exchanges[0];
  const featuredExchange = nextHomeAction(activeExchanges, activeDisputes, user?.id, now) || (firstExchange && {
    title: firstExchange.title,
    label: firstExchange.status,
    icon: listingIcon(firstExchange.transaction),
    destination: firstExchange.destination,
  });

  const onEndReached = () => {
    if (!feedInFlight.current && !feedError && hasMore) {
      fetchFeed(page + 1, true);
    }
  };

  const handleSearch = () => {
    fetchFeed(1, false);
  };

  const clearSearchAndFilters = () => {
    // The type tabs are navigation. Keep the member on the current tab.
    previousSearch.current = '';
    setSearch('');
    setVisibilityFilters([]);
    setCategoryFilters([]);
    setNeighborhood(null);
  };

  const formatTimeAgo = (dateString) => {
    const date = new Date(dateString);
    if (!dateString || Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const handleRenewRequest = useCallback(async (requestId) => {
    try {
      await api.renewRequest(requestId);
      haptics.success();
      fetchFeed(1, false);
    } catch (error) {
      haptics.error();
    }
  }, [fetchFeed]);

  const openComposer = (name, params) => {
    if (neighborhood?.id) return navigation.navigate(name, { ...params, initialCommunityId: neighborhood.id });
    return params ? navigation.navigate(name, params) : navigation.navigate(name);
  };

  const createActions = [
    {
      label: 'List an Item',
      testID: 'Feed.create.listing',
      icon: <Ionicons name="basket" size={22}  />,
      onPress: () => openComposer('CreateListing'),
    },
    {
      label: 'Post in Wanted',
      testID: 'Feed.create.request',
      icon: <Ionicons name="request-note" size={22}  />,
      onPress: () => openComposer('CreateRequest'),
    },
  ];

  const renderAuthor = (item, { compact = false, showTime = true } = {}) => {
    const time = showTime && formatTimeAgo(item.createdAt);
    if (isPreview(item)) return (
      <View style={[styles.tileFooterRow, compact && styles.ribbonAuthor]}>
        <Ionicons name="lock-closed-outline" size={16} color={COLORS.textSecondary} illustrated={false} />
        <Text style={styles.tileFooterText}>{item.type === 'request' ? 'Wanted · Identity hidden' : 'Town listing · Identity hidden'}</Text>
        {!!time && <Text maxFontSizeMultiplier={1.4} style={styles.tileTimeText}>{time}</Text>}
      </View>
    );
    const author = item.user || {};
    const reputation = memberReputation(author);
    const name = `${author.firstName || 'Neighbor'}${author.lastName ? ` ${author.lastName.charAt(0)}.` : ''}`;
    const initials = `${name.charAt(0)}${author.lastName?.charAt(0) || ''}`.toUpperCase();
    const inlineTime = !!time && tileWidth >= 340 && fontScale <= 1.1 && !reputation?.rank;
    return (
      <View style={[styles.tileFooterRow, compact && styles.ribbonAuthor]}>
        {author.profilePhotoUrl
          ? <ShimmerImage source={{ uri: author.profilePhotoUrl }} placeholderIcon="person" style={styles.sellerAvatar} />
          : <View style={[styles.sellerAvatar, styles.avatarFallback]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text maxFontSizeMultiplier={1.4} style={styles.avatarInitial}>{initials}</Text>
            </View>}
        <View style={styles.authorNameAndBadge}>
          <View style={[styles.byline, inlineTime && styles.inlineByline]}>
            <Text style={styles.tileFooterText} numberOfLines={1}>{item.isOwner ? 'Your post' : name}</Text>
            {!!time && <Text maxFontSizeMultiplier={1.4} style={styles.tileTimeText}>{inlineTime ? `· ${time}` : time}</Text>}
          </View>
          {author.isVerified === true && <VerifiedBadge size={16} interactive />}
          <NeighborRankBadge rank={reputation?.rank} onPress={() => setSelectedRank(reputation)} />
        </View>
      </View>
    );
  };

  // Keep the discussion entry attached to its post without fetching every
  // thread during scrolling. Opening it uses the existing permission checks.
  const renderPublicReplies = (item, { compact = false } = {}) => {
    if (isPreview(item)) return null;
    const count = item.commentCount;
    const description = Number.isInteger(count) ? `${count} ${count === 1 ? 'comment' : 'comments'}` : 'Comments';
    return (
      <HapticPressable
        testID={`Feed.replies.${item.type}.${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={`Comments on ${item.title}`}
        accessibilityValue={Number.isInteger(count) ? { text: description } : undefined}
        onPress={() => navigation.navigate('ListingDiscussion', item.type === 'request'
          ? { requestId: item.id }
          : { listingId: item.id })}
        scaleDown={1}
        style={[styles.publicReplies, compact && styles.ribbonReplies]}
      >
        <Ionicons name="chatbubbles-outline" size={20} illustrated={false} color={COLORS.primary} />
        <Text maxFontSizeMultiplier={1.4} style={[styles.publicRepliesText, compact && styles.ribbonRepliesText]}>
          {compact && Number.isInteger(count) ? count : description}
        </Text>
        {!compact && <Text maxFontSizeMultiplier={1.4} style={styles.publicRepliesAction}>View</Text>}
      </HapticPressable>
    );
  };

  const renderListingItem = item => (
    <View style={styles.listingTile}>
      <HapticPressable onPress={() => openFeedItem(item)} haptic={null} scaleDown={item.photoUrl ? 0.97 : 1} style={styles.listingLink} testID="FeedCard">
        <View style={[styles.tileThumb, !item.photoUrl && { aspectRatio: columns === 1 ? 1.45 : minPhotoRatio }]} testID={`Feed.photo.${item.id}`}>
          <ShimmerImage category={item.category} title={item.title} source={item.photoUrl ? { uri: item.photoUrl } : null}
            placeholderIcon={listingIcon(item)} contentFit="contain" aspectRatioRange={photoRange}
            style={item.photoUrl ? styles.tileThumbImage : StyleSheet.absoluteFill}
            sharedTransitionTag={`listing-photo-${item.id}`} />
          {!isPreview(item) && !item.isOwner && (
            <HapticPressable
              testID={`Feed.save.${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={saved.status === 'error' ? `Retry saved status for ${item.title}` : saved.status === 'loading' ? `Checking saved status for ${item.title}` : `${saved.savedIds.has(item.id) ? 'Unsave' : 'Save'} ${item.title}`}
              accessibilityState={{ selected: saved.status === 'ready' && saved.savedIds.has(item.id), disabled: saved.status === 'loading' || saved.pendingIds.has(item.id), busy: saved.status === 'loading' || saved.pendingIds.has(item.id) }}
              disabled={saved.status === 'loading' || saved.pendingIds.has(item.id)}
              onPress={event => { event?.stopPropagation?.(); saved.toggle(item.id); }}
              style={[styles.tileSaveButton, saved.pendingIds.has(item.id) && styles.pendingHeart]}
              scaleDown={0.93}
            >
              <Ionicons name={saved.status === 'error' ? 'refresh' : saved.savedIds.has(item.id) ? 'heart' : 'heart-outline'}
                size={24} illustrated={false} color={saved.status === 'ready' && saved.savedIds.has(item.id) ? COLORS.saved : COLORS.primary} />
            </HapticPressable>
          )}
        </View>
        <View style={styles.listingHeading}>
          <Text style={styles.listingTitle} numberOfLines={2}>{item.title}</Text>
          <ListingOffer listing={item} plain inline />
        </View>
      </HapticPressable>
      <View style={styles.listingFooter}>
        <HapticPressable style={styles.ribbonAuthorButton} accessible={false} onPress={() => openFeedItem(item)}>
          {renderAuthor(item, { compact: true })}
        </HapticPressable>
        {renderPublicReplies(item, { compact: true })}
      </View>
    </View>
  );

  const renderSeeAll = () => (
    <HapticPressable accessibilityRole="button" accessibilityLabel="See all Wanted posts"
      style={styles.seeAll} haptic="selection" onPress={() => setActiveFilters(['requests'])}>
      <Text style={styles.seeAllText}>See all</Text>
      <Ionicons name="chevron-forward" size={16} color={COLORS.primary} />
    </HapticPressable>
  );

  const renderRequestSummary = requests => {
    const layout = requests.length > 2 ? wantedLayout(feedWidth, fontScale, requests.length) : null;
    const stacked = !layout && (feedWidth - SPACING.lg * 2 - SPACING.sm) / 2 < 132 * fontScale;
    const renderCard = item => {
      const masked = isPreview(item);
      const author = masked ? 'Identity hidden' : item.user?.firstName || 'Neighbor';
      const time = !masked && formatTimeAgo(item.createdAt);
      return (
        <HapticPressable key={item.id} style={[styles.wantedLink, layout ? { width: layout.cardWidth } : !stacked && styles.wantedColumn]}
          pressedBackgroundColor={COLORS.cardHover} testID={`Feed.request.${item.id}`}
          accessibilityLabel={`Wanted: ${item.title}`} accessibilityValue={{ text: [author, time].filter(Boolean).join(', ') }}
          onPress={() => openFeedItem(item)}>
          <WantedDrawing item={item} categories={categories} size={layout ? 30 : 36} />
          <View style={styles.wantedCopy}>
            <Text style={styles.wantedTitle} numberOfLines={2}>{item.title}</Text>
            <Text style={styles.wantedByline} numberOfLines={masked ? 2 : 1}>
              {author}{time ? ` · ${time.replace(/ ago$/, '')}` : ''}
            </Text>
          </View>
        </HapticPressable>
      );
    };
    return (
      <View style={styles.wantedSummary}>
        <View style={styles.wantedHeader}>
          <Text accessibilityRole="header" style={styles.wantedHeading}>Wanted nearby</Text>
          {requests.length > 1 && renderSeeAll()}
        </View>
        {layout ? (
          <FlatList horizontal testID="Feed.wantedCards" data={requests}
            keyExtractor={item => item.id} renderItem={({ item }) => renderCard(item)}
            style={styles.wantedScroller} contentContainerStyle={styles.wantedContent}
            scrollEnabled={layout.offsets.length > 0} showsHorizontalScrollIndicator={false}
            directionalLockEnabled nestedScrollEnabled keyboardShouldPersistTaps="handled"
            snapToOffsets={layout.offsets.length ? layout.offsets : undefined} decelerationRate="fast" scrollsToTop={false}
            onViewableItemsChanged={onWantedViewable}
            viewabilityConfig={{ itemVisiblePercentThreshold: 60, minimumViewTime: 800 }}
          />
        ) : (
          <View testID="Feed.wantedCards" style={[styles.wantedCards, stacked && styles.stackedCards]}>
            {requests.map(renderCard)}
          </View>
        )}
      </View>
    );
  };

  const renderRibbonRequest = item => (
    <LayeredCard radius={RADIUS.xl} style={{ marginBottom: SPACING.sm }}>
      <View style={[styles.tile, styles.requestTile, { height: 152 * Math.max(1, fontScale || 1) }]} testID={`Feed.ribbon.card.${item.id}`}>
        <HapticPressable onPress={() => openFeedItem(item)} haptic={null} scaleDown={item.photoUrl ? 0.97 : 1}
          style={[styles.tile, styles.ribbonContent]} testID={`Feed.request.${item.id}`}>
          <View style={styles.ribbonCopy}>
            <View style={styles.ribbonLabel}>
              <WantedDrawing item={item} categories={categories} size={24} />
              <Text maxFontSizeMultiplier={1.4} style={styles.ribbonLabelText}>{requestPresentation(item.requestType).label}</Text>
              <Text maxFontSizeMultiplier={1.4} style={styles.tileTimeText}>{formatTimeAgo(item.createdAt)}</Text>
            </View>
            <Text maxFontSizeMultiplier={1.4} style={styles.ribbonTitle} numberOfLines={2}>{item.title}</Text>
          </View>
          {!!item.photoUrl && <ShimmerImage category={item.category} title={item.title} source={{ uri: item.photoUrl }} accessibilityLabel="Wanted item photo"
            contentFit="contain" style={styles.ribbonPhoto} />}
        </HapticPressable>
        <View style={styles.ribbonFooter}>
          <HapticPressable onPress={() => openFeedItem(item)} haptic={null} scaleDown={1}
            style={styles.ribbonAuthorButton} accessibilityLabel={`View wanted post: ${item.title}`}>
            {renderAuthor(item, { compact: true, showTime: false })}
          </HapticPressable>
          {renderPublicReplies(item, { compact: true })}
        </View>
      </View>
    </LayeredCard>
  );

  const renderRequestItem = item => (
    <LayeredCard style={styles.tileShadow} radius={RADIUS.xl}>
      <View style={[styles.tile, styles.requestTile]}>
        <HapticPressable onPress={() => openFeedItem(item)} haptic={null} scaleDown={item.photoUrl ? 0.97 : 1} style={styles.tile} testID={`Feed.request.${item.id}`}>
          <View style={styles.tileContent}>
            <View style={styles.requestLabel}>
              <View style={styles.requestIcon}><WantedDrawing item={item} categories={categories} /></View>
              <Text maxFontSizeMultiplier={1.4} style={styles.requestLabelText}>{requestPresentation(item.requestType).label}</Text>
            </View>
            <Text style={[styles.tileTitle, styles.requestTitle]} numberOfLines={2}>{item.title}</Text>
            {!!item.photoUrl && <ShimmerImage category={item.category} title={item.title} source={{ uri: item.photoUrl }} accessibilityLabel="Wanted item photo" contentFit="contain" style={{ width: '100%', height: 180, borderRadius: RADIUS.md, marginBottom: SPACING.md }} />}
            {!!item.description && <Text style={styles.tileDesc} numberOfLines={2}>{item.description}</Text>}
            {renderAuthor(item)}
          </View>
        </HapticPressable>
        {renderPublicReplies(item)}
      </View>
    </LayeredCard>
  );

  const renderBanners = () => featuredExchange ? (
    <View style={styles.exchangeCard}>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} testID="Feed.exchanges" accessibilityRole="button"
        accessibilityLabel={`${featuredExchange.title}. ${featuredExchange.label}`}
        onPress={() => navigation.navigate(featuredExchange.destination.name, featuredExchange.destination.params)}
        style={styles.exchangeDetail}>
        <Ionicons name={featuredExchange.icon} size={22} color={COLORS.primary} />
        <View style={styles.exchangeContent}>
          <Text style={styles.exchangeSummary}>{featuredExchange.title}</Text>
          <Text maxFontSizeMultiplier={1.4} style={styles.exchangeActionText}>{featuredExchange.label}</Text>
        </View>
        {exchanges.length <= 1 && <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />}
      </HapticPressable>
      {exchanges.length > 1 && (
        <HapticPressable testID="Feed.exchanges.overview" accessibilityRole="button"
          accessibilityLabel={`View all ${exchanges.length} active exchanges`}
          pressedBackgroundColor={COLORS.cardHover} style={styles.exchangeViewAll}
          onPress={() => navigation.navigate('Exchanges')}>
          <Text style={styles.exchangeActionText}>View all {exchanges.length}</Text>
        </HapticPressable>
      )}
    </View>
  ) : null;

  const carouselRequests = !search.trim() && activeFilters.length === 0
    ? [...(wantedBatch?.cards || []), ...feed.filter(item => item.type === 'request')].filter((item,index,all) => all.findIndex(other => other.id === item.id) === index) : [];
  const availableFeed = feed.filter(item => item.type !== 'listing' || listingAvailability(item).available);
  const verticalFeed = carouselRequests.length ? availableFeed.filter(item => item.type !== 'request') : availableFeed;
  const hasPosts = !!(verticalFeed.length || carouselRequests.length);
  const compactWanted = !!(verticalFeed.length && carouselRequests.length);
  const belowFirst = compactWanted && columns === 1 && (height - tabBarHeight < 650 || fontScale > 1.3);
  const wantedRow = compactWanted
    ? { id: `wanted-nearby-${wantedBatch?.session}`, type: 'request-summary', requests: carouselRequests }
    : { id: 'request-carousel', type: 'request-carousel' };
  const leadingRows = [
    ...(featuredExchange && hasPosts ? [{ id: 'banners', type: 'feed-banners' }] : []),
    ...(carouselRequests.length && !belowFirst ? [wantedRow] : []),
  ];
  const displayFeed = [...leadingRows, ...verticalFeed];
  if (belowFirst) displayFeed.splice(leadingRows.length + 1, 0, wantedRow);
  // Attach the explanation to the first visible preview instead of pushing
  // all photos down for a masked item farther down the feed.
  const firstPreview = displayFeed.find(item => isPreview(item) || item.requests?.some(isPreview) ||
    (item.type === 'request-carousel' && carouselRequests.some(isPreview)));
  const renderTownNote = () => (
    <HapticPressable style={styles.townNote} accessibilityRole="button"
      accessibilityLabel="Identity hidden. Get verified to see who’s sharing"
      onPress={() => navigation.navigate('IdentityVerification', { source: 'town_browse' })}>
      <Ionicons name="shield-checkmark" size={20} color={COLORS.primary} />
      <Text style={styles.townNoteText}>{firstPreview.type === 'listing'
        ? 'Get verified to see who’s lending in Town.' : 'Get verified to see who’s asking in Town.'}</Text>
      <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
    </HapticPressable>
  );
  const renderRow = item => {
    if (item.type === 'request-summary') return renderRequestSummary(item.requests);
    if (item.type === 'request-carousel') return <View style={{ marginBottom: SPACING.lg }}>
      <View style={{ flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:SPACING.sm }}>
        <Text accessibilityRole="header" style={styles.wantedHeading}>Wanted nearby</Text>
        {carouselRequests.length > 1 && renderSeeAll()}
      </View>
      <FlatList horizontal testID="Feed.requests.carousel" data={carouselRequests} keyExtractor={request => request.id}
        showsHorizontalScrollIndicator={false} snapToInterval={requestTileWidth + 12} decelerationRate="fast"
        onViewableItemsChanged={onFeedViewable} viewabilityConfig={{ itemVisiblePercentThreshold:50,minimumViewTime:800 }}
        renderItem={({item:request}) => <View style={{ width:requestTileWidth,marginRight:12 }}>{renderRibbonRequest(request)}</View>} />
    </View>;
    if (item.type === 'feed-banners') return renderBanners();
    return item.type === 'listing' ? renderListingItem(item) : renderRequestItem(item);
  };
  const renderItem = ({ item }) => (
    <>
      {renderRow(item)}
      {firstPreview === item && renderTownNote()}
      {item.type === 'request-summary' && (!belowFirst || verticalFeed.length > 1) && (
        <View style={styles.availableHeader}>
          <Text accessibilityRole="header" style={styles.availableHeading}>Available now</Text>
          <View style={styles.availableRule} />
        </View>
      )}
    </>
  );

  const startPost = () => {
    if (postType === 'all') return setShowActionSheet(true);
    if (postType === 'sell' || postType === 'giveaway') {
      return openComposer('CreateListing', { initialListingType: postType });
    }
    openComposer('CreateRequest');
  };

  const renderEmptyResults = () => {
    const query = search.trim();
    if ((isFetching && !isRefreshing) || query !== loadedSearch) {
      return <ActivityIndicator style={{ padding: 40 }} color={COLORS.spinner} accessibilityLabel="Loading items" />;
    }
    if (feedError) return (
      <View style={styles.emptyContainer}>
        <HeroIcon icon="cloud-offline-outline" size={72} />
        <Text style={styles.emptyTitle}>{postType === 'requests' ? 'Couldn’t load Wanted' : 'Couldn’t load nearby items'}</Text>
        <Text style={styles.emptySubtitle}>Check your connection and try again.</Text>
        <ActionButton variant="primary" label="Try again" onPress={() => fetchFeed()} />
      </View>
    );
    if (!user?.city) return (
      <View style={styles.emptyContainer}>
        <HeroIcon icon="location-outline" size={72} />
        <Text style={styles.emptyTitle}>Choose your town</Text>
        <Text style={styles.emptySubtitle}>Add your town to discover items nearby.</Text>
        <ActionButton variant="primary" label="Choose town" onPress={() => navigation.navigate('EditProfile')} />
      </View>
    );
    if (!query && !neighborhood && !extraFilterCount) {
      return (
        <FeedEmptyState type={postType} onPress={startPost}>
          {postType === 'all' && (showWelcome || hasMore || !user.id
            ? <Text style={styles.welcomePrivacy}>You choose who sees each post.</Text>
            : <EmptyFeedSharingHint key={user.id} navigation={navigation} refreshing={isRefreshing} onJoined={fetchFeed} />)}
        </FeedEmptyState>
      );
    }
    const ask = () => query ? openComposer('CreateRequest', { initialTitle: query }) : openComposer('CreateRequest');
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>{query ? `No matches for “${query}”` : 'No matches with these filters'}</Text>
        <Text style={styles.emptySubtitle}>{query
          ? 'Start a Wanted post with your search. You can edit it before posting.'
          : 'Try a wider search or ask your neighbors for what you need.'}</Text>
        <ActionButton variant="primary" label={query ? 'Ask neighbors' : 'Clear search and filters'}
          onPress={query ? ask : clearSearchAndFilters} />
        <HapticPressable style={styles.emptyLink} accessibilityRole="button"
          onPress={query ? clearSearchAndFilters : ask}>
          <Text style={styles.emptyLinkText}>{query ? 'Clear search and filters' : 'Post in Wanted'}</Text>
        </HapticPressable>
      </View>
    );
  };

  if (isInitialLoad) {
    return (
      <View style={styles.container}>
        <View style={styles.skeletonContainer}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingBottom: tabBarHeight }]}>
      <View style={styles.feedViewport}>
        <Animated.View testID="Feed.header" onLayout={feedHeader.onLayout}
          style={[styles.feedHeader, { width: feedWidth, left: (availableWidth - feedWidth) / 2 }, feedHeader.style]}>
          <WoodlandHeader backgroundColor={FEED.bg}
            title="Borrowhood"
            style={styles.feedHeaderSurface}
            titleStyle={[styles.feedTitle, width < 375 && styles.feedTitleCompact]}
            titleRowStyle={styles.feedTitleRow}
            leftElement={<Image source={require('../../assets/logo.png')} contentFit="contain" transition={0}
              style={[styles.brandMark, width < 375 && styles.brandMarkCompact]} accessible={false} />}
            rightElement={<HapticPressable scaleDown={0.97} onPress={() => setShowActionSheet(true)} haptic={null} testID="Feed.button.create" accessibilityLabel="Create a post" style={styles.addButton}>
              <Ionicons name="add" size={18} color={COLORS.surface} />
              <Text maxFontSizeMultiplier={1.4} style={styles.addButtonText}>Post</Text>
            </HapticPressable>}
          >
            <View style={styles.searchRow}>
              <SearchBar value={search} onChangeText={setSearch} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} placeholder="What do you need?" onSubmitEditing={handleSearch} testID="Feed.searchBar" accessibilityLabel="Search items" style={styles.headerSearchBar} />
              <HapticPressable haptic="selection" style={[styles.filtersButton, extraFilterCount > 0 && styles.filtersButtonActive]} onPress={() => setShowFiltersSheet(true)} testID="Feed.filters" accessibilityRole="button" accessibilityLabel="Filter posts" accessibilityValue={{ text: extraFilterCount ? `${extraFilterCount} filters selected` : 'Everyone, all categories' }}>
                <Ionicons name="filter" size={22} illustrated={false} color={extraFilterCount ? COLORS.surface : COLORS.primary} />
              </HapticPressable>
            </View>
            {!!neighborhood && <HapticPressable haptic="selection" style={styles.neighborhoodFilter} accessibilityRole="button" accessibilityLabel="Clear neighborhood filter"
              onPress={() => { setNeighborhood(null); setVisibilityFilters([]); }}>
              <Ionicons name="people-outline" size={18} color={COLORS.primary} />
              <Text maxFontSizeMultiplier={1.4} style={styles.neighborhoodFilterText} numberOfLines={1}>{neighborhood.name || 'Neighborhood'}</Text>
              <Ionicons name="close" size={18} color={COLORS.primary} />
            </HapticPressable>}
            <ScrollView horizontal style={[styles.typeRibbon, width < 375 && styles.typeRibbonCompact]} contentContainerStyle={styles.typeRibbonContent} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={styles.typeTabs} testID="Feed.typeRibbon" accessibilityRole="tablist" accessibilityLabel="Post type">
                {FILTER_OPTIONS.map(option => {
                  const selected = option.key === postType;
                  const label = option.key === 'all' && neighborhood ? 'All items' : option.label;
                  return <HapticPressable key={option.key} testID={`Feed.type.${option.key}`} accessibilityRole="tab"
                    accessibilityLabel={label} accessibilityState={{ selected }} haptic={selected ? null : 'selection'}
                    onLayout={event => underline.measure(option.key, event)}
                    onPress={() => { if (!selected) setActiveFilters(option.key === 'all' ? [] : [option.key]); }}
                    style={styles.typeTab}>
                    <Text numberOfLines={1} style={[styles.typeTabText, selected && styles.typeTabTextActive]}>{label}</Text>
                  </HapticPressable>;
                })}
                <Reanimated.View pointerEvents="none" accessible={false} style={[styles.typeTabIndicator, underline.style]} />
              </View>
            </ScrollView>
          </WoodlandHeader>
        </Animated.View>
        <BorrowhoodRefreshList
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          onViewableItemsChanged={onFeedViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 50, minimumViewTime: 800 }}
          ref={listRef}
          testID="Feed.list"
          key={`feed-${columns}`}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? { gap: SPACING.lg, alignItems: 'flex-start' } : undefined}
          data={columns > 1 ? verticalFeed : displayFeed}
          renderItem={columns > 1 ? info => <View style={{ width: tileWidth }}>{renderItem(info)}</View> : renderItem}
          keyExtractor={(item) => `${item.type}-${item.id}`}
          contentContainerStyle={[styles.listContent, { maxWidth: feedWidth }, showUpdates && { paddingBottom: 80 }]}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          bounces
          removeClippedSubviews={false}
          refreshing={isRefreshing}
          progressViewOffset={feedHeader.height}
          indicatorTop={feedHeader.height}
          onRefresh={onRefresh}
          scrollY={feedHeader.scrollY}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.5}
          ListHeaderComponent={
            <>
            <View style={{ height: feedHeader.height }} />
            {showWelcome && (
              <View style={styles.joined}>
                <HapticPressable style={styles.joinedAction} accessibilityRole="button"
                  accessibilityLabel={`You joined ${welcome.name}. Ask for an item`}
                  onPress={() => {
                    setWelcome(null);
                    openComposer('CreateRequest', { initialCommunityId: welcome.id });
                  }}>
                  <Ionicons name="neighbors-manage-outline" color={COLORS.primary} size={28} />
                  <View style={styles.exchangeContent}>
                    <Text style={styles.exchangeSummary}>You joined {welcome.name}</Text>
                    <Text style={styles.seeAllText}>Ask for an item</Text>
                  </View>
                </HapticPressable>
                <HapticPressable accessibilityLabel="Dismiss welcome" accessibilityRole="button"
                  style={styles.joinedClose} onPress={() => setWelcome(null)}>
                  <Ionicons name="close" color={COLORS.primary} size={20} />
                </HapticPressable>
              </View>
            )}
            {feedError === 'first' && hasPosts && !isFetching && (
              <View style={styles.retryRefresh}>
                <Text style={styles.feedEndText}>Couldn’t refresh posts.</Text>
                <HapticPressable accessibilityRole="button" style={styles.backToTop} onPress={() => fetchFeed()}>
                  <Text style={styles.backToTopText}>Try again</Text>
                </HapticPressable>
              </View>
            )}
            {columns > 1 && <View style={{ paddingHorizontal: SPACING.lg }}>{leadingRows.map(item => <View key={item.id}>{renderItem({ item })}</View>)}</View>}
            </>
          }
          ListHeaderComponentStyle={{ marginHorizontal: -SPACING.lg }}
          onScroll={feedHeader.onScroll}
          scrollEventThrottle={16}
          ListFooterComponent={
            feedError === 'first' || (feedError && !hasPosts) ? null : isLoadingMore ? (
              <View style={styles.loadingMore}>
                <ActivityIndicator size="small" color={COLORS.spinner} />
              </View>
            ) : hasMore && !isFetching ? (
              <View style={styles.feedEnd}>
                {feedError && <Text style={styles.feedEndText}>{feedError === 'refresh' ? 'Refresh to see the latest posts.' : 'Couldn’t load more posts.'}</Text>}
                <HapticPressable accessibilityRole="button" style={styles.backToTop}
                  onPress={() => feedError === 'refresh' ? fetchFeed(1, false) : fetchFeed(page + 1, true)}>
                  <Text style={styles.backToTopText}>{feedError === 'refresh' ? 'Refresh posts' : feedError ? 'Try again' : 'Load more posts'}</Text>
                </HapticPressable>
              </View>
            ) : !hasMore && hasPosts ? (
              <View style={styles.feedEnd}>
                <Text style={styles.feedEndText}>You’re all caught up</Text>
                <HapticPressable accessibilityRole="button" accessibilityLabel="Back to top" style={styles.backToTop}
                  onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: !reduceMotion })}>
                  <Ionicons name="arrow-up" size={18} color={COLORS.primary} />
                  <Text style={styles.backToTopText}>Back to top</Text>
                </HapticPressable>
              </View>
            ) : null
          }
          ListEmptyComponent={carouselRequests.length ? null : <View>{renderBanners()}{renderEmptyResults()}</View>}
        />
        {showUpdates && (
          <ActionButton style={styles.updates} icon="arrow-up" label="Show new posts" variant="primary"
            onPress={() => fetchFeed(1, false)} />
        )}
      </View>

      {selectedRank && <RankInfoSheet isVisible reputation={selectedRank}
        onClose={() => setSelectedRank(null)} />}

      <ActionSheet
        isVisible={showActionSheet}
        onClose={() => setShowActionSheet(false)}
        title="Create a post"
        variant="item"
        actions={createActions}
      />


      {showFiltersSheet && <FeedFilterSheet categories={categories} categoryFilters={categoryFilters}
        visibilityFilters={visibilityFilters} neighborhood={neighborhood}
        onClose={() => setShowFiltersSheet(false)}
        onApply={(audience, selected, group) => {
          setVisibilityFilters(audience);
          setCategoryFilters(selected);
          setNeighborhood(group);
          setShowFiltersSheet(false);
        }}
      />}

      <ActionSheet
        isVisible={!!selectedRequest}
        onClose={() => setSelectedRequest(null)}
        title="I Can Help"
        actions={[
          {
            label: 'Message Them',
            icon: <Ionicons name="chatbubble-outline" size={20} color={COLORS.text} />,
            onPress: () => {
              const req = selectedRequest;
              setSelectedRequest(null);
              navigation.navigate('Chat', { recipientId: req.user.id });
            },
          },
          {
            label: 'Offer an item',
            icon: <Ionicons name="add-circle-outline" size={20} color={COLORS.text} />,
            onPress: () => {
              const req = selectedRequest;
              setSelectedRequest(null);
              navigation.navigate('OfferItem', { request: req });
            },
          },
        ]}
      />

      {/* TODO: Restore upgrade overlay when re-enabling paid tiers (ENABLE_PAID_TIERS) */}
      {ENABLE_PAID_TIERS && showUpgradePrompt && (
        <View style={styles.overlay} testID="Feed.overlay.upgrade" accessibilityLabel="Upgrade to Plus overlay">
          <View style={styles.overlayCard}>
            <View style={styles.overlayCardInner}>
              <Text style={styles.overlayTitle}>See What's Happening Across Town</Text>
              <Text style={styles.overlayText}>
                Verified members can see wanted posts and items explicitly shared in {user?.city || 'your town'}.
              </Text>
              <View style={styles.upgradeFeatures}>
                <View style={styles.upgradeFeature}>
                  <Ionicons name="checkmark-circle" size={18} color={COLORS.secondary} />
                  <Text style={styles.upgradeFeatureText}>Everything in Free</Text>
                </View>
                <View style={styles.upgradeFeature}>
                  <Ionicons name="checkmark-circle" size={18} color={COLORS.secondary} />
                  <Text style={styles.upgradeFeatureText}>Ask your town without sharing your inventory</Text>
                </View>
                <View style={styles.upgradeFeature}>
                  <Ionicons name="checkmark-circle" size={18} color={COLORS.secondary} />
                  <Text style={styles.upgradeFeatureText}>Charge rental fees</Text>
                </View>
              </View>
              <HapticPressable scaleDown={0.97}
                style={styles.overlayButton}
                onPress={() => {
                  setShowUpgradePrompt(false);
                  navigation.navigate('Subscription', { source: 'town_browse', totalSteps: 2 });
                }}
                haptic={null}
                testID="Feed.overlay.upgrade.button"
                accessibilityLabel="See verification options"
                accessibilityRole="button"
              >
                <Text maxFontSizeMultiplier={1.4} style={styles.overlayButtonText}>See verification options</Text>
              </HapticPressable>
              <HapticPressable
                style={styles.overlayDismiss}
                onPress={() => setShowUpgradePrompt(false)}
                haptic={null}
              >
                <Text style={styles.overlayDismissText}>Not Now</Text>
              </HapticPressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  updates: { position: 'absolute', bottom: SPACING.md, alignSelf: 'center', borderRadius: RADIUS.full, minHeight: 44 },
  retryRefresh: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: SPACING.sm, marginBottom: SPACING.md },
  joined: { flexDirection: 'row', alignItems: 'center', marginHorizontal: SPACING.lg, marginBottom: SPACING.md,
    backgroundColor: COLORS.primaryMuted, borderRadius: RADIUS.md },
  joinedAction: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md },
  joinedClose: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  wantedSummary: { marginBottom: SPACING.lg },
  wantedHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: SPACING.sm },
  wantedScroller: { marginHorizontal: -SPACING.lg, flexGrow: 0 },
  wantedContent: { paddingHorizontal: SPACING.lg, gap: SPACING.sm },
  wantedCards: { flexDirection: 'row', gap: SPACING.sm },
  stackedCards: { flexDirection: 'column' },
  wantedColumn: { flex: 1 },
  wantedLink: {
    flexDirection: 'row', alignItems: 'center', minHeight: 64, minWidth: 0, gap: SPACING.sm,
    padding: SPACING.sm, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md,
  },
  wantedCopy: { flex: 1, minWidth: 0, gap: 2 },
  wantedByline: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  wantedTitle: { ...TYPOGRAPHY.buttonSmall, fontFamily: 'DMSans_600SemiBold', fontWeight: '600', color: COLORS.text },
  wantedHeading: { ...TYPOGRAPHY.headline, fontFamily: 'DMSans_600SemiBold', fontWeight: '600', color: COLORS.text, flex: 1 },
  availableHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginTop: SPACING.xs, marginBottom: SPACING.md },
  availableHeading: { ...TYPOGRAPHY.headline, fontFamily: 'DMSans_600SemiBold', fontWeight: '600', color: COLORS.text, flexShrink: 1 },
  availableRule: { height: 1, flex: 1, backgroundColor: COLORS.separator },
  seeAll: { flexDirection: 'row', minHeight: 44, minWidth: 52, justifyContent: 'center', alignItems: 'center' },
  seeAllText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary },
  ribbonContent: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm, gap: SPACING.md },
  ribbonCopy: { flex: 1, gap: SPACING.sm },
  ribbonLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  ribbonLabelText: { ...TYPOGRAPHY.footnote, color: COLORS.primary, flex: 1, fontWeight: '500', fontFamily: 'DMSans_500Medium', },
  ribbonTitle: { ...TYPOGRAPHY.headline, color: COLORS.text },
  ribbonPhoto: { width: 64, height: 64, borderRadius: RADIUS.sm, backgroundColor: COLORS.surfaceElevated },
  ribbonFooter: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 48, marginHorizontal: SPACING.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.separator },
  ribbonAuthor: { flex: 1, minWidth: 0, marginTop: 0 },
  ribbonAuthorButton: { flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center' },
  ribbonReplies: { marginHorizontal: 0, borderTopWidth: 0, paddingVertical: 0, minHeight: 48, minWidth: 44, justifyContent: 'center', gap: SPACING.xs },
  ribbonRepliesText: { flex: 0 },
  addButtonText: { ...TYPOGRAPHY.footnote, fontFamily: 'DMSans_500Medium', color: COLORS.surface, fontWeight: '500' },
  feedTitle: { ...TYPOGRAPHY.h1, fontFamily: 'DMSans_700Bold', fontWeight: '700', letterSpacing: 0, color: COLORS.primaryDark },
  feedTitleCompact: { ...TYPOGRAPHY.title2, lineHeight: 32, fontFamily: 'DMSans_600SemiBold', fontWeight: '600' },
  feedTitleRow: { marginBottom: SPACING.lg },
  brandMark: { width: 36, height: 36, flexShrink: 0 },
  brandMarkCompact: { width: 32, height: 32 },
  typeRibbon: { flexGrow: 0, flexShrink: 0 },
  typeRibbonCompact: { marginHorizontal: -SPACING.lg },
  typeRibbonContent: { flexGrow: 1 },
  typeTabs: {
    flexGrow: 1, flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.separator,
  },
  typeTab: {
    flexGrow: 1, flexShrink: 0, minWidth: 44, minHeight: 44,
    paddingHorizontal: SPACING.sm, paddingVertical: SPACING.sm,
    alignItems: 'center', justifyContent: 'center',
  },
  typeTabIndicator: { position: 'absolute', bottom: 0, left: 0, height: 2, borderRadius: RADIUS.full, backgroundColor: COLORS.primary },
  typeTabText: { ...TYPOGRAPHY.footnote, fontFamily: 'DMSans_500Medium', fontWeight: '500', color: COLORS.textSecondary },
  typeTabTextActive: { fontFamily: 'DMSans_600SemiBold', fontWeight: '600', color: COLORS.primaryDark },
  sellerAvatar: { width: 32, height: 32, borderRadius: RADIUS.full },
  requestIcon: { width: 40, height: 40, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  requestTitle: { ...TYPOGRAPHY.title2, lineHeight: 29, fontWeight: '600', fontFamily: 'DMSans_600SemiBold', },
  availabilityText: { ...TYPOGRAPHY.caption1, color: COLORS.textSecondary, marginLeft: 'auto' },
  publicReplies: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44, marginHorizontal: SPACING.lg, paddingVertical: SPACING.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.separator },
  publicRepliesText: { ...TYPOGRAPHY.footnote, fontWeight: '500', flex: 1, color: COLORS.primary, fontFamily: 'DMSans_500Medium', },
  publicRepliesAction: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, fontWeight: '500', fontFamily: 'DMSans_500Medium', },
  container: {
    flex: 1,
    backgroundColor: FEED.bg,
  },
  feedViewport: { flex: 1, overflow: 'hidden' },
  feedHeader: { position: 'absolute', top: 0, zIndex: 1, backgroundColor: FEED.bg },
  feedHeaderSurface: { backgroundColor: 'transparent', paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: SPACING.md },
  skeletonContainer: {
    padding: SPACING.lg,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingRight: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  headerSearchBar: {
    flex: 1, minWidth: 0, backgroundColor: 'transparent', borderWidth: 0, borderRadius: RADIUS.full,
  },
  filtersButton: {
    width: 44, height: 44, flexShrink: 0, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center',
  },
  neighborhoodFilter: { minHeight: 44, marginTop: SPACING.sm, paddingHorizontal: SPACING.md, borderRadius: RADIUS.full,
    alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, backgroundColor: COLORS.primaryMuted },
  neighborhoodFilterText: { ...TYPOGRAPHY.footnote, color: COLORS.primary, flexShrink: 1, fontWeight: '500', fontFamily: 'DMSans_500Medium', },
  filtersButtonActive: { backgroundColor: COLORS.primary },
  addButton: {
    flexDirection: 'row', gap: SPACING.xs, paddingHorizontal: SPACING.md, minHeight: 44, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center',
  },
  filtersSection: {
    paddingBottom: SPACING.md,
    gap: SPACING.md,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 100,
    paddingHorizontal: SPACING.xl,
    zIndex: 1000,
  },
  overlayCard: {
    ...CARD_SURFACE,
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  overlayCardInner: {
    padding: 28,
  },
  overlayTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    textAlign: 'left',
    marginBottom: 10,
  },
  overlayText: {
    ...TYPOGRAPHY.subheadline,
    color: COLORS.textSecondary,
    textAlign: 'left',
    lineHeight: 22,
    marginBottom: SPACING.xl,
  },
  overlayButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  overlayButtonText: {
    ...TYPOGRAPHY.button,
    color: COLORS.background,
  },
  overlayDismiss: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: SPACING.sm,
  },
  overlayDismissText: {
    ...TYPOGRAPHY.subheadline,
    color: COLORS.textSecondary,
  },
  upgradeFeatures: {
    gap: 10,
    marginBottom: SPACING.xl,
  },
  upgradeFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  upgradeFeatureText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.text,
  },
  townNote: {
    flexDirection: 'row', alignItems: 'center', minHeight: 48,
    gap: SPACING.sm, marginBottom: SPACING.md, paddingVertical: SPACING.sm,
  },
  townNoteText: { ...TYPOGRAPHY.bodySmall, flex: 1, color: COLORS.primary },
  exchangeCard: {
    flexDirection: 'row',
    marginBottom: SPACING.sm,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: COLORS.primaryMuted,
  },
  exchangeDetail: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    minHeight: 60,
  },
  exchangeViewAll: { justifyContent: 'center', paddingHorizontal: SPACING.md, minHeight: 44, maxWidth: '40%' },
  exchangeContent: { flex: 1, minWidth: 0, gap: SPACING.xs },
  exchangeSummary: {
    ...TYPOGRAPHY.headline,
    color: COLORS.primaryDark,
    fontFamily: 'DMSans_600SemiBold',
    fontWeight: '600',
  },
  exchangeActionText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.primary,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  listContent: {
    paddingHorizontal: SPACING.lg, paddingTop: 0, paddingBottom: SPACING.md, width: '100%', alignSelf: 'center',
  },
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  tileShadow: {
    marginBottom: SPACING.xxl,
  },
  tile: {
    borderRadius: RADIUS.xl, overflow: 'hidden', borderWidth: 0, backgroundColor: FEED.card,
  },
  requestTile: {
    backgroundColor: FEED.card,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  requestTopRow: {
    flexWrap: 'wrap',
    columnGap: SPACING.md,
    rowGap: SPACING.xs,
  },
  requestLabel: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.sm,
  },
  requestLabelText: {
    ...TYPOGRAPHY.footnote,
    fontWeight: '500',
    color: COLORS.primary,
    flexShrink: 1,
    fontFamily: 'DMSans_500Medium',
  },
  tileRow: {
    flexDirection: 'column',
  },
  listingTile: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
    marginBottom: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  listingLink: { backgroundColor: FEED.bg },
  listingHeading: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    columnGap: SPACING.sm, rowGap: SPACING.xs, marginTop: SPACING.md,
  },
  listingTitle: { ...TYPOGRAPHY.title3, color: COLORS.text, maxWidth: '100%' },
  listingFooter: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: SPACING.sm },
  tileThumb: {
    borderRadius: RADIUS.md,
    width: '100%', overflow: 'hidden', backgroundColor: COLORS.surfaceElevated,
  },
  tileThumbImage: { width: '100%', aspectRatio: 1 },
  tileSaveButton: {
    position: 'absolute', top: SPACING.sm, right: SPACING.sm, width: 44, height: 44, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface,
  },
  // Duplicate taps are disabled during a write, but the filled heart stays bright.
  pendingHeart: { opacity: 1 },
  tileLockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.photoOverlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tilePricePill: {
    position: 'absolute',
    bottom: SPACING.sm,
    left: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  tileContent: {
    padding: SPACING.lg, paddingBottom: SPACING.sm,
  },
  tileTypeLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tilePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  tileTypeLabelText: {
    ...TYPOGRAPHY.caption,
    fontWeight: '500',
    letterSpacing: 0.5,
    fontFamily: 'DMSans_500Medium',
  },
  tileTimeText: {
    ...TYPOGRAPHY.caption1, color: COLORS.textMuted,
  },
  tileTitle: {
    ...TYPOGRAPHY.headline, fontSize: TYPOGRAPHY.title3.fontSize, lineHeight: 26, color: COLORS.text, marginTop: SPACING.xs,
  },
  tileDesc: {
    ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary, marginTop: SPACING.sm, lineHeight: 22,
  },
  tileFooterRow: {
    marginTop: SPACING.md, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 32,
  },
  avatarFallback: { backgroundColor: COLORS.accentMuted, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { ...TYPOGRAPHY.label, color: COLORS.accent },
  byline: { minWidth: 0, flexShrink: 1, alignItems: 'flex-start' },
  inlineByline: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  authorNameAndBadge: {
    flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 2,
  },
  tileFooterText: {
    ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, flexShrink: 1,
  },
  tilePrice: {
    ...TYPOGRAPHY.headline,
    fontWeight: '500',
    marginLeft: 'auto',
  },
  card: {
    ...CARD_SURFACE,
    marginBottom: SPACING.lg,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    ...SHADOWS.md,
  },
  cardGiveaway: {
    borderColor: COLORS.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.lg,
    paddingBottom: SPACING.md,
    backgroundColor: COLORS.primaryMuted,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 2,
    borderColor: COLORS.borderGreen,
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  maskedAvatar: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.tints.primary20,
  },
  userMeta: {
    marginLeft: SPACING.md,
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  userName: {
    ...TYPOGRAPHY.subheadline,
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  timeAgo: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'transparent',
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs + 1,
    borderRadius: RADIUS.full,
    borderWidth: 1.5,
    borderColor: COLORS.borderGreen,
  },
  requestCard: {
    ...CARD_SURFACE,
    marginBottom: SPACING.lg,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.honeyTint,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 1,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
    }),
  },
  requestBannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderTopLeftRadius: 12.5,
    borderTopRightRadius: 12.5,
  },
  requestBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  requestBannerEmoji: {
    ...TYPOGRAPHY.caption2,
  },
  requestBannerLabel: {
    ...TYPOGRAPHY.caption2,
    fontWeight: '500',
    color: COLORS.white,
    letterSpacing: 1,
    fontFamily: 'DMSans_500Medium',
  },
  requestBannerDate: {
    ...TYPOGRAPHY.caption2,
    fontWeight: '400',
    color: COLORS.photoBadgeSurface,
  },
  requestContent: {
    backgroundColor: COLORS.surface,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  requestContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  requestAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.gray[200],
  },
  requestAvatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestContentMeta: {
    flex: 1,
  },
  requestTitle: {
    ...TYPOGRAPHY.subheadline,
    fontWeight: '500',
    color: COLORS.text,
    marginBottom: 2,
    fontFamily: 'DMSans_500Medium',
  },
  requestSubtitle: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  requestSnippet: {
    ...TYPOGRAPHY.subheadline,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginTop: SPACING.sm,
  },
  requestCTA: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: COLORS.leafTint,
    borderWidth: 1,
    borderColor: COLORS.leafBorder,
  },
  requestCTAText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  renewCTA: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: COLORS.tints.primary15,
    borderWidth: 1,
    borderColor: COLORS.tints.primary40,
  },
  renewCTAText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  requestThreadDivider: {
    height: 1,
    backgroundColor: COLORS.separator,
    marginBottom: SPACING.md,
  },
  requestThreadAvatar: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COLORS.gray[700],
  },
  requestThreadBody: {
    flex: 1,
  },
  requestThreadAuthor: {
    ...TYPOGRAPHY.footnote,
    fontWeight: '400',
    color: COLORS.text,
  },
  requestThreadText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginTop: 2,
  },
  requestThreadLinkText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  threadContainer: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    paddingTop: SPACING.sm,
    backgroundColor: FEED.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: FEED.cardBorder,
    borderBottomLeftRadius: RADIUS.lg,
    borderBottomRightRadius: RADIUS.lg,
  },
  requestThread: {
    backgroundColor: COLORS.requestSurface,
    borderTopColor: COLORS.borderGreen,
  },
  threadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  threadHeaderExpanded: {
    marginBottom: SPACING.md,
  },
  threadHeaderText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '400',
    color: COLORS.textSecondary,
  },
  threadPost: {
    marginBottom: SPACING.sm,
    backgroundColor: FEED.thread,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  threadPostRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  threadPostActions: {
    flexDirection: 'row',
    gap: SPACING.lg,
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
  },
  threadReplyBtn: {
    paddingVertical: 2,
  },
  threadReplyBtnText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '400',
    color: COLORS.textSecondary,
  },
  threadReply: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginLeft: 36,
    marginTop: SPACING.sm,
    backgroundColor: FEED.threadDeep,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  threadReplyAvatar: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: COLORS.gray[700],
  },
  threadReplyBody: {
    flex: 1,
  },
  threadReplyAuthor: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '400',
    color: COLORS.text,
  },
  threadReplyText: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginTop: 2,
  },
  threadViewAll: {
    marginBottom: SPACING.md,
  },
  threadReplyingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primaryMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  threadReplyingText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '400',
    color: COLORS.primary,
  },
  threadInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  threadInput: {
    flex: 1,
    backgroundColor: FEED.thread,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: FEED.cardBorder,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    ...TYPOGRAPHY.caption1,
    color: COLORS.text,
  },
  threadSendBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  threadSendBtnDisabled: {
    backgroundColor: COLORS.gray[700],
  },
  threadDmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.md,
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.separator,
  },
  threadDmText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '400',
    color: COLORS.primary,
  },
  typeBadgeText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.primary,
  },
  borrowedBadge: {
    backgroundColor: 'transparent',
    borderColor: COLORS.tints.warning80,
  },
  borrowedBadgeText: {
    color: COLORS.warning,
  },
  listingImage: {
    width: '100%',
    height: 220,
    backgroundColor: COLORS.separator,
  },
  ribbon: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
  },
  ribbonGiveaway: {
    backgroundColor: COLORS.accent,
  },
  ribbonFreeBorrow: {
    backgroundColor: COLORS.primary,
  },
  ribbonPaid: {
    backgroundColor: COLORS.primary,
  },
  ribbonText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '500',
    color: COLORS.white,
    letterSpacing: 1,
    fontFamily: 'DMSans_500Medium',
  },
  cardBody: {
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.separator,
    backgroundColor: COLORS.primaryMuted,
  },
  cardTitle: {
    ...TYPOGRAPHY.h3,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: SPACING.sm,
    letterSpacing: -0.3,
  },
  listingMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.sm,
  },
  conditionBadge: {
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderGreen,
  },
  conditionText: {
    ...TYPOGRAPHY.caption1,
    fontWeight: '400',
    color: COLORS.textSecondary,
  },
  freeLabel: {
    ...TYPOGRAPHY.body,
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  priceLabel: {
    ...TYPOGRAPHY.body,
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  dateText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    paddingVertical: SPACING.xs,
    borderTopWidth: 1,
    borderTopColor: COLORS.separator,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    gap: SPACING.sm,
  },
  actionDivider: {
    width: 1,
    height: 20,
    backgroundColor: COLORS.separator,
  },
  actionText: {
    ...TYPOGRAPHY.subheadline,
    fontWeight: '500',
    color: COLORS.primary,
    fontFamily: 'DMSans_500Medium',
  },
  verifyUnlockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.tints.warning30,
    gap: SPACING.sm,
  },
  verifyUnlockText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    flex: 1,
  },
  loadingMore: {
    paddingVertical: SPACING.xl,
    alignItems: 'center',
  },
  feedEnd: { alignItems: 'center', gap: SPACING.sm, paddingBottom: SPACING.sm },
  feedEndText: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  backToTop: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: SPACING.sm, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm,
    borderWidth: 1, borderColor: COLORS.borderBrown, borderRadius: RADIUS.full, backgroundColor: COLORS.card,
  },
  backToTopText: { ...TYPOGRAPHY.subheadline, color: COLORS.primary },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.text,
    textAlign: 'center',
    marginTop: SPACING.lg,
  },
  emptySubtitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    textAlign: 'center',
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.xl,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  emptyLink: { minHeight: 48, justifyContent: 'center', paddingHorizontal: SPACING.md },
  emptyLinkText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary },
  welcomePrivacy: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, marginTop: SPACING.lg, textAlign: 'center' },
});
