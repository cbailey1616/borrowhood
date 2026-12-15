import React from 'react';
import { AppState, Linking } from 'react-native';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import * as Location from 'expo-location';
import api from '../../../src/services/api';
import Screen from '../../../src/screens/onboarding/OnboardingTownScreen';
import navigationVisit from '../../setup/navigationVisit';

const mockRefreshUser = jest.fn();
const chooseState = screen => {
  fireEvent.press(screen.getByLabelText('Choose state'));
  fireEvent(screen.getByTestId('Onboarding.statePicker'), 'valueChange', 'MA');
  fireEvent.press(screen.getByText('Done'));
};
let visit;
let navigation;
let mockUser = { firstName: 'Chris' };
jest.mock('../../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, refreshUser: mockRefreshUser }) }));

beforeEach(() => {
  jest.clearAllMocks();
  visit = navigationVisit();
  navigation = visit.navigation;
  mockUser = { firstName: 'Chris' };
  api.updateProfile.mockResolvedValue({});
  api.completeOnboarding.mockResolvedValue({});
  api.updateOnboardingStep.mockResolvedValue({});
  mockRefreshUser.mockResolvedValue({});
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('town setup', () => {
  it('asks for a missing Apple name on the town screen and saves everything together', async () => {
    mockUser = { firstName: '', onboardingStep: 2 };
    const screen = render(<Screen navigation={navigation} />);
    fireEvent.changeText(screen.getByLabelText('Town or city'), 'Upton');
    chooseState(screen);
    fireEvent.press(screen.getByText('Continue'));
    expect(api.completeOnboarding).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByLabelText('Your first name'), ' Chris ');
    fireEvent.press(screen.getByText('Continue'));
    await waitFor(() => expect(mockRefreshUser).toHaveBeenCalled());
    expect(api.updateProfile).toHaveBeenCalledWith({ city: 'Upton', state: 'MA', firstName: 'Chris' });
  });
  it('prefills a name already supplied by the provider', () => {
    const screen = render(<Screen navigation={navigation} />);
    expect(screen.queryByLabelText('Your first name')).toBeNull();
    expect(screen.getByText('Chris')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', {name: 'Edit first name'}));
    expect(screen.getByLabelText('Your first name').props.value).toBe('Chris');
  });
  it('does not request device location without a tap', () => {
    const screen = render(<Screen navigation={navigation} />);
    expect(screen.getByRole('header', { name: 'What’s your town?' })).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue.text).toBe('Step 1 of 2');
    expect(screen.getByText(/No street address needed/)).toBeTruthy();
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });
  it('requires town and state and does not finish an empty form', () => {
    const { getByText } = render(<Screen navigation={navigation} />);
    fireEvent.press(getByText('Continue'));
    expect(getByText('Enter your town and state to continue.')).toBeTruthy();
    expect(api.completeOnboarding).not.toHaveBeenCalled();
  });
  it('saves only town and state without coordinates or publishing inventory', async () => {
    const screen = render(<Screen navigation={navigation} />);
    const { getByLabelText, getByText } = screen;
    fireEvent.changeText(getByLabelText('Town or city'), ' Upton ');
    chooseState(screen);
    fireEvent.press(getByText('Continue'));
    await waitFor(() => expect(mockRefreshUser).toHaveBeenCalled());
    expect(api.updateProfile).toHaveBeenCalledWith({ city: 'Upton', state: 'MA', firstName: 'Chris' });
    expect(api.completeOnboarding).not.toHaveBeenCalled();
    expect(api.updateOnboardingStep).toHaveBeenCalledWith(2);
    expect(navigation.navigate).toHaveBeenCalledWith('OnboardingNeighborhood');
    expect(api.createListing).not.toHaveBeenCalled();
  });
  it('does not complete onboarding after a failed profile save', async () => {
    api.updateProfile.mockRejectedValueOnce(new Error('offline'));
    const screen = render(<Screen navigation={navigation} />);
    const { getByLabelText, getByText, findByText } = screen;
    fireEvent.changeText(getByLabelText('Town or city'), 'Upton');
    chooseState(screen);
    fireEvent.press(getByText('Continue'));
    await findByText('Could not save your details. Check your connection and try again.');
    expect(api.completeOnboarding).not.toHaveBeenCalled();
  });

  it('fills both fields from location and saves a canonical state code', async () => {
    Location.getCurrentPositionAsync.mockResolvedValueOnce({ coords: { latitude: 42, longitude: -71, heading: -1 } });
    Location.reverseGeocodeAsync.mockResolvedValueOnce([
      { city: null, region: 'Massachusetts', subregion: 'Worcester County' },
      { city: ' Upton ', region: 'Massachusetts', isoCountryCode: 'US' },
    ]);
    const screen = render(<Screen navigation={navigation} />);
    fireEvent.press(screen.getByText('Use my current location'));
    await screen.findByText('Massachusetts');
    expect(Location.reverseGeocodeAsync).toHaveBeenCalledWith({ latitude: 42, longitude: -71 });
    expect(screen.getByText('Found Upton, MA')).toBeTruthy();
    expect(screen.getByLabelText('Town or city').props.value).toBe('Upton');
    expect(api.updateProfile).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Continue'));
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith({ city: 'Upton', state: 'MA', firstName: 'Chris' }));
  });

  it('offers Settings for a previous denial and resumes once after permission is granted', async () => {
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const events = jest.spyOn(AppState, 'addEventListener');
    Location.requestForegroundPermissionsAsync.mockResolvedValueOnce({ status: 'denied', canAskAgain: false });
    const screen = render(<Screen navigation={navigation} />);
    fireEvent.press(screen.getByText('Use my current location'));
    await screen.findByText(/Location access is off/);
    const onState = events.mock.calls.find(([event]) => event === 'change')[1];
    await act(async () => onState('active'));
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Open Settings' })));
    expect(settings).toHaveBeenCalledTimes(1);
    await act(async () => { onState('background'); onState('active'); onState('active'); });
    expect(Location.getForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Found Boston, MA')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Town or city'), 'Cambridge');
    expect(screen.queryByText('Found Boston, MA')).toBeNull();
  });

  it('distinguishes disabled device services and retries without losing the form', async () => {
    Location.hasServicesEnabledAsync.mockResolvedValueOnce(false);
    const screen = render(<Screen navigation={navigation} />);
    fireEvent.press(screen.getByText('Use my current location'));
    await screen.findByText(/Location Services are off/);
    expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Try again'));
    await screen.findByText('Found Boston, MA');
  });

  it('preserves manual entry when a county, neighborhood or foreign state is all that is available', async () => {
    Location.reverseGeocodeAsync.mockResolvedValueOnce([
      { city: ' ', subregion: 'Worcester County', district: 'West Upton', region: 'MA' },
      { city: 'Melbourne', region: 'Victoria', isoCountryCode: 'AU' },
      { city: 'Windsor', region: 'CA', isoCountryCode: 'CA' },
    ]);
    const screen = render(<Screen navigation={navigation} />);
    fireEvent.changeText(screen.getByLabelText('Town or city'), 'Upton');
    chooseState(screen);
    fireEvent.press(screen.getByText('Use my current location'));
    await screen.findByText(/couldn’t match this location/);
    expect(screen.getByLabelText('Town or city').props.value).toBe('Upton');
    expect(screen.getByText('Massachusetts')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
  });

  it('falls back to a recent fix if GPS is unavailable, but never saves automatically', async () => {
    Location.getCurrentPositionAsync.mockRejectedValueOnce(new Error('native error'));
    Location.getLastKnownPositionAsync.mockResolvedValueOnce({ coords: { latitude: 42, longitude: -71 } });
    const screen = render(<Screen navigation={navigation} />);
    fireEvent.press(screen.getByText('Use my current location'));
    await screen.findByText('Found Boston, MA');
    expect(Location.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 60000, requiredAccuracy: 1000 });
    expect(api.updateProfile).not.toHaveBeenCalled();
  });

  it.each(['cancel', 'timeout'])('ignores a late native result after %s', async outcome => {
    jest.useFakeTimers();
    let resolve;
    Location.reverseGeocodeAsync.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    const screen = render(<Screen navigation={navigation} />);
    await act(async () => fireEvent.press(screen.getByText('Use my current location')));
    expect(screen.getByText('Finding your town…')).toBeTruthy();
    if (outcome === 'cancel') fireEvent.press(screen.getByText('Cancel'));
    else {
      await act(async () => jest.advanceTimersByTimeAsync(5001));
      expect(screen.getByText(/couldn’t find your location/)).toBeTruthy();
    }
    expect(screen.getByLabelText('Town or city').props.editable).toBe(true);
    fireEvent.changeText(screen.getByLabelText('Town or city'), 'Upton');
    await act(async () => resolve([{ city: 'Boston', region: 'MA' }]));
    expect(screen.getByLabelText('Town or city').props.value).toBe('Upton');
    expect(screen.getByText('Choose state')).toBeTruthy();
  });

  it('can finish manually after location permission is denied', async () => {
    Location.requestForegroundPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    const screen = render(<Screen navigation={navigation} />);
    fireEvent.press(screen.getByText('Use my current location'));
    await screen.findByText('Enter your town and state manually to continue without location access.');
    fireEvent.changeText(screen.getByLabelText('Town or city'), 'Upton');
    chooseState(screen);
    fireEvent.press(screen.getByText('Continue'));
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith({ city: 'Upton', state: 'MA', firstName: 'Chris' }));
    expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('does not silently pick a state when the wheel is dismissed without a selection', () => {
    const screen = render(<Screen navigation={navigation} />);
    fireEvent.changeText(screen.getByLabelText('Town or city'), 'Upton');
    fireEvent.press(screen.getByLabelText('Choose state'));
    fireEvent.press(screen.getByText('Done'));
    fireEvent.press(screen.getByText('Continue'));
    expect(api.updateProfile).not.toHaveBeenCalled();
    expect(screen.getByText('Enter your town and state to continue.')).toBeTruthy();
  });
});

it('stays on town setup when progress cannot be saved', async () => {
  mockUser = { firstName: 'Chris', city: 'Upton', state: 'MA' };
  api.updateOnboardingStep.mockRejectedValueOnce(new Error('offline'));
  const screen = render(<Screen navigation={navigation} />);
  fireEvent.press(screen.getByText('Continue'));
  await screen.findByText('Could not save your details. Check your connection and try again.');
  expect(navigation.navigate).not.toHaveBeenCalled();
  expect(api.completeOnboarding).not.toHaveBeenCalled();
});
it('preserves verified identity fields when continuing', async () => {
  mockUser = { firstName: 'Chris', city: 'Upton', state: 'MA', isVerified: true };
  const screen = render(<Screen navigation={navigation} />);
  expect(screen.getByLabelText('Your first name').props.editable).toBe(false);
  expect(screen.queryByText('Use my current location')).toBeNull();
  fireEvent.press(screen.getByText('Continue'));
  await waitFor(() => expect(navigation.navigate).toHaveBeenCalledWith('OnboardingNeighborhood'));
  expect(api.updateProfile).not.toHaveBeenCalled();
});
it('keeps town fields and Continue usable when returning from neighborhoods', async () => {
  mockUser = { firstName: 'Chris', city: 'Upton', state: 'MA' };
  const screen = render(<Screen navigation={navigation} />);
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Continue' })));
  expect(navigation.navigate).toHaveBeenCalledWith('OnboardingNeighborhood');
  await act(async () => visit.focus());
  expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
  expect(screen.getByLabelText('Town or city').props.editable).toBe(true);
  fireEvent.changeText(screen.getByLabelText('Town or city'), 'Mendon');
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Continue' })));
  expect(api.updateProfile).toHaveBeenLastCalledWith({ firstName: 'Chris', city: 'Mendon', state: 'MA' });
  expect(navigation.navigate).toHaveBeenCalledTimes(2);
});
it('releases location controls without applying a result from a previous visit', async () => {
  let resolve;
  Location.requestForegroundPermissionsAsync.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  const screen = render(<Screen navigation={navigation} />);
  fireEvent.press(screen.getByRole('button', { name: 'Use my current location' }));
  await waitFor(() => expect(Location.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1));
  act(() => visit.blur());
  await act(async () => visit.focus());
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await act(async () => resolve({ status: 'granted' }));
  expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
  expect(screen.getByLabelText('Town or city').props.editable).toBe(true);
});
