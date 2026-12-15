import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import api from '../../src/services/api';
import Screen from '../../src/screens/PrivacySafetyScreen';

jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'member' } }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: jest.fn() }) }));

it('loads blocks only on request, retries safely and requires confirmation to remove a block', async () => {
  api.getBlockedUsers.mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ people: [{ id: '1', name: 'Taylor H.' }], next: '1' })
    .mockResolvedValueOnce({ people: [{ id: '2', name: 'Jamie' }], next: null });
  const screen = render(<Screen navigation={{}} />);
  expect(api.getBlockedUsers).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId('PrivacySafety.safety'));
  fireEvent.press(await screen.findByText('Try again'));
  fireEvent.press(await screen.findByText('Show more'));
  await screen.findByText('Jamie');
  expect(api.getBlockedUsers).toHaveBeenLastCalledWith('1');
  fireEvent.press(screen.getByLabelText('Unblock Taylor H.'));
  await screen.findByText('Unblock Taylor H.?');
  expect(api.unblockUser).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Unblock person'));
  await waitFor(() => expect(api.unblockUser).toHaveBeenCalledWith('1'));
  await waitFor(() => expect(screen.queryByText('Taylor H.')).toBeNull());
  expect(screen.getByText('Jamie')).toBeTruthy();
});
