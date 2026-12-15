import React from 'react';
import { Platform, Keyboard, ScrollView } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import api from '../../src/services/api';

const mockPushPermission = jest.fn();
const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null, onboardingCompleted: true, rating: 4.5, ratingCount: 10, totalTransactions: 5 };
const mockNavigation = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true, isFocused: () => true };
const mockShowError = jest.fn();
let mockPaidTiers = false;

jest.mock('../../src/utils/config', () => Object.defineProperty(
  { ...jest.requireActual('../../src/utils/config'), __esModule: true },
  'ENABLE_PAID_TIERS', { get: () => mockPaidTiers },
));

jest.mock('@react-navigation/elements', () => ({ useHeaderHeight: () => 88 }));

jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ requestPushPermission: mockPushPermission, user: mockUser, isLoading: false, isAuthenticated: true }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: mockShowError, showToast: jest.fn() }) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockUser.isVerified = true;
  mockPaidTiers = false;
  api.createTransaction.mockResolvedValue({ id: 'txn-1' });
  api.checkSubscriptionAccess.mockResolvedValue({ canAccess: true, nextStep: null });
});

describe('BorrowRequestScreen', () => {
  it('does not reopen exchange details when a request finishes after dismissal', async () => {
    let resolve;
    api.createTransaction.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: { id: 'item', title: 'Ladder', isFree: true, minDuration: 1, maxDuration: 14, owner: { id: 'neighbor' } } } }} />);
    fireEvent.press(await screen.findByText('Send Request'));
    await waitFor(() => expect(api.createTransaction).toHaveBeenCalledTimes(1));
    act(() => mockNavigation.addListener.mock.calls.find(([name]) => name === 'blur')[1]());
    await act(async () => resolve({ id: 'late-request' }));
    expect(mockNavigation.replace).not.toHaveBeenCalled();
    expect(mockPushPermission).not.toHaveBeenCalled();
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
  });
  const listing = { id: 'listing-1', title: 'Camera', photos: ['https://test.com/photo.jpg'], isFree: true, pricePerDay: 0, depositAmount: 0, minDuration: 1, maxDuration: 14, visibility: 'close_friends', owner: { id: 'user-2', firstName: 'Bob', lastName: 'Smith' } };
  const route = { params: { listing } };

  it('displays listing info from route.params', async () => {
    const BorrowRequestScreen = require('../../src/screens/BorrowRequestScreen').default;
    const { findByText } = render(<BorrowRequestScreen navigation={mockNavigation} route={route} />);
    await findByText('Camera');
  });

  it('updates the direct fee estimate in cents when the return date changes', async () => {
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const rental = { ...listing, directFee: { amount: 5.15, unit: 'day' } };
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: rental } }} />);
    await screen.findByText('1 day × $5.15 = $5.15 estimated');
    expect(screen.getByText('Pay Bob directly.')).toBeTruthy();
    fireEvent.press(screen.getByText('Return by'));
    const picker = screen.UNSAFE_getByType('DateTimePicker');
    const later = new Date(picker.props.value);
    later.setDate(later.getDate() + 2);
    fireEvent(picker, 'change', { type: 'set' }, later);
    expect(screen.getByText('3 days × $5.15 = $15.45 estimated')).toBeTruthy();
    expect(screen.getByText('Send Request')).toBeTruthy();
  });

  it.each([['flat', '$5.00 flat fee'], ['hour', '$5.00/hour']])('shows a direct %s rate without multiplying by dates', async (unit, expected) => {
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const rental = { ...listing, minDuration: 3, directFee: { amount: 5, unit } };
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: rental } }} />);
    await screen.findByText(expected);
    expect(screen.queryByText(/estimated/)).toBeNull();
  });

  it('bounds a one-day loan and clamps an out-of-range end date', async () => {
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: { ...listing, minDuration: 1, maxDuration: 1 } } }} />);
    fireEvent.press(await screen.findByText('Return by'));
    const picker = screen.UNSAFE_getByType('DateTimePicker');
    expect(picker.props.minimumDate.getTime()).toBe(picker.props.maximumDate.getTime());
    const invalid = new Date(picker.props.value);
    invalid.setFullYear(invalid.getFullYear() + 1);
    fireEvent(picker, 'change', { type: 'set' }, invalid);
    if (Platform.OS === 'android') {
      expect(screen.UNSAFE_queryByType('DateTimePicker')).toBeNull();
    } else {
      expect(screen.UNSAFE_getByType('DateTimePicker').props.value.getTime()).toBe(picker.props.maximumDate.getTime());
    }
    await act(async () => fireEvent.press(screen.getByText('Send Request')));
    const request = api.createTransaction.mock.calls[0][0];
    expect(Math.round((new Date(request.endDate) - new Date(request.startDate)) / 86400000)).toBe(1);
  });

  it.each([
    [new Date(2027, 10, 6, 13), '2027-11-06', '2027-11-07'],
    [new Date(2027, 2, 13, 13), '2027-03-13', '2027-03-14'],
    [new Date(2027, 11, 31, 23, 30), '2027-12-31', '2028-01-01'],
  ])('submits the selected local day and next day for a one-day loan starting %s', async (pickup, startDate, endDate) => {
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: { ...listing, maxDuration: 1 } } }} />);
    fireEvent.press(await screen.findByText('Pickup'));
    fireEvent(screen.UNSAFE_getByType('DateTimePicker'), 'change', { type: 'set' }, pickup);
    await act(async () => fireEvent.press(screen.getByText('Send Request')));
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ startDate, endDate }));
  });

  it('message input accepts text', async () => {
    const BorrowRequestScreen = require('../../src/screens/BorrowRequestScreen').default;
    const { findByLabelText } = render(<BorrowRequestScreen navigation={mockNavigation} route={route} />);
    const input = await findByLabelText('Private message to owner');
    fireEvent.changeText(input, 'Need it for a trip!');
  });

  it('links an explicit project slot through request creation', async () => {
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{params:{listing,projectItemId:'slot'}}}/>);
    fireEvent.press(await screen.findByText('Send Request'));
    await waitFor(()=>expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({projectItemId:'slot'})));
  });
  it('saves an unsaved plan when sending and links the resulting real checklist slot', async () => {
    api.createProject.mockResolvedValue({id:'saved-plan'});
    api.getProject.mockResolvedValue({id:'saved-plan',items:[{id:'real-slot',label:'Tent',owned:false}]});
    const projectDraft={templateId:'camp',label:'Tent',items:[{label:'Tent',owned:false}]};
    const Screen=require('../../src/screens/BorrowRequestScreen').default;
    const s=render(<Screen navigation={mockNavigation} route={{params:{listing,projectDraft}}}/>);
    await s.findByText('Send Request');
    expect(api.createProject).not.toHaveBeenCalled();
    fireEvent.press(s.getByText('Send Request'));
    await waitFor(()=>expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({projectItemId:'real-slot'})));
    expect(api.createProject).toHaveBeenCalledWith({templateId:'camp',items:[{label:'Tent',owned:false}]});
  });
  it('does not send an unlinked request if saving the plan fails', async () => {
    api.createProject.mockRejectedValueOnce(new Error('Could not save plan'));
    const Screen=require('../../src/screens/BorrowRequestScreen').default;
    const s=render(<Screen navigation={mockNavigation} route={{params:{listing,projectDraft:{templateId:'camp',label:'Tent',items:[{label:'Tent',owned:false}]}}}}/>);
    fireEvent.press(await s.findByText('Send Request'));
    await waitFor(()=>expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({message:'Could not save plan'})));
    expect(api.createTransaction).not.toHaveBeenCalled();
  });
  it('does not send another request for a preview item already linked on the saved plan',async()=>{
    api.createProject.mockResolvedValue({id:'existing'});
    api.getProject.mockResolvedValue({id:'existing',items:[{id:'slot',label:'Tent',transactionId:'approved-exchange'}]});
    const Screen=require('../../src/screens/BorrowRequestScreen').default;
    const s=render(<Screen navigation={mockNavigation} route={{params:{listing,projectDraft:{templateId:'camp',label:'Tent',items:[{label:'Tent',owned:false}]}}}}/>);
    fireEvent.press(await s.findByText('Send Request'));
    await waitFor(()=>expect(mockShowError).toHaveBeenCalledWith(expect.objectContaining({message:'This item is already covered. Reopen your plan to see its status.'})));
    expect(api.createTransaction).not.toHaveBeenCalled();
  });

  it('send request calls api.createTransaction', async () => {
    const BorrowRequestScreen = require('../../src/screens/BorrowRequestScreen').default;
    const { findByLabelText, getByText } = render(<BorrowRequestScreen navigation={mockNavigation} route={route} />);
    const input = await findByLabelText('Private message to owner');
    fireEvent.changeText(input, 'Need it for a trip!');
    await act(async () => { fireEvent.press(getByText('Send Request')); });
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ listingId: 'listing-1' }));
    expect(mockNavigation.replace).toHaveBeenCalledWith('TransactionDetail', { id: 'txn-1' });
    expect(mockPushPermission).toHaveBeenCalledWith('borrow_updates');
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    expect(mockShowError).not.toHaveBeenCalled();
  });

  it('sends the typed message while the keyboard is open', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const input = await screen.findByLabelText('Private message to owner');
    fireEvent(input, 'focus');
    fireEvent.changeText(input, 'Tomorrow afternoon?');
    expect(screen.queryByLabelText('Done, close keyboard')).toBeNull();
    expect(input.props.keyboardAppearance).toBe('light');
    expect(input.props.inputAccessoryViewID).toBeUndefined();
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(scroll.props.keyboardDismissMode).toBe(Platform.OS === 'ios' ? 'interactive' : 'on-drag');
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
    expect(input.props.value).toBe('Tomorrow afternoon?');
    await act(async () => fireEvent.press(screen.getByText('Send Request')));
    expect(dismiss).toHaveBeenCalled();
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ message: 'Tomorrow afternoon?' }));
    dismiss.mockRestore();
  });

  it('dismisses typing before date selection and closes dates when typing resumes', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const endDate = await screen.findByText('Return by');
    fireEvent.press(endDate);
    expect(dismiss).toHaveBeenCalled();
    expect(screen.UNSAFE_getByType(DateTimePicker)).toBeTruthy();
    if (Platform.OS === 'ios') expect(screen.getByText('Done')).toBeTruthy();
    else expect(screen.queryByText('Done')).toBeNull();
    const input = screen.getByLabelText('Private message to owner');
    fireEvent(input, 'focus');
    expect(screen.UNSAFE_queryByType(DateTimePicker)).toBeNull();
    expect(screen.queryByLabelText('Done, close keyboard')).toBeNull();
    expect(input.props.keyboardAppearance).toBe('light');
    fireEvent.changeText(input, 'Tomorrow afternoon?');
    expect(input.props.value).toBe('Tomorrow afternoon?');
    dismiss.mockRestore();
  });

  it('includes the displayed sale price with a purchase request', async () => {
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const sale = { ...listing, listingType: 'sell', directFee: { amount: 25, unit: 'flat' } };
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: sale } }} />);
    await screen.findByText('$25.00');
    await act(async () => fireEvent.press(screen.getByText('Request to Buy')));
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ listingId: 'listing-1', salePrice: 25 }));
    expect(mockNavigation.replace).toHaveBeenCalledWith('TransactionDetail', { id: 'txn-1' });
  });

  it.each([
    ['sell', 'Request to Buy'],
    ['giveaway', 'Request Item'],
  ])('lets an unverified neighbor request an accessible Town %s', async (listingType, button) => {
    mockUser.isVerified = false;
    // This old endpoint rejects all Town activity, even permitted transfers.
    api.checkSubscriptionAccess.mockResolvedValue({ canAccess: false, requiredTier: 'plus' });
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const townItem = { ...listing, listingType, visibility: 'town',
      ...(listingType === 'sell' ? { directFee: { amount: 25, unit: 'flat' } } : {}),
    };
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: townItem } }} />);
    const submit = await screen.findByText(button);
    expect(screen.queryByText('Verify to Unlock')).toBeNull();
    await act(async () => fireEvent.press(submit));
    expect(api.checkSubscriptionAccess).not.toHaveBeenCalled();
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ listingId: listing.id }));
    expect(api.createTransaction.mock.calls[0][0]).not.toHaveProperty('startDate');
    expect(mockNavigation.replace).toHaveBeenCalledWith('TransactionDetail', { id: 'txn-1' });
  });

  it.each(['close_friends', 'neighborhood'])('keeps %s borrowing available without ID verification', async visibility => {
    mockUser.isVerified = false;
    api.checkSubscriptionAccess.mockResolvedValue({ canAccess: false, requiredTier: 'plus' });
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: { ...listing, visibility } } }} />);
    const submit = await screen.findByText('Send Request');
    await act(async () => fireEvent.press(submit));
    expect(api.checkSubscriptionAccess).not.toHaveBeenCalled();
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({
      listingId: listing.id, startDate: expect.any(String), endDate: expect.any(String),
    }));
    expect(mockNavigation.replace).toHaveBeenCalledWith('TransactionDetail', { id: 'txn-1' });
  });

  it('does not treat an unverified Town borrow request as successful when the server denies access', async () => {
    mockUser.isVerified = false;
    api.createTransaction.mockRejectedValueOnce(Object.assign(new Error('Listing not found'), { status: 404 }));
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: { ...listing, visibility: 'town' } } }} />);
    const submit = await screen.findByText('Send Request');
    await act(async () => fireEvent.press(submit));
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ listingId: listing.id }));
    expect(mockShowError).toHaveBeenCalledWith({ message: 'Listing not found' });
    expect(mockPushPermission).not.toHaveBeenCalled();
    expect(mockNavigation.replace).not.toHaveBeenCalled();
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
  });

  it('preserves the subscription access gate when paid tiers are enabled', async () => {
    mockPaidTiers = true;
    api.checkSubscriptionAccess.mockResolvedValue({ canAccess: false, requiredTier: 'plus' });
    const Screen = require('../../src/screens/BorrowRequestScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={{ params: { listing: { ...listing, visibility: 'town' } } }} />);
    await screen.findByText('Verify to Unlock');
    expect(api.checkSubscriptionAccess).toHaveBeenCalledWith('town');
    expect(screen.queryByText('Send Request')).toBeNull();
    expect(api.createTransaction).not.toHaveBeenCalled();
  });

  it('submits without message (message is optional)', async () => {
    const BorrowRequestScreen = require('../../src/screens/BorrowRequestScreen').default;
    const { findByText, getByText } = render(<BorrowRequestScreen navigation={mockNavigation} route={route} />);
    await findByText('Camera');
    await act(async () => { fireEvent.press(getByText('Send Request')); });
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ listingId: 'listing-1' }));
  });
});
