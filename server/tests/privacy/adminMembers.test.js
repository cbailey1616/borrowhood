import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const state = vi.hoisted(() => ({}));
vi.mock('../../src/utils/db.js', () => ({
  query: (...args) => state.db.query(...args),
  withTransaction: fn => state.db.transaction(fn),
}));
import adminSession, { ensureAdminSessionSchema } from '../../src/routes/adminSession.js';
import { authenticate } from '../../src/middleware/auth.js';
import { ensureSafetyReviewSchema, reviewSafetyReport } from '../../src/services/safetyReview.js';
import { ensureAdminMemberSchema } from '../../src/services/adminMembers.js';
import members from '../../src/routes/adminMembers.js';

const staff = randomUUID(), otherStaff = randomUUID(), target = randomUUID();
const base = '/api/admin/dashboard/members';
const app = express();
app.use(express.json());
app.use('/api/admin/dashboard', adminSession);
app.use(base, members);
app.get('/me', authenticate, (_req, res) => res.sendStatus(200));
const cookie = 's'.repeat(43);
const headers = {
  Host: 'ops.example.test', Origin: 'http://ops.example.test',
  'X-Borrowhood-Admin': '1', Cookie: '__Secure-borrowhood-admin=' + cookie,
};
const note = 'Reviewed the evidence and account history.';
const read = (id = target) => request(app).get(base + '/' + id).set(headers);
const version = async () => (await read().expect(200)).body.version;
const review = (action, version, id = target, overrides = {}) => request(app).post(base + '/' + id + '/review')
  .set(headers).send({ version, action, note, ...overrides });
const mobile = () => {
  const token = jwt.sign({ userId: target }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return () => request(app).get('/me').set('Authorization', 'Bearer ' + token);
};
const query = async (sql, params = []) => (await state.db.query(sql, params)).rows;

beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', 'member-test-key');
  state.db = new PGlite();
  await state.db.exec(`CREATE TYPE user_status AS ENUM ('pending','verified','suspended');
    CREATE TABLE users(id UUID PRIMARY KEY, email TEXT, first_name TEXT, last_name TEXT, display_name TEXT,
      status user_status DEFAULT 'pending', is_admin BOOLEAN DEFAULT false, is_verified BOOLEAN DEFAULT false,
      token_invalidated_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW(), push_token TEXT, password_hash TEXT DEFAULT 'hidden');
    CREATE TABLE safety_reports(id UUID PRIMARY KEY DEFAULT gen_random_uuid(), reporter_id UUID REFERENCES users(id),
      reported_id UUID REFERENCES users(id), reason TEXT, created_at TIMESTAMPTZ DEFAULT NOW());
    CREATE TABLE return_reports(id UUID PRIMARY KEY DEFAULT gen_random_uuid(), borrower_id UUID,
      status TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), detail TEXT);
    CREATE TABLE borrow_transactions(borrower_id UUID, lender_id UUID, status TEXT);`);
  await ensureAdminSessionSchema();
  await ensureSafetyReviewSchema();
  await ensureAdminMemberSchema();
  await ensureAdminMemberSchema();
}, 20000);
beforeEach(async () => {
  await state.db.exec('TRUNCATE users, return_reports, borrow_transactions CASCADE');
  await query(`INSERT INTO users(id, first_name, last_name, is_admin, email) VALUES
    ($1,'Staff','Secret',true,'staff@example.test'),($2,'Pat','Sensitive',false,'private@example.test'),
    ($3,'Other','Staff',true,'second@example.test')`, [staff, target, otherStaff]);
  await query(`INSERT INTO admin_sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+interval '1 hour')`,
    [createHash('sha256').update(cookie).digest('hex'), staff]);
});
afterAll(async () => { await state.db?.close(); vi.unstubAllEnvs(); });

it('guards both routes with a live admin session, origin and custom header', async () => {
  const v = await version();
  await read().unset('Cookie').expect(401);
  await review('suspend', v).unset('Origin').expect(403);
  await review('suspend', v).set('Origin', 'https://other.example.test').expect(403);
  await review('suspend', v).unset('X-Borrowhood-Admin').expect(403);
  await query('UPDATE users SET is_admin=false WHERE id=$1', [staff]);
  await read().expect(401);
  await review('suspend', v).expect(401);
  expect(await query('SELECT * FROM admin_member_actions')).toHaveLength(0);
});

it('returns only member context and bounded case links without evidence or account secrets', async () => {
  await query(`INSERT INTO borrow_transactions(borrower_id,lender_id,status) VALUES
    ($1,$2,'approved'),($2,$1,'picked_up'),($1,$2,'completed'),($2,$2,'approved')`, [target, otherStaff]);
  await query(`INSERT INTO safety_reports(reported_id,reason,content_type)
    VALUES($1,'Private evidence','exchange'),($2,'Unrelated','message')`, [target, otherStaff]);
  await query(`INSERT INTO return_reports(borrower_id,status,detail,created_at)
    SELECT $1, 'open','Confidential detail', NOW()-interval '1 day' FROM generate_series(1,13)`, [target]);
  const result = await read().expect('Cache-Control', /no-store/).expect(200);
  expect(result.body).toMatchObject({ id: target, name: 'Pat S', status: 'pending', verified: false,
    admin: false, activeExchanges: 2, reportCount: 14, actions: ['note','sign_out','suspend'], history: [] });
  expect(result.body.reports).toHaveLength(10);
  expect(result.body.reports[0]).toMatchObject({ source: 'safety', issue: 'damage' });
  expect(result.body.reports[1]).toMatchObject({ source: 'return', issue: 'non_return' });
  expect(result.text).not.toMatch(/Sensitive|Private|Confidential|Unrelated|email|password|token|revoked|suspended|previous/i);
});

it('records a private note without changing the member, and blocks stale decisions across notes and mobile actions', async () => {
  const original = await version();
  await query("UPDATE users SET push_token='routine' WHERE id=$1", [target]);
  expect(await version()).toBe(original);
  await review('note', original, target, { note: '  ' + note + ' ', adminId: otherStaff }).expect(200);
  const { body } = await read();
  expect(body.version).not.toBe(original);
  expect(body.history).toMatchObject([{ action: 'note', note, adminName: 'Staff S' }]);
  expect(await query('SELECT token_invalidated_at FROM users WHERE id=$1',[target])).toEqual([{token_invalidated_at:null}]);
  await review('suspend', original).expect(409);
  const [report] = await query(`INSERT INTO safety_reports(reported_id, reporter_id, reason)
    VALUES($1,$2,'Safety') RETURNING id`, [target, otherStaff]);
  await reviewSafetyReport(staff, report.id, { action: 'suspend', note, version: 0 });
  await review('restore', body.version).expect(409);
  const changed = (await read()).body;
  expect(changed.actions).toEqual(['note']);
  expect(changed.suspensionReportId).toBe(report.id);
  expect(changed.history[0]).toMatchObject({ action: 'suspend', note, adminName: 'Staff S' });
  await review('restore', changed.version).expect(409);
  await reviewSafetyReport(staff, report.id, { action: 'restore', note, version: 1 });
  expect((await read()).body).toMatchObject({ status: 'pending', suspensionReportId: null });
});

it('signs out same-second mobile sessions without suspending or changing identity', async () => {
  const existing = mobile();
  await existing().expect(200);
  const v = await version();
  await review('sign_out', v).expect(200, { ok: true, status: 'pending' });
  await existing().expect(401);
  await review('sign_out', v).expect(409);
  expect((await read()).body).toMatchObject({ status: 'pending', verified: false, history: [{ action: 'sign_out' }] });
});

it('accepts only one submission of a concurrent note and does not block account deletion', async () => {
  const v = await version();
  const results = await Promise.all([review('note', v), review('note', v)]);
  expect(results.map(r => r.status).sort()).toEqual([200, 409]);
  expect((await read()).body.history).toHaveLength(1);
  await query('DELETE FROM users WHERE id=$1', [target]);
  await read().expect(404);
  await query('DELETE FROM users WHERE id=$1', [staff]);
  expect(await query('SELECT action, member_id, admin_id FROM admin_member_actions'))
    .toEqual([{ action: 'note', member_id: null, admin_id: null }]);
});

it('suspends, invalidates old sessions and restores only the prior eligible level', async () => {
  const existing = mobile();
  await query("UPDATE users SET is_verified=true, status='verified' WHERE id=$1", [target]);
  await review('suspend', await version()).expect(200, { ok: true, status: 'suspended' });
  await existing().expect(403);
  expect((await read()).body.actions).toEqual(['note', 'restore']);
  await review('restore', await version()).expect(200, { ok: true, status: 'verified' });
  await existing().expect(401);
  await review('suspend', await version()).expect(200);
  const suspended = await version();
  await query('UPDATE users SET is_verified=false WHERE id=$1', [target]);
  await review('restore', suspended).expect(409);
  await review('restore', await version()).expect(200, { ok: true, status: 'pending' });
  expect((await read()).body.verified).toBe(false);
});

it('cannot change protected or deleted accounts, restore unrelated suspensions, or inject an actor', async () => {
  for (const id of [staff, otherStaff]) {
    const { body } = await read(id);
    expect(body.actions).toEqual([]);
    await review('suspend', body.version, id, { adminId: target }).expect(403);
  }
  await query("UPDATE users SET status='suspended' WHERE id=$1", [target]);
  await review('restore', await version()).expect(409);
  await query("UPDATE users SET moderation_previous_status='pending', moderation_suspended_at=NOW() WHERE id=$1", [target]);
  expect((await read()).body.actions).toEqual(['note']);
  await review('restore', await version()).expect(409);
  const v = await version();
  await query("UPDATE users SET email='deleted_' || id || '@deleted.borrowhood.com' WHERE id=$1", [target]);
  await read().expect(404);
  await review('restore', v).expect(404);
  expect(await query('SELECT * FROM admin_member_actions')).toHaveLength(0);
});

it('rejects unsupported actions, malformed ids, missing versions and invalid notes before a write', async () => {
  const v = await version();
  await read('bad-id').expect(400);
  await review('note', v, 'bad-id').expect(400);
  for (const bad of [{version:undefined}, {version:1}, {action:'delete'}, {action:'grant_admin'},
    {note:1}, {note:'too short'}, {note:' '.repeat(14)}, {note:'test\0hidden'}, {note:'x'.repeat(2001)}]) {
    await review('note', v, target, bad).expect(400);
  }
  expect((await read()).body.history).toEqual([]);
});

it('rolls back the suspension when the audit insert fails and returns a safe error', async () => {
  const v = await version();
  await state.db.exec("ALTER TABLE admin_member_actions ADD CONSTRAINT test_private_constraint CHECK(action <> 'suspend')");
  try {
    const response = await review('suspend', v).expect(503);
    expect(response.text).not.toContain('test_private_constraint');
    expect((await read()).body).toMatchObject({ status: 'pending', version: v, history: [] });
  } finally {
    await state.db.exec('ALTER TABLE admin_member_actions DROP CONSTRAINT test_private_constraint');
  }
});
