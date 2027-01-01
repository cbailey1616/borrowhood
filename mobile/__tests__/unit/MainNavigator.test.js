import React from 'react';
import { render, act } from '@testing-library/react-native';
import api from '../../src/services/api';
import MainNavigator from '../../src/navigation/MainNavigator';

let mockInboxListeners;
let mockMainFocus;
let mockMainBlur;
const mockInboxNavigation = { isFocused: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: callback => {
    mockMainFocus = callback;
    require('react').useEffect(() => {
      mockMainBlur = callback();
      return () => mockMainBlur?.();
    }, [callback]);
  },
}));
jest.mock('@react-navigation/bottom-tabs', () => ({
  createBottomTabNavigator: () => ({
    Navigator: ({ children }) => children,
    Screen: ({ name, listeners }) => {
      if (name === 'Activity') mockInboxListeners = listeners({ navigation: mockInboxNavigation });
      return null;
    },
  }),
}));
jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'member' } }) }));
jest.mock('../../src/components/BlurTabBar', () => () => null);
jest.mock('../../src/screens/FeedScreen', () => () => null);
jest.mock('../../src/screens/IdeasScreen', () => () => null);
jest.mock('../../src/screens/InboxScreen', () => () => null);
jest.mock('../../src/screens/MyItemsScreen', () => () => null);
jest.mock('../../src/screens/ProfileScreen', () => () => null);

it('refreshes once on Inbox entry, reselect, deep link and return from Chat', async () => {
  api.getBadgeCount.mockResolvedValue({ messages: 0, notifications: 0 });
  api.getFeed.mockResolvedValue({ latestPostAt: null });
  const screen = render(<MainNavigator />);
  await act(async () => {});
  api.getBadgeCount.mockClear();
  api.getFeed.mockClear();

  mockInboxNavigation.isFocused.mockReturnValue(false);
  await act(async () => mockInboxListeners.tabPress());
  expect(api.getBadgeCount).not.toHaveBeenCalled();
  mockInboxNavigation.isFocused.mockReturnValue(true);
  await act(async () => mockInboxListeners.focus());
  expect(api.getBadgeCount).toHaveBeenCalledTimes(1);
  await act(async () => mockInboxListeners.tabPress());
  expect(api.getBadgeCount).toHaveBeenCalledTimes(2);

  // Entering via a link has no preceding tabPress.
  await act(async () => mockInboxListeners.focus());
  expect(api.getBadgeCount).toHaveBeenCalledTimes(3);

  // Nested focus can be announced before the parent returns from Chat.
  act(() => mockMainBlur());
  await act(async () => mockInboxListeners.focus());
  await act(async () => { mockMainBlur = mockMainFocus(); });
  expect(api.getBadgeCount).toHaveBeenCalledTimes(4);
  expect(api.getFeed).toHaveBeenCalledTimes(4);
  screen.unmount();
});
