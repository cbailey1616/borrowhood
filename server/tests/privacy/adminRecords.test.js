import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const state = vi.hoisted(() => ({}));
vi.mock('../../src/utils/db.js', () => ({ query: (...args) => state.db.query(...args), withTransaction: fn => state.db.transaction(fn) }));
import { getAdminRecords } from '../../src/services/adminRecords.js';
import { ensureProjectSchema } from '../../src/services/projects.js';

const staff = randomUUID(), owner = randomUUID();
const records = (section, args) => getAdminRecords(section, args, staff);
const find = async (section, filter, q) => (await records(section, { filter, q })).items;

beforeAll(async () => {
  state.db = new PGlite();
  await state.db.exec(await readFile(new URL('../helpers/launch-schema.sql', import.meta.url), 'utf8'));
  await state.db.exec(`
    ALTER TABLE users ADD COLUMN created_at TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE communities ADD COLUMN created_at TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE borrow_transactions ADD COLUMN requested_end_date DATE,
      ADD COLUMN actual_pickup_at TIMESTAMPTZ, ADD COLUMN actual_return_at TIMESTAMPTZ;
    CREATE TABLE safety_reports(id UUID PRIMARY KEY DEFAULT gen_random_uuid(), status TEXT, content_type TEXT,
      content_snapshot JSONB, reason TEXT, created_at TIMESTAMPTZ DEFAULT NOW());
    CREATE TABLE safety_review_actions(report_id UUID REFERENCES safety_reports(id), notice_id UUID);
    CREATE TABLE return_reports(id UUID PRIMARY KEY DEFAULT gen_random_uuid(), status TEXT, detail TEXT,
      resolved_at TIMESTAMPTZ, appeal_status TEXT, response TEXT, response_due_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW());`);
  await ensureProjectSchema();
}, 20000);
beforeEach(async () => {
  await state.db.exec('TRUNCATE users, communities, community_memberships, user_blocks, borrow_transactions, safety_reports, return_reports CASCADE');
  await state.db.query(`INSERT INTO users(id, email, display_name, is_admin, push_token)
    VALUES ($1,'staff@example.test','Staff',true,'push-token'),($2,'owner@example.test','Neighbor',false,'other-token')`, [staff, owner]);
});
afterAll(async () => state.db?.close());

it('validates sections, filters, pages and searches before issuing SQL', async () => {
  for (const section of ['__proto__', 'constructor', 'users', ['members']]) {
    await expect(records(section)).rejects.toMatchObject({ status: 400 });
  }
  for (const args of [{ page: '10.5' }, { page: 0 }, { page: ['1'] }, { page: 100000 },
    { q: ['search'] }, { q: 'x'.repeat(101) }, { q: 'x\0' }, { filter: 'toString' }, { filter: 'open' }]) {
    await expect(records('members', args)).rejects.toMatchObject({ status: 400 });
  }
});

it('paginates ties consistently, excludes deleted accounts and searches only displayed names or IDs', async () => {
  await state.db.exec(`INSERT INTO users(id, first_name, last_name, is_verified)
      SELECT gen_random_uuid(), 'Pat', 'SecretSurname', false FROM generate_series(1,25);
    INSERT INTO users(id, email, status, is_verified) SELECT id, 'deleted_' || id || '@deleted.borrowhood.com',
      'suspended', false FROM (SELECT gen_random_uuid() AS id) tombstone;`);
  const first = await records('members');
  const second = await records('members', { page: '2' });
  expect(first).toMatchObject({ page: 1, hasMore: true, pageSize: 25 });
  expect(second).toMatchObject({ page: 2, hasMore: false });
  expect(new Set([...first.items, ...second.items].map(item => item.id)).size).toBe(27);
  expect(await find('members', 'unverified', 'Pat S')).toHaveLength(25);
  expect(await find('members', 'verified', staff.slice(0, 12))).toEqual([{
    id: staff, name: 'Staff', admin: true, verified: true, status: 'verified', createdAt: expect.any(Date),
  }]);
  for (const q of ['SecretSurname', 'example.test', 'token', '%', '_', "' OR TRUE --"]) {
    expect(await find('members', 'all', q)).toEqual([]);
  }
});

it('counts neighborhood memberships without exposing members or geographic data', async () => {
  await state.db.query("INSERT INTO communities(id,name) VALUES ($1,'Maplewood')", [owner]);
  await state.db.query('INSERT INTO community_memberships(community_id,user_id) VALUES ($1,$2)', [owner, staff]);
  expect(await find('neighborhoods', 'active', 'MAPLE')).toEqual([{
    id: owner, name: 'Maplewood', members: 1, active: true, createdAt: expect.any(Date),
  }]);
  expect(await find('neighborhoods', 'inactive')).toEqual([]);
});

it('hides drafts, limits searchable titles to eligible Town posts, and applies the same policy to exchanges', async () => {
  await state.db.query(`INSERT INTO listings(owner_id,title,visibility,status,privacy_version) VALUES
    ($1,'Visible Saw','town','active',1), ($1,'Hidden Ladder','neighborhood','active',1),
    ($1,'Hidden Private','private','active',1), ($1,'Hidden Old','town','active',0),
    ($1,'Hidden Draft','town','paused',1), ($1,'Hidden Deleted','town','deleted',1)`, [owner]);
  await state.db.exec("INSERT INTO borrow_transactions(listing_id,status) SELECT id,'pending' FROM listings");
  expect(await find('listings', 'active')).toHaveLength(2);
  expect(await find('listings', 'available', 'saw')).toHaveLength(1);
  expect(await find('listings', 'paused')).toMatchObject([{ title: null }]);
  expect(await find('listings', 'deleted')).toMatchObject([{ title: null }]);
  for (const section of ['listings', 'exchanges']) {
    expect(await find(section, 'all', 'hidden')).toEqual([]);
    expect((await find(section)).map(row => row.title).filter(Boolean)).toEqual(['Visible Saw']);
    expect((await getAdminRecords(section)).items.every(row => row.title === null)).toBe(true);
  }
  await state.db.query("UPDATE users SET city = 'Elsewhere' WHERE id = $1", [staff]);
  expect(await find('listings', 'all', 'saw')).toEqual([]);
  await state.db.query("UPDATE users SET city = 'Test Town', is_verified = false WHERE id = $1", [staff]);
  expect(await find('listings', 'all', 'saw')).toEqual([]);
  await state.db.query('UPDATE users SET is_verified = true WHERE id = $1', [staff]);
  await state.db.query('INSERT INTO user_blocks VALUES ($1,$2)', [owner, staff]);
  expect(await find('exchanges', 'pending', 'saw')).toEqual([]);
  expect(await find('listings', 'all', 'saw')).toEqual([]);
});

it('uses active request expiry and hides restricted or closed Wanted post titles from search', async () => {
  await state.db.query(`INSERT INTO item_requests(user_id,title,visibility,status,expires_at) VALUES
    ($1,'Visible Rake','town','open',NOW() + INTERVAL '2 days'),
    ($1,'Hidden Expired','town','open',NOW() - INTERVAL '2 days'),
    ($1,'Hidden Local','neighborhood','open',NULL), ($1,'Hidden Closed','town','closed',NULL)`, [owner]);
  expect(await find('requests', 'all', 'hidden')).toEqual([]);
  expect(await find('requests', 'open')).toHaveLength(2);
  expect(await find('requests', 'open', 'rake')).toMatchObject([{ title: 'Visible Rake', status: 'open' }]);
  expect(await find('requests', 'expired')).toMatchObject([{ title: null, status: 'expired' }]);
  expect(await find('requests', 'closed')).toMatchObject([{ title: null, status: 'closed' }]);
});

it('classifies overdue loans separately from uncollected, returned, future and non-loan exchanges', async () => {
  await state.db.query("INSERT INTO listings(id,owner_id,listing_type) VALUES($1,$1,'lend'), ($2,$1,'giveaway')", [owner, staff]);
  await state.db.query(`INSERT INTO borrow_transactions(listing_id,status,requested_end_date,actual_pickup_at,actual_return_at)
    VALUES ($1,'picked_up',CURRENT_DATE-1,NOW(),NULL), ($1,'pending',CURRENT_DATE-1,NULL,NULL),
      ($1,'picked_up',CURRENT_DATE+1,NOW(),NULL), ($1,'returned',CURRENT_DATE-1,NOW(),NOW()),
      ($1,'return_pending',CURRENT_DATE-1,NOW(),NOW()), ($2,'picked_up',CURRENT_DATE-1,NOW(),NULL)`, [owner, staff]);
  expect(await find('exchanges', 'overdue')).toMatchObject([{ overdue: true, status: 'picked_up', dueDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }]);
  expect(await find('exchanges', 'in_progress')).toHaveLength(4);
  expect(await find('exchanges', 'completed')).toMatchObject([{ overdue: false, status: 'returned' }]);
});

it('summarizes plans by catalog template, never by private plan names or checklist text', async () => {
  await state.db.query(`INSERT INTO borrow_projects(id,user_id,template_id,name) VALUES
    ($1,$1,'camp','Private outing'), ($2,$1,'custom','Private custom')`, [owner, staff]);
  await state.db.query('INSERT INTO borrow_transactions(id) VALUES($1)', [owner]);
  await state.db.query(`INSERT INTO borrow_project_items(project_id,label,icon,terms,owned,transaction_id) VALUES
    ($1,'Secret tent','a','[]',true,NULL), ($1,'Secret stove','b','[]',false,$1)`, [owner]);
  expect(await find('ideas', 'linked', 'camping')).toEqual([{
    id: owner, createdAt: expect.any(Date), items: 2, linked: 1, owned: 1, template: 'Camping trip',
  }]);
  expect(await find('ideas', 'unlinked')).toMatchObject([{ template: 'Custom plan', items: 0 }]);
  expect(await find('ideas', 'all', 'private')).toEqual([]);
});

it('finds the safety decisions by exact review email reference without exposing notice IDs', async () => {
  const notice = randomUUID();
  await state.db.exec("INSERT INTO safety_reports(status,content_type) VALUES ('reviewed','listing'),('reviewed','listing')");
  await state.db.query('INSERT INTO safety_review_actions SELECT id, $1 FROM safety_reports', [notice]);
  const results = await find('reports', 'all', 'Borrowhood notice ' + notice);
  expect(results).toHaveLength(2);
  expect(JSON.stringify(results)).not.toContain(notice);
  expect(await find('reports', 'all', notice)).toEqual(results);
  expect(await find('reports', 'all', notice.slice(0, 20))).toEqual([]);
  expect(await find('reports', 'pending', notice)).toEqual([]);
});

it('prioritizes appeals and exposes report status without notes, reasons or evidence', async () => {
  await state.db.exec(`INSERT INTO safety_reports(status,content_type,content_snapshot,reason) VALUES
      ('open','exchange','{"title":"Secret item"}','Secret damage'), ('reviewed','message','{}','Secret abuse');
    INSERT INTO return_reports(status,appeal_status,detail,response_due_at) VALUES
      ('confirmed','pending','Secret appeal',NOW()), ('open',NULL,'Secret return',NOW()+INTERVAL '1 day');`);
  const pending = await find('reports', 'pending');
  expect(pending.map(r => r.queueStatus)).toEqual(['appeal', 'ready', 'waiting']);
  expect((await find('reports', 'open')).map(r => r.queueStatus)).toEqual(['ready', 'waiting']);
  expect(JSON.stringify(pending)).not.toContain('Secret');
  expect(await find('reports', 'ready', 'damage')).toMatchObject([{ source: 'safety', issue: 'damage' }]);
  expect(await find('reports', 'pending', 'Item not returned')).toHaveLength(2);
  expect(await find('reports', 'all', 'Safety report')).toHaveLength(1);
  expect(await find('reports', 'reviewed')).toMatchObject([{ status: 'reviewed', issue: 'other' }]);
  expect(await find('reports', 'all', 'secret')).toEqual([]);
});
