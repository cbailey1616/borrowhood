import RefreshControl from '../components/HapticRefreshControl';
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, ActivityIndicator, AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { randomUUID } from 'expo-crypto';
import { Image as Illustration } from 'expo-image';
import { useAuth } from '../context/AuthContext';
import HapticPressable from '../components/HapticPressable';
import LayeredCard from '../components/LayeredCard';
import { Ionicons } from '../components/Icon';
import api from '../services/api';
import { CARD_SURFACE, COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import { COVER_ASPECT } from '../utils/coverCrop';
import { svgDataUri } from '../utils/svgSource';

const { ink, sage, honey } = COLORS.illustration;
const announcementIcon = { uri: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"
  fill="none" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
  <g transform="rotate(-14 16 20)">
    <path d="M7 23l1 9q0 2 2 2h2q2 0 1-2l-2-9Z" fill="${sage}"/>
    <path d="M23 9Q14 15 6 15a5 5 0 0 0 0 10q8 0 17 5Z" fill="${honey}"/>
    <rect x="21" y="8" width="5" height="23" rx="2.5" fill="${sage}"/>
    <path d="M31 13l5-3m-4 10h6m-7 7 5 3"/>
  </g>
</svg>`) };

export default function MyCommunityScreen({ navigation, route }) {
  const { user } = useAuth();
  const [membership, setMembership] = useState({ userId: null, communities: [], loading: true, error: false });
  const [selectedId, setSelectedId] = useState(route?.params?.communityId || null);
  const [reload, setReload] = useState(0);
  const [chat, setChat] = useState({ key: null, data: null, loading: true, error: false });
  const [failedCover, setFailedCover] = useState(null);
  const requestedId = route?.params?.communityId;
  const retry = () => setReload(n => n + 1);

  useFocusEffect(useCallback(() => {
    let active = true;
    const userId = user?.id;
    setMembership(old => ({ userId, communities: old.userId === userId ? old.communities : [], loading: true, error: false }));
    api.getCommunities({ member: 'true' }).then(result => {
      if (!active) return;
      if (!Array.isArray(result)) throw new Error('Invalid membership response');
      // This endpoint already returns explicit memberships. Older neighborhoods
      // may carry a geographic town label; that does not change membership.
      setMembership({ userId, communities: result, loading: false, error: false });
      setSelectedId(old => requestedId && result.some(c => c.id === requestedId)
        ? requestedId : result.some(c => c.id === old) ? old : result[0]?.id);
    }).catch(() => {
      if (active) setMembership(old => ({ ...old, loading: false, error: true }));
    });
    return () => { active = false; };
  }, [user?.id, requestedId, reload]));

  const currentUser = membership.userId === user?.id;
  const communities = currentUser ? membership.communities : [];
  const community = communities.find(c => c.id === selectedId) || communities[0];
  const loading = !currentUser || membership.loading;
  const error = currentUser && membership.error;
  const communityId = community?.id;
  const chatKey = `${user?.id}:${communityId}`;
  const canManage = !!community && (community.role === 'organizer' || user?.isAdmin);
  const coverKey = `${user?.id}:${communityId}:${community?.bannerUrl}`;

  useFocusEffect(useCallback(() => {
    if (!communityId) return undefined;
    let active = true;
    let request = 0;
    setChat(old => old.key === chatKey ? old : { key: chatKey, data: null, loading: true, error: false });
    const refresh = async () => {
      const current = ++request;
      try {
        const data = await api.getCommunityChatSummary(communityId);
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid chat preview');
        if (active && current === request) setChat({ key: chatKey, data, loading: false, error: false });
      } catch {
        if (active && current === request) setChat({ key: chatKey, data: null, loading: false, error: true });
      }
    };
    refresh();
    const timer = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [communityId, chatKey, reload]));

  const preview = chat.key === chatKey ? chat : null;
  const unreadCount = Math.max(0, Number(preview?.data?.unreadCount) || 0);
  const announcement = community?.announcement?.trim();
  const chatNote = !preview || preview.loading ? 'Loading chat…' : preview.error ? 'Open neighborhood chat'
    : preview.data?.lastMessage || 'Say hello to your neighbors.';

  if (!community && loading) return <View style={styles.loading}><ActivityIndicator size="large" color={COLORS.spinner} /></View>;

  if (!community) return <View style={styles.page}><ScrollView contentContainerStyle={styles.stateContent}>
    <LayeredCard style={styles.stateCard} radius={RADIUS.xl}>
      <View style={styles.stateIcon}><Ionicons name="home" size={44} illustrated color={COLORS.primary} /></View>
      <Text style={styles.stateTitle} accessibilityRole="header">{error ? 'Couldn’t load your neighborhood' : 'Meet your neighbors'}</Text>
      <Text style={styles.stateDescription}>{error ? 'Check your connection and try again.' : 'Join a neighborhood to chat and share.'}</Text>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} accessibilityRole="button" style={styles.stateButton}
        onPress={error ? retry : () => navigation.navigate('JoinCommunity')}>
        <Text style={styles.stateButtonText}>{error ? 'Try again' : 'Find your neighborhood'}</Text>
        {!error && <Ionicons name="arrow-forward" size={20} color={COLORS.surface} />}
      </HapticPressable>
    </LayeredCard>
  </ScrollView></View>;

  return <ScrollView style={styles.page} contentContainerStyle={styles.overviewContent}
    refreshControl={<RefreshControl refreshing={loading} onRefresh={retry} tintColor={COLORS.spinner} colors={[COLORS.spinner]} />}>
    {error && <HapticPressable pressedBackgroundColor={COLORS.cardHover} accessibilityRole="button" accessibilityLabel="Retry loading neighborhoods" style={styles.refreshError} onPress={retry}>
      <Text style={styles.description}>Couldn’t refresh. Tap to retry.</Text>
    </HapticPressable>}
    {communities.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selector}>
      {communities.map(c => <HapticPressable haptic="selection" pressedBackgroundColor={COLORS.cardHover} key={c.id} onPress={() => setSelectedId(c.id)} accessibilityRole="button"
        accessibilityState={{ selected: c.id === community.id }} style={[styles.chip, c.id === community.id && styles.selected]}>
        <Text style={{ color: c.id === community.id ? COLORS.surface : COLORS.primary }}>{c.name}</Text>
      </HapticPressable>)}
    </ScrollView>}
    <View style={styles.hero}>
      <View style={styles.heroContent}>
      {community.bannerUrl && failedCover !== coverKey
        ? <Image source={{ uri: community.bannerUrl }} style={styles.cover} resizeMode="cover"
          accessibilityLabel={`${community.name} cover`} onError={() => setFailedCover(coverKey)} />
        : (community.bannerUrl || canManage) && <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={[styles.cover, styles.coverFallback]} accessibilityRole="button"
          onPress={community.bannerUrl ? () => { setFailedCover(null); retry(); }
            : () => navigation.navigate('CommunitySettings', { id: community.id, editCover: true })}>
          <Ionicons name={community.bannerUrl ? 'refresh-outline' : 'camera-outline'} size={26} color={COLORS.primary} />
          <Text style={styles.description}>{community.bannerUrl ? 'Reload cover photo' : 'Add cover photo'}</Text>
        </HapticPressable>}
      <View style={styles.titleRow}>
        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={2} accessibilityRole="header">{community.name}</Text>
          <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.members} accessibilityRole="button" accessibilityLabel="View neighbors"
            onPress={() => navigation.navigate('CommunityMembers', { id: community.id, role: community.role })}>
            <Ionicons name="people-outline" size={18} color={COLORS.primary} />
            <Text style={styles.description}>{community.memberCount ?? 0} neighbors</Text>
            <Ionicons name="chevron-forward" size={14} color={COLORS.primary} />
          </HapticPressable>
        </View>
        <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.button} accessibilityRole="button" accessibilityLabel="Invite neighbors"
          onPress={() => navigation.navigate('InviteMembers', { communityId: community.id })}>
          <Text style={styles.buttonText}>+ Invite</Text>
        </HapticPressable>
      </View>
      </View>
      {!!announcement && <View style={styles.announcement}>
        <Illustration source={announcementIcon} style={styles.announcementIcon} accessible={false} />
        <View style={styles.announcementCopy}>
          <Text style={styles.announcementTitle} accessibilityRole="header">Announcement</Text>
          <Text style={styles.announcementBody}>{announcement}</Text>
        </View>
      </View>}
    </View>
    <View style={styles.shortcuts}>
      <LayeredCard style={styles.shortcutGroup}>
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.shortcut} accessibilityRole="button" accessibilityLabel="Neighborhood chat"
        accessibilityHint={unreadCount ? `${unreadCount} unread messages` : 'Open your neighborhood chat'}
        onPress={() => navigation.navigate('CommunityChat', { communityId: community.id, communityName: community.name, memberCount: community.memberCount })}>
        <Ionicons name="chatbubble-ellipses" size={22} color={COLORS.textSecondary} />
        <View style={styles.shortcutText}>
          <Text style={styles.shortcutTitle}>Neighborhood chat</Text>
          <Text style={styles.description} numberOfLines={2}>{chatNote}</Text>
        </View>
        {unreadCount > 0 && <View style={styles.unread}><Text maxFontSizeMultiplier={1.4} style={styles.unreadText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View>}
        <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
      </HapticPressable>
      <View style={styles.shortcutSeparator} />
      <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.shortcut} accessibilityRole="button" accessibilityLabel="Neighborhood items"
        onPress={() => navigation.navigate('Main', { screen: 'Feed', params: {
          neighborhoodItems: { id: community.id, name: community.name, requestId: randomUUID() },
        } })}>
        <Ionicons name="basket" size={22} color={COLORS.textSecondary} />
        <View style={styles.shortcutText}>
          <Text style={styles.shortcutTitle}>Neighborhood items</Text>
          <Text style={styles.description}>Browse items shared here.</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
      </HapticPressable>
      {canManage && <>
        <View style={styles.shortcutSeparator} />
        <HapticPressable pressedBackgroundColor={COLORS.cardHover} style={styles.shortcut} accessibilityRole="button"
          accessibilityLabel="Manage neighborhood" accessibilityHint="Members, announcements, and details."
          onPress={() => navigation.navigate('CommunitySettings', { id: community.id })}>
          <View style={styles.manageIcon}>
            <Ionicons name="home" illustrated size={20} />
            <Ionicons name="settings" illustrated size={13} style={styles.manageGear} fillColor={honey} />
          </View>
          <View style={styles.shortcutText}>
            <Text style={styles.shortcutTitle}>Manage neighborhood</Text>
            <Text style={styles.description}>Members, announcements, and details.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
        </HapticPressable>
      </>}
      </LayeredCard>
      <HapticPressable accessibilityRole="button" accessibilityLabel="Join another neighborhood"
        style={styles.joinAnother} pressedBackgroundColor={COLORS.cardHover}
        onPress={() => navigation.navigate('JoinCommunity')}>
        <Ionicons name="add-circle-outline" size={22} color={COLORS.primary} />
        <Text style={styles.joinText}>Join another neighborhood</Text>
      </HapticPressable>
    </View>
  </ScrollView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.background },
  overviewContent: { paddingBottom: 40 },
  manageIcon: { width: 22, height: 22 },
  manageGear: { position: 'absolute', bottom: -1, right: -2, borderRadius: 7, backgroundColor: COLORS.surface },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  stateContent: { flexGrow: 1, justifyContent: 'center', padding: SPACING.lg, paddingTop: 28, paddingBottom: 40, alignItems: 'center' },
  stateCard: { width: '100%', maxWidth: 480, padding: 24, alignItems: 'center' },
  stateIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  stateTitle: { ...TYPOGRAPHY.h2, color: COLORS.text, textAlign: 'center' },
  stateDescription: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, textAlign: 'center', marginTop: 8, lineHeight: 22 },
  stateButton: { minHeight: 52, width: '100%', marginTop: 24, paddingHorizontal: 18, paddingVertical: 14, borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  stateButtonText: { ...TYPOGRAPHY.button, color: COLORS.surface, textAlign: 'center', flexShrink: 1 , },
  refreshError: { paddingHorizontal: SPACING.lg, paddingVertical: 12, minHeight: 44 },
  selector: { paddingHorizontal: SPACING.md, paddingTop: SPACING.md, gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.full, backgroundColor: COLORS.surface },
  selected: { backgroundColor: COLORS.primary },
  hero: { ...CARD_SURFACE, marginHorizontal: SPACING.lg, marginTop: SPACING.lg },
  heroContent: { padding: SPACING.lg },
  cover: { width: '100%', aspectRatio: COVER_ASPECT, borderRadius: RADIUS.lg, marginBottom: 12 },
  coverFallback: { backgroundColor: COLORS.primaryMuted, justifyContent: 'center', alignItems: 'center', gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  identity: { flex: 1, minWidth: 0 },
  name: { ...TYPOGRAPHY.h2,  color: COLORS.text },
  button: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: RADIUS.full, backgroundColor: COLORS.primary },
  buttonText: { ...TYPOGRAPHY.footnote, color: COLORS.surface },
  members: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', minHeight: 44 },
  description: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  shortcuts: { padding: SPACING.lg, gap: SPACING.md },
  shortcutGroup: { overflow: 'hidden' },
  shortcutSeparator: { marginLeft: SPACING.lg + 22 + SPACING.md, marginRight: SPACING.lg, height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border },
  shortcut: { minHeight: 76, padding: SPACING.lg,
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md
  },
  shortcutText: { flex: 1, minWidth: 0, gap: SPACING.xs },
  shortcutTitle: { ...TYPOGRAPHY.headline, color: COLORS.text },
  joinAnother: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: SPACING.md, gap: SPACING.sm, borderRadius: RADIUS.md },
  joinText: { ...TYPOGRAPHY.buttonSmall, color: COLORS.primary, flexShrink: 1 },
  unread: { minWidth: 24, minHeight: 24, paddingHorizontal: 6, borderRadius: 12, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  unreadText: { ...TYPOGRAPHY.caption1, color: COLORS.surface },
  announcement: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: honey, backgroundColor: COLORS.warningMuted,
    borderBottomLeftRadius: RADIUS.lg - 1, borderBottomRightRadius: RADIUS.lg - 1,
  },
  announcementIcon: { width: 40, height: 40 },
  announcementCopy: { flex: 1, minWidth: 0, gap: 2 },
  announcementTitle: { ...TYPOGRAPHY.buttonCaption, color: COLORS.accent },
  announcementBody: { ...TYPOGRAPHY.button, color: COLORS.text },
});
