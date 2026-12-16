import React from 'react';
import { Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';
import { UNSTABLE_usePreventRemove as usePreventRemove } from '@react-navigation/native';

const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null };
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };
const mockShowError = jest.fn();

jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, isLoading: false, isAuthenticated: true }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: mockShowError, showToast: jest.fn() }) }));

beforeEach(() => { jest.clearAllMocks(); api.getCategories.mockResolvedValue([{ id: 'cat-1', name: 'Tools', slug: 'tools-hardware' }]); api.updateListing.mockResolvedValue({}); api.deleteListing.mockResolvedValue({}); });

describe('EditListingScreen', () => {
  const listing = { id: 'l-1', title: 'My Drill', description: 'DeWalt 20V', condition: 'good', isFree: true, pricePerDay: 0, depositAmount: 0, visibility: 'close_friends', category: { id: 'cat-1', name: 'Tools' }, photos: ['https://test.com/photo.jpg'], minDuration: 1, maxDuration: 14 };
  const route = { params: { listing } };

  it('does not treat an automatic neighborhood refresh as an unsaved edit', async () => {
    api.getCommunities.mockResolvedValueOnce([{ id: 'comm-1', isMember: true }]);
    const Screen = require('../../src/screens/EditListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await act(async () => {});
    expect(api.getCommunities).toHaveBeenCalled();
    expect(usePreventRemove).toHaveBeenLastCalledWith(false, expect.any(Function));
    fireEvent.changeText(screen.getByDisplayValue('My Drill'), 'Updated drill');
    expect(usePreventRemove).toHaveBeenLastCalledWith(true, expect.any(Function));
  });

  it('adds the cropped camera image alongside existing listing photos', async () => {
    ImagePicker.launchCameraAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///cropped-camera.jpg' }] });
    const Screen = require('../../src/screens/EditListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await act(async () => fireEvent.press(screen.getByText('Camera')));
    expect(ImagePicker.launchCameraAsync).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: true }));
    const uris = screen.UNSAFE_getAllByType(Image).map(image => image.props.source?.uri);
    expect(uris).toEqual(expect.arrayContaining(['file:///cropped-camera.jpg', 'https://test.com/photo.jpg']));
  });

  it('pre-populates form from route.params.listing', () => {
    const EditListingScreen = require('../../src/screens/EditListingScreen').default;
    const { getByDisplayValue } = render(<EditListingScreen navigation={mockNavigation} route={route} />);
    expect(getByDisplayValue('My Drill')).toBeTruthy();
    expect(getByDisplayValue('DeWalt 20V')).toBeTruthy();
  });

  it('keeps blocked edits on screen and lets the author clear the original description', async () => {
    api.updateListing.mockRejectedValueOnce(Object.assign(new Error('Please review your post.'), { code: 'CONTENT_NOT_ALLOWED', status: 422 }));
    const Screen = require('../../src/screens/EditListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    expect(screen.getByRole('link', { name: /what’s allowed/ })).toBeTruthy();
    fireEvent.changeText(screen.getByDisplayValue(listing.title), 'Updated item');
    await act(async () => fireEvent.press(screen.getByText('Save changes')));
    expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({
      type: 'validation', title: 'Changes weren’t saved', primaryAction: 'Keep editing',
    }));
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByDisplayValue(listing.description), '');
    await act(async () => fireEvent.press(screen.getByText('Save changes')));
    expect(api.updateListing).toHaveBeenLastCalledWith(listing.id, expect.objectContaining({ title: 'Updated item', description: '' }));
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('save calls api.updateListing', async () => {
    const EditListingScreen = require('../../src/screens/EditListingScreen').default;
    const { getByText } = render(<EditListingScreen navigation={mockNavigation} route={route} />);
    await act(async () => { fireEvent.press(getByText('Save changes')); });
    expect(api.updateListing).toHaveBeenCalled();
  });

  it('keeps both neighborhoods on a title edit without including other memberships', async () => {
    api.getCommunities.mockResolvedValueOnce([
      { id: 'pine', name: 'Pine Hill' }, { id: 'brook', name: 'Brookside' }, { id: 'maple', name: 'Maplewood' },
    ]);
    const Screen = require('../../src/screens/EditListingScreen').default;
    const item = { ...listing, visibility: 'neighborhood', communityIds: ['maple', 'brook'] };
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: item } }} />);
    const save = await screen.findByHintText('Visible to Maplewood and Brookside.');
    expect(save).toHaveProp('accessibilityLabel', 'Save changes');
    expect(save).toHaveTextContent(/^Save changes$/);
    expect(usePreventRemove).toHaveBeenLastCalledWith(false, expect.any(Function));
    fireEvent.changeText(screen.getByDisplayValue('My Drill'), 'Updated drill');
    await act(async () => fireEvent.press(save));
    expect(api.updateListing).toHaveBeenCalledWith(item.id, expect.objectContaining({
      visibility: ['neighborhood'], communityIds: ['maple', 'brook'], communityId: undefined,
    }));
  });

  it('preserves an existing Town-only audience when saving another edit', async () => {
    api.getCommunities.mockResolvedValueOnce([{ id: 'community-1' }]);
    const Screen = require('../../src/screens/EditListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: { ...listing, visibility: 'town' } } }} />);
    await act(async () => {});
    fireEvent.changeText(screen.getByDisplayValue('My Drill'), 'Updated drill');
    await act(async () => fireEvent.press(screen.getByText('Save changes')));
    expect(api.updateListing).toHaveBeenCalledWith(listing.id, expect.objectContaining({ visibility: ['town'] }));
  });

  it('does not turn the last unchecked audience into a private post', async () => {
    const Screen = require('../../src/screens/EditListingScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await act(async () => {});
    fireEvent.press(screen.getByLabelText('Friends'));
    expect(screen.queryByLabelText('Only me')).toBeNull();
    const save = screen.getByLabelText('Choose an audience');
    expect(save).toBeDisabled();
    fireEvent.press(save);
    expect(api.updateListing).not.toHaveBeenCalled();
  });

  it.each([false, true])('preserves private offers and unreviewed listings on unrelated edits (review=%s)', async review => {
    api.getCommunities.mockResolvedValueOnce([{ id: 'comm-1', name: 'Maplewood Estates' }]);
    const Screen = require('../../src/screens/EditListingScreen').default;
    const item = { ...listing, visibility: review ? 'town' : 'private', sharingReviewRequired: review };
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: item } }} />);
    await act(async () => {});
    expect(screen.queryByLabelText('Only me')).toBeNull();
    expect(screen.getByText(/This item stays private/)).toBeTruthy();
    for (const choice of screen.getAllByRole('checkbox')) expect(choice.props.accessibilityState.checked).toBe(false);
    fireEvent.changeText(screen.getByDisplayValue('My Drill'), 'Updated drill');
    await act(async () => fireEvent.press(screen.getByText('Save changes')));
    expect(api.updateListing).toHaveBeenCalledWith(item.id, expect.objectContaining({
      visibility: ['private'], townPreviewEnabled: false,
    }));
  });

  it('saves giveaways as free even with a legacy price', async () => {
    const Screen = require('../../src/screens/EditListingScreen').default;
    const saleRoute = { params: { listing: { ...listing, listingType: 'giveaway', directFee: { amount: 25, unit: 'flat', currency: 'USD' } } } };
    const screen = render(<Screen navigation={mockNavigation} route={saleRoute} />);
    expect(screen.queryByLabelText('Sale price')).toBeNull();
    await act(async () => fireEvent.press(screen.getByText('Save changes')));
    expect(api.updateListing).toHaveBeenCalledWith('l-1', expect.objectContaining({ directFee: null, giveawayMode: 'free' }));
  });
  it('edits the price of a distinct sale', async () => {
    const Screen = require('../../src/screens/EditListingScreen').default;
    const saleRoute = { params: { listing: { ...listing, listingType: 'sell', directFee: { amount: 25, unit: 'flat', currency: 'USD' } } } };
    const screen = render(<Screen navigation={mockNavigation} route={saleRoute} />);
    fireEvent.changeText(screen.getByLabelText('Sale price'), '30');
    await act(async () => fireEvent.press(screen.getByText('Save changes')));
    expect(api.updateListing).toHaveBeenCalledWith('l-1', expect.objectContaining({ directFee: { amount: 30, unit: 'flat', currency: 'USD' } }));
  });

  it('validates required fields', async () => {
    const route2 = { params: { listing: { ...listing, title: '' } } };
    const EditListingScreen = require('../../src/screens/EditListingScreen').default;
    const { getByText, getByDisplayValue } = render(<EditListingScreen navigation={mockNavigation} route={route2} />);
    await act(async () => { fireEvent.press(getByText('Save changes')); });
    expect(getByText('Give this item a title.')).toBeTruthy();
    expect(mockShowError).not.toHaveBeenCalled();
  });

  it('title is editable', () => {
    const EditListingScreen = require('../../src/screens/EditListingScreen').default;
    const { getByDisplayValue } = render(<EditListingScreen navigation={mockNavigation} route={route} />);
    fireEvent.changeText(getByDisplayValue('My Drill'), 'Updated Drill');
  });
});
