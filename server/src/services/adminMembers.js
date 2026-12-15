import { createHash } from 'node:crypto';
import { withTransaction } from '../utils/db.js';

export async function ensureAdminMemberSchema() {
  await withTransaction(async db => {
    await db.query(`CREATE TABLE IF NOT EXISTS admin_member_actions (
      id BIGSERIAL PRIMARY KEY,
      member_id UUID REFERENCES users(id) ON DELETE SET NULL,
      admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL CHECK (action IN ('note','sign_out','suspend','restore')),
      note TEXT NOT NULL CHECK (char_length(btrim(note)) BETWEEN 10 AND 2000),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await db.query('CREATE INDEX IF NOT EXISTS admin_member_actions_member ON admin_member_actions(member_id, id DESC)');
  });
}

const fail = (status, message) => Object.assign(new Error(message), { status });
const name = alias => `COALESCE(NULLIF(${alias}.display_name,''),
  NULLIF(TRIM(CONCAT_WS(' ',${alias}.first_name, LEFT(${alias}.last_name, 1))),''), 'Member')`;

// Include account-level changes made in the app as well as web decisions.
// Routine changes like push registrations should not discard a review in progress.
async function memberState(db, id) {
  const { rows: [member] } = await db.query(`SELECT u.id, ${name('u')} AS name,
    u.status, u.is_admin IS TRUE AS admin, u.is_verified IS TRUE AS verified,
    u.created_at AS "createdAt", u.moderation_previous_status AS previous,
    EXTRACT(EPOCH FROM u.moderation_suspended_at)::text AS suspended,
    EXTRACT(EPOCH FROM u.token_invalidated_at)::text AS revoked,
    EXISTS (SELECT 1 FROM admin_member_actions a WHERE a.member_id=u.id AND a.action='suspend'
      AND a.created_at=u.moderation_suspended_at) AS direct,
    (SELECT r.id FROM safety_reports r JOIN safety_review_actions a ON a.report_id=r.id
      WHERE r.reported_id=u.id AND a.action='suspend'
        AND a.created_at=u.moderation_suspended_at LIMIT 1) AS "suspensionReportId",
    (SELECT MAX(a.id)::text FROM admin_member_actions a WHERE a.member_id=u.id) AS latest
    FROM users u WHERE u.id=$1 AND COALESCE(u.email, '') NOT ILIKE '%@deleted.borrowhood.com'`, [id]);
  if (!member) throw fail(404, 'Member not found.');
  const { previous, suspended, revoked, direct, latest, ...details } = member;
  const version = createHash('sha256').update(JSON.stringify([
    member.id, member.status, member.admin, member.verified, previous, suspended, revoked, latest,
    direct, member.suspensionReportId,
  ])).digest('hex');
  const actions = [];
  if (!member.admin) {
    actions.push('note');
    if (['pending','verified'].includes(member.status) && !suspended) actions.push('sign_out', 'suspend');
    // The suspension timestamp and its audit event share the transaction's
    // NOW(). Case suspensions must be reversed on the originating case.
    if (member.status === 'suspended' && direct && !member.suspensionReportId
      && ['pending','verified'].includes(previous)) actions.push('restore');
  }
  return { ...details, version, actions };
}

export async function getAdminMember(id) {
  return withTransaction(async db => {
    await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const member = await memberState(db, id);
    const { rows: [counts] } = await db.query(`SELECT
      (SELECT COUNT(*)::int FROM borrow_transactions WHERE (borrower_id=$1 OR lender_id=$1)
        AND status IN ('approved','paid','picked_up','return_pending')) AS "activeExchanges",
      (SELECT COUNT(*)::int FROM safety_reports WHERE reported_id=$1) +
      (SELECT COUNT(*)::int FROM return_reports WHERE borrower_id=$1) AS "reportCount"`, [id]);
    const { rows: reports } = await db.query(`SELECT id, 'return' AS source, 'non_return' AS issue,
        status, created_at AS "createdAt" FROM return_reports WHERE borrower_id=$1
      UNION ALL
      SELECT id, 'safety', CASE WHEN content_type='exchange' THEN 'damage' ELSE 'other' END,
        status, created_at FROM safety_reports WHERE reported_id=$1
      ORDER BY "createdAt" DESC, id DESC, source LIMIT 10`, [id]);
    const { rows: history } = await db.query(`SELECT a.action, a.note, a.created_at AS "createdAt",
        CASE WHEN u.id IS NULL THEN 'Former admin' ELSE ${name('u')} END AS "adminName"
      FROM (
        SELECT id::text, action, note, admin_id, created_at FROM admin_member_actions WHERE member_id=$1
        UNION ALL
        SELECT s.id::text, s.action, s.note, s.admin_id, s.created_at FROM safety_review_actions s
          JOIN safety_reports r ON r.id=s.report_id
          WHERE r.reported_id=$1 AND s.action IN ('suspend','restore')
      ) a LEFT JOIN users u ON u.id=a.admin_id ORDER BY a.created_at DESC, a.id DESC LIMIT 25`, [id]);
    return { ...member, ...counts, reports, history };
  });
}

// Mobile tokens use integer-second issue times. Revoke even tokens issued in
// this same second. Never shorten a pre-existing invalidation window.
const revoke = "GREATEST(token_invalidated_at, date_trunc('second', clock_timestamp()) + INTERVAL '1 second')";

export async function reviewAdminMember(adminId, id, { action, note, version }) {
  return withTransaction(async db => {
    if (adminId === id) throw fail(403, 'You cannot moderate your own account.');
    const actor = await db.query(`SELECT id FROM users WHERE id=$1 AND is_admin IS TRUE
      AND status IN ('pending','verified') FOR SHARE`, [adminId]);
    if (!actor.rows.length) throw fail(403, 'Administrator access is required.');
    // Acquire the lock before reading the latest action. Even a note, which
    // does not update users, must invalidate a concurrent review's version.
    await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [id]);
    const member = await memberState(db, id);
    if (member.admin) throw fail(403, 'Administrator accounts are protected.');
    if (member.version !== version) throw fail(409, 'This member changed. Refresh before continuing.');
    if (!member.actions.includes(action)) throw fail(409, 'This action is unavailable for this member.');
    let status = member.status;
    if (action === 'suspend') {
      await db.query(`UPDATE users SET moderation_previous_status=status::text, moderation_suspended_at=NOW(),
        status='suspended', token_invalidated_at=${revoke} WHERE id=$1`, [id]);
      status = 'suspended';
    } else if (action === 'restore') {
      const restored = await db.query(`UPDATE users SET
        status=CASE WHEN is_verified AND moderation_previous_status='verified' THEN 'verified'::user_status
          ELSE 'pending'::user_status END,
        moderation_suspended_at=NULL, moderation_previous_status=NULL WHERE id=$1 RETURNING status`, [id]);
      status = restored.rows[0].status;
    } else if (action === 'sign_out') {
      await db.query(`UPDATE users SET token_invalidated_at=${revoke} WHERE id=$1`, [id]);
    }
    await db.query(`INSERT INTO admin_member_actions(member_id,admin_id,action,note) VALUES($1,$2,$3,$4)`,
      [id, adminId, action, note]);
    return { ok: true, status };
  });
}
