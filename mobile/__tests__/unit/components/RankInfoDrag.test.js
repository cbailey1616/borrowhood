import React from 'react';
import { act, fireEvent, render, renderHook } from '@testing-library/react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import * as motion from 'react-native-reanimated';
import useSheetDrag from '../../../src/hooks/useSheetDrag';
import RankInfoSheet from '../../../src/components/RankInfoSheet';

function createDrag(reduceMotion = false) {
  const close = jest.fn();
  jest.spyOn(motion, 'useAnimatedStyle').mockImplementation(read => read);
  jest.spyOn(motion, 'useAnimatedScrollHandler').mockImplementation(handler => handler);
  const { result } = renderHook(() => useSheetDrag(close, reduceMotion, 850));
  const drag = result.current;
  drag.measureSheet({ nativeEvent: { layout: { height: 500 } } });
  drag.measureHeader({ nativeEvent: { layout: { height: 72 } } });
  return { drag, close, ...drag.pan.handlers };
}

afterEach(() => jest.restoreAllMocks());

it('moves with the finger immediately, fades the backdrop and resets a partial pull', () => {
  const { drag, close, onStart, onUpdate, onEnd, onFinalize } = createDrag();
  expect(drag.pan.config).toMatchObject({ activeOffsetY: 4, failOffsetY: -5,
    failOffsetX: [-10, 10], maxPointers: 1, simultaneous: drag.scrollGesture });
  onStart();
  onUpdate({ translationY: 8 });
  expect(drag.movement().transform).toEqual([{ translateY: 8 }]);
  onUpdate({ translationY: 35 });
  expect(drag.dimming().opacity).toBeCloseTo(0.93);
  onEnd({ translationY: 35, velocityY: 150 }, true);
  onFinalize();
  expect(drag.movement().transform).toEqual([{ translateY: 0 }]);
  expect(drag.dimming().opacity).toBe(1);
  expect(close).not.toHaveBeenCalled();
});

it('lets content scroll back to the top without closing, while the header stays draggable', () => {
  const { drag, onTouchesDown } = createDrag();
  const manager = { fail: jest.fn() };
  drag.onScroll({ contentOffset: { y: 80 } });
  onTouchesDown({ allTouches: [{ y: 36 }] }, manager);
  expect(manager.fail).not.toHaveBeenCalled();
  onTouchesDown({ allTouches: [{ y: 225 }] }, manager);
  expect(manager.fail).toHaveBeenCalledTimes(1);
  drag.onScroll({ contentOffset: { y: 0 } });
  onTouchesDown({ allTouches: [{ y: 225 }] }, manager);
  expect(manager.fail).toHaveBeenCalledTimes(1);
});

it.each([[55, 20], [18, 680]])('dismisses once on a deliberate pull or flick (%i pt at %i pt/s)', (translationY, velocityY) => {
  const timing = jest.spyOn(motion, 'withTiming');
  const { drag, close, onStart, onUpdate, onEnd, onFinalize } = createDrag();
  onStart();
  onUpdate({ translationY });
  onEnd({ translationY, velocityY }, true);
  onFinalize();
  expect(timing).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
  expect(drag.movement().transform[0].translateY).toBeGreaterThan(500);
  timing.mock.calls[0][2](true);
  expect(close).toHaveBeenCalledTimes(1);
});

it.each([[70, -400, true], [75, 900, false], [9, 900, true]])('restores after reversing, cancellation or incidental motion', (translationY, velocityY, success) => {
  const { drag, close, onStart, onUpdate, onEnd, onFinalize } = createDrag(true);
  onStart();
  onUpdate({ translationY });
  onEnd({ translationY, velocityY }, success);
  onFinalize();
  expect(drag.movement().transform[0].translateY).toBe(0);
  expect(close).not.toHaveBeenCalled();
});

it('skips the exit animation with Reduce Motion', () => {
  const { close, onEnd } = createDrag(true);
  onEnd({ translationY: 24, velocityY: 700 }, true);
  expect(close).toHaveBeenCalledTimes(1);
});

it('wraps the entire sheet and pairs the body scroll gesture with the pan, keeping a 44pt close button', async () => {
  const close = jest.fn();
  const screen = render(<RankInfoSheet isVisible onClose={close} reputation={{ isNew: true, ratingCount: 0 }} />);
  await act(async () => {});
  const [pan, body] = screen.UNSAFE_getAllByType(GestureDetector);
  expect(pan.props.gesture.config.simultaneous).toBe(body.props.gesture);
  expect(pan.props.children.props.testID).toBe('RankInfo.sheet');
  const button = screen.getByRole('button', { name: 'Close rank explanation' });
  expect(button).toHaveStyle({ width: 44, height: 44 });
  fireEvent.press(button);
  expect(close).toHaveBeenCalledTimes(1);
});
