import React from 'react';
import { render, fireEvent, renderHook, act, waitFor } from '@testing-library/react-native';
import { haptics } from '../../../src/utils/haptics';

jest.unmock('../../../src/context/ErrorContext');
const { ErrorProvider, useError } = jest.requireActual('../../../src/context/ErrorContext');

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

const wrapper = ({ children }) => React.createElement(ErrorProvider, null, children);

describe('ErrorContext', () => {
  it('throws when useError used outside provider', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => {
      renderHook(() => useError());
    }).toThrow('useError must be used within ErrorProvider');
    spy.mockRestore();
  });

  it('provides showError, showToast, dismissError', () => {
    const { result } = renderHook(() => useError(), { wrapper });
    expect(typeof result.current.showError).toBe('function');
    expect(typeof result.current.showToast).toBe('function');
    expect(typeof result.current.dismissError).toBe('function');
  });

  it('showError stays quiet by default for generic errors', () => {
    const { result } = renderHook(() => useError(), { wrapper });
    act(() => {
      result.current.showError({ message: 'Something failed' });
    });
    expect(haptics.error).not.toHaveBeenCalled();
  });

  it('showError stays quiet unless success feedback is explicit', () => {
    const { result } = renderHook(() => useError(), { wrapper });
    act(() => {
      result.current.showError({ type: 'success', message: 'Done!' });
    });
    expect(haptics.success).not.toHaveBeenCalled();
  });

  it('showError stays quiet by default for validation', () => {
    const { result } = renderHook(() => useError(), { wrapper });
    act(() => {
      result.current.showError({ type: 'validation', message: 'Field required' });
    });
    expect(haptics.warning).not.toHaveBeenCalled();
  });

  it('showToast stays quiet by default for success messages', () => {
    const { result } = renderHook(() => useError(), { wrapper });
    act(() => {
      result.current.showToast('Saved!', 'success');
    });
    expect(haptics.success).not.toHaveBeenCalled();
  });

  it('showToast stays quiet by default for error messages', () => {
    const { result } = renderHook(() => useError(), { wrapper });
    act(() => {
      result.current.showToast('Something went wrong');
    });
    expect(haptics.warning).not.toHaveBeenCalled();
  });

  it('supports intentional feedback when explicitly requested', () => {
    const { result } = renderHook(() => useError(), { wrapper });
    act(() => result.current.showError({ message: 'Review this change', haptic: 'warning' }));
    expect(haptics.warning).toHaveBeenCalledTimes(1);
  });

  it('showError auto-detects network type from message', () => {
    const { result } = renderHook(() => useError(), { wrapper });
    act(() => {
      result.current.showError({ message: 'Network connection failed' });
    });
    // Error classification does not introduce automatic feedback.
    expect(haptics.error).not.toHaveBeenCalled();
  });
});

describe('Undo in a toast', () => {
  let notify;
  function Sender() {
    notify = useError().showToast;
    return null;
  }

  it('expires replaced callbacks, invokes an action once and cancels its timer', () => {
    const view = render(<ErrorProvider><Sender /></ErrorProvider>);
    const old = { label: 'Undo', onPress: jest.fn(), onDismiss: jest.fn() };
    const undo = { label: 'Undo', onPress: jest.fn(), onDismiss: jest.fn() };
    act(() => {
      notify('First', 'success', null, old);
      notify('Second', 'success', null, undo);
      jest.advanceTimersByTime(3500);
    });
    expect(old.onDismiss).toHaveBeenCalledTimes(1);
    expect(view.queryByText('First')).toBeNull();
    const action = view.getByLabelText('Undo');
    fireEvent.press(action);
    expect(undo.onPress).toHaveBeenCalledTimes(1);
    expect(view.queryByLabelText('Undo')).toBeNull();
    act(() => jest.advanceTimersByTime(6500));
    expect(undo.onDismiss).not.toHaveBeenCalled();
    expect(old.onPress).not.toHaveBeenCalled();
  });

  it('dismisses automatically after six seconds without acting on the listing', () => {
    const view = render(<ErrorProvider><Sender /></ErrorProvider>);
    const undo = { label: 'Undo', onPress: jest.fn(), onDismiss: jest.fn() };
    act(() => notify('Removed', 'success', null, undo));
    act(() => jest.advanceTimersByTime(5999));
    expect(view.getByLabelText('Undo')).toBeTruthy();
    act(() => jest.advanceTimersByTime(1));
    expect(undo.onDismiss).toHaveBeenCalledTimes(1);
    expect(undo.onPress).not.toHaveBeenCalled();
    expect(view.queryByLabelText('Undo')).toBeNull();
  });
});
