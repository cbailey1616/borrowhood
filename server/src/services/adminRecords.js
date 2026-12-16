import { withTransaction } from '../utils/db.js';
import { requestActiveSql } from '../utils/requestState.js';
import { listingAccessSql, requestAccessSql } from '../utils/sharingPolicy.js';
import { PROJECTS } from '../data/projects.js';

const pageSize = 25;
const templateNames = JSON.stringify(Object.fromEntries(PROJECTS.map(({ id, name }) => [id, name])));
const activeListing = "l.status = 'active'";

// Monitoring does not grant post access. Keep titles out of both the results
// and search predicates unless they are current Town posts the viewer can see.
const town = alias => `'town' = ANY(string_to_array(${alias}.visibility::text, ','))
  AND NOT ('private' = ANY(string_to_array(${alias}.visibility::text, ',')))`;
const listingTitle = `CASE WHEN ${activeListing} AND l.privacy_version = 1 AND ${town('l')}
  AND ${listingAccessSql('l', '$1', { discovery: true })} THEN l.title END`;
const requestTitle = `CASE WHEN ${requestActiveSql('r')} AND ${town('r')}
  AND ${requestAccessSql('r', '$1')} THEN r.title END`;

// Use the same queue states as adminReports without selecting any evidence,
// parties, reasons, free text, or message snapshots.
const reportRows = `SELECT id, created_at, 'return' AS source, 'non_return' AS issue, status,
    response_due_at, CASE WHEN appeal_status = 'pending' THEN 'appeal'
      WHEN status = 'open' AND resolved_at IS NULL AND response IS NULL AND response_due_at > NOW() THEN 'waiting'
      WHEN status = 'open' THEN 'ready' ELSE 'reviewed' END AS queue_status
  FROM return_reports
  UNION ALL
  SELECT id, created_at, 'safety', CASE WHEN content_type = 'exchange' THEN 'damage' ELSE 'other' END,
    status, NULL::timestamptz, CASE WHEN status = 'open' THEN 'ready' ELSE 'reviewed' END
  FROM safety_reports`;

const linked = `EXISTS (SELECT 1 FROM borrow_project_items i WHERE i.project_id = p.id AND i.transaction_id IS NOT NULL)`;
const overdue = `t.status::text IN ('picked_up', 'return_pending', 'account_deleted')
  AND t.actual_pickup_at IS NOT NULL AND t.actual_return_at IS NULL
  AND t.requested_end_date < (NOW() AT TIME ZONE 'UTC')::date
  AND EXISTS (SELECT 1 FROM listings l WHERE l.id = t.listing_id
    AND COALESCE(l.listing_type, 'lend') NOT IN ('sell', 'giveaway'))`;

// Each section has a closed set of SQL fragments. Project the display fields
// separately so searches can only use values that are actually returned.
const sections = {
  members: {
    from: 'users u', alias: 'u', search: 'name',
    scope: "u.email IS DISTINCT FROM ('deleted_' || u.id || '@deleted.borrowhood.com')",
    fields: `COALESCE(NULLIF(TRIM(u.display_name), ''),
      NULLIF(TRIM(CONCAT_WS(' ', u.first_name, LEFT(u.last_name, 1))), ''), 'Member') AS name,
      u.status, u.is_verified IS TRUE AS verified, u.is_admin IS TRUE AS admin`,
    filters: { verified: 'u.is_verified IS TRUE', unverified: 'u.is_verified IS NOT TRUE', suspended: "u.status = 'suspended'" },
  },
  neighborhoods: {
    from: 'communities c', alias: 'c', search: 'name',
    fields: `c.name, c.is_active IS TRUE AS active,
      (SELECT COUNT(*)::int FROM community_memberships m WHERE m.community_id = c.id) AS members`,
    filters: { active: 'c.is_active IS TRUE', inactive: 'c.is_active IS NOT TRUE' },
  },
  listings: {
    from: 'listings l', alias: 'l', search: 'title', viewer: true,
    scope: "l.privacy_version = 1 AND NOT ('private' = ANY(string_to_array(l.visibility::text, ',')))",
    fields: `${listingTitle} AS title, COALESCE(l.listing_type, 'lend') AS type,
      l.status, (l.status = 'active' AND l.is_available IS TRUE) AS available`,
    filters: {
      active: activeListing, available: `${activeListing} AND l.is_available`,
      paused: "l.status = 'paused'", deleted: "l.status = 'deleted'",
    },
  },
  requests: {
    from: 'item_requests r', alias: 'r', search: 'title', viewer: true,
    fields: `${requestTitle} AS title, COALESCE(r.type, 'item') AS type,
      CASE WHEN r.status = 'open' AND NOT ${requestActiveSql('r')} THEN 'expired' ELSE r.status::text END AS status`,
    filters: {
      open: requestActiveSql('r'), expired: `r.status = 'open' AND NOT ${requestActiveSql('r')}`,
      fulfilled: "r.status = 'fulfilled'", closed: "r.status = 'closed'",
    },
  },
  exchanges: {
    from: 'borrow_transactions t', alias: 't', search: 'title', viewer: true,
    fields: `(SELECT ${listingTitle} FROM listings l WHERE l.id = t.listing_id) AS title, t.status,
      t.requested_end_date::text AS "dueDate", COALESCE((${overdue}), false) AS overdue`,
    filters: {
      pending: "t.status = 'pending'", approved: "t.status IN ('approved','paid')",
      in_progress: "t.status IN ('approved','paid','picked_up','return_pending')",
      picked_up: "t.status = 'picked_up'", return_pending: "t.status = 'return_pending'",
      overdue, completed: "t.status IN ('returned','completed')", cancelled: "t.status = 'cancelled'",
    },
  },
  reports: {
    from: `(${reportRows}) r`, alias: 'r', search: `CONCAT_WS(' ', source, issue, status, "queueStatus",
      CASE issue WHEN 'non_return' THEN 'item not returned missing non-return'
        WHEN 'damage' THEN 'item damage' ELSE 'safety report' END)`,
    fields: `r.source, r.issue, r.status, r.queue_status AS "queueStatus", r.response_due_at AS "responseDueAt"`,
    filters: {
      pending: "r.queue_status <> 'reviewed'", open: "r.queue_status IN ('ready','waiting')",
      ready: "r.queue_status = 'ready'",
      waiting: "r.queue_status = 'waiting'", appeal: "r.queue_status = 'appeal'", reviewed: "r.queue_status = 'reviewed'",
    },
    priority: `CASE "queueStatus" WHEN 'appeal' THEN 0 WHEN 'ready' THEN 1 WHEN 'waiting' THEN 2 ELSE 3 END,
      CASE WHEN "queueStatus"='waiting' THEN "responseDueAt"
        WHEN "queueStatus" IN ('appeal','ready') THEN "createdAt" END ASC NULLS LAST,`,
  },
  ideas: {
    from: 'borrow_projects p', alias: 'p', search: 'template',
    fields: `COALESCE($1::jsonb ->> p.template_id, 'Custom plan') AS template,
      (SELECT COUNT(*)::int FROM borrow_project_items i WHERE i.project_id = p.id) AS items,
      (SELECT COUNT(*)::int FROM borrow_project_items i WHERE i.project_id = p.id AND i.owned) AS owned,
      (SELECT COUNT(*)::int FROM borrow_project_items i WHERE i.project_id = p.id AND i.transaction_id IS NOT NULL) AS linked`,
    filters: { linked, unlinked: `NOT ${linked}` },
  },
};

export async function getAdminRecords(section, { page = 1, q = '', filter = 'all' } = {}, viewerId = null) {
  if (typeof section !== 'string' || !Object.hasOwn(sections, section)) {
    throw Object.assign(new Error('Unknown dashboard section.'), { status: 400 });
  }
  const spec = sections[section];
  if (!['number', 'string'].includes(typeof page) || !/^[1-9]\d{0,4}$/.test(String(page)) ||
      typeof q !== 'string' || q.length > 100 || q.includes('\0') ||
      typeof filter !== 'string' || (filter !== 'all' && !Object.hasOwn(spec.filters, filter))) {
    throw Object.assign(new Error('Invalid dashboard filters.'), { status: 400 });
  }

  const params = spec.viewer ? [viewerId] : section === 'ideas' ? [templateNames] : [];
  const predicates = [spec.scope, filter !== 'all' && spec.filters[filter]].filter(Boolean);
  const search = q.trim().toLowerCase();
  // STRPOS treats '%' and '_' literally. Only request values are parameters.
  if (search) params.push(search);
  let match = search ? `WHERE STRPOS(id::text, $${params.length}) > 0
    OR STRPOS(LOWER(${spec.search}), $${params.length}) > 0` : '';
  // Accept the exact reference from a review email without exposing private
  // notification IDs in the dashboard or making them searchable by prefix.
  const reference = section === 'reports' && search.match(/^(?:borrowhood notice )?([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/);
  if (reference) {
    params.push(reference[1]);
    match += ` OR (source='safety' AND id IN (
      SELECT report_id FROM safety_review_actions WHERE notice_id=$${params.length}::uuid))`;
  }
  params.push((Number(page) - 1) * pageSize);
  const sql = `SELECT * FROM (
      SELECT ${spec.alias}.id, ${spec.alias}.created_at AS "createdAt", ${spec.fields}
      FROM ${spec.from}
      ${predicates.length ? `WHERE ${predicates.join(' AND ')}` : ''}
    ) records
    ${match}
    ORDER BY ${spec.priority || ''} "createdAt" DESC, id DESC${section === 'reports' ? ', source' : ''}
    LIMIT ${pageSize + 1} OFFSET $${params.length}`;
  const { rows } = await withTransaction(async db => {
    await db.query('SET TRANSACTION READ ONLY');
    await db.query("SET LOCAL statement_timeout = '5s'");
    return db.query(sql, params);
  });
  return { items: rows.slice(0, pageSize), page: Number(page), hasMore: rows.length > pageSize, pageSize };
}
