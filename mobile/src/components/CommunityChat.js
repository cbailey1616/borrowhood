import * as Clipboard from 'expo-clipboard';
import MessageReactionMenu from './MessageReactionMenu';
import MessageBubble, { ChatDateDivider } from './MessageBubble';
import { chatMessageMeta } from '../utils/chatPresentation';
import { communityMessageContent, communityPhotoContent, PHOTO_CAPTION_LIMIT } from '../utils/communityChatPhoto';
import NeighborhoodChatHeader from './NeighborhoodChatHeader';
import ShimmerImage from './ShimmerImage';
import * as ImagePicker from 'expo-image-picker';
import ContentSafetyActions from './ContentSafetyActions';
import React, { useCallback, useRef, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, AppState, Keyboard, Modal } from 'react-native';
import { useFocusEffect, useIsFocused, UNSTABLE_usePreventRemove as usePreventRemove } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';
import HapticPressable from './HapticPressable';
import MessageComposer from './MessageComposer';
import ComposerKeyboardView from './ComposerKeyboardView';
import MessageActionSheet from './MessageActionSheet';
import { ThemedAlert as Alert } from './ThemedAlert';
import { Ionicons } from './Icon';
import useReduceMotion from '../hooks/useReduceMotion';
import useChatArrival from '../hooks/useChatArrival';

// The neighborhood page and Inbox both mount this same channel by community ID.
export default function CommunityChat({ community, navigation, initialThreadId }) {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [messages, setMessages] = useState([]);
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible?.() ?? false);
  const [text, setText] = useState('');
  const [group, setGroup] = useState(community);
  const [attachment, setAttachment] = useState(null);
  const [photoPreparing, setPhotoPreparing] = useState(false);
  const [fullscreenPhoto, setFullscreenPhoto] = useState(null);
  const input = useRef(null);
  const pickingPhoto = useRef(false);
  const [thread, setThread] = useState(initialThreadId ? { id: initialThreadId } : null);
  const unavailable = !!thread && !thread.sender;
  const [loading, setLoading] = useState(true);
  const [accessLost, setAccessLost] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [nextBefore, setNextBefore] = useState(null);
  const [muted, setMuted] = useState(false);
  const [role, setRole] = useState(community.role);
  const [reactionTarget, setReactionTarget] = useState(null);
  const reacting = useRef(false);
  const [menu, setMenu] = useState(null);
  const [safetyTarget, setSafetyTarget] = useState(null);
  const alive = useRef(false);
  const generation = useRef(0);
  const sendLock = useRef(false);
  const retry = useRef(null);
  const list = useRef(null);
  const nearBottom = useRef(true);
  const channelOffset = useRef(0);
  const resumeOffset = useRef(null);
  const channelSnapshot = useRef(null);
  const focusReply = useRef(false);
  const isFocused = useIsFocused();
  const requestNumber = useRef(0);
  const draft = useRef(new Map());
  const id = community.id;
  // The server state stays newest-first; the visible chat reads top-to-bottom.
  const chronologicalMessages = [...messages].reverse();
  const arrival = useChatArrival(thread?.id || 'main', chronologicalMessages, !loading && !error);
  const groupName = group.name || community.name;

  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      try { const details = await api.getCommunity(id); if (active && details) setGroup(details); }
      catch { /* Keep the route identity available while chat retries normally. */ }
    })();
    return () => {
      active = false;
      // Permissions and blocks may change while visiting another screen.
      channelSnapshot.current = null;
      resumeOffset.current = null;
      channelOffset.current = null;
    };
  }, [id, user?.id]));

  const refresh = useCallback(async (before, restored) => {
    const token = generation.current;
    const request = ++requestNumber.current;
    try {
      const result = await api.getCommunityChat(id, { ...(thread ? { parentId: thread.id } : {}), ...(before ? { before } : {}) });
      if (!alive.current || token !== generation.current || request !== requestNumber.current) return;
      if (thread && !thread.sender && result.parent?.id !== thread.id) {
        throw Object.assign(new Error('This thread is unavailable.'), { status: 404 });
      }
      if (thread && result.parent) setThread(previous => previous?.id === result.parent.id ? { ...previous, ...result.parent } : previous);
      // On Back, reconcile the newest page without throwing away already
      // loaded history above it. Never restore a disconnected or empty page.
      const pageIds = new Set(result.messages.map(message => message.id));
      const keepHistory = restored && result.nextBefore && restored.messages.some(old => pageIds.has(old.id));
      const earlier = keepHistory ? restored.messages.filter(m => Number(m.sequence) < Number(result.nextBefore)) : [];
      setMessages(old => {
        const merged = new Map((before ? old : earlier).map(m => [m.id, m]));
        result.messages.filter(m => !thread || m.id !== thread.id).forEach(m => merged.set(m.id, m));
        return [...merged.values()].sort((a, b) => Number(b.sequence) - Number(a.sequence));
      });
      setNextBefore(earlier.length ? restored.nextBefore : result.nextBefore);
      setAccessLost(false); setMuted(result.muted); setRole(result.role); setError('');
      if (Array.isArray(result.readMessageIds)) {
        if ((before || nearBottom.current) && result.readMessageIds.length) {
          await api.markCommunityChatRead(id, result.readSequence, result.readMessageIds);
        }
      } else if (!thread && !before && nearBottom.current) {
        // Earlier servers only support a channel-wide cursor.
        await api.markCommunityChatRead(id, result.readSequence);
      }
    } catch (err) {
      if (alive.current && token === generation.current && request === requestNumber.current) {
        setError(err.message || 'Could not load chat. Tap to retry.');
        if ([401, 403, 404].includes(err.status)) {
          channelSnapshot.current = null;
          resumeOffset.current = null;
          setAccessLost(true); setMenu(null); setReactionTarget(null); setFullscreenPhoto(null);
          setMessages([]); setNextBefore(null);
        }
      }
    } finally { if (alive.current && token === generation.current && request === requestNumber.current) setLoading(false); }
  }, [id, thread?.id]);

  useFocusEffect(useCallback(() => {
    alive.current = true; generation.current += 1;
    const restored = !thread ? channelSnapshot.current : null;
    if (!thread) channelSnapshot.current = null;
    if (!restored) { setMessages([]); setLoading(true); setNextBefore(null); nearBottom.current = true; }
    refresh(undefined, restored);
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && nearBottom.current) refresh();
    }, 8000);
    return () => { alive.current = false; generation.current += 1; clearInterval(timer); };
  }, [refresh, user?.id]));

  const changeThread = (next, compose = false) => {
    if (sendLock.current || pickingPhoto.current || (next && (thread || loading))) return;
    const key = thread?.id || 'main';
    if (text || attachment) draft.current.set(key, { text, attachment, retry: retry.current });
    else draft.current.delete(key);
    const saved = draft.current.get(next?.id || 'main');
    setText(saved?.text || ''); setAttachment(saved?.attachment || null);
    retry.current = saved?.retry || null;
    if (next) {
      channelSnapshot.current = { messages, nextBefore };
      channelOffset.current = nearBottom.current ? null : channelOffset.current;
      focusReply.current = (compose || !next.replyCount) && !next.deleted;
      setMessages([]); setNextBefore(null); setLoading(true);
    } else {
      const snapshot = channelSnapshot.current;
      if (snapshot) {
        // The thread can have newer reactions or a removed parent.
        snapshot.messages = snapshot.messages.map(m => m.id === thread?.id ? { ...m, ...thread } : m);
        setMessages(snapshot.messages); setNextBefore(snapshot.nextBefore); setLoading(false);
      } else {
        setMessages([]); setNextBefore(null); setLoading(true);
      }
      resumeOffset.current = snapshot ? channelOffset.current : null;
      focusReply.current = false;
    }
    nearBottom.current = resumeOffset.current === null;
    if (!focusReply.current) input.current?.blur();
    setError(''); setThread(next);
  };
  usePreventRemove(isFocused && !!thread, () => changeThread(null));
  React.useEffect(() => {
    if (thread && focusReply.current && !error && !thread.deleted) {
      focusReply.current = false;
      input.current?.focus();
    }
  }, [thread, error]);

  const restorePosition = () => {
    if (!thread && resumeOffset.current !== null) {
      list.current?.scrollToOffset({ offset: resumeOffset.current, animated: false });
      resumeOffset.current = null;
    } else if (nearBottom.current) list.current?.scrollToEnd({ animated: false });
  };
  const pickPhoto = async (camera = false) => {
    if (pickingPhoto.current || sending || loading || unavailable || accessLost) return;
    pickingPhoto.current = true; setPhotoPreparing(true); setError('');
    const token = generation.current;
    try {
      if (camera && (await ImagePicker.requestCameraPermissionsAsync()).status !== 'granted') {
        if (alive.current && token === generation.current) setError('Allow camera access in Settings, or choose a photo from your library.');
        return;
      }
      const picker = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
      const result = await picker({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true });
      if (alive.current && token === generation.current && !result.canceled && result.assets?.[0]?.uri) {
        setAttachment({ uri: result.assets[0].uri }); input.current?.focus();
      }
    } catch { if (alive.current && token === generation.current) setError('We couldn’t open your photos. Choose a photo again to continue.'); }
    finally { pickingPhoto.current = false; if (alive.current) setPhotoPreparing(false); }
  };
  const send = async () => {
    if ((!text.trim() && !attachment) || sendLock.current || photoPreparing || loading || unavailable || accessLost) return;
    sendLock.current = true; setSending(true);
    const caption = text.trim();
    const selected = attachment;
    const key = `${id}:${thread?.id || ''}:${caption}:${selected?.uri || ''}`;
    const token = generation.current;
    if (retry.current?.key !== key) retry.current = { key, clientRequestId: Crypto.randomUUID() };
    const pending = retry.current;
    try {
      if (selected && !pending.photoUrl) {
        pending.photoUrl = selected.photoUrl || await api.uploadImage(selected.uri, 'messages');
        if (!alive.current || token !== generation.current) return;
        setAttachment(current => current?.uri === selected.uri ? { ...current, photoUrl: pending.photoUrl } : current);
      }
      const content = selected ? communityPhotoContent(pending.photoUrl, caption) : caption;
      if (content.length > 2000) throw new Error('Shorten your photo caption to send this message.');
      await api.sendCommunityMessage(id, { content, parentId: thread?.id || null, clientRequestId: pending.clientRequestId });
      if (!alive.current || token !== generation.current) return;
      draft.current.delete(thread?.id || 'main');
      setText(''); setAttachment(null); retry.current = null; nearBottom.current = true;
      await refresh(); list.current?.scrollToEnd({ animated: !reduceMotion });
    } catch (err) { if (alive.current && token === generation.current) setError(err.message || 'Message not sent. Try again.'); }
    finally { sendLock.current = false; if (alive.current) setSending(false); }
  };
  const remove = message => Alert.alert('Remove message?', '', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: async () => {
      try { await api.deleteCommunityMessage(id, message.id); await refresh(); }
      catch (err) { setError(err.message || 'Could not remove message.'); }
    } },
  ]);
  const toggleMute = async () => {
    try { const result = await api.setCommunityChatMuted(id, !muted); setMuted(result.muted); }
    catch (err) { setError(err.message || 'Could not update mute setting.'); }
  };
  const openReactions = (message,event) => {
    if (message.deleted) return;
    setReactionTarget({ message, position: event?.nativeEvent?.pageY ? { y: event.nativeEvent.pageY } : undefined });
  };
  const react = async (message,emoji) => {
    if (reacting.current) return;
    reacting.current = true; setReactionTarget(null);
    const token = generation.current;
    const removing = (message.reactions || []).some(r => r.userId === user.id && r.emoji === emoji);
    try {
      await (removing ? api.removeCommunityReaction(id,message.id) : api.reactToCommunityMessage(id,message.id,emoji));
      if (!alive.current || token !== generation.current) return;
      const update = m => !m || m.id !== message.id ? m : {...m,reactions:[...(m.reactions || []).filter(r => r.userId !== user.id),...(removing?[]:[{userId:user.id,emoji}])]};
      setMessages(old => old.map(update));setThread(update);
    } catch { if (alive.current && token === generation.current) setError('Couldn’t update reaction. Try again.'); }
    finally { reacting.current = false; }
  };
  const options = menu === 'attachments' ? [
    { label: 'Choose a photo', icon: <Ionicons name="image-outline" size={22} />, onPress: () => pickPhoto() },
    { label: 'Take a photo', icon: <Ionicons name="camera-outline" size={22} />, onPress: () => pickPhoto(true) },
  ] : menu === 'channel' ? [
    { label: muted ? 'Unmute chat' : 'Mute chat', onPress: toggleMute, haptic: 'selection' },
    { label: 'Neighborhood settings', onPress: () => navigation.navigate('CommunitySettings', { id }) },
  ] : menu ? [
    ...(!menu.deleted && communityMessageContent(menu.content).photoUrl ? [{ label: 'View photo', onPress: () => setFullscreenPhoto(communityMessageContent(menu.content).photoUrl) }] : []),
    ...(!menu.deleted && menu.sender.id !== user?.id ? [{ label: 'Report or block', onPress: () => setSafetyTarget(menu.id) }] : []),
    ...(!menu.deleted ? [
      { label: 'Add reaction', onPress: () => openReactions(menu) },
      ...(!thread ? [{ label: 'Reply in thread', onPress: () => changeThread(menu) }] : []),
      ...(communityMessageContent(menu.content).text ? [{ label: 'Copy text', onPress: () => Clipboard.setStringAsync(communityMessageContent(menu.content).text) }] : []),
    ] : []),
    ...(role === 'organizer' || menu.sender.id === user?.id ? [{ label: 'Remove message', destructive: true, onPress: () => remove(menu) }] : []),
  ] : [];

  const renderMessage = ({ item, index, isRoot = false }) => {
    const previous = isRoot ? null : chronologicalMessages[index - 1] || thread;
    const meta = chatMessageMeta(item, previous);
    const next = !isRoot && chronologicalMessages[index + 1];
    const continues = next && !next.deleted && !chatMessageMeta(next, item).startsGroup;
    const own = item.sender.id === user?.id;
    const content = item.deleted ? { text: 'Message removed' } : communityMessageContent(item.content);
    return <View>
      {!isRoot && meta.showDate && <ChatDateDivider label={meta.day} />}
      <MessageBubble testID={`CommunityChat.message.${item.id}`} own={own} startsGroup={index === 0 || meta.startsGroup} quiet neighborhood
        reduceMotion={reduceMotion} animateArrival={!isRoot && item.id === arrival}
        senderName={item.sender.name} senderId={item.sender.id} avatarUrl={item.sender.photoUrl}
        onProfile={() => navigation.navigate('UserProfile', { id: item.sender.id })}
        profileAccessibilityLabel={`View ${item.sender.name}'s profile`}
        hideTime={own ? !!continues && !item.replyCount : !!previous && !meta.startsGroup}
        time={isRoot ? `${meta.day} · ${meta.time}` : meta.time} deleted={item.deleted}
        accessibilityLabel={`${item.sender.name}: ${content.photoUrl ? 'Photo. ' : ''}${content.text}`}
        onLongPress={() => setMenu(item)}
        reactions={item.reactions} userId={user.id} onToggleReaction={emoji => react(item, emoji)}
        onReply={!thread && ((!item.deleted && !continues) || item.replyCount > 0) ? () => changeThread(item) : undefined}
        onSwipeReply={!thread && !item.deleted ? () => changeThread(item, true) : undefined}
        replyDisabled={sending || photoPreparing || !!menu || !!reactionTarget || !!safetyTarget}
        unreadReplyCount={item.unreadReplyCount}
        replyLabel={item.replyCount ? `${item.replyCount} ${item.replyCount === 1 ? 'reply' : 'replies'}` : 'Reply'}
        replyAccessibilityLabel={`Reply to ${item.sender.name}`}>
        {!!content.photoUrl && <HapticPressable haptic={null} scaleDown={1} onPress={() => setFullscreenPhoto(content.photoUrl)} onLongPress={() => setMenu(item)} longPressHaptic="selection" accessibilityLabel="View chat photo">
          <ShimmerImage source={{ uri: content.photoUrl }} style={styles.messagePhoto} accessibilityLabel="Chat photo" />
        </HapticPressable>}
        {!!content.text && <Text style={[styles.body, item.deleted && styles.deleted, content.photoUrl && styles.photoCaption]}>{content.text}</Text>}
      </MessageBubble>
    </View>;
  };

  return <ComposerKeyboardView style={styles.container} testID="CommunityChat.keyboardLayout" onKeyboardVisibilityChange={setKeyboardVisible}>
    <NeighborhoodChatHeader name={groupName} memberCount={group.memberCount} muted={muted} thread={!!thread}
      threadTitle={thread && !unavailable && !accessLost && (thread.sender.id === user?.id ? 'Replies to you' : `Replies to ${thread.sender.name}`)}
      onBack={() => thread ? changeThread(null) : navigation.canGoBack?.() ? navigation.goBack() : navigation.navigate('Main', { screen: 'Inbox' })}
      onOptions={() => setMenu('channel')} />
    {!!error && <HapticPressable haptic={null} scaleDown={1} onPress={() => refresh()} style={styles.error}><Text style={styles.errorText}>{error}</Text></HapticPressable>}
    {loading && !thread ? <ActivityIndicator style={styles.conversation} color={COLORS.spinner} /> : <FlatList
      key={thread?.id || 'main'} ref={list} style={styles.conversation} data={chronologicalMessages} keyExtractor={item => item.id}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
      contentContainerStyle={[styles.messages, !thread && !chronologicalMessages.length && styles.emptyMessages, { paddingLeft: SPACING.lg, paddingRight: SPACING.lg }]}
      maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
      onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
        if (!thread && resumeOffset.current !== null) return;
        if (!thread) channelOffset.current = Math.max(0, contentOffset.y);
        nearBottom.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 80;
      }} scrollEventThrottle={100}
      onContentSizeChange={restorePosition}
      onLayout={() => { if (nearBottom.current) list.current?.scrollToEnd({ animated: false }); }}
      ListHeaderComponent={<>
        {nextBefore && <HapticPressable haptic={null} scaleDown={1} onPress={() => { nearBottom.current = false; refresh(nextBefore); }} style={styles.more}><Text maxFontSizeMultiplier={1.4} style={styles.link}>{thread ? 'Earlier replies' : 'Earlier messages'}</Text></HapticPressable>}
        {thread && !unavailable && !accessLost && <View style={styles.threadParent}>
          {renderMessage({ item: thread, index: 0, isRoot: true })}
          <View style={styles.replyDivider}><Text maxFontSizeMultiplier={1.4} style={styles.replyDividerText}>Replies</Text><View style={styles.replyDividerLine} /></View>
        </View>}
      </>}
      ListEmptyComponent={!error && (loading ? <ActivityIndicator color={COLORS.spinner} accessibilityLabel="Loading replies" />
        : <Text style={styles.empty}>{thread ? 'No replies yet.' : 'No messages yet.'}</Text>)}
      renderItem={renderMessage}
    />}
    <View testID="CommunityChat.composerDock" style={[styles.dock, { paddingBottom: keyboardVisible ? SPACING.sm : Math.max(insets.bottom, SPACING.lg), paddingLeft: SPACING.lg, paddingRight: SPACING.lg }]}>
      {!!attachment && <View style={styles.attachment}>
        <ShimmerImage source={{ uri: attachment.uri }} style={styles.attachmentPhoto} accessibilityLabel="Selected chat photo" />
        <Text style={styles.attachmentLabel}>Photo selected</Text>
        <HapticPressable haptic={null} scaleDown={1} accessibilityLabel="Remove attachment" disabled={sending} onPress={() => setAttachment(null)} style={styles.attachmentRemove}>
          <Ionicons name="close" size={20} color={COLORS.primary} illustrated={false} />
        </HapticPressable>
      </View>}
      <MessageComposer ref={input} resetKey={thread?.id || 'main'}
        inputAccessibilityLabel={thread ? 'Thread reply' : 'Message'}
        sendAccessibilityLabel={thread ? 'Send reply' : 'Send message'} value={text} onChangeText={setText} onSend={send} softSend
        maxLength={attachment ? PHOTO_CAPTION_LIMIT : 2000}
        leadingAction={<HapticPressable haptic={null} scaleDown={1} onPress={() => setMenu('attachments')} disabled={sending || loading || photoPreparing || unavailable || accessLost}
          style={styles.attachmentRemove} accessibilityLabel="Add attachment"><Ionicons name="add" size={24} color={COLORS.primary} illustrated={false} /></HapticPressable>}
        placeholder={attachment ? 'Caption…' : thread ? 'Reply in thread…' : 'Message group…'}
        disabled={(!text.trim() && !attachment) || loading || photoPreparing || unavailable || accessLost} editable={!sending && !unavailable && !accessLost} loading={sending} />
    </View>
    {!!safetyTarget && <ContentSafetyActions key={safetyTarget} type="community_message" id={safetyTarget} open
      onClose={() => setSafetyTarget(null)} onBlocked={() => {
        channelSnapshot.current = null;
        setMessages([]);
        if (thread) changeThread(null);
        else refresh();
      }} />}
    <MessageReactionMenu visible={!!reactionTarget} position={reactionTarget?.position} onClose={() => setReactionTarget(null)}
      onSelect={emoji => react(reactionTarget.message,emoji)} onMore={() => {setMenu(reactionTarget.message);setReactionTarget(null);}} />
    <MessageActionSheet message={typeof menu === 'object' ? menu : null} userId={user?.id} onReact={react}
      title={menu === 'channel' ? 'Chat options' : menu === 'attachments' ? 'Add to chat' : 'Message'} isVisible={!!menu} onClose={() => setMenu(null)} actions={options} />
    <Modal visible={!!fullscreenPhoto} animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={() => setFullscreenPhoto(null)}>
      <View style={[styles.photoViewer, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <HapticPressable haptic={null} scaleDown={1} accessibilityLabel="Close photo" onPress={() => setFullscreenPhoto(null)} style={styles.photoClose}><Ionicons name="close" size={22} color={COLORS.primary} illustrated={false} /></HapticPressable>
        {fullscreenPhoto && <ShimmerImage source={{ uri: fullscreenPhoto }} contentFit="contain" style={styles.fullscreenPhoto} accessibilityLabel="Chat photo" />}
      </View>
    </Modal>
  </ComposerKeyboardView>;
}
const styles = StyleSheet.create({
  emptyMessages: { justifyContent: 'center' },
  messagePhoto: { width: 220, maxWidth: '100%', aspectRatio: 1, borderRadius: RADIUS.md }, photoCaption: { marginTop: SPACING.sm },
  attachment: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.sm, marginBottom: SPACING.sm, backgroundColor: COLORS.surface, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  attachmentPhoto: { width: 48, height: 48, borderRadius: RADIUS.sm }, attachmentLabel: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary, flex: 1 },
  attachmentRemove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.full, marginBottom: 2 },
  photoViewer: { flex: 1, backgroundColor: COLORS.background }, photoClose: { minHeight: 44, width: 44, alignSelf: 'flex-end', justifyContent: 'center', alignItems: 'center', marginRight: SPACING.lg }, fullscreenPhoto: { flex: 1, width: '100%' },
  threadParent: { marginBottom: SPACING.sm },
  replyDivider: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm },
  replyDividerText: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  replyDividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: COLORS.separator },
  container: { flex: 1, backgroundColor: COLORS.surface },
  more: { padding: 12, alignItems: 'center' }, messages: { flexGrow: 1, justifyContent: 'flex-start', paddingVertical: SPACING.sm },
  conversation: { flex: 1 },
  body: { ...TYPOGRAPHY.chatBody, color: COLORS.text }, deleted: { color: COLORS.textSecondary, fontStyle: 'italic' },
  link: { ...TYPOGRAPHY.buttonCaption, color: COLORS.primary },
  dock: { paddingTop: SPACING.sm, backgroundColor: COLORS.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.separator },
  empty: { ...TYPOGRAPHY.subheadline, textAlign: 'center', color: COLORS.textSecondary, paddingVertical: SPACING.lg },
  error: { padding: 12 }, errorText: { ...TYPOGRAPHY.footnote, color: COLORS.danger },
});
