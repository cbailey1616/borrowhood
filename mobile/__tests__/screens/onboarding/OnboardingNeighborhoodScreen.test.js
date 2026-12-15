import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import * as Location from 'expo-location';
import api from '../../../src/services/api';
import Screen from '../../../src/screens/onboarding/OnboardingNeighborhoodScreen';
import { takeWelcomeNeighborhood } from '../../../src/utils/welcomeNeighborhood';
import navigationVisit from '../../setup/navigationVisit';
let visit;
let navigation;
const mockRefreshUser = jest.fn();
const mockUser = { id: 'user-1', firstName: 'Chris', city: 'Upton', state: 'MA' };
jest.mock('../../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, refreshUser: mockRefreshUser }) }));
const neighborhood = { id: 'n-1', name: 'Oak Street', memberCount: 12, isMember: false };
beforeEach(() => {
  jest.clearAllMocks();
  takeWelcomeNeighborhood(mockUser.id);
  visit = navigationVisit();
  navigation = visit.navigation;
  api.getCommunities.mockResolvedValue([]);
  api.joinCommunity.mockResolvedValue({ success: true });
  api.createCommunity.mockResolvedValue({ id: 'new-1', isFounder: true });
  api.completeOnboarding.mockResolvedValue({});
  mockRefreshUser.mockResolvedValue(mockUser);
});
const press = async (screen, label) => { const button = await screen.findByRole('button', { name: label }); await act(async () => fireEvent.press(button)); };
it('offers create and skip when the town has no neighborhoods without requesting location', async () => {
  const screen = render(<Screen navigation={navigation} />);
  await screen.findByText('No neighborhoods nearby yet');
  expect(screen.getByRole('button', { name: 'Create a neighborhood' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Join later' })).toBeTruthy();
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(api.getNearbyNeighborhoods).not.toHaveBeenCalled();
});
it('finishes setup when skipping the optional neighborhood without prompting for ID', async () => {
  const screen = render(<Screen navigation={navigation} />);
  await press(screen, 'Join later');
  expect(screen.getByRole('progressbar').props.accessibilityValue.text).toBe('Step 2 of 2');
  expect(api.completeOnboarding).toHaveBeenCalledTimes(1);
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  expect(api.updateOnboardingStep).not.toHaveBeenCalled();
  expect(navigation.navigate).not.toHaveBeenCalled();
  expect(api.joinCommunity).not.toHaveBeenCalled();
  expect(api.startIdentityVerification).not.toHaveBeenCalled();
});
it('shows retry rather than an empty town after a failed lookup', async () => {
  api.getCommunities.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([neighborhood]);
  const screen = render(<Screen navigation={navigation} />);
  await screen.findByText('Couldn’t load neighborhoods');
  expect(screen.queryByText('No neighborhoods nearby yet')).toBeNull();
  await press(screen, 'Retry');
  expect(screen.getByRole('radio', { name: 'Oak Street, 12 neighbors' })).toBeTruthy();
});
it('joins only the selected neighborhood before advancing', async () => {
  api.getCommunities.mockResolvedValue([neighborhood]);
  const screen = render(<Screen navigation={navigation} />);
  fireEvent.press(await screen.findByRole('radio', { name: 'Oak Street, 12 neighbors' }));
  expect(screen.queryByLabelText('Search neighborhoods')).toBeNull();
  expect(screen.getByText('Members can see you joined. Your pickup address stays private.')).toBeTruthy();
  expect(api.joinCommunity).not.toHaveBeenCalled();
  await press(screen, 'Join Oak Street');
  expect(api.joinCommunity).toHaveBeenCalledTimes(1);
  expect(api.joinCommunity).toHaveBeenCalledWith('n-1');
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  expect(navigation.navigate).not.toHaveBeenCalled();
});
it('clears the selection when filtered out and only joins a visible, explicitly selected result', async () => {
  api.getCommunities.mockResolvedValue([neighborhood, { id: 'n-2', name: 'Elm Street', memberCount: 1 },
    ...['Mill', 'Main', 'Park'].map(name => ({ id: name, name, memberCount: 2 }))]);
  const screen = render(<Screen navigation={navigation} />);
  fireEvent.press(await screen.findByRole('radio', { name: /Oak Street/ }));
  const search = screen.getByLabelText('Search neighborhoods');
  fireEvent.changeText(search, ' OAK ');
  expect(screen.getByRole('button', { name: 'Join Oak Street' })).toBeEnabled();
  fireEvent.changeText(search, 'elm');
  expect(screen.queryByRole('radio', { name: /Oak Street/ })).toBeNull();
  const choose = screen.getByRole('button', { name: 'Choose a neighborhood' });
  expect(choose).toBeDisabled();
  fireEvent.press(choose);
  expect(api.joinCommunity).not.toHaveBeenCalled();
  fireEvent.changeText(search, '');
  expect(screen.getByRole('radio', { name: /Oak Street/ })).not.toBeChecked();
  fireEvent.press(screen.getByRole('radio', { name: 'Elm Street, 1 neighbor' }));
  await press(screen, 'Join Elm Street');
  expect(api.joinCommunity).toHaveBeenCalledTimes(1);
  expect(api.joinCommunity).toHaveBeenCalledWith('n-2');
});
it('keeps a successful join when saving progress fails so retry does not join twice', async () => {
  api.getCommunities.mockResolvedValue([neighborhood]);
  api.completeOnboarding.mockRejectedValueOnce(new Error('Could not save progress'));
  const screen = render(<Screen navigation={navigation} />);
  fireEvent.press(await screen.findByRole('radio', { name: 'Oak Street, 12 neighbors' }));
  await press(screen, 'Join Oak Street');
  expect(navigation.navigate).not.toHaveBeenCalled();
  await press(screen, 'Continue');
  expect(api.joinCommunity).toHaveBeenCalledTimes(1);
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  expect(navigation.navigate).not.toHaveBeenCalled();
});
it('does not advance when joining fails', async () => {
  api.getCommunities.mockResolvedValue([neighborhood]);
  api.joinCommunity.mockRejectedValueOnce(new Error('Could not join'));
  const screen = render(<Screen navigation={navigation} />);
  fireEvent.press(await screen.findByRole('radio', { name: 'Oak Street, 12 neighbors' }));
  await press(screen, 'Join Oak Street');
  expect(screen.getByText('Could not join')).toBeTruthy();
  expect(api.completeOnboarding).not.toHaveBeenCalled();
});
it('creates a neighborhood using the saved town without sending coordinates or joining twice', async () => {
  const screen = render(<Screen navigation={navigation} />);
  await screen.findByText('No neighborhoods nearby yet');
  await press(screen, 'Create a neighborhood');
  fireEvent.changeText(screen.getByLabelText('Neighborhood name'), ' Oak Street ');
  await press(screen, 'Create neighborhood');
  expect(api.createCommunity).toHaveBeenCalledWith({ name: 'Oak Street' });
  expect(api.joinCommunity).not.toHaveBeenCalled();
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  expect(navigation.navigate).not.toHaveBeenCalled();
});
it('keeps the new neighborhood if progress fails and prevents a second creation on retry', async () => {
  api.completeOnboarding.mockRejectedValueOnce(new Error('Progress save failed'));
  const screen = render(<Screen navigation={navigation} />);
  await screen.findByText('No neighborhoods nearby yet');
  await press(screen, 'Create a neighborhood');
  fireEvent.changeText(screen.getByLabelText('Neighborhood name'), 'Oak Street');
  await press(screen, 'Create neighborhood');
  expect(screen.getByText('Progress save failed')).toBeTruthy();
  await press(screen, 'Continue');
  expect(api.createCommunity).toHaveBeenCalledTimes(1);
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  expect(navigation.navigate).not.toHaveBeenCalled();
});
it.each(['join', 'continue', 'skip', 'create'])('can retry a failed account refresh after %s without repeating a membership change', async mode => {
  mockRefreshUser.mockRejectedValueOnce(new Error('Could not refresh'));
  const joined = { ...neighborhood, id: mode === 'create' ? 'new-1' : neighborhood.id, isMember: true };
  api.getCommunities.mockResolvedValue(mode === 'create' ? [] : [mode === 'continue' ? joined : neighborhood]);
  const screen = render(<Screen navigation={navigation} />);
  if (mode === 'create') {
    await screen.findByText('No neighborhoods nearby yet');
    await press(screen, 'Create a neighborhood');
    fireEvent.changeText(screen.getByLabelText('Neighborhood name'), 'Oak Street');
    await press(screen, 'Create neighborhood');
  } else if (mode === 'skip') {
    await press(screen, 'Join later');
  } else {
    fireEvent.press(await screen.findByRole('radio', { name: /Oak Street/ }));
    await press(screen, mode === 'continue' ? 'Continue' : 'Join Oak Street');
  }
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  expect(navigation.navigate).not.toHaveBeenCalled();
  expect(screen.getByText('Could not refresh')).toBeTruthy();
  act(() => visit.blur());

  api.getCommunities.mockResolvedValue([mode === 'skip' ? neighborhood : joined]);
  await act(async () => visit.focus());
  expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Join later' })).toBeEnabled();
  expect(screen.getByRole('radio', { name: /Oak Street/ })).toBeEnabled();
  await press(screen, mode === 'skip' ? 'Join later' : 'Continue');
  expect(mockRefreshUser).toHaveBeenCalledTimes(2);
  expect(api.completeOnboarding).toHaveBeenCalledTimes(2);
  expect(api.joinCommunity).toHaveBeenCalledTimes(mode === 'join' ? 1 : 0);
  expect(api.createCommunity).toHaveBeenCalledTimes(mode === 'create' ? 1 : 0);
});
it('ignores a join from a previous visit and releases its controls when it settles', async () => {
  let resolve;
  api.getCommunities.mockResolvedValue([neighborhood]);
  api.joinCommunity.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  const screen = render(<Screen navigation={navigation} />);
  fireEvent.press(await screen.findByRole('radio', { name: 'Oak Street, 12 neighbors' }));
  fireEvent.press(screen.getByRole('button', { name: 'Join Oak Street' }));
  await waitFor(() => expect(api.joinCommunity).toHaveBeenCalledTimes(1));
  act(() => visit.blur());
  await act(async () => visit.focus());
  expect(screen.getByRole('button', { name: 'Join later' })).toBeDisabled();
  await act(async () => resolve({ success: true }));
  expect(api.completeOnboarding).not.toHaveBeenCalled();
  expect(navigation.navigate).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled();
  await press(screen, 'Join later');
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  expect(navigation.navigate).not.toHaveBeenCalled();
});
it('lets a removed neighbor request approval and continue onboarding without joining', async () => {
  api.getCommunities.mockResolvedValue([{ ...neighborhood, rejoinStatus: 'removed' }]);
  api.joinCommunity.mockRejectedValueOnce(Object.assign(new Error('Approval required'), { code: 'REJOIN_APPROVAL_REQUIRED' }));
  const screen = render(<Screen navigation={navigation} />);
  fireEvent.press(await screen.findByRole('radio', { name: /Oak Street/ }));
  await press(screen, 'Request to rejoin Oak Street');
  expect(screen.getByText(/Waiting for a neighborhood steward/)).toBeTruthy();
  expect(screen.queryByText(/· Joined/)).toBeNull();
  expect(api.completeOnboarding).not.toHaveBeenCalled();
  await press(screen, 'Continue');
  expect(api.joinCommunity).toHaveBeenCalledTimes(1);
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  expect(navigation.navigate).not.toHaveBeenCalled();
});

it('locks repeated skips and ignores a completion after the screen loses focus', async () => {
  let finish;
  api.completeOnboarding.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const screen = render(<Screen navigation={navigation} />);
  const skip = await screen.findByRole('button', { name: 'Join later' });
  act(() => { fireEvent.press(skip); fireEvent.press(skip); });
  expect(api.completeOnboarding).toHaveBeenCalledTimes(1);
  act(() => visit.blur());
  await act(async () => finish({}));
  expect(mockRefreshUser).not.toHaveBeenCalled();
});

it('explains the chosen group and passes its name and id to Home just once after joining', async () => {
  api.getCommunities.mockResolvedValue([{ ...neighborhood, description: 'Between Main and the park' }]);
  const screen = render(<Screen navigation={navigation} />);
  fireEvent.press(await screen.findByRole('radio', { name: /Oak Street/ }));
  expect(screen.getByText('Between Main and the park')).toBeTruthy();
  expect(takeWelcomeNeighborhood(mockUser.id)).toBeUndefined();
  await press(screen, 'Join Oak Street');
  expect(takeWelcomeNeighborhood(mockUser.id)).toEqual({ id: 'n-1', name: 'Oak Street' });
  expect(takeWelcomeNeighborhood(mockUser.id)).toBeUndefined();
});
