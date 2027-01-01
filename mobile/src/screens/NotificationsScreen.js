import RefreshControl from '../components/HapticRefreshControl';
import NotificationIcon from '../components/NotificationIcon';
import { notificationDestination } from '../utils/notificationDestination';
import { groupRequestNotifications, readActivity } from '../utils/requestActivity';
import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList, } from 'react-native';
import HeroIcon from '../components/HeroIcon';
import api from '../services/api';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY, ANIMATION  } from '../utils/config';
import HapticPressable from '../components/HapticPressable';
import BlurCard from '../components/BlurCard';
import AnimatedCard from '../components/AnimatedCard';
import ActionSheet from '../components/ActionSheet';
import { haptics } from '../utils/haptics';



export default function NotificationsScreen({ navigation }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showMarkAllSheet, setShowMarkAllSheet] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const [data, transactions] = await Promise.all([api.getNotifications(), api.getTransactions({ view: 'inbox' }).catch(() => [])]);
      const visible = groupRequestNotifications(data.notifications.filter(item => item.type !== 'item_match'), transactions || []);
      setNotifications(visible);
      setUnreadCount(Math.max(0, data.unreadCount - (data.notifications.filter(item => !item.isRead).length - visible.filter(item => !item.isRead).length)));
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchNotifications();
    });
    return unsubscribe;
  }, [navigation, fetchNotifications]);

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchNotifications();
  };

  const handleMarkRead = async (item) => {
    try {
      await readActivity(api, item);
      setNotifications(prev =>
        prev.map(n => n.id === item.id ? { ...n, isRead: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);

    } catch (error) {
      console.error('Failed to mark all as read:', error);

    }
  };

  const handleNotificationPress = (notification) => {
    if (!notification.isRead) {
      handleMarkRead(notification);
    }


    const destination = notificationDestination(notification);
    if (destination) navigation.navigate(destination.name, destination.params);
  };

  const getTimeAgo = (date) => {
    const now = new Date();
    const diff = now - new Date(date);
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return new Date(date).toLocaleDateString();
  };

  const renderItem = ({ item, index }) => (
    <AnimatedCard index={index}>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover}
        style={[styles.card, !item.isRead && styles.cardUnread]}
        onPress={() => handleNotificationPress(item)}
        haptic={null}
      >
        <NotificationIcon notification={item} size={22} />
        <View style={styles.cardContent}>
          <Text style={[styles.title, !item.isRead && styles.titleUnread]}>
            {item.title}
          </Text>
          <Text style={[styles.body, !item.isRead && styles.bodyUnread]} numberOfLines={2}>{item.body}</Text>
          <Text maxFontSizeMultiplier={1.4} style={styles.time}>{getTimeAgo(item.createdAt)}</Text>
        </View>
        {!item.isRead && <View style={styles.unreadDot} />}
      </HapticPressable>
    </AnimatedCard>
  );

  return (
    <View style={styles.container}>
      {unreadCount > 0 && (
        <View style={styles.header}>
          <Text maxFontSizeMultiplier={1.4} style={styles.unreadLabel}>{unreadCount} unread</Text>
          <HapticPressable pressedBackgroundColor={COLORS.cardHover}
            onPress={handleMarkAllRead}
            haptic={null}
          >
            <Text style={styles.markAllRead}>Mark all read</Text>
          </HapticPressable>
        </View>
      )}

      <FlatList
        data={notifications}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={COLORS.spinner} colors={[COLORS.spinner]} />
        }
        ListEmptyComponent={
          !isLoading && (
            <View style={styles.emptyContainer}>
              <HeroIcon icon="notifications-off-outline" size={80} />
              <Text style={styles.emptyTitle}>No notifications</Text>
              <Text style={styles.emptySubtitle}>
                You'll be notified about borrow requests and updates
              </Text>
            </View>
          )
        }

      />

      <ActionSheet
        isVisible={showMarkAllSheet}
        onClose={() => setShowMarkAllSheet(false)}
        title="Mark All Read"
        message={`Mark all ${unreadCount} notifications as read?`}
        actions={[
          {
            label: 'Mark All as Read',
            onPress: handleMarkAllRead,
          },
        ]}
        cancelLabel="Cancel"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
  },
  unreadLabel: { ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.text,
   fontFamily: 'DMSans_500Medium'
  },
  markAllRead: { ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.primary,
   fontFamily: 'DMSans_500Medium'
  },
  listContent: {
    padding: SPACING.lg,
  },
  card: { ...CARD_SURFACE,
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    marginBottom: SPACING.sm,
    alignItems: 'flex-start',
    gap: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardUnread: {
    backgroundColor: COLORS.tints.primary08,
    borderColor: COLORS.tints.primary20,
  },
  cardContent: {
    flex: 1,
  },
  title: { ...TYPOGRAPHY.bodySmall,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
   fontFamily: 'DMSans_500Medium'
  },
  titleUnread: { fontFamily: 'DMSans_500Medium',
    fontWeight: '500',
    color: COLORS.text,
  },
  body: {
    ...TYPOGRAPHY.footnote,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  bodyUnread: { fontFamily: 'DMSans_400Regular',
    fontWeight: '400',
    color: COLORS.text,
  },
  time: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginTop: SPACING.xs + 2,
  },
  emptyContainer: {
    flex: 1,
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
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
});
