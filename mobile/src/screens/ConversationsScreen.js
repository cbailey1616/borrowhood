import RefreshControl from '../components/HapticRefreshControl';
import ShimmerImage from '../components/ShimmerImage';
import NeighborAvatar from '../components/NeighborAvatar';
import LayeredCard from '../components/LayeredCard';
import { communityMessageContent } from '../utils/communityChatPhoto';
import { messagePresentation } from '../utils/conversationContext';
import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
} from 'react-native';
import { Ionicons } from '../components/Icon';
import HeroIcon from '../components/HeroIcon';
import HapticPressable from '../components/HapticPressable';
import api from '../services/api';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

export default function ConversationsScreen({ navigation, onRead, selectedId, onSelect }) {
  const [conversations, setConversations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchConversations = useCallback(async () => {
    try {
      const data = await api.getConversations();
      setConversations(data);
    } catch (error) {
      console.error('Failed to fetch conversations:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Refresh badge count when returning to this screen
  useEffect(() => {
    const unsubscribeFocus = navigation.addListener('focus', () => {
      if (onRead) onRead();
    });
    return unsubscribeFocus;
  }, [navigation, onRead]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchConversations();
    });
    return unsubscribe;
  }, [navigation, fetchConversations]);

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchConversations();
  };

  const getTimeAgo = (date) => {
    if (!date) return '';
    const now = new Date();
    const diff = now - new Date(date);
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m`;
    if (hours < 24) return `${hours}h`;
    if (days < 7) return `${days}d`;
    return new Date(date).toLocaleDateString();
  };

  const renderItem = ({ item }) => (
    <LayeredCard style={styles.cardDepth}>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover}
        haptic={null}
        style={[styles.card, selectedId === item.id && { backgroundColor: COLORS.primaryMuted }]}
        accessibilityState={{ selected: selectedId === item.id }}
        onPress={() => {
          const thread = item.lastMessageParentId ? { threadId: item.lastMessageParentId } : {};
          if (item.kind === 'community') navigation.navigate('CommunityChat', { communityId: item.communityId, communityName: item.name, ...thread });
          else if (onSelect) onSelect(item.id, thread);
          else navigation.navigate('Chat', { conversationId: item.id, ...thread });
        }}
      >
        <View style={styles.avatarContainer}>
          {item.kind === 'community' ? (
            <ShimmerImage placeholderIcon="people" source={{ uri: item.photoUrl || item.otherUser?.profilePhotoUrl || null }} style={styles.avatar} />
          ) : (
            <NeighborAvatar name={[item.otherUser?.firstName, item.otherUser?.lastName].filter(Boolean).join(' ')}
              userId={item.otherUser?.id} uri={item.photoUrl || item.otherUser?.profilePhotoUrl} size={50} style={styles.avatar} />
          )}
          {item.unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text maxFontSizeMultiplier={1.4} style={styles.unreadCount}>
                {item.unreadCount > 9 ? '9+' : item.unreadCount}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.content}>
          <View style={styles.headerRow}>
            <Text maxFontSizeMultiplier={1.4} numberOfLines={1} style={[styles.name, { flex: 1 }, item.unreadCount > 0 && styles.nameUnread]}>
              {item.kind === 'community' ? item.name : [item.otherUser?.firstName || 'Unknown', item.otherUser?.lastName].filter(Boolean).join(' ')}
            </Text>
            <Text maxFontSizeMultiplier={1.4} style={styles.time}>{getTimeAgo(item.lastMessageAt)}</Text>
          </View>

          <Text maxFontSizeMultiplier={1.4}
            style={[styles.lastMessage, item.unreadCount > 0 && styles.lastMessageUnread]}
            numberOfLines={1}
          >
            {item.lastMessageParentId ? 'Reply · ' : ''}{(item.kind === 'community' ? communityMessageContent(item.lastMessage || '') : messagePresentation(item.lastMessage)).text || (item.lastMessage ? 'Shared a post' : 'No messages yet')}
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={20} color={COLORS.gray[600]} />
      </HapticPressable>
    </LayeredCard>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={conversations}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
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
              <HeroIcon icon="chatbubbles-outline" size={80} />
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptySubtitle}>
                Start a conversation by messaging someone about an item
              </Text>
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
    flexGrow: 1,
  },
  cardDepth: { marginHorizontal: SPACING.lg, marginBottom: SPACING.md },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    gap: SPACING.md,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: COLORS.gray[700],
  },
  unreadBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.sm + 2,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs + 2,
  },
  unreadCount: {
    ...TYPOGRAPHY.caption,
    color: COLORS.white,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  content: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  name: {
    ...TYPOGRAPHY.body,
    fontWeight: '500',
    color: COLORS.text,
    fontFamily: 'DMSans_500Medium',
  },
  nameUnread: {
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
  time: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textMuted,
  },
  lastMessage: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  lastMessageUnread: {
    color: COLORS.text,
    fontWeight: '400',
  },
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
  },
  emptySubtitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
    paddingHorizontal: SPACING.xxl,
    fontWeight: '500',
    fontFamily: 'DMSans_500Medium',
  },
});
