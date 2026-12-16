import { lockReportedPost, removeReportedContent } from './contentReports.js';
import { prohibitedPost } from './contentPolicy.js';
import { query, withTransaction } from '../utils/db.js';

export async function ensureSafetyReviewSchema() {
  await withTransaction(async db => {
    await db.query(`ALTER TABLE safety_reports
      ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open',
      ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS content_type TEXT,
      ADD COLUMN IF NOT EXISTS content_id UUID,
      ADD COLUMN IF NOT EXISTS content_snapshot JSONB`);
    // Reports survive account deletion without preventing the deletion itself.
    await db.query(`ALTER TABLE safety_reports
      DROP CONSTRAINT IF EXISTS safety_reports_reporter_id_fkey,
      DROP CONSTRAINT IF EXISTS safety_reports_reported_id_fkey`);
    await db.query(`ALTER TABLE safety_reports
      ADD CONSTRAINT safety_reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL,
      ADD CONSTRAINT safety_reports_reported_id_fkey FOREIGN KEY (reported_id) REFERENCES users(id) ON DELETE SET NULL`);
    await db.query(`ALTER TABLE users
      ADD COLUMN IF NOT EXISTS moderation_suspended_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS moderation_previous_status TEXT`);
    await db.query(`CREATE TABLE IF NOT EXISTS safety_review_actions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      report_id UUID NOT NULL REFERENCES safety_reports(id) ON DELETE CASCADE,
      admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL CHECK (action IN ('dismiss','reopen','suspend','restore','remove_content')),
      note TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
    await db.query(`ALTER TABLE safety_review_actions
      ADD COLUMN IF NOT EXISTS automated BOOLEAN NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS notice_id UUID`);
    await db.query('ALTER TABLE safety_review_actions DROP CONSTRAINT IF EXISTS safety_review_actions_action_check');
    await db.query(`ALTER TABLE safety_review_actions ADD CONSTRAINT safety_review_actions_action_check
      CHECK (action IN ('dismiss','reopen','suspend','restore','remove_content'))`);
    // Keep a durable, race-safe receipt without deleting historical reports.
    await db.query(`CREATE TABLE IF NOT EXISTS content_report_submissions (
      reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      content_type TEXT NOT NULL, content_id UUID NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(reporter_id,content_type,content_id))`);
    await db.query(`INSERT INTO content_report_submissions(reporter_id,content_type,content_id,created_at)
      SELECT reporter_id,content_type,content_id,MIN(created_at) FROM safety_reports
      WHERE reporter_id IS NOT NULL AND content_id IS NOT NULL
        AND content_type IN ('listing','request','discussion','community_message','message')
      GROUP BY reporter_id,content_type,content_id ON CONFLICT DO NOTHING`);
    await db.query('ALTER TABLE IF EXISTS listings ADD COLUMN IF NOT EXISTS moderation_removed_at TIMESTAMPTZ');
    await db.query('ALTER TABLE IF EXISTS item_requests ADD COLUMN IF NOT EXISTS moderation_removed_at TIMESTAMPTZ');
    await db.query('CREATE INDEX IF NOT EXISTS safety_reports_queue_idx ON safety_reports(status, created_at DESC)');
    await db.query('CREATE INDEX IF NOT EXISTS safety_reports_person_idx ON safety_reports(reported_id)');
    await db.query(`CREATE INDEX IF NOT EXISTS safety_reports_open_content_idx
      ON safety_reports(content_type, content_id, reporter_id) WHERE status='open' AND content_id IS NOT NULL`);
    await db.query("CREATE INDEX IF NOT EXISTS safety_reports_exchange_idx ON safety_reports(content_id,reporter_id) WHERE content_type='exchange'");
    await db.query('CREATE INDEX IF NOT EXISTS safety_review_actions_report_idx ON safety_review_actions(report_id, created_at)');
    await db.query('CREATE INDEX IF NOT EXISTS safety_review_notice_idx ON safety_review_actions(notice_id) WHERE notice_id IS NOT NULL');
  });
}

const failure = (status, message) => Object.assign(new Error(message), { status });
const personName = alias => `COALESCE(NULLIF(${alias}.display_name,''), NULLIF(TRIM(CONCAT_WS(' ',${alias}.first_name,${alias}.last_name)),''), 'Deleted account')`;

export async function listSafetyReports(status, page, reportId = null) {
  const result = await query(`SELECT r.id, r.reason, r.status, r.version, r.created_at AS "createdAt",
    r.content_type AS "contentType", r.content_id AS "contentId", r.content_snapshot AS "contentSnapshot",
    r.reviewed_at AS "reviewedAt", r.reporter_id AS "reporterId", r.reported_id AS "reportedId",
    ${personName('reporter')} AS "reporterName", ${personName('reported')} AS "reportedName",
    reported.status AS "accountStatus", reported.is_admin AS "reportedIsAdmin",
    (reported.status IN ('pending','verified') AND reported.is_admin IS FALSE
      AND reported.moderation_suspended_at IS NULL
      AND COALESCE(reported.email,'') NOT ILIKE '%@deleted.borrowhood.com') AS "canSuspend",
    (reported.status = 'suspended' AND reported.moderation_suspended_at IS NOT NULL
      AND COALESCE(reported.email,'') NOT ILIKE '%@deleted.borrowhood.com'
      AND EXISTS (SELECT 1 FROM safety_review_actions a WHERE a.report_id=r.id
        AND a.action='suspend' AND a.created_at=reported.moderation_suspended_at)) AS "canRestore",
    (SELECT COUNT(*)::int FROM safety_reports other WHERE other.reported_id=r.reported_id) AS "reportCount",
    (SELECT COUNT(*)::int FROM borrow_transactions b WHERE (b.borrower_id=r.reported_id OR b.lender_id=r.reported_id)
      AND b.status IN ('approved','paid','picked_up','return_pending')) AS "activeExchanges"
    FROM safety_reports r LEFT JOIN users reporter ON reporter.id=r.reporter_id
    LEFT JOIN users reported ON reported.id=r.reported_id
    WHERE ($1::text = 'all' OR r.status=$1) AND ($3::uuid IS NULL OR r.id=$3)
    ORDER BY r.created_at DESC, r.id DESC LIMIT 26 OFFSET $2`, [status, (page - 1) * 25, reportId]);
  const reports = result.rows.slice(0, 25);
  if (reports.length) {
    const history = await query(`SELECT a.report_id AS "reportId", a.action, a.note, a.created_at AS "createdAt",
      CASE WHEN a.automated THEN 'Borrowhood' ELSE ${personName('u')} END AS "adminName"
      FROM safety_review_actions a LEFT JOIN users u ON u.id=a.admin_id
      WHERE a.report_id=ANY($1::uuid[]) ORDER BY a.created_at DESC, a.id DESC`, [reports.map(r => r.id)]);
    for (const report of reports) report.history = history.rows.filter(a => a.reportId === report.id);
  }
  return { reports, page, hasMore: result.rows.length > 25 };
}

export async function isSafetyParticipant(adminId, { reporterId, reportedId, contentType, contentId }, db = { query }) {
  if ([reporterId, reportedId].includes(adminId)) return true;
  if (contentType !== 'exchange') return false;
  // A borrower can be both the reporter and the reported member when
  // disclosing damage. The lender still cannot decide that case.
  const participant = await db.query('SELECT 1 FROM borrow_transactions WHERE id=$1 AND (lender_id=$2 OR borrower_id=$2)',
    [contentId, adminId]);
  return participant.rows.length > 0;
}

// Called inside the reporting transaction with the post locked. Use the post's
// own text, never the supplied report reason, as evidence for the policy check.
export async function reviewFlaggedPost(db, type, id, item) {
  if (!['listing', 'request'].includes(type) || !prohibitedPost(item.title, item.content)) return;
  const reports = await db.query(`SELECT id, reporter_id FROM safety_reports
    WHERE content_type=$1 AND content_id=$2 AND reported_id=$3 AND reporter_id<>$3
      AND status='open' AND content_snapshot->>'title' IS NOT DISTINCT FROM $4
      AND content_snapshot->>'content' IS NOT DISTINCT FROM $5
    ORDER BY id FOR UPDATE`, [type, id, item.author, item.title, item.content]);
  if (new Set(reports.rows.map(r => r.reporter_id)).size < 2) return;

  const noticeId = await removeReportedContent(db, { content_type: type, content_id: id }, null);
  await db.query(`WITH reviewed AS (
      UPDATE safety_reports SET status='reviewed', version=version+1, reviewed_at=NOW()
      WHERE id=ANY($1::uuid[]) RETURNING id
    )
    INSERT INTO safety_review_actions(report_id, action, automated, note, notice_id)
    SELECT id, 'remove_content', true, 'Automatically removed after separate member reports and a prohibited content check.', $2
    FROM reviewed`, [reports.rows.map(r => r.id), noticeId]);
}

export async function reviewSafetyReport(adminId, reportId, { action, note, version }, checkDecision) {
  return withTransaction(async db => {
    const actor = await db.query(`SELECT id FROM users WHERE id=$1 AND is_admin IS TRUE
      AND status IN ('pending','verified') FOR SHARE`, [adminId]);
    if (!actor.rows.length) throw failure(403, 'Administrator access is required.');
    // Always lock post before report, in the same order as automatic review.
    const target = (await db.query('SELECT content_type, content_id FROM safety_reports WHERE id=$1', [reportId])).rows[0];
    if (target) await lockReportedPost(db, target.content_type, target.content_id);
    const report = (await db.query('SELECT * FROM safety_reports WHERE id=$1 FOR UPDATE', [reportId])).rows[0];
    if (!report) throw failure(404, 'Report not found.');
    if (await isSafetyParticipant(adminId, {
      reporterId: report.reporter_id, reportedId: report.reported_id,
      contentType: report.content_type, contentId: report.content_id,
    }, db)) throw failure(403, 'Another administrator must review your own dispute.');
    if (report.version !== version) throw failure(409, 'This report changed. Refresh it before making a decision.');
    if (checkDecision) await checkDecision(db, report);
    const noticeId = action === 'remove_content' ? await removeReportedContent(db, report, adminId) : null;
    if (['suspend','restore'].includes(action)) {
      const account = (await db.query('SELECT * FROM users WHERE id=$1 FOR UPDATE', [report.reported_id])).rows[0];
      if (!account || account.email?.toLowerCase().endsWith('@deleted.borrowhood.com')) throw failure(409, 'This account has been deleted.');
      if (account.id === adminId || account.is_admin) throw failure(403, 'Administrator accounts cannot be suspended here.');
      if (action === 'suspend') {
        if (!['pending','verified'].includes(account.status) || account.moderation_suspended_at) throw failure(409, 'This account cannot be suspended.');
        await db.query(`UPDATE users SET moderation_previous_status=status::text,
          moderation_suspended_at=NOW(), status='suspended',
          token_invalidated_at=GREATEST(token_invalidated_at, date_trunc('second', clock_timestamp()) + INTERVAL '1 second')
          WHERE id=$1`, [account.id]);
      } else {
        if (account.status !== 'suspended' || !account.moderation_suspended_at) throw failure(409, 'This account has no review suspension to restore.');
        // NOW() is shared by the suspension and audit insert in one transaction.
        // A later suspension, including one from Members, needs its own review.
        const suspension = await db.query(`SELECT 1 FROM safety_review_actions a JOIN users u ON u.id=$1
          WHERE a.report_id=$2 AND a.action='suspend' AND a.created_at=u.moderation_suspended_at`, [account.id, reportId]);
        if (!suspension.rows.length) throw failure(409, 'This report did not cause the current suspension.');
        // Never elevate an unverified account during restoration.
        await db.query(`UPDATE users SET status=$2::user_status,
          moderation_suspended_at=NULL, moderation_previous_status=NULL WHERE id=$1`,
        [account.id, account.is_verified && account.moderation_previous_status === 'verified' ? 'verified' : 'pending']);
      }
    }
    const status = action === 'reopen' ? 'open' : action === 'dismiss' ? 'dismissed' : 'reviewed';
    await db.query(`UPDATE safety_reports SET status=$2, version=version+1, reviewed_at=NOW() WHERE id=$1`, [reportId, status]);
    await db.query(`INSERT INTO safety_review_actions(report_id, admin_id, action, note, notice_id)
      VALUES($1,$2,$3,$4,$5)`, [reportId, adminId, action, note, noticeId]);
    return { ok: true, status, version: version + 1 };
  });
}
