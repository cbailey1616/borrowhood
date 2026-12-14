import React from 'react';
import { Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';
import api from '../../src/services/api';
import Screen from '../../src/screens/NotificationSettingsScreen';

const mockPermission = jest.fn();
jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ requestPushPermission: mockPermission }) }));

beforeEach(() => {
  Notifications.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
  jest.clearAllMocks();
  api.getNotificationPreferences.mockResolvedValue({ push_enabled: true });
  api.updateNotificationPreferences.mockResolvedValue({ success: true });
});

it('shows core audience choices immediately without expandable menus', async () => {
  const view = render(<Screen />);
  await view.findByText('New wanted posts');
  for (const category of ['Items wanted', 'Help wanted']) {
    for (const source of ['Friends', 'Neighbors', 'Town']) expect(view.getByLabelText(`${category}: ${source}`)).toBeTruthy();
  }
  expect(view.queryByLabelText('Messages: Friends')).toBeNull();
  expect(view.getByLabelText('Messages')).toBeTruthy();
  expect(view.queryByLabelText('Matches for your requests')).toBeNull();
  expect(view.queryByText('Request approvals')).toBeNull();
  expect(api.updateNotificationPreferences).not.toHaveBeenCalled();
});
it('changes one audience without enabling the other audiences or categories', async () => {
  api.getNotificationPreferences.mockResolvedValueOnce({ new_service_requests: false, source_town: false });
  const view = render(<Screen />);
  fireEvent(await view.findByLabelText('Help wanted: Friends'), 'valueChange', true);
  await waitFor(() => expect(api.updateNotificationPreferences).toHaveBeenCalledWith({
    new_service_requests: true, new_service_requests_source_friends: true,
    new_service_requests_source_neighborhood: false, new_service_requests_source_town: false,
  }));
  expect(view.getByLabelText('Help wanted: Friends').props.value).toBe(true);
  expect(view.getByLabelText('Help wanted: Town').props.value).toBe(false);
  expect(view.getByLabelText('Messages').props.value).toBe(true);
});
it('restores the whole row if saving fails', async () => {
  api.updateNotificationPreferences.mockRejectedValueOnce(new Error('offline'));
  const view = render(<Screen />);
  fireEvent(await view.findByLabelText('Help wanted: Town'), 'valueChange', false);
  await view.findByText('Couldn’t save that change. Please try again.');
  expect(view.getByLabelText('Help wanted: Town').props.value).toBe(true);
});
it('disables child controls while push is off and saves the master switch', async () => {
  api.getNotificationPreferences.mockResolvedValueOnce({ push_enabled: false });
  const view = render(<Screen />);
  await view.findByText('New wanted posts');
  for (const label of ['Messages', 'Help wanted: Town', 'Sound', 'Return reminders']) expect(view.getByLabelText(label)).toBeDisabled();
  expect(view.getByLabelText('Push notifications')).not.toBeDisabled();
  fireEvent(view.getByLabelText('Push notifications'), 'valueChange', true);
  await waitFor(() => expect(api.updateNotificationPreferences).toHaveBeenCalledWith({ push_enabled: true }));
});
it('offers retry instead of editable defaults when loading fails', async () => {
  api.getNotificationPreferences.mockRejectedValueOnce(new Error('offline'));
  const view = render(<Screen />);
  await view.findByText('Couldn’t load settings.');
  expect(view.queryByLabelText('Messages')).toBeNull();
  fireEvent.press(view.getByRole('button', { name: 'Try again' }));
  await view.findByLabelText('Messages');
});

it('saves a simple activity switch without audience choices', async () => {
 const view=render(<Screen/>);
 fireEvent(await view.findByLabelText('Messages'),'valueChange',false);
 await waitFor(()=>expect(api.updateNotificationPreferences).toHaveBeenCalledWith({new_message:false}));
});

it('restores each request audience after leaving and reopening settings', async () => {
  let saved = { push_enabled: true };
  api.getNotificationPreferences.mockImplementation(async () => saved);
  api.updateNotificationPreferences.mockImplementation(async patch => { saved = { ...saved, ...patch }; return { success: true, preferences: saved }; });
  const first = render(<Screen />);
  fireEvent(await first.findByLabelText('Items wanted: Town'), 'valueChange', false);
  await waitFor(() => expect(first.getByLabelText('Items wanted: Town')).not.toBeDisabled());
  fireEvent(first.getByLabelText('Help wanted: Neighbors'), 'valueChange', false);
  await waitFor(() => expect(first.getByLabelText('Help wanted: Neighbors')).not.toBeDisabled());
  first.unmount();
  const reopened = render(<Screen />);
  await reopened.findByLabelText('Items wanted: Town');
  expect(reopened.getByLabelText('Items wanted: Town').props.value).toBe(false);
  expect(reopened.getByLabelText('Help wanted: Neighbors').props.value).toBe(false);
  expect(reopened.getByLabelText('Items wanted: Neighbors').props.value).toBe(true);
  expect(reopened.getByLabelText('Messages').props.value).toBe(true);
});


it('allows a first permission request from Settings only on a tap', async () => {
  Notifications.getPermissionsAsync.mockResolvedValueOnce({ status: 'undetermined' });
  const view = render(<Screen />);
  const enable = await view.findByText('Enable notifications on this device');
  expect(mockPermission).not.toHaveBeenCalled();
  await act(async () => fireEvent.press(enable));
  await waitFor(() => expect(mockPermission).toHaveBeenCalled());
  await waitFor(() => expect(view.queryByText('Enable notifications on this device')).toBeNull());
  expect(mockPermission).toHaveBeenCalledWith('settings');
});

it('routes an existing denial to device settings without asking again', async () => {
  Notifications.getPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
  const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  const view = render(<Screen />);
  fireEvent.press(await view.findByText('Enable notifications in device settings'));
  expect(settings).toHaveBeenCalled();
  expect(mockPermission).not.toHaveBeenCalled();
  settings.mockRestore();
});
