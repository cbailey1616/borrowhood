import React from 'react';
import { render, fireEvent, waitFor, act, within } from '@testing-library/react-native';
import api from '../../src/services/api';
const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null };
const mockShowError = jest.fn();
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };
jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: mockShowError, showToast: jest.fn() }) }));
const mockProfile = { id: 'user-2', firstName: 'Alice', lastName: 'Jones', city: 'Boston', state: 'MA', isVerified: true, bio: 'Neighbor', rating: 4.8, ratingCount: 10, totalTransactions: 15, profilePhotoUrl: null };
beforeEach(() => { jest.clearAllMocks(); api.getUser.mockResolvedValue(mockProfile); api.getFriends.mockResolvedValue([]); api.getUserListings.mockResolvedValue([]); api.getUserRatings.mockResolvedValue([]); api.addFriend.mockReset().mockResolvedValue({ status: 'pending' }); });
describe('UserProfileScreen', () => {
  const route = { params: { id: 'user-2' } };
  it('fetches user on mount', async () => {
    const Screen = require('../../src/screens/UserProfileScreen').default;
    render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => { expect(api.getUser).toHaveBeenCalledWith('user-2'); });
  });
  it('displays user name', async () => {
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const { findByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByText(/Alice/);
  });
  it('shows verified badge', async () => {
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const { findByLabelText, queryByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByLabelText('Identity verified. About identity checks');
    expect(queryByText('Verified identity')).toBeNull();
  });
  it('explains the verification marker and uses the public name for photo initials', async () => {
    api.getUser.mockResolvedValue({ ...mockProfile, displayName: 'Avery Cole', memberSince: '2026-05-23T12:00:00Z' });
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Avery Cole');
    expect(screen.getByText('AC')).toBeTruthy();
    expect(screen.getByText(/Boston, MA.*Joined May 2026/)).toBeTruthy();
    fireEvent.press(screen.getByText('Identity verified'));
    expect(screen.getByText('This person verified their identity through Stripe.')).toBeTruthy();
    fireEvent.press(screen.getByText('Got it'));
    expect(screen.queryByText('This person verified their identity through Stripe.')).toBeNull();
  });
  it('keeps the verification row hidden for unverified members', async () => {
    api.getUser.mockResolvedValue({ ...mockProfile, isVerified: false });
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Alice Jones');
    expect(screen.queryByLabelText('Verified identity')).toBeNull();
    expect(screen.queryByText('Identity verified')).toBeNull();
  });
  it('shows Add Friend button for non-friend', async () => {
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const { findByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByText(/Add Friend/i);
  });

  it('sends a request only after a tap and keeps Request sent until acceptance', async () => {
    api.getUser.mockResolvedValue({ ...mockProfile, friendship: { status: 'none' } });
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByLabelText('Add friend');
    expect(api.addFriend).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(screen.getByLabelText('Add friend')));
    expect(api.addFriend).toHaveBeenCalledWith('user-2');
    expect(screen.getByText('Request sent')).toBeTruthy();
    expect(screen.queryByText('Friends')).toBeNull();
    expect(screen.getByLabelText('Request sent').props.accessibilityState.disabled).toBe(true);
    const focus = mockNavigation.addListener.mock.calls.find(([event]) => event === 'focus')[1];
    api.getUser.mockResolvedValue({ ...mockProfile, friendship: { status: 'pending' } });
    await act(async () => focus());
    expect(screen.getByText('Request sent')).toBeTruthy();
    api.getUser.mockResolvedValue({ ...mockProfile, friendship: { status: 'accepted' } });
    await act(async () => focus());
    expect(screen.getByText('Friends')).toBeTruthy();
    expect(api.addFriend).toHaveBeenCalledTimes(1);
  });

  it('offers to accept an existing incoming request', async () => {
    api.getUser.mockResolvedValue({ ...mockProfile, friendship: { status: 'received' } });
    api.addFriend.mockResolvedValue({ status: 'accepted' });
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByLabelText('Accept request');
    await act(async () => fireEvent.press(screen.getByLabelText('Accept request')));
    expect(screen.getByText('Friends')).toBeTruthy();
    expect(api.addFriend).toHaveBeenCalledWith('user-2');
  });

  it('does not replace Request sent with an older profile refresh', async () => {
    api.getUser.mockResolvedValue({ ...mockProfile, friendship: { status: 'none' } });
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByLabelText('Add friend');
    let finishRefresh;
    api.getUser.mockImplementationOnce(() => new Promise(resolve => { finishRefresh = resolve; }));
    const focus = mockNavigation.addListener.mock.calls.find(([event]) => event === 'focus')[1];
    act(() => { focus(); });
    await act(async () => fireEvent.press(screen.getByLabelText('Add friend')));
    await act(async () => finishRefresh({ ...mockProfile, friendship: { status: 'none' } }));
    expect(screen.getByText('Request sent')).toBeTruthy();
    expect(screen.queryByLabelText('Add friend')).toBeNull();
  });

  it('keeps the friend action available when sending fails', async () => {
    api.getUser.mockResolvedValue({ ...mockProfile, friendship: { status: 'none' } });
    api.addFriend.mockRejectedValueOnce(new Error('offline'));
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByLabelText('Add friend');
    await act(async () => fireEvent.press(screen.getByLabelText('Add friend')));
    expect(mockShowError).toHaveBeenCalledWith('Could not send friend request', 'Please try again.');
    expect(screen.getByLabelText('Add friend').props.accessibilityState.disabled).toBe(false);
  });
  it('shows reputation without exposing the full inventory', async () => {
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const { findByText, queryByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await findByText('Alice Jones');
    expect(queryByText(/Items \(/)).toBeNull();
    expect(api.getUserListings).not.toHaveBeenCalled();
  });
  it('keeps verification beside the name and shows real feedback under member details', async () => {
    api.getUser.mockResolvedValue({ ...mockProfile, endorsement: { count: 10, percent: 90, score: 85 } });
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('15 completed exchanges');
    const identity = within(screen.getByTestId('MemberSummary.identity'));
    expect(identity.getByText('Alice Jones')).toBeTruthy();
    expect(identity.queryByLabelText('Verified identity')).toBeNull();
    expect(screen.getAllByLabelText('Identity verified. About identity checks')).toHaveLength(1);
    expect(screen.getByText('Boston, MA')).toBeTruthy();
    expect(screen.getByText('Archer')).toBeTruthy();
    expect(screen.getByText('90% positive · 10 ratings')).toBeTruthy();
    expect(screen.queryByText('Rank')).toBeNull();
  });
  it('shows new members as New and refreshes their score when returning', async () => {
    api.getUser.mockResolvedValue({ ...mockProfile, endorsement: { count: 0, percent: null, score: null, completedCount: 2 } });
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('New neighbor');
    expect(screen.queryByText(/% positive/)).toBeNull();
    api.getUser.mockResolvedValue({ ...mockProfile, endorsement: { count: 3, percent: 0, score: 66, completedCount: 3 } });
    const onFocus = mockNavigation.addListener.mock.calls.find(([event]) => event === 'focus')[1];
    await act(async () => { onFocus(); });
    await screen.findByText('0% positive · 3 ratings');
    expect(screen.getByText('3 completed exchanges')).toBeTruthy();
    expect(screen.getByText('Jester')).toBeTruthy();
    expect(screen.queryByText('New neighbor')).toBeNull();
    api.getUser.mockResolvedValue({ ...mockProfile, endorsement: { count: 10, percent: 40, score: 52 } });
    await act(async () => { onFocus(); });
    await screen.findByText('40% positive · 10 ratings');
    expect(screen.queryByText('0% positive · 3 ratings')).toBeNull();
    expect(screen.queryByText('Jester')).toBeNull();
    fireEvent.press(screen.getByText('Outlaw'));
    expect(screen.getByLabelText('Rating level: Needs work')).toBeTruthy();
  });
  it('shows the same exchange history when opening your own profile route', async () => {
    api.getUser.mockResolvedValue({ ...mockProfile, id: 'user-1', endorsement: { count: 10, percent: 90, score: 85 } });
    const Screen = require('../../src/screens/UserProfileScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'user-1' } }} />);
    await screen.findByText('Alice Jones');
    expect(screen.getByText('15 completed exchanges')).toBeTruthy();
    expect(screen.getByText('Archer')).toBeTruthy();
    expect(screen.getByText('90% positive · 10 ratings')).toBeTruthy();
  });
});

it('offers report and block from another member’s profile', async () => {
  const Screen = require('../../src/screens/UserProfileScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'user-2' } }} />);
  fireEvent.press(await screen.findByText('Report or block'));
  await screen.findByText('Report user');
  expect(screen.queryByText('More')).toBeNull();
  expect(screen.getByText('Block user')).toBeTruthy();
  expect(api.getUserSafety).toHaveBeenCalledWith('user-2');
});
it('does not offer report/block for your own profile', async () => {
  const Screen = require('../../src/screens/UserProfileScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'user-1' } }} />);
  await screen.findByText('Alice Jones');
  expect(screen.queryByText('Report or block')).toBeNull();
  expect(screen.queryByText('Report user')).toBeNull();
  expect(screen.queryByText('Block user')).toBeNull();
});

it('clears a previously visible profile after access is revoked on focus', async()=>{
 const Screen=require('../../src/screens/UserProfileScreen').default;
 const screen=render(<Screen navigation={mockNavigation} route={{params:{id:'user-2'}}} />);
 await screen.findByText(/Alice/);
 api.getUser.mockRejectedValueOnce(Object.assign(new Error('User not found'),{status:404}));
 const focus=mockNavigation.addListener.mock.calls.find(([event])=>event==='focus')[1];
 await act(async()=>focus());
 expect(screen.queryByText(/Alice/)).toBeNull();
});

it('offers a retry on a network failure without implying a profile is missing', async () => {
  api.getUser.mockRejectedValueOnce(new Error('offline'));
  const Screen = require('../../src/screens/UserProfileScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'user-2' } }} />);
  fireEvent.press(await screen.findByText('Try again'));
  await screen.findByText('Alice Jones');
});

it('keeps unblock reachable and disables messaging and friendship while blocked', async () => {
  api.getUserSafety.mockResolvedValueOnce({ blocked: true }).mockResolvedValueOnce({ blocked: true });
  const Screen = require('../../src/screens/UserProfileScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'user-2' } }} />);
  const options = await screen.findByLabelText('Report or unblock');
  expect(screen.getByText('Blocked')).toBeDisabled();
  expect(screen.getByLabelText('Add friend')).toBeDisabled();
  fireEvent.press(options);
  await screen.findByText('Unblock user');
  expect(api.unblockUser).not.toHaveBeenCalled();
});
