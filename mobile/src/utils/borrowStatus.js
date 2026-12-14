import { parseCalendarDate } from './calendarDate';

// Presentation only: actions remain subject to server permissions and state.
export function borrowGuidance({ status, isBorrower, isGiveaway, hasDispute, lender, borrower, endDate, paymentStatus, pickupReview, actualPickupAt, queue }) {
  if (status === 'account_deleted') return { title: 'Your neighbor deleted their account', detail: 'Contact support for help completing this exchange. Your exchange record has been kept.' };
  const neighbor = (isBorrower ? lender : borrower)?.firstName || (isBorrower ? 'the owner' : 'your neighbor');
  const date = parseCalendarDate(endDate);
  const due = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'the agreed date';
  if (hasDispute || status === 'disputed') return { title: 'An issue is being reviewed', detail: 'Check the latest update with your neighbor before taking another step.' };
  switch (status) {
    case 'pending':
      if (queue?.waiting) return isBorrower
        ? { title: 'Reserved for another neighbor', detail: 'Your request is still in the queue.' }
        : { title: 'Item currently reserved', detail: `${neighbor} is still in the queue.` };
      return isBorrower
        ? { title: `Waiting for ${neighbor}`, detail: 'We’ll let you know when they respond.' }
        : { title: 'Review your queue', detail: `${neighbor} is waiting. Open the queue to approve or decline requests.` };
    case 'approved': case 'paid':
      if (!isBorrower && pickupReview?.needed && !actualPickupAt) return {
        title: 'Was this item picked up?', detail: 'Confirm the handoff, give your neighbor more time, or cancel pickup.',
      };
      return { title: 'Next: arrange pickup', detail: isBorrower
      ? `Agree on a time and place with ${neighbor}. After you receive the item, tap Confirm pickup below.`
      : `Agree on a time and place with ${neighbor}. After you hand over the item, tap Confirm pickup below.` };
    case 'picked_up': return isGiveaway
      ? { title: 'Exchange complete', detail: 'The handoff is complete. No return is needed.' }
      : { title: isBorrower ? `Return by ${due}` : `Due back ${due}`, detail: isBorrower
        ? `Let ${neighbor} know when you can bring it back.`
        : `Agree on a return time with ${neighbor}.` };
    case 'return_pending': return isBorrower
      ? { title: `Waiting for ${neighbor} to confirm`, detail: `You marked this item returned. We’ll let you know when ${neighbor} confirms.` }
      : { title: 'Your turn: confirm the return', detail: `${neighbor} reported the return. Confirm once you have it back in the same condition.` };
    case 'closed_not_returned': return { title: 'Closed — not returned', detail: 'This exchange left your active list after 48 hours. The missing-item report remains available for review. The owner can confirm if the item comes back later.' };
    case 'returned':
      if (paymentStatus === 'authorized') return isBorrower
        ? { title: `Waiting for ${neighbor} to confirm`, detail: 'The return is recorded. The owner still needs to confirm receipt and release the deposit.' }
        : { title: 'Your turn: confirm the return', detail: 'Confirm you have the item back to finish the exchange and release the deposit.' };
      // Falls through: current fee-free returns finish immediately.
    case 'completed': return { title: 'Exchange complete', detail: isGiveaway ? 'The handoff is complete. Nothing else to do.' : 'The item has been returned. Nothing else to do.' };
    case 'cancelled': return { title: 'Request cancelled', detail: 'No pickup is expected. Nothing else to do for this exchange.' };
    case 'declined': return { title: 'Request declined', detail: 'No pickup is expected. You can look for another item nearby.' };
    default: return { title: 'Exchange details', detail: 'Check with your neighbor about the next step.' };
  }
}
