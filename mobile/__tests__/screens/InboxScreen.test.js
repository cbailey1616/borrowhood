import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';
import { COLORS } from '../../src/utils/config';
import * as Notifications from 'expo-notifications';
import { AppState, FlatList, Linking, RefreshControl, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

const mockUser = {
  id: 'user-1', firstName: 'Test', lastName: 'User', email: 'test@test.com',
  subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null,
  onboardingCompleted: true, rating: 4.5, ratingCount: 10, totalTransactions: 5,
};

const mockParentNavigate = jest.fn();
const mockShowToast = jest.fn();
const mockShowError = jest.fn();
const mockRequestPushPermission = jest.fn();
const mockNavigation = {
  navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(),
  addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn(), navigate: mockParentNavigate }),
  dispatch: jest.fn(), canGoBack: () => true,
};

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, requestPushPermission: mockRequestPushPermission, isLoading: false, isAuthenticated: true }),
}));
jest.mock('../../src/context/ErrorContext', () => ({
  useError: () => ({ showError: mockShowError, showToast: mockShowToast }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUser.id = 'user-1';
  AppState.currentState = 'active';
  // Re-run focus work when the account callback changes, as navigation does.
  useFocusEffect.mockImplementation(callback => React.useEffect(callback, [callback]));
  api.getConversations.mockResolvedValue([]);
  api.getNotifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
  api.getTransactions.mockResolvedValue([]);
  api.markNotificationRead.mockReset().mockResolvedValue({});
  api.markAllNotificationsRead.mockReset().mockResolvedValue({});
  api.markConversationRead.mockReset().mockResolvedValue({});
  api.getBadgeCount.mockResolvedValue({ messages: 0, notifications: 0, actions: 0, total: 0 });
});

const visibleMenu = screen => {
  const ActionSheet = require('../../src/components/ActionSheet').default;
  return screen.UNSAFE_getAllByType(ActionSheet).find(sheet => sheet.props.isVisible);
};

const openOptions = screen => {
  fireEvent.press(screen.getByRole('button', { name: 'Inbox options' }));
  return visibleMenu(screen);
};

const chooseAction = (screen, label) => {
  const menu = visibleMenu(screen);
  const action = menu.props.actions.find(item => item.label === label);
  act(() => {
    action.onPress();
    menu.props.onClose();
  });
  return action.onPress;
};

// The native pan gesture is mocked in Jest. Exercise the actual action passed
// to each swipeable row, including rapid taps before React has rendered again.
const readAction = (screen, name) => {
  const SwipeActionsRow = require('../../src/components/SwipeActionsRow').default;
  return screen.UNSAFE_queryAllByType(SwipeActionsRow)
    .flatMap(row => row.props.actions)
    .find(action => action.label === 'Mark as read' && action.accessibilityLabel.includes(name));
};

describe('InboxScreen', () => {
  it('highlights exactly the unread Activity rows, including grouped exchanges and individual alerts', async () => {
    api.getTransactions.mockResolvedValue([{ id: 'exchange', status: 'approved', isBorrower: true, listing: { title: 'Ladder' } }]);
    api.getNotifications.mockResolvedValue({ notifications: [
      { id: 'pickup', transactionId: 'exchange', notificationIds: ['approved', 'pickup'], type: 'request_approved', isRead: false },
      { id: 'friend', title: 'New friend request', body: 'Sam wants to connect.', type: 'friend_request', isRead: false },
      { id: 'older', title: 'Alex accepted', type: 'friend_accepted', isRead: true },
    ], unreadCount: 2 });
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Activity (2)');
    const bold = { fontFamily: 'DMSans_700Bold', fontWeight: '700' };
    expect(screen.getByText('Ladder')).toHaveStyle(bold);
    expect(screen.getByText('New friend request')).toHaveStyle(bold);
    expect(screen.getByText('Sam wants to connect.')).toHaveStyle({ fontWeight: '500', color: COLORS.text });
    expect(screen.getByText('Alex accepted')).toHaveStyle({ fontWeight: '400' });
    expect(screen.getAllByTestId('Inbox.activityUnreadDot')).toHaveLength(2);
    const exchange = screen.getByRole('button', { name: 'Ladder. Ready for pickup', value: { text: 'Unread' } });
    expect(screen.getByRole('button', { name: 'New friend request. Sam wants to connect.', value: { text: 'Unread' } })).toBeTruthy();

    await act(async () => fireEvent(exchange, 'accessibilityAction', { nativeEvent: { actionName: 'markRead' } }));
    expect(api.markNotificationRead).toHaveBeenCalledWith('pickup', ['approved', 'pickup']);
    expect(screen.getByText('Activity (1)')).toBeTruthy();
    expect(screen.getByText('Ladder')).toHaveStyle({ fontWeight: '400' });
    expect(screen.getByRole('button', { name: 'Ladder. Ready for pickup' }).props.accessibilityValue?.text).toBeUndefined();
    expect(screen.getByText('New friend request')).toHaveStyle(bold);
    expect(screen.getAllByTestId('Inbox.activityUnreadDot')).toHaveLength(1);
  });

  it('ignores a stale unread total when the complete Activity list is already read', async () => {
    api.getNotifications.mockResolvedValue({ notifications: [
      { id: 'old', title: 'Alex accepted', type: 'friend_accepted', isRead: true },
    ], unreadCount: 2 });
    api.getConversations.mockResolvedValue([{ id: 'chat', otherUser: { firstName: 'Sam' }, unreadCount: 1 }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByRole('tab', { name: 'Messages (1)', selected: true });
    fireEvent.press(screen.getByRole('tab', { name: 'Activity' }));
    expect(screen.getByText('Alex accepted')).toBeTruthy();
    expect(screen.queryByTestId('Inbox.activityUnreadDot')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show unread only' })).toBeNull();
  });

  it.each([1.4, 2])('keeps a compact, accessible unread filter at 320 pt and %s× text', async fontScale => {
    const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions')
      .mockReturnValue({ width: 320, height: 568, scale: 2, fontScale });
    try {
      api.getNotifications.mockResolvedValue({ notifications: [
        { id: 'new', title: 'Alex accepted', type: 'friend_accepted', isRead: false },
      ], unreadCount: 1 });
      const Screen = require('../../src/screens/InboxScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      const filter = await screen.findByRole('button', { name: 'Show unread only' });
      expect(screen.queryByText('Unread only')).toBeNull();
      if (fontScale === 1.4) expect(screen.getByText('Unread')).toBeTruthy();
      else expect(filter).toHaveStyle({ width: 44, height: 44 });
      const menu = openOptions(screen);
      expect(menu.props.actions.map(action => action.label)).toEqual(['Mark all as read']);
    } finally { dimensions.mockRestore(); }
  });

  it('marks a whole request group read from the row, keeping the queue and other alerts untouched', async () => {
    const notice = { id: 'latest', type: 'borrow_request', queueListingId: 'drill', listingTitle: 'Drill',
      notificationIds: ['first', 'latest'], requestCount: 2, isRead: false };
    api.getNotifications.mockResolvedValue({ notifications: [notice,
      { id: 'other', title: 'Sam accepted', isRead: false }], unreadCount: 2 });
    const onRead = jest.fn();
    let finish;
    api.markNotificationRead.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} onRead={onRead} />);
    await screen.findByText('2 people requested Drill');
    onRead.mockClear();
    const mark = readAction(screen, 'Drill');
    act(() => { mark.onPress(); mark.onPress(); });
    expect(api.markNotificationRead).toHaveBeenCalledTimes(1);
    expect(api.markNotificationRead).toHaveBeenCalledWith('latest', ['first', 'latest']);
    expect(screen.getByText('Activity (1)')).toBeTruthy();
    expect(screen.getByText('See queue')).toBeTruthy();
    expect(mockParentNavigate).not.toHaveBeenCalled();
    expect(readAction(screen, 'Drill')).toBeUndefined();
    expect(readAction(screen, 'Sam')).toBeDefined();
    await act(async () => finish({}));
    expect(screen.getByText('Activity (1)')).toBeTruthy();
    expect(onRead).toHaveBeenCalledTimes(1);
    expect(api.markAllNotificationsRead).not.toHaveBeenCalled();
  });
  it('supports accessible reads and restores only the failed row in Unread only', async () => {
    api.getConversations.mockResolvedValue([
      { id: 'community:hood', kind: 'community', name: 'Maple Grove', unreadCount: 4 },
      { id: 'chat', otherUser: { firstName: 'Jamie' }, unreadCount: 2 },
    ]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Maple Grove');
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Show unread only' })));
    let fail;
    api.markConversationRead.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
    const row = screen.getByRole('button', { name: /Unread. Maple Grove/ });
    expect(row.props.accessibilityActions).toContainEqual({ name: 'markRead', label: 'Mark as read' });
    fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'markRead' } });
    expect(screen.queryByText('Maple Grove')).toBeNull();
    expect(api.markConversationRead).toHaveBeenCalledWith('community:hood');
    await act(async () => readAction(screen, 'Jamie').onPress());
    expect(api.markConversationRead).toHaveBeenCalledWith('chat');
    expect(screen.getByText('No unread messages')).toBeTruthy();
    await act(async () => fail(new Error('Offline')));
    expect(screen.getByText('Messages (1)')).toBeTruthy();
    expect(screen.queryByText('Jamie')).toBeNull();
    expect(mockShowToast).toHaveBeenCalledWith(expect.stringContaining('mark as read'), 'error');
    expect(mockParentNavigate).not.toHaveBeenCalled();
    await act(async () => readAction(screen, 'Maple Grove').onPress());
    expect(screen.getByText('No unread messages')).toBeTruthy();
  });
  it.each([false, true])('reconciles a read made during a slow refresh (newer message: %s)', async newer => {
    const chat = { id: 'chat', otherUser: { firstName: 'Alex' }, lastMessage: 'Hello', unreadCount: 2 };
    api.getConversations.mockResolvedValue([chat]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Hello');
    let finish;
    api.getConversations.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    act(() => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    await act(async () => { readAction(screen, 'Alex').onPress(); });
    expect(screen.getByText('Messages')).toBeTruthy();
    await act(async () => finish([newer ? { ...chat, lastMessage: 'Just arrived' } : chat]));
    expect(screen.getByText(newer ? 'Messages (1)' : 'Messages')).toBeTruthy();
    expect(screen.getByText(newer ? 'Just arrived' : 'Hello')).toBeTruthy();
    expect(mockParentNavigate).not.toHaveBeenCalled();
  });
  it('keeps independent positions for each segment and scrolls only a reselected Inbox to the top', async () => {
    const Screen = require('../../src/screens/InboxScreen').default;
    const List = require('../../src/components/BorrowhoodRefreshList').default;
    const navigation = { ...mockNavigation, isFocused: jest.fn(() => false) };
    const screen = render(<Screen navigation={navigation} />);
    await screen.findByText('No activity yet');
    const activity = screen.UNSAFE_getByType(List).props.savedOffsetRef;
    activity.current = 350;
    fireEvent.press(screen.getByText('Messages'));
    const messages = screen.UNSAFE_getByType(List).props.savedOffsetRef;
    messages.current = 175;
    fireEvent.press(screen.getByText('Activity'));
    expect(screen.UNSAFE_getByType(List).props.savedOffsetRef.current).toBe(350);
    const scroll = jest.spyOn(screen.UNSAFE_getByType(FlatList).instance, 'scrollToOffset').mockImplementation(() => {});
    const [, press] = navigation.addListener.mock.calls.filter(([name]) => name === 'tabPress').at(-1);
    act(() => press());
    expect(scroll).not.toHaveBeenCalled();
    navigation.isFocused.mockReturnValue(true);
    act(() => press());
    expect(scroll).toHaveBeenCalledWith({ offset: 0, animated: expect.any(Boolean) });
    expect(activity.current).toBe(0);
    expect(messages.current).toBe(175);
  });
  it('keeps the woodland visible behind the heading on both inbox tabs', async () => {
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: {} }} />);
    for (const index of [0, 1]) {
      await act(async () => fireEvent.press(screen.getByTestId(`Inbox.segment.${index}`)));
      expect(screen.getByTestId('Woodland.artwork', { includeHiddenElements: true })).toBeTruthy();
      expect(screen.getByTestId('Header.content')).toHaveStyle({ backgroundColor: 'transparent' });
    }
  });
  it('refreshes once on foreground, skips ticks during a slow load and ignores a pre-background result', async () => {
    const Screen = require('../../src/screens/InboxScreen').default;
    AppState.currentState = 'background';
    let finish;
    api.getConversations.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    api.getConversations.mockResolvedValue([{ id: 'new', otherUser: { firstName: 'Jamie' }, lastMessage: 'Current reply' }]);
    jest.useFakeTimers();
    try {
      const screen = render(<Screen navigation={mockNavigation} route={{ params: { tab: 'messages' } }} />);
      const state = AppState.addEventListener.mock.calls.at(-1)[1];
      const remove = AppState.addEventListener.mock.results.at(-1).value.remove;
      await act(async () => jest.advanceTimersByTime(30000));
      expect(api.getConversations).not.toHaveBeenCalled();
      await act(async () => { state('active'); state('active'); jest.advanceTimersByTime(30000); });
      expect(api.getConversations).toHaveBeenCalledTimes(1);
      await act(async () => { state('background'); jest.advanceTimersByTime(20000); });
      await act(async () => finish([{ id: 'old', otherUser: { firstName: 'Sam' }, lastMessage: 'Stale reply' }]));
      expect(screen.queryByText('Stale reply')).toBeNull();
      await act(async () => { state('active'); state('active'); });
      expect(screen.getByText('Current reply')).toBeTruthy();
      expect(api.getConversations).toHaveBeenCalledTimes(2);
      await act(async () => jest.advanceTimersByTime(10000));
      expect(api.getConversations).toHaveBeenCalledTimes(3);
      expect(api.getNotifications).toHaveBeenCalledTimes(2);
      expect(api.getTransactions).toHaveBeenCalledTimes(2);
      screen.unmount();
      expect(remove).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(20000));
      expect(api.getConversations).toHaveBeenCalledTimes(3);
    } finally { jest.useRealTimers(); }
  });

  it('polls the visible pane every 10 seconds and refreshes both on the third tick without creating badge reads', async () => {
    const Screen = require('../../src/screens/InboxScreen').default;
    const onRead = jest.fn();
    const advance = ms => act(async () => jest.advanceTimersByTime(ms));
    jest.useFakeTimers();
    try {
      const screen = render(<Screen navigation={mockNavigation} onRead={onRead} />);
      await advance(500);
      expect(api.getNotifications).toHaveBeenCalledTimes(1);
      expect(api.getConversations).toHaveBeenCalledTimes(1);
      expect(api.getTransactions).toHaveBeenCalledTimes(1);
      expect(api.getTransactions).toHaveBeenCalledWith({ view: 'inbox' });
      expect(onRead).not.toHaveBeenCalled();
      await advance(10000);
      expect(api.getNotifications).toHaveBeenCalledTimes(2);
      expect(api.getConversations).toHaveBeenCalledTimes(1);
      expect(api.getTransactions).toHaveBeenCalledTimes(2);
      // Messages hasn't been polled in 10s. Catch up as soon as we switch.
      await act(async () => fireEvent.press(screen.getByRole('tab', { name: 'Messages' })));
      expect(api.getConversations).toHaveBeenCalledTimes(2);
      await advance(10000);
      expect(api.getConversations).toHaveBeenCalledTimes(3);
      expect(api.getNotifications).toHaveBeenCalledTimes(2);
      expect(api.getTransactions).toHaveBeenCalledTimes(2);
      api.getNotifications.mockResolvedValue({ notifications: [{ id: 'new', title: 'Update', isRead: false }] });
      await advance(10000);
      expect(api.getConversations).toHaveBeenCalledTimes(4);
      expect(api.getNotifications).toHaveBeenCalledTimes(3);
      expect(api.getTransactions).toHaveBeenCalledTimes(3);
      expect(screen.getByRole('tab', { name: 'Activity (1)' })).toBeTruthy();
      expect(screen.getByRole('tab', { name: 'Messages', selected: true })).toBeTruthy();
      expect(onRead).not.toHaveBeenCalled();
      screen.unmount();
    } finally { jest.useRealTimers(); }
  });

  it('lets a pull complete when switching to a stale pane during the refresh', async () => {
    const Screen = require('../../src/screens/InboxScreen').default;
    jest.useFakeTimers();
    try {
      const screen = render(<Screen navigation={mockNavigation} />);
      await act(async () => jest.advanceTimersByTime(500));
      await act(async () => jest.advanceTimersByTime(10000));
      let finish;
      api.getConversations.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
      api.getNotifications.mockResolvedValue({ notifications: [{ id: 'new', title: 'Update', isRead: false }] });
      act(() => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
      fireEvent.press(screen.getByRole('tab', { name: 'Messages' }));
      await act(async () => finish([{ id: 'c', otherUser: { firstName: 'Lisa' }, lastMessage: 'Latest' }]));
      expect(screen.getByText('Latest')).toBeTruthy();
      expect(screen.getByRole('tab', { name: 'Activity (1)' })).toBeTruthy();
      expect(api.getConversations).toHaveBeenCalledTimes(2);
      screen.unmount();
    } finally { jest.useRealTimers(); }
  });

  it('coalesces filter changes behind a pull to refresh and uses the latest filter', async () => {
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('No activity yet');
    let finish;
    api.getNotifications.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    act(() => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    openOptions(screen);
    chooseAction(screen, 'Unread only');
    expect(api.getNotifications).toHaveBeenCalledTimes(2);
    await act(async () => finish({ notifications: [{ id: 'old', title: 'Old activity', isRead: false }] }));
    expect(api.getNotifications).toHaveBeenCalledTimes(3);
    expect(api.getNotifications).toHaveBeenLastCalledWith({ page: 1, limit: 50, unreadOnly: 'true' });
    expect(screen.queryByText('Old activity')).toBeNull();
    expect(screen.getByText('No unread activity')).toBeTruthy();
  });

  it.each([
    ['0 active', [], 'transparent'],
    ['1 active', [{ id: 'outgoing', status: 'pending', isBorrower: true }], 'transparent'],
    ['1 needs you', [{ id: 'incoming', status: 'pending', isBorrower: false }], COLORS.primaryMuted],
  ])('opens the tracker from Activity and highlights only exchanges needing attention (%s)', async (summary, rows, backgroundColor) => {
    api.getTransactions.mockResolvedValue(rows);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { tab: 'activity' } }} />);
    const overview = await screen.findByRole('button', { name: `Your exchanges. ${summary}` });
    expect(overview).toHaveStyle({ backgroundColor });
    fireEvent.press(overview);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Exchanges');
  });
  it('opens device settings from the notifications-off row', async () => {
    Notifications.getPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    try {
      const Screen = require('../../src/screens/InboxScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      fireEvent.press(await screen.findByRole('button', { name: 'Notifications are off. Open settings' }));
      expect(openSettings).toHaveBeenCalledTimes(1);
    } finally {
      openSettings.mockRestore();
    }
  });
  it('shows the subject attached to the latest private message, ignoring a stale listing', async () => {
    api.getConversations.mockResolvedValue([{ id: 'conv-1', otherUser: { id: 'user-2', firstName: 'Alice' }, listing: { title: 'Old ladder' },
      lastMessage: 'About item: “Garden chairs”\n\nAre these available?', lastMessageAt: new Date().toISOString(), unreadCount: 1 }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Garden chairs · Are these available?');
    expect(screen.getByRole('button', { name: /Unread. Alice. Garden chairs/ })).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText('Alice').props.style).fontWeight).toBe('600');
    expect(screen.queryByText('Old ladder')).toBeNull();
    expect(screen.queryByText(/About item:/)).toBeNull();
  });
  it('uses the shared title by itself and leaves unrelated messages unlabelled', async () => {
    api.getConversations.mockResolvedValue([
      { id: 'shared', otherUser: { firstName: 'Sam' }, lastMessage: 'About request: “Snow shovel”', unreadCount: 0 },
      { id: 'other', otherUser: { firstName: 'Jamie' }, listing: { title: 'Ladder' }, lastMessage: 'Back by noon', unreadCount: 0 },
    ]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { tab: 'messages' } }} />);
    await screen.findByText('Snow shovel');
    expect(screen.getByText('Back by noon')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText('Sam').props.style).fontWeight).toBe('500');
    expect(screen.queryByRole('button', {name:/^Unread/})).toBeNull();
    expect(screen.queryByText(/Shared a post|Ladder/)).toBeNull();
  });
  it('previews a neighborhood photo with its caption instead of its upload URL', async () => {
    const url='https://borrowhood-uploads.s3.us-east-1.amazonaws.com/messages/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.jpg';
    api.getConversations.mockResolvedValue([{
      id: 'community:hood', kind: 'community', communityId: 'hood', name: 'Maple Grove',
      unreadCount: 1, lastMessage: '📷 ' + url + '\nThe long ladder',
    }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Photo · The long ladder');
    expect(screen.queryByText(/amazonaws/)).toBeNull();
  });
  it('keeps filtering and all-read actions in the header menu on both tabs', async () => {
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('No activity yet');
    expect(screen.queryByRole('switch', { name: 'Unread only' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).toBeNull();
    let menu = openOptions(screen);
    expect(menu.props.title).toBe('Inbox options');
    expect(menu.props.actions.map(action => action.label)).toEqual(['Unread only', 'Mark all as read']);
    act(() => menu.props.onClose());
    fireEvent.press(screen.getByRole('tab', { name: 'Messages' }));
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).toBeNull();
    menu = openOptions(screen);
    expect(menu.props.actions.map(action => action.label)).toEqual(['Unread only', 'Mark all as read']);
    act(() => menu.props.onClose());
  });

  it('keeps Inbox options disabled until the initial data has loaded', async () => {
    let finishLoading;
    api.getConversations.mockImplementationOnce(() => new Promise(resolve => { finishLoading = resolve; }));
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    expect(screen.getByRole('button', { name: 'Inbox options' }).props.accessibilityState.disabled).toBe(true);
    await waitFor(() => expect(finishLoading).toBeDefined());
    await act(async () => finishLoading([]));
    expect(screen.getByRole('button', { name: 'Inbox options' }).props.accessibilityState.disabled).toBe(false);
  });

  it('clears only Activity and preserves unread messages while refreshing the badge', async () => {
    const alert = { id: 'alert', type: 'friend_accepted', title: 'Alex accepted', isRead: false };
    const chat = { id: 'chat', otherUser: { firstName: 'Alex' }, unreadCount: 2 };
    api.getNotifications.mockResolvedValue({ notifications: [alert], unreadCount: 1 });
    api.getConversations.mockResolvedValue([chat]);
    api.markAllNotificationsRead.mockImplementationOnce(async () => {
      api.getNotifications.mockResolvedValue({ notifications: [{ ...alert, isRead: true }], unreadCount: 0 });
    });
    api.markConversationRead.mockImplementationOnce(async () => {
      api.getConversations.mockResolvedValue([{ ...chat, unreadCount: 0 }]);
    });
    const onRead = jest.fn();
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} onRead={onRead} />);
    await screen.findByText('Activity (1)');
    onRead.mockClear();
    openOptions(screen);
    chooseAction(screen, 'Mark all as read');
    expect(visibleMenu(screen)).toBeUndefined();
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Activity' })).toBeTruthy());
    expect(screen.getByRole('tab', { name: 'Messages (1)' })).toBeTruthy();
    expect(api.markConversationRead).not.toHaveBeenCalled();
    expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1);
    expect(onRead).toHaveBeenCalled();
    expect(mockShowToast).toHaveBeenCalledWith('Activity marked as read.', 'success');
  });

  it('waits for remaining read operations after a failure, prevents repeat taps, and allows retry', async () => {
    api.getConversations.mockResolvedValue([{ id: 'chat', unreadCount: 1, otherUser: { firstName: 'Alex' } }]);
    api.getNotifications.mockResolvedValue({ notifications: [{ id: 'alert', type: 'friend_accepted', title: 'Accepted', isRead: false }], unreadCount: 1 });
    let finishRead;
    api.markAllNotificationsRead.mockImplementationOnce(() => new Promise((resolve, reject) => { finishRead = () => reject(new Error('Offline')); }));
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Messages (1)');
    openOptions(screen);
    const markAllRead = chooseAction(screen, 'Mark all as read');
    await waitFor(() => expect(finishRead).toBeDefined());
    expect(visibleMenu(screen)).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Inbox options' }).props.accessibilityState).toEqual(expect.objectContaining({ disabled: true, busy: true }));
    act(() => { markAllRead(); });
    expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1);
    expect(mockShowToast).not.toHaveBeenCalled();
    await act(async () => finishRead({}));
    expect(mockShowToast).toHaveBeenCalledWith('Some items couldn’t be marked as read. Please try again.', 'error');
    openOptions(screen);
    chooseAction(screen, 'Mark all as read');
    await waitFor(() => expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(2));
  });

  it('opens Messages automatically when its unread messages explain the inbox badge', async () => {
    api.getConversations.mockResolvedValue([{ id: 'chat', otherUser: { firstName: 'Alex', lastName: 'B.' }, unreadCount: 2, lastMessage: 'Can we meet at noon?' }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Can we meet at noon?');
    expect(screen.getByRole('tab', { name: 'Messages (1)' }).props.accessibilityState.selected).toBe(true);
    expect(api.markConversationRead).not.toHaveBeenCalled();
  });

  it('honors a requested inbox tab and keeps a later manual choice on refresh', async () => {
    api.getConversations.mockResolvedValue([{ id: 'chat', otherUser: { firstName: 'Alex' }, unreadCount: 2 }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { tab: 'activity' } }} />);
    await screen.findByText('No activity yet');
    screen.rerender(<Screen navigation={mockNavigation} route={{ params: { tab: 'messages' } }} />);
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Messages (1)' }).props.accessibilityState.selected).toBe(true));
    fireEvent.press(screen.getByText('Activity'));
    await act(async () => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    expect(screen.getByRole('tab', { name: 'Activity' }).props.accessibilityState.selected).toBe(true);
  });

  it('keeps activity and messages available when exchanges fail and offers a visible retry', async () => {
    api.getTransactions.mockRejectedValueOnce(new Error('Offline'));
    api.getNotifications.mockResolvedValue({ notifications: [{ id: 'alert', type: 'friend_accepted', title: 'Alex accepted', isRead: false }], unreadCount: 1 });
    api.getConversations.mockResolvedValue([{ id: 'chat', otherUser: { firstName: 'Alex', lastName: 'B.' }, lastMessage: 'Hello', unreadCount: 1 }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Alex accepted');
    await screen.findByText('Couldn’t refresh exchanges.');
    expect(screen.getByRole('button', { name: 'Your exchanges' })).toHaveStyle({ backgroundColor: 'transparent' });
    await act(async () => fireEvent.press(screen.getByText('Retry')));
    expect(api.getTransactions).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByText('Couldn’t refresh exchanges.')).toBeNull());
    fireEvent.press(screen.getByText('Messages (1)'));
    await screen.findByText('Hello');
  });

  it('reaches an old unread alert directly even when the first page contains only read updates', async () => {
    const read = Array.from({ length: 50 }, (_, index) => ({ id: `read-${index}`, type: 'friend_accepted', title: `Read update ${index}`, isRead: true }));
    const old = { id: 'old', type: 'friend_request', title: 'An older friend request', isRead: false };
    api.getNotifications.mockImplementation(({ unreadOnly }) => Promise.resolve({ notifications: unreadOnly ? [old] : read, unreadCount: 1 }));
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Activity (1)');
    fireEvent.press(screen.getByRole('button', { name: 'Show unread only' }));
    expect(visibleMenu(screen)).toBeUndefined();
    await screen.findByText('An older friend request');
    expect(screen.getByText('An older friend request')).toHaveStyle({ fontWeight: '700' });
    expect(api.getNotifications).toHaveBeenLastCalledWith({ page: 1, limit: 50, unreadOnly: 'true' });
    expect(screen.queryByText('Read update 0')).toBeNull();
    const menu = openOptions(screen);
    expect(menu.props.actions.map(action => action.label)).toEqual(['Mark all as read']);
    act(() => menu.props.onClose());
    fireEvent.press(screen.getByRole('button', { name: 'Show all inbox items' }));
    await screen.findByText('Read update 0');
    expect(screen.queryByRole('button', { name: 'Show all inbox items' })).toBeNull();
    expect(api.markAllNotificationsRead).not.toHaveBeenCalled();
    expect(api.markConversationRead).not.toHaveBeenCalled();
  });

  it('keeps the unread filter selected across tabs and filters private conversations too', async () => {
    const alert = { id: 'alert', type: 'friend_accepted', title: 'Alex accepted', isRead: false };
    api.getNotifications.mockResolvedValue({ notifications: [alert], unreadCount: 1 });
    api.getConversations.mockResolvedValue([
      { id: 'unread-chat', otherUser: { firstName: 'Alex' }, lastMessage: 'New message', unreadCount: 2 },
      { id: 'read-chat', otherUser: { firstName: 'Sam' }, lastMessage: 'Earlier message', unreadCount: 0 },
    ]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Alex accepted');
    fireEvent.press(screen.getByRole('button', { name: 'Show unread only' }));
    await waitFor(() => expect(api.getNotifications).toHaveBeenLastCalledWith({ page: 1, limit: 50, unreadOnly: 'true' }));
    fireEvent.press(screen.getByRole('tab', { name: 'Messages (1)' }));
    expect(screen.getByText('New message')).toBeTruthy();
    expect(screen.queryByText('Earlier message')).toBeNull();
    expect(screen.getByRole('button', { name: 'Show all inbox items' })).toBeTruthy();
    fireEvent.press(screen.getByRole('tab', { name: 'Activity (1)' }));
    expect(screen.getByRole('button', { name: 'Show all inbox items' })).toBeTruthy();
    fireEvent.press(screen.getByRole('tab', { name: 'Messages (1)' }));
    fireEvent.press(screen.getByRole('button', { name: 'Show all inbox items' }));
    await screen.findByText('Earlier message');
    expect(screen.queryByRole('button', { name: 'Show all inbox items' })).toBeNull();
    expect(api.markAllNotificationsRead).not.toHaveBeenCalled();
    expect(api.markConversationRead).not.toHaveBeenCalled();
  });

  it.each(['activity', 'messages'])('offers a Show all button when the %s unread filter is empty', async (tab) => {
    const readAlert = { id: 'read', type: 'friend_accepted', title: 'Earlier update', isRead: true };
    api.getNotifications.mockImplementation(({ unreadOnly }) => Promise.resolve({ notifications: unreadOnly ? [] : [readAlert], unreadCount: 0 }));
    api.getConversations.mockResolvedValue([{ id: 'read-chat', otherUser: { firstName: 'Alex' }, lastMessage: 'Earlier message', unreadCount: 0 }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { tab } }} />);
    const earlierContent = tab === 'activity' ? 'Earlier update' : 'Earlier message';
    await screen.findByText(earlierContent);
    openOptions(screen);
    chooseAction(screen, 'Unread only');
    await screen.findByText(`No unread ${tab}`);
    fireEvent.press(screen.getByRole('button', { name: 'Show all' }));
    await screen.findByText(earlierContent);
    expect(screen.queryByRole('button', { name: 'Show all inbox items' })).toBeNull();
    expect(api.getNotifications).toHaveBeenLastCalledWith({ page: 1, limit: 50 });
  });

  it('loads older activity and preserves the loaded history on refresh', async () => {
    const first = Array.from({ length: 50 }, (_, index) => ({ id: `read-${index}`, type: 'friend_accepted', title: `Read update ${index}`, isRead: true, createdAt: '2026-09-16T12:00:00Z' }));
    const old = { id: 'old', type: 'friend_request', title: 'An older friend request', isRead: false, createdAt: '2026-09-01T12:00:00Z' };
    api.getNotifications.mockImplementation(({ page }) => Promise.resolve({ notifications: page === 2 ? [old] : first, unreadCount: 1 }));
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByText('Show older updates'));
    await waitFor(() => expect(screen.UNSAFE_getByType(FlatList).props.data).toHaveLength(51));
    expect(screen.UNSAFE_getByType(FlatList).props.data.at(-1)).toMatchObject(old);
    expect(api.getNotifications).toHaveBeenCalledWith({ page: 2, limit: 50 });
    await act(async () => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    expect(screen.UNSAFE_getByType(FlatList).props.data).toHaveLength(51);
    expect(screen.queryByText('Show older updates')).toBeNull();
  });

  it('marks only Messages read and keeps a new conversation unread when it arrives during the update', async () => {
    const first = { id: 'chat', otherUser: { firstName: 'Alex' }, unreadCount: 2 };
    api.getConversations.mockResolvedValue([first]);
    let finishRead;
    api.markConversationRead.mockImplementationOnce(() => new Promise(resolve => { finishRead = resolve; }));
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Messages (1)');
    openOptions(screen);
    chooseAction(screen, 'Mark all as read');
    await waitFor(() => expect(api.markConversationRead).toHaveBeenCalledWith('chat'));
    api.getConversations.mockResolvedValue([{ ...first, unreadCount: 0 }, { id: 'new-chat', otherUser: { firstName: 'Sam' }, unreadCount: 1 }]);
    await act(async () => finishRead({}));
    expect(screen.getByText('Messages (1)')).toBeTruthy();
    expect(api.markAllNotificationsRead).not.toHaveBeenCalled();
    expect(api.markConversationRead).not.toHaveBeenCalledWith('new-chat');
  });

  it('opens an alert immediately while its read acknowledgement is still pending', async () => {
    api.getNotifications.mockResolvedValue({ notifications: [{ id: 'alert', type: 'request_approved', title: 'Your request was approved', transactionId: 'exchange', isRead: false }], unreadCount: 1 });
    let finishRead;
    api.markNotificationRead.mockImplementationOnce(() => new Promise(resolve => { finishRead = resolve; }));
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByText('Your request was approved'));
    expect(mockParentNavigate).toHaveBeenCalledWith('TransactionDetail', { id: 'exchange' });
    await act(async () => finishRead({}));
  });

  it.each(['Your listing was removed', 'Your Wanted post was removed'])('opens %s privately and waits for the author to request review', async title => {
    const body = 'This post broke our community rules. To request a review, email chris@borrowhood.co.';
    api.getNotifications.mockResolvedValue({ notifications: [
      { id: 'notice-1', type: 'post_removed', title, body, isRead: false },
      { id: 'other', type: 'friend_accepted', title: 'Alex accepted', isRead: false },
    ], unreadCount: 2 });
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    try {
      const Screen = require('../../src/screens/InboxScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      const row = await screen.findByRole('button', { name: `${title}. ${body}` });
      expect(screen.getByText(body).props.numberOfLines).toBeUndefined();
      await act(async () => fireEvent.press(row));
      expect(visibleMenu(screen).props).toMatchObject({ title, message: body });
      expect(mockParentNavigate).not.toHaveBeenCalled();
      expect(api.markNotificationRead).toHaveBeenCalledTimes(1);
      expect(api.markNotificationRead).toHaveBeenCalledWith('notice-1');
      expect(screen.getByText('Activity (1)')).toBeTruthy();
      expect(open).not.toHaveBeenCalled();
      await act(async () => chooseAction(screen, 'Request review'));
      expect(open).toHaveBeenCalledWith('mailto:chris@borrowhood.co?subject=Review%20my%20removed%20post&body=Borrowhood%20notice%20notice-1');
    } finally { open.mockRestore(); }
  });

  it('updates saved removal notices without rewriting other activity or messages', async () => {
    const saved = 'This post didn’t meet our community rules. To request a review, email chris@borrowhood.net.';
    const current = 'This post didn’t meet our community rules. To request a review, email chris@borrowhood.co.';
    api.getNotifications.mockResolvedValue({ notifications: [
      { id: 'notice', type: 'post_removed', title: 'Your listing was removed', body: saved, isRead: true },
      { id: 'other', type: 'friend_request', title: 'New friend request', body: saved, isRead: true },
    ], unreadCount: 0 });
    api.getConversations.mockResolvedValue([{ id: 'chat', otherUser: { firstName: 'Sam' }, lastMessage: saved, unreadCount: 0 }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const row = await screen.findByRole('button', { name: `Your listing was removed. ${current}` });
    expect(screen.getByText(current)).toBeTruthy();
    expect(screen.getByRole('button', { name: `New friend request. ${saved}` })).toBeTruthy();
    fireEvent.press(row);
    expect(visibleMenu(screen).props.message).toBe(current);
    act(() => visibleMenu(screen).props.onClose());
    fireEvent.press(screen.getByRole('tab', { name: 'Messages' }));
    expect(screen.getByText(saved)).toBeTruthy();
  });

  it('shows a manual review address if the device cannot compose email', async () => {
    const notice = { id: 'notice-2', type: 'post_removed', title: 'Your listing was removed', body: 'Community rules', isRead: true };
    api.getNotifications.mockResolvedValue({ notifications: [notice], unreadCount: 0 });
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No email app'));
    try {
      const Screen = require('../../src/screens/InboxScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      fireEvent.press(await screen.findByText(notice.title));
      await act(async () => chooseAction(screen, 'Request review'));
      expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('chris@borrowhood.co') }));
      expect(api.markNotificationRead).not.toHaveBeenCalled();
    } finally { open.mockRestore(); }
  });

  it('dismisses a private removal notice and cancels its review action when accounts change', async () => {
    const notice = { id: 'notice-3', type: 'post_removed', title: 'Your listing was removed', body: 'Community rules', isRead: true };
    api.getNotifications.mockResolvedValueOnce({ notifications: [notice], unreadCount: 0 });
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    try {
      const Screen = require('../../src/screens/InboxScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      fireEvent.press(await screen.findByText(notice.title));
      const requestReview = visibleMenu(screen).props.actions[0].onPress;
      mockUser.id = 'second-account';
      screen.rerender(<Screen navigation={mockNavigation} />);
      await screen.findByText('No activity yet');
      expect(visibleMenu(screen)).toBeUndefined();
      await requestReview();
      expect(open).not.toHaveBeenCalled();
    } finally { open.mockRestore(); }
  });

  it.each(['rank_up', 'rank_down', 'rank_ready'])('opens %s in the personal rating explanation', async type => {
    api.getNotifications.mockResolvedValue({ notifications: [{ id: 'rank-alert', type, title: 'Neighbor rating update', isRead: false }], unreadCount: 1 });
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByText('Neighbor rating update'));
    await waitFor(() => expect(mockParentNavigate).toHaveBeenCalledWith('Main', { screen: 'Profile', params: { openRating: true } }));
    expect(api.markNotificationRead).toHaveBeenCalledWith('rank-alert');
  });
  it('keeps an alert that arrives after the server processes Mark all read unread', async () => {
    const first = { id: 'first', type: 'friend_accepted', title: 'Alex accepted', isRead: false };
    api.getNotifications.mockResolvedValue({ notifications: [first], unreadCount: 1 });
    api.getConversations.mockResolvedValue([{ id: 'chat', otherUser: { firstName: 'Alex' }, unreadCount: 2 }]);
    let finishRead;
    api.markAllNotificationsRead.mockImplementationOnce(() => new Promise(resolve => { finishRead = resolve; }));
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Alex accepted');
    openOptions(screen);
    chooseAction(screen, 'Mark all as read');
    api.getNotifications.mockResolvedValue({ notifications: [{ ...first, isRead: true },
      { id: 'new', type: 'friend_accepted', title: 'Sam accepted', isRead: false }], unreadCount: 1 });
    await act(async () => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    await screen.findByText('Sam accepted');
    await act(async () => finishRead({}));
    expect(screen.getByText('Activity (1)')).toBeTruthy();
    expect(screen.getByText('Messages (1)')).toBeTruthy();
    expect(api.markAllNotificationsRead).toHaveBeenCalledTimes(1);
  });

  it('retains the unread badge when a refreshed group arrives while the earlier alert is being read', async () => {
    const first = { id: 'first', type: 'giveaway_claim', queueListingId: 'tea', listingId: 'tea', listingTitle: 'Tea',
      notificationIds: ['first'], requestCount: 1, fromUser: { firstName: 'Alex' }, isRead: false };
    api.getNotifications.mockResolvedValue({ notifications: [first], unreadCount: 1 });
    let finishRead;
    api.markNotificationRead.mockImplementationOnce(() => new Promise(resolve => { finishRead = resolve; }));
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByText('Alex requested Tea'));
    api.getNotifications.mockResolvedValue({ notifications: [{ ...first, id: 'arrived', notificationIds: ['first', 'arrived'], requestCount: 2 }], unreadCount: 1 });
    await act(async () => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    await screen.findByText('2 people requested Tea');
    await act(async () => finishRead({}));
    expect(screen.getByText('Activity (1)')).toBeTruthy();
    expect(api.markNotificationRead).toHaveBeenCalledTimes(1);
    expect(api.markNotificationRead).toHaveBeenCalledWith('first');
  });

  it('opens Activity, groups one item’s requests, and keeps message and activity counts separate', async () => {
    const pending = ['alice', 'bob'].map((id, index) => ({ id: `request-${index}`, status: 'pending', isBorrower: false,
      listing: { id: 'tea', title: 'Tea' }, borrower: { id, firstName: id }, lender: mockUser }));
    api.getTransactions.mockResolvedValue([...pending, { id: 'accepted', status: 'approved', isBorrower: false,
      listing: { id: 'drill', title: 'Drill' }, borrower: { id: 'sam', firstName: 'Sam', isVerified: true } }]);
    api.getNotifications.mockResolvedValue({ notifications: pending.map((t, index) => ({ id: `n-${index}`, type: 'giveaway_claim',
      transactionId: t.id, listingId: 'tea', fromUserId: t.borrower.id, fromUser: t.borrower,
      title: 'Someone wants your item', isRead: false, createdAt: new Date().toISOString() })), unreadCount: 2 });
    api.getConversations.mockResolvedValue([{ id: 'chat', otherUser: { firstName: 'Alex' }, unreadCount: 2 }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('2 requests to review');
    expect(screen.getByText('Activity (1)')).toBeTruthy();
    expect(screen.getByText('Messages (1)')).toBeTruthy();
    expect(screen.getAllByText('Tea')).toHaveLength(1);
    expect(screen.queryByText('Active exchanges')).toBeNull();
    expect(api.markNotificationRead).not.toHaveBeenCalled();
    expect(api.markConversationRead).not.toHaveBeenCalled();
    expect(Notifications.dismissAllNotificationsAsync).not.toHaveBeenCalled();
    expect(Notifications.setBadgeCountAsync).not.toHaveBeenCalledWith(0);
    await act(async () => fireEvent.press(screen.getByLabelText('Tea. 2 requests to review')));
    expect(mockParentNavigate).toHaveBeenLastCalledWith('RequestQueue', { listingId: 'tea' });
    fireEvent.press(screen.getByLabelText('Drill. Ready for pickup'));
    expect(mockParentNavigate).toHaveBeenLastCalledWith('TransactionDetail', { id: 'accepted' });
    await act(async () => fireEvent.press(screen.getByText('Tea')));
    expect(api.markNotificationRead).toHaveBeenCalledWith('n-0');
    expect(api.markNotificationRead).toHaveBeenCalledWith('n-1');
    expect(screen.getByText('Activity')).toBeTruthy();
    expect(screen.getByText('Messages (1)')).toBeTruthy();
  });

  it('retains current exchange state and local read status when activity refresh fails', async () => {
    const exchange = { id: 'exchange', status: 'approved', isBorrower: true, listing: { title: 'Ladder' } };
    api.getTransactions.mockResolvedValue([exchange]);
    api.getNotifications.mockResolvedValue({ notifications: [{ id: 'approved', transactionId: 'exchange', type: 'request_approved', isRead: false }], unreadCount: 1 });
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const row = await screen.findByText('Ladder');
    await act(async () => fireEvent.press(row));
    expect(screen.getByText('Ready for pickup')).toBeTruthy();
    expect(screen.getByText('Activity')).toBeTruthy();
    api.getTransactions.mockResolvedValue([{ ...exchange, status: 'completed' }]);
    api.getNotifications.mockRejectedValueOnce(new Error('Offline'));
    await act(async () => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    expect(screen.getAllByText('Ladder')).toHaveLength(1);
    expect(screen.getByText('Exchange complete')).toBeTruthy();
    expect(screen.queryByText('Ready for pickup')).toBeNull();
    expect(screen.getByText('Activity')).toBeTruthy();
    expect(screen.getByText('Couldn’t refresh activity.')).toBeTruthy();
  });

  it('clears cached exchanges across accounts and ignores an earlier account’s pending read', async () => {
    api.getTransactions.mockResolvedValue([{ id: 'exchange', status: 'approved', isBorrower: true, listing: { title: 'Private ladder' } }]);
    api.getNotifications.mockResolvedValue({ notifications: [{ id: 'approved', transactionId: 'exchange', type: 'request_approved', isRead: false }], unreadCount: 1 });
    let finishRead;
    api.markNotificationRead.mockImplementationOnce(() => new Promise(resolve => { finishRead = resolve; }));
    const onRead = jest.fn();
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} onRead={onRead} />);
    fireEvent.press(await screen.findByText('Private ladder'));
    api.getNotifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
    api.getTransactions.mockResolvedValue([]);
    mockUser.id = 'second-account';
    screen.rerender(<Screen navigation={mockNavigation} onRead={onRead} />);
    await screen.findByText('No activity yet');
    const calls = onRead.mock.calls.length;
    await act(async () => finishRead({}));
    expect(screen.queryByText('Private ladder')).toBeNull();
    expect(screen.getByText('Activity')).toBeTruthy();
    expect(onRead).toHaveBeenCalledTimes(calls);
  });

  it('renders SegmentedControl with Messages/Activity tabs', async () => {
    const InboxScreen = require('../../src/screens/InboxScreen').default;
    const { findByTestId } = render(<InboxScreen navigation={mockNavigation} />);
    const segment = await findByTestId('Inbox.segment');
    expect(segment).toBeTruthy();
  });

  it('messages tab calls api.getConversations', async () => {
    const InboxScreen = require('../../src/screens/InboxScreen').default;
    render(<InboxScreen navigation={mockNavigation} />);
    await waitFor(() => {
      expect(api.getConversations).toHaveBeenCalled();
    });
  });

  it('displays conversations on Messages tab', async () => {
    api.getConversations.mockResolvedValue([{
      id: 'conv-1', otherUser: { id: 'user-2', firstName: 'Alice', lastName: 'Jones', profilePhotoUrl: null },
      lastMessage: 'Hey!', lastMessageAt: new Date().toISOString(),
      unreadCount: 1, listing: null,
    }]);
    const InboxScreen = require('../../src/screens/InboxScreen').default;
    const { findByText } = render(<InboxScreen navigation={mockNavigation} />);
    // Switch to Messages tab (index 1)
    const messagesTab = await findByText(/^Messages/);
    await act(async () => {
      fireEvent.press(messagesTab);
    });
    await findByText('Alice Jones');
  });

  it('fetches notifications and conversations on load', async () => {
    const InboxScreen = require('../../src/screens/InboxScreen').default;
    render(<InboxScreen navigation={mockNavigation} />);
    await waitFor(() => {
      expect(api.getNotifications).toHaveBeenCalled();
      expect(api.getConversations).toHaveBeenCalled();
    });
  });

  it('empty messages state on Messages tab', async () => {
    const InboxScreen = require('../../src/screens/InboxScreen').default;
    const { findByText } = render(<InboxScreen navigation={mockNavigation} />);
    // Switch to Messages tab
    const messagesTab = await findByText(/^Messages/);
    await act(async () => {
      fireEvent.press(messagesTab);
    });
    await findByText(/No messages yet/i);
  });

  it('opens a request reply notification in that request’s public thread', async () => {
    api.getNotifications.mockResolvedValue({ notifications: [{ id: 'n-1', type: 'discussion_reply', title: 'New reply', body: 'A neighbor replied about your ladder.', requestId: 'request-1', isRead: true, createdAt: new Date().toISOString() }], unreadCount: 0 });
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const activity = await screen.findByText('Activity');
    await act(async () => fireEvent.press(activity));
    fireEvent.press(await screen.findByText('New reply'));
    expect(mockParentNavigate).toHaveBeenCalledWith('ListingDiscussion', { requestId: 'request-1' });
  });

  it('keeps active exchanges out of Messages and opens their details from Activity', async () => {
    api.getTransactions.mockResolvedValue([{ id: 'exchange-1', status: 'pending', isBorrower: true, listing: { title: 'TheraGun' }, lender: { firstName: 'Sam' } }]);
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByText('Messages'));
    expect(screen.queryByText('TheraGun')).toBeNull();
    fireEvent.press(screen.getByText('Activity'));
    fireEvent.press(await screen.findByText('TheraGun'));
    expect(mockParentNavigate).toHaveBeenCalledWith('TransactionDetail', { id: 'exchange-1' });
    expect(mockParentNavigate).not.toHaveBeenCalledWith('Chat', expect.anything());
  });

  it('tap conversation navigates to Chat', async () => {
    api.getConversations.mockResolvedValue([{
      id: 'conv-1', otherUser: { id: 'user-2', firstName: 'Alice', lastName: 'Jones', profilePhotoUrl: null },
      lastMessage: 'Hello', lastMessageAt: new Date().toISOString(),
      unreadCount: 0, listing: null,
    }]);
    const InboxScreen = require('../../src/screens/InboxScreen').default;
    const { findByText } = render(<InboxScreen navigation={mockNavigation} />);
    // Switch to Messages tab first
    const messagesTab = await findByText(/^Messages/);
    await act(async () => {
      fireEvent.press(messagesTab);
    });
    const conv = await findByText('Alice Jones');
    fireEvent.press(conv);
    // InboxScreen uses navigation.getParent().navigate for Chat navigation
    expect(mockParentNavigate).toHaveBeenCalledWith('Chat', expect.objectContaining({ conversationId: 'conv-1' }));
  });
});

it('opens the same neighborhood channel from Messages', async () => {
  api.getConversations.mockResolvedValue([{ id:'community:hood',kind:'community',communityId:'hood',name:'Maple Grove',unreadCount:1,lastMessage:'Hello neighbors' }]);
  const Screen = require('../../src/screens/InboxScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{params:{tab:'messages'}}} />);
  fireEvent.press(await screen.findByText('Maple Grove'));
  expect(mockParentNavigate).toHaveBeenCalledWith('CommunityChat',{communityId:'hood',communityName:'Maple Grove'});
});

it('stays on Messages when focus resumes after opening a conversation', async () => {
  let focused = true;
  useFocusEffect.mockImplementation(callback => React.useEffect(() => {
    if (focused) return callback();
  }, [callback, focused]));
  const onRead = jest.fn();
  api.getConversations.mockResolvedValue([{id:'chat',otherUser:{id:'neighbor',firstName:'Jamie'},lastMessage:'See you soon',unreadCount:1}]);
  const Screen = require('../../src/screens/InboxScreen').default;
  const screen=render(<Screen navigation={mockNavigation} onRead={onRead} />);
  await screen.findByText('See you soon');
  fireEvent.press(screen.getByRole('tab',{name:/Messages/}));
  fireEvent.press(screen.getByText('See you soon'));
  expect(mockParentNavigate).toHaveBeenCalledWith('Chat', expect.objectContaining({conversationId:'chat'}));
  api.getConversations.mockResolvedValue([{id:'chat',otherUser:{id:'neighbor',firstName:'Jamie'},lastMessage:'See you soon',unreadCount:0}]);
  api.getNotifications.mockResolvedValue({notifications:[],unreadCount:1});
  focused = false;
  screen.rerender(<Screen navigation={mockNavigation} onRead={onRead} />);
  focused = true;
  screen.rerender(<Screen navigation={mockNavigation} onRead={onRead} />);
  await waitFor(()=>expect(screen.getByRole('tab',{name:'Messages'}).props.accessibilityState.selected).toBe(true));
  expect(screen.getByText('See you soon')).toBeTruthy();
  expect(onRead).not.toHaveBeenCalled();
});


it('offers an undecided notification permission in the app without opening Settings', async () => {
  Notifications.getPermissionsAsync.mockResolvedValueOnce({ status: 'undetermined', canAskAgain: true })
    .mockResolvedValueOnce({ status: 'granted' });
  const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  try {
    const Screen = require('../../src/screens/InboxScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const button = await screen.findByLabelText('Turn on notifications');
    expect(mockRequestPushPermission).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(button));
    await waitFor(() => expect(screen.queryByLabelText('Turn on notifications')).toBeNull());
    expect(mockRequestPushPermission).toHaveBeenCalledWith('settings');
    expect(open).not.toHaveBeenCalled();
  } finally { open.mockRestore(); }
});

it('opens the previewed reply directly from either type of Inbox row', async () => {
  api.getConversations.mockResolvedValue([
    { id: 'conv', otherUser: { firstName: 'Sam' }, lastMessage: 'Tomorrow?', lastMessageParentId: 'post', unreadCount: 1 },
    { id: 'community:g', kind: 'community', name: 'Maple', communityId: 'g', lastMessage: 'At noon', lastMessageParentId: 'root' },
  ]);
  const Screen = require('../../src/screens/InboxScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { tab: 'messages' } }} />);
  fireEvent.press(await screen.findByText('Reply · Tomorrow?'));
  expect(mockParentNavigate).toHaveBeenCalledWith('Chat', { conversationId: 'conv', threadId: 'post' });
  fireEvent.press(screen.getByText('Reply · At noon'));
  expect(mockParentNavigate).toHaveBeenCalledWith('CommunityChat', { communityId: 'g', communityName: 'Maple', threadId: 'root' });
  expect(api.markConversationRead).not.toHaveBeenCalled();
});

it('routes an open borrower return report directly to Return Help with the deadline', async () => {
  const transaction = { id: 'loan', status: 'picked_up', isBorrower: true, borrower: { id: mockUser.id },
    listing: { title: 'Wheelbarrow' }, returnReport: { status: 'open', responseDueAt: '2030-04-13T15:00:00Z' } };
  api.getTransactions.mockResolvedValue([transaction]);
  const Screen = require('../../src/screens/InboxScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  fireEvent.press(await screen.findByText(/Reply by/));
  expect(mockParentNavigate).toHaveBeenCalledWith('ReturnHelp', { transaction });
});
