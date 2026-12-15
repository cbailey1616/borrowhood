import { act, renderHook } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import useTabReselect from '../../../src/hooks/useTabReselect';
import useTabUnderline from '../../../src/hooks/useTabUnderline';
import useReduceMotion from '../../../src/hooks/useReduceMotion';

jest.mock('../../../src/hooks/useReduceMotion', () => jest.fn());

afterEach(() => jest.restoreAllMocks());

it('only scrolls the focused tab, honoring motion preferences and the current section', () => {
  let press;
  const off = jest.fn();
  const navigation = { addListener: jest.fn((_, cb) => { press = cb; return off; }), isFocused: jest.fn() };
  const first = jest.fn(), second = jest.fn();
  useReduceMotion.mockReturnValue(false);
  const hook = renderHook(callback => useTabReselect(navigation, callback), { initialProps: first });
  press();
  expect(first).not.toHaveBeenCalled();
  navigation.isFocused.mockReturnValue(true);
  press({ defaultPrevented: true });
  expect(first).not.toHaveBeenCalled();
  press();
  expect(first).toHaveBeenCalledWith(true);
  useReduceMotion.mockReturnValue(true);
  hook.rerender(second);
  press();
  expect(second).toHaveBeenCalledWith(false);
  hook.unmount();
  expect(off).toHaveBeenCalledTimes(2);
});

it('centers the moving underline on measured widths without animating first layout or reduced motion', () => {
  const timing = jest.spyOn(Reanimated, 'withTiming');
  const { result, rerender } = renderHook(({ key, reduced }) => useTabUnderline(key, reduced, 28),
    { initialProps: { key: 'all', reduced: false } });
  act(() => {
    result.current.measure('all', { nativeEvent: { layout: { x: 0, width: 50 } } });
    result.current.measure('give', { nativeEvent: { layout: { x: 119, width: 108 } } });
  });
  expect(timing).not.toHaveBeenCalled();
  rerender({ key: 'give', reduced: false });
  expect(timing).toHaveBeenCalledWith(159, expect.objectContaining({ duration: 165 }));
  timing.mockClear();
  rerender({ key: 'all', reduced: true });
  expect(timing).not.toHaveBeenCalled();
});
