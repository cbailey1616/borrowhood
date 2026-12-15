import React, { forwardRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import HapticPressable from './HapticPressable';
import ShimmerImage from './ShimmerImage';
import MessageReactions from './MessageReactions';
import { Ionicons } from './Icon';
import SwipeToReply from './SwipeToReply';
import { CARD_SURFACE, COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../utils/config';

// Neighborhood posts keep the same interactions as direct messages.
// Content, attachments, and all network actions remain owned by their screen.
const arrival = FadeIn.duration(130);
const MessageBubble = forwardRef(function MessageBubble({
  children, own = false, startsGroup = true, senderName, showSender = false,
  avatarUrl, onProfile, profileAccessibilityLabel, avatarTestID, time, hideTime = false,
  deleted = false, onLongPress, reactions = [], userId, onToggleReaction,
  onAddReaction, onReply, replyLabel, replyAccessibilityLabel, replyDisabled,
  onSwipeReply, animateArrival = false, reduceMotion = true,
  unreadReplyCount, onOptions, testID, quiet = false, neighborhood = false, accessibilityLabel,
}, ref) {
  const post = neighborhood && !own;
  const byline = post && startsGroup;
  const showTime = !byline && !hideTime;
  const hasReplies = !!replyLabel && replyLabel !== 'Reply';
  const avatarStyle = post ? styles.postAvatar : styles.avatar;
  const initials = (senderName || 'Neighbor').trim().split(/\s+/)
    .slice(0, 2).map(part => part[0]).join('').toUpperCase();

  const canSwipe = !!onSwipeReply && !deleted && !replyDisabled;
  const body = <HapticPressable haptic={null} scaleDown={1} longPressHaptic="selection" accessible={quiet}
    accessibilityLabel={accessibilityLabel}
    accessibilityHint={quiet && !deleted ? 'Touch and hold for reactions, replies, and message options' : undefined}
    accessibilityActions={quiet && !deleted ? [
      { name: 'longpress', label: 'Message options' },
      ...(canSwipe ? [{ name: 'reply', label: 'Reply in thread' }] : []),
    ] : undefined}
    onAccessibilityAction={quiet && !deleted ? event => {
      if (event.nativeEvent.actionName === 'longpress') onLongPress?.();
      if (event.nativeEvent.actionName === 'reply' && canSwipe) onSwipeReply();
    } : undefined}
    onAccessibilityTap={quiet && !deleted ? onLongPress : undefined}
    onLongPress={deleted ? undefined : onLongPress}
    style={post ? styles.postBody : [styles.bubble, own ? styles.ownBubble : styles.otherBubble, deleted && styles.deletedBubble,
      quiet && styles.quietBubble, quiet && reactions.length > 0 && !deleted && styles.quietReactedBubble]}>
    {children}
  </HapticPressable>;

  return <Animated.View ref={ref} testID={testID} collapsable={false}
    entering={animateArrival && !reduceMotion ? arrival : undefined}
    style={[styles.row, own ? styles.outgoing : styles.incoming, startsGroup && styles.groupStart,
      quiet && styles.quietRow, quiet && (startsGroup ? neighborhood ? styles.quietGroupStart : styles.dmGroupStart : styles.quietContinuation)]}>
    {!own && <View style={[styles.avatarSlot, quiet && styles.quietAvatarSlot]}>
      {startsGroup && <HapticPressable haptic={null} scaleDown={1} onPress={onProfile} disabled={!onProfile}
        style={[styles.avatarButton, quiet && styles.quietAvatarButton]} accessibilityLabel={profileAccessibilityLabel || `View ${senderName}’s profile`} testID={avatarTestID}>
        <ShimmerImage source={{ uri: avatarUrl || null }} placeholderIcon="person" style={avatarStyle}
          placeholder={<View style={[avatarStyle, styles.initialsAvatar]}><Text maxFontSizeMultiplier={1.4} style={styles.initials}>{initials}</Text></View>} />
      </HapticPressable>}
    </View>}
    <View style={[styles.column, post ? styles.postColumn : quiet && styles.quietColumn, own ? styles.outgoingColumn : styles.incomingColumn]}>
      {byline ? <View style={styles.byline}>
        <Text maxFontSizeMultiplier={1.4} style={styles.postName}>{senderName}</Text>
        <Text maxFontSizeMultiplier={1.4} style={styles.postTime}>{time}</Text>
      </View> : showSender && startsGroup && !own && <Text maxFontSizeMultiplier={1.4} style={styles.sender}>{senderName}</Text>}
      {onSwipeReply && !deleted
        ? <SwipeToReply onReply={onSwipeReply} disabled={replyDisabled} reduceMotion={reduceMotion} stretch={post}>{body}</SwipeToReply>
        : body}
      {!!reactions.length && !deleted && <View style={[styles.reactions, quiet && !post && styles.quietReactions]}>
        <MessageReactions reactions={reactions} userId={userId} onToggle={onToggleReaction} inline compact touchTarget={quiet} />
      </View>}
      {(showTime || !!onReply || !quiet) && <View style={[styles.footer, own && styles.outgoingFooter, quiet && styles.quietFooter, post && styles.postFooter]}>
        {showTime && <Text maxFontSizeMultiplier={1.4} style={[styles.time, quiet && styles.quietTime]}>{time}</Text>}
        {!!onReply && <HapticPressable haptic={null} scaleDown={1} disabled={replyDisabled} onPress={onReply}
          accessibilityLabel={replyAccessibilityLabel} accessibilityHint={hasReplies ? `Open thread, ${replyLabel}` : 'Write a reply in a thread'}
          hitSlop={quiet ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined}
          style={[styles.reply, quiet && styles.quietReply, quiet && !neighborhood && !hasReplies && styles.replyIcon]}>
          {!quiet && <Ionicons name="chat-reply" size={16} color={COLORS.primary} illustrated={false} selected={false} />}
          {quiet && !neighborhood && !hasReplies
            ? <Ionicons name="arrow-undo" size={18} color={COLORS.textSecondary} illustrated={false} selected={false} />
            : <Text maxFontSizeMultiplier={1.4} style={[styles.replyText, quiet && !hasReplies && styles.newReply]}>{replyLabel || 'Reply'}</Text>}
          {quiet && hasReplies && <Ionicons name="chevron-forward" size={14} color={COLORS.primary} illustrated={false} />}
          {!!unreadReplyCount && <Text maxFontSizeMultiplier={1.4} style={styles.unread}>{unreadReplyCount} new</Text>}
        </HapticPressable>}
        {!quiet && !deleted && !!onAddReaction && <HapticPressable haptic={null} scaleDown={1} onPress={onAddReaction}
          accessibilityLabel="Add reaction" style={styles.action} hitSlop={4}>
          <Ionicons name="happy-outline" size={22} color={COLORS.primary} illustrated={false} selected={false} />
        </HapticPressable>}
        {!quiet && !deleted && !!onOptions && <HapticPressable haptic={null} scaleDown={1} onPress={onOptions}
          accessibilityLabel="Message options" style={styles.action} hitSlop={4}>
          <Ionicons name="ellipsis-horizontal" size={20} color={COLORS.textSecondary} illustrated={false} selected={false} />
        </HapticPressable>}
      </View>}
    </View>
  </Animated.View>;
});

export default MessageBubble;

export function ChatDateDivider({ label, quiet = false }) {
  return <View style={[styles.dateDivider, quiet && styles.quietDateDivider]}><Text maxFontSizeMultiplier={1.4} style={[styles.date, quiet && styles.quietDate]}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  dmGroupStart: { marginTop: SPACING.sm },
  quietRow: { marginBottom: 0 }, quietGroupStart: { marginTop: SPACING.lg }, quietContinuation: { marginTop: SPACING.xs },
  quietColumn: { width: '75%', maxWidth: '75%' }, quietAvatarSlot: { width: 44 }, quietAvatarButton: { width: 44 },
  quietBubble: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, borderRadius: RADIUS.chatBubble, shadowOpacity: 0, elevation: 0 },
  quietReactedBubble: { paddingBottom: SPACING.xl },
  quietReactions: { marginTop: -18, paddingHorizontal: SPACING.xs, zIndex: 1 },
  quietFooter: { width: '100%', gap: SPACING.sm, paddingHorizontal: 2, minHeight: 24 }, quietTime: { ...TYPOGRAPHY.footnote },
  quietReply: { minHeight: 32, minWidth: 44, paddingHorizontal: 0, flexWrap: 'wrap', alignContent: 'center', gap: 2 },
  replyIcon: { minWidth: 32, justifyContent: 'center' },
  newReply: { color: COLORS.textSecondary },
  quietDateDivider: { paddingVertical: SPACING.md },
  quietDate: { ...TYPOGRAPHY.footnote },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.xs, marginBottom: SPACING.xs },
  incoming: { justifyContent: 'flex-start' }, outgoing: { justifyContent: 'flex-end' },
  groupStart: { marginTop: SPACING.sm },
  postColumn: { flex: 1, maxWidth: '100%' },
  postAvatar: { width: 36, height: 36, borderRadius: RADIUS.full },
  byline: { width: '100%', flexDirection: 'row', alignItems: 'baseline', gap: SPACING.sm, flexWrap: 'wrap' },
  postName: { ...TYPOGRAPHY.buttonSmall, fontFamily: 'DMSans_600SemiBold', fontWeight: '600', color: COLORS.text, flexShrink: 1 },
  postTime: { ...TYPOGRAPHY.caption1, color: COLORS.textSecondary },
  postBody: { width: '100%', paddingTop: SPACING.xs },
  postFooter: { paddingHorizontal: 0 },
  column: { maxWidth: '82%', flexShrink: 1, minWidth: 0 },
  incomingColumn: { alignItems: 'flex-start' }, outgoingColumn: { alignItems: 'flex-end' },
  avatarSlot: { width: 32, alignItems: 'center' },
  avatarButton: { width: 32, minHeight: 44, alignItems: 'center', paddingTop: 4 },
  avatar: { width: 28, height: 28, borderRadius: RADIUS.full },
  initialsAvatar: { backgroundColor: COLORS.primaryMuted, alignItems: 'center', justifyContent: 'center' },
  initials: { ...TYPOGRAPHY.caption2, fontFamily: 'DMSans_500Medium', fontWeight: '500', color: COLORS.primaryDark },
  sender: { ...TYPOGRAPHY.buttonCaption, color: COLORS.primary, marginLeft: SPACING.sm, marginBottom: SPACING.xs },
  bubble: { ...CARD_SURFACE, maxWidth: '100%', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.lg },
  ownBubble: { backgroundColor: COLORS.chatOwn, borderBottomRightRadius: SPACING.xs },
  otherBubble: { backgroundColor: COLORS.surface, borderBottomLeftRadius: SPACING.xs },
  deletedBubble: { backgroundColor: COLORS.surfaceElevated, borderStyle: 'dashed' },
  reactions: { maxWidth: '100%', marginTop: SPACING.xs },
  footer: { maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.xs, paddingHorizontal: SPACING.xs },
  outgoingFooter: { justifyContent: 'flex-end' },
  time: { ...TYPOGRAPHY.caption2, color: COLORS.textSecondary, flexShrink: 1, paddingVertical: SPACING.xs },
  action: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.full },
  reply: { minHeight: 36, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.xs, paddingHorizontal: SPACING.xs, borderRadius: RADIUS.full },
  replyText: { ...TYPOGRAPHY.buttonCaption, color: COLORS.primary },
  unread: { ...TYPOGRAPHY.caption2, color: COLORS.primaryDark },
  dateDivider: { alignItems: 'center', paddingVertical: SPACING.md },
  date: { ...TYPOGRAPHY.caption1, color: COLORS.textSecondary },
});
