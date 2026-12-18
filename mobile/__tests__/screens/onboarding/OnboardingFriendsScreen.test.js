import React from 'react';
import { Share } from 'react-native';
import * as Contacts from 'expo-contacts/legacy';
import { APP_STORE_URL } from '../../../src/utils/invites';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../../src/services/api';

const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'free', isVerified: false, profilePhotoUrl: null, onboardingCompleted: false, onboardingStep: 2 };
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true, replace: jest.fn() };
const mockRoute = { params: {} };

jest.mock('../../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, isLoading: false, isAuthenticated: true, refreshUser: jest.fn() }) }));
jest.mock('../../../src/context/ErrorContext', () => ({ useError: () => ({ showError: jest.fn(), showToast: jest.fn() }) }));

beforeEach(() => {
  jest.clearAllMocks();
  api.matchContacts.mockResolvedValue([]);
  api.searchUsers.mockResolvedValue([]);
  api.addFriend.mockResolvedValue({});
});

describe('OnboardingFriendsScreen', () => {
  afterEach(() => { jest.restoreAllMocks(); });
  it('still checks contacts without offering invitations or showing unmatched contacts', async () => {
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [{ id: '1', firstName: 'Ava', phoneNumbers: [{ number: '5551234567' }] }] });
    const Screen = require('../../../src/screens/onboarding/OnboardingFriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={mockRoute} />);
    expect(screen.queryByTestId('Onboarding.Friends.invite')).toBeNull();
    await act(async () => fireEvent.press(screen.getByTestId('Onboarding.Friends.syncContacts')));
    expect(api.matchContacts).toHaveBeenCalledWith(['5551234567']);
    expect(screen.getByText(/No matching contacts/)).toBeTruthy();
    expect(screen.queryByText('Ava')).toBeNull();
    expect(screen.queryByText(/Invite/)).toBeNull();
  });

  it('shares the production invitation instead of a TestFlight or old App Store link', async () => {
    jest.replaceProperty(require('../../../src/utils/config'), 'ENABLE_PROFILE_SHARING', true);
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction' });
    const Screen = require('../../../src/screens/onboarding/OnboardingFriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={mockRoute} />);
    await act(async () => fireEvent.press(screen.getByTestId('Onboarding.Friends.invite')));
    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining(APP_STORE_URL) });
    expect(api.addFriend).not.toHaveBeenCalled();
    share.mockRestore();
  });
  it('renders search bar', async () => {
    const Screen = require('../../../src/screens/onboarding/OnboardingFriendsScreen').default;
    const { findByTestId } = render(<Screen navigation={mockNavigation} route={mockRoute} />);
    const bar = await findByTestId('Onboarding.Friends.searchBar');
    expect(bar).toBeTruthy();
  });

  it('renders sync contacts button', async () => {
    const Screen = require('../../../src/screens/onboarding/OnboardingFriendsScreen').default;
    const { findByTestId } = render(<Screen navigation={mockNavigation} route={mockRoute} />);
    const btn = await findByTestId('Onboarding.Friends.syncContacts');
    expect(btn).toBeTruthy();
  });

  it('renders continue button', async () => {
    const Screen = require('../../../src/screens/onboarding/OnboardingFriendsScreen').default;
    const { findByTestId } = render(<Screen navigation={mockNavigation} route={mockRoute} />);
    const btn = await findByTestId('Onboarding.Friends.continue');
    expect(btn).toBeTruthy();
  });

  it('continue navigates forward', async () => {
    const Screen = require('../../../src/screens/onboarding/OnboardingFriendsScreen').default;
    const { findByTestId } = render(<Screen navigation={mockNavigation} route={mockRoute} />);
    const btn = await findByTestId('Onboarding.Friends.continue');
    await act(async () => { fireEvent.press(btn); });
    expect(mockNavigation.navigate).toHaveBeenCalled();
  });
});
