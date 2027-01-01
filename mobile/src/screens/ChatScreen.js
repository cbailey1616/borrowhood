import useReduceMotion from '../hooks/useReduceMotion';
import useChatArrival from '../hooks/useChatArrival';
import { StatusBar } from 'expo-status-bar';
import ContentSafetyActions from '../components/ContentSafetyActions';
import ListingTypeIcon from '../components/ListingTypeIcon';
import RequestTypeIcon from '../components/RequestTypeIcon';
import ConversationsScreen from './ConversationsScreen';
import MessageComposer from '../components/MessageComposer';
import ComposerKeyboardView from '../components/ComposerKeyboardView';
import ActionButton from '../components/ActionButton';
import { privateMessagePrefix, messagePresentation } from '../utils/conversationContext';
import { updatePendingReply } from '../utils/pendingReplies';
import { mergeMessages } from '../utils/chatMessages';
import ConversationHeader from '../components/ConversationHeader';
import MessageBubble, { ChatDateDivider } from '../components/MessageBubble';
import { chatMessageMeta } from '../utils/chatPresentation';
import { UNSTABLE_usePreventRemove as usePreventRemove, useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Keyboard,
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  useWindowDimensions,

} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Crypto from 'expo-crypto';
import useFormDraft from '../hooks/useFormDraft';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '../components/Icon';
import HapticPressable from '../components/HapticPressable';
import ActionSheet from '../components/ActionSheet';
import MessageActionSheet from '../components/MessageActionSheet';
import ShimmerImage from '../components/ShimmerImage';
import { ThemedAlert as Alert } from '../components/ThemedAlert';
import MessageReactionMenu from '../components/MessageReactionMenu';
import { useAuth } from '../context/AuthContext';
import { haptics } from '../utils/haptics';
import api from '../services/api';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from '../utils/config';

function messageSummary(message) {
  if (!message) return '';
  if (message.isDeleted) return 'Message deleted';
  const { context, text } = messagePresentation(message.content);
  return [context?.title, message.imageUrl && 'Photo', text].filter(Boolean).join(' · ').replace(/\s+/g, ' ').trim();
}

export default function ChatScreen(props) {
  const { user } = useAuth();
  const { recipientId, conversationId } = props.route.params || {};
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 820 && fontScale < 1.5;
  return <View style={{ flex: 1, flexDirection: 'row', backgroundColor: COLORS.background }}>
    {wide && <View style={{ width: Math.min(300, width * 0.32), borderRightWidth: 1, borderRightColor: COLORS.separator }}>
      <Text accessibilityRole="header" style={{ ...TYPOGRAPHY.title2, color: COLORS.primary, padding: SPACING.lg }}>Messages</Text>
      <ConversationsScreen navigation={props.navigation} selectedId={props.route.params?.conversationId}
        onSelect={(id, thread) => {
          if (id !== conversationId || thread?.threadId) props.navigation.replace('Chat', { conversationId: id, ...thread });
        }} />
    </View>}
    <ChatConversation key={`${user?.id}:${recipientId || conversationId || ''}`} {...props} />
  </View>;
}

function ChatConversation({ route, navigation }) {
  const reduceMotion = useReduceMotion();
  const { conversationId, recipientId, recipient, threadContext, listingId, listing: passedListing } = route.params || {};
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(() => Keyboard.isVisible?.() ?? false);
  const nearBottom = useRef(true);
  const sending = useRef(false);
  const [chatError, setChatError] = useState('');
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [deferredAction, setDeferredAction] = useState(null);
  const messageInput = useRef(null);
  const focusReply = useRef(false);
  const conversationOffset = useRef(null);
  const restoreOffset = useRef(null);
  const { user, requestPushPermission } = useAuth();
  const [conversation, setConversation] = useState(null);
  const otherUser = conversation?.otherUser || recipient || passedListing?.owner;
  const profileId = recipientId || otherUser?.id;
  const profileName = [otherUser?.firstName, otherUser?.lastName].filter(Boolean).join(' ') || 'neighbor';
  const [messagesBlocked, setMessagesBlocked] = useState(false);
  const [messages, setMessages] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(route.params?.threadId || null);
  const [threadRoot, setThreadRoot] = useState(null);
  const rootHeight = useRef(0);
  const [rootOffscreen, setRootOffscreen] = useState(false);
  const [threadMessages, setThreadMessages] = useState([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadPage, setThreadPage] = useState(1);
  const pageRef = useRef(1);
  const conversationPage = useRef({ page: 1, hasEarlier: false });
  const [hasEarlier, setHasEarlier] = useState(false);
  const [safeThreads, setSafeThreads] = useState(null);
  const scope = `${user?.id || ''}:${conversationId || ''}:${activeThreadId || ''}`;
  const foreground = useRef(false);
  const fetchGeneration = useRef(0);
  const messageRequest = useRef(null);
  const currentScope = useRef(scope);
  currentScope.current = scope;
  const visibleMessages = safeThreads && activeThreadId ? threadMessages : messages.filter(message => !safeThreads || !message.parentId);

  const contextId = threadContext?.id || listingId;
  const contextTitle = passedListing?.title || (listingId && conversation?.listing?.id === listingId ? conversation.listing.title : null);
  const routeContext = threadContext || (listingId && contextTitle ? { id: listingId, type: 'listing', title: contextTitle } : null);
  const contextKey = routeContext ? JSON.stringify([profileId, routeContext.type, routeContext.id, routeContext.title, routeContext.replyText]) : null;
  const [usedContextKey, setUsedContextKey] = useState(null);
  const activeContext = !activeThreadId && contextKey !== usedContextKey ? routeContext : null;
  const contextPrefix = privateMessagePrefix(activeContext);
  // A fresh visit from a post can introduce that subject again. Sending or
  // removing it consumes only this reference, never the whole conversation.
  useEffect(() => { setUsedContextKey(null); }, [threadContext, listingId, passedListing]);
  const draftTarget = recipientId || conversation?.otherUser?.id;
  const recovery = activeThreadId && route.params?.pendingReply?.threadId === activeThreadId ? route.params.pendingReply : null;
  const draftContextId = recovery?.contextId || contextId;
  const draftContextType = recovery?.contextType || threadContext?.type || 'listing';
  const draftScope = user?.id && draftTarget ? `${user.id}.chat.${draftTarget}${draftContextId ? `.${draftContextType}.${draftContextId}` : ''}${activeThreadId ? `.thread.${activeThreadId}` : ''}` : null;
  const trackReply = keep => updatePendingReply(user?.id, {
    scope: draftScope, conversationId, threadId: activeThreadId, contextId: draftContextId, contextType: draftContextType,
  }, keep);
  // Show the correct unsent text immediately on Back, even when SecureStore is
  // still reading. Sending always waits for the scoped recovery record.
  const draftPreviews = useRef(new Map());
  const initial = { text: draftPreviews.current.get(draftScope) || '', pending: null };
  const [storedComposer, setComposer, draft] = useFormDraft(draftScope, initial);
  const [loadedScope, setLoadedScope] = useState(draftScope);
  useEffect(() => { setLoadedScope(draftScope); }, [draftScope]);
  const composer = loadedScope === draftScope ? storedComposer : initial;
  const draftReady = loadedScope === draftScope && draft.ready;
  const newMessage = composer.text;
  const setNewMessage = text => setComposer(current => ({ ...current, text }));
  const [safeRetries, setSafeRetries] = useState(false);
  const [canCheckDelivery, setCanCheckDelivery] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [receiptVersion, setReceiptVersion] = useState(0);
  useEffect(() => {
    let active = true;
    api.getMessageCapabilities().then(data => {
      if (!active) return;
      setSafeRetries(data.idempotentMessages === true);
      setCanCheckDelivery(data.deliveryLookup === true);
      setSafeThreads(data.threadedMessages === true);
    }).catch(() => { if (active) setSafeThreads(false); });
    return () => { active = false; };
  }, []);
  const [isLoading, setIsLoading] = useState(true);
  const arrival = useChatArrival(scope, visibleMessages, !isLoading && !threadLoading && !refreshFailed);
  const [isSending, setIsSending] = useState(false);
  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [safetyTarget, setSafetyTarget] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [photoMenuVisible, setPhotoMenuVisible] = useState(false);
  // A selected photo stays local to its draft, even when a picker returns after navigation.
  const [photos, setPhotos] = useState({});
  const attachment = photos[draftScope];
  const setAttachment = next => setPhotos(previous => {
    const photo = typeof next === 'function' ? next(previous[draftScope]) : next;
    const updated = { ...previous };
    if (photo) updated[draftScope] = photo;
    else delete updated[draftScope];
    return updated;
  });
  const preparingPhoto = useRef(false);
  const [fullscreenImage, setFullscreenImage] = useState(null);
  const [emojiPickerMessage, setEmojiPickerMessage] = useState(null);
  const [emojiPickerPos, setEmojiPickerPos] = useState(null);
  const flatListRef = useRef(null);
  const messageRefs = useRef({});
  const knownMessageIds = useRef(new Set());
  const [showNewMessages, setShowNewMessages] = useState(false);
  useEffect(() => { knownMessageIds.current = new Set(visibleMessages.map(message => message.id)); }, [messages, threadMessages, activeThreadId, safeThreads]);

  useEffect(() => {
    if (!isFocused) return;
    if (conversationId) {
      // A legacy fetch marks replies as read. Wait until we know which request to use.
      if (safeThreads === null) return;
      if (activeThreadId && !safeThreads) {
        setIsLoading(false);
        return;
      }
      let timer;
      const pause = () => {
        foreground.current = false;
        fetchGeneration.current += 1;
        clearInterval(timer);
      };
      const resume = () => {
        if (foreground.current) return;
        foreground.current = true;
        if (activeThreadId) setThreadLoading(true);
        fetchMessages();
        timer = setInterval(() => fetchMessages(1, true), 5000);
      };
      if (AppState.currentState == null || AppState.currentState === 'active') resume();
      const subscription = AppState.addEventListener('change', state => {
        if (state === 'active') resume();
        else if (foreground.current) pause();
      });
      return () => { pause(); subscription.remove(); };
    } else {
      // New conversation - set up initial state
      setIsLoading(false);
      if (recipient) {
        setConversation({ otherUser: recipient });
      } else if (passedListing) {
        setConversation({
          listing: passedListing,
          otherUser: passedListing.owner,
        });
      } else if (recipientId) {
        let current = true;
        api.getUser(recipientId).then(person => {
          if (current && person) setConversation({ otherUser: person });
        }).catch(() => {});
        return () => { current = false; };
      }
    }
  }, [conversationId, recipientId, user?.id, isFocused, safeThreads, activeThreadId]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: !activeThreadId,
      title: profileName === 'neighbor' ? 'Messages' : profileName,
      header: () => <ConversationHeader navigation={navigation} person={otherUser} userId={profileId} />,
    });
  }, [otherUser, profileId, profileName, navigation, activeThreadId]);

  // Recheck when returning from a profile, where blocking is managed.
  useEffect(() => {
    if (!isFocused || !profileId) return;
    let current = true;
    api.getUserSafety(profileId).then(result => {
      if (current) setMessagesBlocked(result.blocked === true);
    }).catch(() => {});
    return () => { current = false; };
  }, [isFocused, profileId]);

  const openProfile = () => {
    if (profileId) navigation.navigate('UserProfile', { id: profileId });
  };

  const fetchMessages = async (page = 1, poll = false) => {
    const generation = fetchGeneration.current;
    const isCurrent = () => foreground.current && currentScope.current === scope && fetchGeneration.current === generation;
    if (!isCurrent()) return;
    const previous = messageRequest.current;
    if (previous?.scope === scope) {
      // Never queue timer ticks. A page request or a return to the app still needs a fresh response.
      if (poll || (previous.generation === generation && previous.page === page)) return;
      await previous.promise.catch(() => {});
      if (!isCurrent() || messageRequest.current?.scope === scope) return;
    }
    const request = { scope, generation, page };
    try {
      request.promise = safeThreads
        ? api.getConversation(conversationId, { threaded: true, ...(activeThreadId ? { threadId: activeThreadId } : {}), page })
        : api.getConversation(conversationId);
      messageRequest.current = request;
      const data = await request.promise;
      if (!isCurrent()) return;
      setConversation(data.conversation);
      if (page === 1 && !nearBottom.current && (data.messages || []).some(message => !knownMessageIds.current.has(message.id))) setShowNewMessages(true);
      if (safeThreads && activeThreadId) {
        if (data.thread?.id !== activeThreadId) {
          setThreadRoot(null);
          setRefreshFailed(true);
          return;
        }
        setThreadRoot(data.thread);
        setThreadMessages(previous => mergeMessages(previous, data.messages || []));
      } else {
        setMessages(previous => mergeMessages(previous, data.messages || []));
      }
      // Refreshing the newest page must not reset pagination for older replies.
      if (page === 1 && pageRef.current === 1 || page > 1) { setHasEarlier(data.hasMore === true); pageRef.current = page; setThreadPage(page); }
      setRefreshFailed(false);
    } catch (error) {
      if (isCurrent()) setRefreshFailed(true);
    } finally {
      if (messageRequest.current === request) messageRequest.current = null;
      if (isCurrent()) { setIsLoading(false); setThreadLoading(false); }
    }
  };

  const switchThread = (id, root = null, compose = false) => {
    if (draftReady) {
      if (composer.text) draftPreviews.current.set(draftScope, composer.text);
      else draftPreviews.current.delete(draftScope);
    }
    if (id && !activeThreadId) conversationPage.current = { page: pageRef.current, hasEarlier };
    focusReply.current = !!root && (compose || !root.replyCount) && !root.isDeleted && !messagesBlocked;
    if (!focusReply.current) Keyboard.dismiss();
    setEmojiPickerMessage(null);
    setChatError('');
    setRefreshFailed(false);
    setThreadLoading(!!id);
    setThreadRoot(root);
    rootHeight.current = 0;
    setRootOffscreen(false);
    setThreadMessages([]);
    pageRef.current = id ? 1 : conversationPage.current.page;
    setThreadPage(pageRef.current);
    setHasEarlier(id ? false : conversationPage.current.hasEarlier);
    setActiveThreadId(id);
    setShowNewMessages(false);
    restoreOffset.current = id ? null : conversationOffset.current;
    nearBottom.current = restoreOffset.current == null;
  };
  const pendingThread = useRef(null);
  const openThread = (message, compose = false) => {
    if (!safeThreads || activeThreadId || sending.current || preparingPhoto.current || isUploading) return;
    // A slow read of the main draft must not swallow a tap on a reply. Its
    // storage is separate from the thread. Wait only if someone already typed.
    if (!draftReady && composer.text) {
      pendingThread.current = { message, compose, scope: draftScope };
      return;
    }
    switchThread(message.id, message, compose);
  };
  useEffect(() => {
    const pending = pendingThread.current;
    if (!pending) return;
    if (pending.scope !== draftScope || activeThreadId || !isFocused) pendingThread.current = null;
    else if (draftReady) {
      pendingThread.current = null;
      openThread(pending.message, pending.compose);
    }
  }, [draftScope, activeThreadId, isFocused, draftReady]);
  const closeThread = () => {
    if (sending.current || isUploading) return false;
    switchThread(null);
    return true;
  };

  usePreventRemove(isFocused && !!activeThreadId, ({ data } = {}) => {
    if (!closeThread()) return;
    // A tablet sidebar selection should still navigate after the thread closes.
    if (data?.action?.type === 'REPLACE') setDeferredAction(data.action);
  });

  useEffect(() => {
    if (activeThreadId || !deferredAction) return;
    navigation.dispatch(deferredAction);
    setDeferredAction(null);
  }, [activeThreadId, deferredAction, navigation]);

  useEffect(() => {
    if (focusReply.current && activeThreadId && threadRoot && !threadRoot.isDeleted && draftReady && !messagesBlocked) {
      focusReply.current = false;
      messageInput.current?.focus?.();
    }
  }, [activeThreadId, threadRoot, draftReady, messagesBlocked]);

  const deliver = async pending => {
    if (sending.current || !draftReady || messagesBlocked) return;
    sending.current = true;
    setChatError('');
    setReceipt(null);
    setIsSending(true);
    let acknowledged = false;
    try {
      setComposer(current => ({ ...current, pending }));
      // Persist the immutable attempt before sending; retries keep the same ID.
      if (!(await draft.retry())) throw new Error('draft-storage');
      const result = await api.sendMessage(pending.payload);
      acknowledged = true;
      trackReply(false);
      if (navigation.isFocused?.() !== false) requestPushPermission?.('new_message');
      if (pending.contextKey) setUsedContextKey(pending.contextKey);
      let remainingText;
      setComposer(current => {
        remainingText = pending.payload.content && current.text.trim() === (pending.composerText ?? pending.payload.content) ? '' : current.text;
        return { ...current, pending: null, text: remainingText };
      });
      if (!conversationId && result.conversationId) navigation.setParams({ conversationId: result.conversationId });
      nearBottom.current = true;
      // Add message to list
      const newMsg = {
        id: result.id,
        senderId: user.id,
        content: pending.payload.content || null,
        // Upload references point into the private bucket. Display the signed
        // URL returned by the API immediately, without waiting for the next poll.
        imageUrl: result.imageUrl || pending.payload.imageUrl,
        isOwnMessage: true,
        createdAt: result.createdAt || new Date().toISOString(),
        parentId: result.parentId || pending.payload.parentId || null,
        replyToId: result.replyToId || pending.payload.parentId || null,
      };
      if (newMsg.parentId) setThreadMessages(prev => mergeMessages(prev, [newMsg]));
      else setMessages(prev => mergeMessages(prev, [newMsg]));
      if (pending.attachmentUri) setAttachment(current => current?.uri === pending.attachmentUri ? null : current);

      // Scroll to bottom
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: !reduceMotion });
      }, 100);
      // Local cleanup follows the server acknowledgement. Its failure must not
      // label a delivered message as unsent or offer a second send.
      if (remainingText.trim()) await draft.retry();
      else await draft.clear();
    } catch (error) {
      if (acknowledged) return;
      if (error.message !== 'draft-storage') trackReply(true);
      if (error.message === 'draft-storage') {
        // The request never left the device. Leave the editable draft ready to send.
        setComposer(current => ({ ...current, pending: null }));
        setChatError('Couldn’t save this message on your device. Nothing was sent.');
      }
      haptics.error();
    } finally {
      sending.current = false;
      setIsSending(false);
    }
  };

  const handleSend = async () => {
    if (activeThreadId && (!safeThreads || threadRoot?.id !== activeThreadId)) return;
    if ((!newMessage.trim() && !attachment) || sending.current || preparingPhoto.current || isUploading || composer.pending || !draftReady || messagesBlocked) return;
    const recipient = recipientId || conversation?.otherUser?.id;
    if (!recipient) return setChatError('Couldn’t identify the recipient. Reopen this conversation.');
    const text = newMessage.trim();
    const selected = attachment;
    preparingPhoto.current = true;
    try {
      let imageUrl = selected?.imageUrl;
      if (selected && !imageUrl) {
        setIsUploading(true);
        imageUrl = await api.uploadImage(selected.uri, 'messages');
        setAttachment(current => current?.uri === selected.uri ? { ...current, imageUrl } : current);
      }
      await deliver({ retryable: safeRetries, composerText: text, attachmentUri: selected?.uri, contextKey: activeContext ? contextKey : null, payload: {
        recipientId: recipient, ...(text || contextPrefix ? { content: (contextPrefix + text).trim() } : {}),
        ...(imageUrl ? { imageUrl } : {}),
        ...(activeContext?.type === 'listing' ? { listingId: activeContext.id } : {}),
        ...(safeThreads && activeThreadId ? { parentId: activeThreadId } : {}),
        ...(safeRetries ? { clientRequestId: Crypto.randomUUID() } : {}),
      } });
    } catch {
      setChatError('Couldn’t upload the photo. Tap send to try again.');
      haptics.error();
    } finally {
      preparingPhoto.current = false;
      setIsUploading(false);
    }
  };

  useEffect(() => {
    const notifiedThread = route.params?.threadId;
    if (!notifiedThread || notifiedThread === activeThreadId) return;
    if (sending.current || isUploading) { setChatError('Finish your current send before opening the reply.'); return; }
    switchThread(notifiedThread);
  }, [route.params?.threadId]);

  // A lost response is ambiguous. Resolve only this sender's request ID,
  // ignoring checks that finish after the user switches threads or accounts.
  const attempt = !isSending && draftReady && composer.pending;
  const requestId = attempt?.payload?.clientRequestId;
  const checkDelivery = !!requestId && canCheckDelivery && safeRetries;
  const delivery = receipt?.id === requestId ? receipt?.status : null;
  useEffect(() => {
    if (!isFocused || !checkDelivery) return;
    let current = true;
    setReceipt({ id: requestId, status: 'checking' });
    api.getMessageDelivery(requestId).then(result => {
      if (!current || currentScope.current !== scope) return;
      if (result?.delivered === false) {
        setReceipt({ id: requestId, status: 'missing' });
        return;
      }
      if (!result?.delivered || !result.conversationId || (conversationId && conversationId !== result.conversationId)) {
        throw new Error('Unknown delivery');
      }
      setComposer(value => {
        if (value.pending?.payload?.clientRequestId !== requestId) return value;
        const original = value.pending.composerText ?? value.pending.payload.content;
        return { ...value, pending: null, text: value.text.trim() === original ? '' : value.text };
      });
      draft.retry();
      trackReply(false);
      if (attempt.contextKey) setUsedContextKey(attempt.contextKey);
      if (attempt.attachmentUri) setAttachment(photo => photo?.uri === attempt.attachmentUri ? null : photo);
      if (!conversationId) navigation.setParams({ conversationId: result.conversationId });
      else fetchMessages();
    }).catch(() => {
      if (current) setReceipt({ id: requestId, status: 'unknown' });
    });
    return () => { current = false; };
  }, [requestId, isFocused, checkDelivery, receiptVersion, scope]);

  const dismissPending = () => Alert.alert('Clear this send attempt?', 'The message may have arrived. Clearing this notice won’t remove any delivered messages.', [
    { text: 'Keep it here', style: 'cancel' },
    { text: 'Clear it', onPress: () => {
      trackReply(false);
      setComposer(current => ({ ...current, pending: null }));
      setChatError('');
    } },
  ]);

  const handleMessageLongPress = useCallback((message) => {
    if (message.isDeleted) return;
    const ref = messageRefs.current[message.id];
    if (ref) {
      ref.measureInWindow((x, y, width, height) => {
        setEmojiPickerPos({
          top: y - 52,
          isOwnMessage: message.isOwnMessage,
        });
        setEmojiPickerMessage(message);
      });
    } else {
      setEmojiPickerMessage(message);
    }
  }, []);

  const handleDeleteMessage = useCallback(async (messageId) => {
    try {
      await api.deleteMessage(messageId);
      const deleted = m => m.id === messageId ? { ...m, isDeleted: true, content: null, imageUrl: null } : m;
      setMessages(prev => prev.map(deleted));
      setThreadMessages(prev => prev.map(deleted));
      setThreadRoot(prev => prev ? deleted(prev) : prev);
    } catch (error) {
      setChatError('Couldn’t delete the message. Please try again.');
      haptics.error();
    }
  }, []);

  const handleCopyMessage = useCallback(async (content) => {
    await Clipboard.setStringAsync(content);
  }, []);

  const handlePickImage = async (camera = false) => {
    if (preparingPhoto.current || sending.current || composer.pending || !draftReady) return;
    preparingPhoto.current = true;
    setChatError('');
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (permission.status !== 'granted') {
          setChatError('Allow camera access in Settings to take a photo, or choose one from your library.');
          return;
        }
      }
      const pick = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
      const result = await pick({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true });
      if (!result.canceled && result.assets?.[0]?.uri) setAttachment({ uri: result.assets[0].uri });
    } catch (error) {
      setChatError('Couldn’t open the photo picker. Please try again.');
      haptics.error();
    } finally {
      preparingPhoto.current = false;
    }
  };

  const updateMessageReactions = useCallback((messageId, emoji) => {
    const update = message => {
      if (message.id !== messageId) return message;
      const reactions = (message.reactions || []).filter(reaction => reaction.userId !== user.id);
      return { ...message, reactions: emoji ? [...reactions, { userId: user.id, emoji }] : reactions };
    };
    setMessages(previous => previous.map(update));
    setThreadMessages(previous => previous.map(update));
    setThreadRoot(previous => previous ? update(previous) : previous);
  }, [user.id]);

  const handleToggleReaction = useCallback(async (message, emoji) => {
    setChatError('');
    const existingReaction = (message.reactions || []).find(
      r => r.userId === user.id && r.emoji === emoji
    );

    try {
      if (existingReaction) {
        await api.removeReaction(message.id);
        updateMessageReactions(message.id, null);
      } else {
        await api.reactToMessage(message.id, emoji);
        updateMessageReactions(message.id, emoji);
      }
    } catch (error) {
      setChatError('Couldn’t update your reaction. Please try again.');
      haptics.error();
    }
  }, [user.id, updateMessageReactions]);

  const handleEmojiSelect = useCallback(emoji => {
    if (!emojiPickerMessage) return;
    setEmojiPickerMessage(null);
    setEmojiPickerPos(null);
    return handleToggleReaction(emojiPickerMessage, emoji);
  }, [emojiPickerMessage, handleToggleReaction]);

  const handleEmojiMore = useCallback(() => {
    const message = emojiPickerMessage;
    setEmojiPickerMessage(null);
    setEmojiPickerPos(null);
    if (message) {
      setSelectedMessage(message);
      setActionSheetVisible(true);
    }
  }, [emojiPickerMessage]);

  const getMessageActions = useCallback((message) => {
    const actions = [];
    if (message.imageUrl && !message.isDeleted) actions.push({ label: 'View photo', onPress: () => setFullscreenImage(message.imageUrl) });
    if (!message.isDeleted) actions.push({label: 'Add reaction', onPress: () => handleMessageLongPress(message)});
    if (safeThreads && !activeThreadId && !message.isDeleted) actions.push({ label: 'Reply in thread', icon: <Ionicons name="chat-reply" size={24}/>, onPress: () => openThread(message) });
    if (message.content && !message.isDeleted) {
      actions.push({
        label: 'Copy text',
        icon: <Ionicons name="copy-outline" size={20} color={COLORS.text} />,
        onPress: () => handleCopyMessage(message.content),
      });
    }
    if (message.isOwnMessage && !message.isDeleted) {
      actions.push({
        label: 'Delete message',
        icon: <Ionicons name="trash-outline" size={20} color={COLORS.danger} />,
        destructive: true,
        onPress: () => Alert.alert('Delete message?', 'This removes the message for both of you.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => handleDeleteMessage(message.id) },
        ]),
      });
    }
    if (!message.isOwnMessage && !message.isDeleted) actions.push({ label: 'Report or block', onPress: () => setSafetyTarget(message.id) });
    if (!message.isOwnMessage && profileId) {
      actions.push({
        label: 'View profile',
        icon: <Ionicons name="person-outline" size={20} color={COLORS.primary} />,
        onPress: () => navigation.navigate('UserProfile', { id: profileId }),
      });
    }
    return actions;
  }, [handleCopyMessage, handleDeleteMessage, profileId, navigation, safeThreads, activeThreadId, composer, draftReady, isUploading, hasEarlier, draftScope, messagesBlocked]);

  const renderMessage = ({ item, index, isRoot = false }) => {
    const previous = isRoot ? null : visibleMessages[index - 1] || threadRoot;
    const next = isRoot ? null : visibleMessages[index + 1];
    const meta = chatMessageMeta(item, previous);
    const endsGroup = !next || chatMessageMeta(next, item).startsGroup;
    const hasReplies = item.replyCount > 0;
    const offerReply = safeThreads && !activeThreadId && (hasReplies || (endsGroup && !item.isDeleted));
    const replyLabel = hasReplies ? `${item.replyCount} ${item.replyCount === 1 ? 'reply' : 'replies'}` : 'Reply';
    const own = item.isOwnMessage ?? item.senderId === user.id;
    const { text, context } = messagePresentation(item.content);
    return <View>
      {!isRoot && meta.showDate && <ChatDateDivider label={meta.day} />}
      <MessageBubble ref={ref => { if (ref) messageRefs.current[item.id] = ref; else delete messageRefs.current[item.id]; }}
        reduceMotion={reduceMotion} animateArrival={!isRoot && item.id === arrival}
        testID={`Chat.message.${item.id}`} own={own} startsGroup={index === 0 || meta.startsGroup} quiet hideTime={!endsGroup}
        senderName={own ? user?.firstName || 'You' : profileName}
        senderId={profileId || item.senderId} avatarUrl={otherUser?.profilePhotoUrl} onProfile={!own && profileId ? openProfile : undefined}
        profileAccessibilityLabel={`View ${profileName}’s profile`} avatarTestID={`Chat.avatar.${item.id}`}
        time={isRoot ? `${meta.day} · ${meta.time}` : meta.time} deleted={item.isDeleted}
        onLongPress={() => { setSelectedMessage({ ...item, isOwnMessage: own }); setActionSheetVisible(true); }}
        accessibilityLabel={[`${own ? 'You' : profileName}: ${messageSummary(item)}`, !endsGroup && meta.time].filter(Boolean).join('. ')}
        reactions={item.reactions} userId={user.id} onToggleReaction={emoji => handleToggleReaction(item, emoji)}
        onAddReaction={() => handleMessageLongPress(item)}
        onOptions={() => { setSelectedMessage(item); setActionSheetVisible(true); }}
        onReply={offerReply ? () => openThread(item) : undefined}
        onSwipeReply={safeThreads && !activeThreadId && !item.isDeleted && !messagesBlocked
          ? () => openThread(item, true) : undefined}
        replyLabel={replyLabel}
        replyAccessibilityLabel={hasReplies ? `View ${replyLabel} to message` : own ? 'Reply to your message' : `Reply to ${profileName}`}
        replyDisabled={isSending || isUploading || actionSheetVisible || !!emojiPickerMessage || !!safetyTarget}
        unreadReplyCount={item.unreadReplyCount}>
        {item.isDeleted ? <Text style={styles.deletedMessageText}>This message was deleted</Text> : <>
          {context && <View style={styles.messageContext}>
            <View style={styles.messageContextTitle}>
              {context.type === 'request' ? <RequestTypeIcon type={context.requestType} size={18} /> : <ListingTypeIcon listing={context} />}
              <Text style={styles.messageContextText}>{context.title}</Text>
            </View>
            {!!context.replyText && <Text style={styles.messageQuote}>“{context.replyText}”</Text>}
          </View>}
          {!!item.imageUrl && <HapticPressable onPress={() => setFullscreenImage(item.imageUrl)} onLongPress={() => { setSelectedMessage({ ...item, isOwnMessage: own }); setActionSheetVisible(true); }} longPressHaptic="selection" haptic={null} scaleDown={1} accessibilityLabel="View chat photo">
            <ShimmerImage source={{ uri: item.imageUrl }} style={styles.messageImage} accessibilityLabel="Chat photo" />
          </HapticPressable>}
          {!!text && <Text style={[styles.messageText, own && styles.ownMessageText]}>{text}</Text>}
        </>}
      </MessageBubble>
    </View>;
  };

  const threadHeader = activeThreadId && <ConversationHeader navigation={navigation} person={otherUser} userId={profileId}
    thread={{
      preview: rootOffscreen ? messageSummary(threadRoot) : undefined,
      onBack: closeThread,
      backDisabled: isSending || isUploading,
      onOptions: threadRoot && !threadRoot.isDeleted ? () => {
        setSelectedMessage(threadRoot);
        setActionSheetVisible(true);
      } : undefined,
    }} />;

  if (isLoading) {
    return <View style={styles.container}>
      {threadHeader}
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.spinner} accessibilityLabel={activeThreadId ? 'Loading replies' : 'Loading messages'} />
      </View>
    </View>;
  }

  if (activeThreadId && !safeThreads) {
    return <View style={styles.container}>
      {threadHeader}
      <View style={styles.emptyMessages}>
        <Text accessibilityRole="alert" style={styles.emptyText}>Replies are unavailable. Go back to the conversation to send a message.</Text>
      </View>
    </View>;
  }

  const pending = !isSending && composer.pending;
  const pendingPreview = pending && messageSummary(pending.payload);
  const threadUnavailable = !!activeThreadId && threadRoot?.id !== activeThreadId;
  return (
    <ComposerKeyboardView
      testID="Chat.keyboardLayout"
      style={styles.container}
      onKeyboardVisibilityChange={setKeyboardVisible}
    >
      <StatusBar style="dark" />
      {threadHeader}
      <FlatList
        testID="Chat.messages" key={activeThreadId || 'conversation'}
        ref={flatListRef}
        data={visibleMessages}
        renderItem={renderMessage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.messagesContent, { paddingLeft: SPACING.lg, paddingRight: SPACING.lg }]}
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={() => { setEmojiPickerMessage(null); setEmojiPickerPos(null); }}
        onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
          if (!activeThreadId && restoreOffset.current != null) return;
          nearBottom.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 100;
          if (activeThreadId) setRootOffscreen(rootHeight.current > 0 && contentOffset.y >= rootHeight.current);
          else conversationOffset.current = nearBottom.current ? null : Math.max(0, contentOffset.y);
        }}
        scrollEventThrottle={100}
        onContentSizeChange={() => {
          if (!activeThreadId && restoreOffset.current != null) {
            flatListRef.current?.scrollToOffset({ offset: restoreOffset.current, animated: false });
            restoreOffset.current = null;
          } else if (nearBottom.current) flatListRef.current?.scrollToEnd({ animated: false });
        }}
        onLayout={() => { if (nearBottom.current) flatListRef.current?.scrollToEnd({ animated: false }); }}
        ListHeaderComponent={<>
          {activeThreadId && threadRoot && <View style={styles.threadParent}>
            <View testID="Chat.threadRoot" onLayout={event => { rootHeight.current = event.nativeEvent.layout.height; }}>
              {renderMessage({ item: threadRoot, index: 0, isRoot: true })}
            </View>
            {threadMessages.length > 0 && <View style={styles.replyDivider}>
              <Text maxFontSizeMultiplier={1.4} style={styles.replyDividerText}>
                {hasEarlier ? 'Replies' : `${threadMessages.length} ${threadMessages.length === 1 ? 'reply' : 'replies'}`}
              </Text>
              <View style={styles.replyDividerLine} />
            </View>}
          </View>}
          {hasEarlier && <HapticPressable accessibilityLabel={activeThreadId ? 'Load earlier replies' : 'Load earlier messages'}
            onPress={() => { nearBottom.current = false; fetchMessages(threadPage + 1); }} style={styles.earlier}>
            <Text maxFontSizeMultiplier={1.4} style={styles.threadLinkText}>{activeThreadId ? 'Earlier replies' : 'Earlier messages'}</Text>
          </HapticPressable>}
        </>}
        ListEmptyComponent={!refreshFailed && !messagesBlocked && (
          threadLoading ? <ActivityIndicator color={COLORS.spinner} accessibilityLabel="Loading replies" /> :
          <View style={[styles.emptyMessages, activeThreadId && styles.emptyReplies]}>
            <Text style={styles.emptyText}>{activeThreadId ? 'No replies yet.' : 'No messages yet.'}</Text>
          </View>
        )}
      />

      {messagesBlocked && <View style={styles.blockedNotice}>
        <Text style={styles.blockedText}>Messaging is blocked.</Text>
        <HapticPressable onPress={openProfile} style={styles.profileLink}><Text maxFontSizeMultiplier={1.4} style={styles.profileLinkText}>View profile</Text></HapticPressable>
      </View>}
      {showNewMessages && <HapticPressable accessibilityRole="button" onPress={() => { nearBottom.current = true; setShowNewMessages(false); flatListRef.current?.scrollToEnd({ animated: !reduceMotion }); }} style={{ alignSelf: 'center', padding: 14, minHeight: 44, backgroundColor: COLORS.primaryMuted, borderRadius: 22, margin: 8 }}><Text maxFontSizeMultiplier={1.4} style={{ ...TYPOGRAPHY.buttonSmall, color: COLORS.primary }}>New messages ↓</Text></HapticPressable>}
      {refreshFailed && (!pending || threadUnavailable) && <View style={[styles.notice, styles.refreshNotice]}>
        <Text accessibilityRole="alert" style={[styles.noticeText, { flex: 1 }]}>{activeThreadId ? 'Couldn’t load replies.' : 'Couldn’t load messages.'}</Text>
        <HapticPressable accessibilityLabel={activeThreadId ? 'Refresh replies' : 'Refresh conversation'} onPress={() => fetchMessages()} style={styles.noticeAction}>
          <Text style={styles.threadLinkText}>Try again</Text>
        </HapticPressable>
      </View>}
      {!!chatError && !pending && <View style={styles.notice}>
        <Text accessibilityRole="alert" style={styles.noticeText}>{chatError}</Text>
      </View>}
      {!!pending && <View style={styles.notice}>
        <Text accessibilityRole="alert" style={styles.noticeText}>Delivery unconfirmed. Check the {activeThreadId ? 'replies' : 'conversation'} before sending again.</Text>
        {!!pendingPreview && <Text style={styles.noticePreview} numberOfLines={1}>{pendingPreview}</Text>}
        <View style={styles.noticeActions}>
          {checkDelivery && delivery === 'checking' && <ActivityIndicator accessibilityLabel="Checking delivery" color={COLORS.spinner} />}
          {checkDelivery && delivery === 'unknown' &&
            <ActionButton onPress={() => setReceiptVersion(value => value + 1)} label="Check delivery" />}
          {pending.retryable && safeRetries && (!checkDelivery || delivery === 'missing') && !messagesBlocked && !threadUnavailable &&
            <ActionButton onPress={() => deliver(pending)} label="Retry send" />}
          <HapticPressable onPress={dismissPending} style={styles.noticeAction} accessibilityLabel="Clear after checking">
            <Text style={styles.threadLinkText}>Clear after checking</Text>
          </HapticPressable>
        </View>
      </View>}
      {draft.error && !chatError && !pending && !!newMessage.trim() && <Text accessibilityRole="alert" style={styles.draftError}>Couldn’t save your unsent message. Keep this conversation open.</Text>}
      {!!attachment && <View style={styles.attachmentPreview}>
        <Image source={{ uri: attachment.uri }} style={styles.attachmentThumbnail} accessibilityLabel="Photo ready to send" />
        <Text maxFontSizeMultiplier={1.4} style={styles.attachmentLabel}>{isUploading ? 'Sending photo…' : 'Photo ready to send'}</Text>
        <HapticPressable accessibilityRole="button" accessibilityLabel="Remove attached photo" disabled={isUploading || isSending || !!composer.pending} onPress={() => { setAttachment(null); setChatError(''); }} style={styles.removeAttachment}>
          <Ionicons name="close" size={22} color={COLORS.primary} />
        </HapticPressable>
      </View>}
      <View testID="Chat.composerDock" style={[styles.inputContainer, { paddingBottom: keyboardVisible ? 8 : Math.max(insets.bottom, SPACING.lg), paddingLeft: SPACING.lg, paddingRight: SPACING.lg }]}>
        {!!contextPrefix && !composer.pending && <View testID="Chat.postReference" style={styles.postReference}>
          <HapticPressable style={styles.postReferenceLink} accessibilityLabel={`View ${activeContext.title}`}
            onPress={() => navigation.navigate(activeContext.type === 'request' ? 'RequestDetail' : 'ListingDetail', { id: activeContext.id })}>
            {activeContext.type === 'request' ? <RequestTypeIcon type={activeContext.requestType} size={18} /> : <ListingTypeIcon listing={activeContext} /> }
            <View style={{ flex: 1 }}>
              <Text style={styles.postReferenceText}>About: {activeContext.title}</Text>
              {!!activeContext.replyText && <Text style={styles.postReferenceQuote} numberOfLines={2}>“{activeContext.replyText}”</Text>}
            </View>
          </HapticPressable>
          <HapticPressable style={styles.removeReference} accessibilityLabel="Remove post reference"
            disabled={isSending || isUploading || !draftReady} onPress={() => setUsedContextKey(contextKey)}>
            <Ionicons name="close" size={18} color={COLORS.primary} />
          </HapticPressable>
        </View>}
        <MessageComposer
          ref={messageInput} testID="Chat.composer" softSend
          value={newMessage}
          onChangeText={setNewMessage}
          onSend={handleSend}
          placeholder={activeThreadId ? 'Reply in thread…' : 'Message…'}
          inputAccessibilityLabel={activeThreadId ? 'Thread reply' : 'Message'}
          sendAccessibilityLabel={activeThreadId ? 'Send reply' : 'Send message'}
          resetKey={activeThreadId}
          inputTestID="Chat.input.message"
          maxLength={2000 - contextPrefix.length}
          loading={isSending || isUploading}
          editable={!!draftTarget && !messagesBlocked && !threadUnavailable}
          disabled={threadUnavailable || (!newMessage.trim() && !attachment) || !!composer.pending || !draftReady || messagesBlocked}
          leadingAction={
            <HapticPressable accessibilityLabel="Attach a photo" accessibilityRole="button" style={styles.attachPhotoButton} onPress={() => setPhotoMenuVisible(true)} disabled={threadUnavailable || isUploading || isSending || !!composer.pending || !draftReady || messagesBlocked}>
              {isUploading ? <ActivityIndicator color={COLORS.spinner} /> : <Ionicons name="add" size={26} color={COLORS.primary} />}
            </HapticPressable>
          }
        />
      </View>
      <ActionSheet isVisible={photoMenuVisible} onClose={() => setPhotoMenuVisible(false)} title="Add a photo" actions={[
        { label: 'Take a photo', icon: <Ionicons name="camera-outline" size={24} color={COLORS.primary} />, onPress: () => handlePickImage(true) },
        { label: 'Choose from library', icon: <Ionicons name="images-outline" size={24} color={COLORS.primary} />, onPress: () => handlePickImage(false) },
      ]} />
      <MessageReactionMenu visible={!!emojiPickerMessage} onClose={() => setEmojiPickerMessage(null)}
        position={emojiPickerPos ? { y: emojiPickerPos.top + 52 } : undefined}
        onSelect={handleEmojiSelect} onMore={handleEmojiMore} />

      {/* Fullscreen Image Modal */}
      <Modal
        visible={!!fullscreenImage}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setFullscreenImage(null)}
      >
        <Pressable style={styles.fullscreenOverlay} onPress={() => setFullscreenImage(null)}>
          <Image source={{ uri: fullscreenImage }} style={styles.fullscreenImage} resizeMode="contain" />
          <View style={[styles.fullscreenClose, { top: Math.max(insets.top, 16), right: Math.max(insets.right, 16) }]}>
            <Ionicons name="close" size={28} color={COLORS.white} />
          </View>
        </Pressable>
      </Modal>

      {/* Message Actions */}
      {!!safetyTarget && <ContentSafetyActions key={safetyTarget} type="message" id={safetyTarget} open
        onClose={() => setSafetyTarget(null)} onBlocked={() => setMessagesBlocked(true)} />}
      <MessageActionSheet message={selectedMessage} userId={user.id} onReact={handleToggleReaction}
        isVisible={actionSheetVisible}
        onClose={() => {
          setActionSheetVisible(false);
          setSelectedMessage(null);
        }}
        title="Message"
        variant="item"
        actions={selectedMessage ? getMessageActions(selectedMessage) : []}
      />
    </ComposerKeyboardView>
  );
}

const styles = StyleSheet.create({
  replyDivider: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.md, marginBottom: SPACING.sm },
  replyDividerText: { ...TYPOGRAPHY.bodySmall, color: COLORS.textSecondary, fontFamily: 'DMSans_500Medium', fontWeight: '500', },
  replyDividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: COLORS.separator },
  notice: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, backgroundColor: COLORS.warningMuted, gap: SPACING.xs },
  refreshNotice: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  noticeActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.md },
  noticeAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACING.xs },
  noticeText: { ...TYPOGRAPHY.bodySmall, color: COLORS.text },
  noticePreview: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  draftError: { ...TYPOGRAPHY.footnote, color: COLORS.danger, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm },
  threadParent: { marginBottom: SPACING.xs },
  threadLinkText: { ...TYPOGRAPHY.footnote, fontFamily: 'DMSans_500Medium', color: COLORS.primary, fontWeight: '500', },
  earlier: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  attachmentPreview: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: COLORS.surface },
  attachmentThumbnail: { width: 48, height: 48, borderRadius: RADIUS.md },
  attachmentLabel: { flex: 1, color: COLORS.primary, ...TYPOGRAPHY.bodySmall, fontWeight: '500', fontFamily: 'DMSans_500Medium', },
  removeAttachment: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  messagesContent: {
    paddingVertical: SPACING.sm,
    flexGrow: 1,
    justifyContent: 'flex-start',
  },
  deletedMessageText: {
    ...TYPOGRAPHY.subheadline,
    fontStyle: 'italic',
    color: COLORS.textMuted,
  },
  messageImage: {
    width: 220,
    maxWidth: '100%',
    aspectRatio: 1,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.xs,
  },
  fullscreenOverlay: {
    flex: 1,
    backgroundColor: COLORS.imageViewerOverlay,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenImage: {
    width: '100%',
    height: '80%',
  },
  fullscreenClose: {
    position: 'absolute',
    top: 60,
    right: 20,
  },
  messageText: {
    ...TYPOGRAPHY.chatBody,
    color: COLORS.text,
  },
  messageContext: { borderLeftWidth: 2, borderLeftColor: COLORS.primary, paddingLeft: SPACING.sm, marginBottom: SPACING.sm, marginTop: 2 },
  messageContextTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  messageContextText: { ...TYPOGRAPHY.caption1, color: COLORS.primary, flexShrink: 1 },
  messageQuote: { ...TYPOGRAPHY.caption1, color: COLORS.textSecondary, marginTop: SPACING.xs },
  ownMessageText: {
    color: COLORS.chatOwnText,
  },
  emptyMessages: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  emptyReplies: { flex: 0, alignItems: 'flex-start', padding: 0 },
  emptyText: { ...TYPOGRAPHY.subheadline, color: COLORS.textSecondary, textAlign: 'center' },
  inputContainer: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    backgroundColor: COLORS.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
  },
  postReference: { flexDirection: 'row', alignItems: 'center', paddingLeft: SPACING.md, paddingRight: SPACING.xs, marginBottom: SPACING.xs, backgroundColor: COLORS.surface, borderRadius: RADIUS.md },
  postReferenceLink: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm },
  postReferenceText: { ...TYPOGRAPHY.footnote, color: COLORS.primary },
  postReferenceQuote: { ...TYPOGRAPHY.caption1, color: COLORS.textSecondary, marginTop: 2 },
  removeReference: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  attachPhotoButton: {
    width: 44,
    height: 44,
    marginBottom: 2,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockedNotice: { paddingHorizontal: SPACING.lg, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.sm },
  blockedText: { ...TYPOGRAPHY.footnote, color: COLORS.textSecondary },
  profileLink: { minHeight: 44, justifyContent: 'center' },
  profileLinkText: { ...TYPOGRAPHY.footnote, color: COLORS.primary, textDecorationLine: 'underline' },
});
