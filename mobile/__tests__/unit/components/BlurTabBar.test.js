import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { COLORS } from '../../../src/utils/config';
import { haptics } from '../../../src/utils/haptics';

jest.mock('../../../src/hooks/useReduceMotion', () => ({ __esModule: true, default: () => false }));

jest.mock('../../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));
jest.mock('../../../src/context/ErrorContext', () => ({
  useError: () => ({ showError: jest.fn(), showToast: jest.fn() }),
}));

const createTabBarProps = (activeIndex = 0) => ({
  state: {
    index: activeIndex,
    routes: [
      { key: 'Feed-key', name: 'Feed' },
      { key: 'Ideas-key', name: 'Ideas' },
      { key: 'MyItems-key', name: 'MyItems' },
      { key: 'Activity-key', name: 'Activity' },
      { key: 'Profile-key', name: 'Profile' },
    ],
  },
  descriptors: {
    'Feed-key': { options: {} },
    'Ideas-key': { options: {} },
    'MyItems-key': { options: {} },
    'Activity-key': { options: {} },
    'Profile-key': { options: {} },
  },
  navigation: {
    emit: jest.fn(() => ({ defaultPrevented: false })),
    navigate: jest.fn(),
  },
});

describe('BlurTabBar', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders all tab labels', () => {
    const BlurTabBar = require('../../../src/components/BlurTabBar').default;
    const props = createTabBarProps();
    const { getByText } = render(<BlurTabBar {...props} />);
    expect(getByText('Home')).toBeTruthy();
    expect(getByText('Ideas')).toBeTruthy();
    expect(getByText('My items')).toBeTruthy();
    expect(getByText('Inbox')).toBeTruthy();
    expect(getByText('Profile')).toBeTruthy();
  });

  it('navigates on tab press', () => {
    const BlurTabBar = require('../../../src/components/BlurTabBar').default;
    const props = createTabBarProps(0);
    const { getByText } = render(<BlurTabBar {...props} />);
    fireEvent.press(getByText('Ideas'));
    expect(props.navigation.navigate).toHaveBeenCalledWith('Ideas');
  });

  it('gives one selection haptic per tab tap, including a tap on the active tab', () => {
    const Bar = require('../../../src/components/BlurTabBar').default;
    const selection = jest.spyOn(haptics, 'selection');
    try {
      const props = createTabBarProps();
      const screen = render(<Bar {...props} />);
      expect(selection).not.toHaveBeenCalled();
      fireEvent.press(screen.getByLabelText('Home'));
      expect(selection).toHaveBeenCalledTimes(1);
      expect(props.navigation.navigate).not.toHaveBeenCalled();
      fireEvent.press(screen.getByLabelText('Inbox'));
      expect(selection).toHaveBeenCalledTimes(2);
      expect(props.navigation.navigate).toHaveBeenCalledWith('Activity');
    } finally { selection.mockRestore(); }
  });

  it('compresses the icon without moving the tab target or firing selection on a cancelled press', () => {
    const Bar = require('../../../src/components/BlurTabBar').default;
    const timing = jest.spyOn(require('react-native-reanimated'), 'withTiming');
    try {
      const props = createTabBarProps();
      const screen = render(<Bar {...props} unreadCount={3} />);
      const target = screen.getByLabelText('Inbox');
      fireEvent(target, 'pressIn');
      expect(timing).toHaveBeenCalledWith(0.93, expect.any(Object));
      expect(StyleSheet.flatten(target.props.style).transform).toBeUndefined();
      fireEvent(target, 'pressOut');
      expect(props.navigation.emit).not.toHaveBeenCalled();
      expect(haptics.selection).not.toHaveBeenCalled();
      expect(screen.getByText('3')).toBeTruthy();
    } finally { timing.mockRestore(); }
  });

  it('moves the sage highlight with the selected tab while preserving unread badges', () => {
    const Bar = require('../../../src/components/BlurTabBar').default;
    const screen = render(<Bar {...createTabBarProps(0)} unreadCount={5} />);
    const background = tab => StyleSheet.flatten(screen.getByTestId(`TabBar.${tab}.highlight`).props.style).backgroundColor;
    expect(background('Feed')).toBe(COLORS.primaryMuted);
    expect(background('Activity')).toBeUndefined();
    screen.rerender(<Bar {...createTabBarProps(3)} unreadCount={5} />);
    expect(background('Feed')).toBeUndefined();
    expect(background('Activity')).toBe(COLORS.primaryMuted);
    expect(screen.getByTestId('TabBar.Activity.badge')).toBeTruthy();
  });

  it.each([0, 1, 2, 3, 4])('keeps woodland illustrations in color with tab %i selected', activeIndex => {
    const Bar = require('../../../src/components/BlurTabBar').default;
    const screen = render(<Bar {...createTabBarProps(activeIndex)} />);
    const fills = { Feed: 'clay04', Ideas: 'wood38', MyItems: 'wood33', Activity: 'sage47' };
    for (const [tab, fill] of Object.entries(fills)) {
      const source = screen.getByTestId(`TabBar.${tab}.icon`).props.source;
      const svg = decodeURIComponent((Array.isArray(source) ? source[0] : source).uri);
      expect(svg).toContain(COLORS.artwork[fill]);
      expect(svg).toContain('fill-opacity="1"');
    }
  });

  it('shows badge count on Inbox tab', () => {
    const BlurTabBar = require('../../../src/components/BlurTabBar').default;
    const props = createTabBarProps(0);
    const { getByText } = render(<BlurTabBar {...props} unreadCount={5} />);
    expect(getByText('5')).toBeTruthy();
  });

  it.each([0, 4])('shows the woodland profile icon without a photo with tab %i selected', activeIndex => {
    const Bar = require('../../../src/components/BlurTabBar').default;
    const screen = render(<Bar {...createTabBarProps(activeIndex)} profileName="Chris B." profileId="member-2" />);
    expect(screen.getByText('CB')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Profile', selected: activeIndex === 4 })).toBeTruthy();
    const avatar = screen.getByTestId('TabBar.Profile.photo');
    expect(avatar).toHaveStyle({ width: 26, height: 26 });
    expect(avatar.findByType(Image).props.source.uri).toMatch(/^data:image\/svg\+xml/);
  });

  it('shows an unnumbered green Home dot and a green unread-update count independently', () => {
    const BlurTabBar = require('../../../src/components/BlurTabBar').default;
    const props = createTabBarProps(0);
    const screen = render(<BlurTabBar {...props} unreadCount={12} hasNewFeed />);
    expect(StyleSheet.flatten(screen.getByTestId('TabBar.Feed.dot').props.style).backgroundColor).toBe(COLORS.success);
    expect(StyleSheet.flatten(screen.getByTestId('TabBar.Activity.badge').props.style).backgroundColor).toBe(COLORS.success);
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByTestId('TabBar.Feed').props.accessibilityValue.text).toBe('New posts');
    expect(screen.getByTestId('TabBar.Activity').props.accessibilityValue.text).toBe('12 unread updates');
    screen.rerender(<BlurTabBar {...props} unreadCount={0} hasNewFeed />);
    expect(screen.queryByTestId('TabBar.Activity.badge')).toBeNull();
    expect(screen.getByTestId('TabBar.Feed.dot')).toBeTruthy();
    screen.rerender(<BlurTabBar {...props} unreadCount={120} hasNewFeed={false} />);
    expect(screen.queryByTestId('TabBar.Feed.dot')).toBeNull();
    expect(screen.getByText('99+')).toBeTruthy();
  });

  it('does not navigate when pressing active tab', () => {
    const BlurTabBar = require('../../../src/components/BlurTabBar').default;
    const props = createTabBarProps(0);
    const { getByText } = render(<BlurTabBar {...props} />);
    fireEvent.press(getByText('Home'));
    expect(props.navigation.navigate).not.toHaveBeenCalled();
  });
});


it('keeps bottom navigation full width, selection, and badges when safe areas change', () => {
  const Bar = require('../../../src/components/BlurTabBar').default;
  const { BottomTabBarHeightCallbackContext } = require('@react-navigation/bottom-tabs');
  const reportHeight = jest.fn();
  const props = createTabBarProps(3);
  const renderBar = insets => <BottomTabBarHeightCallbackContext.Provider value={reportHeight}>
    <Bar {...props} windowInsets={insets} unreadCount={5} />
  </BottomTabBarHeightCallbackContext.Provider>;
  const screen = render(renderBar({ top: 24, right: 0, bottom: 20, left: 0 }));
  fireEvent(screen.getByTestId('TabBar.container'), 'layout', { nativeEvent: { layout: { height: 86 } } });
  expect(reportHeight).toHaveBeenLastCalledWith(86);
  screen.rerender(renderBar({ top: 0, right: 48, bottom: 20, left: 0 }));
  expect(StyleSheet.flatten(screen.getByTestId('TabBar.container').props.style)).toMatchObject({ bottom: 0, left: 0, right: 0 });
  fireEvent(screen.getByTestId('TabBar.container'), 'layout', { nativeEvent: { layout: { height: 80 } } });
  expect(reportHeight).toHaveBeenLastCalledWith(80);
  expect(screen.getByTestId('TabBar.Activity').props.accessibilityState.selected).toBe(true);
  expect(screen.getByText('5')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Home'));
  expect(props.navigation.navigate).toHaveBeenCalledWith('Feed');
});
