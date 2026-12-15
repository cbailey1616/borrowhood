import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render, renderHook } from '@testing-library/react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { haptics } from '../../../src/utils/haptics';
import MessageBubble from '../../../src/components/MessageBubble';
import useChatArrival from '../../../src/hooks/useChatArrival';
import { COLORS } from '../../../src/utils/config';

const props = {
  quiet: true,
  senderName: 'Maya C.',
  time: '9:07 AM',
  accessibilityLabel: 'Maya C. has a ladder',
  children: <Text>I can lend you mine.</Text>,
};

it('pairs a neighborhood sender with the time and keeps reply and accessible message options usable', () => {
  const onReply = jest.fn();
  const onLongPress = jest.fn();
  const screen = render(<MessageBubble {...props} neighborhood onReply={onReply} onLongPress={onLongPress}
    replyAccessibilityLabel="Reply to Maya" />);
  expect(StyleSheet.flatten(screen.getByText(props.senderName).props.style).fontWeight).toBe('600');
  expect(screen.getAllByText(props.time)).toHaveLength(1);
  const body = screen.getByLabelText(props.accessibilityLabel);
  expect(StyleSheet.flatten(body.props.style).backgroundColor).toBeUndefined();
  fireEvent(body, 'accessibilityAction', { nativeEvent: { actionName: 'longpress' } });
  expect(onLongPress).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByLabelText('Reply to Maya'));
  expect(onReply).toHaveBeenCalledTimes(1);
});

it('keeps private messages in bubbles and preserves the outgoing color in both chats', () => {
  const screen = render(<MessageBubble {...props} />);
  const color = () => StyleSheet.flatten(screen.getByLabelText(props.accessibilityLabel).props.style).backgroundColor;
  expect(screen.queryByText(props.senderName)).toBeNull();
  expect(color()).toBe(COLORS.surface);
  screen.rerender(<MessageBubble {...props} own />);
  expect(color()).toBe(COLORS.chatOwn);
  screen.rerender(<MessageBubble {...props} neighborhood own />);
  expect(color()).toBe(COLORS.chatOwn);
});

it('hides a repeated time while keeping thread counts and unread replies accessible', () => {
  const onReply = jest.fn();
  const screen = render(<MessageBubble {...props} hideTime onReply={onReply} replyLabel="3 replies"
    replyAccessibilityLabel="Read replies" unreadReplyCount={1} />);
  expect(screen.queryByText(props.time)).toBeNull();
  expect(screen.getByText('3 replies')).toBeTruthy();
  expect(screen.getByText('1 new')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Read replies'));
  expect(onReply).toHaveBeenCalledTimes(1);
});

it('reserves Back and scrolling, ticks once on crossing and replies only on release', () => {
  haptics.selection.mockClear();
  const onSwipeReply = jest.fn();
  const screen = render(<MessageBubble {...props} onSwipeReply={onSwipeReply} />);
  const { handlers, config } = screen.UNSAFE_getByType(GestureDetector).props.gesture;
  expect(config).toMatchObject({ activeOffsetX: 12, failOffsetY: [-9, 9], maxPointers: 1 });
  const manager = { fail: jest.fn() };
  handlers.onTouchesDown({ allTouches: [{ absoluteX: 18 }] }, manager);
  handlers.onTouchesDown({ allTouches: [{ absoluteX: 48 }] }, manager);
  expect(manager.fail).toHaveBeenCalledTimes(1);
  const movement = { translationX: 55, translationY: 3, velocityX: 45 };
  handlers.onUpdate(movement);
  handlers.onUpdate(movement);
  expect(onSwipeReply).not.toHaveBeenCalled();
  expect(haptics.selection).toHaveBeenCalledTimes(1);
  handlers.onEnd(movement, true);
  handlers.onFinalize();
  expect(onSwipeReply).toHaveBeenCalledTimes(1);
  handlers.onEnd({ ...movement, translationX: 28, velocityX: 950 }, true);
  handlers.onFinalize();
  expect(onSwipeReply).toHaveBeenCalledTimes(2);
  expect(haptics.selection).toHaveBeenCalledTimes(2);
  handlers.onEnd(movement, false);
  handlers.onEnd({ ...movement, translationY: 70 }, true);
  handlers.onEnd({ ...movement, translationX: -55 }, true);
  handlers.onUpdate(movement);
  handlers.onEnd({ ...movement, translationX: 8 }, true);
  handlers.onFinalize();
  expect(onSwipeReply).toHaveBeenCalledTimes(2);
});

it('keeps a non-gesture reply action, and cancels a stale release while sending or after removal', () => {
  const onSwipeReply = jest.fn();
  const screen = render(<MessageBubble {...props} onSwipeReply={onSwipeReply} />);
  const replyAction = () => fireEvent(screen.getByLabelText(props.accessibilityLabel), 'accessibilityAction', {
    nativeEvent: { actionName: 'reply' },
  });
  const prior = screen.UNSAFE_getByType(GestureDetector).props.gesture;
  replyAction();
  screen.rerender(<MessageBubble {...props} onSwipeReply={onSwipeReply} replyDisabled />);
  expect(screen.UNSAFE_getByType(GestureDetector).props.gesture.config.enabled).toBe(false);
  replyAction();
  prior.handlers.onEnd({ translationX: 66, translationY: 2 }, true);
  screen.rerender(<MessageBubble {...props} onSwipeReply={onSwipeReply} deleted />);
  expect(screen.UNSAFE_queryByType(GestureDetector)).toBeNull();
  prior.handlers.onEnd({ translationX: 66, translationY: 2 }, true);
  expect(onSwipeReply).toHaveBeenCalledTimes(1);
});

it('animates only new arrivals, never initial history, earlier pages, thread changes or recycled rows', () => {
  const { result, rerender } = renderHook(({ ids, scope }) => useChatArrival(scope, ids.map(id => ({ id })), true),
    { initialProps: { ids: ['a'], scope: 'main' } });
  expect(result.current).toBeNull();
  rerender({ ids: ['older', 'a'], scope: 'main' });
  expect(result.current).toBeNull();
  rerender({ ids: ['older', 'a', 'new'], scope: 'main' });
  expect(result.current).toBe('new');
  rerender({ ids: ['older', 'a', 'new'], scope: 'main' });
  expect(result.current).toBeNull();
  rerender({ ids: ['reply'], scope: 'thread' });
  expect(result.current).toBeNull();
  rerender({ ids: ['older', 'a', 'new'], scope: 'main' });
  expect(result.current).toBeNull();
  const screen = render(<MessageBubble {...props} testID="new" animateArrival reduceMotion={false} />);
  expect(screen.getByTestId('new').props.entering).toBeDefined();
  screen.rerender(<MessageBubble {...props} testID="new" animateArrival reduceMotion />);
  expect(screen.getByTestId('new').props.entering).toBeUndefined();
});
