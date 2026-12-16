import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';
const mockRefreshUser = jest.fn().mockResolvedValue();
const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null, city: 'Boston', state: 'MA', latitude: 42.36, longitude: -71.06 };
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };
jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, refreshUser: mockRefreshUser }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: jest.fn(), showToast: jest.fn() }) }));
beforeEach(() => { jest.clearAllMocks(); api.getCommunities.mockResolvedValue([]); api.joinCommunity.mockResolvedValue({}); api.createCommunity.mockResolvedValue({ id: 'comm-new' }); });
describe('JoinCommunityScreen', () => {
  it('loads neighborhoods after returning from setting a profile location', async () => {
    const { useFocusEffect } = require('@react-navigation/native');
    const originalFocusEffect = useFocusEffect.getMockImplementation();
    useFocusEffect.mockImplementation(cb => React.useEffect(cb, [cb]));
    mockUser.city = null;
    try {
      const Screen = require('../../src/screens/JoinCommunityScreen').default;
      const screen = render(<Screen navigation={mockNavigation} />);
      await waitFor(() => expect(api.getCommunities).not.toHaveBeenCalled());
      mockUser.city = 'Boston';
      api.getCommunities.mockResolvedValue([{ id: 'comm-1', name: 'Boston Neighbors' }]);
      screen.rerender(<Screen navigation={mockNavigation} />);
      await screen.findByText('Boston Neighbors');
      expect(api.getCommunities).toHaveBeenCalledTimes(1);
    } finally {
      mockUser.city = 'Boston';
      useFocusEffect.mockImplementation(originalFocusEffect);
    }
  });
  it('fetches communities on mount', async () => {
    const Screen = require('../../src/screens/JoinCommunityScreen').default;
    render(<Screen navigation={mockNavigation} />);
    await waitFor(() => { expect(api.getCommunities).toHaveBeenCalled(); });
  });
  it('displays community list', async () => {
    api.getCommunities.mockResolvedValue([{ id: 'comm-1', name: 'Downtown Boston', memberCount: 50, distance: 0.5, description: 'A great neighborhood', isMember: false, imageUrl: null }]);
    const Screen = require('../../src/screens/JoinCommunityScreen').default;
    const { findByText } = render(<Screen navigation={mockNavigation} />);
    await findByText('Downtown Boston');
  });
  it('keeps existing memberships and joins only the chosen new neighborhood before returning', async () => {
    api.getCommunities.mockResolvedValue([
      { id: 'first', name: 'South Hill', isMember: true },
      { id: 'second', name: 'Oak Lane', isMember: false },
      { id: 'third', name: 'Cypress Court', isMember: false },
    ]);
    let finish;
    api.joinCommunity.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const Screen = require('../../src/screens/JoinCommunityScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Joined');
    expect(screen.queryByRole('button', { name: 'Join South Hill' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Join Oak Lane' }));
    expect(screen.getByRole('button', { name: 'Join Cypress Court' })).toBeDisabled();
    expect(api.joinCommunity).toHaveBeenCalledTimes(1);
    expect(api.joinCommunity).toHaveBeenCalledWith('second');
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    await act(async () => finish({ success: true }));
    expect(mockRefreshUser).toHaveBeenCalledTimes(1);
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });
  it('returns after creating a neighborhood without trying to join twice', async () => {
    const Screen = require('../../src/screens/JoinCommunityScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.press(await screen.findByText('Create New Neighborhood'));
    fireEvent.changeText(screen.getByPlaceholderText(/Maple Street/), 'Oak Lane');
    fireEvent.press(screen.getByText('Create & Join'));
    await waitFor(() => expect(mockNavigation.goBack).toHaveBeenCalledTimes(1));
    expect(api.createCommunity).toHaveBeenCalledWith(expect.objectContaining({ name: 'Oak Lane' }));
    expect(api.joinCommunity).not.toHaveBeenCalled();
    expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  });
  it('shows create new neighborhood option', async () => {
    const Screen = require('../../src/screens/JoinCommunityScreen').default;
    const { findByText } = render(<Screen navigation={mockNavigation} />);
    await findByText(/Create New/i);
  });
  it('renders search input', async () => {
    const Screen = require('../../src/screens/JoinCommunityScreen').default;
    const { findByPlaceholderText } = render(<Screen navigation={mockNavigation} />);
    await findByPlaceholderText(/search/i);
  });
  it('lets an existing member clear a search and find a second neighborhood', async () => {
    api.getCommunities.mockResolvedValue([
      { id: 'first', name: 'South Hill', isMember: true },
      { id: 'second', name: 'Oak Lane', isMember: false },
    ]);
    const Screen = require('../../src/screens/JoinCommunityScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    const search = await screen.findByPlaceholderText(/search/i);
    fireEvent.changeText(search, 'unknown');
    expect(screen.getByText('No matching neighborhoods')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Clear search'));
    expect(screen.getByText('Joined')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Join Oak Lane' })).toBeEnabled();
  });
});

it('requests moderator approval without claiming membership or leaving the screen', async () => {
  api.getCommunities.mockResolvedValue([{ id: 'hood-1', name: 'Oak Street', isMember: false, rejoinStatus: 'removed' }]);
  api.joinCommunity.mockRejectedValueOnce(Object.assign(new Error('Approval needed'), { code: 'REJOIN_APPROVAL_REQUIRED' }));
  const Screen = require('../../src/screens/JoinCommunityScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  fireEvent.press(await screen.findByText('Request to rejoin'));
  await screen.findByText('Approval requested');
  expect(api.joinCommunity).toHaveBeenCalledWith('hood-1');
  expect(mockRefreshUser).not.toHaveBeenCalled(); expect(mockNavigation.goBack).not.toHaveBeenCalled();
  expect(screen.queryByText('Joined')).toBeNull(); expect(screen.queryByText('Request to rejoin')).toBeNull();
});
it('keeps a pending request visible on reopening', async () => {
  api.getCommunities.mockResolvedValue([{ id: 'hood-1', name: 'Oak Street', isMember: false, rejoinStatus: 'pending' }]);
  const Screen = require('../../src/screens/JoinCommunityScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Approval requested'); expect(api.joinCommunity).not.toHaveBeenCalled();
});
