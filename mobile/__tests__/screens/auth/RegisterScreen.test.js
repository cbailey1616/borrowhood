import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';

const mockRegister = jest.fn().mockResolvedValue({
  verificationRequired: true, challengeId: 'challenge-1', email: 'jane@test.com', resendAfter: 60,
});
const mockShowError = jest.fn();

jest.mock('../../../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    isLoading: false,
    isAuthenticated: false,
    register: mockRegister,
  }),
}));

jest.mock('../../../src/context/ErrorContext', () => ({
  useError: () => ({ showError: mockShowError, showToast: jest.fn() }),
}));

const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  addListener: jest.fn(() => jest.fn()),
  getParent: () => ({ setOptions: jest.fn() }),
  dispatch: jest.fn(),
  canGoBack: () => true,
};

describe('RegisterScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders all input fields', () => {
    const RegisterScreen = require('../../../src/screens/auth/RegisterScreen').default;
    const { getByTestId } = render(
      <RegisterScreen navigation={mockNavigation} />
    );
    expect(getByTestId('Register.input.firstName')).toBeTruthy();
    expect(getByTestId('Register.input.lastName')).toBeTruthy();
    expect(getByTestId('Register.input.email')).toBeTruthy();
    expect(getByTestId('Register.input.password')).toBeTruthy();
    expect(getByTestId('Register.input.confirmPassword')).toBeTruthy();
  });

  it('Create Account button calls register()', async () => {
    const RegisterScreen = require('../../../src/screens/auth/RegisterScreen').default;
    const { getByTestId, getByText } = render(
      <RegisterScreen navigation={mockNavigation} />
    );
    fireEvent.changeText(getByTestId('Register.input.firstName'), 'Jane');
    fireEvent.changeText(getByTestId('Register.input.lastName'), 'Doe');
    fireEvent.changeText(getByTestId('Register.input.email'), 'jane@test.com');
    fireEvent.changeText(getByTestId('Register.input.password'), 'SecurePass123');
    fireEvent.changeText(getByTestId('Register.input.confirmPassword'), 'SecurePass123');
    await act(async () => {
      fireEvent.press(getByText('Create Account'));
    });
    expect(mockRegister).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@test.com',
        password: 'SecurePass123',
      })
    );
    expect(mockNavigation.navigate).toHaveBeenCalledWith('VerifySignupEmail', expect.objectContaining({ challengeId: 'challenge-1', email: 'jane@test.com' }));
    expect(mockNavigation.navigate.mock.calls.at(-1)[1]).not.toHaveProperty('password');
  });

  it('enables password managers and hides both fields when submitting a single challenge', async () => {
    const RegisterScreen = require('../../../src/screens/auth/RegisterScreen').default;
    const screen = render(<RegisterScreen navigation={mockNavigation} />);
    let finish;
    mockRegister.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    fireEvent.changeText(screen.getByLabelText('First name'), ' Jane ');
    fireEvent.changeText(screen.getByLabelText('Last name'), ' Doe ');
    fireEvent.changeText(screen.getByLabelText('Email address'), ' jane@test.com  ');
    const fields = ['Password', 'Confirm password'];
    for (const field of fields) {
      const input = screen.getByLabelText(field);
      expect(input.props.autoComplete).toBe('new-password');
      expect(input.props.secureTextEntry).toBe(true);
      fireEvent.changeText(input, '  Strong password  ');
    }
    fireEvent.press(screen.getByLabelText('Show both passwords'));
    fields.forEach(field => expect(screen.getByLabelText(field).props.secureTextEntry).toBe(false));
    const submit = screen.getByTestId('Register.button.createAccount');
    fireEvent.press(submit);
    fireEvent.press(submit);
    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(mockRegister).toHaveBeenCalledWith(expect.objectContaining({
      firstName: 'Jane', lastName: 'Doe', email: 'jane@test.com', password: '  Strong password  ',
    }));
    fields.forEach(field => expect(screen.getByLabelText(field).props.secureTextEntry).toBe(true));
    expect(screen.getByLabelText('Email address').props.editable).toBe(false);
    await act(async () => finish({ challengeId: 'code' }));
    expect(mockNavigation.navigate).toHaveBeenCalledTimes(1);
  });

  it('only opens the optional phone field on request and submits it', async () => {
    const RegisterScreen = require('../../../src/screens/auth/RegisterScreen').default;
    const screen = render(<RegisterScreen navigation={mockNavigation} />);
    expect(screen.queryByLabelText('Phone number')).toBeNull();
    fireEvent.press(screen.getByText('Add a phone number (optional)'));
    fireEvent.changeText(screen.getByLabelText('Phone number'), '5551234567');
    fireEvent.changeText(screen.getByTestId('Register.input.firstName'), 'Jane');
    fireEvent.changeText(screen.getByTestId('Register.input.lastName'), 'Doe');
    fireEvent.changeText(screen.getByTestId('Register.input.email'), 'jane@test.com');
    fireEvent.changeText(screen.getByTestId('Register.input.password'), 'SecurePass123');
    fireEvent.changeText(screen.getByTestId('Register.input.confirmPassword'), 'SecurePass123');
    await act(async () => fireEvent.press(screen.getByText('Create Account')));
    expect(mockRegister).toHaveBeenCalledWith(expect.objectContaining({ phone: '5551234567' }));
  });

  it('validates required fields', async () => {
    const RegisterScreen = require('../../../src/screens/auth/RegisterScreen').default;
    const { getByText } = render(
      <RegisterScreen navigation={mockNavigation} />
    );
    await act(async () => {
      fireEvent.press(getByText('Create Account'));
    });
    expect(mockShowError).toHaveBeenCalled();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('validates password length (min 8)', async () => {
    const RegisterScreen = require('../../../src/screens/auth/RegisterScreen').default;
    const { getByTestId, getByText } = render(
      <RegisterScreen navigation={mockNavigation} />
    );
    fireEvent.changeText(getByTestId('Register.input.firstName'), 'Jane');
    fireEvent.changeText(getByTestId('Register.input.lastName'), 'Doe');
    fireEvent.changeText(getByTestId('Register.input.email'), 'jane@test.com');
    fireEvent.changeText(getByTestId('Register.input.password'), 'Short1');
    fireEvent.changeText(getByTestId('Register.input.confirmPassword'), 'Short1');
    await act(async () => {
      fireEvent.press(getByText('Create Account'));
    });
    expect(mockShowError).toHaveBeenCalled();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('validates password match', async () => {
    const RegisterScreen = require('../../../src/screens/auth/RegisterScreen').default;
    const { getByTestId, getByText } = render(
      <RegisterScreen navigation={mockNavigation} />
    );
    fireEvent.changeText(getByTestId('Register.input.firstName'), 'Jane');
    fireEvent.changeText(getByTestId('Register.input.lastName'), 'Doe');
    fireEvent.changeText(getByTestId('Register.input.email'), 'jane@test.com');
    fireEvent.changeText(getByTestId('Register.input.password'), 'SecurePass123');
    fireEvent.changeText(getByTestId('Register.input.confirmPassword'), 'DifferentPass');
    await act(async () => {
      fireEvent.press(getByText('Create Account'));
    });
    expect(mockShowError).toHaveBeenCalled();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('error during registration displays via showError', async () => {
    mockRegister.mockRejectedValueOnce(new Error('Email already exists'));
    const RegisterScreen = require('../../../src/screens/auth/RegisterScreen').default;
    const { getByTestId, getByText } = render(
      <RegisterScreen navigation={mockNavigation} />
    );
    fireEvent.changeText(getByTestId('Register.input.firstName'), 'Jane');
    fireEvent.changeText(getByTestId('Register.input.lastName'), 'Doe');
    fireEvent.changeText(getByTestId('Register.input.email'), 'jane@test.com');
    fireEvent.changeText(getByTestId('Register.input.password'), 'SecurePass123');
    fireEvent.changeText(getByTestId('Register.input.confirmPassword'), 'SecurePass123');
    await act(async () => {
      fireEvent.press(getByText('Create Account'));
    });
    expect(mockShowError).toHaveBeenCalled();
  });

  it('navigates to login from sign-in link', () => {
    const RegisterScreen = require('../../../src/screens/auth/RegisterScreen').default;
    const { getByText } = render(
      <RegisterScreen navigation={mockNavigation} />
    );
    const signInLink = getByText('Sign in');
    fireEvent.press(signInLink);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Login');
  });
});
