import api from '../services/api';

export function friendshipLabel(status) {
  switch (status) {
    case 'accepted': return 'Friends';
    case 'pending': return 'Request sent';
    case 'received': return 'Accept request';
    default: return 'Add friend';
  }
}

export function friendshipStatus(person) {
  return person.friendship?.status ?? (person.isFriend ? 'accepted' : person.requestPending ? 'pending' : 'none');
}

export async function requestOrAcceptFriend(person) {
  const { status, requestId } = person.friendship || {};
  if (status === 'received' && requestId) {
    // A withdrawn request should fail, never silently send a new invitation.
    await api.acceptFriendRequest(requestId);
    return 'accepted';
  }
  // Older servers return no request ID and accept a reciprocal request here.
  const result = await api.addFriend(person.id);
  return ['accepted', 'already_friends'].includes(result.status) ? 'accepted' : 'pending';
}
