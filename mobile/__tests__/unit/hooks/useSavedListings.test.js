import { renderHook, act, waitFor } from '@testing-library/react-native';
import useSavedListings, { refreshSavedListings } from '../../../src/hooks/useSavedListings';
import api from '../../../src/services/api';

const listeners = { focus: new Set(), blur: new Set() };
const navigation = {
  navigate: jest.fn(),
  isFocused: () => true,
  addListener: jest.fn((event, callback) => {
    listeners[event].add(callback);
    return () => listeners[event].delete(callback);
  }),
};
const focus = () => listeners.focus.forEach(callback => callback());
const refocus = () => {
  listeners.blur.forEach(callback => callback());
  focus();
};
const feedback = { showToast: jest.fn(), showError: jest.fn() };
beforeEach(() => {
  jest.clearAllMocks();
  api.getSavedListings.mockResolvedValue([]);
  api.saveListing.mockResolvedValue({ saved: true });
  api.unsaveListing.mockResolvedValue({ saved: false });
});

it.each([false, true])('loads once on mount plus initial focus (includeListings=%s)', async includeListings => {
  let complete;
  api.getSavedListings.mockReturnValueOnce(new Promise(resolve => { complete = resolve; }));
  const { result } = renderHook(() => useSavedListings(navigation, 'user-a', feedback, { includeListings }));
  await act(async () => focus());
  expect(api.getSavedListings).toHaveBeenCalledTimes(1);
  await act(async () => complete([{ id: 'ladder' }]));
  await act(async () => focus());
  expect(api.getSavedListings).toHaveBeenCalledTimes(1);
  expect(result.current.savedIds.has('ladder')).toBe(true);
});

it('refreshes saves made elsewhere when Home regains focus', async () => {
  const { result } = renderHook(() => useSavedListings(navigation, 'user-a', feedback));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  api.getSavedListings.mockResolvedValue([{ id: 'ladder' }]);
  await act(async () => { refocus(); focus(); });
  expect(api.getSavedListings).toHaveBeenCalledTimes(2);
  expect(result.current.savedIds.has('ladder')).toBe(true);
});

it('queues one return refresh behind a pending write', async () => {
  const { result } = renderHook(() => useSavedListings(navigation, 'user-a', feedback));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  let complete, write;
  api.saveListing.mockReturnValueOnce(new Promise(resolve => { complete = resolve; }));
  act(() => { write = result.current.toggle('ladder'); });
  await act(async () => { refocus(); focus(); });
  expect(api.getSavedListings).toHaveBeenCalledTimes(1);
  expect(result.current.savedIds.has('ladder')).toBe(true);
  api.getSavedListings.mockResolvedValue([{ id: 'ladder' }, { id: 'saw' }]);
  await act(async () => { complete({ saved: true }); await write; });
  expect(api.getSavedListings).toHaveBeenCalledTimes(2);
  expect([...result.current.savedIds]).toEqual(['ladder', 'saw']);
});

it('blocks duplicate taps while a save is pending', async () => {
  let complete;
  api.saveListing.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
  const { result } = renderHook(() => useSavedListings(navigation, 'user-a', feedback));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  let pending;
  act(() => { pending = result.current.toggle('ladder'); result.current.toggle('ladder'); });
  expect(api.saveListing).toHaveBeenCalledTimes(1);
  expect(result.current.pendingIds.has('ladder')).toBe(true);
  api.getSavedListings.mockResolvedValue([{ id: 'ladder' }]);
  await act(async () => { complete({ saved: true }); await pending; });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.savedIds.has('ladder')).toBe(true);
});

it('rechecks an uncertain write instead of reporting success or toggling blindly', async () => {
  const { result } = renderHook(() => useSavedListings(navigation, 'user-a', feedback));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  api.saveListing.mockRejectedValue(new Error('Network lost'));
  api.getSavedListings.mockResolvedValue([{ id: 'ladder' }]);
  await act(async () => result.current.toggle('ladder'));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(feedback.showError).toHaveBeenCalled();
  expect(feedback.showToast).not.toHaveBeenCalled();
  expect(result.current.savedIds.has('ladder')).toBe(true);
});

it('does not let a late previous-account response overwrite current saves', async () => {
  let complete;
  api.getSavedListings.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  const { result, rerender } = renderHook(({ id }) => useSavedListings(navigation, id, feedback), { initialProps: { id: 'user-a' } });
  rerender({ id: 'user-b' });
  await act(async () => focus());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  await act(async () => complete([{ id: 'previous-user-item' }]));
  expect(api.getSavedListings).toHaveBeenCalledTimes(2);
  expect(result.current.savedIds.size).toBe(0);
});

it('keeps confirmed hearts during focus reads and rejects pre-gesture results', async () => {
  api.getSavedListings.mockResolvedValue([{ id: 'saw' }]);
  const { result } = renderHook(() => useSavedListings(navigation, 'user-a', feedback));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  let finish;
  api.getSavedListings.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  act(refocus);
  expect(result.current.status).toBe('ready');
  expect(result.current.savedIds.has('saw')).toBe(true);
  api.getSavedListings.mockResolvedValue([{ id: 'saw' }, { id: 'ladder' }]);
  await act(async () => result.current.toggle('ladder'));
  await act(async () => finish([]));
  expect([...result.current.savedIds]).toEqual(['saw', 'ladder']);
});

it('handles a detail write that completes after returning to Home, scoped to the mounted account', async () => {
  const { result, unmount } = renderHook(() => useSavedListings(navigation, 'me', feedback));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  let resolveFocus;
  api.getSavedListings.mockImplementationOnce(() => new Promise(resolve => { resolveFocus = resolve; }));
  act(refocus);
  api.getSavedListings.mockResolvedValue([{ id: 'lamp' }]);
  await act(async () => refreshSavedListings('me'));
  await act(async () => resolveFocus([]));
  expect(result.current.savedIds.has('lamp')).toBe(true);
  expect(api.getSavedListings).toHaveBeenCalledTimes(3);
  await refreshSavedListings('another-account');
  unmount();
  await refreshSavedListings('me');
  expect(api.getSavedListings).toHaveBeenCalledTimes(3);
});

it('rolls back only the failed heart and blocks that ID until the server rechecks', async () => {
  const { result } = renderHook(() => useSavedListings(navigation, 'user-a', feedback));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  let reject, confirm;
  api.saveListing.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
  api.getSavedListings.mockImplementationOnce(() => new Promise(resolve => { confirm = resolve; }));
  let pending;
  act(() => { pending = result.current.toggle('ladder'); });
  expect(result.current.savedIds.has('ladder')).toBe(true);
  await act(async () => result.current.toggle('saw'));
  await act(async () => { reject(new Error('Connection lost')); });
  expect(result.current.savedIds.has('ladder')).toBe(false);
  expect(result.current.savedIds.has('saw')).toBe(true);
  expect(result.current.pendingIds.has('ladder')).toBe(true);
  await act(async () => result.current.toggle('ladder'));
  expect(api.saveListing).toHaveBeenCalledTimes(2);
  await act(async () => { confirm([{ id: 'saw' }]); await pending; });
  expect(result.current.pendingIds.size).toBe(0);
});

it('shares optimistic removal and one-shot undo between Home and Saved', async () => {
  api.getSavedListings.mockResolvedValue([{ id: 'saw' }, { id: 'ladder' }]);
  const home = renderHook(() => useSavedListings(navigation, 'me', feedback));
  const grid = renderHook(() => useSavedListings(navigation, 'me', feedback, { includeListings: true }));
  await waitFor(() => expect(grid.result.current.status).toBe('ready'));
  let complete, pending;
  api.unsaveListing.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  act(() => { pending = home.result.current.toggle('saw'); });
  expect(grid.result.current.listings).toEqual([{ id: 'ladder' }]);
  expect(home.result.current.savedIds.has('saw')).toBe(false);
  await act(async () => { complete({ saved: false }); await pending; });
  const action = feedback.showToast.mock.calls[0][3];
  expect(action.label).toBe('Undo');
  await act(async () => { await action.onPress(); await action.onPress(); });
  expect(api.saveListing).toHaveBeenCalledTimes(1);
  expect(home.result.current.savedIds.has('saw')).toBe(true);
  expect(grid.result.current.listings).toEqual([{ id: 'saw' }, { id: 'ladder' }]);
});

it('rejects dismissed, superseded and previous-account undo actions', async () => {
  api.getSavedListings.mockResolvedValue([{ id: 'saw' }, { id: 'ladder' }]);
  const { result, rerender } = renderHook(({ id }) => useSavedListings(navigation, id, feedback), {
    initialProps: { id: 'a' },
  });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  const oldControls = result.current;
  await act(async () => result.current.remove('saw'));
  const first = feedback.showToast.mock.calls[0][3];
  await act(async () => result.current.toggle('saw'));
  await act(async () => result.current.remove('saw'));
  const second = feedback.showToast.mock.calls.at(-1)[3];
  await act(async () => { first.onPress(); second.onDismiss(); second.onPress(); });
  expect(api.saveListing).toHaveBeenCalledTimes(1);
  await act(async () => result.current.remove('ladder'));
  const last = feedback.showToast.mock.calls.at(-1)[3];
  api.getSavedListings.mockResolvedValue([]);
  rerender({ id: 'b' });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  await act(async () => { last.onPress(); oldControls.toggle('saw'); });
  expect(api.saveListing).toHaveBeenCalledTimes(1);
  expect(result.current.savedIds.size).toBe(0);
});

it('offers the Saved shortcut once after a successful save and retires it on account change', async () => {
  const { result, rerender } = renderHook(({ id }) => useSavedListings(navigation, id, feedback), { initialProps: { id: 'a' } });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  await act(async () => result.current.toggle('ladder'));
  const shortcut = feedback.showToast.mock.calls[0][3];
  expect(shortcut.label).toBe('View saved');
  shortcut.onPress();
  expect(navigation.navigate).toHaveBeenCalledWith('Main', { screen: 'MyItems', params: { openSaved: expect.any(String) } });
  await act(async () => result.current.toggle('chair'));
  expect(feedback.showToast).toHaveBeenCalledTimes(1);
  rerender({ id: 'b' });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  shortcut.onPress();
  expect(navigation.navigate).toHaveBeenCalledTimes(1);
});
