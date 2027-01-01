import React from 'react';
import { act, render, fireEvent } from '@testing-library/react-native';
import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';
import ShimmerImage from '../../../src/components/ShimmerImage';
import { getDecodedImage, loadDecodedImage } from '../../../src/utils/decodedImageCache';
import { API_URL, COLORS } from '../../../src/utils/config';

// Observe the props committed to the native boundary, rather than mocking the
// app's image component or only testing the cache Map.
jest.mock('expo-image', () => {
  const React = require('react');
  const { View } = require('react-native');
  class Image extends React.PureComponent {
    static loadAsync = jest.fn();
    static generateThumbhashAsync = jest.fn().mockResolvedValue('color-preview');
    static mounted = jest.fn();
    static sources = [];
    componentDidMount() {
      Image.mounted();
      Image.sources.push(this.props.source);
    }
    componentDidUpdate(previous) {
      if (previous.source !== this.props.source) Image.sources.push(this.props.source);
    }
    render() { return <View testID="native-photo" {...this.props} />; }
  }
  return { Image };
});
jest.mock('../../../src/utils/decodedImageCache', () => ({
  getDecodedImage: jest.fn(), loadDecodedImage: jest.fn(),
}));
jest.mock('../../../src/components/SkeletonLoader', () => 'PhotoSkeleton');

const uri = 'https://images.example/ladder.jpg';
const ref = { __expo_shared_object_id__: 1 };
const style = { width: 100, height: 100 };
function CacheChangeAtCommit({ change, children }) {
  React.useLayoutEffect(change, [change]);
  return children;
}
let finish;
beforeEach(() => {
  jest.clearAllMocks();
  finish = undefined;
  Image.sources = [];
  getDecodedImage.mockReset();
  loadDecodedImage.mockReset();
  loadDecodedImage.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
});

it('uses a local themed fallback for a missing photo without making a network request', () => {
  const screen = render(<ShimmerImage source={{ uri: null }} style={style} placeholderIcon="person" />);
  expect(screen.getByLabelText('Photo unavailable')).toBeTruthy();
  expect(loadDecodedImage).not.toHaveBeenCalled();
  expect(Image.sources.every(source => source.uri?.startsWith('data:image/svg+xml'))).toBe(true);
});

it('fills a missing item photo frame with its original drawing and category tint', () => {
  const screen = render(<ShimmerImage source={{ uri: null }} category="kitchen-cooking" title="Cooking pot"
    style={{ width: 160, height: 120, borderRadius: 16, backgroundColor: COLORS.surface }} />);
  expect(StyleSheet.flatten(screen.getByLabelText('Photo unavailable').props.style)).toMatchObject({
    width: 160, height: 120, borderRadius: 16, backgroundColor: COLORS.accentMuted,
  });
  expect(loadDecodedImage).not.toHaveBeenCalled();
  expect(Image.sources).toHaveLength(1);
  expect(Image.sources[0].uri).toMatch(/^data:image\/svg\+xml/);
});

it('ends the loading state when a photo fails and retries a refreshed source', async () => {
  loadDecodedImage.mockRejectedValueOnce(new Error('Offline'));
  const screen = render(<ShimmerImage source={{ uri }} style={style} />);
  await act(async () => {});
  fireEvent(screen.getByTestId('native-photo'), 'error', { error: 'Offline' });
  expect(screen.getByLabelText('Photo unavailable')).toBeTruthy();
  const freshUri = `${uri}?fresh=1`;
  screen.rerender(<ShimmerImage source={{ uri: freshUri }} style={style} />);
  await act(async () => finish(ref));
  expect(screen.queryByLabelText('Photo unavailable')).toBeNull();
  expect(screen.getByTestId('native-photo').props.source).toBe(ref);
});

it('keeps avatars out of the decoded listing cache', () => {
  const screen = render(<ShimmerImage source={{ uri }} style={style} placeholderIcon="person" />);
  expect(loadDecodedImage).not.toHaveBeenCalled();
  expect(screen.getByTestId('native-photo').props.source).toBe(uri);
  expect(screen.getByTestId('native-photo').props.contentFit).toBe('cover');
});

const feedPhoto = { style: { width: '100%' }, contentFit: 'contain', aspectRatioRange: { min: 0.75, max: 2 } };
it.each([[336, 448], [1080, 1080], [1920, 1080]])('fills the width without cropping a %i by %i feed photo', async (width, height) => {
  const screen = render(<ShimmerImage source={{ uri }} {...feedPhoto} />);
  const decoded = { ...ref, width, height };
  await act(async () => finish(decoded));
  expect(screen.getByTestId('native-photo').props).toMatchObject({ source: decoded, contentFit: 'contain' });
  expect(screen.root).toHaveStyle({ width: '100%', aspectRatio: width / height });
  expect(Image.generateThumbhashAsync).not.toHaveBeenCalled();
  expect(Image.mounted).toHaveBeenCalledTimes(1);
});

it.each([[360, 1400, 0.75], [2400, 600, 2]])('bounds a %i by %i photo with colors from the same decoded source', async (width, height, ratio) => {
  const decoded = { ...ref, width, height };
  getDecodedImage.mockReturnValue(decoded);
  const screen = render(<ShimmerImage source={{ uri }} {...feedPhoto} />);
  await act(async () => {});
  expect(screen.root).toHaveStyle({ aspectRatio: ratio });
  const [wash, photo] = screen.getAllByTestId('native-photo');
  expect(wash.props).toMatchObject({ source: { thumbhash: 'color-preview' }, accessible: false, pointerEvents: 'none' });
  expect(photo.props).toMatchObject({ source: decoded, contentFit: 'contain' });
  expect(Image.generateThumbhashAsync).toHaveBeenCalledWith(decoded);
  expect(loadDecodedImage).not.toHaveBeenCalled();
});

it('reserves the measured height after eviction and never reuses it for another listing', async () => {
  const signed = token => `${API_URL}/private-photos/${token}?photo=${'8'.repeat(64)}`;
  const screen = render(<ShimmerImage source={{ uri: signed('first') }} {...feedPhoto} />);
  await act(async () => finish({ ...ref, width: 600, height: 800 }));
  screen.unmount();
  const next = render(<ShimmerImage source={{ uri: signed('refreshed') }} {...feedPhoto} />);
  expect(next.root).toHaveStyle({ aspectRatio: 0.75 });
  next.rerender(<ShimmerImage source={{ uri: 'other-photo' }} {...feedPhoto} />);
  expect(next.root).toHaveStyle({ aspectRatio: 1 });
});

it('uses dimensions from the normal URL load if the decoder fails', async () => {
  loadDecodedImage.mockRejectedValueOnce(new Error('decode failed'));
  const screen = render(<ShimmerImage source={{ uri: 'fallback.jpg' }} {...feedPhoto} />);
  await act(async () => {});
  fireEvent(screen.getByTestId('native-photo'), 'load', { source: { width: 1600, height: 1200 } });
  expect(screen.root).toHaveStyle({ aspectRatio: 4 / 3 });
  expect(Image.generateThumbhashAsync).not.toHaveBeenCalled();
});

it('uses one loading path: it never starts a URL load while decoding the same photo', async () => {
  const screen = render(<ShimmerImage source={{ uri }} style={style} />);
  expect(Image.sources).toEqual([null]);
  await act(async () => finish(ref));
  expect(screen.getByTestId('native-photo').props.source).toBe(ref);
  expect(Image.sources).toEqual([null, ref]);
  expect(loadDecodedImage).toHaveBeenCalledTimes(1);
  expect(Image.mounted).toHaveBeenCalledTimes(1);
});

it('keeps the same native view and source when fresh API objects contain the same URL', async () => {
  const screen = render(<ShimmerImage source={{ uri }} style={style} />);
  await act(async () => finish(ref));
  const nativeView = screen.getByTestId('native-photo');
  Image.sources = [];
  screen.rerender(<ShimmerImage source={{ uri }} style={{ ...style }} />);
  screen.rerender(<ShimmerImage source={{ uri }} style={{ ...style }} />);
  expect(screen.getByTestId('native-photo')).toBe(nativeView);
  expect(screen.getByTestId('native-photo').props.source).toBe(ref);
  expect(Image.sources).toEqual([]);
  expect(Image.mounted).toHaveBeenCalledTimes(1);
  expect(loadDecodedImage).toHaveBeenCalledTimes(1);
});

it('starts with the cached native image when the photo mounts on another screen', () => {
  getDecodedImage.mockReturnValue(ref);
  const first = render(<ShimmerImage source={{ uri }} style={style} />);
  first.unmount();
  render(<ShimmerImage source={{ uri }} style={style} />);
  expect(Image.sources).toEqual([ref, ref]);
  expect(loadDecodedImage).not.toHaveBeenCalled();
});

it('keeps the decoded photo visible when a refresh rotates its private access URL', async () => {
  const key = 'a'.repeat(64);
  const url = token => `${API_URL}/private-photos/${token}?photo=${key}`;
  const screen = render(<ShimmerImage source={{ uri: url('first-token') }} style={style} />);
  await act(async () => finish(ref));
  const nativeView = screen.getByTestId('native-photo');
  Image.sources = [];
  screen.rerender(<ShimmerImage source={{ uri: url('fresh-token') }} style={style} />);
  screen.rerender(<ShimmerImage source={{ uri: url('another-fresh-token') }} style={style} />);
  expect(screen.getByTestId('native-photo')).toBe(nativeView);
  expect(nativeView.props.source).toBe(ref);
  expect(Image.sources).toEqual([]);
  expect(Image.mounted).toHaveBeenCalledTimes(1);
  expect(loadDecodedImage).toHaveBeenCalledTimes(1);
});

it('retains its displayed ref when another screen evicts and reloads the same URL', () => {
  getDecodedImage.mockReturnValue(ref);
  const screen = render(<ShimmerImage source={{ uri }} style={style} />);
  Image.sources = [];
  const reloadedRef = { __expo_shared_object_id__: 3 };
  getDecodedImage.mockReturnValue(reloadedRef);
  screen.rerender(<ShimmerImage source={{ uri }} style={style} />);
  expect(screen.getByTestId('native-photo').props.source).toBe(ref);
  expect(Image.sources).toEqual([]);
});

it('receives a cache entry that becomes ready between render and effect', async () => {
  // Model another instance completing after render, before passive effects run.
  // Using the commit phase keeps this independent of the number of cache reads.
  const screen = render(
    <CacheChangeAtCommit change={() => { getDecodedImage.mockReturnValue(ref); }}>
      <ShimmerImage source={{ uri }} style={style} />
    </CacheChangeAtCommit>
  );
  await act(async () => {});
  expect(screen.getByTestId('native-photo').props.source).toBe(ref);
});

it('does not discard a displayed image if its cache entry is evicted before the effect', async () => {
  getDecodedImage.mockReturnValue(ref);
  loadDecodedImage.mockRejectedValueOnce(new Error('offline'));
  const screen = render(
    <CacheChangeAtCommit change={() => { getDecodedImage.mockReturnValue(undefined); }}>
      <ShimmerImage source={{ uri }} style={style} />
    </CacheChangeAtCommit>
  );
  await act(async () => {});
  expect(screen.getByTestId('native-photo').props.source).toBe(ref);
  expect(Image.sources).toEqual([ref]);
});

it('ignores a late result for the previous photo and never shows it for a new URL', async () => {
  const screen = render(<ShimmerImage source={{ uri }} style={style} />);
  const oldFinish = finish;
  const newUri = 'https://images.example/drill.jpg';
  screen.rerender(<ShimmerImage source={{ uri: newUri }} style={style} />);
  await act(async () => oldFinish(ref));
  expect(screen.getByTestId('native-photo').props.source).toBeNull();
  const newRef = { __expo_shared_object_id__: 2 };
  await act(async () => finish(newRef));
  expect(screen.getByTestId('native-photo').props.source).toBe(newRef);
  expect(Image.sources).not.toContain(ref);
});

it('isolates a changed photo from native recycling and previous load callbacks', () => {
  getDecodedImage.mockReturnValue(ref);
  const screen = render(<ShimmerImage source={{ uri }} style={style} />);
  const oldView = screen.getByTestId('native-photo');
  const nextRef = { __expo_shared_object_id__: 4 };
  getDecodedImage.mockReturnValue(nextRef);
  screen.rerender(<ShimmerImage source={{ uri: 'https://images.example/new-photo.jpg' }} style={style} />);
  expect(screen.getByTestId('native-photo')).not.toBe(oldView);
  expect(screen.getByTestId('native-photo').props.source).toBe(nextRef);
  expect(Image.sources).toEqual([ref, nextRef]);
});

it('falls back to the URL only if decoding fails', async () => {
  loadDecodedImage.mockRejectedValueOnce(new Error('decode failed'));
  const screen = render(<ShimmerImage source={{ uri }} style={style} contentFit="contain" />);
  await act(async () => {});
  expect(Image.sources).toEqual([null, uri]);
  expect(screen.getByTestId('native-photo').props).toMatchObject({ source: uri, contentFit: 'contain' });
});
