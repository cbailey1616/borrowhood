import React from 'react';
import { AppState, DeviceEventEmitter, FlatList, StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { render, fireEvent, waitFor, act, within } from '@testing-library/react-native';
import { UNSTABLE_usePreventRemove as usePreventRemove } from '@react-navigation/native';
import api from '../../src/services/api';
import * as SecureStore from 'expo-secure-store';
import * as ImagePicker from 'expo-image-picker';
const mockPushPermission = jest.fn();
const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null };
const mockNavigation = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };
let mockHeaderHeight = 88;
let mockWindowHeight = 844;
let mockWindowWidth = 390;
const mockInsets = { top: 44, bottom: 34, left: 0, right: 0 };
jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ requestPushPermission: mockPushPermission, user: mockUser }) }));
jest.mock('@react-navigation/elements', () => ({ useHeaderHeight: () => mockHeaderHeight }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true, default: () => ({ width: mockWindowWidth, height: mockWindowHeight, scale: 3, fontScale: 1 }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => mockInsets,
  SafeAreaView: require('react-native').View,
}));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: jest.fn(), showToast: jest.fn() }) }));
beforeEach(() => { jest.clearAllMocks(); AppState.currentState = 'active'; View.prototype.measureInWindow.mockReset(); mockHeaderHeight = 88; mockWindowHeight = 844; mockWindowWidth = 390; SecureStore.getItemAsync.mockResolvedValue(null); SecureStore.setItemAsync.mockResolvedValue(); api.getUser.mockResolvedValue({ id: 'user-2', firstName: 'Alice', lastName: 'Jones' }); api.getUserSafety.mockResolvedValue({ blocked: false }); api.getMessageCapabilities.mockResolvedValue({ idempotentMessages: false }); api.getConversation.mockResolvedValue({ conversation: { id: 'conv-1', otherUser: { id: 'user-2', firstName: 'Alice', lastName: 'Jones', profilePhotoUrl: null } }, messages: [] }); api.sendMessage.mockResolvedValue({ id: 'msg-1' }); });
describe('ChatScreen', () => {
  const route = { params: { conversationId: 'conv-1' } };
  it('pauses polling, discards stale results and resumes once without overlapping a slow chat fetch', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const conversation = { otherUser: { id: 'user-2', firstName: 'Alice' } };
    let finish;
    api.getConversation.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    api.getConversation.mockResolvedValue({ conversation, messages: [{ id: 'new', content: 'Fresh message', senderId: 'user-2' }] });
    jest.useFakeTimers();
    try {
      const screen = render(<Screen navigation={mockNavigation} route={route} />);
      await act(async () => {});
      const state = AppState.addEventListener.mock.calls.at(-1)[1];
      const remove = AppState.addEventListener.mock.results.at(-1).value.remove;
      expect(api.getConversation).toHaveBeenCalledTimes(1);
      await act(async () => jest.advanceTimersByTime(15000));
      expect(api.getConversation).toHaveBeenCalledTimes(1);
      await act(async () => { state('inactive'); state('background'); state('active'); state('active'); });
      expect(api.getConversation).toHaveBeenCalledTimes(1);
      await act(async () => finish({ conversation, messages: [{ id: 'old', content: 'Stale message', senderId: 'user-2' }] }));
      expect(api.getConversation).toHaveBeenCalledTimes(2);
      expect(screen.getByText('Fresh message')).toBeTruthy();
      expect(screen.queryByText('Stale message')).toBeNull();
      await act(async () => { state('background'); jest.advanceTimersByTime(20000); });
      expect(api.getConversation).toHaveBeenCalledTimes(2);
      await act(async () => { state('active'); state('active'); });
      expect(api.getConversation).toHaveBeenCalledTimes(3);
      await act(async () => jest.advanceTimersByTime(5000));
      expect(api.getConversation).toHaveBeenCalledTimes(4);
      screen.unmount();
      expect(remove).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(10000));
      expect(api.getConversation).toHaveBeenCalledTimes(4);
    } finally { jest.useRealTimers(); }
  });

  it('places received, historical own, and newly sent messages on the correct side', async () => {
    api.getConversation.mockResolvedValue({ conversation: { otherUser: { id: 'user-2', firstName: 'Alice' } }, messages: [
      { id: 'received', content: 'Can I collect it?', senderId: 'user-2', isOwnMessage: false, createdAt: '2026-10-02T10:00:00Z' },
      { id: 'own', content: 'Of course', senderId: 'user-1', isOwnMessage: true, createdAt: '2026-10-02T10:01:00Z' },
      { id: 'legacy-own', content: 'Saturday works', senderId: 'user-1', createdAt: '2026-10-02T10:02:00Z' },
    ] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const MessageBubble = require('../../src/components/MessageBubble').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Saturday works');
    const bubbles = () => screen.UNSAFE_getAllByType(MessageBubble).map(bubble => [bubble.props.testID, bubble.props.own]);
    expect(bubbles()).toEqual([['Chat.message.received', false], ['Chat.message.own', true], ['Chat.message.legacy-own', true]]);
    fireEvent.changeText(screen.getByTestId('Chat.input.message'), 'See you then');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Send message'));
    await screen.findByText('See you then');
    expect(bubbles()).toContainEqual(['Chat.message.msg-1', true]);
    expect(screen.queryByTestId('Chat.avatar.own')).toBeNull();
  });
  it('uses the calm shared layout and opens message actions only on long press', async () => {
    api.getConversation.mockResolvedValue({ conversation: { otherUser: { id: 'user-2', firstName: 'Alice', lastName: 'Jones' } }, messages: [
      { id: 'a', content: 'Can I collect it?', senderId: 'user-2', createdAt: '2026-10-02T10:00:00Z' },
      { id: 'b', content: 'After work would be great.', senderId: 'user-2', createdAt: '2026-10-02T10:30:00Z' },
      { id: 'c', content: 'Of course!', senderId: 'user-1', createdAt: '2026-10-02T10:31:00Z' },
    ] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const Bubble = require('../../src/components/MessageBubble').default;
    const Composer = require('../../src/components/MessageComposer').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Of course!');
    const bubbles = screen.UNSAFE_getAllByType(Bubble);
    expect(bubbles.map(b => [b.props.quiet, b.props.startsGroup, b.props.own])).toEqual([[true, true, false], [true, true, false], [true, true, true]]);
    expect(screen.UNSAFE_getByType(Composer).props.softSend).toBe(true);
    expect(screen.queryByLabelText('Add reaction')).toBeNull();
    expect(screen.queryByLabelText('Message options')).toBeNull();
    act(() => bubbles[2].props.onLongPress());
    expect(await screen.findByText('Add reaction')).toBeTruthy();
    expect(screen.getByText('Delete message')).toBeTruthy();
    View.prototype.measureInWindow.mockImplementation(callback => callback(0, 200, 290, 100));
    fireEvent.press(screen.getByText('Add reaction'));
    await waitFor(() => expect(screen.UNSAFE_getByType(require('../../src/components/MessageReactionMenu').default).props.visible).toBe(true));
  });
  it('never shows read receipts, including with messages from an older server', async () => {
    api.getConversation.mockResolvedValueOnce({ conversation: { otherUser: { id: 'user-2', firstName: 'Alice' } },
      messages: [true, false].map((isRead, index) => ({ id: `message-${index}`, content: `Hello ${index}`, isOwnMessage: true, isRead, createdAt: new Date().toISOString() })) });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Hello 0', {}, { timeout: 5000 });
    const icons = screen.UNSAFE_getAllByType(require('../../src/components/Icon').Ionicons.type);
    expect(icons.some(icon => ['checkmark', 'checkmark-done'].includes(icon.props.name))).toBe(false);
  });
  it('opens the person’s profile from a message photo and the header, with safety actions off the chat', async () => {
    api.getConversation.mockResolvedValueOnce({ conversation: { otherUser: { id: 'user-2', firstName: 'Alice', lastName: 'Jones' } },
      messages: [{ id: 'incoming', content: 'Hi there', isOwnMessage: false, createdAt: new Date().toISOString() }] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByTestId('Chat.avatar.incoming'));
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('UserProfile', { id: 'user-2' });
    expect(screen.queryByLabelText('Report or block')).toBeNull();
    const header = mockNavigation.setOptions.mock.calls.at(-1)[0].header;
    const headerScreen = render(header());
    fireEvent.press(headerScreen.getByTestId('Chat.profileHeader'));
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('UserProfile', { id: 'user-2' });
    fireEvent.press(headerScreen.getByLabelText('Back'));
    expect(mockNavigation.goBack).toHaveBeenCalled();
  });

  it('keeps older message subjects readable without repeating the stored prefix as prose', async () => {
    api.getConversation.mockResolvedValueOnce({ conversation: { otherUser: { id: 'user-2', firstName: 'Alice' } },
      messages: [{ id: 'incoming', content: 'About item: “Hose clamp”\n\nNeed it for gutters', isOwnMessage: false, createdAt: new Date().toISOString() }] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Hose clamp');
    expect(screen.getByText('Need it for gutters')).toBeTruthy();
    expect(screen.queryByText(/About item:/)).toBeNull();
  });

  it('disables sending after a person is blocked on their profile and re-enables it after unblocking', async () => {
    const focus = jest.spyOn(require('@react-navigation/native'), 'useIsFocused').mockReturnValue(true);
    try {
      const Screen = require('../../src/screens/ChatScreen').default;
      const screen = render(<Screen navigation={mockNavigation} route={route} />);
      const input = await screen.findByTestId('Chat.input.message');
      fireEvent.changeText(input, 'A saved draft');
      await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
      const returnFromProfile = async blocked => {
        focus.mockReturnValue(false);
        screen.rerender(<Screen navigation={mockNavigation} route={route} />);
        api.getUserSafety.mockResolvedValue({ blocked });
        focus.mockReturnValue(true);
        await act(async () => screen.rerender(<Screen navigation={mockNavigation} route={route} />));
      };
      await returnFromProfile(true);
      expect(screen.getByText('Messaging is blocked.')).toBeTruthy();
      expect(screen.getByLabelText('Send message')).toBeDisabled();
      expect(screen.getByLabelText('Attach a photo')).toBeDisabled();
      expect(input.props.value).toBe('A saved draft');
      fireEvent.press(screen.getByLabelText('Send message'));
      expect(api.sendMessage).not.toHaveBeenCalled();
      await returnFromProfile(false);
      expect(screen.queryByText('Messaging is blocked.')).toBeNull();
      expect(screen.getByLabelText('Send message')).not.toBeDisabled();
    } finally { focus.mockRestore(); }
  });
  const choosePhoto = async (screen, label = 'Choose from library') => {
    await waitFor(() => expect(screen.getByLabelText('Attach a photo')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Attach a photo'));
    await act(async () => fireEvent.press(await screen.findByText(label)));
  };

  it.each([
    { screenHeight: 844, headerHeight: 103, nativeOrigin: 120, keyboardTop: 520 },
    { screenHeight: 667, headerHeight: 88, nativeOrigin: 88, keyboardTop: 407 },
  ])('keeps the composer above the native keyboard on a $screenHeight-point screen', async ({ screenHeight, headerHeight, nativeOrigin, keyboardTop }) => {
    mockHeaderHeight = headerHeight;
    mockWindowHeight = screenHeight;
    View.prototype.measureInWindow.mockImplementation(callback => callback(0, nativeOrigin, 390, screenHeight - nativeOrigin));
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const input = await screen.findByTestId('Chat.input.message');
    expect(input.props.keyboardAppearance).toBe('light');
    expect(input.props.inputAccessoryViewID).toBeUndefined();
    expect(screen.queryByLabelText('Done, close keyboard')).toBeNull();
    const viewportHeight = screenHeight - nativeOrigin;
    await act(async () => fireEvent(screen.getByTestId('Chat.keyboardLayout'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: viewportHeight } },
      persist: jest.fn(),
    }));
    const composerPadding = () => StyleSheet.flatten(screen.getByTestId('Chat.composerDock').props.style).paddingBottom;
    expect(composerPadding()).toBeGreaterThanOrEqual(mockInsets.bottom);
    await act(async () => DeviceEventEmitter.emit('keyboardWillShow', {
      duration: 0, easing: 'keyboard',
      endCoordinates: { screenY: keyboardTop, screenX: 0, width: 390, height: screenHeight - keyboardTop },
    }));
    const keyboardPadding = StyleSheet.flatten(screen.getByTestId('Chat.keyboardLayout').props.style).paddingBottom;
    expect(nativeOrigin + viewportHeight - keyboardPadding).toBe(keyboardTop);
    expect(composerPadding()).toBe(8);
    await act(async () => DeviceEventEmitter.emit('keyboardWillHide', {
      duration: 0, easing: 'keyboard',
      endCoordinates: { screenY: screenHeight, screenX: 0, width: 390, height: 0 },
    }));
    expect(StyleSheet.flatten(screen.getByTestId('Chat.keyboardLayout').props.style).paddingBottom).toBe(0);
    expect(composerPadding()).toBeGreaterThanOrEqual(mockInsets.bottom);
  });

  it('keeps newly typed text while the previous message sends and prevents duplicate sends', async () => {
    let finishSend;
    api.sendMessage.mockImplementationOnce(() => new Promise(resolve => { finishSend = resolve; }));
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const input = await screen.findByTestId('Chat.input.message');
    fireEvent.changeText(input, 'On my way');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Send message'));
    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText('Send message')).toBeDisabled();
    expect(screen.getByLabelText('Attach a photo')).toBeDisabled();
    fireEvent.changeText(input, 'I will bring a bag');
    fireEvent.press(screen.getByLabelText('Send message'));
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
    await act(async () => finishSend({ id: 'message-sent' }));
    expect(input.props.value).toBe('I will bring a bag');
    expect(screen.getByLabelText('Send message')).not.toBeDisabled();
    expect(api.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ content: 'On my way' }));
  });

  it('previews a library photo before sending it with its caption', async () => {
    ImagePicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///photo.jpg' }] });
    api.uploadImage.mockResolvedValueOnce('https://private-bucket/messages/photo.jpg');
    api.sendMessage.mockResolvedValueOnce({ id: 'photo-message', imageUrl: 'https://api.example/private-photos/signed' });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByPlaceholderText('Message…');
    await choosePhoto(screen);
    await screen.findByText('Photo ready to send');
    expect(api.uploadImage).not.toHaveBeenCalled();
    expect(api.sendMessage).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByPlaceholderText('Message…'), 'Here is the ladder');
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.uploadImage).toHaveBeenCalledWith('file:///photo.jpg', 'messages');
    expect(api.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ content: 'Here is the ladder', imageUrl: 'https://private-bucket/messages/photo.jpg' }));
    expect(screen.queryByText('Photo ready to send')).toBeNull();
    const photo = screen.UNSAFE_getAllByType(require('../../src/components/ShimmerImage').default).find(view => view.props.accessibilityLabel === 'Chat photo');
    expect(photo.props.source).toEqual({ uri: 'https://api.example/private-photos/signed' });
  });

  it('does not call a delivered photo a draft or a failed send if local cleanup fails', async () => {
    ImagePicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///sent.jpg' }] });
    api.uploadImage.mockResolvedValueOnce('https://private-bucket/messages/sent.jpg');
    api.sendMessage.mockResolvedValueOnce({ id: 'sent-photo', imageUrl: 'https://api.example/sent-photo' });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByPlaceholderText('Message…');
    await choosePhoto(screen);
    SecureStore.deleteItemAsync.mockRejectedValueOnce(new Error('local storage unavailable'));
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Draft saved|Send not confirmed|Private conversation|Only you and/)).toBeNull();
    expect(screen.queryByText('Retry send')).toBeNull();
    expect(screen.queryByText('Photo ready to send')).toBeNull();
    expect(screen.getByLabelText('Send message')).toBeDisabled();
    expect(screen.queryByLabelText('Report or block')).toBeNull();
  });

  it('takes a camera photo and safely retries an uncertain photo-only send without uploading twice', async () => {
    api.getMessageCapabilities.mockResolvedValue({ idempotentMessages: true });
    ImagePicker.requestCameraPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
    ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///camera.jpg' }] });
    api.uploadImage.mockResolvedValueOnce('https://private-bucket/messages/camera.jpg');
    api.sendMessage.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({ id: 'photo-message' });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByPlaceholderText('Message…');
    await choosePhoto(screen, 'Take a photo');
    await screen.findByText('Photo ready to send');
    expect(ImagePicker.launchCameraAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: true }));
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    const retry = await screen.findByText('Retry send');
    await act(async () => fireEvent.press(retry));
    expect(api.uploadImage).toHaveBeenCalledTimes(1);
    expect(api.sendMessage.mock.calls[0][0]).toEqual(api.sendMessage.mock.calls[1][0]);
    expect(api.sendMessage.mock.calls[0][0].content).toBeUndefined();
    expect(api.sendMessage.mock.calls[0][0].clientRequestId).toBeTruthy();
  });

  it('can remove an attachment and does not send when the picker is canceled', async () => {
    ImagePicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///remove.jpg' }] }).mockResolvedValueOnce({ canceled: true });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByPlaceholderText('Message…');
    await choosePhoto(screen);
    await screen.findByText('Photo ready to send');
    fireEvent.press(screen.getByLabelText('Remove attached photo'));
    await choosePhoto(screen);
    expect(screen.getByLabelText('Send message')).toBeDisabled();
    expect(api.uploadImage).not.toHaveBeenCalled();
    expect(api.sendMessage).not.toHaveBeenCalled();
  });

  it('keeps the photo and caption if uploading fails, then sends on retry', async () => {
    ImagePicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///retry.jpg' }] });
    api.uploadImage.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('https://private-bucket/messages/retry.jpg');
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const input = await screen.findByPlaceholderText('Message…');
    fireEvent.changeText(input, 'A closer look');
    await choosePhoto(screen);
    await screen.findByText('Photo ready to send');
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    await screen.findByText(/Couldn’t upload the photo/);
    expect(input.props.value).toBe('A closer look');
    expect(screen.getByText('Photo ready to send')).toBeTruthy();
    expect(api.sendMessage).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
    expect(api.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ content: 'A closer look', imageUrl: 'https://private-bucket/messages/retry.jpg' }));
  });

  it('offers the library fallback when camera permission is denied', async () => {
    ImagePicker.requestCameraPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByPlaceholderText('Message…');
    await choosePhoto(screen, 'Take a photo');
    await screen.findByText(/Allow camera access in Settings/);
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
    expect(api.uploadImage).not.toHaveBeenCalled();
  });
  it('fetches conversation on mount', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => { expect(api.getConversation).toHaveBeenCalledWith('conv-1'); });
  });
  it('renders message input', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const { findByPlaceholderText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByPlaceholderText('Message…');
  });
  it('displays messages', async () => {
    api.getConversation.mockResolvedValue({ conversation: { id: 'conv-1', otherUser: { id: 'user-2', firstName: 'Alice', lastName: 'Jones', profilePhotoUrl: null } }, messages: [{ id: 'msg-1', content: 'Hello there!', senderId: 'user-2', createdAt: new Date().toISOString() }] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const { findByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByText('Hello there!');
  });
  it('send button calls api.sendMessage', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const { findByPlaceholderText, getByLabelText } = render(<Screen navigation={mockNavigation} route={route} />);
    const input = await findByPlaceholderText('Message…');
    fireEvent.changeText(input, 'Hi!');
    await waitFor(() => expect(getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => { fireEvent.press(getByLabelText('Send message')); });
    expect(api.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ content: 'Hi!' }));
  });

  it('sends the visible post context to both participants and clears only the sent draft', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { ...route.params, threadContext: { id: 'request-1', type: 'request', title: 'Need a ladder', replyText: 'I have one you can use.' } } }} />);
    const input = await screen.findByPlaceholderText('Message…');
    fireEvent.changeText(input, 'Can I pick it up tomorrow?');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ content: 'About request: “Need a ladder”\nReplying to: “I have one you can use.”\n\nCan I pick it up tomorrow?' }));
    expect(input.props.value).toBe('');
  });

  it('sends a service reply with its request title and no unrelated item from an existing chat', async () => {
    api.getConversation.mockResolvedValue({ conversation: {
      id: 'conv-1', otherUser: { id: 'user-2', firstName: 'Alice', lastName: 'Jones' },
      listing: { id: 'old-private-item', title: 'Old ladder' },
    }, messages: [] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: {
      ...route.params, recipientId: 'user-2',
      threadContext: { id: 'req-1', type: 'request', requestType: 'service', title: 'Babysitter' },
    } }} />);
    const input = await screen.findByPlaceholderText('Message…');
    expect(api.sendMessage).not.toHaveBeenCalled();
    expect(screen.getByText('About: Babysitter')).toBeTruthy();
    expect(screen.queryByText('Old ladder')).toBeNull();
    expect(screen.UNSAFE_queryByType(require('../../src/components/ChatExchangeCard').default)).toBeNull();
    fireEvent.press(screen.getByLabelText('View Babysitter'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestDetail', { id: 'req-1' });
    fireEvent.changeText(input, 'I’m available Saturday');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenCalledWith({
      recipientId: 'user-2', content: 'About request: “Babysitter”\n\nI’m available Saturday',
    });
    expect(input.props.value).toBe('');
  });

  it('keeps an ordinary conversation free of its old item and sends without that item', async () => {
    api.getConversation.mockResolvedValueOnce({ conversation: { otherUser: { id: 'user-2', firstName: 'Alice' }, listing: { id: 'old-item', title: 'Old ladder' } }, messages: [] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const input = await screen.findByTestId('Chat.input.message');
    expect(screen.queryByText('Old ladder')).toBeNull();
    expect(screen.queryByTestId('Chat.postReference')).toBeNull();
    expect(api.getTransactions).not.toHaveBeenCalled();
    fireEvent.changeText(input, 'Do you know a good gardener?');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenCalledWith({ recipientId: 'user-2', content: 'Do you know a good gardener?' });
  });

  it('references a post once and lets the next message change the subject', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { ...route.params,
      threadContext: { id: 'drill', type: 'listing', title: 'Drill' },
    } }} />);
    const input = await screen.findByTestId('Chat.input.message');
    fireEvent.changeText(input, 'Is Saturday okay?');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenLastCalledWith({ recipientId: 'user-2', listingId: 'drill', content: 'About item: “Drill”\n\nIs Saturday okay?' });
    expect(screen.queryByTestId('Chat.postReference')).toBeNull();
    fireEvent.changeText(input, 'Also, are your garden chairs still available?');
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenLastCalledWith({ recipientId: 'user-2', content: 'Also, are your garden chairs still available?' });
    screen.rerender(<Screen navigation={mockNavigation} route={{ params: { ...route.params,
      threadContext: { id: 'chairs', type: 'listing', title: 'Garden chairs' },
    } }} />);
    await waitFor(() => expect(screen.getByLabelText('Remove post reference')).not.toBeDisabled());
    fireEvent.changeText(screen.getByTestId('Chat.input.message'), 'These would be perfect for our picnic.');
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenLastCalledWith({ recipientId: 'user-2', listingId: 'chairs', content: 'About item: “Garden chairs”\n\nThese would be perfect for our picnic.' });
  });

  it('can remove a post reference before sending without discarding typed text', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { ...route.params,
      threadContext: { id: 'drill', type: 'listing', title: 'Drill' },
    } }} />);
    const input = await screen.findByTestId('Chat.input.message');
    fireEvent.changeText(input, 'Just saying hello');
    await waitFor(() => expect(screen.getByLabelText('Remove post reference')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Remove post reference'));
    expect(input.props.value).toBe('Just saying hello');
    expect(screen.queryByTestId('Chat.postReference')).toBeNull();
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenLastCalledWith({ recipientId: 'user-2', content: 'Just saying hello' });
  });

  it('keeps a failed post reference intact for retry, then removes it from follow-up messages', async () => {
    api.getMessageCapabilities.mockResolvedValue({ idempotentMessages: true });
    api.sendMessage.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({ id: 'confirmed' });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { ...route.params,
      threadContext: { id: 'drill', type: 'listing', title: 'Drill' },
    } }} />);
    const input = await screen.findByTestId('Chat.input.message');
    fireEvent.changeText(input, 'Can I borrow it?');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    const firstPayload = api.sendMessage.mock.calls[0][0];
    expect(screen.getByText('Drill · Can I borrow it?')).toBeTruthy();
    expect(screen.queryByText(/About item:/)).toBeNull();
    expect(screen.queryByLabelText('Refresh conversation')).toBeNull();
    fireEvent.changeText(input, 'Another thought');
    await act(async () => fireEvent.press(screen.getByText('Retry send')));
    expect(api.sendMessage).toHaveBeenLastCalledWith(firstPayload);
    expect(input.props.value).toBe('Another thought');
    expect(mockPushPermission).toHaveBeenCalledWith('new_message');
    expect(screen.queryByTestId('Chat.postReference')).toBeNull();
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'Another thought' }));
    expect(api.sendMessage.mock.calls.at(-1)[0]).not.toHaveProperty('listingId');
  });

  it('starts a new service conversation only when the responder sends a message', async () => {
    api.sendMessage.mockResolvedValueOnce({ id: 'first-reply', conversationId: 'new-conversation' });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: {
      recipientId: 'user-2', recipient: { id: 'user-2', firstName: 'Alice', lastName: 'Jones' },
      threadContext: { id: 'req-1', type: 'request', requestType: 'service', title: 'Babysitter' },
    } }} />);
    const input = await screen.findByPlaceholderText('Message…');
    expect(api.getConversation).not.toHaveBeenCalled();
    expect(api.sendMessage).not.toHaveBeenCalled();
    fireEvent.changeText(input, 'I can help');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(screen.getByLabelText('Send message')));
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
    expect(api.sendMessage).toHaveBeenCalledWith({ recipientId: 'user-2', content: 'About request: “Babysitter”\n\nI can help' });
    expect(mockNavigation.setParams).toHaveBeenCalledWith({ conversationId: 'new-conversation' });
    expect(input.props.value).toBe('');
  });

  it('retries an uncertain send using the same immutable key and preserves newly typed text', async () => {
    api.getMessageCapabilities.mockResolvedValue({ idempotentMessages: true });
    api.sendMessage.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({ id: 'msg-1' });
    const Screen = require('../../src/screens/ChatScreen').default;
    const { findByPlaceholderText, getByLabelText, findByText } = render(<Screen navigation={mockNavigation} route={route} />);
    const input = await findByPlaceholderText('Message…');
    fireEvent.changeText(input, 'Hi!');
    await waitFor(() => expect(getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(getByLabelText('Send message')));
    const retry = await findByText('Retry send');
    expect(mockPushPermission).not.toHaveBeenCalled();
    fireEvent.changeText(input, 'Another thought');
    await act(async () => fireEvent.press(retry));
    expect(api.sendMessage.mock.calls[0][0]).toEqual(api.sendMessage.mock.calls[1][0]);
    expect(api.sendMessage.mock.calls[0][0].clientRequestId).toBeTruthy();
    expect(input.props.value).toBe('Another thought');
    expect(mockPushPermission).toHaveBeenCalledWith('new_message');
  });

  it('does not offer duplicate-prone retries against an older backend', async () => {
    api.sendMessage.mockRejectedValueOnce(new Error('timeout'));
    const Screen = require('../../src/screens/ChatScreen').default;
    const { findByPlaceholderText, getByLabelText, findByText, queryByText } = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.changeText(await findByPlaceholderText('Message…'), 'Hi!');
    await waitFor(() => expect(getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(getByLabelText('Send message')));
    await findByText('Clear after checking');
    expect(queryByText('Retry send')).toBeNull();
    expect(getByLabelText('Send message')).toBeDisabled();
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('does not send if its recovery record could not be stored', async () => {
    SecureStore.setItemAsync.mockRejectedValue(new Error('full'));
    const Screen = require('../../src/screens/ChatScreen').default;
    const { findByPlaceholderText, getByLabelText, findByText } = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.changeText(await findByPlaceholderText('Message…'), 'Hi!');
    await waitFor(() => expect(getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(getByLabelText('Send message')));
    await findByText(/Nothing was sent/);
    expect(api.sendMessage).not.toHaveBeenCalled();
  });

  it('restores a pending send when a new chat is reopened from Inbox', async () => {
    const values = new Map();
    SecureStore.getItemAsync.mockImplementation(async key => values.get(key) ?? null);
    SecureStore.setItemAsync.mockImplementation(async (key, value) => { values.set(key, value); });
    api.getMessageCapabilities.mockResolvedValue({ idempotentMessages: true });
    api.sendMessage.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({ id: 'msg-1' });
    const Screen = require('../../src/screens/ChatScreen').default;
    const first = render(<Screen navigation={mockNavigation} route={{ params: { recipientId: 'user-2' } }} />);
    fireEvent.changeText(await first.findByPlaceholderText('Message…'), 'Keep this attempt');
    await waitFor(() => expect(first.getByLabelText('Send message')).not.toBeDisabled());
    await act(async () => fireEvent.press(first.getByLabelText('Send message')));
    await first.findByText('Retry send');
    first.unmount();
    const reopened = render(<Screen navigation={mockNavigation} route={route} />);
    const retry = await reopened.findByText('Retry send');
    await act(async () => fireEvent.press(retry));
    expect(api.sendMessage.mock.calls[1][0]).toEqual(api.sendMessage.mock.calls[0][0]);
  });
});

  it('opens another conversation from the tablet sidebar and removes the sidebar in Split View', async () => {
    mockWindowWidth = 1032;
    api.getConversations.mockResolvedValue([{ id: 'conv-2', otherUser: { id: 'user-3', firstName: 'Sam', lastName: 'Rivera' }, lastMessage: 'See you soon', unreadCount: 1 }]);
    const Screen = require('../../src/screens/ChatScreen').default;
    const props = { navigation: mockNavigation, route: { params: { conversationId: 'conv-1' } } };
    const screen = render(<Screen {...props} />);
    fireEvent.press(await screen.findByText('Sam Rivera'));
    expect(mockNavigation.replace).toHaveBeenCalledWith('Chat', { conversationId: 'conv-2' });
    mockWindowWidth = 600;
    screen.rerender(<Screen {...props} />);
    expect(screen.queryByText('Sam Rivera')).toBeNull();
    expect(screen.getByTestId('Chat.input.message')).toBeTruthy();
  });


describe('private message threads', () => {
  const conversation = { id: 'conv-1', otherUser: { id: 'user-2', firstName: 'Alice', lastName: 'Jones' } };
  const root = { id: 'root-1', content: 'Can we arrange pickup?', isOwnMessage: false, createdAt: new Date().toISOString(), replyCount: 2 };
  const child = { id: 'reply-1', parentId: root.id, content: 'Meet by the garage.', isOwnMessage: false, createdAt: new Date().toISOString() };
  beforeEach(() => {
    api.getMessageCapabilities.mockResolvedValue({ idempotentMessages: false, threadedMessages: true });
    api.getConversation.mockImplementation(async (_id, params) => params?.threadId
      ? { conversation, thread: root, messages: [child], hasMore: false }
      : { conversation, messages: [root], hasMore: false });
  });
  it('leaves an uncertain reply, restores its check and avoids a duplicate on confirmation', async () => {
    const storage = new Map();
    SecureStore.getItemAsync.mockImplementation(async key => storage.get(key) || null);
    SecureStore.setItemAsync.mockImplementation(async (key, value) => storage.set(key, value));
    SecureStore.deleteItemAsync.mockImplementation(async key => storage.delete(key));
    api.getMessageCapabilities.mockResolvedValue({ idempotentMessages: true, threadedMessages: true, deliveryLookup: true });
    api.sendMessage.mockRejectedValueOnce(new Error('lost response'));
    api.getMessageDelivery.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ delivered: true, conversationId: conversation.id });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id, threadId: root.id } }} />);
    await screen.findByText(child.content);
    fireEvent.changeText(screen.getByLabelText('Thread reply'), 'See you there');
    await waitFor(() => expect(screen.getByLabelText('Send reply')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Send reply'));
    await screen.findByText('Check delivery');
    expect(screen.queryByText('Retry send')).toBeNull();
    fireEvent.press(screen.getByLabelText('Back to conversation'));
    const reopen = await screen.findByLabelText('View 2 replies to message');
    const { pendingReplies } = require('../../src/utils/pendingReplies');
    expect(await pendingReplies(mockUser.id)).toMatchObject([{ conversationId: conversation.id, threadId: root.id }]);
    await waitFor(() => expect(reopen).not.toBeDisabled());
    fireEvent.press(reopen);
    await waitFor(() => expect(api.getMessageDelivery).toHaveBeenCalledTimes(2));
    expect(api.getMessageDelivery).toHaveBeenCalledWith(api.sendMessage.mock.calls[0][0].clientRequestId);
    await waitFor(() => expect(screen.getByLabelText('Thread reply').props.value).toBe(''));
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
    expect(await pendingReplies(mockUser.id)).toEqual([]);
  });
  it('offers a retry only after checking the original request and reuses its key', async () => {
    api.getMessageCapabilities.mockResolvedValue({ idempotentMessages: true, threadedMessages: true, deliveryLookup: true });
    api.sendMessage.mockRejectedValueOnce(new Error('offline'));
    let confirm;
    api.getMessageDelivery.mockImplementationOnce(() => new Promise(resolve => { confirm = resolve; }));
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id, threadId: root.id } }} />);
    await screen.findByText(child.content);
    fireEvent.changeText(screen.getByLabelText('Thread reply'), 'Testing pickup');
    await waitFor(() => expect(screen.getByLabelText('Send reply')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Send reply'));
    await screen.findByLabelText('Checking delivery');
    expect(screen.queryByText('Retry send')).toBeNull();
    await act(async () => confirm({ delivered: false }));
    fireEvent.press(await screen.findByText('Retry send'));
    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledTimes(2));
    expect(api.sendMessage.mock.calls[0][0]).toEqual(api.sendMessage.mock.calls[1][0]);
  });
  it('reacts from a long press without a second menu and confirms removal', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const alert = jest.spyOn(require('../../src/components/ThemedAlert').ThemedAlert, 'alert').mockImplementation(() => {});
    api.reactToMessage = jest.fn().mockResolvedValue({});
    api.deleteMessage = jest.fn().mockResolvedValue({});
    try {
      api.getConversation.mockResolvedValue({ conversation, messages: [{ ...root, isOwnMessage: true }] });
      const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id } }} />);
      fireEvent(await screen.findByText(root.content), 'longPress');
      fireEvent.press(screen.getByLabelText('React: Love'));
      await waitFor(() => expect(api.reactToMessage).toHaveBeenCalledWith(root.id, '❤️'));
      fireEvent(screen.getByText(root.content), 'longPress');
      fireEvent.press(screen.getByText('Delete message'));
      await waitFor(() => expect(alert).toHaveBeenCalled());
      expect(api.deleteMessage).not.toHaveBeenCalled();
      await act(async () => alert.mock.calls[0][2].find(action => action.style === 'destructive').onPress());
      expect(api.deleteMessage).toHaveBeenCalledWith(root.id);
    } finally { alert.mockRestore(); }
  });
  it('shows a first Reply at the end of a group and keeps older threads easy to open', async () => {
    const messages = [
      { ...root, id: 'older', content: 'Earlier question', replyCount: 1 },
      { ...root, id: 'middle', content: 'More details', replyCount: 0 },
      { ...root, id: 'last', content: 'One more thing', replyCount: 0 },
    ];
    api.getConversation.mockResolvedValue({ conversation, messages });
    const Bubble = require('../../src/components/MessageBubble').default;
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id } }} />);
    await screen.findByLabelText('Reply to Alice Jones');
    expect(screen.getByLabelText('View 1 reply to message')).toBeTruthy();
    expect(screen.getAllByLabelText('Reply to Alice Jones')).toHaveLength(1);
    expect(screen.queryByText('Alice Jones')).toBeNull();
    expect(screen.UNSAFE_getAllByType(Bubble).map(bubble => bubble.props.hideTime)).toEqual([true, true, false]);
    fireEvent(screen.getByText('More details'), 'longPress');
    expect(screen.getByText('Reply in thread')).toBeTruthy();
    expect(screen.getByText('Report or block')).toBeTruthy();
  });
  it('opens a first reply without moving a photo out of the main draft, then returns on native Back', async () => {
    const post = { ...root, replyCount: 0 };
    api.getConversation.mockImplementation(async (_id, params) => params?.threadId
      ? { conversation, thread: post, messages: [] } : { conversation, messages: [post] });
    ImagePicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///main.jpg' }] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id } }} />);
    await screen.findByText(post.content);
    await waitFor(() => expect(screen.getByLabelText('Attach a photo')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Attach a photo'));
    await act(async () => fireEvent.press(await screen.findByText('Choose from library')));
    expect(await screen.findByText('Photo ready to send')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Reply to Alice Jones'));
    await screen.findByText('No replies yet.');
    expect(screen.getByText('Replies · Alice Jones')).toBeTruthy();
    expect(screen.queryByText('Photo ready to send')).toBeNull();
    expect(screen.getByLabelText('Thread reply').props.placeholder).toBe('Reply in thread…');
    const [active, back] = usePreventRemove.mock.calls.at(-1);
    expect(active).toBe(true);
    act(() => back({ data: { action: { type: 'GO_BACK' } } }));
    await screen.findByLabelText('Send message');
    expect(screen.getByText('Photo ready to send')).toBeTruthy();
    expect(usePreventRemove.mock.calls.at(-1)[0]).toBe(false);
    expect(api.sendMessage).not.toHaveBeenCalled();
  });
  it('places the original message in the header only after it scrolls offscreen', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id, threadId: root.id } }} />);
    await screen.findByText(child.content);
    const header = () => within(screen.getByTestId('Chat.profileHeader'));
    expect(header().queryByText(root.content)).toBeNull();
    fireEvent(screen.getByTestId('Chat.threadRoot'), 'layout', { nativeEvent: { layout: { height: 104 } } });
    const scroll = y => fireEvent.scroll(screen.getByTestId('Chat.messages'), {
      nativeEvent: { contentSize: { height: 1200 }, layoutMeasurement: { height: 600 }, contentOffset: { y } },
    });
    scroll(180);
    expect(header().getByText(root.content)).toBeTruthy();
    scroll(0);
    expect(header().queryByText(root.content)).toBeNull();
  });
  it('does not turn an unsupported reply notification into a main conversation send', async () => {
    api.getMessageCapabilities.mockResolvedValue({ threadedMessages: false });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id, threadId: root.id } }} />);
    await screen.findByText(/Replies are unavailable/);
    expect(screen.queryByLabelText('Send message')).toBeNull();
    expect(api.getConversation).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Back to conversation'));
    await screen.findByLabelText('Send message');
    expect(api.sendMessage).not.toHaveBeenCalled();
  });
  it('retries a failed thread fetch in place before allowing a reply', async () => {
    api.getConversation.mockRejectedValueOnce(new Error('offline'));
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id, threadId: root.id } }} />);
    await screen.findByLabelText('Refresh replies');
    expect(screen.getByLabelText('Send reply')).toBeDisabled();
    expect(screen.getByLabelText('Attach a photo')).toBeDisabled();
    expect(screen.queryByText('No replies yet.')).toBeNull();
    fireEvent.press(screen.getByLabelText('Refresh replies'));
    await screen.findByText(child.content);
    expect(api.getConversation).toHaveBeenLastCalledWith(conversation.id, expect.objectContaining({ threadId: root.id }));
    expect(screen.queryByLabelText('Refresh replies')).toBeNull();
  });
  it('opens a thread on the first tap even while the conversation draft is loading', async () => {
    let finish;
    SecureStore.getItemAsync.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id } }} />);
    fireEvent.press(await screen.findByLabelText('View 2 replies to message'));
    await screen.findByText(child.content);
    await act(async () => { finish(null); });
    expect(screen.getByText(child.content)).toBeTruthy();
    expect(api.sendMessage).not.toHaveBeenCalled();
  });
  it('opens replies with their original message and sends inside the thread', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: 'conv-1' } }} />);
    const replies = await screen.findByLabelText('View 2 replies to message');
    expect(screen.queryByText(child.content)).toBeNull();
    fireEvent.press(replies);
    await screen.findByText(child.content);
    expect(screen.getByText(root.content)).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Thread reply'), 'See you at ten');
    await waitFor(() => expect(screen.getByLabelText('Send reply')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Send reply'));
    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledWith(expect.objectContaining({ recipientId: 'user-2', parentId: root.id, content: 'See you at ten' })));
    await screen.findByText('See you at ten');
    fireEvent.press(screen.getByLabelText('Back to conversation'));
    await screen.findByLabelText('View 2 replies to message');
    expect(screen.queryByText(child.content)).toBeNull();
  });
  it('keeps conversation and thread drafts separate when switching', async () => {
    const stored = new Map();
    SecureStore.getItemAsync.mockImplementation(async key => stored.get(key) || null);
    SecureStore.setItemAsync.mockImplementation(async (key, value) => stored.set(key, value));
    SecureStore.deleteItemAsync.mockImplementation(async key => stored.delete(key));
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: 'conv-1' } }} />);
    await screen.findByLabelText('View 2 replies to message');
    fireEvent.changeText(screen.getByTestId('Chat.input.message'), 'Main conversation draft');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('View 2 replies to message'));
    await screen.findByText(child.content);
    await waitFor(() => expect(screen.getByLabelText('Thread reply').props.value).toBe(''));
    fireEvent.changeText(screen.getByLabelText('Thread reply'), 'Thread draft');
    await waitFor(() => expect(screen.getByLabelText('Send reply')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Back to conversation'));
    await waitFor(() => expect(screen.getByTestId('Chat.input.message').props.value).toBe('Main conversation draft'));
    fireEvent.press(screen.getByLabelText('View 2 replies to message'));
    await waitFor(() => expect(screen.getByLabelText('Thread reply').props.value).toBe('Thread draft'));
  });
  it('swipes a grouped DM into its own thread and restores the main draft, page and scroll before a refresh', async () => {
    const middle = { ...root, id: 'middle', createdAt: '2026-10-12T10:00:00Z', content: 'Can I pick it up?', replyCount: 0 };
    const last = { ...root, id: 'last', createdAt: '2026-10-12T10:01:00Z', content: 'Maybe at 3?', replyCount: 0 };
    const first = { ...middle, id: 'old', createdAt: '2026-10-12T09:00:00Z', content: 'Earlier' };
    const refresh = new Promise(() => {});
    api.getConversation
      .mockResolvedValueOnce({ conversation, messages: [middle, last], hasMore: true })
      .mockResolvedValueOnce({ conversation, messages: [first], hasMore: true })
      .mockResolvedValueOnce({ conversation, messages: [], thread: middle })
      .mockReturnValueOnce(refresh)
      .mockResolvedValue({ conversation, messages: [] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id } }} />);
    fireEvent.press(await screen.findByLabelText('Load earlier messages'));
    await screen.findByText(first.content);
    fireEvent.changeText(screen.getByTestId('Chat.input.message'), 'Bring the box too');
    await waitFor(() => expect(screen.getByLabelText('Send message')).not.toBeDisabled());
    fireEvent.scroll(screen.getByTestId('Chat.messages'), {
      nativeEvent: { contentSize: { height: 1200 }, layoutMeasurement: { height: 480 }, contentOffset: { y: 160 } },
    });
    const swipe = screen.UNSAFE_getAllByType(GestureDetector)[1].props.gesture;
    await act(async () => swipe.handlers.onEnd({ translationX: 60, translationY: 0 }, true));
    await screen.findByText('No replies yet.');
    expect(api.getConversation).toHaveBeenLastCalledWith(conversation.id, expect.objectContaining({ threadId: middle.id }));
    expect(screen.UNSAFE_queryByType(GestureDetector)).toBeNull();
    expect(screen.getByLabelText('Thread reply').props.value).toBe('');
    fireEvent.press(screen.getByLabelText('Back to conversation'));
    expect(screen.getByLabelText('Message').props.value).toBe('Bring the box too');
    expect(screen.getByText(first.content)).toBeTruthy();
    expect(screen.getByLabelText('Load earlier messages')).toBeTruthy();
    const list = screen.UNSAFE_getByType(FlatList);
    const restore = jest.spyOn(list.instance, 'scrollToOffset');
    act(() => list.props.onContentSizeChange(390, 1200));
    expect(restore).toHaveBeenCalledWith({ offset: 160, animated: false });
    expect(api.sendMessage).not.toHaveBeenCalled();
  });
  it('does not expose replies on a blocked conversation or retain cached text across accounts', async () => {
    api.getUserSafety.mockResolvedValue({ blocked: true });
    const Screen = require('../../src/screens/ChatScreen').default;
    const room = () => <Screen navigation={mockNavigation} route={{ params: { conversationId: conversation.id } }} />;
    const screen = render(room());
    await screen.findByText('Messaging is blocked.');
    expect(screen.UNSAFE_queryByType(GestureDetector)).toBeNull();
    try {
      mockUser.id = 'other-user';
      api.getConversation.mockReturnValueOnce(new Promise(() => {}));
      screen.rerender(room());
      expect(screen.queryByText(root.content)).toBeNull();
      expect(screen.getByLabelText('Loading messages')).toBeTruthy();
    } finally { mockUser.id = 'user-1'; }
  });
  it('updates reactions on thread replies without waiting for a refresh', async () => {
    api.removeReaction = jest.fn().mockResolvedValue({});
    api.getConversation.mockImplementation(async (_id, params) => params?.threadId
      ? { conversation, thread: root, messages: [{ ...child, reactions: [{ userId: 'user-1', emoji: '👍' }] }] }
      : { conversation, messages: [root] });
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: 'conv-1', threadId: root.id } }} />);
    fireEvent.press(await screen.findByLabelText('Like reaction, 1'));
    await waitFor(() => expect(api.removeReaction).toHaveBeenCalledWith(child.id));
    await waitFor(() => expect(screen.queryByLabelText('Like reaction, 1')).toBeNull());
  });
  it('opens the affected thread directly from a notification', async () => {
    const Screen = require('../../src/screens/ChatScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { conversationId: 'conv-1', threadId: root.id } }} />);
    await screen.findByText(child.content);
    expect(screen.getByText(root.content)).toBeTruthy();
    expect(api.getConversation).toHaveBeenCalledWith('conv-1', expect.objectContaining({ threaded: true, threadId: root.id }));
  });
});
