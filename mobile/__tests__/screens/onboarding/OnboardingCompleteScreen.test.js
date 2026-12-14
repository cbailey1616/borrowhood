import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import api from '../../../src/services/api';
import Screen from '../../../src/screens/onboarding/OnboardingCompleteScreen';
import navigationVisit from '../../setup/navigationVisit';

const mockRefreshUser = jest.fn();
jest.mock('../../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1', city: 'Upton', onboardingStep: 4 }, refreshUser: mockRefreshUser }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  api.completeOnboarding.mockResolvedValue({});
  mockRefreshUser.mockResolvedValue({ onboardingCompleted: true });
});

it('resumes an older account without replaying ID verification or claiming success', async () => {
  const { navigation } = navigationVisit();
  const screen = render(<Screen navigation={navigation} />);
  expect(screen.getByText('Browse near Upton')).toBeTruthy();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(api.getVerificationStatus).not.toHaveBeenCalled();
  expect(api.completeOnboarding).not.toHaveBeenCalled();
  await act(async () => fireEvent.press(screen.getByTestId('Onboarding.Complete.startExploring')));
  expect(api.completeOnboarding).toHaveBeenCalledTimes(1);
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  expect(navigation.navigate).not.toHaveBeenCalled();
});

it('can retry a failed completion without a premature switch to Home', async () => {
  const { navigation } = navigationVisit();
  api.completeOnboarding.mockRejectedValueOnce(new Error('offline'));
  const screen = render(<Screen navigation={navigation} />);
  const button = screen.getByRole('button', { name: 'Continue to Borrowhood' });
  await act(async () => fireEvent.press(button));
  expect(screen.getByText('Could not finish setup. Please try again.')).toBeTruthy();
  expect(mockRefreshUser).not.toHaveBeenCalled();
  await act(async () => fireEvent.press(button));
  expect(mockRefreshUser).toHaveBeenCalledTimes(1);
});

it('avoids duplicate completion calls and drops results from previous visits', async () => {
  const visit = navigationVisit();
  let finish;
  api.completeOnboarding.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const screen = render(<Screen navigation={visit.navigation} />);
  const button = screen.getByRole('button', { name: 'Continue to Borrowhood' });
  act(() => { fireEvent.press(button); fireEvent.press(button); });
  expect(api.completeOnboarding).toHaveBeenCalledTimes(1);
  act(() => visit.blur());
  await act(async () => finish({}));
  expect(mockRefreshUser).not.toHaveBeenCalled();
});
