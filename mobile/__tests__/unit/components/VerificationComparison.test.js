import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import VerificationComparison from '../../../src/components/VerificationComparison';
import VerificationIntroduction from '../../../src/components/VerificationIntroduction';

const ReactNative = require('react-native');
beforeEach(() => jest.spyOn(ReactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 }));
afterEach(() => jest.restoreAllMocks());

it('explains access in text without depending on an icon or table', () => {
  const screen = render(<VerificationComparison />);
  expect(screen.getByText(/See who’s lending across town/)).toBeTruthy();
  expect(screen.getByText('A badge on your profile')).toBeTruthy();
  expect(screen.getByText(/borrow from friends and neighbors without verifying/)).toBeTruthy();
  expect(screen.getByText(/buy items, claim giveaways, post Wanted requests and preview Town listings/)).toBeTruthy();
  expect(screen.getByText(/names stay hidden/)).toBeTruthy();
});
it('includes a woodland scene and puts extra details behind an accessible disclosure', () => {
  const screen = render(<VerificationIntroduction />);
  expect(screen.getByTestId('Woodland.artwork', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText(/Stripe checks your photo ID/)).toBeTruthy();
  expect(screen.queryByText(/preview Town listings/)).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'What else can I do?', expanded: false }));
  expect(screen.getByText(/preview Town listings/)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Show less', expanded: true }));
  expect(screen.queryByText(/preview Town listings/)).toBeNull();
});
it.each([[320, 568, 1], [390, 844, 1.8]])('keeps content and drops decorative art at %s × %s scale %s', (width, height, fontScale) => {
  ReactNative.useWindowDimensions.mockReturnValue({ width, height, scale: 3, fontScale });
  const screen = render(<VerificationIntroduction />);
  expect(screen.queryByTestId('Woodland.artwork', { includeHiddenElements: true })).toBeNull();
  expect(screen.getByText(/still borrow from friends and neighbors/)).toBeTruthy();
  expect(screen.getByText(/Stripe checks your photo ID/)).toBeTruthy();
  expect(screen.getByRole('header', { name: 'Borrow across town' })).toBeTruthy();
});
