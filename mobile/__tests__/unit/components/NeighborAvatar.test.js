import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { Image } from 'expo-image';
import NeighborAvatar, { InitialsAvatar } from '../../../src/components/NeighborAvatar';

jest.mock('expo-image', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { Image: props => <View {...props} /> };
});
jest.mock('../../../src/components/SkeletonLoader', () => 'PhotoSkeleton');

it.each([
  ['Chris B.', 'CB'], ['Casey Anne Brown', 'CB'], ['Maya', 'M'],
  ['  e\u0301lodie  李  ', 'É李'], ['𐐀. 荒木', '𐐀荒'], ['🌿 Zoë d’Arcy', 'ZD'],
])('renders only the public initials for %s', (name, letters) => {
  const screen = render(<NeighborAvatar name={name} userId="private-id" />);
  expect(screen.getByText(letters)).toBeTruthy();
});

it('uses four local woodland accents and the matching palette on compact discs', () => {
  const screen = render(<InitialsAvatar />);
  const drawings = new Set();
  const colors = new Set();
  for (const name of ['Chris B.', 'Casey B.', 'Maya', 'James L.']) {
    screen.rerender(<InitialsAvatar name={name} size={48} testID="avatar" />);
    const color = StyleSheet.flatten(screen.getByTestId('avatar').props.style).backgroundColor;
    const image = screen.UNSAFE_getByType(Image);
    expect(image.props.source.uri).toMatch(/^data:image\/svg\+xml/);
    expect(image.props.accessible).toBe(false);
    colors.add(color);
    drawings.add(image.props.source.uri);
    screen.rerender(<InitialsAvatar name={name} size={28} testID="avatar" />);
    expect(screen.UNSAFE_queryByType(Image)).toBeNull();
    expect(screen.getByTestId('avatar')).toHaveStyle({ backgroundColor: color, width: 28, height: 28, borderRadius: 14 });
  }
  expect(drawings.size).toBe(4);
  expect(colors.size).toBe(4);
});

it('prefers a real photo on Home and falls back to the same woodland art as the profile on error', () => {
  const screen = render(<NeighborAvatar userId="user-123" name="Sam Lee" size={64} />);
  const artwork = screen.UNSAFE_getByType(Image).props.source;
  const uri = 'https://images.example/sam.jpg';
  screen.rerender(<NeighborAvatar userId="user-123" name="Sam L." size={32} showIllustration uri={uri} testID="author" />);
  expect(screen.getByTestId('author').props.source).toBe(uri);
  expect(screen.queryByText('SL')).toBeNull();
  fireEvent(screen.getByTestId('author'), 'error', { error: 'Offline' });
  expect(screen.getByText('SL')).toBeTruthy();
  expect(screen.UNSAFE_getByType(Image).props.source).toEqual(artwork);
});

it('keeps the same illustration by user ID while the visible name or photo changes', () => {
  const screen = render(<NeighborAvatar userId="user-123" name="Chris B." />);
  const source = screen.UNSAFE_getByType(Image).props.source;
  const onError = jest.fn();
  screen.rerender(<NeighborAvatar userId="user-123" name="Casey" uri="https://images.example/a.jpg"
    testID="avatar" accessibilityLabel="Casey’s profile" onError={onError} />);
  expect(screen.getByTestId('avatar').props.source).toBe('https://images.example/a.jpg');
  expect(screen.queryByText('C')).toBeNull();
  fireEvent(screen.getByTestId('avatar'), 'error', { error: 'Offline' });
  expect(onError).toHaveBeenCalled();
  expect(screen.getByText('C')).toBeTruthy();
  expect(screen.UNSAFE_getByType(Image).props.source).toEqual(source);
  expect(screen.getByLabelText('Casey’s profile')).toBeTruthy();
  screen.rerender(<NeighborAvatar userId="user-123" name="Casey" uri="https://images.example/b.jpg" testID="avatar" />);
  expect(screen.getByTestId('avatar').props.source).toBe('https://images.example/b.jpg');
  expect(screen.queryByText('C')).toBeNull();
});

it.each([undefined, '', '   ', 'Unknown', 'Neighbor', 'Identity hidden', '🌳'])(
  'uses a neutral person for an unavailable name (%s)', name => {
    const screen = render(<NeighborAvatar name={name} userId="private-id" size={32} testID="avatar" />);
    expect(screen.queryByText(/./)).toBeNull();
    expect(screen.UNSAFE_getByType(Image).props.source.uri).toMatch(/^data:image\/svg\+xml/);
    expect(screen.getByTestId('avatar').props.accessible).toBe(false);
  }
);

it('honors a compact style, leaves decorative letters silent, and preserves the caller’s test ID', () => {
  const screen = render(<NeighborAvatar name="Chris B." testID="author" style={{ width: 32, height: 32, marginLeft: 8 }} />);
  expect(screen.getByTestId('author')).toHaveStyle({ width: 32, height: 32, marginLeft: 8 });
  expect(screen.getByText('CB').props.accessible).toBe(false);
  expect(screen.UNSAFE_queryByType(Image)).toBeNull();
});
