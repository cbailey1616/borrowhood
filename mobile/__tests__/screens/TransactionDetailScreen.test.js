import React from 'react';
import { AppState, Modal } from 'react-native';
import { render, fireEvent, waitFor, act, within } from '@testing-library/react-native';
import api from '../../src/services/api';
import { COLORS } from '../../src/utils/config';

const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', subscriptionTier: 'plus', isVerified: true, profilePhotoUrl: null };
const mockNavigation = { getState: jest.fn(() => ({ routes: [{ name: 'RequestQueue' }, { name: 'TransactionDetail' }] })), replace: jest.fn(), navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()), getParent: () => ({ setOptions: jest.fn() }), dispatch: jest.fn(), canGoBack: () => true };

jest.mock('../../src/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, isLoading: false, isAuthenticated: true }) }));
jest.mock('../../src/context/ErrorContext', () => ({ useError: () => ({ showError: jest.fn(), showToast: jest.fn() }) }));

const mockTransaction = {
  id: 'txn-1', status: 'pending',
  listing: { id: 'l-1', title: 'Camera', condition: 'good', photos: ['https://test.com/photo.jpg'] },
  borrower: { id: 'user-1', firstName: 'Test', lastName: 'User', profilePhotoUrl: null },
  lender: { id: 'user-2', firstName: 'Alice', lastName: 'Jones', profilePhotoUrl: null },
  isBorrower: true, isLender: false,
  borrowerMessage: 'Need it for a project',
  rentalDays: 7, dailyRate: 0, rentalFee: 0, depositAmount: 0,
  startDate: new Date().toISOString(), endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  createdAt: new Date().toISOString(),
};

beforeEach(() => { AppState.currentState = 'active'; jest.clearAllMocks(); api.getTransaction.mockResolvedValue(mockTransaction); api.endorseTransaction=jest.fn().mockResolvedValue({success:true}); });

describe('TransactionDetailScreen', () => {
  const route = { params: { id: 'txn-1' } };
  it('waits for a slow exchange request, discards stale data and resumes only in the foreground', async () => {
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    let finish;
    api.getTransaction.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'approved' });
    jest.useFakeTimers();
    try {
      const screen = render(<Screen navigation={mockNavigation} route={route} />);
      const state = AppState.addEventListener.mock.calls.at(-1)[1];
      const remove = AppState.addEventListener.mock.results.at(-1).value.remove;
      await act(async () => jest.advanceTimersByTime(25000));
      expect(api.getTransaction).toHaveBeenCalledTimes(1);
      await act(async () => { state('background'); state('active'); state('active'); });
      expect(api.getTransaction).toHaveBeenCalledTimes(1);
      await act(async () => finish(mockTransaction));
      expect(api.getTransaction).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('Transaction.button.confirmPickup')).toBeTruthy();
      await act(async () => { state('inactive'); state('background'); jest.advanceTimersByTime(30000); });
      expect(api.getTransaction).toHaveBeenCalledTimes(2);
      await act(async () => { state('active'); state('active'); });
      expect(api.getTransaction).toHaveBeenCalledTimes(3);
      await act(async () => jest.advanceTimersByTime(10000));
      expect(api.getTransaction).toHaveBeenCalledTimes(4);
      screen.unmount();
      expect(remove).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(20000));
      expect(api.getTransaction).toHaveBeenCalledTimes(4);
    } finally { jest.useRealTimers(); }
  });

  it('starts on foreground and keeps polling stopped for an inaccessible exchange', async () => {
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    AppState.currentState = 'background';
    api.getTransaction.mockRejectedValueOnce({ status: 403 });
    jest.useFakeTimers();
    try {
      const screen = render(<Screen navigation={mockNavigation} route={route} />);
      const state = AppState.addEventListener.mock.calls.at(-1)[1];
      await act(async () => jest.advanceTimersByTime(20000));
      expect(api.getTransaction).not.toHaveBeenCalled();
      await act(async () => state('active'));
      expect(screen.getByText('Exchange unavailable')).toBeTruthy();
      await act(async () => { state('background'); state('active'); jest.advanceTimersByTime(30000); });
      expect(api.getTransaction).toHaveBeenCalledTimes(1);
      screen.unmount();
    } finally { jest.useRealTimers(); }
  });

  it('keeps a borrower’s pending return and message action on the exchange without redundant Return help', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status:'return_pending', actualPickupAt:'2026-09-25T12:00:00Z' });
    const Screen=require('../../src/screens/TransactionDetailScreen').default;
    const screen=render(<Screen navigation={mockNavigation} route={route}/>);
    expect(await screen.findByTestId('Transaction.button.message', {}, { timeout: 10000 })).toBeTruthy();
    expect(screen.queryByTestId('Transaction.button.returnHelp')).toBeNull();
  });
  it.each([true, false])('shows the due date once while on loan (borrower=%s)', async isBorrower => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'picked_up', isBorrower, isLender: !isBorrower,
      startDate: '2026-10-01', endDate: '2026-10-06', actualPickupAt: '2026-10-01T12:00:00Z' });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const due = new Date(2026, 9, 6).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    await screen.findByTestId('Transaction.button.confirmReturn');
    expect(screen.getAllByText(new RegExp(due))).toHaveLength(1);
    fireEvent.press(screen.getByLabelText('Exchange details'));
    expect(screen.getByText('Picked up')).toBeTruthy();
    expect(screen.getAllByText(new RegExp(due))).toHaveLength(1);
    fireEvent.press(screen.getByLabelText('View listing'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDetail', { id: 'l-1' });
  });
  it('keeps real return options for the owner of an item still out on loan', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status:'picked_up', isBorrower:false, isLender:true, actualPickupAt:'2026-09-25T12:00:00Z' });
    const Screen=require('../../src/screens/TransactionDetailScreen').default;
    const screen=render(<Screen navigation={mockNavigation} route={route}/>);
    fireEvent.press(await screen.findByTestId('Transaction.button.returnHelp'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ReturnHelp',{transaction:expect.objectContaining({id:'txn-1'})});
  });
  it.each([[true,'picked_up'],[false,'picked_up'],[true,'return_pending'],[false,'return_pending']])('opens a real report instead of chat (owner=%s, %s)',async(isLender,status)=>{
    api.getTransaction.mockResolvedValue({...mockTransaction,status,isLender,isBorrower:!isLender,actualPickupAt:'2026-09-25T12:00:00Z'});
    const Screen=require('../../src/screens/TransactionDetailScreen').default;
    const screen=render(<Screen navigation={mockNavigation} route={route}/>);
    fireEvent.press(await screen.findByTestId('Transaction.button.reportReturnIssue'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ExchangeIssue',{transactionId:'txn-1'});
    expect(api.getConversations).not.toHaveBeenCalled();
    expect(screen.queryByText('Something different?')).toBeNull();
  });

  it('gives more time only after confirmation and keeps the exchange open', async () => {
    let exchange = { ...mockTransaction, status: 'paid', isBorrower: false, isLender: true,
      pickupReview: { dueAt: '2026-09-17T12:00:00.000Z', needed: true } };
    api.getTransaction.mockImplementation(async () => exchange);
    api.extendPickup.mockImplementation(async () => {
      exchange = { ...exchange, pickupReview: { dueAt: '2026-09-19T12:00:00.000Z', needed: false } };
      return { success: true };
    });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Was this item picked up?', {}, { timeout: 5000 });
    fireEvent.press(screen.getByTestId('Transaction.button.giveMoreTime'));
    expect(api.extendPickup).not.toHaveBeenCalled();
    expect(screen.getByText('Keep the item reserved. We’ll check again in 24 hours. The return date stays the same.')).toBeTruthy();
    fireEvent.press(screen.getByTestId('Transaction.confirmMoreTime'));
    await waitFor(() => expect(api.extendPickup).toHaveBeenCalledWith('txn-1', '2026-09-17T12:00:00.000Z'));
    await waitFor(() => expect(screen.queryByTestId('Transaction.button.giveMoreTime')).toBeNull());
    expect(screen.getByTestId('Transaction.button.confirmPickup')).toBeTruthy();
    expect(api.confirmRentalPickup).not.toHaveBeenCalled();
    expect(api.cancelRental).not.toHaveBeenCalled();
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
  });

  it('keeps the pickup decision available when giving more time fails', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'paid', isBorrower: false, isLender: true,
      pickupReview: { dueAt: '2026-09-17T12:00:00.000Z', needed: true } });
    api.extendPickup.mockRejectedValueOnce(new Error('Offline'));
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByTestId('Transaction.button.giveMoreTime'));
    fireEvent.press(screen.getByTestId('Transaction.confirmMoreTime'));
    await waitFor(() => expect(api.extendPickup).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId('Transaction.button.giveMoreTime')).not.toBeDisabled());
    expect(api.confirmRentalPickup).not.toHaveBeenCalled();
    expect(api.cancelRental).not.toHaveBeenCalled();
  });

  it('returns the owner to waiting requests only after cancellation succeeds', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'paid', isBorrower: false, isLender: true,
      pickupReview: { dueAt: '2026-09-17T12:00:00.000Z', needed: true } });
    api.cancelRental.mockResolvedValue({ success: true });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByTestId('Transaction.button.cancel'));
    expect(screen.getByText('Cancel this pickup?')).toBeTruthy();
    expect(api.cancelRental).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('Transaction.confirmCancel'));
    await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestQueue', { listingId: 'l-1' }));
    expect(api.cancelRental).toHaveBeenCalledWith('txn-1');
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
  });

  it('keeps the owner’s more-time control out of the borrower’s screen', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'paid',
      pickupReview: { dueAt: '2026-09-17T12:00:00.000Z', needed: true } });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByTestId('Transaction.button.confirmPickup');
    expect(screen.queryByTestId('Transaction.button.giveMoreTime')).toBeNull();
    expect(screen.queryByText('Was this item picked up?')).toBeNull();
  });

  it('offers support without messaging or handoff actions when a neighbor deleted their account', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'account_deleted', hasDispute: true });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Your neighbor deleted their account');
    expect(screen.getByTestId('Transaction.button.support')).toBeTruthy();
    expect(screen.queryByTestId('Transaction.button.message')).toBeNull();
    expect(screen.queryByTestId('Transaction.button.confirmPickup')).toBeNull();
    expect(screen.queryByTestId('Transaction.button.confirmReturn')).toBeNull();
    expect(screen.queryByTestId('Transaction.button.cancel')).toBeNull();
  });

  it.each([true, false])('requires a handoff confirmation for pickup (borrower=%s)', async isBorrower => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'approved', isBorrower, isLender: !isBorrower });
    api.getConversations.mockResolvedValue([]);
    api.confirmRentalPickup.mockResolvedValue({ success: true });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const neighbor = isBorrower ? mockTransaction.lender : mockTransaction.borrower;
    expect(await screen.findByText(`Arrange pickup with ${neighbor.firstName}`)).toBeTruthy();
    const message = screen.getByLabelText(`Message ${neighbor.firstName} privately`);
    expect(message).toHaveStyle({ backgroundColor: COLORS.primary });
    fireEvent.press(message);
    await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith('Chat', expect.objectContaining({ recipientId: neighbor.id })));
    const pickup = screen.getByTestId('Transaction.button.confirmPickup');
    expect(pickup).toHaveStyle({ backgroundColor: COLORS.surface });
    fireEvent.press(pickup);
    expect(api.confirmRentalPickup).not.toHaveBeenCalled();
    expect(screen.getByText(isBorrower ? 'Confirm only after you have received the item.' : 'Confirm only after you have handed the item to Test.')).toBeTruthy();
    fireEvent.press(screen.getByTestId('Transaction.confirmPickup'));
    await waitFor(() => expect(api.confirmRentalPickup).toHaveBeenCalledWith('txn-1'));
  });

  it('offers a visible retry when exchange loading fails', async () => {
    api.getTransaction.mockRejectedValueOnce(new Error('Offline'));
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByText('Try again'));
    await screen.findByText('Camera');
    expect(api.getTransaction).toHaveBeenCalledTimes(2);
  });

  it.each([true, false])('checks condition only when the owner confirms (owner=%s)', async isLender => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'picked_up', isLender, isBorrower: !isLender, conditionAtPickup: 'like_new' });
    api.confirmRentalReturn.mockResolvedValue({});
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByTestId('Transaction.button.confirmReturn'));
    if (isLender) {
      expect(api.confirmRentalReturn).not.toHaveBeenCalled();
      fireEvent.press(screen.getByText('Yes, back in the same condition'));
    } else expect(screen.queryByLabelText('Close confirmation')).toBeNull();
    await waitFor(() => expect(api.confirmRentalReturn).toHaveBeenCalledTimes(1));
    expect(api.confirmRentalReturn).toHaveBeenCalledWith('txn-1', 'like_new');
  });

  it('lets the owner report a return issue without completing the exchange', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'return_pending', isLender: true, isBorrower: false, actualPickupAt:'2026-09-25T12:00:00Z',
      borrower: { id: 'user-3', firstName: 'Bob', lastName: 'S' } });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const reportButton = await screen.findByTestId('Transaction.button.reportReturnIssue');
    expect(reportButton).toHaveStyle({ backgroundColor: COLORS.surface });
    fireEvent.press(reportButton);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ExchangeIssue', { transactionId: 'txn-1' });
    expect(api.getConversations).not.toHaveBeenCalled();
    expect(api.confirmRentalReturn).not.toHaveBeenCalled();
    expect(screen.queryByText('Something different?')).toBeNull();
  });

  it('fetches transaction via api.getTransaction(id)', async () => {
    const TransactionDetailScreen = require('../../src/screens/TransactionDetailScreen').default;
    render(<TransactionDetailScreen navigation={mockNavigation} route={route} />);
    await waitFor(() => { expect(api.getTransaction).toHaveBeenCalledWith('txn-1'); });
  });

  it('displays listing info', async () => {
    const TransactionDetailScreen = require('../../src/screens/TransactionDetailScreen').default;
    const { findByText } = render(<TransactionDetailScreen navigation={mockNavigation} route={route} />);
    await findByText('Camera');
  });

  it('displays status via RentalProgress steps', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'approved' });
    const TransactionDetailScreen = require('../../src/screens/TransactionDetailScreen').default;
    const { findByText } = render(<TransactionDetailScreen navigation={mockNavigation} route={route} />);
    await findByText('Requested');
    await findByText('Approved');
    await findByText('Picked up');
    await findByText('Returned');
  });

  it.each(['lend', 'giveaway', 'sell'])('routes pending %s owner decisions to the queue', async listingType => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, listingType, isBorrower: false, isLender: true });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByTestId('Transaction.button.queue'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestQueue', { listingId: 'l-1' });
    expect(screen.queryByTestId('Transaction.button.approve')).toBeNull();
    expect(screen.queryByTestId('Transaction.button.decline')).toBeNull();
    expect(api.approveRental).not.toHaveBeenCalled();
    expect(api.declineRental).not.toHaveBeenCalled();
  });

  it('lets the owner open the queue while another exchange is reserved', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, isBorrower: false, isLender: true, queue: { waiting: true } });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    const queue = await screen.findByLabelText('View queue');
    expect(queue).not.toBeDisabled();
    fireEvent.press(queue);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestQueue', { listingId: 'l-1' });
  });

  it('replaces a pending detail opened from an old notification when no queue is on the stack', async () => {
    mockNavigation.getState.mockReturnValueOnce({ routes: [{ name: 'Main' }, { name: 'TransactionDetail' }] });
    api.getTransaction.mockResolvedValue({ ...mockTransaction, isBorrower: false, isLender: true });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByLabelText('View queue'));
    expect(mockNavigation.replace).toHaveBeenCalledWith('RequestQueue', { listingId: 'l-1' });
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  it('displays other party info', async () => {
    const TransactionDetailScreen = require('../../src/screens/TransactionDetailScreen').default;
    const { findAllByText } = render(<TransactionDetailScreen navigation={mockNavigation} route={route} />);
    // "Alice" appears in both the counterparty card and the activity copy.
    const matches = await findAllByText(/Alice/);
    expect(matches.length).toBeGreaterThan(0);
  });

  it('shows the requested dates, agreed fee, note and owner together', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, startDate: '2026-10-01', endDate: '2026-10-06',
      directFee: { amount: 12, unit: 'flat' } });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Waiting for Alice');
    expect(screen.getByText('Oct 1 – Oct 6 · $12.00 flat fee')).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy();
    expect(screen.queryByText('AJ')).toBeNull();
    expect(screen.getByText('Your note')).toBeTruthy();
    expect(screen.getByText('Message Alice')).toBeTruthy();
    expect(screen.getByLabelText('Cancel request')).not.toHaveStyle({ backgroundColor: COLORS.danger });
    fireEvent.press(screen.getByLabelText("View Alice's profile"));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('UserProfile', { id: 'user-2' });
    fireEvent.press(screen.getByLabelText('View listing'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ListingDetail', { id: 'l-1' });
  });
  it('offers support without contact actions for an unavailable owner', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, contactUnavailable: true });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByTestId('Transaction.button.support');
    expect(screen.queryByTestId('Transaction.button.message')).toBeNull();
    expect(screen.queryByLabelText("View Alice's profile")).toBeNull();
    expect(screen.queryByText('A')).toBeNull();
    expect(screen.queryByText('AJ')).toBeNull();
  });
  it('keeps the item context when messaging from the neighbor card', async () => {
    api.getConversations.mockResolvedValueOnce([{ id: 'chat-1', otherUser: { id: 'user-2' } }]);
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByLabelText('Message Alice privately'));
    await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith('Chat', expect.objectContaining({ conversationId: 'chat-1', listingId: 'l-1', threadContext: { id: 'l-1', title: 'Camera', type: 'listing' } })));
  });

  it.each([['approved', true], ['paid', true], ['approved', false], ['paid', false]])('lets the %s participant (owner=%s) cancel only after confirmation', async (status, isLender) => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status, isLender, isBorrower: !isLender });
    api.cancelRental.mockResolvedValue({ success: true });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByTestId('Transaction.button.cancel'));
    expect(api.cancelRental).not.toHaveBeenCalled();
    expect(screen.getByText('Cancel this borrow?')).toBeTruthy();
    fireEvent.press(screen.getByTestId('Transaction.confirmCancel'));
    await waitFor(() => expect(api.cancelRental).toHaveBeenCalledTimes(1));
    expect(api.cancelRental).toHaveBeenCalledWith('txn-1');
    await waitFor(() => expect(mockNavigation.goBack).toHaveBeenCalledTimes(1));
  });

  it('keeps the borrow when the confirmation is dismissed', async () => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'approved', isLender: true, isBorrower: false });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    fireEvent.press(await screen.findByTestId('Transaction.button.cancel'));
    fireEvent.press(screen.getByText('Keep borrow'));
    expect(api.cancelRental).not.toHaveBeenCalled();
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
  });

  it.each(['picked_up', 'return_pending', 'returned', 'completed', 'cancelled'])('does not offer cancellation for %s', async status => {
    api.getTransaction.mockResolvedValue({ ...mockTransaction, status, isLender: true, isBorrower: false });
    const Screen = require('../../src/screens/TransactionDetailScreen').default;
    const screen = render(<Screen navigation={mockNavigation} route={route} />);
    await screen.findByText('Camera');
    fireEvent.press(screen.getByLabelText('Exchange details'));
    expect(screen.queryByTestId('Transaction.button.cancel')).toBeNull();
  });
});


it.each([[true, 'Waiting for Alice to confirm'], [false, 'Your turn: confirm the return']])('makes the next actor clear for a reported return (borrower=%s)', async (isBorrower, title) => {
  api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'return_pending', isBorrower, isLender: !isBorrower });
  const Screen = require('../../src/screens/TransactionDetailScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'txn-1' } }} />);
  await screen.findByText(title);
  expect(!!screen.queryByTestId('Transaction.button.confirmReturn')).toBe(!isBorrower);
});
it.each(['lend', 'giveaway', 'sell'])('shows a single quiet cancel action for a pending %s', async listingType => {
  api.getTransaction.mockResolvedValue({ ...mockTransaction, listingType, borrowerMessage: 'Private pickup notes' });
  api.cancelRental.mockResolvedValue({ success: true });
  const Screen = require('../../src/screens/TransactionDetailScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'txn-1' } }} />);
  await screen.findByText('Waiting for Alice');
  const nextActions = screen;
  expect(nextActions.getByLabelText('Cancel request')).toBeTruthy();
  expect(nextActions.getByLabelText('Message Alice privately')).toBeTruthy();
  expect(screen.queryByText('Leave queue')).toBeNull();
  expect(screen.getByText('Private pickup notes')).toBeTruthy();
  expect(screen.getAllByTestId('Transaction.button.cancel')).toHaveLength(1);
  fireEvent.press(nextActions.getByLabelText('Cancel request'));
  expect(screen.getByText('Cancel this request?')).toBeTruthy();
  expect(screen.getByText('Keep request')).toBeTruthy();
  expect(api.cancelRental).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId('Transaction.confirmCancel'));
  await waitFor(() => expect(api.cancelRental).toHaveBeenCalledWith('txn-1'));
});
it('shows completion without an invented confirmation step for a fee-free return', async () => {
  api.getTransaction.mockResolvedValue({ ...mockTransaction, status: 'completed', paymentStatus: 'none' });
  const Screen = require('../../src/screens/TransactionDetailScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'txn-1' } }} />);
  await screen.findByText('Exchange complete');
  expect(screen.queryByTestId('Transaction.button.confirmReturn')).toBeNull();
});

it('shows dates, queue and message actions before opening Exchange details', async () => {
  api.getTransaction.mockResolvedValue({ ...mockTransaction, isBorrower: false, isLender: true });
  api.getConversations.mockResolvedValue([]);
  const Screen = require('../../src/screens/TransactionDetailScreen').default;
  const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'txn-1' } }} />);
  await screen.findByText('Pickup');
  expect(screen.getByText('Return by')).toBeTruthy();
  expect(screen.getByLabelText('Exchange details').props.accessibilityState.expanded).toBe(false);
  fireEvent.press(screen.getByLabelText('Message Test privately'));
  await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith('Chat', expect.objectContaining({ recipientId: 'user-1' })));
  expect(api.declineRental).not.toHaveBeenCalled();
  fireEvent.press(screen.getByTestId('Transaction.button.queue'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('RequestQueue', { listingId: 'l-1' });
});

it.each(['lend','giveaway','sell'])('makes endorsing the next action for a completed %s and moves messaging lower', async listingType => {
  const transaction={...mockTransaction,listingType,status:'completed',paymentStatus:'none',endorsement:{canRate:true,submitted:false}};
  api.getTransaction.mockResolvedValueOnce(transaction).mockResolvedValue({...transaction,endorsement:{canRate:false,submitted:true,positive:true}});
  api.getConversations.mockResolvedValue([]);
  const Screen=require('../../src/screens/TransactionDetailScreen').default;
  const screen=render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}}/>);
  await screen.findByText('Leave an endorsement');
  const next=within(screen.getByTestId('Transaction.nextStep'));
  expect(next.queryByLabelText('Message Alice privately')).toBeNull();
  expect(screen.getAllByLabelText('Send endorsement')).toHaveLength(1);
  expect(screen.queryByText(/Nothing else to do/)).toBeNull();
  expect(screen.queryByText(/can’t be changed/)).toBeNull();
  fireEvent.press(next.getByLabelText('Thumbs up'));
  fireEvent.press(next.getByLabelText('Send endorsement'));
  await screen.findByText('Endorsement sent');
  expect(api.endorseTransaction).toHaveBeenCalledWith('txn-1',true);
  expect(screen.queryByLabelText('Send endorsement')).toBeNull();
  expect(screen.queryByText('All done')).toBeNull();
  expect(screen.queryByText('Nothing else to do.')).toBeNull();
  expect(screen.queryByText('What happens next')).toBeNull();
  fireEvent.press(screen.getByLabelText('Message Alice privately'));
  await waitFor(()=>expect(mockNavigation.navigate).toHaveBeenCalledWith('Chat',expect.objectContaining({recipientId:'user-2',listingId:'l-1'})));
  expect(screen.queryByLabelText('Back to Home')).toBeNull();
  screen.unmount();
  const reopened=render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}}/>);
  await reopened.findByText('Endorsement sent');
  expect(reopened.queryByText('All done')).toBeNull();
  expect(reopened.queryByText('What happens next')).toBeNull();
});

it('shows completion only after endorsement succeeds and retains it through a failed refresh',async()=>{
  api.getTransaction.mockResolvedValueOnce({...mockTransaction,status:'completed',endorsement:{canRate:true}})
    .mockRejectedValue(new Error('Offline'));
  api.endorseTransaction.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue({success:true});
  const Screen=require('../../src/screens/TransactionDetailScreen').default;
  const screen=render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}}/>);
  fireEvent.press(await screen.findByLabelText('Thumbs down'));
  fireEvent.press(screen.getByLabelText('Send endorsement'));
  await waitFor(()=>expect(screen.getByLabelText('Send endorsement')).not.toBeDisabled());
  expect(screen.queryByText('All done')).toBeNull();
  expect(screen.getByText('What happens next')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Send endorsement'));
  await screen.findByText('Could not refresh this exchange.');
  expect(screen.queryByText('All done')).toBeNull();
  expect(screen.queryByText('Nothing else to do.')).toBeNull();
  expect(screen.queryByText('What happens next')).toBeNull();
  expect(screen.queryByLabelText('Send endorsement')).toBeNull();
});

it('does not prompt for an expired or unavailable endorsement',async()=>{
  api.getTransaction.mockResolvedValue({...mockTransaction,status:'completed',endorsement:{canRate:false,submitted:false}});
  const Screen=require('../../src/screens/TransactionDetailScreen').default;
  const screen=render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}}/>);
  await screen.findByText('Exchange complete');
  expect(screen.queryByText('Leave an endorsement')).toBeNull();
  expect(screen.queryByLabelText('Send endorsement')).toBeNull();
  expect(screen.getByLabelText('Message Alice privately')).toBeTruthy();
});

it('keeps issue guidance visible when an endorsement is also available',async()=>{
  api.getTransaction.mockResolvedValue({...mockTransaction,status:'completed',hasDispute:true,endorsement:{canRate:true}});
  const Screen=require('../../src/screens/TransactionDetailScreen').default;
  const screen=render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}}/>);
  await screen.findByText('An issue is being reviewed');
  expect(screen.getByText('Leave an endorsement')).toBeTruthy();
  expect(screen.getByLabelText('Message Alice privately')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Neutral'));
  fireEvent.press(screen.getByLabelText('Send endorsement'));
  await screen.findByText('Endorsement sent');
  expect(screen.getByText('An issue is being reviewed')).toBeTruthy();
  expect(screen.getByText('What happens next')).toBeTruthy();
  expect(screen.queryByText('All done')).toBeNull();
  expect(screen.queryByLabelText('Back to Home')).toBeNull();
});

it('retains return confirmation ahead of an inconsistent endorsement flag',async()=>{
  api.getTransaction.mockResolvedValue({...mockTransaction,status:'returned',paymentStatus:'authorized',isLender:true,isBorrower:false,endorsement:{canRate:true}});
  const Screen=require('../../src/screens/TransactionDetailScreen').default;
  const screen=render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}}/>);
  await screen.findByTestId('Transaction.button.confirmReturn');
  expect(screen.queryByLabelText('Send endorsement')).toBeNull();
});

it('opens useful giveaway details without notes and closes them again',async()=>{
  api.getTransaction.mockResolvedValue({...mockTransaction,listingType:'giveaway',status:'completed',borrowerMessage:null,createdAt:'2026-09-10T12:00:00Z',actualPickupAt:'2026-09-12T14:30:00Z'});
  const Screen=require('../../src/screens/TransactionDetailScreen').default;
  const screen=render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}}/>);
  const toggle=await screen.findByLabelText('Exchange details');
  expect(screen.queryByTestId('Transaction.detailsBody')).toBeNull();
  fireEvent.press(toggle);
  const details=within(screen.getByTestId('Transaction.detailsBody'));
  expect(details.getByText('Completed')).toBeTruthy();
  expect(details.getByText('Requested')).toBeTruthy();
  expect(details.getByText('Picked up')).toBeTruthy();
  expect(details.getByText('Free to keep')).toBeTruthy();
  expect(details.getAllByText(/2026/)).toHaveLength(2);
  expect(details.queryByText('Return by')).toBeNull();
  expect(toggle.props.accessibilityState.expanded).toBe(true);
  fireEvent.press(toggle);
  expect(screen.queryByTestId('Transaction.detailsBody')).toBeNull();
});

it.each([
 [{ aheadCount: 0, hasOtherRequests: false }, false],
 [{ aheadCount: 0, hasOtherRequests: true }, true],
 [{ aheadCount: 3, hasOtherRequests: true }, true],
 [{ aheadCount: 1 }, true],
 [{}, false],
])('explains request review and other requests without a queue position (%j)', async (queue, hasOtherRequests) => {
 api.getTransaction.mockResolvedValue({ ...mockTransaction, queue: { ...queue, waiting: false } });
 const Screen = require('../../src/screens/TransactionDetailScreen').default;
 const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'txn-1' } }} />);
 await screen.findByText('Waiting for Alice');
 expect(!!screen.queryByText('Other neighbors have requested this item too.')).toBe(hasOtherRequests);
 expect(screen.queryByText(/first in line|\d+ (person|people).*ahead of you/)).toBeNull();
 expect(screen.queryByTestId('Transaction.button.queue')).toBeNull();
});
it('keeps a reserved request waiting without promising a pickup', async () => {
 api.getTransaction.mockResolvedValue({ ...mockTransaction, queue: { aheadCount: 0, waiting: true } });
 const Screen = require('../../src/screens/TransactionDetailScreen').default;
 const screen = render(<Screen navigation={mockNavigation} route={{ params: { id: 'txn-1' } }} />);
 await screen.findByText('Reserved for another neighbor');
 expect(screen.queryByTestId('Transaction.button.confirmPickup')).toBeNull();
 expect(screen.getByLabelText('Cancel request')).toBeTruthy();
});

it('shows a clean unavailable state for an old exchange link',async()=>{
 api.getTransaction.mockRejectedValue(Object.assign(new Error('Not found'),{status:404}));
 const Screen=require('../../src/screens/TransactionDetailScreen').default;
 const s=render(<Screen navigation={mockNavigation} route={{params:{id:'old'}}}/>);
 await s.findByText('Exchange unavailable');
 expect(s.queryByText('Try again')).toBeNull();expect(s.queryByTestId('Transaction.button.confirmReturn')).toBeNull();
});
it('keeps return confirmation and reporting available without opening chat to a blocked neighbor',async()=>{
 api.getTransaction.mockResolvedValue({...mockTransaction,status:'picked_up',isLender:true,isBorrower:false,contactUnavailable:true,actualPickupAt:'2026-09-25T12:00:00Z'});
 const Screen=require('../../src/screens/TransactionDetailScreen').default;
 const s=render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}}/>);
 await s.findByTestId('Transaction.button.confirmReturn');
 expect(s.getByTestId('Transaction.button.reportReturnIssue')).toBeTruthy();expect(s.queryByTestId('Transaction.button.message')).toBeNull();
});

it.each([
  [false, false, false], [true, false, false], [false, true, false], [false, true, true],
])('keeps reporting separate from ratings (can rate %s, rated %s, damage %s)', async (canRate, submitted, damageSubmitted) => {
  api.getTransaction.mockResolvedValue({ ...mockTransaction, status:'completed', actualPickupAt:'2026-09-25T12:00:00Z',
    isBorrower:false, isLender:true, endorsement:{canRate,submitted}, damageSubmitted });
  const Screen = require('../../src/screens/TransactionDetailScreen').default;
  const s = render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}} />);
  fireEvent.press(await s.findByText(damageSubmitted ? 'View damage report' : 'Report damage'));
  expect(mockNavigation.navigate).toHaveBeenCalledWith('ExchangeIssue', {transactionId:'txn-1',reason:'damage'});
});

it.each([
  ['Transaction.checkDamage', 'damage'], ['Transaction.checkMissing', 'non_return'],
])('lets the owner inspect %s without confirming a return or filing a report', async (button, reason) => {
  api.getTransaction.mockResolvedValue({ ...mockTransaction, status:'return_pending', actualPickupAt:'2025-09-25T12:00:00Z',
    isBorrower:false, isLender:true, conditionAtPickup:'fair', endDate:'2025-09-26' });
  const Screen = require('../../src/screens/TransactionDetailScreen').default;
  const s = render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}} />);
  fireEvent.press(await s.findByTestId('Transaction.button.confirmReturn'));
  fireEvent.press(s.getByTestId(button));
  await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith('ExchangeIssue', {transactionId:'txn-1',reason}));
  expect(api.confirmRentalReturn).not.toHaveBeenCalled();
});

it.each([true, false])('takes the borrower to the existing return report (responded=%s)', async responded => {
  const transaction = { ...mockTransaction, status:'return_pending', actualPickupAt:'2026-09-25T12:00:00Z',
    returnReport:{status:'open',responseDueAt:'2099-10-04T17:00:00Z',responded} };
  api.getTransaction.mockResolvedValue(transaction);
  const Screen = require('../../src/screens/TransactionDetailScreen').default;
  const s = render(<Screen navigation={mockNavigation} route={{params:{id:'txn-1'}}} />);
  fireEvent.press(await s.findByText(responded ? 'View return report' : 'View report and respond'));
  expect(!!s.queryByText(/^Reply by /)).toBe(!responded);
  expect(mockNavigation.navigate).toHaveBeenCalledWith('ReturnHelp', {transaction});
  expect(api.confirmRentalReturn).not.toHaveBeenCalled();
});
