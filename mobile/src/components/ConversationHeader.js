import { useTopReservedSpace } from '../context/ReservedRegionsContext';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HapticPressable from './HapticPressable';
import ShimmerImage from './ShimmerImage';
import { Ionicons } from './Icon';
import { discussionInitials } from '../utils/discussionThread';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../utils/config';

export default function ConversationHeader({ navigation, person, userId, thread }) {
  const insets = useSafeAreaInsets();
  const reservedBottom = useTopReservedSpace();
  const name = [person?.firstName, person?.lastName].filter(Boolean).join(' ') || (userId ? 'Neighbor' : 'Messages');
  const openProfile = () => {
    if (userId) navigation.navigate('UserProfile', { id: userId });
  };
  const goBack = () => {
    if (thread) thread.onBack();
    else if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace('Main', { screen: 'Inbox' });
  };
  return <View style={[styles.header, { paddingTop: insets.top, minHeight: reservedBottom, paddingLeft: Math.max(insets.left, SPACING.md), paddingRight: Math.max(insets.right, SPACING.md) }]}>
    <View style={styles.row}>
      <HapticPressable accessibilityLabel={thread ? 'Back to conversation' : 'Back'}
        style={styles.action} onPress={goBack} disabled={thread?.backDisabled}>
        <Ionicons name="chevron-back" size={22} color={COLORS.primary} illustrated={false} selected={false} />
      </HapticPressable>
      <HapticPressable style={styles.identity} onPress={openProfile} disabled={!userId}
        accessibilityLabel={`View ${name}’s profile`} accessibilityHint={thread?.preview} testID="Chat.profileHeader">
        <ShimmerImage source={{ uri: person?.profilePhotoUrl || null }} placeholderIcon="person" style={styles.avatar}
          placeholder={<View style={styles.avatar}><Text maxFontSizeMultiplier={1.4} style={styles.initials}>{discussionInitials({ displayName: name })}</Text></View>} />
        <View style={styles.nameColumn}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={styles.name}>{thread ? `Replies · ${name}` : name}</Text>
          {!!thread?.preview && <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={styles.preview}>{thread.preview}</Text>}
        </View>
        {!thread && !!userId && <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} illustrated={false} selected={false} />}
      </HapticPressable>
      {!!thread && <HapticPressable accessibilityLabel="Thread options" disabled={!thread.onOptions} onPress={thread.onOptions} style={styles.action}>
        <Ionicons name="ellipsis-horizontal" size={22} color={COLORS.primary} illustrated={false} />
      </HapticPressable>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  header: { backgroundColor: COLORS.background, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.separator },
  row: { minHeight: 60, paddingVertical: SPACING.sm, flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  identity: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, opacity: 1 },
  avatar: { width: 36, height: 36, borderRadius: RADIUS.full, backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center' },
  initials: { ...TYPOGRAPHY.buttonCaption, color: COLORS.primaryDark },
  nameColumn: { flexShrink: 1, minWidth: 0 },
  name: { ...TYPOGRAPHY.headline, color: COLORS.text, fontFamily: 'DMSans_600SemiBold', fontWeight: '600' },
  preview: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
});
