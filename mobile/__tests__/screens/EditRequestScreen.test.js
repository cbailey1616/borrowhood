import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';

const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };
const mockShowError = jest.fn();

jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: mockShowError, showToast: jest.fn() }) }));

beforeEach(() => { jest.clearAllMocks(); api.getCategories.mockResolvedValue([{ id: 'cat-1', name: 'Tools', slug: 'tools-hardware' }]); api.updateRequest.mockResolvedValue({}); });

describe('EditRequestScreen', () => {
  const request = { id: 'req-1', type: 'item', title: 'Need a Drill', description: 'For home project', categoryId: 'cat-1', visibility: ['close_friends'], neededFrom: null, neededUntil: null };
  const route = { params: { request } };

  it('removes an attached photo without uploading it again', async () => {
    const Screen = require('../../src/screens/EditRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { request: { ...request, categoryId: null, photoUrl: 'https://test.example/photo.jpg' } } }} />);
    fireEvent.press(screen.getByLabelText('Remove request photo'));
    await act(async () => { fireEvent.press(screen.getByText(/Save/i)); });
    expect(api.updateRequest).toHaveBeenCalledWith(request.id, expect.objectContaining({ photoUrl: null }));
    expect(api.uploadImages).not.toHaveBeenCalled();
  });

  it('pre-populates title from route.params', () => {
    const Screen = require('../../src/screens/EditRequestScreen').default;
    const { getByDisplayValue } = render(<Screen navigation={mockNavigation} route={route} />);
    expect(getByDisplayValue('Need a Drill')).toBeTruthy();
  });

  it('pre-populates description', () => {
    const Screen = require('../../src/screens/EditRequestScreen').default;
    const { getByDisplayValue } = render(<Screen navigation={mockNavigation} route={route} />);
    expect(getByDisplayValue('For home project')).toBeTruthy();
  });

  it('keeps blocked edits on screen and lets the author clear the original description', async () => {
    api.updateRequest.mockRejectedValueOnce(Object.assign(new Error('Please review your post.'), { code: 'CONTENT_NOT_ALLOWED', status: 422 }));
    const Screen = require('../../src/screens/EditRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    expect(screen.getByRole('link', { name: /what’s allowed/ })).toBeTruthy();
    fireEvent.changeText(screen.getByDisplayValue(request.title), 'Updated item');
    await act(async () => fireEvent.press(screen.getByText('Save changes')));
    expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({
      type: 'validation', title: 'Changes weren’t saved', primaryAction: 'Keep editing',
    }));
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByDisplayValue(request.description), '');
    await act(async () => fireEvent.press(screen.getByText('Save changes')));
    expect(api.updateRequest).toHaveBeenLastCalledWith(request.id, expect.objectContaining({ title: 'Updated item', description: '' }));
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('save calls api.updateRequest', async () => {
    const Screen = require('../../src/screens/EditRequestScreen').default;
    const { getByText } = render(<Screen navigation={mockNavigation} route={route} />);
    await act(async () => { fireEvent.press(getByText(/Save/i)); });
    expect(api.updateRequest).toHaveBeenCalled();
  });

  it('preserves an existing Town-only audience when saving another edit', async () => {
    api.getCommunities.mockResolvedValueOnce([{ id: 'community-1' }]);
    const Screen = require('../../src/screens/EditRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { request: { ...request, visibility: 'town' } } }} />);
    await act(async () => {});
    fireEvent.changeText(screen.getByDisplayValue('Need a Drill'), 'Updated request');
    await act(async () => fireEvent.press(screen.getByText(/Save/i)));
    expect(api.updateRequest).toHaveBeenCalledWith(request.id, expect.objectContaining({ visibility: ['town'] }));
  });

  it('validates required title', async () => {
    const emptyRoute = { params: { request: { ...request, title: '' } } };
    const Screen = require('../../src/screens/EditRequestScreen').default;
    const { getByText } = render(<Screen navigation={mockNavigation} route={emptyRoute} />);
    await act(async () => { fireEvent.press(getByText(/Save/i)); });
    expect(getByText('What do you need to borrow?')).toBeTruthy();
    expect(mockShowError).not.toHaveBeenCalled();
  });

  it('title is editable', () => {
    const Screen = require('../../src/screens/EditRequestScreen').default;
    const { getByDisplayValue } = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.changeText(getByDisplayValue('Need a Drill'), 'Updated Title');
  });
});

it('keeps the saved neighborhood when the server did not return its ID', async () => {
  api.getCommunities.mockResolvedValueOnce([{ id: 'another', name: 'Laurel Hill' }]);
  const Screen = require('../../src/screens/EditRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: {
    request: { id: 'req-1', title: 'Need a drill', visibility: 'neighborhood' },
  } }} />);
  await waitFor(() => expect(screen.getByHintText('Visible to Neighborhood.')).toBeEnabled());
  fireEvent.changeText(screen.getByLabelText('Item'), 'Looking for a drill');
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Neighborhood.')));
  expect(api.updateRequest).toHaveBeenCalledWith('req-1', expect.objectContaining({
    visibility: ['neighborhood'], communityId: undefined,
  }));
});

it('saves exactly the remaining neighborhood when one is removed', async () => {
  api.getCommunities.mockResolvedValueOnce([{ id: 'brook', name: 'Brookside' }, { id: 'maple', name: 'Maplewood' }]);
  const Screen = require('../../src/screens/EditRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: {
    request: { id: 'req-1', title: 'Picnic blanket', visibility: 'neighborhood', communityIds: ['maple', 'brook'] },
  } }} />);
  const save = await screen.findByHintText('Visible to Maplewood and Brookside.');
  expect(save).toHaveProp('accessibilityLabel', 'Save changes');
  expect(save).toHaveTextContent(/^Save changes$/);
  fireEvent.press(screen.getByLabelText('Change neighborhood'));
  fireEvent.press(screen.getByRole('checkbox', { name: 'Maplewood' }));
  fireEvent.press(screen.getByText('Done'));
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Brookside.')));
  expect(api.updateRequest).toHaveBeenCalledWith('req-1', expect.objectContaining({
    visibility: ['neighborhood'], communityId: 'brook', communityIds: ['brook'],
  }));
});

it('extends a legacy single-neighborhood request only after explicitly adding another', async () => {
  api.getCommunities.mockResolvedValueOnce([{ id: 'brook', name: 'Brookside' }, { id: 'maple', name: 'Maplewood' }]);
  const Screen = require('../../src/screens/EditRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: {
    request: { id: 'req-1', title: 'Camping cot', visibility: 'neighborhood', communityId: 'maple' },
  } }} />);
  await screen.findByHintText('Visible to Maplewood.');
  fireEvent.press(screen.getByLabelText('Change neighborhood'));
  fireEvent.press(screen.getByText('Brookside'));
  fireEvent.press(screen.getByText('Done'));
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Maplewood and Brookside.')));
  expect(api.updateRequest).toHaveBeenCalledWith('req-1', expect.objectContaining({
    visibility: ['neighborhood'], communityIds: ['maple', 'brook'], communityId: undefined,
  }));
});
