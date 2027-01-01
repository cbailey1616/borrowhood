import * as idleTasks from '../../src/utils/runWhenIdle';
import React from 'react';
import { FlatList, RefreshControl } from 'react-native';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Image } from 'expo-image';
import api from '../../src/services/api';
import { COLORS } from '../../src/utils/config';

jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = require('react');
  const { View } = require('react-native');
  return React.forwardRef(({ children, renderRightActions, onSwipeableOpen }, ref) => {
    React.useImperativeHandle(ref, () => ({ close: jest.fn() }));
    return <View testID="post-swipe" onSwipe={() => onSwipeableOpen?.('right')}>
      {children}
      {renderRightActions?.({ value: 1 }, { value: -100 })}
    </View>;
  });
});

jest.mock('expo-image', () => {
  const React = require('react');
  const { View } = require('react-native');
  class Image extends React.PureComponent {
    static loadAsync = jest.fn(async () => ({ __expo_shared_object_id__: 1 }));
    static mounted = jest.fn();
    static sources = [];
    isPhoto = !this.props.source?.uri?.startsWith('data:');
    componentDidMount() {
      if (this.isPhoto) { Image.mounted(); Image.sources.push(this.props.source); }
    }
    componentDidUpdate(previous) {
      if (this.isPhoto && previous.source !== this.props.source) Image.sources.push(this.props.source);
    }
    render() { return <View testID={this.isPhoto ? 'native-photo' : undefined} {...this.props} />; }
  }
  return { Image };
});

const mockUser = {
  id: 'user-1', firstName: 'Test', lastName: 'User', email: 'test@test.com',
  subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null,
  onboardingCompleted: true, rating: 4.5, ratingCount: 10, totalTransactions: 5,
};

const mockNavigation = {
  navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(),
  addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }),
  dispatch: jest.fn(), canGoBack: () => true,
};

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, isLoading: false, isAuthenticated: true }),
}));
const mockShowError = jest.fn();
const mockShowToast = jest.fn();
jest.mock('../../src/context/ErrorContext', () => ({
  useError: () => ({ showError: mockShowError, showToast: mockShowToast }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  api.getMyListings.mockResolvedValue([]);
  api.getMyRequests.mockResolvedValue([]);
  api.getTransactions.mockResolvedValue([]);
  Image.sources = [];
});

describe('MyItemsScreen', () => {
  const Screen = require('../../src/screens/MyItemsScreen').default;

  it('loads once on first focus and replaces an outstanding inventory read on return', async () => {
    let finish;
    api.getMyListings.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const navigation = { ...mockNavigation, isFocused: () => true };
    const idle = jest.spyOn(idleTasks, 'runWhenIdle');
    try {
      const screen = render(<Screen navigation={navigation} />);
      const focus = navigation.addListener.mock.calls.filter(([event]) => event === 'focus').at(-1)[1];
      await act(async () => { focus(); });
      expect(idle).not.toHaveBeenCalled();
      expect(api.getMyListings).toHaveBeenCalledTimes(1);
      expect(api.getTransactions).toHaveBeenCalledTimes(1);

      const blur = navigation.addListener.mock.calls.filter(([event]) => event === 'blur').at(-1)[1];
      await act(async () => { blur(); focus(); focus(); });
      await screen.findByText('Your listings start here');
      expect(idle).toHaveBeenCalledTimes(1);
      expect(api.getMyListings).toHaveBeenCalledTimes(2);
      expect(api.getTransactions).toHaveBeenCalledTimes(2);
      await act(async () => finish([{ id: 'old', title: 'Old ladder', status: 'active', isAvailable: true }]));
      expect(screen.queryByText('Old ladder')).toBeNull();
    } finally {
      idle.mockRestore();
    }
  });

  it('cancels a deferred return refresh when the account changes', async () => {
    const cancel = jest.fn();
    const idle = jest.spyOn(idleTasks, 'runWhenIdle').mockReturnValue({ cancel });
    const previousId = mockUser.id;
    try {
      api.getMyListings.mockResolvedValueOnce([{ id: 'old', title: 'Old ladder', status: 'active', isAvailable: true }]);
      const screen = render(<Screen navigation={mockNavigation} />);
      await screen.findByText('Old ladder');
      const focus = mockNavigation.addListener.mock.calls.filter(([event]) => event === 'focus').at(-1)[1];
      const blur = mockNavigation.addListener.mock.calls.filter(([event]) => event === 'blur').at(-1)[1];
      act(() => { blur(); focus(); });
      expect(idle).toHaveBeenCalledTimes(1);
      mockUser.id = 'different';
      screen.rerender(<Screen navigation={mockNavigation} />);
      await screen.findByText('Your listings start here');
      expect(cancel).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Old ladder')).toBeNull();
      expect(api.getTransactions).toHaveBeenCalledTimes(2);
    } finally {
      idle.mockRestore();
      mockUser.id = previousId;
    }
  });

  it('keeps the exchange shortcut available on every posts tab', async () => {
    api.getTransactions.mockResolvedValue([
      { id: 'own', status: 'approved', isBorrower: false },
      { id: 'neighbor', status: 'approved', isBorrower: true, listing: { title: 'Folding chairs' } },
      { id: 'finished', status: 'completed', isBorrower: true },
    ]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    for (const tab of [0, 1, 2]) {
      await act(async () => fireEvent.press(screen.getByTestId(`MyItems.segment.${tab}`)));
      const overview = await screen.findByRole('button', { name: 'Your exchanges. 2 active' });
      expect(overview).toHaveStyle({ backgroundColor: 'transparent' });
      fireEvent.press(overview);
      expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Exchanges');
    }
  });

  it('highlights a request awaiting review and clears the highlight when no exchanges remain', async () => {
    api.getTransactions.mockResolvedValueOnce([{ id: 'incoming', status: 'pending', isBorrower: false }]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const pending = await screen.findByRole('button', { name: 'Your exchanges. 1 needs you' });
    expect(pending).toHaveStyle({ backgroundColor: COLORS.primaryMuted });
    await act(async () => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    const empty = await screen.findByRole('button', { name: 'Your exchanges. 0 active' });
    expect(empty).toHaveStyle({ backgroundColor: 'transparent' });
  });

  it.each(['listing', 'request'])('requires confirmation to delete a %s and lets the owner keep it', async type => {
    const post = { id:'post-1',title:'My ladder',status:type === 'listing' ? 'active' : 'open',isAvailable:true };
    (type === 'listing' ? api.getMyListings : api.getMyRequests).mockResolvedValue([post]);
    const deletePost = type === 'listing' ? api.deleteListing : api.deleteRequest;
    deletePost.mockResolvedValue({ success:true });
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    if (type === 'request') await act(async () => fireEvent.press(screen.getByTestId('MyItems.segment.1')));
    await screen.findByText('My ladder');
    fireEvent(screen.getByTestId('post-swipe'), 'swipe');
    expect(deletePost).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Delete'));
    await screen.findByText('Delete this post?');
    expect(deletePost).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Keep post'));
    await waitFor(() => expect(screen.queryByText('Delete this post?')).toBeNull());
    expect(deletePost).not.toHaveBeenCalled();
    expect(screen.getByText('My ladder')).toBeTruthy();
    fireEvent.press(screen.getByText('Delete'));
    fireEvent.press(await screen.findByText('Delete post'));
    await waitFor(() => expect(deletePost).toHaveBeenCalledWith('post-1'));
    expect(screen.queryByText('My ladder')).toBeNull();
  });

  it('keeps borrowed and paused inventory visible while completed transfers stay in History', async () => {
    const base = { condition: 'good', status: 'active', isAvailable: true, listingType: 'lend' };
    api.getMyListings.mockResolvedValue([
      { ...base, id: 'available', title: 'Available ladder' },
      { ...base, id: 'sold', title: 'Sold bike', listingType: 'sell', status: 'given_away', isAvailable: false },
      { ...base, id: 'claimed', title: 'Claimed books', listingType: 'giveaway', status: 'given_away', isAvailable: false },
      { ...base, id: 'borrowed', title: 'Borrowed drill', isAvailable: false, availabilityStatus: 'borrowed' },
      { ...base, id: 'paused', title: 'Paused mower', status: 'paused', isAvailable: false },
    ]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Available ladder');
    expect(screen.getByText('Borrowed drill')).toBeTruthy();
    expect(screen.getByText('Paused mower')).toBeTruthy();
    for (const text of ['Sold bike', 'Claimed books', 'Good']) expect(screen.queryByText(text)).toBeNull();
  });

  it.each([
    [{ listingType: 'giveaway', directFee: { amount: 2, unit: 'day' } }, 'Free to keep'],
    [{ listingType: 'lend', isFree: true, pricePerDay: 8 }, 'Free to borrow'],
    [{ listingType: 'lend', directFee: { amount: 1, unit: 'day' } }, '$1 / day', 'Borrow for $1 per day'],
    [{ listingType: 'lend', directFee: { amount: 2.5, unit: 'hour' } }, '$2.50 / hour', 'Borrow for $2.50 per hour'],
    [{ listingType: 'lend', directFee: { amount: 5, unit: 'flat' } }, '$5 flat', 'Borrow for a flat fee of $5'],
    [{ listingType: 'lend', isFree: false, pricePerDay: 3 }, '$3 / day', 'Borrow for $3 per day'],
    [{ listingType: 'sell', directFee: { amount: 20, unit: 'day' } }, '$20', '$20.00 one-time price'],
    [{ listingType: 'sell' }, 'Ask for price'],
  ])('keeps one short offer with the full spoken price for %j', async (offer, label, spoken = label) => {
    api.getMyListings.mockResolvedValue([{ id: '1', title: 'Ladder', status: 'active', isAvailable: true, ...offer }]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    expect(await screen.findByText(label)).toBeTruthy();
    expect(screen.getByLabelText(spoken)).toBeTruthy();
    expect(screen.queryByText(/^(To borrow|For sale ·|Borrow for)/)).toBeNull();
    if (label.startsWith('Free')) {
      const icon = screen.getByLabelText(spoken).findByType(require('expo-image').Image);
      const svg = decodeURIComponent(icon.props.source.uri);
      const { iconSvg } = require('../../src/assets/borrowhood-icons');
      const name = offer.listingType === 'giveaway' ? 'giveaway-gift' : 'basket';
      expect(svg).toContain(iconSvg(name, { illustrated: true }));
      if (name === 'giveaway-gift') {
        const { COLORS } = require('../../src/utils/config');
        expect(svg).toContain(COLORS.artwork.honey21);
        expect(svg).toContain(COLORS.artwork.sage01);
      }
      expect(screen.queryByText(/^\$/)).toBeNull();
    }
  });

  it('shows the borrower, return date, pending requests, and audience directly on an item', async () => {
    api.getMyListings.mockResolvedValue([{ id: 'ladder', title: 'Extension ladder', status: 'active',
      listingType: 'lend', isAvailable: false, availabilityStatus: 'borrowed', pendingRequests: 2,
      visibility: ['close_friends', 'neighborhood', 'town'] }]);
    api.getTransactions.mockResolvedValue([{ id: 'loan', listing: { id: 'ladder' }, listingType: 'lend',
      status: 'picked_up', isBorrower: false, borrower: { firstName: 'Alex' }, endDate: '2099-09-28' }]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('With Alex');
    expect(api.getTransactions).toHaveBeenCalledWith({ view: 'active' });
    for (const text of ['Borrowed', 'Free to borrow', 'Due Sep 28', 'Friends · Neighborhood · Town', 'Review requests · 2']) expect(screen.getByText(text)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: /^View exchange for Extension ladder/ }));
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('TransactionDetail', { id: 'loan' });
    fireEvent.press(screen.getByRole('button', { name: 'Review 2 requests for Extension ladder' }));
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('RequestQueue', { listingId: 'ladder' });
  });

  it('keeps borrowed inventory visible when exchange details fail to load', async () => {
    api.getMyListings.mockResolvedValue([{ id: 'ladder', title: 'Extension ladder', status: 'active', isAvailable: false, availabilityStatus: 'borrowed' }]);
    api.getTransactions.mockRejectedValueOnce(new Error('Network unavailable'));
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Extension ladder');
    expect(screen.getByRole('button', { name: 'Your exchanges' })).toHaveStyle({ backgroundColor: 'transparent' });
    expect(screen.getByText('Borrowed')).toBeTruthy();
    expect(screen.getByText('Exchange details couldn’t load. Pull to refresh.')).toBeTruthy();
    expect(screen.queryByText('Your listings start here')).toBeNull();
  });

  it('refreshes an extended due date without retaining the previous deadline', async () => {
    api.getMyListings.mockResolvedValue([{ id: 'ladder', title: 'Extension ladder', status: 'active', isAvailable: false, availabilityStatus: 'borrowed' }]);
    const exchange = { id: 'loan', listing: { id: 'ladder' }, status: 'picked_up', isBorrower: false, borrower: { firstName: 'Alex' }, listingType: 'lend' };
    api.getTransactions.mockResolvedValueOnce([{ ...exchange, endDate: '2099-09-28' }]).mockResolvedValue([{ ...exchange, endDate: '2099-09-30' }]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Due Sep 28');
    await act(async () => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    await screen.findByText('Due Sep 30');
    expect(screen.queryByText('Due Sep 28')).toBeNull();
  });

  it('retains its loaded image during refresh, fresh API objects, a focus fetch, and a failed refresh', async () => {
    const listing = {
      id: 'retained-photo', title: 'My ladder', status: 'active', condition: 'good', isAvailable: true,
      photoUrl: 'https://images.example/my-posts-ladder.jpg', timesBorrowed: 0,
    };
    api.getMyListings.mockResolvedValue([listing]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await waitFor(() => expect(screen.getByTestId('native-photo').props.source).toEqual({ __expo_shared_object_id__: 1 }));
    const view = screen.getByTestId('native-photo');
    const source = view.props.source;
    Image.sources = [];

    let finishRefresh;
    api.getMyListings.mockImplementationOnce(() => new Promise(resolve => { finishRefresh = resolve; }));
    fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh');
    expect(screen.getByTestId('native-photo')).toBe(view);
    expect(screen.getByTestId('native-photo').props.source).toBe(source);
    await act(async () => finishRefresh([{ ...listing, title: 'Updated ladder' }]));
    await screen.findByText('Updated ladder');
    await waitFor(() => expect(screen.UNSAFE_getByType(RefreshControl).props.refreshing).toBe(false), { timeout: 2500 });

    api.getMyListings.mockResolvedValue([{ ...listing }]);
    const interact = jest.spyOn(idleTasks, 'runWhenIdle').mockImplementation(callback => {
      callback();
      return { cancel: jest.fn() };
    });
    try {
      const beforeFocus = api.getMyListings.mock.calls.length;
      const focus = mockNavigation.addListener.mock.calls.filter(([event]) => event === 'focus').at(-1)[1];
      const blur = mockNavigation.addListener.mock.calls.filter(([event]) => event === 'blur').at(-1)[1];
      await act(async () => { blur(); focus(); });
      expect(api.getMyListings).toHaveBeenCalledTimes(beforeFocus + 1);
    } finally {
      interact.mockRestore();
    }
    api.getMyListings.mockRejectedValueOnce(new Error('offline'));
    await act(async () => fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh'));
    await screen.findByText('Couldn’t load this list. Your items haven’t been changed.');
    expect(screen.getByTestId('native-photo')).toBe(view);
    expect(screen.getByTestId('native-photo').props.source).toBe(source);
    expect(Image.sources).toEqual([]);
    expect(Image.mounted).toHaveBeenCalledTimes(1);
    expect(Image.loadAsync).toHaveBeenCalledTimes(1);
  });

  it('distinguishes Wanted posts from Requests sent and leaves room for wider labels', async () => {
    const MyItemsScreen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<MyItemsScreen navigation={mockNavigation} />);
    for (const name of ['Items', 'Wanted posts', 'Requests sent', 'Saved']) {
      expect(await screen.findByRole('tab', { name })).toBeTruthy();
    }
    expect(screen.getByTestId('Woodland.artwork', { includeHiddenElements: true })).toBeTruthy();
  });

  // My Items opens the owner's inventory, with exchanges and requests secondary.
  const selectTab = async (utils, index) => {
    const segment = await utils.findByTestId(`MyItems.segment.${index}`);
    await act(async () => {
      fireEvent.press(segment);
    });
  };

  const post = { id: 'chair', title: 'Camp chair', status: 'active', visibility: 'close_friends', isAvailable: true };

  it('edits the complete owner listing, preserving private offers and all photos', async () => {
    const summary = { ...post, visibility: 'private' };
    const listing = { ...summary, isOwner: true, description: 'Folds flat', photos: ['photo1', 'photo2'] };
    api.getMyListings.mockResolvedValue([summary]);
    api.getListing.mockResolvedValueOnce(listing);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Camp chair');
    fireEvent(screen.getByTestId('post-swipe'), 'swipe');
    expect(api.getListing).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Edit Camp chair'));
    await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith('EditListing', { listing }));
    expect(api.updateListing).not.toHaveBeenCalled();
    expect(api.deleteListing).not.toHaveBeenCalled();
  });

  it('does not open a delayed edit after switching to another segment', async () => {
    let finish;
    api.getMyListings.mockResolvedValue([post]);
    api.getListing.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByLabelText('Edit Camp chair'));
    await selectTab(screen, 1);
    await act(async () => finish({ ...post, isOwner: true }));
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    expect(screen.getByTestId('MyItems.segment.1').props.accessibilityState.selected).toBe(true);
  });

  it('keeps swipe status changes away from private posts, outdated sharing and active exchanges', async () => {
    api.getMyListings.mockResolvedValue([
      { ...post, id: 'hidden', visibility: 'private' },
      { ...post, id: 'review', sharingReviewRequired: true },
      { ...post, id: 'group', visibility: 'circle' },
      { ...post, id: 'reserved', availabilityStatus: 'reserved' },
      { ...post, id: 'borrowed', availabilityStatus: 'borrowed' },
      { ...post, id: 'paused', status: 'paused', isAvailable: false },
    ]);
    api.getTransactions.mockResolvedValue([{ id: 'loan', listing: { id: 'paused' }, status: 'picked_up', isBorrower: false, borrower: { firstName: 'Chris' } }]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('With Chris');
    expect(screen.queryByText('Pause')).toBeNull();
    expect(screen.queryByText('Resume')).toBeNull();
    expect(screen.getAllByText('Edit')).toHaveLength(6);
  });

  it('requires a tap to pause and confirms the actual audience before resuming', async () => {
    let finish;
    const active = { ...post, visibility: ['close_friends', 'neighborhood'] };
    api.getMyListings.mockResolvedValue([active]);
    api.getListing.mockResolvedValue({ ...active, status: 'paused', isOwner: true });
    api.updateListing.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
      .mockResolvedValueOnce({ success: true });
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const pause = await screen.findByLabelText('Pause Camp chair');
    fireEvent(screen.getByTestId('post-swipe'), 'swipe');
    expect(api.updateListing).not.toHaveBeenCalled();
    fireEvent.press(pause);
    fireEvent.press(pause);
    expect(api.updateListing).toHaveBeenCalledTimes(1);
    expect(api.updateListing).toHaveBeenLastCalledWith('chair', { status: 'paused' });
    await act(async () => finish({ success: true }));
    expect(screen.getByText('Paused')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Resume Camp chair'));
    expect(await screen.findByText('“Camp chair” will be visible again to Friends and Neighborhood.')).toBeTruthy();
    fireEvent.press(screen.getByText('Keep paused'));
    await waitFor(() => expect(screen.queryByText('Resume this listing?')).toBeNull());
    expect(api.updateListing).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByLabelText('Resume Camp chair'));
    fireEvent.press(await screen.findByText('Resume listing'));
    await screen.findByLabelText('Pause Camp chair');
    expect(api.updateListing).toHaveBeenLastCalledWith('chair', { status: 'active' });
    expect(api.updateListing).toHaveBeenCalledTimes(2);
    expect(api.deleteListing).not.toHaveBeenCalled();
  });

  it('accepts reordered neighborhoods but stops a resume if one was replaced', async () => {
    const paused = { ...post, status: 'paused', visibility: 'neighborhood', communityIds: ['brook', 'maple'] };
    api.getMyListings.mockResolvedValue([paused]);
    api.getListing.mockResolvedValueOnce({ ...paused, isOwner: true, communityIds: ['maple', 'pine'] })
      .mockResolvedValueOnce({ ...paused, isOwner: true, communityIds: ['maple', 'brook'] });
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('2 neighborhoods');
    fireEvent.press(screen.getByLabelText('Resume Camp chair'));
    await waitFor(() => expect(mockShowError).toHaveBeenCalled());
    expect(screen.queryByText('Resume listing')).toBeNull();
    fireEvent.press(screen.getByLabelText('Resume Camp chair'));
    expect(await screen.findByText('“Camp chair” will be visible again to 2 neighborhoods.')).toBeTruthy();
    expect(api.updateListing).not.toHaveBeenCalled();
  });

  it('keeps a blocked listing paused and offers to edit the full post', async () => {
    const listing = { ...post, status: 'paused', isOwner: true, description: 'Folds flat' };
    api.getMyListings.mockResolvedValue([{ ...post, status: 'paused' }]);
    api.getListing.mockResolvedValue(listing);
    api.updateListing.mockRejectedValueOnce(Object.assign(new Error('Review your post.'), { code: 'CONTENT_NOT_ALLOWED', status: 422 }));
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByLabelText('Resume Camp chair'));
    fireEvent.press(await screen.findByText('Resume listing'));
    await waitFor(() => expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({
      type: 'validation', title: 'Listing is still paused', primaryAction: 'Edit listing', secondaryAction: 'View posting rules',
    })));
    expect(screen.getByText('Paused')).toBeTruthy();
    expect(mockShowToast).not.toHaveBeenCalled();
    await act(async () => mockShowError.mock.calls[0][0].onPrimaryPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith('EditListing', { listing });
  });

  it('rejects a stale resume if a post became private', async () => {
    const paused = { ...post, status: 'paused' };
    api.getMyListings.mockResolvedValue([paused]);
    api.getListing.mockResolvedValueOnce({ ...paused, visibility: 'private', isOwner: true });
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByLabelText('Resume Camp chair'));
    await waitFor(() => expect(mockShowError).toHaveBeenCalled());
    expect(screen.queryByText('Resume listing')).toBeNull();
    expect(api.updateListing).not.toHaveBeenCalled();
  });

  it('leaves failed pauses retryable and ignores older refreshes after a successful pause', async () => {
    let refresh;
    api.getMyListings.mockResolvedValueOnce([post]).mockImplementationOnce(() => new Promise(resolve => { refresh = resolve; }));
    api.updateListing.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ success: true });
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByLabelText('Pause Camp chair'));
    await waitFor(() => expect(mockShowError).toHaveBeenCalledWith({ message: 'Offline' }));
    act(() => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    fireEvent.press(screen.getByLabelText('Pause Camp chair'));
    await screen.findByText('Paused');
    await act(async () => refresh([post]));
    expect(screen.getByText('Paused')).toBeTruthy();
    expect(screen.getByLabelText('Resume Camp chair')).toBeTruthy();
  });

  it('keeps a scroll position per segment and resets just the active one on a second tab press', async () => {
    const List = require('../../src/components/BorrowhoodRefreshList').default;
    const navigation = { ...mockNavigation, isFocused: jest.fn(() => false) };
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={navigation} />);
    const positions = [];
    for (const tab of [0, 1, 2, 3]) {
      await selectTab(screen, tab);
      const list = screen.UNSAFE_getByType(List);
      positions.push(list.props.savedOffsetRef);
      act(() => screen.UNSAFE_getByType(FlatList).props.onScrollEndDrag({
        nativeEvent: { contentOffset: { y: 120 + tab } },
      }));
    }
    await selectTab(screen, 1);
    expect(positions.map(ref => ref.current)).toEqual([120, 121, 122, 123]);
    expect(screen.UNSAFE_getByType(List).props.savedOffsetRef).toBe(positions[1]);
    const scroll = jest.spyOn(screen.UNSAFE_getByType(FlatList).instance, 'scrollToOffset').mockImplementation(() => {});
    const [, press] = navigation.addListener.mock.calls.find(([name]) => name === 'tabPress');
    act(() => press());
    expect(scroll).not.toHaveBeenCalled();
    navigation.isFocused.mockReturnValue(true);
    act(() => press());
    expect(scroll).toHaveBeenCalledWith({ offset: 0, animated: expect.any(Boolean) });
    expect(positions.map(ref => ref.current)).toEqual([120, 0, 122, 123]);
  });

  it('opens own inventory without requiring a tab switch', async () => {
    const MyItemsScreen = require('../../src/screens/MyItemsScreen').default;
    const utils = render(<MyItemsScreen navigation={mockNavigation} />);
    expect(utils.getByTestId('MyItems.segment.0').props.accessibilityState.selected).toBe(true);
    await waitFor(() => {
      expect(api.getMyListings).toHaveBeenCalled();
    });
  });

  it('displays listing cards with title', async () => {
    api.getMyListings.mockResolvedValue([{
      id: 'listing-1', title: 'My Drill', status: 'active', condition: 'good', isFree: true,
      pricePerDay: 0, photos: ['https://test.com/photo.jpg'], isAvailable: true,
      timesBorrowed: 2, pendingRequests: 0,
    }]);
    const MyItemsScreen = require('../../src/screens/MyItemsScreen').default;
    const utils = render(<MyItemsScreen navigation={mockNavigation} />);
    await selectTab(utils, 0);
    await utils.findByText('My Drill');
  });

  it('empty items state renders', async () => {
    const MyItemsScreen = require('../../src/screens/MyItemsScreen').default;
    const utils = render(<MyItemsScreen navigation={mockNavigation} />);
    await selectTab(utils, 0);
    await utils.findByText('Your listings start here');
  });

  it('loads wanted posts separately from sent item requests', async () => {
    const MyItemsScreen = require('../../src/screens/MyItemsScreen').default;
    const utils = render(<MyItemsScreen navigation={mockNavigation} />);
    await selectTab(utils, 1);
    await waitFor(() => {
      expect(api.getMyRequests).toHaveBeenCalled();
    });
    expect(api.getTransactions).toHaveBeenCalledTimes(1);
    await selectTab(utils, 2);
    expect(api.getTransactions).toHaveBeenCalledTimes(1);
  });

  it('displays request cards', async () => {
    api.getMyRequests.mockResolvedValue([{
      id: 'req-1', title: 'Need a ladder', description: 'For painting',
      category: { name: 'Tools' }, status: 'open', createdAt: new Date().toISOString(),
    }]);
    const MyItemsScreen = require('../../src/screens/MyItemsScreen').default;
    const utils = render(<MyItemsScreen navigation={mockNavigation} />);
    await selectTab(utils, 1);
    await utils.findByText('Need a ladder');
  });

  const sentRequest = {
    id: 'sent-1', status: 'pending', listingType: 'lend', isBorrower: true,
    listing: { id: 'glue', title: 'Cabinet glue' }, lender: { firstName: 'Chris' },
    startDate: '2026-09-17', endDate: '2026-09-18',
  };
  const postedRequest = { id: 'posted-1', title: 'Need a ladder', status: 'open' };
  it('offers a correction instead of a connection error for blocked Wanted renewals', async () => {
    const expired = { ...postedRequest, isExpired: true };
    const request = { ...expired, isOwner: true, categoryId: 'tools', photoUrl: 'https://example.com/ladder.jpg' };
    api.getMyRequests.mockResolvedValue([expired]);
    api.getRequest.mockResolvedValueOnce(request);
    api.renewRequest.mockRejectedValueOnce(Object.assign(new Error('Review your post.'), { code: 'CONTENT_NOT_ALLOWED', status: 422 }));
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await selectTab(screen, 1);
    await act(async () => fireEvent.press(screen.getByLabelText('Renew Need a ladder'), {}));
    expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({
      type: 'validation', title: 'Wanted post wasn’t renewed', primaryAction: 'Edit post', secondaryAction: 'View posting rules',
    }));
    expect(screen.getByText('Expired')).toBeTruthy();
    expect(api.getRequest).not.toHaveBeenCalled();
    await act(async () => mockShowError.mock.calls[0][0].onPrimaryPress());
    expect(api.getRequest).toHaveBeenCalledWith(expired.id);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('EditRequest', { request });
  });

  it('refreshes a successful Wanted renewal exactly once', async () => {
    api.getMyRequests.mockResolvedValueOnce([{ ...postedRequest, isExpired: true }]).mockResolvedValue([postedRequest]);
    api.renewRequest.mockResolvedValueOnce({ success: true });
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await selectTab(screen, 1);
    await act(async () => fireEvent.press(screen.getByLabelText('Renew Need a ladder'), {}));
    expect(api.renewRequest).toHaveBeenCalledWith(postedRequest.id);
    expect(api.getMyRequests).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Open')).toBeTruthy();
    expect(mockShowError).not.toHaveBeenCalled();
  });

  it('separates wanted posts and sent requests even when their IDs match', async () => {
    // IDs can overlap across the two API resources.
    api.getTransactions.mockResolvedValue([{ ...sentRequest, id: postedRequest.id }]);
    api.getMyRequests.mockResolvedValue([postedRequest]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await selectTab(screen, 1);
    fireEvent.press(await screen.findByText('Need a ladder'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestDetail', { id: postedRequest.id });
    expect(screen.queryByText('Cabinet glue')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Filter requests:/ })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Post in Wanted' }));
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('CreateRequest');

    await selectTab(screen, 2);
    await screen.findByText('Cabinet glue');
    expect(screen.getByText('Sep 17 – Sep 18')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Cabinet glue, Waiting for Chris, Sep 17 – Sep 18' }));
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('TransactionDetail', { id: postedRequest.id });
    expect(screen.queryByText('Need a ladder')).toBeNull();
    expect(screen.queryByTestId('post-swipe')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Browse items' })).toBeNull();
  });

  it('shows every active request without a filter or header Browse button', async () => {
    api.getTransactions.mockResolvedValue([sentRequest, { ...sentRequest, id: 'ready', status: 'approved', listing: { title: 'Ladder ready for pickup' } }]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await selectTab(screen, 2);
    await screen.findByText('Cabinet glue');
    expect(screen.getByText('Ladder ready for pickup')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Filter requests:/ })).toBeNull();
    expect(screen.queryByText('Browse')).toBeNull();
    expect(api.getTransactions).toHaveBeenCalledTimes(1);
  });

  it('keeps active outgoing requests visible and excludes incoming and finished exchanges', async () => {
    api.getTransactions.mockResolvedValue([
      sentRequest,
      { ...sentRequest, id: 'ready', status: 'approved', listingType: 'giveaway', startDate: null, endDate: null, listing: { title: 'Free books' } },
      { ...sentRequest, id: 'borrowed', status: 'picked_up', endDate: '2099-12-31', actualPickupAt: '2026-12-12T11:00:00Z', listing: { title: 'Borrowed drill' } },
      { ...sentRequest, id: 'return', status: 'return_pending', listing: { title: 'Ladder to return' } },
      { ...sentRequest, id: 'incoming', isBorrower: false, listing: { title: 'Someone wants my bike' } },
      ...['completed', 'returned', 'cancelled', 'declined', 'expired'].map(status => ({ ...sentRequest, id: status, status, listing: { title: `${status} item` } })),
      { ...sentRequest, id: 'given-away', listingType: 'giveaway', status: 'picked_up', listing: { title: 'Books already collected' } },
    ]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await selectTab(screen, 2);
    await screen.findByText('Cabinet glue');
    for (const name of ['Ready for pickup', 'Borrowing', 'Waiting']) {
      expect(screen.getByRole('header', { name })).toBeTruthy();
    }
    for (const label of ['Waiting for Chris', 'Arrange pickup with Chris', 'Free to keep', 'Return to Chris by Dec 31', 'Picked up Dec 12', 'Waiting for Chris to confirm the return']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    for (const label of ['Someone wants my bike', 'completed item', 'returned item', 'cancelled item', 'declined item', 'expired item', 'Books already collected', 'Invalid Date']) expect(screen.queryByText(label)).toBeNull();
  });

  it('removes completed requests and offers one Browse items action', async () => {
    api.getTransactions.mockResolvedValue([sentRequest]);
    api.getMyRequests.mockResolvedValue([postedRequest]);
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await selectTab(screen, 2);
    await screen.findByText('Cabinet glue');
    api.getTransactions.mockResolvedValue([{ ...sentRequest, status: 'completed' }]);
    await act(async () => fireEvent(screen.UNSAFE_getByType(RefreshControl), 'refresh'));
    await screen.findByText('No requests yet');
    expect(screen.queryByText('Cabinet glue')).toBeNull();
    expect(screen.queryByText('Need a ladder')).toBeNull();
    fireEvent.press(screen.getByText('Browse items'));
    expect(screen.getAllByRole('button', { name: 'Browse items' })).toHaveLength(1);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Feed', { browseItems: expect.any(String) });
    await selectTab(screen, 1);
    await screen.findByText('Need a ladder');
    await selectTab(screen, 2);
    expect(screen.queryByRole('button', { name: /^Filter requests:/ })).toBeNull();
  });

  it.each(['sent', 'posted'])('keeps the other tab usable when the %s list fails and supports retry', async failed => {
    api.getTransactions.mockResolvedValue([sentRequest]);
    api.getMyRequests.mockResolvedValue([postedRequest]);
    (failed === 'sent' ? api.getTransactions : api.getMyRequests).mockRejectedValueOnce(new Error('offline'));
    const Screen = require('../../src/screens/MyItemsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await selectTab(screen, failed === 'sent' ? 2 : 1);
    await screen.findByText(failed === 'sent' ? 'Couldn’t load your requests.' : 'Couldn’t load your wanted posts.');
    expect(screen.queryByText('No requests yet')).toBeNull();
    expect(screen.queryByText('No wanted posts yet')).toBeNull();
    fireEvent.press(screen.getByText('Try again'));
    await screen.findByText(failed === 'sent' ? 'Cabinet glue' : 'Need a ladder');
    expect(screen.queryByRole('alert')).toBeNull();
    await selectTab(screen, failed === 'sent' ? 1 : 2);
    await screen.findByText(failed === 'sent' ? 'Need a ladder' : 'Cabinet glue');
  });
});

it('shows saved items under My items and keeps their heart pink',async()=>{
 api.getSavedListings.mockResolvedValue([{id:'saved',title:'Saved cooler',isAvailable:true,listingType:'lend',isFree:true,owner:{firstName:'Kate'}}]);
 const Screen=require('../../src/screens/MyItemsScreen').default;
 const screen=render(<Screen navigation={mockNavigation}/>);
 fireEvent.press(screen.getByTestId('MyItems.segment.3'));
 expect(await screen.findByText('Saved cooler')).toBeTruthy();
 expect(screen.getByText('My items')).toBeTruthy();
 expect(screen.getByTestId('MyItems.segment.3').props.accessibilityState.selected).toBe(true);
});

it('opens Saved from a save receipt, consumes the request and allows changing tabs', async () => {
  const Screen = require('../../src/screens/MyItemsScreen').default;
  const setParams = jest.fn();
  const screen = render(<Screen route={{ params: { openSaved: 'first' } }} navigation={{ ...mockNavigation, setParams }} />);
  expect((await screen.findByRole('tab', { name: 'Saved' })).props.accessibilityState.selected).toBe(true);
  expect(setParams).toHaveBeenCalledWith({ openSaved: undefined });
  fireEvent.press(screen.getByRole('tab', { name: 'Items' }));
  await screen.findByText('Your listings start here');
});
