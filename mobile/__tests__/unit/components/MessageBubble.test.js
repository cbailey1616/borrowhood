import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import MessageBubble from '../../../src/components/MessageBubble';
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
