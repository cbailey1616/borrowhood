import React from 'react';
import { FlatList, Linking, Share } from 'react-native';
import * as Contacts from 'expo-contacts/legacy';
import * as SMS from 'expo-sms';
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
  api.acceptFriendRequest.mockResolvedValue({});
});

describe('OnboardingFriendsScreen', () => {
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });
  const renderFriends = (params = {}) => {
    const Screen = require('../../../src/screens/onboarding/OnboardingFriendsScreen').default;
    return render(<Screen navigation={mockNavigation} route={{ params }} />);
  };
  const contactButton = screen => screen.getByTestId('Onboarding.Friends.syncContacts');
  const input = screen => screen.getByPlaceholderText('Search by name or email');
  const member = { id: 'member-2', firstName: 'Taylor', lastName: 'V.' };

  it('checks secondary and nameless numbers once, with aliases kept on the phone and neighbors listed only once', async () => {
    api.getSuggestedUsers.mockResolvedValueOnce([member]);
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [
      { name: 'Coach T', phoneNumbers: [{ number: '2025550111' }, { number: '+1 (202) 555-0112 x321' }] },
      { phoneNumbers: [{ number: '2025550112' }, { number: '2025550113' }, {}, { number: '911' }] },
      { firstName: 'No phone' },
    ] });
    api.matchContacts.mockResolvedValueOnce([
      { ...member, matchedPhone: '2025550112', friendship: { status: 'pending' } },
      { id: 'member-3', firstName: 'Kai', lastName: 'B.', matchedPhone: '2025550113' },
    ]);
    const screen = renderFriends({ joinedCommunityId: 'community' });
    await screen.findByText('Taylor V.');
    expect(Contacts.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(Contacts.getContactsAsync).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(contactButton(screen)));
    expect(api.matchContacts).toHaveBeenCalledWith(['2025550111', '2025550112', '2025550113']);
    expect(screen.getAllByText('Taylor V.')).toHaveLength(1);
    expect(screen.getByText('In your contacts as “Coach T”')).toBeTruthy();
    expect(screen.getByText('Request sent')).toBeTruthy();
    expect(screen.getByText('Kai B.')).toBeTruthy();
    expect(screen.getByLabelText('Search by name or email for No phone')).toBeTruthy();
    expect(screen.queryByText('Your Neighbors')).toBeNull();
    expect(api.searchUsers).not.toHaveBeenCalled();
  });

  it('offers search after denied contact access without opening settings automatically', async () => {
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    Contacts.requestPermissionsAsync.mockResolvedValueOnce({ status: 'denied', canAskAgain: false });
    const screen = renderFriends();
    await act(async () => fireEvent.press(contactButton(screen)));
    expect(screen.getByText(/still search by name or email/)).toBeTruthy();
    expect(screen.getByText('Open Settings')).toBeTruthy();
    expect(settings).not.toHaveBeenCalled();
    expect(Contacts.getContactsAsync).not.toHaveBeenCalled();
    expect(api.matchContacts).not.toHaveBeenCalled();
  });

  it('offers name or email search when there are no usable numbers', async () => {
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [{ phoneNumbers: [null, {}, { number: '123' }] }] });
    const screen = renderFriends();
    await act(async () => fireEvent.press(contactButton(screen)));
    expect(screen.getByText('No phone numbers found')).toBeTruthy();
    expect(screen.getByText('Try searching by name or email.')).toBeTruthy();
    expect(api.matchContacts).not.toHaveBeenCalled();
  });

  it('allows local entries without valid phones while skipping phone matching', async () => {
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [
      { id: 'only-email', name: 'Hiking group', emails: [{ email: 'local@example.org' }] },
      { id: 'short', name: 'Office', phoneNumbers: [{ number: '123' }] },
    ] });
    const screen = renderFriends();
    await act(async () => fireEvent.press(contactButton(screen)));
    expect(screen.getByText('Other contacts')).toBeTruthy();
    expect(screen.getByText('Hiking group')).toBeTruthy();
    expect(screen.getByText('Office')).toBeTruthy();
    expect(screen.queryByText('No phone numbers found')).toBeNull();
    expect(api.matchContacts).not.toHaveBeenCalled();
    expect(api.searchUsers).not.toHaveBeenCalled();
  });

  it('keeps directory search available if phone matching fails', async () => {
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [
      { id: 'work', name: 'Office', phoneNumbers: [{ number: '2025550199' }] },
    ] });
    api.matchContacts.mockRejectedValueOnce(new Error('offline'));
    const screen = renderFriends();
    await act(async () => fireEvent.press(contactButton(screen)));
    expect(screen.getByText('Couldn’t check contacts')).toBeTruthy();
    expect(screen.queryByText('Other contacts')).toBeNull();
    expect(screen.queryByText('On Borrowhood')).toBeNull();
    expect(input(screen)).toBeTruthy();
    expect(api.searchUsers).not.toHaveBeenCalled();
  });

  it('distinguishes a failed lookup from zero results and can retry the same email', async () => {
    api.searchUsers.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
    const screen = renderFriends();
    fireEvent.changeText(input(screen), '  taylor@example.org  ');
    await screen.findByText('Couldn’t search for people.');
    expect(screen.queryByText(/No people found/)).toBeNull();
    fireEvent.press(screen.getByText('Retry'));
    await screen.findByText(/No people found/);
    expect(api.searchUsers.mock.calls).toEqual([['taylor@example.org'], ['taylor@example.org']]);
    expect(Contacts.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('ignores a stale result that arrives after a newer name search', async () => {
    let resolveOld;
    api.searchUsers.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
      .mockResolvedValueOnce([member]);
    const screen = renderFriends();
    fireEvent.changeText(input(screen), '   T  ');
    expect(screen.queryByText(/No people found/)).toBeNull();
    fireEvent.changeText(input(screen), 'Ta');
    await waitFor(() => expect(api.searchUsers).toHaveBeenCalledWith('Ta'));
    fireEvent.changeText(input(screen), ' Taylor    Vale ');
    await screen.findByText('Taylor V.');
    expect(api.searchUsers).toHaveBeenLastCalledWith('Taylor Vale');
    await act(async () => resolveOld([{ id: 'old', firstName: 'Tara', lastName: 'D.' }]));
    expect(screen.getByText('Taylor V.')).toBeTruthy();
    expect(screen.queryByText('Tara D.')).toBeNull();
    fireEvent.press(screen.getByLabelText('Clear search'));
    expect(screen.queryByText('Taylor V.')).toBeNull();
    expect(contactButton(screen)).toBeTruthy();
  });

  it('accepts an incoming request without sending another and keeps existing friendships non-actionable', async () => {
    api.searchUsers.mockResolvedValueOnce([
      { ...member, friendship: { status: 'received', requestId: 'incoming' } },
      { id: 'member-3', firstName: 'Taylor', lastName: 'B.', friendship: { status: 'accepted' } },
    ]);
    const screen = renderFriends();
    fireEvent.changeText(input(screen), 'Taylor');
    await screen.findByText('Accept request');
    expect(screen.queryByText('Add friend')).toBeNull();
    await act(async () => fireEvent.press(screen.getByText('Accept request')));
    expect(api.acceptFriendRequest).toHaveBeenCalledWith('incoming');
    expect(api.addFriend).not.toHaveBeenCalled();
    expect(screen.getAllByText('Friends')).toHaveLength(2);
  });

  it('carries a sent request across search and contact results', async () => {
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [{ phoneNumbers: [{ number: '2025550113' }] }] });
    api.matchContacts.mockResolvedValueOnce([{ ...member, matchedPhone: '2025550113' }]);
    api.searchUsers.mockResolvedValueOnce([member]);
    const screen = renderFriends();
    await act(async () => fireEvent.press(contactButton(screen)));
    await act(async () => fireEvent.press(screen.getByText('Add friend')));
    expect(screen.getByText('Request sent')).toBeTruthy();
    fireEvent.changeText(input(screen), 'Taylor');
    await screen.findByText('Request sent');
    expect(api.addFriend).toHaveBeenCalledTimes(1);
    expect(api.addFriend).toHaveBeenCalledWith(member.id);
    expect(screen.queryByText('Add friend')).toBeNull();
  });

  it('keeps other contacts visible and searches only what the person types', async () => {
    jest.useFakeTimers();
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [
      { id: 'device-1', name: 'Soccer coach', phoneNumbers: [{ number: '2025550167' }], emails: [{ email: 'private@example.org' }] },
    ] });
    api.searchUsers.mockResolvedValueOnce([member]);
    const screen = renderFriends();
    expect(screen.queryByTestId('Onboarding.Friends.invite')).toBeNull();
    await act(async () => fireEvent.press(contactButton(screen)));
    expect(api.matchContacts.mock.calls).toEqual([[['2025550167']]]);
    expect(screen.getByText('Other contacts')).toBeTruthy();
    expect(screen.getByText('Soccer coach')).toBeTruthy();
    expect(screen.queryByText('On Borrowhood')).toBeNull();
    expect(screen.queryByText('Add friend')).toBeNull();
    expect(screen.queryByText(/Invite/)).toBeNull();
    fireEvent.press(screen.getByLabelText('Search by name or email for Soccer coach'));
    await act(async () => jest.advanceTimersByTime(500));
    expect(input(screen).props.value).toBe('');
    expect(api.searchUsers).not.toHaveBeenCalled();
    expect(api.addFriend).not.toHaveBeenCalled();
    expect(SMS.sendSMSAsync).not.toHaveBeenCalled();
    fireEvent.changeText(input(screen), 'taylor@example.org');
    await act(async () => jest.advanceTimersByTime(500));
    expect(api.searchUsers.mock.calls).toEqual([['taylor@example.org']]);
    expect(screen.getByText('Taylor V.')).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByText('Add friend')));
    expect(api.addFriend.mock.calls).toEqual([[member.id]]);
  });

  it('lists all selected contacts alongside phone matches, even past 50 entries', async () => {
    Contacts.requestPermissionsAsync.mockResolvedValueOnce({ status: 'granted', accessPrivileges: 'limited' });
    const others = Array.from({ length: 51 }, (_, index) => ({
      id: 'device-' + index, name: 'Neighbor ' + index, phoneNumbers: [{ number: String(2025550100 + index) }],
    }));
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [
      { id: 'phone-match', name: 'Coach T', phoneNumbers: [{ number: '2025550199' }] }, ...others,
    ] });
    api.matchContacts.mockResolvedValueOnce([{ ...member, matchedPhone: '2025550199' }]);
    const screen = renderFriends();
    await act(async () => fireEvent.press(contactButton(screen)));
    expect(screen.getByText('Only selected contacts are available.')).toBeTruthy();
    expect(screen.getByText('On Borrowhood')).toBeTruthy();
    expect(screen.getByText('Taylor V.')).toBeTruthy();
    expect(screen.getByText('Other contacts')).toBeTruthy();
    expect(screen.getAllByText('Add friend')).toHaveLength(1);
    // Virtualized rows after the first page are not mounted in the test renderer.
    const rows = screen.UNSAFE_getByType(FlatList).props.data.filter(row => row.type === 'contact');
    expect(rows).toHaveLength(51);
    expect(rows.map(row => row.name)).toEqual(expect.arrayContaining(others.map(contact => contact.name)));
    expect(api.searchUsers).not.toHaveBeenCalled();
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
