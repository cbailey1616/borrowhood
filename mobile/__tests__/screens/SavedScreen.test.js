import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';

jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = require('react');
  const { View } = require('react-native');
  return React.forwardRef(({ children, renderRightActions }, ref) => {
    React.useImperativeHandle(ref, () => ({ close: jest.fn() }));
    return <View>{children}{renderRightActions?.({ value: 1 }, { value: -85 })}</View>;
  });
});

const mockShowToast = jest.fn();
const mockShowError = jest.fn();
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
jest.mock('../../src/context/ErrorContext', () => ({
  useError: () => ({ showError: mockShowError, showToast: mockShowToast }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  api.getSavedListings.mockResolvedValue([]);
});

describe('SavedScreen', () => {
  it('displays saved listings', async () => {
    api.getSavedListings.mockResolvedValue([{
      id: 'listing-1', title: 'Saved Power Drill', photoUrl: 'https://test.com/photo.jpg',
      photos: ['https://test.com/photo.jpg'], condition: 'good', isFree: true, pricePerDay: 0,
      owner: { id: 'user-2', firstName: 'Bob', lastName: 'Smith', profilePhotoUrl: null },
    }]);
    const SavedScreen = require('../../src/screens/SavedScreen').default;
    const { findByText, queryByText } = render(<SavedScreen navigation={mockNavigation} />);
    await findByText('Saved Power Drill');
    // Only the first name is public in this row, even if the payload has a surname.
    expect(await findByText('B')).toBeTruthy();
    expect(queryByText('BS')).toBeNull();
    expect(api.getSavedListings).toHaveBeenCalled();
  });

  it('empty state shows "Browse Items" button', async () => {
    const SavedScreen = require('../../src/screens/SavedScreen').default;
    const { findByText } = render(<SavedScreen navigation={mockNavigation} />);
    fireEvent.press(await findByText('Browse Items'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Feed', { browseItems: expect.any(String) });
  });

  it('tap listing navigates to ListingDetail', async () => {
    api.getSavedListings.mockResolvedValue([{
      id: 'listing-1', title: 'Tent', photoUrl: 'https://test.com/photo.jpg',
      photos: ['https://test.com/photo.jpg'], condition: 'good', isFree: true, pricePerDay: 0,
      owner: { id: 'user-2', firstName: 'Bob', lastName: 'Smith', profilePhotoUrl: null },
    }]);
    const SavedScreen = require('../../src/screens/SavedScreen').default;
    const { findByText } = render(<SavedScreen navigation={mockNavigation} />);
    const item = await findByText('Tent');
    fireEvent.press(item);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDetail', expect.objectContaining({ id: 'listing-1' }));
  });

  it('renders NativeHeader', () => {
    const SavedScreen = require('../../src/screens/SavedScreen').default;
    const { getAllByText } = render(<SavedScreen navigation={mockNavigation} />);
    expect(getAllByText('Saved').length).toBeGreaterThan(0);
  });

  it('calls getSavedListings on mount', async () => {
    const SavedScreen = require('../../src/screens/SavedScreen').default;
    render(<SavedScreen navigation={mockNavigation} />);
    await waitFor(() => {
      expect(api.getSavedListings).toHaveBeenCalled();
    });
  });

  it('unsaves an item without opening its detail page', async () => {
    api.getSavedListings.mockResolvedValue([{
      id: 'listing-1', title: 'Drill', photoUrl: 'https://test.com/photo.jpg',
      photos: ['https://test.com/photo.jpg'], condition: 'good', isFree: true, pricePerDay: 0,
      owner: { id: 'user-2', firstName: 'Bob', lastName: 'Smith', profilePhotoUrl: null },
    }]);
    api.unsaveListing.mockResolvedValue({});
    const SavedScreen = require('../../src/screens/SavedScreen').default;
    const { findByLabelText, queryByText } = render(<SavedScreen navigation={mockNavigation} />);
    const stopPropagation = jest.fn();
    const unsaveButton = await findByLabelText('Unsave Drill');
    await act(async () => { fireEvent.press(unsaveButton, { stopPropagation }); });
    expect(api.unsaveListing).toHaveBeenCalledWith('listing-1');
    expect(stopPropagation).toHaveBeenCalled();
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    await waitFor(() => expect(queryByText('Drill')).toBeNull());
  });

  it('shows sale prices and sold status, and keeps giveaways free', async () => {
    api.getSavedListings.mockResolvedValue([
      { id: 'sale', title: 'Table', listingType: 'sell', status: 'given_away', isAvailable: false, directFee: { amount: 50, unit: 'flat' } },
      { id: 'gift', title: 'Planter', listingType: 'giveaway', status: 'active', isAvailable: true, directFee: { amount: 20, unit: 'day' } },
    ]);
    const SavedScreen = require('../../src/screens/SavedScreen').default;
    const { findByLabelText, getByText, queryByText } = render(<SavedScreen navigation={mockNavigation} />);
    expect(await findByLabelText('$50.00 one-time price')).toBeTruthy();
    expect(getByText('$50')).toBeTruthy();
    expect(queryByText('one-time price')).toBeNull();
    expect(queryByText(/^\$20/)).toBeNull();
    expect(await findByLabelText('Free to keep')).toBeTruthy();
    expect(getByText('Sold')).toBeTruthy();
    expect(queryByText('Borrowed')).toBeNull();
  });
});

it('removes a card through the revealed swipe action, then restores it on Undo', async () => {
  const drill = { id: 'drill', title: 'Drill', isFree: true };
  api.getSavedListings.mockResolvedValue([drill]);
  let resolveRemoval;
  api.unsaveListing.mockImplementationOnce(() => new Promise(resolve => { resolveRemoval = resolve; }));
  api.saveListing.mockResolvedValue({ saved: true });
  const SavedScreen = require('../../src/screens/SavedScreen').default;
  const screen = render(<SavedScreen navigation={mockNavigation} embedded />);
  const action = await screen.findByLabelText('Remove Drill from Saved');
  expect(api.unsaveListing).not.toHaveBeenCalled();
  fireEvent.press(action);
  expect(screen.queryByText('Drill')).toBeNull();
  expect(api.unsaveListing).toHaveBeenCalledWith('drill');
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
  await act(async () => resolveRemoval({ saved: false }));
  const undo = mockShowToast.mock.calls[0][3];
  await act(async () => undo.onPress());
  expect(api.saveListing).toHaveBeenCalledWith('drill');
  expect(screen.getByText('Drill')).toBeTruthy();
});

it('restores a card on failed removal and retries a failed refresh instead of showing an empty list', async () => {
  const drill = { id: 'drill', title: 'Drill' };
  api.getSavedListings.mockRejectedValueOnce(new Error('Try later')).mockResolvedValue([drill]);
  api.unsaveListing.mockRejectedValueOnce(new Error('Offline'));
  const SavedScreen = require('../../src/screens/SavedScreen').default;
  const screen = render(<SavedScreen navigation={mockNavigation} />);
  fireEvent.press(await screen.findByText('Try again'));
  const heart = await screen.findByLabelText('Unsave Drill');
  await act(async () => { fireEvent.press(heart); });
  expect(screen.getByText('Drill')).toBeTruthy();
  expect(mockShowError).toHaveBeenCalled();
  expect(mockShowToast).not.toHaveBeenCalled();
});

it('clears the stored offset on tab reselect only when Saved is focused', async () => {
  const callbacks = {};
  const navigation = {
    ...mockNavigation,
    isFocused: jest.fn(() => false),
    addListener: (event, cb) => { callbacks[event] = cb; return jest.fn(); },
  };
  const ref = { current: 160 };
  const SavedScreen = require('../../src/screens/SavedScreen').default;
  const screen = render(<SavedScreen navigation={navigation} embedded savedOffsetRef={ref} />);
  await screen.findByText('Browse Items');
  act(() => callbacks.tabPress());
  expect(ref.current).toBe(160);
  navigation.isFocused.mockReturnValue(true);
  act(() => callbacks.tabPress());
  expect(ref.current).toBe(0);
});
