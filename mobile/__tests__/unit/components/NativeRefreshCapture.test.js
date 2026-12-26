import React from 'react';
import { RefreshControl, ScrollView } from 'react-native';
import { act, render } from '@testing-library/react-native';
import NativeRefreshCapture from '../../../screenshots/NativeRefreshCapture';

function measure(screen) {
  const scroll = screen.UNSAFE_getByType(ScrollView);
  act(() => {
    scroll.props.onLayout({ nativeEvent: { layout: { width: 390, height: 750 } } });
    scroll.props.onContentSizeChange(390, 1800);
  });
}

describe('native refresh capture readiness', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('waits for both native layout events before permitting a real pull', () => {
    const screen = render(<NativeRefreshCapture />);
    expect(screen.getByTestId('RefreshCapture.preparing')).toBeTruthy();
    const scroll = screen.UNSAFE_getByType(ScrollView);
    act(() => scroll.props.onLayout({ nativeEvent: { layout: { width: 390, height: 750 } } }));
    expect(screen.queryByTestId('RefreshCapture.ready')).toBeNull();
    act(() => scroll.props.onContentSizeChange(390, 1800));
    expect(screen.getByTestId('RefreshCapture.ready')).toBeTruthy();
    expect(screen.getByTestId('RefreshCapture.pullTarget')).toBeTruthy();
    expect(screen.UNSAFE_getByType(RefreshControl).props.refreshing).toBe(false);
    act(() => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    expect(screen.getByTestId('RefreshCapture.refreshing')).toBeTruthy();
    expect(screen.UNSAFE_getByType(RefreshControl).props.refreshing).toBe(true);
  });

  it('records a native drag without faking the refresh callback', () => {
    const screen = render(<NativeRefreshCapture />);
    measure(screen);
    const scroll = screen.UNSAFE_getByType(ScrollView);
    const offset = y => ({ nativeEvent: { contentOffset: { y } } });
    expect(screen.getByText('ready · no drag received')).toBeTruthy();
    act(() => {
      scroll.props.onScrollBeginDrag(offset(0));
      scroll.props.onScroll(offset(-85));
      scroll.props.onScrollEndDrag(offset(-62));
    });
    expect(screen.getByText('ready · pull 85 pt')).toBeTruthy();
    expect(screen.UNSAFE_getByType(RefreshControl).props.refreshing).toBe(false);
    expect(screen.queryByTestId('RefreshCapture.refreshing')).toBeNull();
    act(() => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    expect(screen.getByTestId('RefreshCapture.refreshing')).toBeTruthy();
  });

  it('actually unmounts the first measured control and waits for the replacement', () => {
    const screen = render(<NativeRefreshCapture remount />);
    act(() => jest.advanceTimersByTime(10000));
    expect(screen.getByTestId('RefreshCapture.preparing')).toBeTruthy();
    const original = screen.UNSAFE_getByType(ScrollView);
    measure(screen);
    expect(screen.queryByTestId('RefreshCapture.ready')).toBeNull();
    act(() => jest.advanceTimersByTime(500));
    expect(screen.UNSAFE_queryByType(ScrollView)).toBeNull();
    act(() => jest.advanceTimersByTime(1500));
    expect(screen.UNSAFE_getByType(ScrollView)).not.toBe(original);
    expect(screen.getByTestId('RefreshCapture.preparing')).toBeTruthy();
    measure(screen);
    expect(screen.getByTestId('RefreshCapture.ready')).toBeTruthy();
    expect(screen.UNSAFE_getByType(RefreshControl).props.refreshing).toBe(false);
    act(() => screen.UNSAFE_getByType(RefreshControl).props.onRefresh());
    expect(screen.getByTestId('RefreshCapture.refreshing')).toBeTruthy();
  });
});
