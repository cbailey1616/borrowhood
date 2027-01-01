import React from 'react';
import { fireEvent, render, act } from '@testing-library/react-native';
import { Linking } from 'react-native';
import LegalConsentHost from '../../../src/components/LegalConsentHost';
import { continueAfterConsent } from '../../../src/services/legalConsent';

jest.mock('../../../src/utils/config', () => ({
  ...jest.requireActual('../../../src/utils/config'), LEGAL_BASE_URL: 'https://borrowhood.co',
}));

const start = (kind, request) => continueAfterConsent({
  endpoint: '/transactions', options: { method: 'POST', body: '{}' },
  data: {
    signup: false, kind, version: '2027-01-v1', statement: 'The complete ' + kind + ' statement.',
    termsPath: '/legal/terms-2027-01-v1.html', privacyPath: '/privacy',
  },
  authenticated: true, assertSession: () => {}, request, seen: [],
});

test('requires a fresh check and a separate tap, and cancel never confirms', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const view = render(<LegalConsentHost />);
  const request = jest.fn().mockResolvedValue({});
  let result;
  act(() => { result = start('terms', request); });
  expect(view.getByText('The complete terms statement.')).toBeTruthy();
  expect(view.getByRole('checkbox').props.accessibilityState.checked).toBe(false);
  expect(view.getByTestId('Legal.continue').props.accessibilityState.disabled).toBe(true);
  fireEvent.press(view.getByTestId('Legal.terms'));
  fireEvent.press(view.getByTestId('Legal.privacy'));
  expect(open).toHaveBeenCalledWith('https://borrowhood.co/legal/terms-2027-01-v1.html');
  expect(open).toHaveBeenCalledWith('https://borrowhood.co/privacy');
  fireEvent.press(view.getByRole('checkbox'));
  expect(view.getByTestId('Legal.continue').props.accessibilityState.disabled).toBe(false);
  expect(request).not.toHaveBeenCalled();
  fireEvent.press(view.getByTestId('Legal.continue'));
  await result;
  expect(request).toHaveBeenCalledTimes(2);

  act(() => { result = start('risk', request); });
  expect(view.getByText('The complete risk statement.')).toBeTruthy();
  expect(view.getByRole('checkbox').props.accessibilityState.checked).toBe(false);
  fireEvent.press(view.getByTestId('Legal.cancel'));
  await expect(result).rejects.toMatchObject({ code: 'LEGAL_CANCELLED' });
  expect(request).toHaveBeenCalledTimes(2);
  open.mockRestore();
});
