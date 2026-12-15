import { query } from '../utils/db.js';

// Fetch only the people on this page. Accepted wins over a stale pending
// record, and crossed requests offer the same accept action as a profile.
export async function friendshipSummaries(viewerId, profileIds) {
  const summaries = new Map(profileIds.map(id => [id, { status: id === viewerId ? 'self' : 'none' }]));
  if (!profileIds.length) return summaries;
  const { rows } = await query(
    `SELECT id, user_id, friend_id, status FROM friendships
     WHERE ((user_id = $1 AND friend_id = ANY($2::uuid[])) OR (friend_id = $1 AND user_id = ANY($2::uuid[])))
       AND status IN ('accepted', 'pending')`,
    [viewerId, profileIds]
  );
  for (const row of rows) {
    const outgoing = row.user_id === viewerId;
    const id = outgoing ? row.friend_id : row.user_id;
    const entry = summaries.get(id);
    if (!entry || entry.status === 'self' || entry.status === 'accepted') continue;
    if (row.status === 'accepted') summaries.set(id, { status: 'accepted' });
    else if (!outgoing) summaries.set(id, { status: 'received', requestId: row.id });
    else if (entry.status === 'none') entry.status = 'pending';
  }
  return summaries;
}

export async function friendshipSummary(viewerId, profileId) {
  if (viewerId === profileId) return { status: 'self' };
  return (await friendshipSummaries(viewerId, [profileId])).get(profileId);
}
