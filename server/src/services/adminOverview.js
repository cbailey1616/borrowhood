import { withTransaction } from '../utils/db.js';
import { requestActiveSql } from '../utils/requestState.js';

// Use only the event timestamp and actor from each source. Collapse busy chats
// to one row per sender per UTC day before combining and counting members.
// Signups and completed exchanges are outcomes, not member actions.
const shared = "privacy_version = 1 AND NOT ('private' = ANY(string_to_array(visibility::text, ',')))";
const tombstone = "'deleted_' || id || '@deleted.borrowhood.com'";
const complete = "status IN ('returned','completed')";
const sources = [
  ['signups', 'members', 'NULL::uuid'],
  ['listings', 'listings', 'owner_id', shared],
  ['wants', 'item_requests', 'user_id'],
  ['plans', 'borrow_projects', 'user_id'],
  ['comments', 'listing_discussions', 'user_id', 'is_hidden = false'],
  ['requests', 'borrow_transactions', 'borrower_id'],
  ['completed', 'borrow_transactions', 'NULL::uuid', complete, 'actual_return_at'],
  ['direct', 'messages', 'sender_id', 'deleted_at IS NULL'],
  ['community', 'community_chat_messages', 'sender_id', 'deleted_at IS NULL'],
];

// Identifiers and conditions above are static. The only query parameter is
// the selected day count, and both window boundaries are UTC midnights.
// Collapse the comparison window into one bucket per actor and source.
// Only the current window needs a day-by-day breakdown.
const events = sources.map(([metric, table, actor, condition = 'true', timestamp = 'created_at']) => `
  SELECT GREATEST(${timestamp}::date, CURRENT_DATE - $1::int) AS day, ${actor} AS actor, '${metric}' AS metric,
    count(*) AS volume, ${actor === 'sender_id' ? 'count(parent_id)' : '0::bigint'} AS replies
  FROM ${table}
  WHERE ${timestamp} >= CURRENT_DATE - (2 * $1::int - 1) AND ${timestamp} <= NOW() AND ${condition}
  GROUP BY 1, 2`).join('\n  UNION ALL');
const sums = sources.map(([metric]) =>
  `'${metric}', COALESCE(sum(volume) FILTER (WHERE metric = '${metric}'), 0)`).join(',\n      ');

// Group the same facts by both individual day and whole period. In particular
// a user who participates on several days counts once in that period.
const overviewSql = `WITH members AS (
  SELECT id, created_at, status, is_verified FROM users
  WHERE email IS DISTINCT FROM (${tombstone})
), events AS (${events}
), activity AS (
  SELECT day, day >= CURRENT_DATE - ($1::int - 1) AS recent, metric, volume, replies,
    CASE WHEN actor IN (SELECT id FROM users WHERE email = ${tombstone}) THEN NULL ELSE actor END AS member_id
  FROM events
), buckets AS (
  SELECT CASE WHEN GROUPING(day) = 0 THEN to_char(day, 'YYYY-MM-DD')
              WHEN recent THEN 'current' ELSE 'previous' END AS label,
    jsonb_build_object(
      ${sums},
      'messages', COALESCE(sum(volume) FILTER (WHERE metric IN ('direct','community')), 0),
      'replies', sum(replies),
      'activeMembers', count(DISTINCT member_id)
    ) AS metrics
  FROM activity GROUP BY GROUPING SETS ((recent, day), (recent))
  HAVING GROUPING(day) = 1 OR day >= CURRENT_DATE - ($1::int - 1)
), active_listings AS (
  SELECT id, community_id, community_ids, is_available FROM listings
  WHERE status = 'active' AND ${shared}
), largest AS (
  SELECT c.id, c.name, count(*) AS members
  FROM communities c JOIN community_memberships cm ON cm.community_id = c.id
  WHERE c.is_active
  GROUP BY c.id, c.name ORDER BY members DESC, c.name, c.id LIMIT 5
), neighborhoods AS (
  SELECT c.id, c.name, c.members, count(l.id) AS listings
  FROM largest c LEFT JOIN active_listings l ON (l.community_id = c.id OR l.community_ids @> ARRAY[c.id])
  GROUP BY c.id, c.name, c.members
)
SELECT NOW() AS "asOf",
  (SELECT jsonb_object_agg(label, metrics) FROM buckets) AS buckets,
  (SELECT jsonb_agg(jsonb_build_object('name', name, 'members', members, 'listings', listings)
    ORDER BY members DESC, name, id) FROM neighborhoods) AS "topCommunities",
  (SELECT jsonb_build_object(
    'members', count(*), 'verified', count(*) FILTER (WHERE is_verified),
    'suspended', count(*) FILTER (WHERE status = 'suspended')) FROM members)
  || (SELECT jsonb_build_object(
    'listings', count(*), 'available', count(*) FILTER (WHERE is_available)) FROM active_listings)
  || jsonb_build_object(
    'communities', (SELECT count(*) FROM communities WHERE is_active),
    'openWants', (SELECT count(*) FROM item_requests r WHERE ${requestActiveSql('r')}),
    'openSafety', (SELECT count(*) FROM safety_reports WHERE status = 'open'),
    'overdue', (SELECT count(*) FROM borrow_transactions t JOIN listings l ON l.id = t.listing_id
      WHERE t.status IN ('picked_up','return_pending','account_deleted')
        AND t.actual_pickup_at IS NOT NULL AND t.actual_return_at IS NULL
        AND t.requested_end_date < CURRENT_DATE AND COALESCE(l.listing_type, 'lend') NOT IN ('sell','giveaway')))
  || (SELECT jsonb_build_object(
    'openReturns', count(*) FILTER (WHERE status = 'open' AND appeal_status IS DISTINCT FROM 'pending'),
    'appeals', count(*) FILTER (WHERE appeal_status = 'pending')) FROM return_reports)
  || (SELECT jsonb_build_object(
    'exchanges', count(*),
    'pending', count(*) FILTER (WHERE status = 'pending'),
    'inProgress', count(*) FILTER (WHERE status IN ('approved','paid','picked_up','return_pending')),
    'completed', count(*) FILTER (WHERE ${complete})) FROM borrow_transactions) AS totals`;

const empty = Object.fromEntries([...sources.map(([metric]) => metric), 'messages', 'replies', 'activeMembers']
  .map(metric => [metric, 0]));
const dayMs = 86400000;

async function snapshot(days) {
  const { rows: [row] } = await withTransaction(async db => {
    await db.query('SET TRANSACTION READ ONLY');
    await db.query("SET LOCAL statement_timeout = '5s'");
    await db.query("SET LOCAL TIME ZONE 'UTC'");
    return db.query(overviewSql, [days]);
  });
  const asOf = new Date(row.asOf);
  const buckets = row.buckets || {};
  return {
    asOf: asOf.toISOString(), days,
    current: buckets.current || empty,
    previous: buckets.previous || empty,
    daily: Array.from({ length: days }, (_, i) => {
      const date = new Date(asOf.getTime() - (days - 1 - i) * dayMs).toISOString().slice(0, 10);
      return { date, ...(buckets[date] || empty) };
    }),
    totals: row.totals,
    topCommunities: row.topCommunities || [],
  };
}

// Three keys per process. Concurrent viewers share in-flight reads. Never
// retain failures or serve yesterday's calendar window after UTC midnight.
const cache = new Map();
export async function getAdminOverview(days = 30) {
  if (![7, 30, 90].includes(days)) throw new RangeError('Choose a 7, 30 or 90 day window.');
  const existing = cache.get(days);
  if (existing && existing.expiresAt > Date.now()) return existing.read;
  const read = snapshot(days);
  const entry = { read, expiresAt: Infinity };
  cache.set(days, entry);
  try {
    const result = await read;
    const start = Date.parse(result.asOf);
    entry.expiresAt = Math.min(start + 60000, (Math.floor(start / dayMs) + 1) * dayMs);
    return result;
  } catch (error) {
    cache.delete(days);
    throw error;
  }
}
