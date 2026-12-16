import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import api from '../../src/services/api';

const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null, onboardingCompleted: true, rating: 4.5, ratingCount: 10, totalTransactions: 5 };
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };
const mockShowError = jest.fn();
const mockShowToast = jest.fn();

function drag(view, first, end = first, success = true) {
  const { handlers } = view.UNSAFE_getByType(GestureDetector).props.gesture;
  const event = { translationX: 0, translationY: 0, velocityX: 0, velocityY: 0 };
  act(() => {
    handlers.onStart(event);
    handlers.onUpdate({ ...event, ...first });
    handlers.onEnd({ ...event, ...end }, success);
    handlers.onFinalize({ ...event, ...end }, success);
  });
}

jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, isLoading: false, isAuthenticated: true }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: mockShowError, showToast: mockShowToast }) }));

const mockListing = {
  id: 'listing-1', title: 'Camping Tent', description: 'Great 4-person tent', condition: 'good',
  isFree: true, pricePerDay: 0, depositAmount: 0, visibility: 'close_friends', isAvailable: true,
  isOwner: false, owner: { id: 'user-2', firstName: 'Alice', lastName: 'Jones', profilePhotoUrl: null, isVerified: true, rating: 4.8, ratingCount: 5, totalTransactions: 10 },
  photos: [], timesBorrowed: 3, minDuration: 1, maxDuration: 14, category: { name: 'Outdoor' },
};

beforeEach(() => {
  jest.clearAllMocks();
  api.getListing.mockResolvedValue(mockListing);
  api.getDiscussions.mockResolvedValue({ discussions: [], count: 0 });
  api.checkSaved.mockResolvedValue({ saved: false });
  api.checkSubscriptionAccess.mockResolvedValue({ canAccess: true, nextStep: null });
});

describe('ListingDetailScreen', () => {
  const route = { params: { id: 'listing-1' } };
  it('passes an unsaved plan to the borrow form without saving during browsing',async()=>{
    const Screen=require('../../src/screens/ListingDetailScreen').default;
    const projectDraft={templateId:'camp',label:'Tent',items:[{label:'Tent',owned:false}]};
    const s=render(<Screen navigation={mockNavigation} route={{params:{id:'listing-1',projectDraft}}}/>);
    fireEvent.press(await s.findByTestId('ListingDetail.button.borrow'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('BorrowRequest',expect.objectContaining({projectDraft}));
    expect(api.createProject).not.toHaveBeenCalled();
  });

  it('fetches listing via api.getListing(id)', async () => {
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    await waitFor(() => { expect(api.getListing).toHaveBeenCalledWith('listing-1'); });
  });

  it('opens the tapped photo uncropped and returns to the listing', async () => {
    const photos = ['https://test.com/front.jpg', 'https://test.com/back.jpg'];
    api.getListing.mockResolvedValue({ ...mockListing, photos });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const ShimmerImage = require('../../src/components/ShimmerImage').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByLabelText('View full photo 2 of 2'));
    const full = screen.UNSAFE_getAllByType(ShimmerImage).find(node => node.props.accessibilityLabel === 'Full listing photo');
    expect(full.props.source.uri).toBe(photos[1]);
    expect(full.props.contentFit).toBe('contain');
    fireEvent.press(screen.getByLabelText('Close photo'));
    expect(screen.queryByLabelText('Close photo')).toBeNull();
    expect(screen.getByLabelText('View full photo 2 of 2')).toBeTruthy();
  });
  it('keeps a placeholder out of the photo viewer', async () => {
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Camping Tent');
    expect(screen.queryByLabelText(/View full photo/)).toBeNull();
  });

  it('locks a photo swipe to one axis, follows a quick flick, and returns to the last viewed photo', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, photos: ['front', 'side', 'back'] });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const view = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await view.findByLabelText('View full photo 2 of 3'));
    expect(view.getByText('2 of 3')).toBeTruthy();
    drag(view, { translationX: -30 });
    expect(view.getByText('2 of 3')).toBeTruthy();
    drag(view, { translationX: -20 }, { translationX: -34, velocityX: -800, translationY: 130 });
    expect(view.getByText('3 of 3')).toBeTruthy();
    drag(view, { translationX: -140 });
    expect(view.getByText('3 of 3')).toBeTruthy();
    drag(view, { translationY: 135 }, { translationY: 150 }, false);
    drag(view, { translationY: 24 });
    expect(view.getByText('3 of 3')).toBeTruthy();
    drag(view, { translationY: 34, velocityY: 1050 });
    expect(view.queryByLabelText('Close photo')).toBeNull();
    expect(view.getByLabelText('View full photo 3 of 3').props.accessibilityState.selected).toBe(true);
  });

  it('has button alternatives for paging, bounds the index, and dismisses on accessibility escape', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, photos: ['front', 'back'] });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const view = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await view.findByLabelText('View full photo 1 of 2'));
    expect(view.getByLabelText('Previous photo')).toBeDisabled();
    fireEvent.press(view.getByLabelText('Next photo'));
    expect(view.getByText('2 of 2')).toBeTruthy();
    expect(view.getByLabelText('Next photo')).toBeDisabled();
    fireEvent.press(view.getByLabelText('Previous photo'));
    expect(view.getByText('1 of 2')).toBeTruthy();
    fireEvent(view.getByLabelText('Close photo'), 'accessibilityEscape');
    expect(view.queryByLabelText('Close photo')).toBeNull();
  });

  it('supports pull down on a single photo without adding paging controls', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, photos: ['only'] });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const view = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await view.findByLabelText('View full photo 1 of 1'));
    expect(view.queryByLabelText('Next photo')).toBeNull();
    drag(view, { translationY: -155 });
    expect(view.getByLabelText('Close photo')).toBeTruthy();
    drag(view, { translationY: 125 });
    expect(view.queryByLabelText('Close photo')).toBeNull();
  });
  it('displays title and description', async () => {
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const { findByText } = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    await findByText('Camping Tent');
    await findByText('Great 4-person tent');
  });

  it('shows free borrowing without a rental-fee or pricing card', async () => {
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const { findByLabelText, queryByText, queryByTestId } = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    await findByLabelText('Free to borrow');
    expect(queryByText('Rental fee')).toBeNull();
    expect(queryByTestId('ListingDetail.price')).toBeNull();
  });

  it('displays owner info', async () => {
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    await screen.findByText(/Alice/);
    expect(screen.getByText('Owner')).toBeTruthy();
    expect(screen.queryByText(/completed exchanges/)).toBeNull();
    fireEvent.press(screen.getByLabelText("View Alice Jones's profile"));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('UserProfile', { id: 'user-2' });
  });

  it('opens comments from the comments row', async () => {
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByLabelText('Comments'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDiscussion', {
      listingId: 'listing-1', listing: mockListing,
    });
  });

  it.each([
    ['day', '$25.00 per day'],
    ['hour', '$25.00 per hour'],
    ['flat', '$25.00 flat fee'],
  ])('keeps the %s borrowing fee and condition clear without payment boilerplate', async (unit, priceLabel) => {
    api.getListing.mockResolvedValue({ ...mockListing, directFee: { amount: 25, unit } });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByLabelText(priceLabel);
    expect(screen.getByLabelText('Condition: Good')).toBeTruthy();
    expect(screen.queryByText('Arrange payment directly with your neighbor.')).toBeNull();
  });

  it('labels a sale price separately from daily borrowing', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, listingType: 'sell', directFee: { amount: 60, unit: 'flat' } });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByLabelText('$60.00 one-time price');
    expect(screen.queryByText('Sale price')).toBeNull();
    expect(screen.queryByText('Borrowing price')).toBeNull();
    expect(screen.queryByText('Arrange payment directly with your neighbor.')).toBeNull();
    fireEvent.press(screen.getByLabelText('Request to buy this item'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('BorrowRequest', expect.objectContaining({
      listing: expect.objectContaining({ listingType: 'sell' }),
    }));
  });

  it('keeps giveaways free even if an old fee is still present', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, listingType: 'giveaway', directFee: { amount: 60, unit: 'flat' } });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByLabelText('Free to keep');
    expect(screen.queryByText('$60.00')).toBeNull();
    expect(screen.queryByText('Arrange payment directly with your neighbor.')).toBeNull();
    expect(screen.getByLabelText('Claim this item')).toBeTruthy();
  });

  it('shows "Request to Borrow" button for non-owners', async () => {
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const { findByText } = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    const borrowBtn = await findByText('Request to Borrow');
    expect(borrowBtn).toBeTruthy();
  });

  it('navigates to BorrowRequest on borrow tap', async () => {
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const { findByText } = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    const borrowBtn = await findByText('Request to Borrow');
    await act(async () => { fireEvent.press(borrowBtn); });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('BorrowRequest', expect.anything());
  });

  it('save button calls api.saveListing', async () => {
    api.saveListing.mockResolvedValue({});
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const { findByTestId } = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    const saveBtn = await findByTestId('ListingDetail.button.save');
    await act(async () => { fireEvent.press(saveBtn); });
    expect(api.saveListing).toHaveBeenCalledWith('listing-1');
  });

  it('fills a heart immediately, guards double taps and restores it on a failed save', async () => {
    let reject;
    api.saveListing.mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const view = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await view.findByLabelText('Save listing'));
    const saving = view.getByLabelText('Unsave listing');
    expect(saving.props.accessibilityState).toMatchObject({ busy: true, selected: true });
    fireEvent.press(saving);
    expect(api.unsaveListing).not.toHaveBeenCalled();
    await act(async () => { reject(new Error('No connection')); });
    expect(view.getByLabelText('Save listing').props.accessibilityState).toMatchObject({ busy: false, selected: false });
    expect(api.checkSaved).toHaveBeenCalledTimes(2);
    expect(mockShowError).toHaveBeenCalled();
  });

  it('removes the heart while unsaving and lets Undo restore it only once', async () => {
    let complete;
    api.checkSaved.mockResolvedValueOnce({ saved: true });
    api.unsaveListing.mockReturnValueOnce(new Promise(resolve => { complete = resolve; }));
    api.saveListing.mockResolvedValueOnce({ saved: true });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const view = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await view.findByLabelText('Unsave listing'));
    expect(view.getByLabelText('Save listing').props.accessibilityState).toMatchObject({ busy: true, selected: false });
    expect(mockShowToast).not.toHaveBeenCalled();
    await act(async () => { complete({ saved: false }); });
    const undo = mockShowToast.mock.calls[0][3];
    expect(undo.label).toBe('Undo');
    await act(async () => { undo.onPress(); undo.onPress(); });
    expect(api.saveListing).toHaveBeenCalledTimes(1);
    expect(view.getByLabelText('Unsave listing').props.accessibilityState.selected).toBe(true);
  });

  it('prevents an old Undo from modifying a previously viewed listing', async () => {
    api.checkSaved.mockResolvedValueOnce({ saved: true });
    api.unsaveListing.mockResolvedValueOnce({ saved: false });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const view = render(<Screen navigation={mockNavigation} route={route} />);
    await view.findByLabelText('Unsave listing');
    await act(async () => { fireEvent.press(view.getByLabelText('Unsave listing')); });
    const undo = mockShowToast.mock.calls[0][3];
    api.getListing.mockResolvedValueOnce({ ...mockListing, id: 'listing-2' });
    view.rerender(<Screen navigation={mockNavigation} route={{ params: { id: 'listing-2' } }} />);
    await view.findByLabelText('Save listing');
    await act(async () => { undo.onPress(); });
    expect(api.saveListing).not.toHaveBeenCalled();
  });

  it('owners can share their town listing but cannot save or borrow it', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, visibility: 'town', isOwner: true, owner: { ...mockListing.owner, id: 'user-1' } });
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const { findByText, queryByText, getByLabelText, queryByTestId } = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    await findByText('Camping Tent');
    expect(queryByText('Request to Borrow')).toBeNull();
    expect(queryByTestId('ListingDetail.button.save')).toBeNull();
    expect(getByLabelText('Share listing')).toBeTruthy();
  });

  it.each([
    [false, 'active'], [false, 'paused'], [true, 'given_away'], [true, 'deleted'],
  ])('hides status controls for owner=%s and status=%s', async (isOwner, status) => {
    api.getListing.mockResolvedValue({ ...mockListing, isOwner, status });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Camping Tent');
    expect(screen.queryByLabelText(/^(Pause|Resume) listing$/)).toBeNull();
  });

  it('pauses once, refreshes, and resumes without changing the audience or interrupting an exchange', async () => {
    const active = { ...mockListing, isOwner: true, status: 'active', isAvailable: false, availabilityStatus: 'borrowed',
      activeTransaction: { id: 'loan-1', status: 'picked_up', isBorrower: false } };
    api.getListing.mockResolvedValueOnce(active)
      .mockResolvedValueOnce({ ...active, status: 'paused', availabilityStatus: 'paused', pendingRequests: 1 })
      .mockResolvedValueOnce(active);
    let resolvePause;
    api.updateListing.mockImplementationOnce(() => new Promise(resolve => { resolvePause = resolve; }))
      .mockResolvedValueOnce({ success: true });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const pause = await screen.findByRole('button', { name: 'Pause listing' });
    fireEvent.press(pause);
    fireEvent.press(pause);
    expect(api.updateListing).toHaveBeenCalledTimes(1);
    expect(api.updateListing).toHaveBeenCalledWith('listing-1', { status: 'paused' });
    expect(pause.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    await act(async () => resolvePause({ success: true }));
    expect(screen.getByText('Paused')).toBeTruthy();
    expect(screen.getByLabelText('View request queue')).toBeTruthy();
    expect(screen.getByLabelText('View active exchange')).toBeTruthy();
    expect(screen.getByLabelText('Delete item')).toBeTruthy();
    expect(screen.getByLabelText('Edit item')).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Resume listing' })));
    expect(api.updateListing).toHaveBeenLastCalledWith('listing-1', { status: 'active' });
    expect(screen.getByText('Borrowed')).toBeTruthy();
    expect(screen.getByLabelText('Pause listing')).toBeTruthy();
    expect(mockShowToast).toHaveBeenCalledWith('Listing resumed', 'success');
  });

  it('keeps a blocked listing paused and lets the owner edit it from the warning', async () => {
    const listing = { ...mockListing, isOwner: true, status: 'paused' };
    api.getListing.mockResolvedValue(listing);
    api.updateListing.mockRejectedValueOnce(Object.assign(new Error('Review your post.'), { code: 'CONTENT_NOT_ALLOWED', status: 422 }));
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const resume = await screen.findByLabelText('Resume listing');
    await act(async () => fireEvent.press(resume));
    expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({
      type: 'validation', title: 'Listing is still paused', primaryAction: 'Edit listing', secondaryAction: 'View posting rules',
    }));
    expect(mockShowToast).not.toHaveBeenCalled();
    expect(screen.getByText('Paused')).toBeTruthy();
    act(() => mockShowError.mock.calls[0][0].onPrimaryPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith('EditListing', { listing });
  });

  it('keeps the previous status and allows retrying an unsuccessful change', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, isOwner: true, status: 'paused' });
    api.updateListing.mockRejectedValueOnce(new Error('Connection lost'));
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const resume = await screen.findByLabelText('Resume listing');
    await act(async () => fireEvent.press(resume));
    expect(mockShowError).toHaveBeenCalledWith({ message: 'Connection lost' });
    expect(mockShowToast).not.toHaveBeenCalled();
    expect(screen.getByText('Paused')).toBeTruthy();
    expect(resume.props.accessibilityState.disabled).toBe(false);
  });

  it('keeps a confirmed pause when the following refresh fails', async () => {
    api.getListing.mockResolvedValueOnce({ ...mockListing, isOwner: true, status: 'active', availabilityStatus: 'available' })
      .mockRejectedValueOnce(new Error('Offline'));
    api.updateListing.mockResolvedValueOnce({ success: true });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const pause = await screen.findByLabelText('Pause listing');
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await act(async () => fireEvent.press(pause));
      expect(screen.getByText('New requests are on hold.')).toBeTruthy();
      expect(screen.getByLabelText('Resume listing').props.accessibilityState.disabled).toBe(false);
      expect(mockShowToast).toHaveBeenCalledWith('Listing paused', 'success');
      expect(mockShowError).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it('does not apply a late pause response to a different listing', async () => {
    api.getListing.mockResolvedValueOnce({ ...mockListing, isOwner: true, status: 'active' })
      .mockResolvedValueOnce({ ...mockListing, id: 'listing-2', title: 'Camp stove', isOwner: true, status: 'active' });
    let resolvePause;
    api.updateListing.mockImplementationOnce(() => new Promise(resolve => { resolvePause = resolve; }));
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByLabelText('Pause listing'));
    screen.rerender(<Screen navigation={mockNavigation} route={{ params: { id: 'listing-2' } }} />);
    await screen.findByText('Camp stove');
    await act(async () => resolvePause({ success: true }));
    expect(screen.getByText('Camp stove')).toBeTruthy();
    expect(screen.getByLabelText('Pause listing')).toBeTruthy();
    expect(mockShowToast).not.toHaveBeenCalled();
    expect(api.getListing).toHaveBeenCalledTimes(2);
  });

  it('keeps the owner’s active exchange in the footer even when more requests are waiting', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, isOwner: true, pendingRequests: 2,
      activeTransaction: { id: 'active-1', status: 'picked_up', isBorrower: false } });
    const Screen = require('../../src/screens/ListingDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByTestId('ListingDetail.button.exchange'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('TransactionDetail', { id: 'active-1' });
    expect(screen.getByLabelText('View request queue')).toBeTruthy();
    expect(screen.getAllByText('View exchange')).toHaveLength(1);
    expect(screen.getByLabelText('Edit item')).toBeTruthy();
  });

  it('explains unavailable items and keeps a labeled message action', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, isAvailable: false });
    api.getConversations.mockResolvedValue([]);
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const { findByText, getByLabelText, queryByText } = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    await findByText('Not available right now');
    expect(queryByText('Request to Borrow')).toBeNull();
    expect(queryByText('Message owner')).toBeTruthy();
    await act(async () => { fireEvent.press(getByLabelText('Message owner')); });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Chat', expect.objectContaining({
      recipientId: 'user-2', listingId: 'listing-1',
    }));
  });

  it.each([['pending', 'View request'], ['approved', 'View exchange'], ['picked_up', 'View exchange']])('offers one exchange action for unavailable %s items', async (status, label) => {
    api.getListing.mockResolvedValue({ ...mockListing, isAvailable: false, activeTransaction: { id: 'request-1', status, isBorrower: true } });
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const { findByText, queryByText } = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    const requestButton = await findByText(label);
    expect(queryByText(status === 'pending' ? 'View exchange' : 'View request')).toBeNull();
    expect(queryByText('Not available to borrow right now')).toBeNull();
    expect(queryByText('Message')).toBeTruthy();
    await act(async () => { fireEvent.press(requestButton); });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('TransactionDetail', { id: 'request-1' });
  });

  it('does not restore the action bar for completed giveaways', async () => {
    api.getListing.mockResolvedValue({ ...mockListing, listingType: 'giveaway', isAvailable: false });
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const { findByText, queryByTestId } = render(<ListingDetailScreen navigation={mockNavigation} route={route} />);
    await findByText('Camping Tent');
    expect(queryByTestId('ListingDetail.button.message')).toBeNull();
    expect(queryByTestId('ListingDetail.button.borrow')).toBeNull();
  });
});

it('lets a Town preview show the item while protecting profile and contact actions', async () => {
  api.getListing.mockResolvedValue({ ...mockListing, ownerMasked: true, previewOnly: true, owner: { id: null, firstName: 'Town', lastName: 'neighbor' } });
  const Screen = require('../../src/screens/ListingDetailScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'listing-1' } }} />);
  await screen.findByText(mockListing.title);
  expect(screen.queryByTestId('ListingDetail.button.save')).toBeNull();
  expect(screen.queryByLabelText('Comments')).toBeNull();
  expect(screen.queryByTestId('ListingDetail.button.message')).toBeNull();
  fireEvent.press(screen.getByLabelText('Identity hidden. Get verified to see who’s sharing'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('IdentityVerification', { source: 'town_browse' });
  expect(mockNavigation.navigate).not.toHaveBeenCalledWith('UserProfile', expect.anything());
});

it('offers a retry on an interrupted lookup and keeps sharing off private offers', async () => {
  api.getListing.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ ...mockListing, visibility: 'private' });
  const Screen = require('../../src/screens/ListingDetailScreen').default;
  const view = render(<Screen route={{ params: { id: mockListing.id } }} navigation={mockNavigation} />);
  fireEvent.press(await view.findByText('Try again'));
  await view.findByText(mockListing.title);
  expect(view.queryByLabelText('Share listing')).toBeNull();
  expect(api.getListing).toHaveBeenCalledTimes(2);
});

it('distinguishes a withdrawn listing from a connection issue', async () => {
  api.getListing.mockRejectedValueOnce({ status: 404 });
  const Screen = require('../../src/screens/ListingDetailScreen').default;
  const view = render(<Screen route={{ params: { id: mockListing.id } }} navigation={mockNavigation} />);
  await view.findByText('This listing is no longer available.');
  expect(view.queryByText('Try again')).toBeNull();
});
