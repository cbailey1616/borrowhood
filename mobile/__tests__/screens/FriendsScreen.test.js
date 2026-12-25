import React from 'react';
import { AppState, Linking } from 'react-native';
import { Image } from 'expo-image';
import * as Contacts from 'expo-contacts/legacy';
import * as SMS from 'expo-sms';
import { createProfileLink } from '../../src/utils/profileLinks';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';
const mockUser = { id: '10000000-0000-4000-8000-000000000001', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null };
const mockShowError = jest.fn();
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };
jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: mockShowError, showToast: jest.fn() }) }));
beforeEach(() => {
  jest.clearAllMocks();
  api.getFriends.mockResolvedValue([]);
  api.getFriendRequests.mockResolvedValue([]);
  api.searchUsers.mockResolvedValue([]);
  api.addFriend.mockReset().mockResolvedValue({ status: 'pending' });
  api.acceptFriendRequest.mockReset().mockResolvedValue({});
  api.declineFriendRequest.mockReset().mockResolvedValue({});
  api.removeFriend.mockReset().mockResolvedValue({});
});
describe('FriendsScreen', () => {
  const route = { params: {} };
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });
  it('opens an invitation to your profile without sending a friend request or accessing contacts', async () => {
    jest.replaceProperty(require('../../src/utils/config'), 'ENABLE_PROFILE_SHARING', true);
    SMS.isAvailableAsync.mockResolvedValue(true);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    fireEvent.press(screen.getByLabelText('Invite by text'));
    await waitFor(() => expect(SMS.sendSMSAsync).toHaveBeenCalledWith([], expect.stringContaining(createProfileLink(mockUser.id))));
    expect(api.addFriend).not.toHaveBeenCalled();
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
  });
  it('fetches friends on mount', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => { expect(api.getFriends).toHaveBeenCalled(); });
  });
  it('shows empty friends state', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const { findByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByText('Good neighbors start with a hello');
  });
  it('opens a friend’s profile from their initials when no photo is set', async () => {
    api.getFriends.mockResolvedValue([{ id: 'user-2', firstName: 'Alice', lastName: 'Jones', profilePhotoUrl: null }]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const { findByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByText(/Alice/);
    fireEvent.press(await findByText('AJ'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('UserProfile', { id: 'user-2' });
  });
  it('opens Friends with a profile photo and keeps the row usable if the photo fails', async () => {
    const uri = 'https://example.com/alice.jpg';
    api.getFriends.mockResolvedValue([{ id: 'user-2', firstName: 'Alice', lastName: 'Jones', profilePhotoUrl: uri }]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Alice Jones');
    const photo = () => screen.UNSAFE_queryAllByType(Image).find(image => (image.props.source?.uri ?? image.props.source) === uri);
    expect(photo()).toBeTruthy();
    expect(screen.queryByText('AJ')).toBeNull();
    fireEvent(photo(), 'error');
    expect(photo()).toBeUndefined();
    expect(screen.getByText('AJ')).toBeTruthy();
    fireEvent.press(screen.getByText('Alice Jones'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('UserProfile', { id: 'user-2' });
  });
  it('finds people from empty Friends and sends a request without opening contacts', async () => {
    api.searchUsers.mockResolvedValue([{ id: 'sam', firstName: 'Sam', lastName: 'B.' }]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    const input = screen.getByPlaceholderText('Name or email');
    const button = screen.getByRole('button', { name: 'Search' });
    expect(screen.queryByLabelText('Add friends')).toBeNull();
    fireEvent.press(button);
    fireEvent.changeText(input, ' S  ');
    fireEvent.press(button);
    expect(screen.getByText('Enter at least 2 characters to search Borrowhood.')).toBeTruthy();
    expect(api.searchUsers).not.toHaveBeenCalled();
    fireEvent.changeText(input, ' Sam   B.  ');
    expect(screen.getByLabelText('Searching Borrowhood')).toBeTruthy();
    expect(screen.queryByText('No results found')).toBeNull();
    expect(api.searchUsers).not.toHaveBeenCalled();
    await screen.findByText('Sam B.');
    expect(api.searchUsers).toHaveBeenCalledWith('Sam B');
    expect(screen.getByText('On Borrowhood')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Add Sam as a friend'));
    await screen.findByText('Request sent');
    expect(api.addFriend).toHaveBeenCalledWith('sam');
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('submits immediately by button or keyboard without clearing, repeating or showing late results', async () => {
    jest.useFakeTimers();
    let finishFirst;
    api.searchUsers.mockImplementationOnce(() => new Promise(resolve => { finishFirst = resolve; }))
      .mockResolvedValueOnce([{ id: 'robin', firstName: 'Robin', lastName: 'Z.' }]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    const input = screen.getByLabelText('Search Borrowhood by name or email');
    const button = screen.getByRole('button', { name: 'Search' });
    fireEvent.changeText(input, 'Robin');
    fireEvent.press(button);
    expect(api.searchUsers).toHaveBeenCalledWith('Robin');
    fireEvent.press(button);
    expect(api.searchUsers).toHaveBeenCalledTimes(1);
    fireEvent.changeText(input, ' robin.z@example.org ');
    fireEvent(input, 'submitEditing');
    expect(api.searchUsers).toHaveBeenLastCalledWith('robin.z@example.org');
    expect(screen.getByDisplayValue(' robin.z@example.org ')).toBeTruthy();
    await act(async () => finishFirst([{ id: 'other', firstName: 'Robin', lastName: 'D.' }]));
    fireEvent.press(button);
    await act(async () => jest.advanceTimersByTime(400));
    expect(api.searchUsers).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Robin Z.')).toBeTruthy();
    expect(screen.queryByText('Robin D.')).toBeNull();
    fireEvent.press(screen.getByLabelText('Clear search'));
    expect(screen.queryByText('Robin Z.')).toBeNull();
    expect(screen.getByText('Good neighbors start with a hello')).toBeTruthy();
  });

  it('keeps local friends first, includes full-name matches once and preserves request actions', async () => {
    const local = { id: 'al', firstName: 'Alex', lastName: 'J.' };
    const alias = { id: 'alias', firstName: 'Blue Jay' };
    const incoming = { id: 'ally', firstName: 'Ally', friendship: { status: 'received', requestId: 'invite' } };
    api.getFriends.mockResolvedValue([local, alias]);
    api.searchUsers.mockResolvedValue([
      incoming, { ...local, isFriend: true }, { ...alias, isFriend: true },
      { id: 'alec', firstName: 'Alec', friendship: { status: 'pending' } },
    ]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Alex J.');
    fireEvent.changeText(screen.getByPlaceholderText('Name or email'), 'AL');
    expect(screen.getByLabelText('Manage friendship with Alex')).toBeTruthy();
    expect(screen.queryByText('Blue Jay')).toBeNull();
    await screen.findByText('Request sent');
    expect(screen.getAllByRole('header').map(header => header.props.children)).toEqual(['Your friends', 'On Borrowhood']);
    expect(screen.getAllByText('Alex J.')).toHaveLength(1);
    expect(screen.getByLabelText('Manage friendship with Blue Jay')).toBeTruthy();
    api.getFriends.mockResolvedValue([local, alias, incoming]);
    fireEvent.press(screen.getByLabelText('Accept request from Ally'));
    await screen.findByLabelText('Manage friendship with Ally');
    expect(screen.getAllByText('Ally')).toHaveLength(1);
    expect(api.acceptFriendRequest).toHaveBeenCalledWith('invite');
    expect(api.addFriend).not.toHaveBeenCalled();
  });

  it('looks again after a miss if a friend has just joined', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    fireEvent.changeText(screen.getByPlaceholderText('Name or email'), 'Ash');
    fireEvent.press(screen.getByLabelText('Search'));
    await screen.findByText('No results found');
    api.searchUsers.mockResolvedValueOnce([{ id: 'ash', firstName: 'Ash', lastName: 'Q.' }]);
    fireEvent.press(screen.getByLabelText('Search'));
    await screen.findByText('Ash Q.');
    expect(api.searchUsers).toHaveBeenCalledTimes(2);
  });

  it('retains matching friends during a failed lookup and retries without a false empty state', async () => {
    api.getFriends.mockResolvedValue([{ id: 'lee', firstName: 'Lee' }]);
    api.searchUsers.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([{ id: 'leo', firstName: 'Leo' }]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Lee');
    fireEvent.changeText(screen.getByPlaceholderText('Name or email'), 'Le');
    fireEvent.press(screen.getByLabelText('Search'));
    await screen.findByText('Couldn’t search for people.');
    expect(screen.getByText('Lee')).toBeTruthy();
    expect(screen.queryByText('No results found')).toBeNull();
    fireEvent.press(screen.getByText('Retry'));
    await screen.findByText('Leo');
    expect(screen.queryByText('Couldn’t search for people.')).toBeNull();
    expect(api.searchUsers).toHaveBeenCalledTimes(2);
  });

  it('opens search from the Requests Add menu and returns without keeping the search filter', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('tab', { name: 'Requests' }));
    fireEvent.press(screen.getByLabelText('Add friends'));
    fireEvent.press(screen.getByLabelText('Search people'));
    expect(screen.getByPlaceholderText('Search by name or email')).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText('Search by name or email'), 'Alice');
    await waitFor(() => expect(api.searchUsers).toHaveBeenCalledWith('Alice'));
    await act(async () => fireEvent.press(screen.getByLabelText('Back to friends')));
    expect(screen.getByText('Good neighbors start with a hello')).toBeTruthy();
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
  });
  it('requests contact access only after choosing From contacts', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('From contacts'));
    await waitFor(() => expect(Contacts.requestPermissionsAsync).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(Contacts.getContactsAsync).toHaveBeenCalledTimes(1));
  });

  it('offers a contacts shortcut for a missed search and a way back when permission is denied', async () => {
    Contacts.getPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    fireEvent.changeText(screen.getByPlaceholderText('Name or email'), 'Garden club');
    fireEvent.press(screen.getByLabelText('Search'));
    await screen.findByText('No results found');
    expect(screen.getByText(/full signup email.*saved them under another name/)).toBeTruthy();
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('From contacts'));
    await screen.findByText('Allow contact access');
    expect(screen.getByText('Open Settings')).toBeTruthy();
    expect(Contacts.getContactsAsync).not.toHaveBeenCalled();
    expect(api.matchContacts).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Search by name or email'));
    expect(screen.getByPlaceholderText('Search by name or email').props.value).toBe('');
  });

  it('rechecks access after returning from Settings without matching contacts on unrelated app resumes', async () => {
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const state = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
    Contacts.getPermissionsAsync.mockResolvedValueOnce({ status: 'denied' }).mockResolvedValueOnce({ status: 'granted' });
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [] });
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTab: 'contacts' } }} />);
    await screen.findByText('Allow contact access');
    const onChange = state.mock.calls.find(([name]) => name === 'change')[1];
    await act(async () => onChange('active'));
    expect(Contacts.getPermissionsAsync).toHaveBeenCalledTimes(1);
    await act(async () => fireEvent.press(screen.getByText('Open Settings')));
    expect(settings).toHaveBeenCalledTimes(1);
    await act(async () => onChange('active'));
    await screen.findByText('No matching contacts');
    expect(Contacts.getContactsAsync).toHaveBeenCalledTimes(1);
  });

  it('matches unique phone numbers and filters selected contacts locally by saved or account name', async () => {
    jest.useFakeTimers();
    Contacts.getPermissionsAsync.mockResolvedValueOnce({ status: 'granted', accessPrivileges: 'limited' });
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [
      { phoneNumbers: [{ number: '2025550147' }] },
      { name: 'Garden Club', phoneNumbers: [
        { number: '123' }, { number: '+1 (202) 555-0147 ext. 23' }, { number: '2025550147' },
      ] },
      { firstName: 'Local', lastName: 'Gardener', phoneNumbers: [{ number: '202-555-0147' }] },
      { name: 'Book Club', phoneNumbers: [{ number: '202-555-0136' }] },
    ] });
    api.matchContacts.mockResolvedValueOnce([
      { id: 'drew', firstName: 'Drew', lastName: 'P.', matchedPhone: '2025550147' },
      { id: 'sage', firstName: 'Sage', lastName: 'Q.', matchedPhone: '2025550136' },
    ]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    fireEvent.press(screen.getByLabelText('From contacts'));
    await screen.findByText('Drew P.');
    expect(api.matchContacts.mock.calls).toEqual([[['2025550147', '2025550136']]]);
    expect(screen.getByText('Only selected contacts are available.')).toBeTruthy();
    expect(screen.getByText('In your contacts as “Garden Club”')).toBeTruthy();
    expect(Contacts.requestPermissionsAsync).not.toHaveBeenCalled();
    const filter = screen.getByLabelText('Filter contacts by saved or profile name');
    fireEvent.changeText(filter, '  GARDEN  club ');
    expect(screen.getByText('Drew P.')).toBeTruthy();
    expect(screen.queryByText('Sage Q.')).toBeNull();
    fireEvent.changeText(filter, 'local gar');
    expect(screen.getByText('In your contacts as “Local Gardener”')).toBeTruthy();
    fireEvent.changeText(filter, 'sage q.');
    expect(screen.getByText('Sage Q.')).toBeTruthy();
    expect(screen.queryByText('Drew P.')).toBeNull();
    await act(async () => jest.advanceTimersByTime(400));
    fireEvent.press(screen.getByText('Search by name or email'));
    expect(screen.getByPlaceholderText('Search by name or email').props.value).toBe('');
    await act(async () => jest.advanceTimersByTime(400));
    expect(api.searchUsers).not.toHaveBeenCalled();
    expect(api.matchContacts).toHaveBeenCalledTimes(1);
  });

  it('renders requests tab', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const { findByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByText('Requests');
  });

  it('opens your personal QR code from Friends without requesting contact access', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    expect(screen.queryByLabelText('Invite by text')).toBeNull();
    fireEvent.press(screen.getByLabelText('My QR code'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('MyQRCode');
    expect(mockNavigation.navigate).toHaveBeenCalledTimes(1);
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('shows unmatched contacts and starts a blank search without sending the saved name or email', async () => {
    jest.useFakeTimers();
    Contacts.getPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [
      { id: 'local-ava', name: 'Ava from soccer', phoneNumbers: [{ number: '+1 202-555-0109' }], emails: [{ email: 'private@example.org' }] },
    ] });
    api.matchContacts.mockResolvedValueOnce([]);
    api.searchUsers.mockResolvedValueOnce([{ id: 'ava-member', firstName: 'Avery', lastName: 'B.' }]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTab: 'contacts' } }} />);
    await screen.findByText('Ava from soccer');
    expect(api.matchContacts.mock.calls).toEqual([[['2025550109']]]);
    expect(screen.getByText('Other contacts')).toBeTruthy();
    expect(screen.queryByText('On Borrowhood')).toBeNull();
    expect(screen.queryByText('No matching contacts')).toBeNull();
    expect(screen.queryByText('Add friend')).toBeNull();
    expect(screen.queryByText(/Invite/)).toBeNull();
    fireEvent.changeText(screen.getByLabelText('Filter contacts by saved or profile name'), 'soccer');
    await act(async () => jest.advanceTimersByTime(500));
    fireEvent.press(screen.getByLabelText('Search by name or email for Ava from soccer'));
    await act(async () => jest.advanceTimersByTime(500));
    const field = screen.getByLabelText('Search people by name or email');
    expect(field.props.value).toBe('');
    expect(api.searchUsers).not.toHaveBeenCalled();
    expect(api.addFriend).not.toHaveBeenCalled();
    expect(SMS.sendSMSAsync).not.toHaveBeenCalled();
    fireEvent.changeText(field, 'avery@example.org');
    await act(async () => jest.advanceTimersByTime(500));
    expect(api.searchUsers.mock.calls).toEqual([['avery@example.org']]);
    await act(async () => fireEvent.press(screen.getByLabelText('Add Avery as a friend')));
    expect(api.addFriend.mock.calls).toEqual([['ava-member']]);
  });

  it('separates directory members and saved contacts even when device and account IDs collide', async () => {
    Contacts.getPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [
      { id: 'phone-1', name: 'Garden Club', phoneNumbers: [{ number: '2025550110' }] },
      { id: 'sam', name: 'Pat', phoneNumbers: [{ number: '2025550111' }] },
      { id: 'phone-2', name: 'Pat at work', phoneNumbers: [{ number: '+1 202-555-0111' }] },
    ] });
    api.matchContacts.mockResolvedValueOnce([
      { id: 'sam', firstName: 'Sam', lastName: 'B.', matchedPhone: '2025550110' },
    ]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTab: 'contacts' } }} />);
    await screen.findByText('On Borrowhood');
    expect(screen.getByText('Other contacts')).toBeTruthy();
    expect(screen.getByText('In your contacts as “Garden Club”')).toBeTruthy();
    expect(screen.getAllByText('Add friend')).toHaveLength(1);
    expect(screen.getByLabelText('Search by name or email for Pat')).toBeTruthy();
    expect(screen.getByLabelText('Search by name or email for Pat at work')).toBeTruthy();
    expect(api.matchContacts.mock.calls).toEqual([[['2025550110', '2025550111']]]);
    await act(async () => fireEvent.press(screen.getByLabelText('Add Sam as a friend')));
    expect(api.addFriend.mock.calls).toEqual([['sam']]);
    expect(screen.getByText('Request sent')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Search by name or email for Pat'));
    expect(screen.getByPlaceholderText('Search by name or email').props.value).toBe('');
    expect(api.addFriend).toHaveBeenCalledTimes(1);
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    expect(api.searchUsers).not.toHaveBeenCalled();
  });

  it('keeps contacts with no usable phone searchable locally without any number lookup', async () => {
    Contacts.getPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [
      { id: 'email-only', firstName: 'April', lastName: 'Gardener', emails: [{ email: 'private@example.org' }] },
      { id: 'short', name: 'Desk', phoneNumbers: [{ number: '123' }] },
    ] });
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTab: 'contacts' } }} />);
    await screen.findByText('April Gardener');
    expect(screen.getByText('Desk')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Filter contacts by saved or profile name'), '  GARdener ');
    expect(screen.queryByText('Desk')).toBeNull();
    expect(screen.getByLabelText('Search by name or email for April Gardener')).toBeTruthy();
    expect(screen.queryByText(/Invite/)).toBeNull();
    expect(api.matchContacts).not.toHaveBeenCalled();
    expect(api.searchUsers).not.toHaveBeenCalled();
  });

  const request = { id: 'alice', requestId: 'request-alice', firstName: 'Alice', lastName: 'Jones' };
  it.each([
    ['Accept', 'acceptFriendRequest'],
    ['Decline', 'declineFriendRequest'],
  ])('%s responds to the request and removes it from the pending list', async (label, method) => {
    api.getFriendRequests.mockResolvedValue([request]);
    let finishRequest;
    api[method].mockImplementationOnce(() => new Promise(resolve => { finishRequest = resolve; }));
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTab: 'requests' } }} />);
    await screen.findByText('Alice Jones');
    expect(screen.getByText('Accept')).toBeTruthy();
    expect(screen.getByText('Decline')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: `${label} request from Alice` }));
    expect(api[method]).toHaveBeenCalledWith('request-alice');
    expect(screen.getByLabelText('Accept request from Alice').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Decline request from Alice').props.accessibilityState.disabled).toBe(true);
    if (label === 'Accept') api.getFriends.mockResolvedValue([request]);
    await act(async () => finishRequest({}));
    expect(screen.queryByText('Alice Jones')).toBeNull();
    expect(screen.getByText('No pending requests')).toBeTruthy();
    if (label === 'Accept') {
      fireEvent.press(screen.getByRole('tab', { name: 'Friends' }));
      await screen.findByText('Alice Jones');
    }
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  it('keeps a failed friend request action available to retry', async () => {
    api.getFriendRequests.mockResolvedValue([request]);
    api.declineFriendRequest.mockRejectedValueOnce(new Error('offline'));
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTab: 'requests' } }} />);
    await screen.findByText('Alice Jones');
    await act(async () => fireEvent.press(screen.getByLabelText('Decline request from Alice')));
    expect(mockShowError).toHaveBeenCalledWith('Could not decline request', 'Please try again.');
    expect(screen.getByText('Alice Jones')).toBeTruthy();
    expect(screen.getByLabelText('Decline request from Alice').props.accessibilityState.disabled).toBe(false);
    await act(async () => fireEvent.press(screen.getByLabelText('Decline request from Alice')));
    expect(screen.getByText('No pending requests')).toBeTruthy();
    expect(api.declineFriendRequest).toHaveBeenCalledTimes(2);
  });

  it('opens profiles separately from friendship management and confirms removal', async () => {
    api.getFriends.mockResolvedValue([request]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Alice Jones');
    fireEvent.press(screen.getByLabelText('Manage friendship with Alice'));
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Keep friend' }));
    expect(api.removeFriend).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Alice Jones'));
    expect(mockNavigation.navigate).toHaveBeenCalledTimes(1);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('UserProfile', { id: 'alice' });
    fireEvent.press(screen.getByLabelText('Manage friendship with Alice'));
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Remove friend' })));
    expect(api.removeFriend).toHaveBeenCalledWith('alice');
    expect(screen.queryByText('Alice Jones')).toBeNull();
  });
});

it('distinguishes incoming and outgoing requests in search and accepts only the selected incoming request', async () => {
  api.searchUsers.mockResolvedValue([
    { id: 'a', firstName: 'Alex', friendship: { status: 'pending' } },
    { id: 'b', firstName: 'Ally', friendship: { status: 'received', requestId: 'incoming' } },
    { id: 'c', firstName: 'Albert', friendship: { status: 'none' } },
  ]);
  const Screen = require('../../src/screens/FriendsScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTab: 'search' } }} />);
  fireEvent.changeText(screen.getByLabelText('Search people by name or email'), 'Al');
  await screen.findByText('Request sent');
  expect(screen.getByText('Add friend')).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText('Accept request from Ally')));
  expect(api.acceptFriendRequest).toHaveBeenCalledWith('incoming');
  expect(api.addFriend).not.toHaveBeenCalled();
  expect(screen.getAllByText('Friends').length).toBeGreaterThan(1);
  expect(screen.getByText('Request sent')).toBeTruthy();
});

it('offers a retry when contact matching fails, without inferring account membership', async () => {
  Contacts.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
  Contacts.getContactsAsync.mockResolvedValue({ data: [{ name: 'Ava', phoneNumbers: [{ number: '5551234567' }] }] });
  api.matchContacts.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([
    { id: 'a', firstName: 'Ava', matchedPhone: '5551234567', friendship: { status: 'pending' } },
  ]);
  const Screen = require('../../src/screens/FriendsScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTab: 'contacts' } }} />);
  await screen.findByText('Couldn’t check contacts for matches.');
  expect(screen.queryByText('Not on Borrowhood yet')).toBeNull();
  expect(screen.queryByLabelText('Invite Ava')).toBeNull();
  fireEvent.press(screen.getByText('Retry'));
  await screen.findByText('Request sent');
  expect(screen.queryByLabelText('Invite Ava')).toBeNull();
});
