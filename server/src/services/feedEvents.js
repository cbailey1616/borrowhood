import { query } from '../utils/db.js';
import { listingAccessSql, requestAccessSql } from '../utils/sharingPolicy.js';
import { townPreviewSql } from './townPreview.js';
import { MAX_RANKED_CLICKS } from '../utils/feedRanking.js';

// One permission-checked write per batch. A post can appear twice when a view
// and a tap arrive together. Collapse them before the upsert, preserving clicks.
// Lock in the same order across overlapping batches for this viewer.
const permittedListings = `
    SELECT i.*, l.owner_id AS author_id
    FROM incoming i JOIN listings l ON i.item_id = l.id
    WHERE i.item_type = 'listing'
      AND (${listingAccessSql('l', '$1', { discovery: true })}
        OR ${townPreviewSql('l', 'owner_id', '$1', { listing: true })})`;
const permittedRequests = `
    SELECT i.*, r.user_id AS author_id
    FROM incoming i JOIN item_requests r ON i.item_id = r.id
    WHERE i.item_type = 'request'
      AND (${requestAccessSql('r', '$1')} OR ${townPreviewSql('r', 'user_id', '$1')})`;

export async function recordFeedEvents(userId, events) {
  if (!events.length) return;
  // Avoid planning both access policies on a single listing or Wanted tap.
  const types = new Set(events.map(event => event.type));
  const permitted = [];
  if (types.has('listing')) permitted.push(permittedListings);
  if (types.has('request')) permitted.push(permittedRequests);
  await query(`
  WITH incoming AS (
    SELECT item_type, item_id, bool_or(action = 'click') AS clicked
    FROM unnest($2::text[], $3::uuid[], $4::text[]) AS batch(item_type, item_id, action)
    GROUP BY item_type, item_id
  ), permitted AS (
    ${permitted.join(' UNION ALL ')}
  )
  INSERT INTO feed_events (user_id, item_type, item_id, seen_at, clicked_at)
  SELECT $1, item_type, item_id, NOW(), CASE WHEN clicked AND author_id <> $1 THEN NOW() END
  FROM permitted
  ORDER BY item_type, item_id
  ON CONFLICT (user_id, item_type, item_id) DO UPDATE SET
    seen_at = GREATEST(feed_events.seen_at, EXCLUDED.seen_at),
    clicked_at = GREATEST(feed_events.clicked_at, EXCLUDED.clicked_at)`, [
    userId,
    events.map(event => event.type),
    events.map(event => event.id),
    events.map(event => event.event),
  ]);
}

// Use the viewer's primary key for cooldowns and the item/time index for
// popularity. Other people's impressions never affect this viewer's rank.
// Stop counting as soon as the popularity score reaches its existing ceiling.
export async function feedRankingSignals(userId, candidates) {
  if (!candidates.length) return new Map();
  const { rows } = await query(`
    SELECT c.item_type, c.item_id, mine.seen_at AS last_seen_at,
      (SELECT COUNT(*) FROM (
        SELECT 1 FROM feed_events taps
        WHERE taps.item_type = c.item_type AND taps.item_id = c.item_id
          AND taps.clicked_at > NOW() - INTERVAL '14 days' AND taps.user_id <> $1
        LIMIT $4
      ) recent) AS clicks
    FROM unnest($2::text[], $3::uuid[]) AS c(item_type, item_id)
    LEFT JOIN feed_events mine ON mine.user_id = $1
      AND mine.item_type = c.item_type AND mine.item_id = c.item_id
      AND (mine.seen_at > NOW() - INTERVAL '30 days' OR mine.clicked_at > NOW() - INTERVAL '14 days')`,
  [userId, candidates.map(item => item.type), candidates.map(item => item.id), MAX_RANKED_CLICKS]);
  return new Map(rows.map(row => [`${row.item_type}:${row.item_id}`, row]));
}
