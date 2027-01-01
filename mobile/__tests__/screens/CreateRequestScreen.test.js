import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';
import { readDraft, saveDraft, deleteDraft } from '../../src/utils/draftStorage';
import { useFocusEffect } from '@react-navigation/native';

const mockPushPermission = jest.fn();
const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null };
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };
const mockShowError = jest.fn();
const mockShowToast = jest.fn();

jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ requestPushPermission: mockPushPermission, user: mockUser, isLoading: false, isAuthenticated: true }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: mockShowError, showToast: mockShowToast }) }));
jest.mock('../../src/utils/draftStorage', () => ({ readDraft: jest.fn(), saveDraft: jest.fn(), deleteDraft: jest.fn().mockResolvedValue() }));

beforeEach(() => { readDraft.mockResolvedValue(null); saveDraft.mockResolvedValue(); });

beforeEach(() => { jest.clearAllMocks(); mockUser.isVerified = true; delete mockUser.city; delete mockUser.state; api.getFriends.mockResolvedValue([{ id: 'friend-1' }]); api.getCommunities.mockResolvedValue([]); api.getCategories.mockResolvedValue([{ id: 'cat-1', name: 'Tools', slug: 'tools-hardware' }]); api.createRequest.mockResolvedValue({ id: 'req-1' }); });

describe('CreateRequestScreen', () => {
  it.each([false, true])('defaults to the named neighborhood and preserves Town opt-in on refocus (%s)', async optIn => {
    mockUser.city = 'Upton'; mockUser.state = 'MA';
    api.getCommunities.mockResolvedValue([{ id: 'community-1', name: 'Maplewood Estates' }]);
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);

    await screen.findByHintText('Visible to Maplewood Estates.');
    expect(screen.getByLabelText('Maplewood Estates').props.accessibilityState.checked).toBe(true);
    expect(screen.getByText('Only members of Maplewood Estates can see this request.')).toBeTruthy();
    expect(screen.getByLabelText('Friends').props.accessibilityState.checked).toBe(false);
    expect(screen.getByLabelText('Town').props.accessibilityState.checked).toBe(false);
    if (optIn) fireEvent.press(screen.getByLabelText('Town'));
    await act(async () => { useFocusEffect.mock.calls[0][0](); });
    expect(screen.getByHintText(optIn ? 'Visible to Maplewood Estates and Town (Upton).' : 'Visible to Maplewood Estates.')).toBeEnabled();
    fireEvent.changeText(screen.getByPlaceholderText(/Power drill/), 'Weekend ladder');
    await act(async () => fireEvent.press(screen.getByTestId('CreateRequest.button.submit')));
    expect(api.createRequest).toHaveBeenCalledWith(expect.objectContaining({
      visibility: optIn ? ['neighborhood', 'town'] : ['neighborhood'],
      communityId: 'community-1', communityIds: ['community-1'], townPreviewEnabled: optIn,
    }));
  });

  it('waits for friends before choosing the default audience', async () => {
    mockUser.city = 'Upton'; mockUser.state = 'MA';
    let finishFriends;
    api.getFriends.mockReturnValueOnce(new Promise(resolve => { finishFriends = resolve; }));
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByPlaceholderText(/Power drill/);
    expect(screen.getByTestId('CreateRequest.button.submit')).toBeDisabled();
    await act(async () => finishFriends([{ id: 'friend-1' }]));
    expect(screen.getByLabelText('Friends').props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText('Town').props.accessibilityState.checked).toBe(false);
  });

  it.each([['town'], ['close_friends']])('does not expand a restored %s request draft', async scope => {
    mockUser.city = 'Upton'; mockUser.state = 'MA';
    api.getCommunities.mockResolvedValue([{ id: 'community-1' }]);
    readDraft.mockResolvedValueOnce({ title: 'Saved request', visibility: [scope] });
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByDisplayValue('Saved request');
    await waitFor(() => expect(screen.getByTestId('CreateRequest.button.submit')).not.toBeDisabled());
    await act(async () => fireEvent.press(screen.getByTestId('CreateRequest.button.submit')));
    expect(api.createRequest).toHaveBeenCalledWith(expect.objectContaining({ visibility: [scope] }));
  });
  it('lets an unverified member with no friends post a Town request', async () => {
    mockUser.isVerified = false;
    mockUser.city = 'Upton'; mockUser.state = 'MA';
    api.getFriends.mockResolvedValue([]);
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByText('Choose who can see your post.');
    expect(screen.getByTestId('CreateRequest.button.submit')).toBeDisabled();
    expect(screen.getByLabelText('Town').props.accessibilityState.checked).toBe(false);
    fireEvent.press(screen.getByLabelText('Town'));
    expect(screen.getByHintText('Visible to Town (Upton).')).toBeEnabled();
    fireEvent.changeText(screen.getByPlaceholderText(/Power drill/), 'A ladder for the weekend');
    await waitFor(() => expect(screen.getByTestId('CreateRequest.button.submit')).not.toBeDisabled());
    fireEvent.press(screen.getByTestId('CreateRequest.button.submit'));
    await waitFor(() => expect(api.createRequest).toHaveBeenCalledWith(expect.objectContaining({
      title: 'A ladder for the weekend', visibility: ['town'], townPreviewEnabled: true,
    })));
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    expect(mockShowError).not.toHaveBeenCalled();
  });

  it('renders title input', async () => {
    const CreateRequestScreen = require('../../src/screens/CreateRequestScreen').default;
    const { findByPlaceholderText } = render(<CreateRequestScreen navigation={mockNavigation} />);
    await findByPlaceholderText(/Power drill/);
  });

  it('renders description input', async () => {
    const CreateRequestScreen = require('../../src/screens/CreateRequestScreen').default;
    const { findByLabelText } = render(<CreateRequestScreen navigation={mockNavigation} />);
    await findByLabelText('Details');
  });

  it('post request validates required fields', async () => {
    const CreateRequestScreen = require('../../src/screens/CreateRequestScreen').default;
    const { getByPlaceholderText, getByText, findByHintText } = render(<CreateRequestScreen navigation={mockNavigation} />);
    await waitFor(() => { expect(getByPlaceholderText(/Power drill/)).toBeTruthy(); });
    // Title is the required field (Category is optional). Submit with an empty
    // title and validation should fire.
    const submit = await findByHintText('Visible to Friends.');
    expect(submit).toBeEnabled();
    await act(async () => { fireEvent.press(submit); });
    expect(mockShowError).not.toHaveBeenCalled();
    expect(getByText('What do you need to borrow?')).toBeTruthy();
  });

  it('shows Post request with the selected audience in its accessibility hint', async () => {
    const CreateRequestScreen = require('../../src/screens/CreateRequestScreen').default;
    const { findByHintText } = render(<CreateRequestScreen navigation={mockNavigation} />);
    const submit = await findByHintText('Visible to Friends.');
    expect(submit).toHaveProp('accessibilityLabel', 'Post request');
    expect(submit).toHaveTextContent(/^Post request$/);
  });

  it('blocks a request nobody can see and offers an explicit next step', async () => {
    mockUser.isVerified = false;
    api.getFriends.mockResolvedValue([]);
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const { findByText, getByTestId, getByPlaceholderText } = render(<Screen navigation={mockNavigation} />);
    await findByText('Choose who can see your post.');
    fireEvent.changeText(getByPlaceholderText(/Power drill/), 'A drill');
    const submit = getByTestId('CreateRequest.button.submit');
    expect(submit).toBeDisabled();
    expect(submit).toHaveTextContent(/^Choose an audience$/);
    expect(api.createRequest).not.toHaveBeenCalled();
    expect(await findByText('Choose who can see your post.')).toBeTruthy();
  });

  it('shows date presets without requiring typed date strings or optional details', async () => {
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const { findByText, getByLabelText, queryByText, queryByPlaceholderText } = render(<Screen navigation={mockNavigation} />);
    await findByText('Today');
    fireEvent.press(await findByText('Choose dates'));
    expect(getByLabelText('Choose needed from date')).toBeTruthy();
    expect(queryByPlaceholderText('YYYY-MM-DD')).toBeNull();
    expect(queryByText('Select a category')).toBeNull();
  });
});


describe('item request photos', () => {
  it.each([false, true])('uploads before posting and preserves the form on failure (%s)', async fail => {
    const picker = require('expo-image-picker');
    picker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///requested-drill.jpg' }] });
    if (fail) api.uploadImages.mockRejectedValueOnce(new Error('Photo upload failed'));
    else api.uploadImages.mockResolvedValueOnce(['https://test.example/request.jpg']);
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await waitFor(() => expect(screen.getByTestId('CreateRequest.button.submit')).not.toBeDisabled());
    fireEvent.changeText(screen.getByPlaceholderText(/Power drill/), 'A specific drill');
    fireEvent.press(screen.getByLabelText('Add request photo'));
    fireEvent.press(await screen.findByTestId('RequestPhoto.library'));
    await screen.findByLabelText('Remove request photo');
    fireEvent.press(screen.getByTestId('CreateRequest.button.submit'));
    await waitFor(() => expect(api.uploadImages).toHaveBeenCalledWith(['file:///requested-drill.jpg'], 'listings'));
    if (fail) {
      await waitFor(() => expect(mockShowError).toHaveBeenCalled());
      expect(api.createRequest).not.toHaveBeenCalled();
      expect(screen.getByDisplayValue('A specific drill')).toBeTruthy();
      expect(screen.getByLabelText('Remove request photo')).toBeTruthy();
    } else await waitFor(() => expect(api.createRequest).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: 'https://test.example/request.jpg' })));
  });
});

it('lets a member correct a blocked Wanted post before publishing it', async () => {
  api.createRequest.mockRejectedValueOnce(Object.assign(new Error('Please review your post.'), { code: 'CONTENT_NOT_ALLOWED', status: 422 }));
  readDraft.mockResolvedValueOnce({ title: 'My request', description: 'Original details', visibility: ['close_friends'] });
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByDisplayValue('My request');
  expect(screen.getByRole('link', { name: /what’s allowed/ })).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByTestId('CreateRequest.button.submit')));
  expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({
    type: 'validation', title: 'Post wasn’t published', primaryAction: 'Edit post',
  }));
  expect(mockNavigation.goBack).not.toHaveBeenCalled();
  expect(mockPushPermission).not.toHaveBeenCalled();
  expect(deleteDraft).not.toHaveBeenCalled();
  act(() => mockShowError.mock.calls[0][0].onPrimaryPress());
  fireEvent.changeText(screen.getByDisplayValue('Original details'), 'For my garden');
  await act(async () => fireEvent.press(screen.getByTestId('CreateRequest.button.submit')));
  expect(api.createRequest).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'My request', description: 'For my garden' }));
  expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
});

it('retries a wanted post with its original submission ID after a lost response', async () => {
  api.createRequest.mockRejectedValueOnce(new Error('Response lost')).mockResolvedValueOnce({id:'saved-request'});
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  fireEvent.changeText(await screen.findByPlaceholderText(/Power drill/), 'Weekend ladder');
  await waitFor(() => expect(screen.getByTestId('CreateRequest.button.submit')).not.toBeDisabled());
  await act(async () => fireEvent.press(screen.getByTestId('CreateRequest.button.submit')));
  expect(mockShowError).toHaveBeenCalled();
  expect(mockNavigation.goBack).not.toHaveBeenCalled();
  expect(mockPushPermission).not.toHaveBeenCalled();
  const attempt = api.createRequest.mock.calls[0][0];
  expect(attempt.clientRequestId).toEqual(expect.any(String));
  await act(async () => fireEvent.press(screen.getByTestId('CreateRequest.button.submit')));
  expect(api.createRequest.mock.calls[1][0]).toEqual(attempt);
  expect(mockPushPermission).toHaveBeenCalledWith('post_replies');
  expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
});


it('opens Ask with the item prefilled instead of an unrelated saved wanted draft',async()=>{
 readDraft.mockImplementation(async scope=>scope==='user-1.request.new'?{title:'Unrelated old draft',description:'Old details'}:null);
 const Screen=require('../../src/screens/CreateRequestScreen').default;
 const screen=render(<Screen navigation={mockNavigation} route={{params:{initialTitle:'Life jackets',projectItemId:'slot-1'}}}/>);
 await screen.findByDisplayValue('Life jackets');
 expect(readDraft).toHaveBeenCalledWith('user-1.request.project.slot-1');
 expect(screen.queryByDisplayValue('Unrelated old draft')).toBeNull();
 fireEvent.press(screen.getByText('Category and expiry'));
 expect(screen.queryByText('Discard draft and start fresh')).toBeNull();
});

it('holds a draft with a changed neighborhood until the old choice is cleared', async () => {
  api.getCommunities.mockResolvedValue([{ id: 'other-group', name: 'Laurel Hill' }]);
  readDraft.mockResolvedValueOnce({ title: 'Power saw', visibility: ['neighborhood'], audienceCommunityId: 'old-group' });
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText(/Your neighborhood changed/);
  fireEvent.press(screen.getByLabelText('Friends'));
  expect(screen.getByTestId('CreateRequest.button.submit')).toBeDisabled();
  fireEvent.press(screen.getByLabelText('Neighborhood'));
  expect(screen.getByHintText('Visible to Friends.')).toBeEnabled();
  fireEvent.press(screen.getByLabelText('Laurel Hill'));
  await act(async () => fireEvent.press(screen.getByTestId('CreateRequest.button.submit')));
  expect(api.createRequest).toHaveBeenCalledWith(expect.objectContaining({
    communityId: 'other-group', visibility: ['close_friends', 'neighborhood'],
  }));
});

it('shows service-specific inline validation and allows fixing it in place', async () => {
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByHintText('Visible to Friends.');
  fireEvent.press(screen.getByText('Help'));
  expect(screen.queryByLabelText('Add request photo')).toBeNull();
  fireEvent.press(screen.getByTestId('CreateRequest.button.submit'));
  expect(screen.getByText('What do you need help with?')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Help needed'), 'Move a sofa');
  expect(screen.queryByText('What do you need help with?')).toBeNull();
  expect(mockShowError).not.toHaveBeenCalled();
});

it('blocks even a legacy private draft until an audience is chosen', async () => {
  readDraft.mockResolvedValueOnce({ title: 'Old draft', visibility: ['private'] });
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Choose who can see your post.');
  expect(screen.queryByLabelText('Only me')).toBeNull();
  expect(screen.getByTestId('CreateRequest.button.submit')).toBeDisabled();
  fireEvent.press(screen.getByLabelText('Friends'));
  expect(screen.getByHintText('Visible to Friends.')).toBeEnabled();
});


it('requires a new Town choice after a move without losing draft text', async () => {
  mockUser.city = 'Upton'; mockUser.state = 'MA';
  readDraft.mockResolvedValueOnce({ title: 'Power saw', visibility: ['town'], audienceTown: 'Milford, MA' });
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText(/Your town changed/);
  expect(screen.getByTestId('CreateRequest.button.submit')).toBeDisabled();
  fireEvent.press(screen.getByLabelText('Town'));
  fireEvent.press(screen.getByLabelText('Town'));
  expect(screen.getByHintText('Visible to Town (Upton).')).toBeEnabled();
  expect(screen.getByDisplayValue('Power saw')).toBeTruthy();
});

it('highlights the chosen date and gives the actual offer cutoff', async () => {
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByHintText('Visible to Friends.');
  fireEvent.press(screen.getByText('Today'));
  expect(screen.getByRole('button', { name: 'Today', selected: true })).toBeTruthy();
  expect(screen.getByText('Accepting offers through today.')).toBeTruthy();
  expect(screen.queryByText(/1 week/i)).toBeNull();
  fireEvent.press(screen.getByText('This weekend'));
  expect(screen.getByRole('button', { name: 'This weekend', selected: true })).toBeTruthy();
  fireEvent.press(screen.getByText('Flexible'));
  expect(screen.getByText('Accepting offers for 1 week.')).toBeTruthy();
});

const groups = [{ id: 'brook', name: 'Brookside' }, { id: 'maple', name: 'Maplewood' }];

it('uses the group from Home, lets people change it, and links the receipt to the request', async () => {
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  api.getCommunities.mockResolvedValue(groups);
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialCommunityId: 'maple' } }} />);
  await screen.findByHintText('Visible to Maplewood.');
  fireEvent.press(screen.getByLabelText('Change neighborhood'));
  fireEvent.press(screen.getByRole('checkbox', { name: 'Maplewood' }));
  fireEvent.press(screen.getByText('Brookside'));
  fireEvent.press(screen.getByText('Done'));
  fireEvent.changeText(screen.getByLabelText('Item'), 'Party tent');
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Brookside.')));
  expect(api.createRequest).toHaveBeenCalledWith(expect.objectContaining({
    visibility: ['neighborhood'], communityId: 'brook', communityIds: ['brook'], townPreviewEnabled: false,
  }));
  expect(mockShowToast).toHaveBeenCalledWith('Party tent shared with Brookside.', 'success', null,
    expect.objectContaining({ label: 'View request' }));
  mockShowToast.mock.calls[0][3].onPress();
  expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestDetail', { id: 'req-1' });
});

it('resumes the original group when browsing a different one', async () => {
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  api.getCommunities.mockResolvedValue(groups);
  readDraft.mockResolvedValueOnce({ title: 'Tent', visibility: ['neighborhood'], audienceCommunityId: 'maple' });
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialCommunityId: 'brook' } }} />);
  await screen.findByHintText('Visible to Maplewood.');
  expect(screen.getByHintText('Visible to Maplewood.')).toBeEnabled();
});

it.each([undefined, 'missing'])('does not guess when the starting group is %s', async initialCommunityId => {
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  api.getCommunities.mockResolvedValue(groups);
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialCommunityId } }} />);
  await screen.findByText('Choose who can see your post.');
  expect(screen.getByTestId('CreateRequest.button.submit')).toBeDisabled();
  fireEvent.press(screen.getByLabelText('Neighborhood'));
  fireEvent.press(screen.getByText('Maplewood'));
  fireEvent.press(screen.getByText('Done'));
  expect(screen.getByHintText('Visible to Maplewood.')).toBeEnabled();
});

it.each(['d8e8f301-a1c4-44e4-8c64-aad66f50e365', 'local-template:42'])(
  'only links a saved plan item to Wanted (%s)', async projectItemId => {
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { initialTitle: 'Tent', projectItemId } }} />);
    await screen.findByHintText('Visible to Friends.');
    await act(async () => fireEvent.press(screen.getByTestId('CreateRequest.button.submit')));
    expect(api.createRequest.mock.calls[0][0].projectItemId).toBe(projectItemId.startsWith('local') ? undefined : projectItemId);
  });

it('keeps a Wanted post in the selected neighborhoods on refocus and retry', async () => {
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  api.getCommunities.mockResolvedValue(groups);
  api.createRequest.mockRejectedValueOnce(new Error('Connection lost'));
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Choose who can see your post.');
  fireEvent.press(screen.getByLabelText('Neighborhood'));
  fireEvent.press(screen.getByText('Maplewood'));
  fireEvent.press(screen.getByText('Brookside'));
  fireEvent.press(screen.getByText('Done'));
  fireEvent.changeText(screen.getByLabelText('Item'), 'Picnic blanket');
  api.getCommunities.mockResolvedValue([{ id: 'pine', name: 'Pine Hill' }, ...groups]);
  await act(async () => { useFocusEffect.mock.calls[0][0](); });
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Maplewood and Brookside.')));
  const attempt = api.createRequest.mock.calls[0][0];
  expect(attempt).toMatchObject({ visibility: ['neighborhood'], communityIds: ['maple', 'brook'], townPreviewEnabled: false });
  expect(attempt.communityId).toBeUndefined();
  expect(saveDraft).toHaveBeenCalledWith('user-1.request.new', expect.objectContaining({
    audienceCommunityIds: ['maple', 'brook'],
  }));
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Maplewood and Brookside.')));
  expect(api.createRequest.mock.calls[1][0]).toEqual(attempt);
});

it('blocks a partial neighborhood match in a draft, including when other audiences are selected', async () => {
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  api.getCommunities.mockResolvedValue(groups);
  readDraft.mockResolvedValueOnce({ title: 'Tent', visibility: ['neighborhood'], audienceCommunityIds: ['maple', 'old'] });
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText(/A neighborhood you chose is no longer available/);
  fireEvent.press(screen.getByLabelText('Friends'));
  expect(screen.getByTestId('CreateRequest.button.submit')).toBeDisabled();
  expect(api.createRequest).not.toHaveBeenCalled();
});

it('summarizes larger selections by count without losing their IDs', async () => {
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  api.getCommunities.mockResolvedValue([...groups, { id: 'pine', name: 'Pine Hill' }]);
  readDraft.mockResolvedValueOnce({ title: 'Tent', visibility: ['neighborhood'], audienceCommunityIds: ['maple', 'pine', 'brook'] });
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByText('Maplewood, Pine Hill and 1 more');
  fireEvent.press(screen.getByHintText('Visible to 3 neighborhoods.'));
  await waitFor(() => expect(api.createRequest).toHaveBeenCalledWith(expect.objectContaining({
    visibility: ['neighborhood'], communityIds: ['maple', 'pine', 'brook'], communityId: undefined,
  })));
});

it('rebuilds a failed request if one of two neighborhoods is replaced', async () => {
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  api.getCommunities.mockResolvedValue([...groups, { id: 'pine', name: 'Pine Hill' }]);
  api.createRequest.mockRejectedValueOnce(new Error('Connection lost'));
  readDraft.mockResolvedValueOnce({ title: 'Tent', visibility: ['neighborhood'], audienceCommunityIds: ['maple', 'brook'] });
  const screen = render(<Screen navigation={mockNavigation} />);
  const submit = await screen.findByHintText('Visible to Maplewood and Brookside.');
  await act(async () => fireEvent.press(submit));
  expect(api.createRequest.mock.calls[0][0].communityIds).toEqual(['maple', 'brook']);
  fireEvent.press(screen.getByLabelText('Change neighborhood'));
  fireEvent.press(screen.getByText('Brookside'));
  fireEvent.press(screen.getByText('Pine Hill'));
  fireEvent.press(screen.getByText('Done'));
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Maplewood and Pine Hill.')));
  expect(api.createRequest.mock.calls[1][0].communityIds).toEqual(['maple', 'pine']);
});

it('clears every saved neighborhood when switching to Friends and Town', async () => {
  mockUser.city = 'Upton'; mockUser.state = 'MA';
  const Screen = require('../../src/screens/CreateRequestScreen').default;
  api.getCommunities.mockResolvedValue(groups);
  readDraft.mockResolvedValueOnce({ title: 'Tent', visibility: ['neighborhood'], audienceCommunityIds: ['maple', 'brook'] });
  const screen = render(<Screen navigation={mockNavigation} />);
  await screen.findByHintText('Visible to Maplewood and Brookside.');
  fireEvent.press(screen.getByLabelText('Friends'));
  fireEvent.press(screen.getByLabelText('Town'));
  expect(screen.getByHintText('Visible to Maplewood, Brookside, Friends and Town (Upton).')).toBeEnabled();
  fireEvent.press(screen.getByLabelText('Maplewood and Brookside'));
  await act(async () => fireEvent.press(screen.getByHintText('Visible to Friends and Town (Upton).')));
  const payload = api.createRequest.mock.calls[0][0];
  expect(payload.visibility).toEqual(['close_friends', 'town']);
  expect(payload.communityIds).toBeUndefined();
  expect(payload.communityId).toBeUndefined();
});

describe('Wanted draft cleanup', () => {
  it('ignores an old date-only draft and never saves settings or blank input on close', async () => {
    readDraft.mockResolvedValueOnce({ title: ' ', neededFrom: '2020-10-14', neededUntil: '2020-10-15',
      visibility: ['town'], categoryId: 'tools', expiresIn: 'custom', customExpiry: '2020-10-14T18:00:00Z' });
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByHintText('Visible to Friends.');
    expect(screen.getByRole('button', { name: 'Flexible', selected: true })).toBeTruthy();
    expect(screen.queryByText('Wanted draft restored.')).toBeNull();
    expect(screen.queryByLabelText('Choose needed from date')).toBeNull();
    fireEvent.press(screen.getByText('Today'));
    fireEvent.press(screen.getByLabelText('Friends'));
    fireEvent.changeText(screen.getByLabelText('Item'), '    ');
    screen.unmount();
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it('keeps real content, resets past dates before display and submits no old dates', async () => {
    readDraft.mockResolvedValueOnce({ title: 'Ladder', description: '10 foot', visibility: ['close_friends'],
      datePreset: 'today', neededFrom: '2020-10-14', neededUntil: '2020-10-14',
      expiresIn: 'custom', customExpiry: '2020-10-14T17:00:00Z' });
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByDisplayValue('Ladder');
    expect(screen.getByText('Wanted draft restored.')).toBeTruthy();
    expect(screen.getByDisplayValue('10 foot')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Flexible', selected: true })).toBeTruthy();
    expect(screen.getByText(/Past dates were reset/)).toBeTruthy();
    expect(screen.getByText('Accepting offers for 1 week.')).toBeTruthy();
    const submit = await screen.findByHintText('Visible to Friends.');
    await act(async () => fireEvent.press(submit));
    expect(api.createRequest).toHaveBeenCalledTimes(1);
    const [payload] = api.createRequest.mock.calls[0];
    expect(payload).toMatchObject({ title: 'Ladder', expiresIn: '1w', visibility: ['close_friends'] });
    expect(payload.neededFrom).toBeUndefined();
    expect(payload.neededUntil).toBeUndefined();
    expect(payload.expiresAt).toBeUndefined();
  });

  it('never opens the custom picker at an expired date from an unused option', async () => {
    readDraft.mockResolvedValueOnce({ title: 'Garden hose', visibility: ['close_friends'],
      expiresIn: '1w', customExpiry: '2020-10-14T17:00:00Z' });
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    await screen.findByDisplayValue('Garden hose');
    fireEvent.press(screen.getByText('Category and expiry'));
    fireEvent.press(screen.getByText('Custom'));
    const picker = screen.UNSAFE_getByType('DateTimePicker');
    expect(picker.props.value.getTime()).toBeGreaterThan(Date.now());
  });

  it('clears a restored Wanted post after its last content is removed', async () => {
    readDraft.mockResolvedValueOnce({ title: 'Saw', visibility: ['close_friends'] });
    const Screen = require('../../src/screens/CreateRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} />);
    fireEvent.changeText(await screen.findByDisplayValue('Saw'), '');
    screen.unmount();
    expect(deleteDraft).toHaveBeenCalledWith('user-1.request.new');
    expect(saveDraft).not.toHaveBeenCalled();
  });
});
