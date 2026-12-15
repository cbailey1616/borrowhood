import React from 'react';
import { Text } from 'react-native';
import { act, render, fireEvent } from '@testing-library/react-native';
import { haptics } from '../../../src/utils/haptics';
import SwipeActionsRow from '../../../src/components/SwipeActionsRow';

const mockRows = {};
let mockDistance;

jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const React = require('react');
  return React.forwardRef((props, ref) => {
    const close = React.useRef(jest.fn()).current;
    React.useImperativeHandle(ref, () => ({ close }));
    mockRows[props.testID] = { ...props, close };
    return <>{props.children}{props.renderRightActions(null, { value: 0 })}</>;
  });
});

function Row({ name, onPress, disabled }) {
  return <SwipeActionsRow testID={name} disabled={disabled} actions={[{ label: name, onPress }]}>
    <Text>{name} row</Text>
  </SwipeActionsRow>;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(require('react-native-reanimated'), 'useAnimatedReaction').mockImplementation((_read, react) => { mockDistance = react; });
});
afterEach(() => jest.restoreAllMocks());

it('reveals controls without changing data and closes the first tray before opening another', () => {
  const press = jest.fn();
  const screen = render(<><Row name="Edit" onPress={press} /><Row name="Pause" onPress={press} /></>);
  const a = mockRows.Edit, b = mockRows.Pause;
  expect(a.hitSlop.left).toBeLessThan(0);
  expect(a.dragOffsetFromRight).toBeLessThan(-10);
  act(() => { a.onSwipeableWillOpen(); b.onSwipeableOpenStartDrag(); });
  expect(a.close).toHaveBeenCalledTimes(1);
  expect(press).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Pause'));
  expect(b.close).toHaveBeenCalledTimes(1);
  expect(press).toHaveBeenCalledTimes(1);
});

it('ticks once per reveal, not on a small drag, reversal or the closing spring', () => {
  render(<Row name="Remove" onPress={jest.fn()} />);
  const edge = mockRows.Remove.rightThreshold;
  act(() => [0, 12, edge - 1].forEach(mockDistance));
  expect(haptics.selection).not.toHaveBeenCalled();
  act(() => [edge, edge - 2, edge + 4, 80, edge, 2, 0].forEach(mockDistance));
  expect(haptics.selection).toHaveBeenCalledTimes(1);
  act(() => mockDistance(edge));
  expect(haptics.selection).toHaveBeenCalledTimes(2);
});

it('disables the tray and protects its actions while a write is pending', () => {
  const press = jest.fn();
  const screen = render(<Row name="Remove" onPress={press} disabled />);
  expect(mockRows.Remove.enabled).toBe(false);
  fireEvent.press(screen.getByText('Remove'));
  expect(press).not.toHaveBeenCalled();
});
