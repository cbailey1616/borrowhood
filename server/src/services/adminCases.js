import { query } from '../utils/db.js';
import { managedPhoto } from './privatePhotos.js';
import { returnHelp, reviewReturnReport } from './returnRecovery.js';
import { isSafetyParticipant, listSafetyReports, reviewSafetyReport } from './safetyReview.js';

const fail = (status, message) => Object.assign(new Error(message), { status });
const changed = () => fail(409, 'This decision is no longer available. Refresh the dispute before reviewing it.');
const asText = value => typeof value === 'string' ? value : null;
// protectMediaResponses signs managed references for the current administrator.
const evidence = values => Array.isArray(values) ? values.filter(v => typeof v === 'string' && managedPhoto(v)) : [];

async function returnActions(r, queueStatus) {
  if (queueStatus === 'appeal') return ['overturn', 'uphold'];
  if (r.status === 'open') {
    return queueStatus === 'ready' && !r.resolved_at && !r.actual_return_at && r.borrower_id
      ? ['confirm', 'dismiss'] : ['dismiss'];
  }
  if (r.status !== 'confirmed' || !r.borrower_id) return [];
  if (r.restriction?.state === 'review' && r.confirmed_owners >= 3) {
    const appeals = await query("SELECT 1 FROM return_reports WHERE borrower_id=$1 AND appeal_status='pending' LIMIT 1", [r.borrower_id]);
    if (!appeals.rows.length) return ['ban'];
  }
  if (r.restriction?.state === 'hold' && new Date(r.restriction.until_at) <= new Date()) {
    const unresolved = await query(`SELECT 1 FROM return_reports
      WHERE borrower_id=$1 AND status IN ('open','confirmed') AND resolved_at IS NULL LIMIT 1`, [r.borrower_id]);
    if (!unresolved.rows.length) return ['restore'];
  }
  return [];
}

async function returnCase(adminId, id) {
  const [r] = (await returnHelp(adminId, true, 1, null, id)).reports;
  if (!r) throw fail(404, 'Dispute not found.');
  const selfCase = [r.owner_id, r.borrower_id].includes(adminId);
  const waiting = !r.resolved_at && !r.response && new Date(r.response_due_at) > new Date();
  const queueStatus = r.appeal_status === 'pending' ? 'appeal' : r.status !== 'open' ? 'reviewed' : waiting ? 'waiting' : 'ready';
  return {
    id: r.id, source: 'return', issue: 'non_return', status: r.status, queueStatus, version: r.version, selfCase,
    title: r.title || 'Borrowed item', reason: 'Item wasn’t returned', detail: r.detail, createdAt: r.created_at,
    reporterId: r.owner_id, reporterName: r.owner_name, reporterRole: 'owner',
    reportedId: r.borrower_id, reportedName: r.borrower_name, photos: evidence(r.photos),
    exchangeStatus: r.exchange_status, pickupAt: r.actual_pickup_at, dueDate: r.due_date,
    returnedAt: r.actual_return_at, resolvedAt: r.resolved_at,
    response: r.response, responseAt: r.response_at, responseDueAt: r.response_due_at,
    appeal: r.appeal, appealStatus: r.appeal_status, confirmedOwners: r.confirmed_owners,
    restriction: r.restriction && { state: r.restriction.state, untilAt: r.restriction.until_at },
    actions: selfCase ? [] : await returnActions(r, queueStatus), noteVisibility: 'participants',
    history: r.history.reverse().map(a => ({ action: a.action, note: a.note, createdAt: a.created_at })),
  };
}

// Lock the same target during removal so concurrent reports cannot both
// record a successful removal, even if their report versions differ.
const removable = new Map([
  ['listing', "SELECT 1 FROM listings WHERE id=$1 AND status<>'deleted' AND moderation_removed_at IS NULL"],
  ['request', 'SELECT 1 FROM item_requests WHERE id=$1 AND moderation_removed_at IS NULL'],
  ['discussion', 'SELECT 1 FROM listing_discussions WHERE id=$1 AND is_hidden=false'],
  ['message', 'SELECT 1 FROM messages WHERE id=$1 AND deleted_at IS NULL'],
  ['community_message', 'SELECT 1 FROM community_chat_messages WHERE id=$1 AND deleted_at IS NULL'],
]);
async function canRemove(type, id, db) {
  const sql = removable.get(type);
  if (!sql || !id) return false;
  const result = db ? await db.query(sql + ' FOR UPDATE', [id]) : await query(sql, [id]);
  return result.rows.length > 0;
}

async function safetyActions(r) {
  const actions = [];
  if (r.status === 'open') {
    actions.push('dismiss');
    if (!r.history.some(a => a.action === 'remove_content') && await canRemove(r.contentType, r.contentId)) {
      actions.push('remove_content');
    }
    if (r.canSuspend) actions.push('suspend');
  } else if (['dismissed', 'reviewed'].includes(r.status)) {
    actions.push('reopen');
  }
  if (r.canRestore && !r.reportedIsAdmin) actions.push('restore');
  return actions;
}

async function safetyCase(adminId, id) {
  const [r] = (await listSafetyReports('all', 1, id)).reports;
  if (!r) throw fail(404, 'Dispute not found.');
  const snapshot = r.contentSnapshot || {};
  const damage = r.contentType === 'exchange';
  const selfCase = await isSafetyParticipant(adminId, r);
  return {
    id: r.id, source: 'safety', issue: damage ? 'damage' : 'other', status: r.status,
    queueStatus: r.status === 'open' ? 'ready' : 'reviewed', version: r.version, selfCase,
    title: asText(snapshot.title) || (damage ? 'Item damage report' : 'Safety report'),
    reason: r.reason, detail: asText(snapshot.content), createdAt: r.createdAt, reviewedAt: r.reviewedAt,
    reporterId: r.reporterId, reporterName: r.reporterName, reporterRole: damage ? asText(snapshot.reporterRole) : null,
    reportedId: r.reportedId, reportedName: r.reportedName, photos: evidence(snapshot.photos),
    contentType: r.contentType, pickupAt: damage ? asText(snapshot.pickupAt) : null,
    dueDate: damage ? asText(snapshot.dueDate) : null, accountStatus: r.accountStatus,
    reportedIsAdmin: !!r.reportedIsAdmin, activeExchanges: r.activeExchanges, reportCount: r.reportCount,
    actions: selfCase ? [] : await safetyActions(r), noteVisibility: 'admins',
    history: r.history.map(({ action, note, createdAt, adminName }) => ({ action, note, createdAt, adminName })),
  };
}

export function getAdminCase(adminId, source, id) {
  return source === 'return' ? returnCase(adminId, id) : safetyCase(adminId, id);
}

export async function reviewAdminCase(adminId, source, id, body) {
  const { action, version, note } = body || {};
  const actions = source === 'return'
    ? ['confirm', 'dismiss', 'overturn', 'uphold', 'ban', 'restore']
    : ['dismiss', 'reopen', 'remove_content', 'suspend', 'restore'];
  const minimum = source === 'return' ? 10 : 3;
  if (!actions.includes(action) || !Number.isSafeInteger(version) || version < 0 || version >= 2147483647
    || Object.keys(body).some(key => !['action', 'version', 'note'].includes(key))) {
    throw fail(400, 'Choose a valid decision and dispute version.');
  }
  if (typeof note !== 'string' || note.includes('\0') || note.trim().length > 2000 || Array.from(note.trim()).length < minimum) {
    throw fail(400, `Add a note of ${minimum}–2,000 characters.`);
  }
  const current = await getAdminCase(adminId, source, id);
  if (current.selfCase) throw fail(403, 'Another administrator must review your own dispute.');
  if (current.version !== version || !current.actions.includes(action)) throw changed();
  if (source === 'return') {
    await reviewReturnReport(id, adminId, action, note.trim(), version);
  } else {
    await reviewSafetyReport(adminId, id, { action, note: note.trim(), version }, async (db, report) => {
      if (action === 'remove_content' && !await canRemove(report.content_type, report.content_id, db)) throw changed();
    });
  }
  return { ok: true };
}
