// Return to the original screen without replacing its feed or scroll position.
// A private listing also closes the item chooser it was created from.
export function returnWithReceipt(navigation, showToast, { message, label, screen, id, offeredItemId, closeChooser }) {
  const stack = navigation.getState?.();
  const skipChooser = closeChooser && stack?.routes[stack.index - 1]?.name === 'OfferItem'
    && stack.index >= 2 && navigation.pop;
  const destination = stack?.routes[stack.index - (skipChooser ? 2 : 1)];
  if (skipChooser) navigation.pop(2);
  else navigation.goBack();

  const show = () => {
    // ErrorContext retires all action toasts on navigation. Wait for this
    // return to settle and skip the receipt if the member has moved on.
    const current = navigation.getState?.();
    if (destination && current?.routes[current.index]?.key !== destination.key) return;
    // Usually the offer already appears on the destination Wanted post.
    // In that case the button should open the actual item, not reselect this post.
    const onRequest = offeredItemId && destination?.name === 'RequestDetail' && destination.params?.id === id;
    showToast(message, 'success', null, id ? {
      label, onPress: () => onRequest ? navigation.navigate('ListingDetail', { id: offeredItemId }) : navigation.navigate(screen, { id }),
    } : null);
  };
  if (destination) setTimeout(show, 350);
  else show();
}

export function privateOfferReceipt(request, offeredItemId) {
  const name = request.requester?.firstName || request.requesterName || 'the requester';
  return {
    message: `Offer sent privately to ${name}.`,
    label: 'View offer', screen: 'RequestDetail', id: request.id, offeredItemId,
  };
}

export function postReceipt(title, names, id, request = false) {
  const shortTitle = title.length > 44 ? `${title.slice(0, 43).trimEnd()}…` : title;
  return {
    message: `${shortTitle} shared with ${names}.`,
    label: request ? 'View request' : 'View item',
    screen: request ? 'RequestDetail' : 'ListingDetail',
    id,
  };
}
