import { useContentDimensions } from '../context/MainViewportContext';
import { useContext } from 'react';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { runWhenIdle } from '../utils/runWhenIdle';
import NotificationIcon from '../components/NotificationIcon';
import { listingIcon } from '../utils/listingPresentation';
import ShimmerImage from '../components/ShimmerImage';
import NeighborAvatar from '../components/NeighborAvatar';
import { trackedExchanges } from '../utils/exchangeTracking';
import { pendingReplies } from '../utils/pendingReplies';
import { inboxActivity } from '../utils/inboxActivity';
import { publicReplyRoute, messagePresentation } from '../utils/conversationContext';
import { communityMessageContent } from '../utils/communityChatPhoto';
import { discussionInitials } from '../utils/discussionThread';
import { formatChatDay, formatChatTime } from '../utils/chatPresentation';
import { notificationDestination } from '../utils/notificationDestination';
import { readActivity } from '../utils/requestActivity';
import VerifiedBadge from '../components/VerifiedBadge';
import { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Linking,
  Platform,
  AppState,
  ActivityIndicator, } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '../components/Icon';
import HeroIcon from '../components/HeroIcon';
import HapticPressable from '../components/HapticPressable';
import SwipeActionsRow from '../components/SwipeActionsRow';
import useTabReselect from '../hooks/useTabReselect';
import SegmentedControl from '../components/SegmentedControl';
import WoodlandHeader from '../components/WoodlandHeader';
import BorrowhoodRefreshList from '../components/BorrowhoodRefreshList';
import ExchangeOverviewLink from '../components/ExchangeOverviewLink';
import ActionButton from '../components/ActionButton';
import ActionSheet from '../components/ActionSheet';
import { SkeletonListItem } from '../components/SkeletonLoader';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

const PAGE_SIZE = 50;
const HIDDEN_ACTIVITY_TYPES = new Set(['item_match', 'new_message', 'new_rating', 'rating_received', 'referral_reward', 'subscription_expired', 'verification_expiring']);
const visibleActivity = item => !HIDDEN_ACTIVITY_TYPES.has(item.type);

// Saved removal notices can contain the previous support address.
function currentReviewContact(item) {
  if (item.type !== 'post_removed' || typeof item.body !== 'string') return item;
  const body = item.body.replace(/To request a review, email chris@borrowhood\.net\.$/,
    'To request a review, email chris@borrowhood.co.');
  return { ...item, body };
}

// A DM may cover several listings. Only show the subject attached to this message.
function conversationPreview(item) {
  if (typeof item.lastMessage !== 'string' || !item.lastMessage) return 'No messages yet';
  if (item.kind === 'community') {
    const { text, photoUrl } = communityMessageContent(item.lastMessage);
    return [photoUrl && 'Photo', text].filter(Boolean).join(' · ');
  }
  const { context, text } = messagePresentation(item.lastMessage);
  return [context?.title, text].filter(Boolean).join(' · ');
}

function conversationTime(value) {
  if (!value) return '';
  const day = formatChatDay(value);
  return day === 'Today' ? formatChatTime(value) : day;
}

// A group or conversation can receive another update during the acknowledgement.
// Only remove the unread dot from the exact records that were on screen.
function readNotice(notice, ids) {
  return ids && (notice.notificationIds || [notice.id]).every(id => ids.has(id))
    ? { ...notice, isRead: true } : notice;
}

function readConversation(row, snapshot) {
  return snapshot && row.id === snapshot.id && row.lastMessageAt === snapshot.lastMessageAt &&
    row.lastMessage === snapshot.lastMessage && row.unreadCount === snapshot.unreadCount
    ? { ...row, unreadCount: 0 } : row;
}

function InboxRow({ children, accessibilityLabel, accessibilityValue, onPress, onRead }) {
  const row = (
    <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.row}
      accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
      accessibilityValue={accessibilityValue}
      accessibilityActions={onRead ? [{ name: 'markRead', label: 'Mark as read' }] : undefined}
      onAccessibilityAction={onRead ? event => {
        if (event.nativeEvent.actionName === 'markRead') onRead();
      } : undefined}>
      {children}
    </HapticPressable>
  );
  if (!onRead) return row;
  return (
    <SwipeActionsRow actions={[{
      label: 'Mark as read', accessibilityLabel: `Mark as read. ${accessibilityLabel}`,
      icon: 'messages-read', tone: 'primary', onPress: onRead,
    }]}>
      {row}
    </SwipeActionsRow>
  );
}

export default function InboxScreen({ navigation, route, onRead }) {
  const { width, fontScale } = useContentDimensions();
  const tabBarHeight = useContext(BottomTabBarHeightContext) || 0;
  const columns = width >= 700 && fontScale < 1.5 ? 2 : 1;
  const cellWidth = (width - SPACING.lg * 2 - SPACING.lg * (columns - 1)) / columns;
  const renderCell = render => info => <View style={columns > 1 ? { width: cellWidth } : undefined}>{render(info)}</View>;
  const { user, requestPushPermission } = useAuth();
  const { showToast, showError } = useError();
  const [activeTab, setActiveTab] = useState(route?.params?.tab === 'messages' ? 0 : 1);
  // The poller stays mounted when switching between Activity and Messages.
  const currentTab = useRef(activeTab);
  const lastFetchAt = useRef([null, null]);
  currentTab.current = activeTab;
  const [loadedNotifications, setNotifications] = useState([]);
  const [loadedConversations, setConversations] = useState([]);
  const rowReads = useRef(new Map());
  const [pendingReads, setPendingReads] = useState(new Map());
  const listRef = useRef(null);
  const activityOffset = useRef(0);
  const messagesOffset = useRef(0);
  useTabReselect(navigation, animated => {
    const offset = activeTab === 1 ? activityOffset : messagesOffset;
    offset.current = 0;
    listRef.current?.scrollToOffset({ offset: 0, animated });
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [reading, setReading] = useState(false);
  const [optionsVisible, setOptionsVisible] = useState(false);
  const [removalNotice, setRemovalNotice] = useState(null);
  const [exchangeCount, setExchangeCount] = useState(undefined);
  const [unconfirmed, setUnconfirmed] = useState([]);
  const [needsYou, setNeedsYou] = useState(undefined);
  const [permission, setPermission] = useState(null);
  const canAsk = permission === 'undetermined' && !!requestPushPermission;
  const [unseenActivityUnread, setUnseenActivityUnread] = useState(0);
  const requestVersion = useRef(0);
  const foreground = useRef(false);
  const inboxRequest = useRef(null);
  const pageCount = useRef(1);
  const unreadFilter = useRef(false);
  const knownTransactions = useRef([]);
  const activityRecords = useRef([]);
  const accountId = useRef(user?.id);
  accountId.current = user?.id;
  const tabChosen = useRef(!!route?.params?.tab);
  const readingRef = useRef(false);

  useEffect(() => {
    requestVersion.current += 1;
    inboxRequest.current = null;
    lastFetchAt.current = [null, null];
    tabChosen.current = !!route?.params?.tab;
    setActiveTab(route?.params?.tab === 'messages' ? 0 : 1);
    knownTransactions.current = [];
    setExchangeCount(undefined);
    setNeedsYou(undefined);
    activityRecords.current = [];
    pageCount.current = 1;
    unreadFilter.current = false;
    readingRef.current = false;
    activityOffset.current = messagesOffset.current = 0;
    setPendingReads(new Map());
    setNotifications([]);
    setConversations([]);
    setUnconfirmed([]);
    setUnseenActivityUnread(0);
    setUnreadOnly(false);
    setReading(false);
    setHasMore(false);
    setOptionsVisible(false);
    setRemovalNotice(null);
    setIsLoading(true);
    return () => { rowReads.current = new Map(); };
  }, [user?.id]);

  useEffect(() => {
    const tab = route?.params?.tab;
    if (!['messages', 'activity'].includes(tab)) return;
    tabChosen.current = true;
    setActiveTab(tab === 'messages' ? 0 : 1);
    navigation.setParams?.({ tab: undefined });
  }, [route?.params?.tab, navigation]);

  const checkNotifPermission = useCallback(async () => {
    if (Platform.OS === 'web') return;
    try {
      const { status, canAskAgain } = await Notifications.getPermissionsAsync();
      setPermission(status === 'undetermined' && canAskAgain === false ? 'denied' : status);
    } catch (_) {}
  }, []);

  const enableNotifications = async () => {
    try {
      if (canAsk) await requestPushPermission('settings');
      else if (permission === 'denied') await Linking.openSettings();
      await checkNotifPermission();
    } catch { showToast('Couldn’t open notification preferences. Please try again.', 'error'); }
  };

  const fetchData = useCallback(async ({ more = false, poll = false, visibleOnly = false } = {}) => {
    if (!foreground.current || accountId.current !== user?.id) return;
    // A slow refresh already covers the next tick. Coalesce explicit changes
    // behind it, keeping only the latest filter, page or foreground refresh.
    if (poll && (inboxRequest.current || readingRef.current || rowReads.current.size)) return;
    const version = ++requestVersion.current;
    if (inboxRequest.current) await inboxRequest.current;
    if (version !== requestVersion.current || accountId.current !== user?.id) return;
    const pages = pageCount.current + (more ? 1 : 0);
    const activity = !visibleOnly || currentTab.current === 1;
    const messages = !visibleOnly || currentTab.current === 0;
    const startedAt = Date.now();
    const request = Promise.allSettled([
      activity && Promise.all(Array.from({ length: pages }, (_, index) => api.getNotifications({
        page: index + 1, limit: PAGE_SIZE, ...(unreadFilter.current ? { unreadOnly: 'true' } : {}),
      }))),
      messages && api.getConversations(),
      activity && api.getTransactions({ view: 'inbox' }),
    ]);
    inboxRequest.current = request;
    const [activityResult, conversationResult, exchangeResult] = await request;
    if (inboxRequest.current === request) inboxRequest.current = null;
    if (version !== requestVersion.current || accountId.current !== user?.id) return;

    if (activity) lastFetchAt.current[1] = startedAt;
    if (messages) lastFetchAt.current[0] = startedAt;
    if (activity && exchangeResult.status === 'fulfilled') {
      knownTransactions.current = exchangeResult.value?.transactions || exchangeResult.value || [];
      const exchanges = trackedExchanges(knownTransactions.current, user?.id);
      setExchangeCount(exchanges.length);
      setNeedsYou(exchanges.filter(row => row.section === 'needs-you').length);
    } else if (activity) {
      setExchangeCount(undefined);
      setNeedsYou(undefined);
    }
    let activityUnread = 0;
    if (activity && activityResult.status === 'fulfilled') {
      const responses = activityResult.value;
      const records = responses.flatMap(data => data?.notifications || []);
      const unique = [...new Map(records.map(item => [item.id, item])).values()];
      activityRecords.current = unique.filter(visibleActivity).map(currentReviewContact);
      const visible = inboxActivity(activityRecords.current, knownTransactions.current, user?.id);
      setNotifications(visible);
      // Only a full page can leave older unread groups off-screen. On the last
      // page trust the actual rows if the separate count is stale.
      const moreAvailable = responses[responses.length - 1]?.notifications?.length === PAGE_SIZE;
      const olderUnread = moreAvailable
        ? Math.max(0, (responses[0]?.unreadCount || 0) - unique.filter(n => !n.isRead).length)
        : 0;
      activityUnread = olderUnread + visible.filter(item => !item.isRead).length;
      setUnseenActivityUnread(olderUnread);
      setHasMore(moreAvailable);
      pageCount.current = pages;
    }
    if (activityResult.status === 'rejected' && exchangeResult.status === 'fulfilled') {
      setNotifications(inboxActivity(activityRecords.current, knownTransactions.current, user?.id));
    }
    if (messages && conversationResult.status === 'fulfilled') setConversations(conversationResult.value || []);
    if (!visibleOnly && !tabChosen.current && activityResult.status === 'fulfilled' && conversationResult.status === 'fulfilled') {
      const messageUnread = (conversationResult.value || []).some(item => item.unreadCount > 0);
      setActiveTab(!activityUnread && messageUnread ? 0 : 1);
      tabChosen.current = true;
    }
    setLoadError(previous => ({
      activity: activity ? activityResult.status === 'rejected' : previous.activity,
      messages: messages ? conversationResult.status === 'rejected' : previous.messages,
      exchanges: activity ? exchangeResult.status === 'rejected' : previous.exchanges,
    }));
    setIsLoading(false);
    setIsRefreshing(false);
    setIsLoadingMore(false);
  }, [user?.id]);

  useEffect(() => {
    // A pull, filter change or page load may already include this pane.
    // Let that update finish before deciding whether to catch up.
    let selected = true;
    const catchUp = () => {
      const lastFetch = lastFetchAt.current[activeTab];
      if (selected && lastFetch != null && Date.now() - lastFetch >= 10000) {
        fetchData({ poll: true, visibleOnly: true });
      }
    };
    if (inboxRequest.current) inboxRequest.current.then(catchUp);
    else catchUp();
    return () => { selected = false; };
  }, [activeTab, fetchData]);

  useFocusEffect(
    useCallback(() => {
      let task;
      let timer;
      const pause = () => {
        foreground.current = false;
        requestVersion.current += 1;
        task?.cancel();
        clearInterval(timer);
      };
      const resume = (initial = false) => {
        if (foreground.current) return;
        foreground.current = true;
        const refresh = () => {
          if (!foreground.current) return;
          fetchData();
          checkNotifPermission();
          pendingReplies(user?.id).then(rows => {
            if (foreground.current && accountId.current === user?.id) setUnconfirmed(rows);
          }).catch(() => {});
        };
        if (initial) task = runWhenIdle(refresh);
        else refresh();
        // Keep the visible pane current every 10s. Refresh the other unread
        // count every 30s without reloading both lists on every tick.
        let ticks = 0;
        timer = setInterval(() => fetchData({ poll: true, visibleOnly: ++ticks % 3 !== 0 }), 10000);
      };
      if (AppState.currentState == null || AppState.currentState === 'active') resume(true);
      const appState = AppState.addEventListener('change', state => {
        if (state === 'active') resume();
        else if (foreground.current) pause();
      });
      return () => { pause(); appState.remove(); };
    }, [fetchData, checkNotifPermission, user?.id])
  );

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchData();
  };

  const selectUnreadOnly = (value) => {
    if (value === unreadFilter.current) return;
    unreadFilter.current = value;
    pageCount.current = 1;
    activityOffset.current = messagesOffset.current = 0;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setUnreadOnly(unreadFilter.current);
    setHasMore(false);
    setIsRefreshing(true);
    fetchData();
  };

  const loadOlder = () => {
    if (isLoadingMore || isRefreshing) return;
    setIsLoadingMore(true);
    fetchData({ more: true });
  };

  // Keep the server data intact until the read succeeds. A failed swipe can
  // restore the row in Unread only without reloading or undoing another read.
  const notifications = pendingReads.size ? loadedNotifications.map(item =>
    readNotice(item, pendingReads.get(`activity:${item.id}`))) : loadedNotifications;
  const conversations = pendingReads.size ? loadedConversations.map(item =>
    readConversation(item, pendingReads.get(`message:${item.id}`))) : loadedConversations;
  const unreadCount = unseenActivityUnread + notifications.filter(n => !n.isRead).length;
  const unreadMessages = conversations.filter(conversation => conversation.unreadCount > 0).length;
  const showFilter = unreadOnly || (activeTab === 1 ? unreadCount : unreadMessages) > 0;
  const iconOnlyFilter = fontScale > 1.4 || width < 320;

  const handleMarkAllRead = async () => {
    if (readingRef.current || rowReads.current.size) return;
    const readerId = accountId.current;
    readingRef.current = true;
    setReading(true);
    try {
      const markMessagesRead = async () => {
        // Fetch all conversations, including any missing after a failed load.
        const latest = await api.getConversations();
        if (readerId !== accountId.current) return;
        const results = await Promise.allSettled((latest || [])
          .filter(item => item.unreadCount > 0)
          .map(item => api.markConversationRead(item.id)));
        if (results.some(result => result.status === 'rejected')) throw new Error('Message read failed');
      };
      if (activeTab === 1) await api.markAllNotificationsRead();
      else await markMessagesRead();
      if (readerId !== accountId.current) return;

      showToast(activeTab === 1 ? 'Activity marked as read.' : 'Messages marked as read.', 'success');
    } catch (e) {
      if (readerId !== accountId.current) return;

      showToast('Some items couldn’t be marked as read. Please try again.', 'error');
    } finally {
      if (readerId === accountId.current) {
        onRead?.();
        // Reconcile after the update so anything arriving meanwhile stays unread.
        await fetchData();
        if (readerId === accountId.current) {
          readingRef.current = false;
          setReading(false);
        }
      }
    }
  };

  const getTimeAgo = (date) => {
    if (!date) return '';
    const now = new Date();
    const diff = now - new Date(date);
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Now';
    if (minutes < 60) return `${minutes}m`;
    if (hours < 24) return `${hours}h`;
    if (days < 7) return `${days}d`;
    return new Date(date).toLocaleDateString();
  };

  // Navigate to parent stack for detail screens
  const nav = navigation.getParent() || navigation;

  const markRowRead = async (item, { message = false, silent = false } = {}) => {
    const reads = rowReads.current;
    const key = `${message ? 'message' : 'activity'}:${item.id}`;
    if (readingRef.current || reads.has(key) || user?.id !== accountId.current) return;
    const snapshot = message ? item : new Set(item.notificationIds || [item.id]);
    reads.set(key, snapshot);
    setPendingReads(new Map(reads));
    try {
      if (message) await api.markConversationRead(item.id);
      else await readActivity(api, { ...item, id: item.readId || item.id });
      if (reads !== rowReads.current) return;
      onRead?.();

      // Apply after any earlier poll or pull so its stale response cannot
      // resurrect the badge. Keep unrelated paging and filter requests intact.
      if (inboxRequest.current) await inboxRequest.current;
      if (reads !== rowReads.current) return;
      if (message) {
        setConversations(rows => rows.map(row => readConversation(row, snapshot)));
      } else {
        activityRecords.current = activityRecords.current.map(record => readNotice(record, snapshot));
        setNotifications(rows => rows.map(row => readNotice(row, snapshot)));
      }
    } catch {
      if (!silent && reads === rowReads.current) {
        showToast('Couldn’t mark as read. Please try again.', 'error');
      }
    } finally {
      if (reads === rowReads.current) {
        reads.delete(key);
        setPendingReads(new Map(reads));
      }
    }
  };

  const handleNotificationPress = (item) => {
    if (item.type === 'post_removed') {
      setRemovalNotice({ id: item.id, title: item.title, body: item.body, userId: user?.id });
    } else {
      const destination = item.destination || notificationDestination(item);
      if (destination) nav.navigate(destination.name, destination.params);
    }
    if (!item.isRead) markRowRead(item, { silent: true });
  };

  const requestReview = async () => {
    if (!removalNotice || accountId.current !== removalNotice.userId) return;
    const reference = encodeURIComponent(`Borrowhood notice ${removalNotice.id}`);
    try {
      await Linking.openURL(`mailto:chris@borrowhood.co?subject=Review%20my%20removed%20post&body=${reference}`);
    } catch {
      if (accountId.current !== removalNotice.userId) return;
      showError({ title: 'Couldn’t open your email app', message: 'To request a review, email chris@borrowhood.co.' });
    }
  };

  const renderNotification = ({ item }) => (
    <InboxRow
      onPress={() => handleNotificationPress(item)}
      onRead={!item.isRead && !reading && !pendingReads.has(`activity:${item.id}`) ? () => markRowRead(item) : undefined}
      accessibilityLabel={[item.title, item.body].filter(Boolean).join('. ')}
      accessibilityValue={!item.isRead ? { text: 'Unread' } : undefined}
    >
      <View style={styles.iconContainer}>
        {item.exchange ? (
          <ShimmerImage source={item.exchange.listing?.photoUrl ? { uri: item.exchange.listing.photoUrl } : null}
            placeholderIcon={listingIcon(item.exchange)}
            category={item.exchange.listing?.category} title={item.exchange.listing?.title}
            style={styles.notifAvatar} />
        ) : !item.ownerMasked && !item.previewOnly && (item.fromUser?.profilePhotoUrl || item.fromUser?.firstName) ? (
          <NeighborAvatar name={item.fromUser.firstName} userId={item.fromUser.id || item.fromUserId}
            uri={item.fromUser.profilePhotoUrl} size={44} style={styles.notifAvatar} />
        ) : (
          <NotificationIcon notification={item} size={22} />
        )}
        {!item.isRead && <View testID="Inbox.activityUnreadDot" style={styles.activityUnreadDot} />}
      </View>
      <View style={styles.content}>
        <View style={styles.rowHeader}>
          <Text maxFontSizeMultiplier={1.4} style={[styles.activityTitle, !item.isRead && styles.activityTitleUnread]} numberOfLines={item.type === 'post_removed' ? undefined : 2}>
            {item.title}
          </Text>
          <Text maxFontSizeMultiplier={1.4} style={styles.time}>{getTimeAgo(item.createdAt)}</Text>
        </View>
        <Text style={[styles.lastMessage, item.queueListingId && styles.queueDescription, !item.isRead && styles.lastMessageUnread]} numberOfLines={item.type === 'post_removed' ? undefined : 3}>{item.body}</Text>
        {!!publicReplyRoute(item) && <Text style={styles.listingText}>Comment on a post</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
    </InboxRow>
  );

  const renderConversation = ({ item }) => {
    const community = item.kind === 'community';
    const name = community ? item.name || 'Your neighborhood'
      : [item.otherUser?.firstName, item.otherUser?.lastName].filter(Boolean).join(' ') || 'Neighbor';
    const unread = item.unreadCount > 0;
    const verified = !community && item.otherUser?.isVerified === true;
    const preview = conversationPreview(item);
    const thread = item.lastMessageParentId ? { threadId: item.lastMessageParentId } : {};
    const time = conversationTime(item.lastMessageAt);
    return (
      <InboxRow
        onRead={unread && !reading && !pendingReads.has(`message:${item.id}`) ? () => markRowRead(item, { message: true }) : undefined}
        accessibilityLabel={[unread && 'Unread', name, verified && 'Verified identity', thread.threadId && 'Reply', preview, time].filter(Boolean).join('. ')}
        onPress={() => community
          ? nav.navigate('CommunityChat', { communityId: item.communityId, communityName: item.name, ...thread })
          : nav.navigate('Chat', { conversationId: item.id, ...thread })}
      >
        {community ? (
          <ShimmerImage placeholderIcon="person" source={{ uri: item.photoUrl || item.otherUser?.profilePhotoUrl || null }} style={styles.avatar}
            placeholder={<View style={[styles.avatar, styles.groupAvatar]}>
              <Text maxFontSizeMultiplier={1.4} style={styles.initials}>{discussionInitials({ displayName: name })}</Text>
            </View>} />
        ) : (
          <NeighborAvatar name={name} userId={item.otherUser?.id}
            uri={item.photoUrl || item.otherUser?.profilePhotoUrl} size={46} />
        )}
        <View style={styles.content}>
          <View style={styles.rowHeader}>
            <View style={styles.identity}>
              <Text maxFontSizeMultiplier={1.4} style={[styles.name, unread && styles.nameUnread]} numberOfLines={1}>{name}</Text>
              {verified && <VerifiedBadge size={16} />}
            </View>
            <Text maxFontSizeMultiplier={1.4} style={styles.time}>{time}</Text>
            {unread && <View style={styles.unreadDot} />}
          </View>
          <Text style={[styles.lastMessage, unread && styles.lastMessageUnread]} numberOfLines={fontScale > 1.2 ? 2 : 1}>
            {thread.threadId ? <Text style={styles.replyPrefix}>Reply · </Text> : null}{preview}
          </Text>
        </View>
      </InboxRow>
    );
  };

  const renderRetry = message => (
    <View style={styles.retryNotice} accessibilityLiveRegion="polite">
      <Text style={styles.retryText}>{message}</Text>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} accessibilityRole="button" accessibilityLabel="Retry loading inbox" onPress={onRefresh} style={styles.textButton} disabled={isRefreshing}>
        <Text maxFontSizeMultiplier={1.4} style={styles.markAllBtn}>{isRefreshing ? 'Retrying…' : 'Retry'}</Text>
      </HapticPressable>
    </View>
  );

  return (
    <View style={styles.container}>
      <WoodlandHeader title="Inbox" backgroundColor={COLORS.surface} style={styles.header} titleRowStyle={styles.titleRow} rightElement={
        <View style={styles.headerActions}>
          {showFilter && <HapticPressable pressedBackgroundColor={COLORS.cardHover}
            style={[styles.filterButton, iconOnlyFilter && styles.optionsButton, unreadOnly && styles.activeFilter]}
            accessibilityLabel={unreadOnly ? 'Show all inbox items' : 'Show unread only'}
            onPress={() => selectUnreadOnly(!unreadOnly)}>
            {!iconOnlyFilter && <Text maxFontSizeMultiplier={1.4} style={styles.filterLabel}>
              {width < 360 ? 'Unread' : 'Unread only'}
            </Text>}
            <Ionicons name={unreadOnly ? 'close' : 'filter'} size={iconOnlyFilter ? 20 : 14} color={COLORS.primary} />
          </HapticPressable>}
          <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.optionsButton} accessibilityLabel="Inbox options"
            accessibilityHint={showFilter ? 'Mark this tab as read.' : 'Filter unread items or mark this tab as read.'}
            accessibilityState={{ disabled: isLoading || reading, expanded: optionsVisible, busy: reading }}
            disabled={isLoading || reading} onPress={() => setOptionsVisible(true)}>
            {reading ? <ActivityIndicator color={COLORS.spinner} size="small" />
              : <Ionicons name="ellipsis-horizontal" size={22} color={COLORS.primary} />}
          </HapticPressable>
        </View>
      }>
        <SegmentedControl
          testID="Inbox.segment"
          variant="underline"
          segments={[
            `Activity${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
            `Messages${unreadMessages > 0 ? ` (${unreadMessages})` : ''}`,
          ]}
          selectedIndex={activeTab === 1 ? 0 : 1}
          onIndexChange={index => { tabChosen.current = true; setActiveTab(index === 0 ? 1 : 0); }}
        />
      </WoodlandHeader>

      {isLoading ? (
        <View style={styles.skeletonContainer}>
          <SkeletonListItem />
          <SkeletonListItem />
          <SkeletonListItem />
          <SkeletonListItem />
        </View>
      ) : activeTab === 1 ? (
        <BorrowhoodRefreshList
          ref={listRef}
          savedOffsetRef={activityOffset}
          data={unreadOnly ? notifications.filter(item => !item.isRead) : notifications}
          testID="Inbox.list"
          key={`activity-${columns}`}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? { gap: SPACING.lg, alignItems: 'flex-start' } : undefined}
          renderItem={renderCell(renderNotification)}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingTop: SPACING.lg, paddingBottom: tabBarHeight + SPACING.lg }]}
          refreshing={isRefreshing}
          onRefresh={onRefresh}
          ListHeaderComponent={
            <>
              <ExchangeOverviewLink testID="Inbox.exchanges" count={exchangeCount} needsYou={needsYou} onPress={() => navigation.navigate('Exchanges')} />
              {(loadError.activity || loadError.exchanges) && renderRetry(loadError.activity && loadError.exchanges ? 'Couldn’t refresh activity and exchanges.' : loadError.activity ? 'Couldn’t refresh activity.' : 'Couldn’t refresh exchanges.')}
              {(canAsk || permission === 'denied') && (
                <HapticPressable pressedBackgroundColor={COLORS.cardHover}
                  style={styles.notifBannerInline}
                  accessibilityLabel={canAsk ? 'Turn on notifications' : 'Notifications are off. Open settings'}
                  onPress={enableNotifications}
                  haptic={null}
                >
                  <Ionicons name={canAsk ? 'notifications-outline' : 'notifications-off-outline'} size={17} color={COLORS.textSecondary} />
                  <Text style={styles.notifBannerInlineText}>{canAsk ? 'Get alerts for replies and pickups' : 'Notifications are off'}</Text>
                  <Text style={styles.notifSettings}>{canAsk ? 'Turn on' : 'Settings'}</Text>
                </HapticPressable>
              )}
            </>
          }
          ListFooterComponent={hasMore ? (
            <HapticPressable pressedBackgroundColor={COLORS.cardHover} onPress={loadOlder} disabled={isLoadingMore || isRefreshing} style={styles.olderButton} accessibilityRole="button">
              <Text maxFontSizeMultiplier={1.4} style={styles.markAllBtn}>{isLoadingMore ? 'Loading…' : 'Show older updates'}</Text>
            </HapticPressable>
          ) : null}
          ListEmptyComponent={unreadCount > 0 ? null :
            <View style={styles.emptyContainer}>
              <HeroIcon icon="notifications" size={80} />
              <Text style={styles.emptyTitle}>{loadError.activity ? 'Activity is unavailable' : unreadOnly ? 'No unread activity' : 'No activity yet'}</Text>
              {unreadOnly && !loadError.activity ? (
                <ActionButton label="Show all" onPress={() => selectUnreadOnly(false)} style={styles.showAllButton} />
              ) : <Text style={styles.emptySubtitle}>
                {loadError.activity ? 'Check your connection, then tap Retry.' : 'Requests, replies and pickup updates will appear here.'}
              </Text>}
            </View>
          }
        />
      ) : (
        <BorrowhoodRefreshList
          ref={listRef}
          savedOffsetRef={messagesOffset}
          data={unreadOnly ? conversations.filter(item => item.unreadCount > 0) : conversations}
          testID="Inbox.list"
          key={`messages-${columns}`}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? { gap: SPACING.lg, alignItems: 'flex-start' } : undefined}
          renderItem={renderCell(renderConversation)}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.listContent, { paddingBottom: tabBarHeight + SPACING.lg }]}
          refreshing={isRefreshing}
          onRefresh={onRefresh}
          ListHeaderComponent={<>
            {loadError.messages && renderRetry('Couldn’t refresh messages.')}
            {unconfirmed.map(({ conversationId, threadId, contextId, contextType, scope }) => {
              const name = conversations.find(row => row.id === conversationId)?.otherUser?.firstName;
              return <HapticPressable key={scope} style={styles.deliveryRow} accessibilityRole="button"
                onPress={() => nav.navigate('Chat', { conversationId, threadId, pendingReply: { threadId, contextId, contextType } })}>
                <View style={styles.content}>
                  <Text style={styles.name}>{name ? `Reply to ${name}` : 'Thread reply'}</Text>
                  <Text style={styles.lastMessage}>Delivery unconfirmed</Text>
                </View>
                <Text style={styles.markAllBtn}>Check</Text>
              </HapticPressable>;
            })}
          </>}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <HeroIcon icon="chatbubble" size={80} />
              <Text style={styles.emptyTitle}>{loadError.messages ? 'Messages are unavailable' : unreadOnly ? 'No unread messages' : 'No messages yet'}</Text>
              {unreadOnly && !loadError.messages ? (
                <ActionButton label="Show all" onPress={() => selectUnreadOnly(false)} style={styles.showAllButton} />
              ) : <Text style={styles.emptySubtitle}>
                {loadError.messages ? 'Check your connection, then tap Retry.' : 'Message a neighbor from an item or exchange to get started.'}
              </Text>}
            </View>
          }
        />
      )}
      {removalNotice && <ActionSheet isVisible onClose={() => setRemovalNotice(null)} variant="confirmation"
        title={removalNotice.title} message={removalNotice.body}
        actions={[{ label: 'Request review', primary: true, onPress: requestReview }]}
      />}
      <ActionSheet isVisible={optionsVisible} onClose={() => setOptionsVisible(false)} title="Inbox options" variant="options"
        actions={[
          ...showFilter ? [] : [{ label: 'Unread only', selected: false, icon: <Ionicons name="mail-unread" size={24} color={COLORS.primary} />, onPress: () => {
            setOptionsVisible(false);
            selectUnreadOnly(true);
          } }],
          { label: 'Mark all as read', disabled: pendingReads.size > 0, icon: <Ionicons name="messages-read" size={24} color={COLORS.primary} />, onPress: () => {
            setOptionsVisible(false);
            handleMarkAllRead();
          } },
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
  header: { paddingBottom: 0, paddingHorizontal: SPACING.lg },
  titleRow: { marginBottom: SPACING.xs },
  skeletonContainer: {
    padding: SPACING.lg,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  optionsButton: {
    width: 44, height: 44, borderRadius: RADIUS.full,
    alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.materials.thick,
  },
  filterButton: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: SPACING.xs,
    paddingHorizontal: SPACING.sm, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.borderGreenStrong, backgroundColor: COLORS.materials.thick,
  },
  activeFilter: { backgroundColor: COLORS.primaryMuted },
  filterLabel: { ...TYPOGRAPHY.footnote, color: COLORS.primary },
  showAllButton: { marginTop: SPACING.lg, minWidth: 120, maxWidth: '100%' },
  textButton: { minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderWidth: 1, borderColor: COLORS.primary, borderRadius: RADIUS.md, backgroundColor: COLORS.surface, flexShrink: 1 },
  retryNotice: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.sm, marginBottom: SPACING.md, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceElevated },
  retryText: { ...TYPOGRAPHY.footnote, flex: 1, color: COLORS.textSecondary },
  olderButton: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, marginVertical: SPACING.sm },
  markAllBtn: { ...TYPOGRAPHY.buttonCaption,
    color: COLORS.primary,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    flexGrow: 1,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryMuted,
  },
  groupAvatar: { backgroundColor: COLORS.infoMuted },
  initials: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primaryDark },
  iconContainer: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  notifAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
  },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  activityUnreadDot: {
    position: 'absolute', top: -2, end: -2, width: 14, height: 14, borderRadius: 7,
    borderWidth: 2, borderColor: COLORS.surface, backgroundColor: COLORS.primary,
  },
  content: {
    flex: 1,
    minWidth: 0,
    minHeight: 82,
    paddingVertical: SPACING.lg,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  rowHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  activityTitle: { ...TYPOGRAPHY.subheadline, color: COLORS.text, flex: 1 },
  activityTitleUnread: { fontFamily: 'DMSans_700Bold', fontWeight: '700', color: COLORS.primaryDark },
  queueDescription: { color: COLORS.primary },
  name: { ...TYPOGRAPHY.button, flexShrink: 1, color: COLORS.text },
  nameUnread: { fontFamily: 'DMSans_600SemiBold', fontWeight: '600', color: COLORS.primaryDark },
  time: { ...TYPOGRAPHY.caption1, color: COLORS.textMuted },
  listingText: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
  },
  deliveryRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
    backgroundColor: COLORS.background, padding: SPACING.md, marginVertical: SPACING.xs, borderRadius: RADIUS.lg },
  replyPrefix: { ...TYPOGRAPHY.buttonCaption, color: COLORS.primary },
  lastMessage: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  lastMessageUnread: {
    fontFamily: 'DMSans_500Medium',
    color: COLORS.text,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    margin: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginTop: SPACING.lg,
  },
  emptySubtitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    textAlign: 'center',
    paddingHorizontal: SPACING.xxl,
  },
  notifBannerInline: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  notifSettings: { ...TYPOGRAPHY.buttonCaption, color: COLORS.primary, flexShrink: 1 },
  notifBannerInlineText: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    flex: 1,
  },
});
