import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Text, StyleSheet } from 'react-native';

let mockReduceMotion = false;
jest.mock('../../../src/hooks/useReduceMotion', () => ({ __esModule: true, default: () => mockReduceMotion }));

jest.mock('../../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));
jest.mock('../../../src/context/ErrorContext', () => ({
  useError: () => ({ showError: jest.fn(), showToast: jest.fn() }),
}));

const { haptics } = require('../../../src/utils/haptics');

describe('HapticPressable', () => {
  beforeEach(() => { jest.clearAllMocks(); mockReduceMotion = false; });

  it('keeps normal taps and long presses quiet by default', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const onLongPress = jest.fn();
    const screen = render(<HapticPressable onPress={() => {}} onLongPress={onLongPress}><Text>Quiet row</Text></HapticPressable>);
    fireEvent.press(screen.getByText('Quiet row'));
    fireEvent(screen.getByText('Quiet row'), 'longPress');
    expect(onLongPress).toHaveBeenCalledTimes(1);
    Object.values(haptics).forEach(feedback => expect(feedback).not.toHaveBeenCalled());
  });

  it('uses explicit long-press feedback without adding feedback to a normal tap', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const screen = render(<HapticPressable onPress={() => {}} onLongPress={() => {}} longPressHaptic="selection"><Text>Reactions</Text></HapticPressable>);
    fireEvent.press(screen.getByText('Reactions'));
    expect(haptics.selection).not.toHaveBeenCalled();
    fireEvent(screen.getByText('Reactions'), 'longPress');
    expect(haptics.selection).toHaveBeenCalledTimes(1);
  });

  it('highlights a pressed row and respects Reduce Motion for an opted-in scale', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const spring = jest.spyOn(require('react-native-reanimated'), 'withSpring');
    const timing = jest.spyOn(require('react-native-reanimated'), 'withTiming');
    mockReduceMotion = true;
    const screen = render(<HapticPressable testID="row" scaleDown={0.97} pressedBackgroundColor="sage" style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}><Text>Row</Text></HapticPressable>);
    fireEvent(screen.getByTestId('row'), 'pressIn');
    expect(StyleSheet.flatten(screen.getByTestId('row').props.style)).toMatchObject({ backgroundColor: 'sage', opacity: 0.9 });
    expect(spring).not.toHaveBeenCalled();
    fireEvent(screen.getByTestId('row'), 'pressOut');
    expect(StyleSheet.flatten(screen.getByTestId('row').props.style).opacity).toBe(1);
    expect(timing).not.toHaveBeenCalled();
    timing.mockRestore();
    spring.mockRestore();
  });

  it('compresses quickly, releases without bounce and stays quiet on cancellation', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const timing = jest.spyOn(require('react-native-reanimated'), 'withTiming');
    const spring = jest.spyOn(require('react-native-reanimated'), 'withSpring');
    const onPress = jest.fn();
    try {
      const screen = render(<HapticPressable scaleDown={0.97} haptic="light" onPress={onPress}><Text>Save</Text></HapticPressable>);
      fireEvent(screen.getByText('Save'), 'pressIn');
      expect(timing).toHaveBeenCalledWith(0.97, expect.objectContaining({ duration: 75 }));
      fireEvent(screen.getByText('Save'), 'pressOut');
      expect(spring).toHaveBeenCalledWith(1, expect.objectContaining({ overshootClamping: true }));
      expect(onPress).not.toHaveBeenCalled();
      expect(haptics.light).not.toHaveBeenCalled();
    } finally {
      timing.mockRestore();
      spring.mockRestore();
    }
  });

  it('leaves scrolling rows free of animated scale state', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const shared = jest.spyOn(require('react-native-reanimated'), 'useSharedValue');
    try {
      const screen = render(<HapticPressable pressedBackgroundColor="sage"><Text>Listing</Text></HapticPressable>);
      fireEvent(screen.getByText('Listing'), 'pressIn');
      fireEvent(screen.getByText('Listing'), 'pressOut');
      expect(shared).not.toHaveBeenCalled();
    } finally { shared.mockRestore(); }
  });

  it('fires onPress callback', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const onPress = jest.fn();
    const { getByText } = render(
      <HapticPressable onPress={onPress}><Text>Tap</Text></HapticPressable>
    );
    fireEvent.press(getByText('Tap'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('triggers haptic feedback on press', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const { getByText } = render(
      <HapticPressable onPress={() => {}} haptic="light"><Text>Tap</Text></HapticPressable>
    );
    fireEvent.press(getByText('Tap'));
    expect(haptics.light).toHaveBeenCalled();
  });

  it('respects disabled state', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const onPress = jest.fn();
    const { getByText } = render(
      <HapticPressable onPress={onPress} onLongPress={onPress} haptic="selection" longPressHaptic="medium" disabled><Text>Disabled</Text></HapticPressable>
    );
    fireEvent.press(getByText('Disabled'));
    fireEvent(getByText('Disabled'), 'longPress');
    expect(haptics.selection).not.toHaveBeenCalled();
    expect(haptics.medium).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('supports custom haptic type', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const { getByText } = render(
      <HapticPressable onPress={() => {}} haptic="medium"><Text>Medium</Text></HapticPressable>
    );
    fireEvent.press(getByText('Medium'));
    expect(haptics.medium).toHaveBeenCalled();
  });

  it('passes accessibility props', () => {
    const HapticPressable = require('../../../src/components/HapticPressable').default;
    const { getByLabelText } = render(
      <HapticPressable
        onPress={() => {}}
        accessibilityLabel="Submit button"
        accessibilityRole="button"
      >
        <Text>Submit</Text>
      </HapticPressable>
    );
    expect(getByLabelText('Submit button')).toBeTruthy();
  });
});
