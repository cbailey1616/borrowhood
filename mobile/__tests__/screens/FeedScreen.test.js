import * as idleTasks from '../../src/utils/runWhenIdle';
import React from 'react';
import { ActivityIndicator, AppState, FlatList, Platform, RefreshControl, StyleSheet } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Crypto from 'expo-crypto';
import { Image } from 'expo-image';
import NeighborAvatar from '../../src/components/NeighborAvatar';
import ShimmerImage from '../../src/components/ShimmerImage';
import { COLORS, TYPOGRAPHY } from '../../src/utils/config';
import { render, fireEvent, waitFor, act, within } from '@testing-library/react-native';
import api from '../../src/services/api';
import { setWelcomeNeighborhood } from '../../src/utils/welcomeNeighborhood';
import { notifyListingChanged, notifyWantedChanged } from '../../src/utils/postUpdates';
import { wantedArtwork } from '../../src/assets/wanted-artwork';
import { svgDataUri } from '../../src/utils/svgSource';
import { FeedSeenContext, FeedUpdateContext } from '../../src/hooks/useInboxBadges';

const mockUser = {
  id: 'user-1', firstName: 'Test', lastName: 'User', email: 'test@test.com',
  subscriptionTier: 'plus', isVerified: true, city: 'Boston', state: 'MA',
  latitude: 42.36, longitude: -71.06, profilePhotoUrl: null,
  onboardingCompleted: true, onboardingStep: 5, rating: 4.5, ratingCount: 10,
  totalTransactions: 5, isFounder: false, referralCode: 'BH-TEST', hasConnectAccount: false,
};

const mockNavigation = {
  navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(),
  addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }),
  dispatch: jest.fn(), canGoBack: () => true,
  isFocused: () => true,
};

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, isLoading: false, isAuthenticated: true, refreshUser: jest.fn() }),
}));
jest.mock('../../src/context/ErrorContext', () => ({
  useError: () => ({ showError: jest.fn(), showToast: jest.fn() }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  let session = 0;
  Crypto.randomUUID.mockImplementation(() => `session-${++session}`);
  AppState.addEventListener.mockReturnValue({ remove: jest.fn() });
  AppState.currentState = 'active';
  api.getCommunities.mockResolvedValue([]);
  api.getFriends.mockResolvedValue([]);
  api.getFeed.mockResolvedValue({ items: [], hasMore: false });
  api.getSavedListings.mockResolvedValue([]);
  api.saveListing.mockResolvedValue({ saved: true });
  api.unsaveListing.mockResolvedValue({ saved: false });
  api.getCategories.mockResolvedValue([{ id: 'cat-1', name: 'Tools', slug: 'tools-hardware' }]);
  api.getBadgeCount.mockResolvedValue({ messages: 0, notifications: 0, actions: 0, total: 0 });
  api.getTransactions.mockResolvedValue([]);
  api.getNotifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
});

describe('FeedScreen', () => {
  it('keeps the title prominent and uses the same short rate on Home and in search results', async () => {
    api.getFeed.mockResolvedValue({ items: [{ id: 'ship', type: 'listing', listingType: 'lend', title: 'Tall Ship',
      directFee: { amount: 500, unit: 'day' }, user: { firstName: 'Kate' } }], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const price = await screen.findByText('$500 / day');
    expect(price).toHaveStyle({ color: COLORS.primary, fontSize: TYPOGRAPHY.headline.fontSize });
    expect(screen.getByText('Tall Ship')).toHaveStyle({ fontSize: TYPOGRAPHY.title3.fontSize });
    expect(screen.getByLabelText('Borrow for $500 per day')).toBeTruthy();
    expect(screen.queryByText('To borrow')).toBeNull();
    expect(screen.queryByText('$500.00')).toBeNull();
    fireEvent.changeText(screen.getByPlaceholderText('What do you need?'), 'ship');
    await waitFor(() => expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'ship' })));
    expect(await screen.findByText('$500 / day')).toBeTruthy();
  });
  it('keeps the full woodland banner and Post action on an empty Home feed', async () => {
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByTestId('Feed.button.create');
    const hidden = { includeHiddenElements: true };
    expect(screen.getByTestId('Header.artworkBand', hidden)).toHaveStyle({ height: 112 });
    expect(screen.getByTestId('Woodland.artwork', hidden)).toBeTruthy();
  });
  it('opens one post menu with a full-screen dismiss target and both posting routes', async () => {
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByTestId('Feed.button.create'));
    expect(screen.getByRole('button', { name: 'Close Create a post' })).toBeTruthy();
    expect(screen.getByTestId('Feed.create.listing')).toBeTruthy();
    expect(screen.queryByText('Cancel')).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId('ActionSheet.backdrop').props.style)).toMatchObject({
      position: 'absolute', top: 0, bottom: 0, left: 0, right: 0,
    });
    fireEvent.press(screen.getByTestId('Feed.create.request'));
    await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateRequest'));
  });
  it.each(['listing', 'request', 'ribbon'])('shows the woodland avatar on a %s without a photo', async surface => {
    const item = { id: 'post', type: surface === 'listing' ? 'listing' : 'request',
      title: 'Garden tools', user: { id: 'neighbor', firstName: 'Sam', lastName: 'Lee' } };
    api.getFeed.mockResolvedValue(surface === 'ribbon'
      ? { items: [], requests: [item], hasMore: false }
      : { items: [item], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Garden tools');
    if (surface === 'request') fireEvent.press(screen.getByTestId('Feed.type.requests'));
    await screen.findByText('SL');
    const avatar = screen.UNSAFE_getByType(NeighborAvatar);
    expect(avatar.props.size).toBe(32);
    expect(avatar.findByType(Image).props.source.uri).toMatch(/^data:image\/svg\+xml/);
  });
  it.each([['listing', 8, '8 comments'], ['request', 1, '1 comment'], ['ribbon', 0, '0 comments']])(
    'shows the discussion count on a %s tile', async (surface, commentCount, label) => {
      const item = { id: 'counted-post', type: surface === 'listing' ? 'listing' : 'request',
        title: 'Garden tools', commentCount, user: { firstName: 'Sam' } };
      api.getFeed.mockResolvedValue(surface === 'ribbon'
        ? { items: [], requests: [item], hasMore: false }
        : { items: [item], hasMore: false });
      const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
      try {
        const Screen = require('../../src/screens/FeedScreen').default;
        const screen = render(<Screen navigation={mockNavigation} />);
        await screen.findByText('Garden tools');
        if (surface === 'request') fireEvent.press(screen.getByTestId('Feed.type.requests'));
        const replies = await screen.findByLabelText('Comments on Garden tools');
        expect(within(replies).getByText(surface === 'request' ? label : String(commentCount))).toBeTruthy();
        expect(replies.props.accessibilityValue).toEqual({ text: label });
        screen.unmount();
      } finally {
        dimensions.mockRestore();
      }
    });
  it('keeps comment counts accessible when a narrow screen shows just the icon and number', async () => {
    const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1.4 });
    try {
      api.getFeed.mockResolvedValue({ items: [{ id: 'lamp', type: 'listing', title: 'Lamp', commentCount: 12,
        user: { firstName: 'Jamie', lastName: 'Taylor', isVerified: true } }], hasMore: false });
      const Screen = require('../../src/screens/FeedScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      const replies = await screen.findByLabelText('Comments on Lamp');
      expect(within(replies).getByText('12')).toBeTruthy();
      expect(replies.props.accessibilityValue).toEqual({ text: '12 comments' });
      expect(screen.getByText('Jamie T.')).toBeTruthy();
      fireEvent.press(replies);
      expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDiscussion', { listingId: 'lamp' });
      screen.unmount();
    } finally {
      dimensions.mockRestore();
    }
  });

  it('shows the exchange card only once in a tablet feed containing only Wanted posts', async () => {
    const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 1024, height: 852, scale: 1, fontScale: 1 });
    try {
      api.getTransactions.mockResolvedValue([{ id: 'quiet', status: 'picked_up', isBorrower: true,
        endDate: '2099-12-20', listing: { title: 'Ladder' } }]);
      api.getFeed.mockResolvedValue({ items: [], requests: [{ id: 'wanted', type: 'request', title: 'Drill wanted',
        user: { id: 'sam', firstName: 'Sam' } }], hasMore: false });
      const Screen = require('../../src/screens/FeedScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      await screen.findByText('Drill wanted', {}, { timeout: 5000 });
      expect(await screen.findAllByTestId('Feed.exchanges')).toHaveLength(1);
      expect(screen.queryByTestId('Feed.exchanges.overview')).toBeNull();
      expect(screen.queryByText('Every neighborhood starts somewhere.')).toBeNull();
      screen.unmount();
    } finally {
      dimensions.mockRestore();
    }
  });
  it.each([
    ['picked_up', 'Ladder. Currently borrowing'],
    ['approved', 'Ladder. Arrange pickup with Sam'],
  ])('opens a single %s exchange directly from its card', async (status, label) => {
    api.getTransactions.mockResolvedValue([{ id: 'loan', status, isBorrower: true,
      borrower: { id: mockUser.id }, lender: { id: 'sam', firstName: 'Sam' }, endDate: '2099-12-20', listing: { title: 'Ladder' } }]);
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const card = await screen.findByRole('button', { name: label });
    expect(screen.queryByTestId('Feed.exchanges.overview')).toBeNull();
    expect(screen.queryByText('Your exchanges')).toBeNull();
    fireEvent.press(card);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('TransactionDetail', { id: 'loan' });
  });
  it.each(['listing', 'request', 'ribbon'])('shows the author’s woodland rank on a %s tile and opens its explanation without opening the post', async surface => {
    const item = { id: 'ranked-post', type: surface === 'listing' ? 'listing' : 'request', title: 'Garden tools', createdAt: '2026-09-12T08:00:00.000Z',
      user: { id: 'neighbor', firstName: 'Alexandra Very Long Display Name', isVerified: true,
        endorsement: { completedCount: 6, score: 91 } } };
    api.getFeed.mockResolvedValue(surface === 'ribbon'
      ? { items: [], requests: [item], hasMore: false }
      : { items: [item], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const badge = await screen.findByLabelText('Neighbor rank: Ranger', {}, { timeout: 5000 });
    expect(badge.props.accessibilityRole).toBe('button');
    expect(screen.getByText(item.user.firstName)).toBeTruthy();
    expect(screen.getByLabelText('Verified identity')).toBeTruthy();
    expect(StyleSheet.flatten(badge.props.style)).toMatchObject({ width: 44, minHeight: 44 });
    expect(screen.queryByText(/completed exchanges/)).toBeNull();
    const stopPropagation = jest.fn();
    fireEvent.press(badge, { stopPropagation });
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Ranger, Great, Current')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Close rank explanation'));
    expect(screen.queryByText('Rating levels')).toBeNull();
    expect(api.getFeed).toHaveBeenCalledTimes(1);
  });

  it('shows the new-neighbor badge while keeping missing rank data distinct', async () => {
    api.getFeed.mockResolvedValue({ items: [
      { id: 'new', type: 'listing', title: 'New neighbor’s ladder', user: { firstName: 'Sam', endorsement: { completedCount: 1, score: null } } },
      { id: 'legacy', type: 'listing', title: 'Garden tools', user: { firstName: 'Jo', totalTransactions: 20, endorsement: { count: 20, percent: 100 } } },
    ], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const badge = await screen.findByLabelText('Neighbor rank: New neighbor');
    expect(screen.getAllByLabelText(/Neighbor rank:/)).toHaveLength(1);
    fireEvent.press(badge);
    expect(screen.getByText('Getting started')).toBeTruthy();
    expect(screen.queryByLabelText(/, Current$/)).toBeNull();
  });

  it.each(['ownerMasked', 'previewOnly'])('does not show rank data on a %s preview', async flag => {
    api.getFeed.mockResolvedValue({ items: [{ id: 'preview', type: 'listing', title: 'Town ladder', [flag]: true,
      user: { firstName: 'Sam', endorsement: { completedCount: 6, score: 91 } } }], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Town ladder');
    expect(screen.queryByLabelText(/Neighbor rank:/)).toBeNull();
  });

  it('shows item and service requests together with their own labels', async () => {
    const user = { id: 'neighbor', firstName: 'Robin' };
    api.getFeed.mockResolvedValue({ items: [
      { id: 'ladder', type: 'request', requestType: 'item', title: 'Need a ladder', user },
      { id: 'babysitter', type: 'request', requestType: 'service', title: 'Babysitter', user },
    ], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Item wanted', {}, { timeout: 5000 });
    expect(screen.getByText('Help wanted')).toBeTruthy();
    fireEvent.press(screen.getByTestId('Feed.request.babysitter'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestDetail', { id: 'babysitter' });
    fireEvent.press(screen.getByTestId('Feed.type.requests'));
    await waitFor(() => expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'requests' })));
    expect(screen.getByText('Item wanted')).toBeTruthy();
    expect(screen.getByText('Help wanted')).toBeTruthy();
  });
  it('acknowledges new feed posts only after a successful, visible, unfiltered first page', async () => {
    const markSeen = jest.fn();
    const latestPostAt = '2026-09-09T12:00:00.000Z';
    api.getFeed.mockResolvedValue({ latestPostAt, items: [{ id: 'new-item', type: 'listing', title: 'New ladder', user: { firstName: 'Sam' } }], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<FeedSeenContext.Provider value={markSeen}><Screen navigation={mockNavigation} /></FeedSeenContext.Provider>);
    await screen.findByText('New ladder');
    expect(markSeen).toHaveBeenCalledWith(latestPostAt);
    markSeen.mockClear();
    fireEvent.press(screen.getByTestId('Feed.type.sell'));
    await waitFor(() => expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'sell' })));
    expect(markSeen).not.toHaveBeenCalled();
    api.getFeed.mockRejectedValue(new Error('offline'));
    fireEvent.press(screen.getByTestId('Feed.type.all'));
    await waitFor(() => expect(api.getFeed.mock.calls.at(-1)[0].type).toBeUndefined());
    expect(markSeen).not.toHaveBeenCalled();
  });

  it('keeps the ribbon reachable and scrolls to the top without refreshing when Home is tapped again', async () => {
    const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
    api.getFeed.mockResolvedValue({ items: [{ id: 'ladder', type: 'listing', title: 'Ladder', user: { firstName: 'Sam' } }], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const input = await screen.findByPlaceholderText('What do you need?');
    expect(within(screen.getByTestId('Feed.list')).queryByTestId('Feed.searchBar')).toBeNull();
    expect(within(screen.getByTestId('Feed.header')).getByTestId('Feed.typeRibbon')).toBeTruthy();
    fireEvent(input, 'focus');
    expect(StyleSheet.flatten(screen.getByTestId('Feed.header').props.style).transform).toEqual([{ translateY: 0 }]);
    fireEvent.changeText(input, 'ladder');
    fireEvent(input, 'blur');
    await waitFor(() => expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'ladder' })));
    const tabPress = mockNavigation.addListener.mock.calls.filter(([event]) => event === 'tabPress').at(-1)[1];
    api.getFeed.mockClear();
    scroll.mockClear();
    await act(async () => tabPress());
    expect(api.getFeed).not.toHaveBeenCalled();
    expect(scroll).toHaveBeenCalledWith({ offset: 0, animated: true });
    expect(screen.getByText('Ladder')).toBeTruthy();
    scroll.mockRestore();
  });

  it('offers a prefilled Wanted post first after a search with no matches', async () => {
    const item = { id: 'saw', type: 'listing', title: 'Circular saw', user: { firstName: 'Jamie' } };
    api.getFeed.mockImplementation(async ({ search }) => ({ items: search ? [] : [item], hasMore: false }));
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.changeText(await screen.findByPlaceholderText('What do you need?'), '  tile saw  ');
    await screen.findByText('No matches for “tile saw”');
    const ask = screen.getByRole('button', { name: 'Ask neighbors' });
    expect(StyleSheet.flatten(ask.props.style).backgroundColor).toBe(COLORS.primary);
    fireEvent.press(ask);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateRequest', { initialTitle: 'tile saw' });
    api.getFeed.mockClear();
    fireEvent.press(screen.getByText('Clear search and filters'));
    expect(await screen.findByText('Circular saw')).toBeTruthy();
    expect(api.getFeed).toHaveBeenCalledTimes(1);
    expect(api.getFeed.mock.calls[0][0].search).toBeUndefined();
  });

  it('applies and clears extra filters while keeping the selected post type', async () => {
    api.getFeed.mockResolvedValue({ items: [{ id: 'drill', type: 'listing', title: 'Drill', user: { firstName: 'Jamie' } }], hasMore: false });
    api.getCategories.mockResolvedValue([{ id: 'cat-1', name: 'Tools' }, { id: 'cat-2', name: 'Garden' }]);
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Drill', {}, { timeout: 5000 });
    fireEvent.press(screen.getByTestId('Feed.type.sell'));
    fireEvent.press(screen.getByLabelText('Filter posts'));
    expect(await screen.findByText('Category')).toBeTruthy();
    const count = api.getFeed.mock.calls.length;
    fireEvent.press(screen.getByLabelText('Tools'));
    fireEvent.press(screen.getByLabelText('Garden'));
    fireEvent.press(screen.getByLabelText('Friends'));
    expect(screen.getByRole('checkbox', { name: 'Tools' }).props.accessibilityState.checked).toBe(true);
    expect(api.getFeed).toHaveBeenCalledTimes(count);
    fireEvent.press(screen.getByText('Apply'));
    await waitFor(() => expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({
      type: 'sell', categoryId: 'cat-1,cat-2', visibility: 'close_friends', page: 1,
    })));
    expect(api.getFeed).toHaveBeenCalledTimes(count + 1);
    fireEvent.press(screen.getByLabelText('Filter posts'));
    fireEvent.press(await screen.findByLabelText('Clear filters'));
    expect(api.getFeed).toHaveBeenCalledTimes(count + 1);
    fireEvent.press(screen.getByText('Apply'));
    await waitFor(() => {
      expect(api.getFeed.mock.calls.at(-1)[0].visibility).toBeUndefined();
      expect(api.getFeed.mock.calls.at(-1)[0].categoryId).toBeUndefined();
      expect(api.getFeed.mock.calls.at(-1)[0].type).toBe('sell');
    });
  });

  it('filters by the visible listing types and restores the mixed feed with All', async () => {
    api.getFeed.mockResolvedValue({ items: [{ id: 'bike', type: 'listing', title: 'Bike', user: { firstName: 'Sam' } }], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Bike');
    fireEvent.press(screen.getByTestId('Feed.type.sell'));
    await waitFor(() => expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'sell', page: 1 })));
    fireEvent.press(screen.getByTestId('Feed.type.all'));
    await waitFor(() => expect(api.getFeed.mock.calls.at(-1)[0].type).toBeUndefined());
  });

  it.each(['listing', 'request'])('opens the correct public discussion from a %s tile', async type => {
    api.getFeed.mockResolvedValue({ items: [{ id: 'post-1', type, title: 'A ladder', user: { firstName: 'Sam' } }], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByLabelText('Comments on A ladder'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDiscussion', type === 'request' ? { requestId: 'post-1' } : { listingId: 'post-1' });
    expect(api.getDiscussions).not.toHaveBeenCalled();
    expect(api.getRequestDiscussions).not.toHaveBeenCalled();
  });

  it('waits for pull-to-refresh before adding an incoming request and starting a new ranking session', async () => {
    const markSeen = jest.fn();
    const latestPostAt = '2026-09-12T12:00:00.000Z';
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<FeedSeenContext.Provider value={markSeen}><Screen navigation={mockNavigation} /></FeedSeenContext.Provider>);
    await screen.findByText('Every neighborhood starts somewhere.');
    const previous = api.getFeed.mock.calls.at(-1)[0].session;
    api.getFeed.mockClear();
    markSeen.mockClear();
    api.getFeed.mockResolvedValue({ latestPostAt, items: [{ id: 'new-request', type: 'request', title: 'Need a ladder', user: { id: 'neighbor', firstName: 'Robin' } }], hasMore: false });
    const receive = Notifications.addNotificationReceivedListener.mock.calls.at(-1)[0];
    await act(async () => receive({ request: { content: { data: { type: 'new_request' } } } }));
    expect(api.getFeed).not.toHaveBeenCalled();
    expect(markSeen).not.toHaveBeenCalled();
    expect(screen.queryByText('Need a ladder')).toBeNull();
    fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh');
    await screen.findByText('Need a ladder');
    expect(api.getFeed.mock.calls.at(-1)[0].page).toBe(1);
    expect(api.getFeed.mock.calls.at(-1)[0].session).not.toBe(previous);
    expect(markSeen).toHaveBeenCalledWith(latestPostAt);
  });

  it('updates status without replacing the feed when returning to the app and removes its listener', async () => {
    const remove = jest.fn();
    const subscribe = AppState.addEventListener.mockReturnValue({ remove });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Every neighborhood starts somewhere.');
    const changeState = subscribe.mock.calls.at(-1)[1];
    act(() => changeState('background'));
    api.getFeed.mockClear();
    api.getNotifications.mockClear();
    api.getTransactions.mockClear();
    api.getDisputes.mockClear();
    await act(async () => changeState('active'));
    expect(api.getFeed).not.toHaveBeenCalled();
    expect(api.getTransactions).toHaveBeenCalledWith({ view: 'home' });
    expect(api.getDisputes).toHaveBeenCalled();
    expect(api.getNotifications).not.toHaveBeenCalled();
    screen.unmount();
    expect(remove).toHaveBeenCalled();
  });
  it('saves and unsaves from a listing card without opening its detail page', async () => {
    const item = { id: 'ladder', type: 'listing', title: 'Ladder', user: { id: 'owner', firstName: 'Robin', lastName: '' }, createdAt: new Date().toISOString() };
    let savedItems = [];
    api.getFeed.mockResolvedValue({ items: [item], hasMore: false });
    api.getSavedListings.mockImplementation(async () => savedItems);
    api.saveListing.mockImplementation(async () => { savedItems = [item]; return { saved: true }; });
    api.unsaveListing.mockImplementation(async () => { savedItems = []; return { saved: false }; });
    const Screen = require('../../src/screens/FeedScreen').default;
    const { findByLabelText } = render(<Screen navigation={mockNavigation} />);
    const stopPropagation = jest.fn();
    fireEvent.press(await findByLabelText('Save Ladder'), { stopPropagation });
    const unsave = await findByLabelText('Unsave Ladder');
    expect(api.saveListing).toHaveBeenCalledWith('ladder');
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    fireEvent.press(unsave, { stopPropagation });
    await findByLabelText('Save Ladder');
    expect(api.unsaveListing).toHaveBeenCalledWith('ladder');
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  it('fills the heart before the save completes and leaves the other hearts interactive', async () => {
    const items = ['Ladder', 'Rake'].map(title => ({
      id: title, type: 'listing', title, user: { id: 'owner', firstName: 'Robin' },
      createdAt: new Date().toISOString(),
    }));
    let complete;
    api.getFeed.mockResolvedValue({ items, hasMore: false });
    api.saveListing.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByLabelText('Save Ladder'));
    const heart = screen.getByTestId('Feed.save.Ladder');
    expect(heart.props.accessibilityState).toMatchObject({ selected: true, busy: true });
    expect(heart.findAllByType(ActivityIndicator)).toHaveLength(0);
    expect(screen.getByLabelText('Save Rake').props.accessibilityState.disabled).toBe(false);
    await act(async () => complete({ saved: true }));
    expect(screen.getByLabelText('Unsave Ladder').props.accessibilityState.busy).toBe(false);
    expect(api.getSavedListings).toHaveBeenCalledTimes(1);
  });

  it('uses a single Wanted link and rounds only the photo on a listing', async () => {
    const author = { id: 'neighbor', firstName: 'Robin', lastName: '', isVerified: false };
    api.getFeed.mockResolvedValue({ items: [
      { id: 'note', type: 'request', title: 'Could use a ladder', user: author, createdAt: new Date().toISOString() },
      { id: 'item', type: 'listing', title: 'Garden tools', user: author, isFree: true, isAvailable: true, createdAt: new Date().toISOString() },
    ], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const { findByText, getByTestId, queryByText, getAllByText } = render(<Screen navigation={mockNavigation} />);
    await findByText('Could use a ladder');
    expect(queryByText('REQUEST')).toBeNull();
    const style = id => StyleSheet.flatten(getByTestId(id).props.style);
    expect(getByTestId('Feed.request.note').props.accessibilityLabel).toBe('Wanted: Could use a ladder');
    expect(style('FeedCard').backgroundColor).toBe(COLORS.card);
    expect(queryByText('Available now')).toBeNull();
    expect(style('FeedCard').borderRadius).toBeUndefined();
    expect(style('Feed.photo.item').borderRadius).toBeGreaterThan(0);
    expect(style('Feed.photo.item').aspectRatio).toBe(1.45);
    expect(queryByText('View comments')).toBeNull();
    expect(queryByText('Private message')).toBeNull();
    expect(api.getDiscussions).not.toHaveBeenCalled();
    expect(api.getRequestDiscussions).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('Feed.request.note'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestDetail', { id: 'note' });
  });

  it.each([['listing', true], ['listing', false], ['request', true], ['request', undefined]])('shows identity badge only for verified %s authors (%s)', async (type, isVerified) => {
    api.getFeed.mockResolvedValue({ items: [{
      id: 'badge-test', type, title: 'Badge test item', isFree: true,
      user: { id: 'other', firstName: 'Bob', lastName: '', isVerified },
      createdAt: new Date().toISOString(),
    }], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const { findByText, queryByLabelText } = render(<Screen navigation={mockNavigation} />);
    await findByText('Badge test item');
    expect(Boolean(queryByLabelText('Verified identity'))).toBe(isVerified === true);
  });

  it('starts with all permitted listings and requests', async () => {
    api.getFeed.mockResolvedValue({
      items: [{
        id: 'request-1', type: 'request', title: 'Power Drill', isFree: true, pricePerDay: 0,
        condition: 'good', visibility: 'close_friends',
        user: { id: 'user-2', firstName: 'Bob', lastName: 'Smith', profilePhotoUrl: null, isVerified: false, totalTransactions: 0 },
        photoUrl: 'https://test.com/photo.jpg', createdAt: new Date().toISOString(),
      }],
      hasMore: false,
    });
    const FeedScreen = require('../../src/screens/FeedScreen').default;
    const { findByText } = render(<FeedScreen navigation={mockNavigation} />);
    await findByText('Power Drill');
    expect(api.getFeed).toHaveBeenCalledWith({ layout:'sections', page: 1, limit: 20, session: expect.any(String) });
  });

  it.each([['listing', 'CreateListing'], ['request', 'CreateRequest']])(
    'opens the shared Post menu from an empty All feed and lets you choose %s', async (action, destination) => {
      const Screen = require('../../src/screens/FeedScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      await screen.findByText('Every neighborhood starts somewhere.');
      expect(screen.getByTestId('Feed.typeRibbon')).toBeTruthy();
      expect(screen.queryByText('Clear search and filters')).toBeNull();
      expect(screen.queryByText('Join a nearby neighborhood')).toBeNull();
      const button = screen.getByTestId('Feed.empty.action');
      expect(button.props.accessibilityLabel).toBe('Create a post');
      fireEvent.press(button);
      fireEvent.press(await screen.findByTestId('Feed.create.' + action));
      await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith(destination));
      expect(api.createListing).not.toHaveBeenCalled();
    });

  it.each([
    ['requests', 'Need something?', 'Post a request', ['CreateRequest']],
    ['listings', 'Need to borrow something?', 'Ask a neighbor', ['CreateRequest']],
    ['giveaway', 'Have something to pass along?', 'Give something away', ['CreateListing', { initialListingType: 'giveaway' }]],
    ['sell', 'Ready to make some room?', 'Sell an item', ['CreateListing', { initialListingType: 'sell' }]],
  ])('offers the right next step on the empty %s tab without suggesting filters', async (tab, title, label, args) => {
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByTestId('Feed.type.' + tab));
    expect(await screen.findByRole('header', { name: title })).toBeTruthy();
    expect(screen.queryByText('Clear search and filters')).toBeNull();
    expect(screen.queryByText('Find a neighborhood')).toBeNull();
    const button = screen.getByRole('button', { name: label });
    expect(StyleSheet.flatten(button.props.style).backgroundColor).toBe(COLORS.primary);
    fireEvent.press(button);
    expect(mockNavigation.navigate).toHaveBeenCalledTimes(1);
    expect(mockNavigation.navigate).toHaveBeenCalledWith(...args);
    expect(api.createListing).not.toHaveBeenCalled();
  });

  it('offers a retry instead of a posting prompt when loading Wanted fails', async () => {
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Every neighborhood starts somewhere.');
    api.getFeed.mockRejectedValueOnce(new Error('offline'));
    fireEvent.press(screen.getByTestId('Feed.type.requests'));
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByTestId('Feed.empty.action')).toBeNull();
    fireEvent.press(retry);
    await screen.findByText('Need something?');
    expect(api.getFeed.mock.calls.at(-1)[0].type).toBe('requests');
  });

  it('keeps the town setup prompt when the member has no town', async () => {
    const city = mockUser.city;
    mockUser.city = null;
    try {
      const Screen = require('../../src/screens/FeedScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      const choose = await screen.findByRole('button', { name: 'Choose town' });
      expect(screen.queryByTestId('Feed.empty.action')).toBeNull();
      fireEvent.press(choose);
      expect(mockNavigation.navigate).toHaveBeenCalledWith('EditProfile');
    } finally {
      mockUser.city = city;
    }
  });

  it('only offers to clear a real search and stays on Wanted when clearing it', async () => {
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByTestId('Feed.type.requests'));
    await screen.findByText('Need something?');
    const search = screen.getByPlaceholderText('What do you need?');
    fireEvent.changeText(search, '  ');
    expect(screen.queryByText('Clear search and filters')).toBeNull();
    fireEvent.changeText(search, '  extra chairs ');
    expect(screen.queryByText('No matches for “extra chairs”')).toBeNull();
    await screen.findByText('No matches for “extra chairs”');
    fireEvent.press(screen.getByText('Ask neighbors'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateRequest', { initialTitle: 'extra chairs' });
    api.getFeed.mockClear();
    fireEvent.press(screen.getByText('Clear search and filters'));
    await screen.findByText('Need something?');
    expect(screen.getByTestId('Feed.type.requests').props.accessibilityState.selected).toBe(true);
    expect(api.getFeed).toHaveBeenCalledTimes(1);
    expect(api.getFeed.mock.calls[0][0].type).toBe('requests');
    expect(api.getFeed.mock.calls[0][0]).not.toHaveProperty('search');
    expect(screen.queryByText('Clear search and filters')).toBeNull();
  });

  it('keeps a selected tab when clearing filters with no matches', async () => {
    api.getCategories.mockResolvedValue([{ id: 'cat-1', name: 'Tools' }, { id: 'cat-2', name: 'Garden' }]);
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByTestId('Feed.type.sell'));
    await screen.findByText('Ready to make some room?');
    fireEvent.press(screen.getByLabelText('Filter posts'));
    fireEvent.press(await screen.findByLabelText('Tools'));
    fireEvent.press(screen.getByText('Apply'));
    await screen.findByText('No matches with these filters');
    expect(screen.queryByText('Sell an item')).toBeNull();
    fireEvent.press(screen.getByText('Clear search and filters'));
    await screen.findByText('Ready to make some room?');
    expect(api.getFeed.mock.calls.at(-1)[0].type).toBe('sell');
    expect(api.getFeed.mock.calls.at(-1)[0]).not.toHaveProperty('categoryId');
  });

  it('offers one neighborhood link to a person without connections and loads posts after joining', async () => {
    const focused = jest.spyOn(require('@react-navigation/native'), 'useIsFocused').mockReturnValue(true);
    try {
      const Screen = require('../../src/screens/FeedScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      const link = await screen.findByRole('button', { name: 'Find a neighborhood' });
      expect(api.getCommunities).toHaveBeenCalledWith({ member: true });
      expect(screen.getByText('Join a neighborhood to see posts shared only with members.')).toBeTruthy();
      fireEvent.press(link);
      expect(mockNavigation.navigate).toHaveBeenCalledWith('JoinCommunity');
      expect(api.joinCommunity).not.toHaveBeenCalled();
      focused.mockReturnValue(false);
      screen.rerender(<Screen navigation={mockNavigation} />);
      api.getCommunities.mockResolvedValue([{ id: 'new-group', isMember: true }]);
      api.getFeed.mockResolvedValue({ items: [{ id: 'ladder', title: 'Step ladder', type: 'listing', user: { id: 'sam' } }], hasMore: false });
      focused.mockReturnValue(true);
      screen.rerender(<Screen navigation={mockNavigation} />);
      expect(await screen.findByText('Step ladder')).toBeTruthy();
      expect(api.getFeed).toHaveBeenCalledTimes(2);
      expect(screen.queryByText('Find a neighborhood')).toBeNull();
    } finally {
      focused.mockRestore();
    }
  });

  it.each(['joined', 'friends', 'unknown membership', 'unknown friends'])(
    'keeps standard empty Home actions for %s', async (state) => {
      if (state === 'joined') api.getCommunities.mockResolvedValue([{ id: 'hood' }]);
      if (state === 'friends') api.getFriends.mockResolvedValue([{ id: 'sam' }]);
      if (state === 'unknown membership') api.getCommunities.mockRejectedValue(new Error('Offline'));
      if (state === 'unknown friends') api.getFriends.mockRejectedValue(new Error('Offline'));
      const Screen = require('../../src/screens/FeedScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      await screen.findByText('Every neighborhood starts somewhere.');
      await waitFor(() => expect(api.getCommunities).toHaveBeenCalledWith({ member: true }));
      if (state === 'joined') expect(api.getFriends).not.toHaveBeenCalled();
      expect(screen.queryByText('Find a neighborhood')).toBeNull();
      expect(screen.getByText('You choose who sees each post.')).toBeTruthy();
      expect(screen.getByTestId('Feed.empty.action')).toBeTruthy();
    }
  );

  it('skips connection checks for populated and filtered feeds', async () => {
    api.getFeed.mockResolvedValueOnce({ items: [{ id: 'item', type: 'listing', title: 'Ladder', user: { firstName: 'Robin' } }], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Ladder');
    fireEvent.press(screen.getByText('For sale'));
    await screen.findByText('Ready to make some room?');
    expect(api.getCommunities).not.toHaveBeenCalled();
    expect(api.getFriends).not.toHaveBeenCalled();
    expect(screen.queryByText('Find a neighborhood')).toBeNull();
  });

  it('search bar renders', async () => {
    api.getFeed.mockResolvedValue({ items: [{ id: 'item', type: 'listing', title: 'Ladder', user: { firstName: 'Robin' } }], hasMore: false });
    const FeedScreen = require('../../src/screens/FeedScreen').default;
    const { findByTestId } = render(<FeedScreen navigation={mockNavigation} />);
    await findByTestId('Feed.searchBar');
  });

  it('create button renders', async () => {
    api.getFeed.mockResolvedValue({ items: [{ id: 'item', type: 'listing', title: 'Ladder', user: { firstName: 'Robin' } }], hasMore: false });
    const FeedScreen = require('../../src/screens/FeedScreen').default;
    const { findAllByTestId } = render(<FeedScreen navigation={mockNavigation} />);
    const createBtns = await findAllByTestId('Feed.button.create');
    expect(createBtns.length).toBeGreaterThan(0);
  });

  it.each([[402, 874, 0.75], [1024, 852, 1]])('sizes a portrait listing on a %i by %i screen without cropping', async (width, height, ratio) => {
    const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width, height, scale: 2, fontScale: 1 });
    const cache = jest.spyOn(require('../../src/utils/decodedImageCache'), 'getDecodedImage')
      .mockReturnValue({ width: 336, height: 448, __expo_shared_object_id__: 9 });
    try {
      api.getFeed.mockResolvedValue({ items: [{
        id: 'fixture', type: 'listing', title: 'Light fixture', user: { id: 'neighbor', firstName: 'Sam' },
        photoUrl: 'https://test.example/light.jpg', isAvailable: true,
      }], hasMore: false });
      const Screen = require('../../src/screens/FeedScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      const frame = await screen.findByTestId('Feed.photo.fixture');
      expect(StyleSheet.flatten(frame.props.style).aspectRatio).toBeUndefined();
      const photo = within(frame).UNSAFE_getByType(ShimmerImage);
      expect(photo.props.contentFit).toBe('contain');
      const sizedFrame = photo.find(node => typeof node.type === 'string' &&
        StyleSheet.flatten(node.props.style)?.aspectRatio != null);
      expect(sizedFrame).toHaveStyle({ width: '100%', aspectRatio: ratio });
      expect(screen.getByTestId('Feed.save.fixture')).toBeTruthy();
      screen.unmount();
    } finally {
      cache.mockRestore();
      dimensions.mockRestore();
    }
  });

  it('fits the full listing photo in the Home card and opens ListingDetail on tap', async () => {
    api.getFeed.mockResolvedValue({
      items: [{
        id: 'listing-1', type: 'listing', title: 'Camera', isFree: true, pricePerDay: 0,
        condition: 'good', visibility: 'close_friends',
        user: { id: 'user-2', firstName: 'Bob', lastName: 'Smith', profilePhotoUrl: null, isVerified: false, totalTransactions: 0 },
        photoUrl: 'https://test.com/photo.jpg', createdAt: new Date().toISOString(),
      }],
      hasMore: false,
    });
    const FeedScreen = require('../../src/screens/FeedScreen').default;
    const screen = render(<FeedScreen navigation={mockNavigation} />);
    const listing = await screen.findByText('Camera');
    const photo = within(screen.getByTestId('Feed.photo.listing-1')).UNSAFE_getByType(ShimmerImage);
    expect(photo.props.contentFit).toBe('contain');
    fireEvent.press(listing);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDetail', expect.objectContaining({ id: 'listing-1' }));
  });
});

it('explains masked identities once and keeps each Town listing private', async () => {
  mockUser.isVerified = false;
  try {
    const hidden = { type: 'listing', ownerMasked: true, previewOnly: true, user: { id: null, firstName: 'Hidden' }, createdAt: new Date().toISOString() };
    api.getFeed.mockResolvedValue({ items: [
      { ...hidden, id: 'preview', title: 'Town ladder' },
      { ...hidden, id: 'another', title: 'Town rake' },
    ], hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Town ladder');
    expect(screen.queryByLabelText('Comments on Town ladder')).toBeNull();
    fireEvent.press(screen.getByLabelText('Filter posts'));
    fireEvent.press(screen.getByLabelText('Town'));
    expect(mockNavigation.navigate).not.toHaveBeenCalledWith('IdentityVerification', expect.anything());
    expect(screen.getByText('Get verified to see who’s lending in Town.')).toBeTruthy();
    expect(screen.getAllByText('Town listing · Identity hidden')).toHaveLength(2);
    expect(screen.queryByText('Hidden')).toBeNull();
    expect(screen.UNSAFE_queryAllByType(NeighborAvatar)).toHaveLength(0);
    expect(screen.queryByTestId('Feed.save.preview')).toBeNull();
    expect(api.getDiscussions).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Apply'));
    fireEvent.press(await screen.findByLabelText('Identity hidden. Get verified to see who’s sharing'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('IdentityVerification', { source: 'town_browse' });
  } finally { mockUser.isVerified = true; }
});

it('lets you swipe through the nearby requests, counts visible cards, and links to the full Wanted tab', async () => {
  const user = { id:'neighbor', firstName:'Alex' };
  const requests = [
    { id:'ask', type:'request', title:'Need a ladder', user, createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id:'other', type:'request', title:'Need a saw', user, commentCount:2 },
    { id:'third', type:'request', title:'Skates', user },
  ];
  api.getFeed.mockImplementation(async params => params.type === 'requests'
    ? { items:requests, hasMore:false }
    : { items:[{id:'item', type:'listing', title:'Drill', user}, {id:'lamp', type:'listing', title:'Lamp', user}], requests, hasMore:false });
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation}/>);
  await screen.findByText('Need a ladder');
  expect(screen.getByText('Wanted nearby')).toBeTruthy();
  const ladderArt = svgDataUri(wantedArtwork('Step ladder'));
  const firstDrawing = () => {
    const { source } = screen.getByTestId('Wanted.drawing.ask').props;
    return (Array.isArray(source) ? source[0] : source).uri;
  };
  expect(firstDrawing()).toBe(ladderArt);
  expect(screen.getByText('Alex · 1h')).toBeTruthy();
  expect(screen.getByText('Need a saw')).toBeTruthy();
  expect(screen.getByText('Skates')).toBeTruthy();
  const rail = screen.getByTestId('Feed.wantedCards').props;
  expect(rail.horizontal).toBe(true);
  expect(rail.directionalLockEnabled).toBe(true);
  expect(rail.viewabilityConfig.itemVisiblePercentThreshold).toBeGreaterThan(50);
  const list = screen.getByTestId('Feed.list').props;
  const row = list.data.find(item => item.type === 'request-summary');
  api.recordFeedEvents.mockClear();
  const visible = item => ({ item, isViewable: true });
  rail.onViewableItemsChanged({ viewableItems: requests.slice(0, 2).map(visible) });
  expect(api.recordFeedEvents).not.toHaveBeenCalled();
  list.onViewableItemsChanged({ viewableItems: [{ item: row, isViewable: true }] });
  expect(api.recordFeedEvents).toHaveBeenCalledWith([
    { id:'ask', type:'request', event:'seen' }, { id:'other', type:'request', event:'seen' },
  ]);
  rail.onViewableItemsChanged({ viewableItems: requests.slice(1).map(visible) });
  expect(api.recordFeedEvents).toHaveBeenLastCalledWith([{ id:'third', type:'request', event:'seen' }]);
  rail.onViewableItemsChanged({ viewableItems: requests.slice(0, 2).map(visible) });
  expect(api.recordFeedEvents).toHaveBeenCalledTimes(2);
  fireEvent.press(screen.getByTestId('Feed.request.third'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestDetail', { id: 'third' });
  expect(screen.getByRole('header', { name: 'Available now' })).toBeTruthy();
  expect(screen.queryByTestId('Feed.requests.carousel')).toBeNull();
  expect(screen.getByText('Drill')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('See all Wanted posts'));
  await screen.findByText('Skates');
  expect(screen.queryByText('Available now')).toBeNull();
  expect(firstDrawing()).toBe(ladderArt);
  expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({type:'requests'}));
  expect(screen.getByLabelText('Comments on Need a ladder')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Comments on Need a saw'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDiscussion', {requestId:'other'});
});

it.each([360, 390, 402, 430])('shows two cards and half a third at %i points, with a complete last stop', async width => {
  const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue({ width, height: 852, scale: 3, fontScale: 1 });
  try {
    const requests = Array.from({ length: 8 }, (_, i) => ({
      id: `ask-${i}`, type: 'request', title: `Request ${i}`, user: { firstName: 'Sam' },
    }));
    api.getFeed.mockResolvedValue({ items: [{ id: 'drill', type: 'listing', title: 'Drill' }, requests[0]], requests, hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const rail = (await screen.findByTestId('Feed.wantedCards')).props;
    const size = StyleSheet.flatten(screen.getByTestId('Feed.request.ask-0').props.style).width;
    expect(rail.data).toHaveLength(8);
    expect(rail.scrollEnabled).toBe(true);
    expect(16 + size * 2.5 + 2 * 8).toBeCloseTo(width);
    expect(rail.snapToOffsets[1]).toBeCloseTo(size + 8);
    expect(rail.snapToOffsets.at(-1)).toBeCloseTo(16 * 2 + size * 8 + 7 * 8 - width);
    expect(screen.getByTestId('Feed.request.ask-7')).toBeTruthy();
    expect(screen.getAllByRole('header', { name: 'Available now' })).toHaveLength(1);
  } finally { dimensions.mockRestore(); }
});

it('starts a refreshed Wanted row without counting the previous swipe position', async () => {
  const requests = ['Ladder', 'Lantern', 'Skates'].map(title => ({ id: title, title, type: 'request' }));
  api.getFeed.mockResolvedValue({ items: [{ id: 'item', type: 'listing', title: 'Drill' }], requests, hasMore: false });
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Ladder');
  const row = () => screen.getByTestId('Feed.list').props.data.find(item => item.type === 'request-summary');
  const seeRow = () => screen.getByTestId('Feed.list').props.onViewableItemsChanged({ viewableItems: [{ item: row(), isViewable: true }] });
  const seeCard = item => screen.getByTestId('Feed.wantedCards').props.onViewableItemsChanged({ viewableItems: [{ item, isViewable: true }] });
  const previous = row().id;
  seeRow();
  seeCard(requests[2]);
  await act(async () => fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh'));
  await waitFor(() => expect(row().id).not.toBe(previous));
  api.recordFeedEvents.mockClear();
  seeRow();
  expect(api.recordFeedEvents).not.toHaveBeenCalled();
  seeCard(requests[0]);
  expect(api.recordFeedEvents).toHaveBeenCalledWith([{ id: 'Ladder', type: 'request', event: 'seen' }]);
});

it('keeps two requests side by side when there is no third card', async () => {
  const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
  try {
    api.getFeed.mockResolvedValue({ items: [{ id: 'item', type: 'listing', title: 'Drill' }], requests: [
      { id: 'first', type: 'request', title: 'Maid' }, { id: 'second', type: 'request', title: 'Step ladder' },
    ] });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    expect(await screen.findByTestId('Feed.wantedCards')).toHaveStyle({ flexDirection: 'row' });
    expect(screen.getByTestId('Feed.request.second')).toHaveStyle({ flex: 1 });
  } finally { dimensions.mockRestore(); }
});

it.each([
  [320, 1.6, true],
  [820, 1, false],
])('keeps Wanted readable at %i points and protects hidden requests past the first two', async (width, fontScale, scrollable) => {
  const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue({ width, height: 844, scale: 2, fontScale });
  try {
    const requests = [
      { id: 'first', type: 'request', title: 'Drill' },
      { id: 'second', type: 'request', title: 'Skates' },
      { id: 'third', type: 'request', title: 'Garden hose', ownerMasked: true, user: { firstName: 'Secret' } },
    ];
    api.getFeed.mockResolvedValue({ items: [{ id: 'item', type: 'listing', title: 'Lantern' }], requests, hasMore: false });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const rail = (await screen.findByTestId('Feed.wantedCards')).props;
    expect(rail.scrollEnabled).toBe(scrollable);
    const third = screen.getByTestId('Feed.request.third');
    expect(StyleSheet.flatten(third.props.style).width).toBeGreaterThanOrEqual(128 * fontScale);
    expect(third.props.accessibilityValue.text).toBe('Identity hidden');
    expect(screen.queryByText(/Secret/)).toBeNull();
    expect(screen.getAllByLabelText('Identity hidden. Get verified to see who’s sharing')).toHaveLength(1);
    if (!scrollable) {
      api.recordFeedEvents.mockClear();
      rail.onViewableItemsChanged({ viewableItems: requests.map(item => ({ item, isViewable: true })) });
      expect(api.recordFeedEvents).toHaveBeenCalledWith(requests.map(({ id }) => ({ id, type: 'request', event: 'seen' })));
    }
  } finally { dimensions.mockRestore(); }
});

it('stacks Wanted cards for large text and preserves the privacy of a masked second request', async () => {
  const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1.6 });
  try {
    api.getFeed.mockResolvedValue({ items:[{ id:'listing', type:'listing', title:'Books' }], requests:[
      { id:'first', type:'request', title:'Maid', user:{ firstName:'Sam' } },
      { id:'second', type:'request', title:'Step ladder', previewOnly:true, user:{ firstName:'Private' } },
    ] });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation}/>);
    expect(await screen.findByTestId('Feed.wantedCards')).toHaveStyle({ flexDirection: 'column' });
    expect(screen.getByTestId('Feed.request.second').props.accessibilityValue.text).toBe('Identity hidden');
    expect(screen.queryByText(/Private/)).toBeNull();
    expect(screen.getAllByLabelText('Identity hidden. Get verified to see who’s sharing')).toHaveLength(1);
  } finally { dimensions.mockRestore(); }
});

it('keeps reserved and borrowed items out of Available nearby even on an older server', async () => {
 const user={id:'neighbor',firstName:'Alex'};
 api.getFeed.mockResolvedValue({items:[
  {id:'available',type:'listing',title:'Available drill',user,isAvailable:true},
  {id:'reserved',type:'listing',title:'Reserved ladder',user,availabilityStatus:'reserved'},
  {id:'borrowed',type:'listing',title:'Borrowed saw',user,isBorrowed:true},
  {id:'paused',type:'listing',title:'Paused mower',user,isAvailable:false},
 ],requests:[],hasMore:false});
 const Screen=require('../../src/screens/FeedScreen').default;
 const screen=render(<Screen navigation={mockNavigation}/>);
 await screen.findByText('Available drill');
 for(const title of ['Reserved ladder','Borrowed saw','Paused mower']) expect(screen.queryByText(title)).toBeNull();
});

it('aligns ribbon cards with photos and long text with cards that have neither', async () => {
 const user={id:'neighbor',firstName:'Alex'};
 api.getFeed.mockResolvedValue({items:[],requests:[
  {id:'photo',type:'request',title:'A long item request title that should wrap',description:'A long description stays in the detail page',photoUrl:'https://test.example/photo.jpg',user},
  {id:'plain',type:'request',title:'Ladder',user},
 ],hasMore:false});
 const Screen=require('../../src/screens/FeedScreen').default;
 const screen=render(<Screen navigation={mockNavigation}/>);
 const photo=await screen.findByTestId('Feed.ribbon.card.photo');
 expect(screen.queryByText('Available now')).toBeNull();
 const plain=screen.getByTestId('Feed.ribbon.card.plain');
 expect(within(screen.getByTestId('Feed.request.photo')).UNSAFE_getByType(ShimmerImage).props.contentFit).toBe('contain');
 const {StyleSheet}=require('react-native');
 expect(StyleSheet.flatten(photo.props.style).height).toBe(StyleSheet.flatten(plain.props.style).height);
 fireEvent.press(screen.getByTestId('Feed.request.photo'));
 expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestDetail',{id:'photo'});
 fireEvent.press(screen.getByLabelText('Comments on Ladder'));
 expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDiscussion',{requestId:'plain'});
 fireEvent.press(screen.getByLabelText('View wanted post: Ladder'));
 expect(mockNavigation.navigate).toHaveBeenLastCalledWith('RequestDetail',{id:'plain'});
});

it('shows one specific request action and opens its queue directly', async () => {
 api.getTransactions.mockResolvedValueOnce([{id:'pending',status:'pending',lender:{id:mockUser.id},listing:{id:'ladder',title:'Ladder'}}]);
 api.getFeed.mockResolvedValue({items:[{id:'item',type:'listing',title:'Drill',user:{firstName:'Sam'}}],requests:[{id:'ask',type:'request',title:'Need a ladder',user:{firstName:'Alex'}}],hasMore:false});
 const Screen=require('../../src/screens/FeedScreen').default;
 const screen=render(<Screen navigation={mockNavigation}/>);
 await screen.findByText('Someone wants Ladder');
 expect(screen.getByText('Review request')).toBeTruthy();
 expect(screen.getByTestId('Feed.list').props.data[0].type).toBe('feed-banners');
 fireEvent.press(screen.getByText('Review request'));
 expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestQueue', { listingId: 'ladder' });
});

it('omits the exchange card when a borrow has ended and hides unread and setup banners', async () => {
 api.getTransactions.mockResolvedValue([{ id:'borrow',status:'completed',isBorrower:true,listing:{title:'Ladder'} }]);
 api.getNotifications.mockResolvedValue({ notifications:[],unreadCount:4 });
 api.getCommunities.mockResolvedValue([]);
 const Screen=require('../../src/screens/FeedScreen').default;
 const screen=render(<Screen navigation={mockNavigation}/>);
 await screen.findByText('Every neighborhood starts somewhere.');
 expect(screen.queryByTestId('Feed.exchanges')).toBeNull();
 expect(screen.queryByTestId('Feed.exchanges.overview')).toBeNull();
 expect(screen.queryByText('4 unread notifications')).toBeNull();
 expect(screen.queryByText('Join a nearby neighborhood')).toBeNull();
 expect(api.getNotifications).not.toHaveBeenCalled();
});

it('shows only the most urgent item action, without stacked unread banners', async () => {
 const overdue = new Date(Date.now() - 7 * 86400000).toISOString();
 api.getTransactions.mockResolvedValue([
  { id:'return',status:'picked_up',isBorrower:true,endDate:overdue,listing:{id:'ladder',title:'Ladder'} },
  { id:'pending',status:'pending',isBorrower:false,lender:{id:mockUser.id},listing:{id:'drill',title:'Drill'} },
  { id:'sold',status:'picked_up',isBorrower:true,listingType:'sell',endDate:overdue,listing:{id:'bike'} },
  { id:'done',status:'returned',isBorrower:true,endDate:overdue,listing:{id:'rake'} },
 ]);
 api.getNotifications.mockResolvedValue({ notifications:[],unreadCount:2 });
 const Screen=require('../../src/screens/FeedScreen').default;
 const screen=render(<Screen navigation={mockNavigation}/>);
 await screen.findByText('Ladder overdue');
 expect(screen.queryByText('2 unread notifications')).toBeNull();
 expect(screen.queryByText('Someone wants Drill')).toBeNull();
 expect(screen.getAllByTestId('Feed.exchanges')).toHaveLength(1);
 fireEvent.press(screen.getByText('View details'));
 expect(mockNavigation.navigate).toHaveBeenCalledWith('TransactionDetail', { id: 'return' });
 fireEvent.press(screen.getByRole('button', { name: 'View all 2 active exchanges' }));
 expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Exchanges');
});

it('shows only a dispute requiring this person’s response and opens it directly', async () => {
 api.getDisputes.mockResolvedValueOnce([
  { id:'dispute-1',status:'awaitingResponse',respondent:{id:mockUser.id},listing:{title:'Ladder'} },
  { id:'dispute-2',status:'underReview' },
 ]);
 const Screen=require('../../src/screens/FeedScreen').default;
 const screen=render(<Screen navigation={mockNavigation}/>);
 fireEvent.press(await screen.findByText('Review an issue with Ladder'));
 expect(mockNavigation.navigate).toHaveBeenCalledWith('DisputeDetail', { id: 'dispute-1' });
});

it('shows your own open requests in Wanted only and opens them without counting self engagement', async () => {
  const own = { id: mockUser.id, firstName: 'Me' }, neighbor = { id: 'neighbor', firstName: 'Sam' };
  api.getFeed.mockImplementation(async ({ type }) => ({
    items: type === 'requests' ? [
      { id: 'own-request', type: 'request', title: 'My request', user: own },
      { id: 'expired', type: 'request', title: 'Expired request', user: own, isExpired: true },
      { id: 'closed', type: 'request', title: 'Closed request', isOwner: true, status: 'closed' },
      { id: 'own-listing', type: 'listing', title: 'My item', owner: own },
      { id: 'their-request', type: 'request', title: 'Need a garden rake', user: neighbor },
    ] : [
      { id: 'own-listing', type: 'listing', title: 'My item', owner: own },
      { id: 'their-listing', type: 'listing', title: 'Neighbor item', user: neighbor },
    ],
    requests: [{ id: 'own-request', type: 'request', title: 'My request', user: own }], hasMore: false,
  }));
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Neighbor item');
  expect(screen.queryByText('My item')).toBeNull();
  expect(screen.queryByText('My request')).toBeNull();
  expect(screen.queryByText('Wanted nearby')).toBeNull();
  fireEvent.press(screen.getByTestId('Feed.type.requests'));
  await screen.findByText('Need a garden rake');
  expect(screen.getByText('My request')).toBeTruthy();
  expect(screen.getAllByText('Your post')).toHaveLength(1);
  expect(screen.queryByText('Expired request')).toBeNull();
  expect(screen.queryByText('Closed request')).toBeNull();
  expect(screen.queryByText('My item')).toBeNull();
  api.recordFeedEvents.mockClear();
  const list = screen.getByTestId('Feed.list');
  list.props.onViewableItemsChanged({ viewableItems: list.props.data.map(item => ({ item, isViewable: true })) });
  fireEvent.press(screen.getByTestId('Feed.request.own-request'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestDetail', { id: 'own-request' });
  expect(api.recordFeedEvents).toHaveBeenCalledTimes(1);
  expect(api.recordFeedEvents).toHaveBeenCalledWith([{ id: 'their-request', type: 'request', event: 'seen' }]);
});

it.each([
  ['giveaway', 'giveaway', 'AirPods', { isOwner: true }],
  ['listings', 'lend', 'My ladder', { owner: { id: mockUser.id } }],
  ['sell', 'sell', 'My stroller', { user: mockUser }],
])('shows an available owner listing only in its matching %s tab, without self-save or engagement', async (tab, listingType, title, owner) => {
  const mine = { id: 'mine', type: 'listing', listingType, title, isFree: true, ...owner };
  const neighbor = { id: 'other', type: 'listing', listingType, title: 'Neighbor item', user: { id: 'other-user', firstName: 'Sam' } };
  api.getFeed.mockResolvedValue({ items: [mine, neighbor,
    { ...mine, id: 'different', title: 'Other listing type', listingType: listingType === 'lend' ? 'giveaway' : 'lend' },
    { ...mine, id: 'paused', title: 'Paused', status: 'paused' },
    { ...mine, id: 'unavailable', title: 'In use', isAvailable: false },
    { ...mine, id: 'reserved', title: 'Reserved', availabilityStatus: 'reserved' },
    { ...mine, id: 'private', title: 'Private offer', visibility: ['private'] },
    { ...mine, id: 'review', title: 'Needs review', sharingReviewRequired: true },
    { ...mine, id: 'preview', title: 'Preview only', previewOnly: true },
  ], hasMore: false });
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Neighbor item');
  expect(screen.queryByText(title)).toBeNull();
  fireEvent.press(screen.getByTestId(`Feed.type.${tab}`));
  await screen.findByText(title);
  expect(screen.getAllByText('Your post')).toHaveLength(1);
  expect(screen.queryByTestId('Feed.save.mine')).toBeNull();
  expect(screen.getByTestId('Feed.save.other')).toBeTruthy();
  const list = screen.getByTestId('Feed.list');
  expect(list.props.data.map(item => item.id)).toEqual(['mine', 'other']);
  api.recordFeedEvents.mockClear();
  list.props.onViewableItemsChanged({ viewableItems: list.props.data.map(item => ({ item, isViewable: true })) });
  fireEvent.press(screen.getByText(title));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDetail', { id: 'mine' });
  expect(api.recordFeedEvents).toHaveBeenCalledTimes(1);
  expect(api.recordFeedEvents).toHaveBeenCalledWith([{ id: 'other', type: 'listing', event: 'seen' }]);
});

it('refreshes Giveaways after posting and removing AirPods without clearing a search or resetting All', async () => {
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByTestId('Feed.type.giveaway');
  api.getFeed.mockClear();
  await act(async () => { notifyListingChanged({}, 'giveaway'); });
  expect(api.getFeed).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId('Feed.type.giveaway'));
  await screen.findByText('Have something to pass along?');
  fireEvent.changeText(screen.getByPlaceholderText('What do you need?'), 'AirPods');
  await screen.findByText('No matches for “AirPods”');
  const previousSession = api.getFeed.mock.calls.at(-1)[0].session;
  api.getFeed.mockClear();
  await act(async () => { notifyListingChanged({}, 'lend'); notifyWantedChanged(); });
  expect(api.getFeed).not.toHaveBeenCalled();
  api.getFeed.mockResolvedValueOnce({ items: [
    { id: 'airpods', type: 'listing', title: 'AirPods', isOwner: true, listingType: 'giveaway', status: 'active' },
  ], hasMore: false });
  await act(async () => { notifyListingChanged({ id: 'airpods' }, 'giveaway'); });
  await screen.findByText('AirPods');
  expect(screen.getByText('Free to keep')).toBeTruthy();
  expect(api.getFeed).toHaveBeenCalledTimes(1);
  expect(api.getFeed).toHaveBeenCalledWith(expect.objectContaining({ type: 'giveaway', search: 'AirPods', page: 1 }));
  expect(api.getFeed.mock.calls[0][0].session).not.toBe(previousSession);
  await act(async () => { notifyListingChanged({ success: true }); });
  await screen.findByText('No matches for “AirPods”');
  expect(screen.queryByText('AirPods')).toBeNull();
});

it('refreshes only Wanted after a local post change and keeps the current search', async () => {
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByTestId('Feed.type.requests');
  api.getFeed.mockClear();
  await act(async () => { notifyWantedChanged(); });
  expect(api.getFeed).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId('Feed.type.requests'));
  await screen.findByText('Need something?');
  fireEvent.changeText(screen.getByPlaceholderText('What do you need?'), 'garden');
  await screen.findByText('No matches for “garden”');
  const previousSession = api.getFeed.mock.calls.at(-1)[0].session;
  api.getFeed.mockClear();
  api.getFeed.mockResolvedValueOnce({ items: [
    { id: 'new', type: 'request', requestType: 'service', title: 'Garden help', isOwner: true, status: 'open' },
  ], hasMore: false });
  await act(async () => { notifyWantedChanged(); });
  await screen.findByText('Garden help');
  expect(screen.getByText('Your post')).toBeTruthy();
  expect(api.getFeed).toHaveBeenCalledTimes(1);
  expect(api.getFeed).toHaveBeenCalledWith(expect.objectContaining({ type: 'requests', search: 'garden', page: 1 }));
  expect(api.getFeed.mock.calls[0][0].session).not.toBe(previousSession);
  await act(async () => { notifyWantedChanged(); });
  await screen.findByText('No matches for “garden”');
  expect(screen.queryByText('Garden help')).toBeNull();
});

it('keeps an actionable reminder visible when all returned posts belong to you', async () => {
  api.getFeed.mockResolvedValue({ items: [{ id: 'mine', type: 'listing', title: 'My item', user: mockUser }], hasMore: false });
  api.getTransactions.mockResolvedValueOnce([{id:'pending',status:'pending',isBorrower:false,listing:{id:'ladder',title:'Ladder'}}]);
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Someone wants Ladder');
  expect(screen.queryByText('My item')).toBeNull();
  expect(screen.queryByText('Wanted nearby')).toBeNull();
  expect(screen.getByText('Every neighborhood starts somewhere.')).toBeTruthy();
});

it('retains posts through hidden pages and stops loading at the real end', async () => {
  const item = id => ({ id, type: 'listing', title: id, user: { id: 'neighbor', firstName: 'Sam' } });
  let finish;
  api.getFeed.mockImplementation(({ page }) => {
    if (page === 1) return Promise.resolve({ items: [item('First item')], hasMore: true });
    if (page === 2) return new Promise(resolve => { finish = resolve; });
    return Promise.resolve({ items: [item('Last item')], page: 4, hasMore: false });
  });
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('First item');
  act(() => {
    fireEvent(screen.getByTestId('Feed.list'), 'endReached');
    fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  });
  expect(api.getFeed.mock.calls.filter(([params]) => params.page === 2)).toHaveLength(1);
  expect(screen.getByText('First item')).toBeTruthy();
  await act(async () => finish({ items: [], hasMore: true }));
  await screen.findByText('Last item');
  expect(screen.getByText('First item')).toBeTruthy();
  expect(screen.getByText('You’re all caught up')).toBeTruthy();
  const count = api.getFeed.mock.calls.length;
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  expect(api.getFeed).toHaveBeenCalledTimes(count);
});

it('lets pull-to-refresh settle naturally while filters and Back to top still reset the list', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
  api.getFeed.mockResolvedValue({ items: [{ id: 'one', type: 'listing', title: 'One item', user: { firstName: 'Sam' } }], hasMore: false });
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('One item');
  scroll.mockClear();
  fireEvent.press(screen.getByLabelText('Back to top'));
  expect(scroll).toHaveBeenCalledWith({ offset: 0, animated: true });
  scroll.mockClear();
  await act(async () => fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh'));
  expect(scroll).not.toHaveBeenCalled();
  expect(screen.getByText('One item')).toBeTruthy();
  fireEvent.press(screen.getByTestId('Feed.type.sell'));
  await waitFor(() => expect(scroll).toHaveBeenCalledWith({ offset: 0, animated: false }));
  scroll.mockRestore();
});

it.each(['success', 'failure'])('keeps native refresh in control through a delayed %s', async outcome => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
  api.getFeed.mockResolvedValueOnce({ items: [{ id: 'one', type: 'listing', title: 'One item', user: { firstName: 'Sam' } }], hasMore: false });
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('One item');
  fireEvent(screen.getByTestId('Feed.header'), 'layout', { nativeEvent: { layout: { height: 210 } } });
  expect(screen.UNSAFE_getByType(RefreshControl).props.progressViewOffset).toBe(210);
  let finish, fail;
  api.getFeed.mockImplementationOnce(() => new Promise((resolve, reject) => { finish = resolve; fail = reject; }));
  scroll.mockClear();
  fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh');
  expect(screen.UNSAFE_getByType(RefreshControl).props.refreshing).toBe(true);
  if (Platform.OS === 'ios') expect(screen.getByLabelText('Refreshing').props.accessibilityState.busy).toBe(true);
  else expect(screen.queryByLabelText('Refreshing')).toBeNull();
  expect(screen.getByText('One item')).toBeTruthy();
  expect(scroll).not.toHaveBeenCalled();
  await act(async () => outcome === 'success'
    ? finish({ items: [{ id: 'two', type: 'listing', title: 'New item', user: { firstName: 'Sam' } }], hasMore: false })
    : fail(new Error('offline')));
  expect(screen.UNSAFE_getByType(RefreshControl).props.refreshing).toBe(Platform.OS === 'ios');
  await waitFor(() => expect(screen.UNSAFE_getByType(RefreshControl).props.refreshing).toBe(false), { timeout: 2500 });
  expect(screen.queryByLabelText('Refreshing')).toBeNull();
  expect(screen.getByText(outcome === 'success' ? 'New item' : 'One item')).toBeTruthy();
  expect(scroll).not.toHaveBeenCalled();
  scroll.mockRestore();
});

it('does not expand and collapse the empty feed ribbon during refresh', async () => {
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Every neighborhood starts somewhere.');
  let finish;
  api.getFeed.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh');
  expect(screen.getByTestId('Feed.searchBar')).toBeTruthy();
  expect(screen.getByTestId('Feed.typeRibbon')).toBeTruthy();
  expect(screen.getByText('Every neighborhood starts somewhere.')).toBeTruthy();
  expect(screen.queryByLabelText('Loading items')).toBeNull();
  await act(async () => finish({ items: [], hasMore: false }));
  expect(screen.getByTestId('Feed.searchBar')).toBeTruthy();
  expect(screen.getByText('Every neighborhood starts somewhere.')).toBeTruthy();
});

it('keeps loaded pages, request cards, ranking session, and scroll position when returning from a post', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
  const interact = jest.spyOn(idleTasks, 'runWhenIdle').mockImplementation(callback => {
    callback();
    return { cancel: jest.fn() };
  });
  const item = id => ({ id, type: 'listing', title: id, user: { id: 'neighbor', firstName: 'Sam' } });
  const request = { id: 'request', type: 'request', title: 'Need a drill', user: { id: 'neighbor', firstName: 'Sam' } };
  api.getFeed.mockImplementation(({ page }) => Promise.resolve({
    items: page === 1 ? [item('First'), item('Second')] : page === 2 ? [item('Third')] : [item('Fourth')],
    requests: page === 1 ? [request] : [], hasMore: page < 3,
  }));
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('First');
  const session = api.getFeed.mock.calls[0][0].session;
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  await screen.findByText('Third');
  const beforeReturn = api.getFeed.mock.calls.length;
  const statusCalls = api.getTransactions.mock.calls.length;
  const returnToHome = mockNavigation.addListener.mock.calls.filter(([event]) => event === 'focus').at(-1)[1];
  scroll.mockClear();
  await act(async () => returnToHome());
  expect(api.getFeed).toHaveBeenCalledTimes(beforeReturn);
  expect(api.getTransactions.mock.calls.length).toBeGreaterThan(statusCalls);
  expect(scroll).not.toHaveBeenCalled();
  expect(screen.getByTestId('Feed.list').props.data.filter(item => item.type === 'listing').map(item => item.id)).toEqual(['First', 'Second', 'Third']);
  expect(screen.getByText('Need a drill')).toBeTruthy();
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  await screen.findByText('Fourth');
  expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({ page: 3, session }));
  scroll.mockRestore();
  interact.mockRestore();
});

it('starts the refreshed feed at the top without anchoring to the previous first post', async () => {
  const item = id => ({ id, type: 'listing', title: id, user: { id: 'neighbor', firstName: 'Sam' } });
  api.getFeed.mockResolvedValueOnce({ items: [item('First'), item('Second')], hasMore: true })
    .mockResolvedValueOnce({ items: [item('Third')], hasMore: false })
    .mockResolvedValueOnce({ items: [item('Second'), item('New'), item('First')], hasMore: true })
    .mockResolvedValue({ items: [item('Third')], hasMore: false });
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('First');
  const originalSession = api.getFeed.mock.calls[0][0].session;
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  await screen.findByText('Third');
  // Native anchoring would scroll down two rows to keep First in view.
  expect(screen.getByTestId('Feed.list').props.maintainVisibleContentPosition).toBeUndefined();
  fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh');
  await screen.findByText('New');
  expect(screen.getByTestId('Feed.list').props.maintainVisibleContentPosition).toBeUndefined();
  const refreshedSession = api.getFeed.mock.calls.at(-1)[0].session;
  expect(refreshedSession).not.toBe(originalSession);
  expect(screen.getByTestId('Feed.list').props.data.filter(item => item.type === 'listing').map(item => item.id)).toEqual(['Second', 'New', 'First']);
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  await screen.findByText('Third');
  expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, session: refreshedSession }));
});

it('keeps loaded posts and offers retry when loading the next page fails', async () => {
  api.getFeed.mockResolvedValueOnce({ items: [{ id: 'one', type: 'listing', title: 'One item', user: { firstName: 'Sam' } }], hasMore: true })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ items: [{ id: 'two', type: 'listing', title: 'Two items', user: { firstName: 'Sam' } }], hasMore: false });
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('One item');
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  await screen.findByText('Couldn’t load more posts.');
  expect(screen.getByText('One item')).toBeTruthy();
  fireEvent.press(screen.getByText('Try again'));
  await screen.findByText('Two items');
  expect(screen.getByText('One item')).toBeTruthy();
});

it('starts a fresh session when the saved feed expires while loading more', async () => {
  const item = title => ({ id: title, type: 'listing', title, user: { firstName: 'Sam' } });
  api.getFeed.mockResolvedValueOnce({ items: [item('Earlier post')], hasMore: true })
    .mockRejectedValueOnce(Object.assign(new Error('Refresh the feed to continue.'), { status: 409 }))
    .mockResolvedValue({ items: [item('Latest post')], hasMore: false });
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Earlier post');
  const originalSession = api.getFeed.mock.calls[0][0].session;
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  await screen.findByText('Refresh to see the latest posts.');
  expect(screen.getByText('Earlier post')).toBeTruthy();
  fireEvent.press(screen.getByText('Refresh posts'));
  await screen.findByText('Latest post');
  expect(screen.queryByText('Earlier post')).toBeNull();
  expect(api.getFeed.mock.calls.at(-1)[0]).toEqual(expect.objectContaining({ page: 1 }));
  expect(api.getFeed.mock.calls.at(-1)[0].session).not.toBe(originalSession);
});

it('Browse items opens the default All feed on first mount', async () => {
  const Screen = require('../../src/screens/FeedScreen').default;
  render(<Screen navigation={mockNavigation} route={{ params: { browseItems: 'first' } }} />);
  await waitFor(() => expect(api.getFeed).toHaveBeenCalled());
  expect(api.getFeed.mock.calls.every(([params]) => params.type === undefined)).toBe(true);
});

it('a new Browse items request clears Wanted and search, without resetting ordinary returns', async () => {
  api.getFeed.mockImplementation(async ({type}) => ({ items: [{ id:'item',type:type==='requests'?'request':'listing',title:type==='requests'?'Need a ladder':'Ladder',user:{id:'neighbor',firstName:'Sam'} }],hasMore:false }));
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen=render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Ladder');
  fireEvent.press(screen.getByTestId('Feed.type.requests'));
  await waitFor(()=>expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({type:'requests'})));
  fireEvent.changeText(screen.getByTestId('Feed.searchBar'),'saw');
  const route={params:{browseItems:'from-my-requests'}};
  screen.rerender(<Screen navigation={mockNavigation} route={route}/>);
  await waitFor(()=>expect(api.getFeed.mock.calls.at(-1)[0]).not.toHaveProperty('type'));
  expect(api.getFeed.mock.calls.at(-1)[0]).not.toHaveProperty('search');
  expect(screen.getByTestId('Feed.type.all').props.accessibilityState.selected).toBe(true);
  fireEvent.press(screen.getByTestId('Feed.type.giveaway'));
  await waitFor(()=>expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({type:'giveaway'})));
  screen.rerender(<Screen navigation={mockNavigation} route={route}/>);
  expect(screen.getByTestId('Feed.type.giveaway').props.accessibilityState.selected).toBe(true);
  screen.rerender(<Screen navigation={mockNavigation} route={{params:{browseItems:'another-visit'}}}/>);
  await waitFor(()=>expect(api.getFeed.mock.calls.at(-1)[0]).not.toHaveProperty('type'));
});

it('Browse items supersedes a slow initial feed without leaving it loading', async () => {
  let finishOld;
  api.getFeed.mockImplementationOnce(() => new Promise(resolve => { finishOld=resolve; }))
    .mockResolvedValue({items:[{id:'fresh',type:'listing',title:'Available drill',user:{firstName:'Sam'}}],hasMore:false});
  const Screen=require('../../src/screens/FeedScreen').default;
  const screen=render(<Screen navigation={mockNavigation}/>);
  screen.rerender(<Screen navigation={mockNavigation} route={{params:{browseItems:'new-intent'}}}/>);
  await screen.findByText('Available drill');
  await act(async()=>finishOld({items:[{id:'old',type:'request',title:'Old wanted post',user:{firstName:'Sam'}}],hasMore:false}));
  expect(screen.queryByText('Old wanted post')).toBeNull();
  expect(screen.getByText('Available drill')).toBeTruthy();
});

it('opens neighborhood items directly with a visible, removable scope', async () => {
 const Screen=require('../../src/screens/FeedScreen').default;
 const selection={id:'hood-1',name:'Maple Grove',requestId:'open-1'};
 const markSeen=jest.fn();
 const screen=render(<FeedSeenContext.Provider value={markSeen}><Screen navigation={mockNavigation} route={{params:{neighborhoodItems:selection}}}/></FeedSeenContext.Provider>);
 await screen.findByText('Maple Grove');
 expect(api.getFeed.mock.calls.every(([p])=>p.communityId==='hood-1')).toBe(true);
 expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({communityId:'hood-1',type:'listings,giveaway,sell',visibility:'neighborhood'}));
 expect(screen.getByLabelText('All items').props.accessibilityState.selected).toBe(true);
 expect(markSeen).not.toHaveBeenCalled();
 fireEvent.press(screen.getByLabelText('Clear neighborhood filter'));
 await waitFor(()=>expect(api.getFeed.mock.calls.at(-1)[0].communityId).toBeUndefined());
 expect(api.getFeed.mock.calls.at(-1)[0].visibility).toBeUndefined();
 expect(screen.queryByText('Maple Grove')).toBeNull();
});

it('clears old Wanted and search selections when the neighborhood shortcut is used', async () => {
 api.getFeed.mockResolvedValue({items:[{id:'item',type:'listing',title:'Drill',user:{firstName:'Sam'}}],hasMore:false});
 const Screen=require('../../src/screens/FeedScreen').default;
 const screen=render(<Screen navigation={mockNavigation}/>);
 await screen.findByText('Drill');
 fireEvent.press(screen.getByTestId('Feed.type.requests'));
 fireEvent.changeText(screen.getByPlaceholderText('What do you need?'),'ladder');
 const route={params:{neighborhoodItems:{id:'hood-1',name:'Maple Grove',requestId:'open-1'}}};
 screen.rerender(<Screen navigation={mockNavigation} route={route}/>);
 await waitFor(()=>expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({communityId:'hood-1',type:'listings,giveaway,sell'})));
 expect(api.getFeed.mock.calls.at(-1)[0].search).toBeUndefined();
 expect(screen.getByPlaceholderText('What do you need?').props.value).toBe('');
 fireEvent.press(screen.getByTestId('Feed.type.giveaway'));
 await waitFor(()=>expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({type:'giveaway',communityId:'hood-1'})));
 screen.rerender(<Screen navigation={mockNavigation} route={route}/>);
 expect(screen.getByTestId('Feed.type.giveaway').props.accessibilityState.selected).toBe(true);
 screen.rerender(<Screen navigation={mockNavigation} route={{params:{neighborhoodItems:{id:'hood-2',name:'Oak Lane',requestId:'open-2'}}}}/>);
 await waitFor(()=>expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({communityId:'hood-2',type:'listings,giveaway,sell'})));
 await screen.findByText('Oak Lane');
});

it('returns to the full feed when Browse items is used after a neighborhood shortcut',async()=>{
 const Screen=require('../../src/screens/FeedScreen').default;
 const neighborhoodItems={id:'hood-1',name:'Maple Grove',requestId:'open-1'};
 const screen=render(<Screen navigation={mockNavigation} route={{params:{neighborhoodItems}}}/>);
 await screen.findByText('Maple Grove');
 screen.rerender(<Screen navigation={mockNavigation} route={{params:{neighborhoodItems,browseItems:'browse-2'}}}/>);
 await waitFor(()=>expect(api.getFeed.mock.calls.at(-1)[0].communityId).toBeUndefined());
 expect(api.getFeed.mock.calls.at(-1)[0].type).toBeUndefined();
 expect(screen.queryByText('Maple Grove')).toBeNull();
});

it.each([
  [844, ['request-summary', 'listing']],
  [640, ['listing', 'request-summary']],
])('keeps an item in reach on a %i point screen and hides masked Wanted profiles', async (height, order) => {
  const dimensions = jest.spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue({ width: 390, height, scale: 3, fontScale: 1 });
  try {
    api.getFeed.mockResolvedValue({
      items: [{ id:'item', type:'listing', title:'Drill', user:{firstName:'Jamie'} }],
      requests: [{ id:'ask', type:'request', title:'Need a ladder', ownerMasked:true, previewOnly:true,
        user:{firstName:'Secret', profilePhotoUrl:'https://test.example/secret.jpg'} }],
      hasMore:false,
    });
    const Screen = require('../../src/screens/FeedScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Drill');
    expect(screen.getByTestId('Feed.list').props.data.map(row => row.type)).toEqual(order);
    expect(!!screen.queryByText('Available now')).toBe(height === 844);
    expect(screen.queryByText('Secret')).toBeNull();
    expect(screen.UNSAFE_queryAllByType(ShimmerImage).map(image => image.props.source?.uri)).not.toContain('https://test.example/secret.jpg');
    expect(screen.getByText('Identity hidden')).toBeTruthy();
    expect(screen.queryByLabelText('See all Wanted posts')).toBeNull();
    expect(screen.getAllByLabelText('Identity hidden. Get verified to see who’s sharing')).toHaveLength(1);
  } finally { dimensions.mockRestore(); }
});

it('clears old listings, requests and paging when changing to Wanted offline', async () => {
  const user = { firstName:'Sam' };
  api.getFeed.mockResolvedValueOnce({
    items:[{ id:'old', type:'listing', title:'Old drill', user }],
    requests:[{ id:'ask', type:'request', title:'Old request', user }], hasMore:true,
  }).mockRejectedValueOnce(new Error('offline'));
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation}/>);
  await screen.findByText('Old drill');
  fireEvent.press(screen.getByTestId('Feed.type.requests'));
  await screen.findByText('Couldn’t load Wanted');
  expect(screen.queryByText('Old drill')).toBeNull();
  expect(screen.queryByText('Old request')).toBeNull();
  expect(screen.queryByText('You’re all caught up')).toBeNull();
  expect(screen.queryByText('Load more posts')).toBeNull();
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  expect(api.getFeed).toHaveBeenCalledTimes(2);
  fireEvent.press(screen.getByText('Try again'));
  await screen.findByText('Need something?');
  expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({type:'requests', page:1}));
});

it('drops a late page during the search debounce, and retries the new query', async () => {
  const item = { id:'old', type:'listing', title:'Old drill', user:{firstName:'Sam'} };
  let finish;
  api.getFeed.mockResolvedValueOnce({ items:[item], hasMore:true })
    .mockImplementationOnce(() => new Promise(resolve => { finish=resolve; }))
    .mockRejectedValueOnce(new Error('offline'));
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation}/>);
  await screen.findByText('Old drill');
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  fireEvent.changeText(screen.getByPlaceholderText('What do you need?'), 'chairs');
  await act(async () => finish({items:[{...item, id:'late', title:'Late drill'}], hasMore:false}));
  expect(screen.queryByText('Old drill')).toBeNull();
  expect(screen.queryByText('Late drill')).toBeNull();
  fireEvent.press(await screen.findByText('Try again'));
  await screen.findByText('No matches for “chairs”');
  expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({search:'chairs', page:1}));
});

it('retains a matching paginated feed offline but retries a refresh from page one', async () => {
  const row = title => ({ id:title, type:'listing', title, user:{firstName:'Sam'} });
  api.getFeed.mockResolvedValueOnce({items:[row('First')], hasMore:true})
    .mockResolvedValueOnce({items:[row('Second')], hasMore:false})
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({items:[row('Latest')], hasMore:false});
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation}/>);
  await screen.findByText('First');
  fireEvent(screen.getByTestId('Feed.list'), 'endReached');
  await screen.findByText('Second');
  fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh');
  await screen.findByText('Couldn’t refresh posts.');
  expect(screen.getByText('Second')).toBeTruthy();
  expect(screen.queryByText('You’re all caught up')).toBeNull();
  fireEvent.press(screen.getByText('Try again'));
  await screen.findByText('Latest');
  expect(screen.queryByText('First')).toBeNull();
  expect(api.getFeed.mock.calls.map(([params]) => params.page)).toEqual([1,2,1,1]);
});

it('leaves order and scroll alone until Show new posts is tapped', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
  try {
    const row = title => ({ id:title, type:'listing', title, user:{firstName:'Sam'} });
    api.getFeed.mockResolvedValueOnce({items:[row('Earlier')], hasMore:false})
      .mockResolvedValueOnce({items:[row('New arrival')], hasMore:false});
    const Screen = require('../../src/screens/FeedScreen').default;
    const home = value => <FeedUpdateContext.Provider value={value}><Screen navigation={mockNavigation}/></FeedUpdateContext.Provider>;
    const screen = render(home(false));
    await screen.findByText('Earlier');
    scroll.mockClear();
    screen.rerender(home(true));
    expect(scroll).not.toHaveBeenCalled();
    expect(api.getFeed).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByRole('button', {name:'Show new posts'}));
    await screen.findByText('New arrival');
    expect(scroll).toHaveBeenCalledWith({offset:0, animated:false});
    screen.rerender(home(false));
    expect(screen.queryByText('Show new posts')).toBeNull();
  } finally { scroll.mockRestore(); }
});

it('discards unconfirmed filters and preserves neighborhood when applying just a category', async () => {
  const Screen = require('../../src/screens/FeedScreen').default;
  const neighborhoodItems = {id:'hood-1', name:'Maple Grove', requestId:'open-1'};
  const screen = render(<Screen navigation={mockNavigation} route={{params:{neighborhoodItems}}}/>);
  await screen.findByText('Maple Grove');
  const calls = api.getFeed.mock.calls.length;
  fireEvent.press(screen.getByLabelText('Filter posts'));
  fireEvent.press(screen.getByLabelText('Town'));
  fireEvent.press(screen.getByLabelText('Close filters'));
  expect(api.getFeed).toHaveBeenCalledTimes(calls);
  fireEvent.press(screen.getByLabelText('Filter posts'));
  expect(screen.getByRole('checkbox',{name:'Town'}).props.accessibilityState.checked).toBe(false);
  fireEvent.press(screen.getByLabelText('Tools'));
  fireEvent.press(screen.getByText('Apply'));
  await waitFor(() => expect(api.getFeed).toHaveBeenLastCalledWith(expect.objectContaining({
    visibility:'neighborhood', communityId:'hood-1', categoryId:'cat-1',
  })));
});

it.each([['listing', 'CreateListing'], ['request', 'CreateRequest']])('preselects the neighborhood on a %s from Home', async (type, destination) => {
  const Screen = require('../../src/screens/FeedScreen').default;
  const neighborhoodItems = {id:'hood-1', name:'Maple Grove', requestId:'open-1'};
  const screen = render(<Screen navigation={mockNavigation} route={{params:{neighborhoodItems}}}/>);
  fireEvent.press(await screen.findByTestId('Feed.button.create'));
  fireEvent.press(screen.getByTestId('Feed.create.' + type));
  await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith(destination, {initialCommunityId:'hood-1'}));
});

it('prefills a Wanted post with both the search and the scoped neighborhood', async () => {
  const Screen = require('../../src/screens/FeedScreen').default;
  const neighborhoodItems = {id:'hood-1', name:'Maple Grove', requestId:'open-1'};
  const screen = render(<Screen navigation={mockNavigation} route={{params:{neighborhoodItems}}}/>);
  fireEvent.changeText(await screen.findByPlaceholderText('What do you need?'), 'saw');
  fireEvent.press(await screen.findByText('Ask neighbors'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateRequest', {initialCommunityId:'hood-1', initialTitle:'saw'});
});

it('welcomes a newly joined neighbor once and opens Wanted in their group', async () => {
  setWelcomeNeighborhood(mockUser.id, {id:'hood-1', name:'Maple Grove'});
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation}/>);
  await screen.findByText('You joined Maple Grove');
  fireEvent.press(screen.getByText('Ask for an item'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateRequest', {initialCommunityId:'hood-1'});
  expect(screen.queryByText('You joined Maple Grove')).toBeNull();
  screen.unmount();
  const again = render(<Screen navigation={mockNavigation}/>);
  await again.findByTestId('Feed.button.create');
  expect(again.queryByText('You joined Maple Grove')).toBeNull();
});

it('removes stale items on a forbidden refresh, even when the query has not changed', async () => {
  api.getFeed.mockResolvedValueOnce({
    items:[{id:'tool', type:'listing', title:'Neighborhood drill', user:{ firstName:'Robin' }}], hasMore:false,
  }).mockRejectedValueOnce(Object.assign(new Error('Forbidden'), { status:403 }));
  const Screen = require('../../src/screens/FeedScreen').default;
  const screen = render(<Screen navigation={mockNavigation}/>);
  await screen.findByText('Neighborhood drill');
  fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh');
  await screen.findByText('Try again');
  expect(screen.queryByText('Neighborhood drill')).toBeNull();
  expect(screen.queryByText('You’re all caught up')).toBeNull();
});
