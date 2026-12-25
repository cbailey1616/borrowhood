import React from 'react';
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
  api.acceptFriendRequest.mockReset().mockResolvedValue({});
  api.declineFriendRequest.mockReset().mockResolvedValue({});
  api.removeFriend.mockReset().mockResolvedValue({});
});
describe('FriendsScreen', () => {
  const route = { params: {} };
  afterEach(() => { jest.restoreAllMocks(); });
  it('opens an invitation to your profile without sending a friend request or accessing contacts', async () => {
    jest.replaceProperty(require('../../src/utils/config'), 'ENABLE_PROFILE_SHARING', true);
    SMS.isAvailableAsync.mockResolvedValue(true);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    fireEvent.press(screen.getByLabelText('Add friends'));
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
  it('opens search from Add friends and returns without keeping the search filter', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Add friends'));
    fireEvent.press(screen.getByLabelText('Search people'));
    expect(screen.getByPlaceholderText('Search by name...')).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText('Search by name...'), 'Alice');
    await waitFor(() => expect(api.searchUsers).toHaveBeenCalledWith('Alice'));
    fireEvent.press(screen.getByLabelText('Back to friends'));
    expect(screen.getByText('Good neighbors start with a hello')).toBeTruthy();
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
  });
  it('requests contact access only after choosing From contacts', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    fireEvent.press(screen.getByLabelText('Add friends'));
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('From contacts'));
    await waitFor(() => expect(Contacts.requestPermissionsAsync).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(Contacts.getContactsAsync).toHaveBeenCalledTimes(1));
  });
  it('renders requests tab', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const { findByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByText('Requests');
  });

  it('opens your personal QR code from Add without requesting contact access', async () => {
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Good neighbors start with a hello');
    fireEvent.press(screen.getByLabelText('Add friends'));
    expect(screen.queryByLabelText('Invite by text')).toBeNull();
    fireEvent.press(screen.getByLabelText('My QR code'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('MyQRCode');
    expect(mockNavigation.navigate).toHaveBeenCalledTimes(1);
    expect(Contacts.getPermissionsAsync).not.toHaveBeenCalled();
  });

  it('offers search instead of text invites when there are no matching contacts', async () => {
    Contacts.getPermissionsAsync.mockResolvedValueOnce({ status: 'granted' });
    Contacts.getContactsAsync.mockResolvedValueOnce({ data: [{ name: 'Ava', phoneNumbers: [{ number: '5551234567' }] }] });
    api.matchContacts.mockResolvedValueOnce([]);
    const Screen = require('../../src/screens/FriendsScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTab: 'contacts' } }} />);
    await screen.findByText('No matching contacts');
    expect(api.matchContacts).toHaveBeenCalledWith(['5551234567']);
    expect(screen.queryByText('Invite contacts')).toBeNull();
    expect(screen.queryByLabelText('Invite Ava')).toBeNull();
    fireEvent.press(screen.getByText('Search people'));
    expect(screen.getByPlaceholderText('Search by name...')).toBeTruthy();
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
  fireEvent.changeText(screen.getByLabelText('Search people by name'), 'Al');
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
