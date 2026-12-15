import { postReceipt, privateOfferReceipt, returnWithReceipt } from '../../src/utils/postReceipt';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

function stack(...names) {
  const routes = names.map(name => ({ key: name, name }));
  return {
    getState: () => ({ routes, index: routes.length - 1 }),
    goBack: jest.fn(() => routes.pop()),
    pop: jest.fn(count => routes.splice(-count)),
    navigate: jest.fn(),
  };
}

it('shows a post receipt after the form has closed without replacing the feed', () => {
  const navigation = stack('Home', 'CreateListing');
  const toast = jest.fn();
  returnWithReceipt(navigation, toast, postReceipt('Drill', 'Maplewood', 'item-1'));
  expect(navigation.goBack).toHaveBeenCalledTimes(1);
  expect(toast).not.toHaveBeenCalled();
  jest.runOnlyPendingTimers();
  expect(navigation.navigate).not.toHaveBeenCalled();
  expect(toast).toHaveBeenCalledWith('Drill shared with Maplewood.', 'success', null,
    expect.objectContaining({ label: 'View item' }));
  toast.mock.calls[0][3].onPress();
  expect(navigation.navigate).toHaveBeenCalledWith('ListingDetail', { id: 'item-1' });
});

it('closes both steps of a new private offer and opens the offered item when already on its post', () => {
  const navigation = stack('RequestDetail', 'OfferItem', 'CreateListing');
  navigation.getState().routes[0].params = { id: 'request-1' };
  const toast = jest.fn();
  returnWithReceipt(navigation, toast, {
    ...privateOfferReceipt({ id: 'request-1', requester: { firstName: 'Jamie' } }, 'private-item-1'), closeChooser: true,
  });
  expect(navigation.pop).toHaveBeenCalledWith(2);
  jest.runOnlyPendingTimers();
  expect(toast).toHaveBeenCalledWith('Offer sent privately to Jamie.', 'success', null,
    expect.objectContaining({ label: 'View offer' }));
  toast.mock.calls[0][3].onPress();
  expect(navigation.navigate).toHaveBeenCalledWith('ListingDetail', { id: 'private-item-1' });
});

it('does not show a stale receipt when the member has moved on', () => {
  const navigation = stack('Home', 'Plans', 'CreateRequest');
  const toast = jest.fn();
  returnWithReceipt(navigation, toast, postReceipt('Tent', 'Maplewood', 'request-1', true));
  navigation.goBack();
  jest.runOnlyPendingTimers();
  expect(toast).not.toHaveBeenCalled();
});
