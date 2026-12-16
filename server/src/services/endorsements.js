import { readFile } from 'node:fs/promises';
import { query, withTransaction } from '../utils/db.js';

// Preserve the numeric bands already understood by installed clients. The
// minimum rating count and positive share determine the actual tier.
export const neighborRanks = [
  { min: 0,  name: 'Outlaw', tone: 'Needs work', ratings: 3, positivePercent: 0 },
  { min: 60, name: 'Jester', tone: 'Fair', ratings: 3, positivePercent: 60 },
  { min: 75, name: 'Archer', tone: 'Good', ratings: 5, positivePercent: 75 },
  { min: 90, name: 'Ranger', tone: 'Great', ratings: 15, positivePercent: 85 },
  { min: 97, name: 'Robin', tone: 'Excellent', ratings: 30, positivePercent: 95 },
];

export async function ensureEndorsementSchema() {
  await query(await readFile(new URL('../../migrations/020_exchange_endorsements.sql', import.meta.url), 'utf8'));
  await query(await readFile(new URL('../../migrations/021_neutral_endorsements.sql', import.meta.url), 'utf8'));
}
export async function endorsementSummary(userId, runQuery = query) {
  return (await endorsementSummaries([userId], runQuery)).get(userId);
}

// Profiles and visible feed authors use the same calculation. Batch feed authors
// after pagination so scrolling never issues a separate query for every tile.
export async function endorsementSummaries(userIds, runQuery = query) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return new Map();
  const { rows } = await runQuery(`WITH members AS (
    SELECT unnest($1::uuid[]) AS id
  ), exchanges AS (
    SELECT m.id AS member_id, t.status IN ('returned','completed') AS completed, e.positive
    FROM members m
    JOIN borrow_transactions t ON t.borrower_id=m.id OR t.lender_id=m.id
    LEFT JOIN exchange_endorsements e ON e.transaction_id=t.id AND e.ratee_id=m.id
      AND e.rater_id=CASE WHEN t.borrower_id=m.id THEN t.lender_id ELSE t.borrower_id END
    WHERE t.borrower_id != t.lender_id
      AND (t.status IN ('returned','completed') AND COALESCE(t.payment_status::text,'none') != 'authorized'
        OR t.status='cancelled' AND t.accepted_at IS NOT NULL)
  ) SELECT member_id, COUNT(*) FILTER(WHERE completed)::int AS completed,
    COUNT(positive)::int AS total,
    COUNT(*) FILTER(WHERE positive IS TRUE)::int AS positive,
    COUNT(*) FILTER(WHERE completed AND positive IS NULL)::int AS activity
    FROM exchanges GROUP BY member_id`, [ids]);
  const counts = new Map(rows.map(row => [row.member_id, row]));
  return new Map(ids.map(id => [id, summaryFromCounts(counts.get(id))]));
}

function summaryFromCounts(row) {
  const total = Number(row?.total) || 0;
  const positive = Number(row?.positive) || 0;
  const completedCount = Number(row?.completed) || 0;
  let score = null;
  if (completedCount >= 3) {
    // Start at Jester. A small sample cannot promote or penalize a neighbor.
    // Compare exact counts before rounding the displayed percentage.
    const tier = total < 3 ? 1 : neighborRanks.findLastIndex(rank =>
      total >= rank.ratings && positive * 100 >= rank.positivePercent * total);
    // Unrated or neutral activity can contribute within a band, never unlock one.
    const activityPoints = Math.min(Number(row?.activity) || 0, 14);
    const points = 75 + activityPoints + 3 * positive - 3 * (total - positive);
    const ceiling = (neighborRanks[tier + 1]?.min ?? 101) - 1;
    score = Math.max(neighborRanks[tier].min, Math.min(ceiling, points));
  }
  return { percent: total ? Math.round(positive / total * 100) : null, count: total, score, completedCount };
}
export async function endorsementState(id, userId) {
  const { rows: [row] } = await query(`SELECT t.endorsement_started_at + INTERVAL '14 days' AS deadline,
    t.endorsement_started_at IS NOT NULL AND NOW() < t.endorsement_started_at + INTERVAL '14 days'
      AND (t.status IN ('returned','completed') AND COALESCE(t.payment_status::text,'none') != 'authorized'
        OR t.status='cancelled' AND t.accepted_at IS NOT NULL) AS eligible,
    e.positive, e.rater_id IS NOT NULL AS submitted
    FROM borrow_transactions t LEFT JOIN exchange_endorsements e ON e.transaction_id=t.id AND e.rater_id=$2
    WHERE t.id=$1 AND (t.borrower_id=$2 OR t.lender_id=$2)`, [id,userId]);
  return { canRate: !!row?.eligible && !row?.submitted, submitted: !!row?.submitted, positive: row?.submitted ? row.positive : null, deadline: row?.deadline || null };
}
export async function submitEndorsement(id, userId, positive) {
  if (typeof positive !== 'boolean' && positive !== null) return { status:400, error:'Choose thumbs up, neutral, or thumbs down.' };
  return withTransaction(async client => {
    const { rows: [t] } = await client.query(`SELECT *, NOW() < endorsement_started_at + INTERVAL '14 days' AS in_window
      FROM borrow_transactions WHERE id=$1 AND (borrower_id=$2 OR lender_id=$2) FOR UPDATE`, [id,userId]);
    if (!t) return { status:404, error:'Exchange not found.' };
    const previous = await client.query('SELECT positive FROM exchange_endorsements WHERE transaction_id=$1 AND rater_id=$2', [id,userId]);
    if (previous.rows.length) return previous.rows[0].positive === positive ? { success:true } : { status:409, error:'Your endorsement has already been sent.' };
    const eligible = (['returned','completed'].includes(t.status) && t.payment_status !== 'authorized') || (t.status === 'cancelled' && t.accepted_at);
    if (!eligible || !t.in_window) return { status:409, error:'This exchange is not open for feedback.' };
    await client.query(`INSERT INTO exchange_endorsements(transaction_id,rater_id,ratee_id,positive) VALUES($1,$2,$3,$4)`, [id,userId,t.borrower_id === userId ? t.lender_id : t.borrower_id,positive]);
    // Do not send the recipient a notification containing the vote or their own score.
    return { success:true };
  });
}
