import React from 'react';
import { AppState } from 'react-native';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';

const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null };
const mockNavigation = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true, isFocused: () => true };
const mockShowError = jest.fn();

jest.mock('@react-navigation/elements', () => ({ useHeaderHeight: () => 88 }));

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, isLoading: false, isAuthenticated: true }),
}));
jest.mock('../../src/context/ErrorContext', () => ({
  useError: () => ({ showError: mockShowError, showToast: jest.fn() }),
}));

const mockListing = {
  id: 'l-1',
  title: 'Camera',
  description: 'DSLR',
  condition: 'good',
  photos: ['https://test.com/photo.jpg'],
  isFree: true,
  pricePerDay: 0,
  depositAmount: 0,
  minDuration: 1,
  maxDuration: 14,
  visibility: 'close_friends',
  isAvailable: true,
  isOwner: false,
  owner: {
    id: 'user-2',
    firstName: 'Alice',
    lastName: 'Jones',
    profilePhotoUrl: null,
    isVerified: true,
    rating: 4.8,
    ratingCount: 5,
    totalTransactions: 10,
  },
  category: { id: 'cat-1', name: 'Electronics' },
  timesBorrowed: 3,
  createdAt: new Date().toISOString(),
};

beforeEach(() => {
  AppState.currentState = 'active';
  jest.clearAllMocks();
  mockUser.isVerified = true;
  api.getListing.mockResolvedValue(mockListing);
  api.createTransaction.mockResolvedValue({ id: 'txn-1' });
  api.checkSubscriptionAccess.mockResolvedValue({ canAccess: true, nextStep: null });
});

describe('Borrow Flow Integration', () => {
  it('listing detail shows borrow button for non-owner', async () => {
    const ListingDetailScreen = require('../../src/screens/ListingDetailScreen').default;
    const route = { params: { id: 'l-1' } };
    const { findByTestId } = render(
      <ListingDetailScreen navigation={mockNavigation} route={route} />
    );
    await findByTestId('ListingDetail.button.borrow');
  });

  it('borrow request screen shows listing info', async () => {
    const BorrowRequestScreen = require('../../src/screens/BorrowRequestScreen').default;
    const route = { params: { listing: mockListing } };
    const { findByText } = render(
      <BorrowRequestScreen navigation={mockNavigation} route={route} />
    );
    await findByText('Camera');
  });

  it('submitting borrow request creates transaction', async () => {
    const BorrowRequestScreen = require('../../src/screens/BorrowRequestScreen').default;
    const route = { params: { listing: mockListing } };
    const { findByLabelText, getByText } = render(
      <BorrowRequestScreen navigation={mockNavigation} route={route} />
    );
    const input = await findByLabelText('Private message to owner');
    fireEvent.changeText(input, 'Need for a trip!');
    await act(async () => {
      fireEvent.press(getByText('Send Request'));
    });
    expect(api.createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ listingId: 'l-1' })
    );
  });

  it('transaction detail shows pending status after request', async () => {
    api.getTransaction.mockResolvedValue({
      id: 'txn-1',
      status: 'pending',
      isBorrower: true,
      isLender: false,
      listing: {
        id: 'l-1',
        title: 'Camera',
        condition: 'good',
        photos: ['https://test.com/photo.jpg'],
      },
      borrower: { id: 'user-1', firstName: 'Test', lastName: 'User', profilePhotoUrl: null },
      lender: { id: 'user-2', firstName: 'Alice', lastName: 'Jones', profilePhotoUrl: null },
      message: 'Need for a trip!',
      isFree: true,
      totalAmount: 0,
      depositAmount: 0,
      rentalFee: 0,
      dailyRate: 0,
      rentalDays: 7,
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 7 * 86400000).toISOString(),
      createdAt: new Date().toISOString(),
    });
    const TransactionDetailScreen = require('../../src/screens/TransactionDetailScreen').default;
    const route = { params: { id: 'txn-1' } };
    const { getByText } = render(
      <TransactionDetailScreen navigation={mockNavigation} route={route} />
    );
    await waitFor(() => {
      expect(getByText('Waiting for Alice')).toBeTruthy();
      expect(getByText('Message Alice')).toBeTruthy();
      expect(getByText('Cancel request')).toBeTruthy();
    });
  });

  it('submits an accessible Town giveaway without the obsolete subscription gate', async () => {
    mockUser.isVerified = false;
    api.checkSubscriptionAccess.mockResolvedValue({ canAccess: false, requiredTier: 'plus' });
    const BorrowRequestScreen = require('../../src/screens/BorrowRequestScreen').default;
    const route = { params: { listing: { ...mockListing, listingType: 'giveaway', visibility: 'town' } } };
    const screen = render(<BorrowRequestScreen navigation={mockNavigation} route={route} />);
    const submit = await screen.findByText('Request Item');
    await act(async () => fireEvent.press(submit));
    expect(api.checkSubscriptionAccess).not.toHaveBeenCalled();
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ listingId: 'l-1' }));
    expect(mockNavigation.replace).toHaveBeenCalledWith('TransactionDetail', { id: 'txn-1' });
    expect(mockShowError).not.toHaveBeenCalled();
  });
});
