import { query } from './db.js';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Single selections keep the legacy column. A multi-neighborhood post has no
// primary neighborhood, so older clients never mistake one for the full set.
export function postNeighborhoodIds(row) {
  if (!row) return [];
  if (row.visibility != null && !String(row.visibility).split(',').includes('neighborhood')) return [];
  return row.community_ids?.length ? row.community_ids : row.community_id ? [row.community_id] : [];
}

export async function resolvePostNeighborhoods(body, userId, scopes, previousRow) {
  if (!scopes.includes('neighborhood')) return { communityId: null, communityIds: [] };
  const previous = postNeighborhoodIds(previousRow);
  const invalid = { error: 'Choose valid neighborhoods for this post.', status: 400 };
  const hasMany = body.communityIds !== undefined;
  const hasOne = body.communityId != null;
  if (hasMany && !Array.isArray(body.communityIds)) return invalid;
  if (hasOne && (typeof body.communityId !== 'string' || !uuid.test(body.communityId))) return invalid;
  if (hasOne && !hasMany && previous.length > 1) {
    return { error: 'Use the latest app to review all the neighborhoods for this post.', status: 409 };
  }
  // An unrelated edit from an older app may omit both fields.
  const raw = hasMany ? body.communityIds : hasOne ? [body.communityId] : previous;
  if (!raw.length) return { error: 'Join a neighborhood and choose where to share this post.', status: 400 };
  if (raw.some(id => typeof id !== 'string' || !uuid.test(id))) return invalid;
  const communityIds = [...new Set(raw.map(id => id.toLowerCase()))];
  const communityId = communityIds.length === 1 ? communityIds[0] : null;
  if (hasOne && body.communityId.toLowerCase() !== communityId) return invalid;

  const memberships = await query(`SELECT DISTINCT m.community_id
    FROM community_memberships m JOIN communities c ON c.id = m.community_id AND c.is_active
    WHERE m.community_id ${communityId ? '= $1' : '= ANY($1::uuid[])'} AND m.user_id = $2`,
    [communityId || communityIds, userId]);
  if (memberships.rows.length !== communityIds.length) {
    return { error: 'You must belong to every selected neighborhood.', status: 403 };
  }
  return { communityId, communityIds };
}

// A separate audience (e.g. friends) must never make an item appear under a
// neighborhood where the viewer or author no longer belongs.
export function communityFilterSql(alias, community, viewer) {
  const author = alias === 'l' ? 'owner_id' : 'user_id';
  return `((${alias}.community_id = ${community} OR ${alias}.community_ids @> ARRAY[${community}::uuid])
    AND 'neighborhood' = ANY(string_to_array(${alias}.visibility::text, ','))
    AND EXISTS (SELECT 1 FROM community_memberships cm
      JOIN community_memberships om ON om.community_id = cm.community_id
      JOIN communities ac ON ac.id = cm.community_id AND ac.is_active
      WHERE cm.community_id = ${community} AND cm.user_id = ${viewer} AND om.user_id = ${alias}.${author}))`;
}
