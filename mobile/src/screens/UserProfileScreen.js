import { friendshipLabel, requestOrAcceptFriend } from '../utils/friendship';
import MemberSummary from '../components/MemberSummary';
import { VerificationDetailsRow } from '../components/VerifiedBadge';
import { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '../components/Icon';
import ShimmerImage from '../components/ShimmerImage';
import HapticPressable from '../components/HapticPressable';
import ActionSheet from '../components/ActionSheet';
import UserSafetyActions from '../components/UserSafetyActions';
import { useAuth } from '../context/AuthContext';
import { useError } from '../context/ErrorContext';
import api from '../services/api';
import { haptics } from '../utils/haptics';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

import useNavigationTask from '../hooks/useNavigationTask';

export default function UserProfileScreen({ route, navigation }) {
  const startNavigationTask = useNavigationTask(navigation, route.params.id);
  const { id } = route.params;
  const { user: currentUser } = useAuth();
  const { showError } = useError();
  const [user, setUser] = useState(null);
  const [retry, setRetry] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [friendship, setFriendship] = useState('none');
  const [isAddingFriend, setIsAddingFriend] = useState(false);
  const [removeFriendSheetVisible, setRemoveFriendSheetVisible] = useState(false);
  const [messagesBlocked, setMessagesBlocked] = useState(false);
  const friendshipRevision = useRef(0);

  const isOwnProfile = String(currentUser?.id) === String(id);
  const isFriend = friendship === 'accepted';
  const requestPending = friendship === 'pending';
  const friendActionLabel = friendshipLabel(friendship);

  useEffect(() => {
    let mounted = true;
    let revision = 0;
    setMessagesBlocked(false);
    setUser(null);
    setFriendship('none');
    setIsLoading(true);
    const fetchProfile = async () => {
      const current = ++revision;
      const beforeAction = friendshipRevision.current;
      try {
        const data = await api.getUser(id);
        // Retain compatibility while the server update rolls out.
        const status = data.friendship?.status ?? ((await api.getFriends()).some(f => f.id === id) ? 'accepted' : 'none');
        if (!mounted || current !== revision) return;
        setLoadFailed(false);
        setUser(data);
        if (beforeAction === friendshipRevision.current) setFriendship(status);
      } catch (error) {
        if (mounted && current === revision) {
          const unavailable = [403, 404].includes(error.status);
          if (unavailable) setUser(null);
          setLoadFailed(!unavailable);
        }
        console.error('Failed to fetch user:', error);
      } finally {
        if (mounted && current === revision) setIsLoading(false);
      }
    };
    fetchProfile();
    const unsubscribe = navigation.addListener('focus', fetchProfile);
    return () => { mounted = false; unsubscribe(); };
  }, [id, navigation, retry]);

  const handleAddFriend = async () => {
    if (isAddingFriend || requestPending || isOwnProfile) return;
    friendshipRevision.current += 1;
    setIsAddingFriend(true);
    try {
      const status = await requestOrAcceptFriend({ id, friendship: friendship === 'received' ? user.friendship : undefined });
      setFriendship(status);
      haptics.selection();
    } catch (error) {
      showError('Could not send friend request', 'Please try again.');
    } finally {
      setIsAddingFriend(false);
    }
  };

  const handleRemoveFriend = async () => {
    friendshipRevision.current += 1;
    setIsAddingFriend(true);
    try {
      await api.removeFriend(id);
      setFriendship('none');
    } catch (error) {
      showError('Could not remove friend', 'Please try again.');
    } finally {
      setIsAddingFriend(false);
    }
  };

  const handleMessage = async () => {
    const isCurrent = startNavigationTask();
    try {
      const conversations = await api.getConversations();
      if (!isCurrent()) return;
      const existing = conversations.find(c => c.otherUser?.id === id);
      if (existing) {
        navigation.navigate('Chat', { conversationId: existing.id });
      } else {
        navigation.navigate('Chat', { recipientId: id, listing: null });
      }
    } catch {
      if (isCurrent()) navigation.navigate('Chat', { recipientId: id, listing: null });
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.spinner} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.errorContainer}>
        <Text accessibilityRole="alert" style={styles.errorText}>{loadFailed ? 'Couldn’t load this profile.' : 'Profile unavailable'}</Text>
        {loadFailed && <HapticPressable style={styles.retry} onPress={() => setRetry(count => count + 1)}>
          <Text style={styles.friendButtonText}>Try again</Text>
        </HapticPressable>}
      </View>
    );
  }

  const name = user.displayName || [user.firstName, user.lastName].filter(Boolean).join(' ');
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
  const location = [user.city, user.state].filter(Boolean).join(', ');
  const joined = user.memberSince ? new Date(user.memberSince) : null;
  const joinedText = joined && Number.isFinite(joined.getTime())
    ? 'Joined ' + joined.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : null;
  const meta = [location, joinedText].filter(Boolean).join('  ·  ');

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ShimmerImage placeholderIcon="person" source={{ uri: user.profilePhotoUrl || null }} style={styles.avatar}
          placeholder={initials ? <View style={styles.avatar} accessible={false}>
            <Text maxFontSizeMultiplier={1.4} style={styles.initials}>{initials}</Text>
          </View> : undefined} />
        <MemberSummary user={user} centered profileHeader isOwnProfile={isOwnProfile} profileMeta={<>
          {!!meta && <Text style={styles.meta}>{meta}</Text>}
          {!!user.bio && <Text style={styles.bio}>{user.bio}</Text>}
          {!isOwnProfile && (
            <View style={styles.actionButtons}>
              <HapticPressable scaleDown={0.97} style={[styles.actionButton, styles.messageButton]}
                onPress={handleMessage} disabled={messagesBlocked}>
                <Text style={styles.messageButtonText}>{messagesBlocked ? 'Blocked' : 'Message'}</Text>
              </HapticPressable>
              <HapticPressable scaleDown={0.97}
                style={[styles.actionButton, styles.friendButton, requestPending && { opacity: 1 }]}
                onPress={isFriend ? () => setRemoveFriendSheetVisible(true) : handleAddFriend}
                accessibilityLabel={friendActionLabel}
                disabled={messagesBlocked || isAddingFriend || requestPending}
              >
                {isAddingFriend ? <ActivityIndicator size="small" color={COLORS.primary} /> : <>
                  {(isFriend || requestPending) && (
                    <Ionicons name={isFriend ? 'checkmark' : 'time-outline'} size={18} color={COLORS.primary} />
                  )}
                  <Text style={styles.friendButtonText}>{friendActionLabel}</Text>
                </>}
              </HapticPressable>
            </View>
          )}
        </>}>
          <Text style={styles.name} accessibilityRole="header">{name}</Text>
        </MemberSummary>
        {user.isVerified === true && <VerificationDetailsRow />}
        {!isOwnProfile && (
          <UserSafetyActions key={id} userId={id} name={user.firstName} variant="profile" onBlockChange={setMessagesBlocked} />
        )}
      </ScrollView>

      <ActionSheet
        isVisible={removeFriendSheetVisible}
        onClose={() => setRemoveFriendSheetVisible(false)}
        title="Remove friend"
        message={`Remove ${user.firstName} from your friends?`}
        actions={[
          {
            label: 'Remove',
            destructive: true,
            onPress: handleRemoveFriend,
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  retry: { padding: SPACING.md, minHeight: 44 },
  errorText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
  },
  content: { width: '100%', maxWidth: 568, alignSelf: 'center', padding: SPACING.xl },
  avatar: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: COLORS.primaryMuted,
    alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.md,
  },
  initials: { ...TYPOGRAPHY.h1, color: COLORS.primary },
  name: { ...TYPOGRAPHY.h1, flexShrink: 1, textAlign: 'center', color: COLORS.text },
  meta: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary, textAlign: 'center' },
  bio: { alignSelf: 'stretch', ...TYPOGRAPHY.body, color: COLORS.text, marginTop: SPACING.lg },
  actionButtons: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', marginTop: SPACING.lg, gap: SPACING.md },
  actionButton: {
    flexGrow: 1, flexBasis: 128, minHeight: 52, padding: SPACING.sm, borderRadius: RADIUS.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.xs,
  },
  messageButton: { backgroundColor: COLORS.primary },
  messageButtonText: { ...TYPOGRAPHY.button, flexShrink: 1, color: COLORS.white, textAlign: 'center' },
  friendButton: { borderWidth: 1, borderColor: COLORS.primary },
  friendButtonText: { ...TYPOGRAPHY.button, flexShrink: 1, color: COLORS.primary, textAlign: 'center' },
});
