import React from 'react';
import { Linking } from 'react-native';
import { render, fireEvent, waitFor, act, within } from '@testing-library/react-native';
import { BASE_URL } from '../../src/utils/config';
import api from '../../src/services/api';
import useBiometrics from '../../src/hooks/useBiometrics';
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0', nativeBuildVersion: '999' }));

const mockLogout = jest.fn();
const mockUser = {
  id: 'user-1', firstName: 'Test', lastName: 'User', email: 'test@test.com',
  subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null,
  onboardingCompleted: true, rating: 4.5, ratingCount: 10, totalTransactions: 5,
  isFounder: false, referralCode: 'BH-TEST',
};
const mockRefreshUser = jest.fn();
const mockShowError = jest.fn();

const mockNavigation = {
  navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(),
  addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }),
  dispatch: jest.fn(), canGoBack: () => true,
};

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser, isLoading: false, isAuthenticated: true,
    logout: mockLogout, refreshUser: mockRefreshUser,
  }),
}));
jest.mock('../../src/context/ErrorContext', () => ({
  useError: () => ({ showError: mockShowError, showToast: jest.fn() }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  delete mockUser.displayName;
  delete mockUser.endorsement;
  delete mockUser.isAdmin;
  mockUser.totalTransactions = 5;
  mockUser.isVerified = true;
  mockRefreshUser.mockResolvedValue(mockUser);
});

describe('ProfileScreen', () => {
  it('clears the local session after confirmed deletion even if push revocation must retry later', async () => {
    api.deleteAccount = jest.fn().mockResolvedValueOnce({ success:true });
    mockLogout.mockResolvedValueOnce(true);
    const Screen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(screen.getByText('Delete account'));
    fireEvent.press(screen.getByText('Delete my account'));
    await waitFor(() => expect(mockLogout).toHaveBeenCalledWith({ sessionExpired:true }));
    expect(api.deleteAccount).toHaveBeenCalledTimes(1);
    expect(useBiometrics.mock.results.reduce((count, result) => count + result.value.disableBiometrics.mock.calls.length, 0)).toBe(1);
  });
  it('renders user name', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { getByTestId } = render(<ProfileScreen navigation={mockNavigation} />);
    expect(getByTestId('Profile.header.name')).toBeTruthy();
  });
  it('restores woodland artwork behind the semibold profile heading', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<ProfileScreen navigation={mockNavigation} />);
    expect(screen.getByTestId('Woodland.artwork', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Profile')).toHaveStyle({ fontFamily: 'DMSans_600SemiBold' });
  });

  it('shows verified badge when user.isVerified', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { getByLabelText } = render(<ProfileScreen navigation={mockNavigation} />);
    expect(getByLabelText('Verified identity')).toBeTruthy();
  });

  it('shows a refreshed display name while retaining the verified badge', () => {
    mockUser.displayName = 'New public name';
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { getByText, queryByText, getByLabelText } = render(<ProfileScreen navigation={mockNavigation} />);
    expect(getByText('New public name')).toBeTruthy();
    expect(getByText('NN')).toBeTruthy();
    expect(queryByText('TU')).toBeNull();
    expect(getByLabelText('Change profile photo')).toBeEnabled();
    expect(queryByText('Test User')).toBeNull();
    expect(getByLabelText('Verified identity')).toBeTruthy();
  });

  it('keeps voluntary verification available in Profile after setup', () => {
    mockUser.isVerified = false;
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<ProfileScreen navigation={mockNavigation} />);
    expect(screen.queryByLabelText('Verified identity')).toBeNull();
    fireEvent.press(screen.getByTestId('Profile.verifyBanner'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('IdentityVerification', { source: 'profile' });
  });

  it('shows rank and exchange history beneath the name and verification', () => {
    mockUser.endorsement = { count: 10, percent: 90, score: 85 };
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<ProfileScreen navigation={mockNavigation} />);
    const identity = within(screen.getByTestId('MemberSummary.identity'));
    expect(identity.getByTestId('Profile.header.name')).toBeTruthy();
    expect(identity.getByLabelText('Verified identity')).toBeTruthy();
    expect(screen.getByText('90% positive · 10 ratings')).toBeTruthy();
    expect(screen.queryByText('Good')).toBeNull();
    expect(screen.getByText('Archer')).toBeTruthy();
    expect(screen.getByText('5 completed exchanges')).toBeTruthy();
  });

  // Subscription menu hidden when ENABLE_PAID_TIERS = false
  it('hides subscription menu when paid tiers disabled', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { queryByTestId } = render(<ProfileScreen navigation={mockNavigation} />);
    expect(queryByTestId('Profile.menu.subscription')).toBeNull();
  });

  it('opens My neighborhoods from the profile', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<ProfileScreen navigation={mockNavigation} />);
    fireEvent.press(screen.getByText('My neighborhoods'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('MyCommunity');
  });
  it('Edit profile menu item navigates', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { getByText } = render(<ProfileScreen navigation={mockNavigation} />);
    fireEvent.press(getByText('Edit profile'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('EditProfile');
  });

  it('Friends menu item navigates', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { getByText } = render(<ProfileScreen navigation={mockNavigation} />);
    fireEvent.press(getByText('Friends'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Friends');
  });

  it('keeps payment setup out of the free launch', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { queryByText } = render(<ProfileScreen navigation={mockNavigation} />);
    expect(queryByText('Payment Methods')).toBeNull();
  });

  it('Sign Out shows confirmation ActionSheet', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { getByTestId, getByText } = render(<ProfileScreen navigation={mockNavigation} />);
    fireEvent.press(getByTestId('Profile.menu.signOut'));
    // ActionSheet should render
    expect(getByText('Are you sure you want to sign out?')).toBeTruthy();
  });

  it('keeps email with account editing', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { getByText } = render(<ProfileScreen navigation={mockNavigation} />);
    expect(getByText('test@test.com')).toBeTruthy();
  });

  it('refreshes your score when returning to Profile without refetching on every render', async () => {
    mockUser.endorsement = { count: 0, percent: null, score: null, completedCount: 2 };
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<ProfileScreen navigation={mockNavigation} />);
    expect(screen.getByLabelText('New neighbor. 2 completed exchanges')).toBeTruthy();
    expect(mockRefreshUser).toHaveBeenCalledTimes(1);
    const onFocus = mockNavigation.addListener.mock.calls.find(([event]) => event === 'focus')[1];
    mockRefreshUser.mockImplementationOnce(async () => {
      mockUser.endorsement = { count: 0, percent: null, score: 74, completedCount: 3 };
      return mockUser;
    });
    await act(async () => { onFocus(); });
    screen.rerender(<ProfileScreen navigation={mockNavigation} />);
    expect(mockRefreshUser).toHaveBeenCalledTimes(2);
    expect(screen.getByText('3 completed exchanges')).toBeTruthy();
    expect(screen.getByText('Jester')).toBeTruthy();
    expect(screen.queryByText(/% positive/)).toBeNull();
    expect(screen.queryByLabelText('New neighbor. 2 completed exchanges')).toBeNull();
    expect(screen.queryByText('New neighbor')).toBeNull();
  });

  it('opens and dismisses the rank explanation from your current rank', () => {
    mockUser.endorsement = { count: 10, percent: 90, score: 85 };
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<ProfileScreen navigation={mockNavigation} />);
    fireEvent.press(screen.getByLabelText('Neighbor rank: Archer. 5 completed exchanges. 90% positive · 10 ratings'));
    expect(screen.getByText('Neighbor rating')).toBeTruthy();
    expect(screen.getByText('Outlaw')).toBeTruthy();
    expect(screen.getByText('Robin')).toBeTruthy();
    expect(screen.getByLabelText('Outlaw, Needs work')).toBeTruthy();
    expect(screen.getByLabelText('Robin, Excellent')).toBeTruthy();
    expect(screen.queryByText('Starting point')).toBeNull();
    expect(screen.queryByText('New neighbor')).toBeNull();
    expect(screen.getByLabelText('Archer, Good, Current')).toBeTruthy();
    expect(screen.getByText('Your neighbor journey')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Close rank explanation'));
    expect(screen.queryByText('Neighbor rating')).toBeNull();
    expect(screen.getByLabelText('Neighbor rank: Archer. 5 completed exchanges. 90% positive · 10 ratings')).toBeTruthy();
  });

  it('displays version number', () => {
    const ProfileScreen = require('../../src/screens/ProfileScreen').default;
    const { getByText } = render(<ProfileScreen navigation={mockNavigation} />);
    expect(getByText('Borrowhood 1.0.0 · Build 999')).toBeTruthy();
  });
});

describe('Profile admin tools', () => {
  afterEach(() => jest.restoreAllMocks());

  it('hides all admin tools until an administrator is confirmed and after access is removed', () => {
    const Screen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    expect(screen.queryByText('Admin')).toBeNull();
    mockUser.isAdmin = true;
    screen.rerender(<Screen navigation={mockNavigation} />);
    fireEvent.press(screen.getByText('Reports'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('AdminReports');
    fireEvent.press(screen.getByText('30-day summary'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Insights');
    mockUser.isAdmin = false;
    screen.rerender(<Screen navigation={mockNavigation} />);
    for (const title of ['Admin', 'Dashboard', 'Reports', '30-day summary']) {
      expect(screen.queryByText(title)).toBeNull();
    }
  });

  it('opens the dashboard in the browser without sharing mobile account details or tokens', () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    mockUser.isAdmin = true;
    const Screen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(screen.getByRole('link', { name: 'Dashboard, opens in your browser' }));
    expect(open.mock.calls).toEqual([[`${BASE_URL}/admin`]]);
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  it('offers a retry and the dashboard address when the browser cannot open', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValue();
    mockUser.isAdmin = true;
    const Screen = require('../../src/screens/ProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(screen.getByText('Dashboard'));
    await waitFor(() => expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({
      message: expect.stringContaining(`${BASE_URL}/admin`),
      primaryAction: 'Try again',
    })));
    await mockShowError.mock.calls[0][0].onPrimaryPress();
    expect(open).toHaveBeenCalledTimes(2);
  });
});

it.each([0, 2])('shows a new member without a countdown after %i completed exchanges', completedCount => {
  mockUser.endorsement = { completedCount };
  const Profile = require('../../src/screens/ProfileScreen').default;
  const screen = render(<Profile navigation={mockNavigation} />);
  expect(screen.getByText('New neighbor')).toBeTruthy();
  expect(screen.getByText(`${completedCount} completed exchanges`)).toBeTruthy();
  expect(screen.queryByText(/until your first rank/)).toBeNull();
});
