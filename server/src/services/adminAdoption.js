import { withTransaction } from '../utils/db.js';

// Milestones reflect current state among people who joined in the window.
// They are independent (joining a neighborhood and verifying are optional).
// Aggregate in PostgreSQL so no member, identity or payment IDs leave it.
const adoptionSql = `
  WITH periods AS (
    SELECT date_trunc('day', now()) - ($1::int - 1) * interval '1 day' AS since,
           date_trunc('day', now()) - ($2::int - 1) * interval '1 day' AS feed_since
  ), cohort AS (
    SELECT count(*) AS signups,
      count(*) FILTER (WHERE trim(city) <> '' AND trim(state) <> '') AS "townSet",
      count(*) FILTER (WHERE onboarding_completed) AS onboarded,
      count(*) FILTER (WHERE is_verified) AS verified,
      count(*) FILTER (WHERE EXISTS (
        SELECT 1 FROM community_memberships m JOIN communities c ON c.id=m.community_id
        WHERE m.user_id=u.id AND c.is_active
      )) AS "joinedNeighborhood",
      count(*) FILTER (WHERE EXISTS (
        SELECT 1 FROM listings l WHERE l.owner_id=u.id AND l.status <> 'deleted'
          AND l.privacy_version=1 AND string_to_array(l.visibility::text, ',')
            && ARRAY['close_friends','neighborhood','circle','town']
      )) AS listed,
      count(*) FILTER (WHERE EXISTS (
        SELECT 1 FROM borrow_transactions b WHERE b.borrower_id=u.id
      )) AS requested
    FROM users u, periods
    WHERE u.created_at BETWEEN periods.since AND now()
      AND u.email IS DISTINCT FROM ('deleted_' || u.id || '@deleted.borrowhood.com')
  ), identity_queue AS (
    SELECT count(*) FILTER (WHERE verification_status='processing') AS processing,
      count(*) FILTER (WHERE verification_status='requires_input') AS "requiresInput"
    FROM users u
    WHERE NOT coalesce(is_verified,false) AND verification_status IN ('processing','requires_input')
      AND u.email IS DISTINCT FROM ('deleted_' || u.id || '@deleted.borrowhood.com')
  ), original_purchases AS (
    -- Count an original purchase once. A restore can have another transaction ID.
    SELECT environment, min(purchased_at) AS purchased_at
    FROM apple_verification_transactions GROUP BY environment, original_transaction_id
  ), purchases AS (
    SELECT count(*) FILTER (WHERE environment='Production') AS production,
      count(*) FILTER (WHERE environment='Sandbox') AS sandbox
    FROM original_purchases, periods WHERE purchased_at BETWEEN periods.since AND now()
  ), grants AS (
    -- Entitlement revocation is authoritative, including after refund reversals.
    SELECT count(*) FILTER (WHERE environment='Production' AND revoked_at BETWEEN since AND now()) AS "productionRevoked",
      count(*) FILTER (WHERE environment='Sandbox' AND revoked_at BETWEEN since AND now()) AS "sandboxRevoked",
      count(*) FILTER (WHERE source='launch_free' AND granted_at BETWEEN since AND now()) AS "freeGrants"
    FROM verification_entitlements, periods
  ), per_viewer AS (
    -- One retained row per viewer, post type and post. Repeated views or taps
    -- update timestamps. Group once per viewer, not a sort of every impression.
    SELECT count(*) AS views, count(*) FILTER (WHERE clicked_at BETWEEN feed_since AND now()) AS taps
    FROM feed_events, periods
    WHERE seen_at BETWEEN feed_since AND now()
    GROUP BY user_id
  ), feed AS (
    SELECT $2::int AS days, count(*) AS viewers, count(*) FILTER (WHERE taps > 0) AS tappers,
      coalesce(sum(views),0) AS views, coalesce(sum(taps),0) AS taps FROM per_viewer
  ), saved_counts AS (
    SELECT count(*) AS saves, count(DISTINCT user_id) AS savers
    FROM saved_listings, periods WHERE created_at BETWEEN periods.since AND now()
  ), social AS (
    -- Accepted friendships usually have two mirrored rows, older ones can have one.
    SELECT count(*) AS friends,
      (SELECT count(*) FROM friendships WHERE status='pending') AS pending
    FROM (SELECT 1 FROM friendships WHERE status='accepted'
      GROUP BY least(user_id, friend_id), greatest(user_id, friend_id)) pairs
  )
  SELECT now() AS "asOf", row_to_json(cohort) AS cohort, row_to_json(identity_queue) AS identity,
    to_jsonb(purchases) || to_jsonb(grants) AS purchases, row_to_json(feed) AS feed,
    to_jsonb(saved_counts) || to_jsonb(social) AS social
  FROM cohort, identity_queue, purchases, grants, feed, saved_counts, social`;

async function snapshot(days) {
  return withTransaction(async client => {
    await client.query('SET TRANSACTION READ ONLY');
    await client.query("SET LOCAL statement_timeout = '4s'");
    await client.query("SET LOCAL TIME ZONE 'UTC'");
    // The cleanup worker expires feed history after 31 days. Never present
    // a partial 90-day total as though the entire period was observed.
    const { rows: [row] } = await client.query(adoptionSql, [days, Math.min(30, days)]);
    return { ...row, days, asOf: row.asOf.toISOString() };
  });
}

// Three fixed keys. Share an in-flight query and only cache successful reads.
const snapshots = new Map();
export async function getAdminAdoption(days) {
  if (![7, 30, 90].includes(days)) {
    throw Object.assign(new Error('Choose 7, 30 or 90 days.'), { status: 400 });
  }
  const cached = snapshots.get(days);
  if (cached && cached.expires > Date.now()) return cached.result;
  const entry = { expires: Infinity, result: snapshot(days) };
  snapshots.set(days, entry);
  try {
    const value = await entry.result;
    const tomorrow = new Date(value.asOf);
    tomorrow.setUTCHours(24, 0, 0, 0);
    entry.expires = Math.min(Date.now() + 60000, tomorrow.getTime());
    return value;
  } catch (error) {
    snapshots.delete(days);
    throw error;
  }
}
