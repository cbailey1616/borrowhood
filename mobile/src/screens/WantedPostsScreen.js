import RefreshControl from '../components/HapticRefreshControl';
import { shortAuthorName } from '../utils/listingPresentation';
import RequestTypeIcon from '../components/RequestTypeIcon';
import TextInput from '../components/AppTextInput';
import NeighborAvatar from '../components/NeighborAvatar';
import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
} from 'react-native';
import { Ionicons } from '../components/Icon';
import api from '../services/api';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import HapticPressable from '../components/HapticPressable';

import ActionSheet from '../components/ActionSheet';

export default function WantedPostsScreen({ navigation }) {
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);

  const fetchRequests = useCallback(async () => {
    try {
      const params = searchQuery ? { search: searchQuery } : {};
      const data = await api.getRequests(params);
      setRequests(data);
    } catch (error) {
      console.error('Failed to fetch requests:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchRequests();
    });
    return unsubscribe;
  }, [navigation, fetchRequests]);

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchRequests();
  };

  const formatDateRange = (from, until) => {
    if (!from && !until) return null;
    const fromDate = from ? new Date(from).toLocaleDateString() : '';
    const untilDate = until ? new Date(until).toLocaleDateString() : '';
    if (from && until) return `${fromDate} - ${untilDate}`;
    if (from) return `From ${fromDate}`;
    return `Until ${untilDate}`;
  };

  const renderItem = ({ item }) => (
    <HapticPressable
      onPress={() => navigation.navigate('RequestDetail', { id: item.id })}

    >
      <View style={[styles.cardBox, styles.card]}>
        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            {!item.ownerMasked && !item.previewOnly && <NeighborAvatar name={shortAuthorName(item.requester)}
              userId={item.requester?.id} uri={item.requester?.profilePhotoUrl} size={40} style={styles.avatar} />}
            <View style={styles.requesterInfo}>
              <Text style={styles.requesterName}>
                {item.ownerMasked || item.previewOnly ? 'Identity hidden' : shortAuthorName(item.requester)}
              </Text>
              <Text maxFontSizeMultiplier={1.4} style={styles.timeAgo}>
                {new Date(item.createdAt).toLocaleDateString()}
              </Text>
            </View>
          </View>

          <Text style={styles.cardTitle}>{item.title}</Text>
          {item.description && (
            <Text style={styles.cardDescription} numberOfLines={2}>
              {item.description}
            </Text>
          )}

          {(item.neededFrom || item.neededUntil) && (
            <View style={styles.dateRow}>
              <Ionicons name="calendar-outline" size={14} color={COLORS.textSecondary} />
              <Text maxFontSizeMultiplier={1.4} style={styles.dateText}>
                {formatDateRange(item.neededFrom, item.neededUntil)}
              </Text>
            </View>
          )}

          {item.category && (
            <View style={styles.categoryBadge}>
              <Text maxFontSizeMultiplier={1.4} style={styles.categoryText}>{item.category}</Text>
            </View>
          )}

          <HapticPressable scaleDown={0.97}
            style={styles.haveThisButton}
            onPress={() => setSelectedRequest(item)}

          >
            <RequestTypeIcon type="service" size={18} />
            <Text maxFontSizeMultiplier={1.4} style={styles.haveThisText}>I Can Help</Text>
          </HapticPressable>
        </View>
      </View>
    </HapticPressable>
  );

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={COLORS.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search wanted posts..."
          placeholderTextColor={COLORS.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={fetchRequests}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <HapticPressable onPress={() => setSearchQuery('')} >
            <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
          </HapticPressable>
        )}
      </View>

      <FlatList keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        data={requests}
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
              <Ionicons name="search-outline" size={64} color={COLORS.gray[700]} />
              <Text style={styles.emptyTitle}>No wanted posts yet</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery
                  ? 'Try adjusting your search'
                  : 'Neighbors can post items or help they’re looking for here'}
              </Text>
            </View>
          )
        }
      />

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
  cardBox: { ...CARD_SURFACE },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    margin: SPACING.lg,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    gap: SPACING.md,
  },
  searchInput: {
    flex: 1,
    ...TYPOGRAPHY.body,
    color: COLORS.text,
  },
  listContent: {
    padding: SPACING.lg,
    paddingTop: SPACING.sm,
  },
  card: {
    marginBottom: SPACING.md,
  },
  cardContent: {
    padding: SPACING.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  avatar: {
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
    ...TYPOGRAPHY.buttonCaption,
    color: COLORS.text,
  },
  timeAgo: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  cardTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  cardDescription: {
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
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.separator,
    paddingHorizontal: SPACING.md - 2,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.xs,
    marginBottom: SPACING.md,
  },
  categoryText: {
    ...TYPOGRAPHY.caption1,
    color: COLORS.textSecondary,
  },
  haveThisButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md - 2,
    borderWidth: 1,
    borderColor: COLORS.primary,
    gap: SPACING.sm,
  },
  haveThisText: {
    ...TYPOGRAPHY.buttonCaption,
    color: COLORS.primary,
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
    paddingHorizontal: SPACING.xxl,
  },
});
