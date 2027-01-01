import React from 'react';
import { Image, Linking } from 'react-native';
import { BASE_URL } from '../../src/utils/config';
import * as ImagePicker from 'expo-image-picker';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';
import { readDraft, saveDraft, deleteDraft } from '../../src/utils/draftStorage';
import { useFocusEffect } from '@react-navigation/native';

const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null, onboardingCompleted: true, rating: 4.5, ratingCount: 10, totalTransactions: 5 };
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };
const mockShowError = jest.fn();
const mockShowToast = jest.fn();

jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, isLoading: false, isAuthenticated: true, refreshUser: jest.fn() }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: mockShowError, showToast: mockShowToast }) }));
jest.mock('../../src/utils/draftStorage', () => ({ readDraft: jest.fn(), saveDraft: jest.fn(), deleteDraft: jest.fn().mockResolvedValue() }));

beforeEach(() => {
  jest.clearAllMocks();
  readDraft.mockResolvedValue(null);
  saveDraft.mockResolvedValue();
  deleteDraft.mockResolvedValue();
  mockUser.isVerified = true;
  delete mockUser.city;
  delete mockUser.state;
  api.getCategories.mockResolvedValue([{ id: 'cat-1', name: 'Tools', slug: 'tools-hardware' }]);
  api.createListing.mockResolvedValue({ id: 'new-listing-1' });
  api.checkSubscriptionAccess.mockResolvedValue({ canAccess: true, nextStep: null });
  api.getCommunities.mockResolvedValue([]);
  api.getFriends.mockResolvedValue([{ id: 'friend-1' }]);
});

describe('CreateListingScreen', () => {
  const route = { params: {} };
  it.each([
    ['giveaway', 'Giveaway'], ['sell', 'Sell'], [undefined, 'Lend'], ['unknown', 'Lend'],
  ])('starts a fresh item with an editable listing type for %s', async (initialListingType, label) => {
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const params = { initialListingType };
    const screen = render(<Screen navigation={mockNavigation} route={{ params }} />);
    await screen.findByHintText('Visible to Friends.');
    expect(screen.getByRole('radio', { name: label, checked: true })).toBeTruthy();
    expect(Boolean(screen.queryByLabelText('Sale price'))).toBe(label === 'Sell');
    const changed = label === 'Lend' ? 'Sell' : 'Lend';
    fireEvent.press(screen.getByLabelText(changed));
    screen.rerender(<Screen navigation={mockNavigation} route={{ params }} />);
    expect(screen.getByRole('radio', { name: changed, checked: true })).toBeTruthy();
    expect(api.createListing).not.toHaveBeenCalled();
  });

  it('preserves a saved sale when opening a new giveaway from Home', async () => {
    readDraft.mockResolvedValueOnce({ title: 'Table', listingType: 'sell', salePrice: '25' });
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialListingType: 'giveaway' } }} />);
    const resume = await screen.findByText('Continue draft');
    expect(screen.getByRole('button', { name: 'Continue draft, Table' })).toHaveStyle({ minHeight: 44 });
    expect(screen.getByText('Table').props.numberOfLines).toBe(1);
    expect(readDraft).toHaveBeenCalledWith('user-1.item.new');
    expect(screen.getByRole('radio', { name: 'Giveaway', checked: true })).toBeTruthy();
    expect(screen.getByLabelText('Listing title').props.value).toBe('');
    expect(saveDraft).not.toHaveBeenCalled();
    expect(deleteDraft).not.toHaveBeenCalled();
    fireEvent.press(resume);
    expect(screen.queryByText('Continue draft')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Sell', checked: true })).toBeTruthy();
    expect(screen.getByDisplayValue('Table')).toBeTruthy();
    expect(screen.getByDisplayValue('25')).toBeTruthy();
  });

  it('offers an unnamed photo draft without showing a placeholder title or loading the photo early', async () => {
    readDraft.mockResolvedValueOnce({ title: '   ', photos: ['file:///tripod.jpg'] });
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const resume = await screen.findByRole('button', { name: 'Continue draft' });
    expect(screen.queryByText('Untitled')).toBeNull();
    const hasPhoto = () => screen.UNSAFE_queryAllByType(Image).some(image => image.props.source?.uri === 'file:///tripod.jpg');
    expect(hasPhoto()).toBe(false);
    fireEvent.press(resume);
    expect(hasPhoto()).toBe(true);
    expect(screen.queryByText('Continue draft')).toBeNull();
  });

  it.each([
    [{ requestMatch: { id: 'match', title: 'Ladder' } }, 'Lend'],
    [{ relistFrom: { id: 'relist', title: 'Ladder', listingType: 'giveaway' } }, 'Giveaway'],
  ])('keeps the original type for %j even with a sale shortcut', async (source, label) => {
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { ...source, initialListingType: 'sell' } }} />);
    await screen.findByDisplayValue('Ladder');
    expect(screen.getByRole('radio', { name: label, checked: true })).toBeTruthy();
    expect(screen.queryByLabelText('Sale price')).toBeNull();
  });

  it.each([false, true])('starts the next item without the previous photo (submitted=%s)', async submitted => {
    let storedDraft = null;
    readDraft.mockImplementation(async () => storedDraft);
    saveDraft.mockImplementation(async (_, value) => { storedDraft = value; });
    deleteDraft.mockImplementation(async () => { storedDraft = null; });
    ImagePicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///previous-item.jpg' }] });
    if (submitted) api.uploadImages.mockResolvedValueOnce(['https://example.com/previous-item.jpg']);
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const first = render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => expect(first.getByTestId('CreateListing.button.submit')).not.toBeDisabled());
    fireEvent.changeText(first.getByLabelText('Listing title'), 'First item');
    fireEvent.press(first.getByLabelText('Add photos'));
    await act(async () => fireEvent.press(first.getByText('Gallery')));
    const photoUris = screen => screen.UNSAFE_queryAllByType(Image).map(image => image.props.source?.uri).filter(Boolean);
    expect(photoUris(first)).toContain('file:///previous-item.jpg');
    if (submitted) await act(async () => fireEvent.press(first.getByTestId('CreateListing.button.submit')));
    first.unmount();
    const second = render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => expect(second.getByTestId('CreateListing.button.submit')).not.toBeDisabled());
    expect(second.getByLabelText('Listing title').props.value).toBe('');
    expect(photoUris(second)).not.toContain('file:///previous-item.jpg');
    if (submitted) {
      expect(second.queryByText('Continue draft')).toBeNull();
      expect(storedDraft).toBeNull();
      expect(api.createListing).toHaveBeenCalledTimes(1);
    } else {
      fireEvent.press(second.getByText('Continue draft'));
      expect(photoUris(second)).toContain('file:///previous-item.jpg');
      expect(second.getByLabelText('Listing title').props.value).toBe('First item');
    }
  });

  it('keeps selected photos while returning from another screen in the same creation', async () => {
    ImagePicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///current-item.jpg' }] });
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => expect(screen.getByTestId('CreateListing.button.submit')).not.toBeDisabled());
    fireEvent.press(screen.getByLabelText('Add photos'));
    await act(async () => fireEvent.press(screen.getByText('Gallery')));
    await act(async () => useFocusEffect.mock.calls[0][0]());
    expect(screen.UNSAFE_getAllByType(Image).some(image => image.props.source?.uri === 'file:///current-item.jpg')).toBe(true);
  });

  it('uses the cropped camera image and keeps it when the next capture is cancelled', async () => {
    ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///cropped-camera.jpg' }] }).mockResolvedValueOnce({ canceled: true });
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByHintText('Visible to Friends.');
    fireEvent.press(screen.getByLabelText('Add photos'));
    await act(async () => fireEvent.press(screen.getByText('Camera')));
    expect(ImagePicker.launchCameraAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: true }));
    const photos = () => screen.UNSAFE_getAllByType(Image).filter(image => image.props.source?.uri === 'file:///cropped-camera.jpg');
    expect(photos()).toHaveLength(1);
    fireEvent.press(screen.getByLabelText('Add photos'));
    await act(async () => fireEvent.press(screen.getByText('Camera')));
    expect(photos()).toHaveLength(1);
  });
  it.each([true, false])('requires a deliberate Town selection without friends or a neighborhood (verified=%s)', async isVerified => {
    api.getFriends.mockResolvedValue([]);
    mockUser.isVerified = isVerified;
    mockUser.city = 'Upton'; mockUser.state = 'MA';
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => expect(screen.getByLabelText('Town')).toBeEnabled());
    expect(screen.getByTestId('CreateListing.button.submit')).toBeDisabled();
    expect(screen.queryByLabelText('Only me')).toBeNull();
    expect(screen.getByLabelText('Town').props.accessibilityState.checked).toBe(false);
    fireEvent.press(screen.getByLabelText('Town'));
    expect(screen.getByHintText('Visible to Town (Upton).')).toBeEnabled();
    fireEvent.press(screen.getByLabelText('Town'));
    expect(screen.getByTestId('CreateListing.button.submit')).toBeDisabled();
  });
  it('saves an unfinished item locally, then resumes it without adding any audience', async () => {
    api.getFriends.mockResolvedValue([]);
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const first = render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => expect(first.getByLabelText('Town')).toBeEnabled());
    expect(first.getByLabelText('Save as draft')).toBeDisabled();
    fireEvent.changeText(first.getByLabelText('Listing title'), '   ');
    expect(first.getByLabelText('Save as draft')).toBeDisabled();
    fireEvent.changeText(first.getByLabelText('Listing title'), 'Saw');
    expect(first.getByTestId('CreateListing.button.submit')).toBeDisabled();
    await act(async () => fireEvent.press(first.getByLabelText('Save as draft')));
    expect(saveDraft).toHaveBeenCalledWith('user-1.item.new', expect.objectContaining({ title: 'Saw', visibility: [], photos: [] }));
    expect(mockShowToast).toHaveBeenCalledWith('Draft saved on this device.', 'success');
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
    expect(api.uploadImages).not.toHaveBeenCalled();
    expect(api.createListing).not.toHaveBeenCalled();
    first.unmount();

    api.getFriends.mockResolvedValue([{ id: 'new-friend' }]);
    readDraft.mockResolvedValueOnce(saveDraft.mock.calls.at(-1)[1]);
    const second = render(<Screen navigation={mockNavigation} route={route} />);
    const resume = await second.findByText('Continue draft');
    expect(second.getByLabelText('Save as draft')).toBeDisabled();
    fireEvent.press(resume);
    expect(second.getByDisplayValue('Saw')).toBeTruthy();
    expect(second.getByLabelText('Friends').props.accessibilityState.checked).toBe(false);
    expect(second.getByTestId('CreateListing.button.submit')).toBeDisabled();
    fireEvent.press(second.getByLabelText('Friends'));
    expect(second.getByHintText('Visible to Friends.')).toBeEnabled();
  });
  it('keeps the form open on a storage error and allows a second save without publishing', async () => {
    saveDraft.mockRejectedValue(new Error('Device full'));
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByHintText('Visible to Friends.');
    fireEvent.press(screen.getByLabelText('Add a description'));
    fireEvent.changeText(screen.getByLabelText('Listing description'), 'In the shed');
    await act(async () => fireEvent.press(screen.getByLabelText('Save as draft')));
    expect(mockShowToast).toHaveBeenCalledWith(expect.stringContaining('Couldn’t save'), 'error');
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('In the shed')).toBeTruthy();
    saveDraft.mockResolvedValue();
    await act(async () => fireEvent.press(screen.getByLabelText('Save as draft')));
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
    expect(api.createListing).not.toHaveBeenCalled();
  });
  it('preserves a pending draft through audience changes on an otherwise empty form', async () => {
    readDraft.mockResolvedValueOnce({ title: 'My drill', photos: ['file:///tool.jpg'], visibility: [] });
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByHintText('Visible to Friends.');
    fireEvent.press(screen.getByLabelText('Friends'));
    fireEvent.changeText(screen.getByLabelText('Listing title'), '   ');
    expect(screen.getByLabelText('Save as draft')).toBeDisabled();
    expect(screen.getByText('Continue draft')).toBeTruthy();
    screen.unmount();
    expect(saveDraft).not.toHaveBeenCalled();
    expect(deleteDraft).not.toHaveBeenCalled();
  });
  it('ignores empty stored items and never saves category, audience or whitespace alone', async () => {
    readDraft.mockResolvedValueOnce({ categoryId: 'cat-1', description: '  ', photos: [], visibility: ['town'] });
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByHintText('Visible to Friends.');
    expect(screen.queryByText('Continue draft')).toBeNull();
    fireEvent.press(screen.getByLabelText(/Edit item details/));
    fireEvent.press(screen.getByText('Select a category'));
    fireEvent.press(screen.getByText('Tools'));
    fireEvent.changeText(screen.getByLabelText('Listing title'), '   ');
    fireEvent.press(screen.getByLabelText('Friends'));
    expect(screen.getByLabelText('Save as draft')).toBeDisabled();
    screen.unmount();
    expect(saveDraft).not.toHaveBeenCalled();
  });
  it.each([
    { photos: ['file:///tool.jpg'] }, { description: 'Excellent condition' },
    { listingType: 'sell', salePrice: '25' }, { chargeFee: true, directFeeAmount: '5' },
  ])('keeps unfinished item content without a title: %j', async fields => {
    readDraft.mockResolvedValueOnce(fields);
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByText('Continue draft'));
    expect(screen.getByLabelText('Save as draft')).toBeEnabled();
  });
  it('clears the saved item when a resumed title is erased even with a category selected', async () => {
    readDraft.mockResolvedValueOnce({ title: 'My drill', categoryId: 'cat-1' });
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByText('Continue draft'));
    fireEvent.changeText(screen.getByLabelText('Listing title'), ' ');
    expect(screen.getByLabelText('Save as draft')).toBeDisabled();
    screen.unmount();
    expect(deleteDraft).toHaveBeenCalledWith('user-1.item.new');
    expect(saveDraft).not.toHaveBeenCalled();
  });
  it('uses neighborhood when town is not available', async () => {
    api.getCommunities.mockResolvedValue([{ id: 'community-1' }]);
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => expect(screen.getByLabelText('Neighborhood').props.accessibilityState.checked).toBe(true));
  });
  it.each([false, true])('defaults to the named neighborhood and preserves Town opt-in on refocus (%s)', async optIn => {
    mockUser.city = 'Upton'; mockUser.state = 'MA';
    api.getFriends.mockResolvedValue([{ id: 'friend-1' }]);
    api.getCommunities.mockResolvedValue([{ id: 'community-1', name: 'Maplewood Estates' }]);
    ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///ladder.jpg' }] });
    api.uploadImages.mockResolvedValueOnce(['https://example.com/ladder.jpg']);
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);

    await screen.findByHintText('Visible to Maplewood Estates.');
    expect(screen.getByLabelText('Maplewood Estates').props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText('Friends').props.accessibilityState.checked).toBe(false);
    expect(screen.getByLabelText('Town').props.accessibilityState.checked).toBe(false);
    if (optIn) fireEvent.press(screen.getByLabelText('Town'));
    await act(async () => { useFocusEffect.mock.calls[1][0](); });
    expect(screen.getByHintText(optIn ? 'Visible to Maplewood Estates and Town (Upton).' : 'Visible to Maplewood Estates.')).toBeEnabled();
    fireEvent.changeText(screen.getByLabelText('Listing title'), 'A ladder');
    fireEvent.press(screen.getByLabelText('Add photos'));
    await act(async () => fireEvent.press(screen.getByText('Camera')));
    await act(async () => fireEvent.press(screen.getByTestId('CreateListing.button.submit')));
    expect(api.createListing).toHaveBeenCalledWith(expect.objectContaining({
      visibility: optIn ? ['neighborhood', 'town'] : ['neighborhood'],
      communityId: 'community-1', communityIds: ['community-1'], sharingConfirmed: true, townPreviewEnabled: optIn,
    }));
  });
  it.each([['town'], ['private'], ['close_friends']])('preserves a restored %s draft with every audience available', async scope => {
    mockUser.city = 'Upton'; mockUser.state = 'MA';
    api.getFriends.mockResolvedValue([{ id: 'friend-1' }]);
    api.getCommunities.mockResolvedValue([{ id: 'community-1' }]);
    readDraft.mockResolvedValueOnce({ title: 'Saved ladder', visibility: [scope] });
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByText('Continue draft'));
    await screen.findByDisplayValue('Saved ladder');
    await waitFor(() => expect(api.getFriends).toHaveBeenCalled());
    for (const [value, label] of [['close_friends', 'Friends'], ['neighborhood', 'Neighborhood'], ['town', 'Town']]) {
      expect(screen.getByLabelText(label).props.accessibilityState.checked).toBe(value === scope);
    }
    if (scope === 'private') {
      expect(screen.queryByLabelText('Only me')).toBeNull();
      expect(screen.getByTestId('CreateListing.button.submit')).toBeDisabled();
      fireEvent.press(screen.getByLabelText('Friends'));
      expect(screen.getByHintText('Visible to Friends.')).toBeEnabled();
    }
  });
  it('leaves a relist unshared and saves its prefilled details even before editing', async () => {
    mockUser.city = 'Upton'; mockUser.state = 'MA';
    api.getFriends.mockResolvedValue([{ id: 'friend-1' }]);
    api.getCommunities.mockResolvedValue([{ id: 'community-1' }]);
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { relistFrom: { id: 'source-1', title: 'Private ladder' } } }} />);
    await screen.findByDisplayValue('Private ladder');
    await waitFor(() => expect(api.getFriends).toHaveBeenCalled());
    expect(screen.getByTestId('CreateListing.button.submit')).toBeDisabled();
    await act(async () => fireEvent.press(screen.getByLabelText('Save as draft')));
    expect(saveDraft).toHaveBeenCalledWith('user-1.item.source-1', expect.objectContaining({ title: 'Private ladder', visibility: [] }));
    expect(api.createListing).not.toHaveBeenCalled();
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });
  it('reveals offline pricing without payout setup', async () => {
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const { getByLabelText, queryByLabelText } = render(<Screen navigation={mockNavigation} route={route} />);
    expect(queryByLabelText('Price per day')).toBeNull();
    fireEvent.press(getByLabelText(/Edit item details/));
    fireEvent(getByLabelText('Charge a fee'), 'valueChange', true);
    fireEvent.changeText(getByLabelText('Price per day'), '2');
    await waitFor(() => expect(getByLabelText('Price per day').props.value).toBe('2'));
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  it('renders form with title and description inputs', () => {
    const CreateListingScreen = require('../../src/screens/CreateListingScreen').default;
    const { getByTestId, getByText } = render(<CreateListingScreen navigation={mockNavigation} route={route} />);
    expect(getByTestId('CreateListing.input.title')).toBeTruthy();
    fireEvent.press(getByText('Add a description'));
    expect(getByTestId('CreateListing.input.description')).toBeTruthy();
  });

  it('title and description accept text', () => {
    const CreateListingScreen = require('../../src/screens/CreateListingScreen').default;
    const { getByTestId, getByText } = render(<CreateListingScreen navigation={mockNavigation} route={route} />);
    fireEvent.changeText(getByTestId('CreateListing.input.title'), 'My Power Drill');
    fireEvent.press(getByText('Add a description'));
    fireEvent.changeText(getByTestId('CreateListing.input.description'), 'DeWalt 20V cordless drill');
  });

  it('saves the initial description and a free giveaway', async () => {
    ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///listing.jpg' }] });
    api.uploadImages.mockResolvedValueOnce(['https://example.com/listing.jpg']);
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => expect(screen.getByTestId('CreateListing.button.submit')).not.toBeDisabled());
    fireEvent.changeText(screen.getByLabelText('Listing title'), 'Desk chair');
    fireEvent.press(screen.getByLabelText('Add a description'));
    fireEvent.changeText(screen.getByLabelText('Listing description'), 'Good condition, adjustable height.');
    fireEvent.press(screen.getByLabelText('Add photos'));
    await act(async () => fireEvent.press(screen.getByText('Camera')));
    fireEvent.press(screen.getByText('Giveaway'));
    expect(screen.queryByLabelText('Sale price')).toBeNull();
    await act(async () => fireEvent.press(screen.getByTestId('CreateListing.button.submit')));
    expect(api.createListing).toHaveBeenCalledWith(expect.objectContaining({
      description: 'Good condition, adjustable height.', listingType: 'giveaway',
      directFee: null,
      depositAmount: 0,
    }));
  });
  it('creates a distinct sale with a one-time price and no return dates', async () => {
    ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///listing.jpg' }] });
    api.uploadImages.mockResolvedValueOnce(['https://example.com/listing.jpg']);
    const Screen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await waitFor(() => expect(screen.getByTestId('CreateListing.button.submit')).not.toBeDisabled());
    fireEvent.changeText(screen.getByLabelText('Listing title'), 'Desk chair');
    fireEvent.press(screen.getByLabelText('Add a description'));
    fireEvent.changeText(screen.getByLabelText('Listing description'), 'Good condition, adjustable height.');
    fireEvent.press(screen.getByLabelText('Add photos'));
    await act(async () => fireEvent.press(screen.getByText('Camera')));
    fireEvent.press(screen.getByLabelText('Sell'));
    fireEvent.changeText(screen.getByLabelText('Sale price'), '25');
    await act(async () => fireEvent.press(screen.getByTestId('CreateListing.button.submit')));
    expect(api.createListing).toHaveBeenCalledWith(expect.objectContaining({
      description: 'Good condition, adjustable height.', listingType: 'sell',
      directFee: { amount: 25, unit: 'flat', currency: 'USD' },
      minDuration: undefined, maxDuration: undefined,
      depositAmount: 0,
    }));
  });

  it('defaults to sharing a new listing with friends when no wider audience is available', async () => {
    api.getFriends.mockResolvedValue([{ id: 'friend-1' }]);
    const CreateListingScreen = require('../../src/screens/CreateListingScreen').default;
    const { findByHintText } = render(<CreateListingScreen navigation={mockNavigation} route={route} />);
    const submit = await findByHintText('Visible to Friends.');
    expect(submit).toHaveProp('accessibilityLabel', 'Post item');
    expect(submit).toHaveTextContent(/^Post item$/);
  });

  it('validates required fields on submit', async () => {
    const CreateListingScreen = require('../../src/screens/CreateListingScreen').default;
    const { getByText, getByTestId } = render(<CreateListingScreen navigation={mockNavigation} route={route} />);
    await waitFor(() => expect(getByTestId('CreateListing.button.submit')).not.toBeDisabled());
    await act(async () => { fireEvent.press(getByTestId('CreateListing.button.submit')); });
    expect(getByText('Give this item a title.')).toBeTruthy();
    expect(getByText('Add at least one photo.')).toBeTruthy();
    expect(mockShowError).not.toHaveBeenCalled();
  });

  it('centers the photo prompt and replaces the limit with a count beside thumbnails', async () => {
    const CreateListingScreen = require('../../src/screens/CreateListingScreen').default;
    const screen = render(<CreateListingScreen navigation={mockNavigation} route={route} />);
    const addPhotos = () => screen.getByRole('button', { name: 'Add photos' });
    await waitFor(() => expect(addPhotos()).not.toBeDisabled());
    expect(addPhotos()).toHaveStyle({ alignItems: 'center', justifyContent: 'center' });
    expect(screen.getByText('1–10 photos')).toHaveStyle({ textAlign: 'center' });

    const photos = Array.from({ length: 10 }, (_, i) => ({ uri: `file:///photo-${i}.jpg` }));
    const choose = async assets => {
      ImagePicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets });
      fireEvent.press(addPhotos());
      await act(async () => fireEvent.press(screen.getByText('Gallery')));
    };
    await choose(photos.slice(0, 2));
    expect(screen.queryByText('1–10 photos')).toBeNull();
    expect(screen.getByText('2 of 10 photos')).toHaveStyle({ textAlign: 'center' });
    expect(addPhotos()).toHaveStyle({ alignItems: 'center', justifyContent: 'center' });
    await choose(photos.slice(2));
    expect(screen.getByText('10 of 10 photos')).toBeTruthy();
    expect(screen.queryByLabelText('Add photos')).toBeNull();
  });

  it('does not show rental fee or deposit controls during the free launch', () => {
    const CreateListingScreen = require('../../src/screens/CreateListingScreen').default;
    const { queryByTestId } = render(<CreateListingScreen navigation={mockNavigation} route={route} />);
    expect(queryByTestId('CreateListing.toggle.rentalFee')).toBeNull();
    expect(queryByTestId('CreateListing.toggle.deposit')).toBeNull();
  });
});

it('links to the posting rules and keeps the draft and photo when publication is blocked', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  const message = 'This item isn’t allowed under the community rules.';
  api.createListing.mockRejectedValueOnce(Object.assign(new Error(message), { code: 'CONTENT_NOT_ALLOWED', status: 422 }));
  api.uploadImages.mockResolvedValueOnce(['https://example.com/photo.jpg']);
  readDraft.mockResolvedValueOnce({ title: 'My item', photos: ['file:///photo.jpg'], visibility: ['close_friends'] });
  const Screen = require('../../src/screens/CreateListingScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: {} }} />);
  fireEvent.press(await screen.findByText('Continue draft'));
  await act(async () => fireEvent.press(screen.getByRole('link', { name: /what’s allowed/ })));
  expect(open).toHaveBeenCalledWith(`${BASE_URL}/terms#prohibited-items`);
  expect(api.createListing).not.toHaveBeenCalled();
  await act(async () => fireEvent.press(screen.getByTestId('CreateListing.button.submit')));
  expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({
    type: 'validation', title: 'Post wasn’t published', message, primaryAction: 'Edit post', secondaryAction: 'View posting rules',
  }));
  await act(async () => mockShowError.mock.calls[0][0].onSecondaryPress());
  expect(open).toHaveBeenCalledTimes(2);
  open.mockRestore();
  expect(deleteDraft).not.toHaveBeenCalled();
  expect(mockNavigation.goBack).not.toHaveBeenCalled();
  expect(screen.getByDisplayValue('My item')).toBeTruthy();
  expect(screen.UNSAFE_getAllByType(Image).some(image => image.props.source?.uri === 'file:///photo.jpg')).toBe(true);
  expect(screen.getByTestId('CreateListing.button.submit')).toBeEnabled();
});

it('retries a lost publication response with the original photo and submission ID', async () => {
  ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///retry-ladder.jpg' }] });
  api.uploadImages.mockResolvedValueOnce(['https://example.com/stored-ladder.jpg']);
  api.createListing.mockRejectedValueOnce(new Error('Response lost')).mockResolvedValueOnce({id:'saved-listing'});
  const Screen = require('../../src/screens/CreateListingScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{params:{}}} />);
  await waitFor(() => expect(screen.getByTestId('CreateListing.button.submit')).not.toBeDisabled());
  fireEvent.changeText(screen.getByLabelText('Listing title'), 'Extension ladder');
  fireEvent.press(screen.getByLabelText('Add photos'));
  await act(async () => fireEvent.press(screen.getByText('Camera')));
  await act(async () => fireEvent.press(screen.getByTestId('CreateListing.button.submit')));
  expect(mockShowError).toHaveBeenCalled();
  expect(mockNavigation.goBack).not.toHaveBeenCalled();
  const attempt = api.createListing.mock.calls[0][0];
  expect(attempt.clientRequestId).toEqual(expect.any(String));
  await act(async () => fireEvent.press(screen.getByTestId('CreateListing.button.submit')));
  expect(api.uploadImages).toHaveBeenCalledTimes(1);
  expect(api.createListing.mock.calls[1][0]).toEqual(attempt);
  expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
});


it('sends a private offer without publishing to any audience', async () => {
  mockUser.city = 'Upton'; mockUser.state = 'MA';
  api.getCommunities.mockResolvedValue([{ id: 'group-1' }]);
  api.getFriends.mockResolvedValue([{ id: 'friend-1' }]);
  ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///saw.jpg' }] });
  api.uploadImages.mockResolvedValueOnce(['https://example.com/saw.jpg']);
  const Screen = require('../../src/screens/CreateListingScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{
    params: { requestMatch: { id: 'request-1', title: 'Tile saw', requester: { firstName: 'Jamie' } } },
  }} />);
  await screen.findByDisplayValue('Tile saw');
  expect(screen.queryByLabelText('Town')).toBeNull();
  expect(screen.queryByLabelText('Save as draft')).toBeNull();
  fireEvent.press(screen.getByLabelText('Add photos'));
  await act(async () => fireEvent.press(screen.getByText('Camera')));
  const offer = screen.getByLabelText('Send private offer');
  expect(offer).toHaveTextContent(/^Send private offer$/);
  expect(offer.props.accessibilityHint).toBeFalsy();
  await act(async () => fireEvent.press(offer));
  expect(api.createListing).toHaveBeenCalledWith(expect.objectContaining({
    requestMatchId: 'request-1', visibility: ['private'], townPreviewEnabled: false, communityId: undefined,
  }));
  expect(mockShowToast).toHaveBeenCalledWith('Offer sent privately to Jamie.', 'success', null,
    expect.objectContaining({ label: 'View offer' }));
  mockShowToast.mock.calls[0][3].onPress();
  expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestDetail', { id: 'request-1' });
});

const groups = [{ id: 'brook', name: 'Brookside' }, { id: 'maple', name: 'Maplewood' }];
it('starts in the group being browsed, allows a switch, and links to the posted item', async () => {
  const Screen = require('../../src/screens/CreateListingScreen').default;
  api.getCommunities.mockResolvedValue(groups);
  ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///ladder.jpg' }] });
  api.uploadImages.mockResolvedValueOnce(['https://example.com/ladder.jpg']);
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialCommunityId: 'maple' } }} />);
  await screen.findByHintText('Visible to Maplewood.');
  fireEvent.press(screen.getByLabelText('Change neighborhood'));
  fireEvent.press(screen.getByRole('checkbox', { name: 'Maplewood' }));
  fireEvent.press(screen.getByText('Brookside'));
  fireEvent.press(screen.getByText('Done'));
  fireEvent.changeText(screen.getByLabelText('Listing title'), 'Ladder');
  fireEvent.press(screen.getByLabelText('Add photos'));
  await act(async () => fireEvent.press(screen.getByText('Camera')));
  expect(screen.getByRole('button', { name: 'Remove photo 1' })).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Brookside.')));
  expect(api.createListing).toHaveBeenCalledWith(expect.objectContaining({
    communityId: 'brook', communityIds: ['brook'], visibility: ['neighborhood'], townPreviewEnabled: false,
  }));
  expect(mockShowToast).toHaveBeenCalledWith('Ladder shared with Brookside.', 'success', null,
    expect.objectContaining({ label: 'View item' }));
  mockShowToast.mock.calls[0][3].onPress();
  expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDetail', { id: 'new-listing-1' });
});

it('resumes the named group saved in the draft regardless of feed context or group order', async () => {
  api.getCommunities.mockResolvedValue(groups);
  readDraft.mockResolvedValueOnce({ title: 'Saw', visibility: ['neighborhood'], audienceCommunityId: 'maple' });
  const Screen = require('../../src/screens/CreateListingScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialCommunityId: 'brook' } }} />);
  await screen.findByHintText('Visible to Brookside.');
  fireEvent.press(await screen.findByText('Continue draft'));
  expect(screen.getByHintText('Visible to Maplewood.')).toBeEnabled();
  expect(screen.getByLabelText('Town').props.accessibilityState.checked).toBe(false);
});

it('keeps the action short when sharing with two long neighborhood names, town and friends', async () => {
  mockUser.city = 'Upton'; mockUser.state = 'MA';
  const first = 'Maplewood Estates Community Association';
  const second = 'Brookside Neighbors and Families';
  api.getCommunities.mockResolvedValue([{ id: 'maple', name: first }, { id: 'brook', name: second }]);
  const Screen = require('../../src/screens/CreateListingScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialCommunityId: 'maple' } }} />);
  await screen.findByHintText(`Visible to ${first}.`);
  fireEvent.press(screen.getByLabelText('Change neighborhood'));
  fireEvent.press(screen.getByText(second));
  fireEvent.press(screen.getByText('Done'));
  fireEvent.press(screen.getByLabelText('Town'));
  fireEvent.press(screen.getByLabelText('Friends'));

  expect(screen.getByText(`${first} and ${second}`)).toBeTruthy();
  const submit = screen.getByHintText(`Visible to ${first}, ${second}, Town (Upton) and Friends.`);
  expect(submit).toBeEnabled();
  expect(submit).toHaveProp('accessibilityLabel', 'Post item');
  expect(submit).toHaveTextContent(/^Post item$/);
});

it('posts one giveaway to the two chosen neighborhoods, with a single receipt', async () => {
  const Screen = require('../../src/screens/CreateListingScreen').default;
  api.getCommunities.mockResolvedValue([...groups, { id: 'pine', name: 'Pine Hill' }]);
  ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///pots.jpg' }] });
  api.uploadImages.mockResolvedValueOnce(['https://example.com/pots.jpg']);
  const screen = render(<Screen navigation={mockNavigation} route={{ params: {
    initialCommunityId: 'maple', initialListingType: 'giveaway',
  } }} />);
  await screen.findByHintText('Visible to Maplewood.');
  fireEvent.press(screen.getByLabelText('Change neighborhood'));
  fireEvent.press(screen.getByText('Brookside'));
  fireEvent.press(screen.getByText('Done'));
  fireEvent.changeText(screen.getByLabelText('Listing title'), 'Flower pots');
  fireEvent.press(screen.getByLabelText('Add photos'));
  await act(async () => fireEvent.press(screen.getByText('Camera')));
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Maplewood and Brookside.')));
  expect(api.createListing).toHaveBeenCalledTimes(1);
  expect(api.createListing).toHaveBeenCalledWith(expect.objectContaining({
    listingType: 'giveaway', communityIds: ['maple', 'brook'], communityId: undefined,
    visibility: ['neighborhood'], townPreviewEnabled: false,
  }));
  expect(mockShowToast).toHaveBeenCalledWith('Flower pots shared with Maplewood and Brookside.', 'success', null,
    expect.objectContaining({ label: 'View item' }));
});

it('resumes only saved neighborhoods without adding the one being browsed', async () => {
  api.getCommunities.mockResolvedValue([...groups, { id: 'pine', name: 'Pine Hill' }]);
  readDraft.mockResolvedValueOnce({ title: 'Tent', visibility: ['neighborhood'], audienceCommunityIds: ['maple', 'brook'] });
  const Screen = require('../../src/screens/CreateListingScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialCommunityId: 'pine' } }} />);
  await screen.findByHintText('Visible to Pine Hill.');
  fireEvent.press(await screen.findByText('Continue draft'));
  expect(screen.getByHintText('Visible to Maplewood and Brookside.')).toBeEnabled();
});
