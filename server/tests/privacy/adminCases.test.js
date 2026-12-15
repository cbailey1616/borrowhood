import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { PGlite } from '@electric-sql/pglite';

const state = vi.hoisted(() => ({}));
vi.mock('../../src/utils/db.js', () => ({
  query: (...args) => state.db.query(...args),
  withTransaction: fn => state.db.transaction(db => fn({
    query: (sql, args) => sql.includes('CREATE TABLE IF NOT EXISTS return_reports') ? db.exec(sql) : db.query(sql, args),
  })),
}));
vi.mock('../../src/services/notifications.js', () => ({ sendNotification: vi.fn(async () => true) }));
import dashboard from '../../src/routes/adminDashboard.js';
import mobileSafety from '../../src/routes/safetyAdmin.js';
import { authenticate } from '../../src/middleware/auth.js';
import { ensureAdminSessionSchema } from '../../src/routes/adminSession.js';
import { ensureAdminMemberSchema, getAdminMember, reviewAdminMember } from '../../src/services/adminMembers.js';
import { sendNotification } from '../../src/services/notifications.js';
import { protectMediaResponses } from '../../src/services/privatePhotos.js';
import { ensureReturnRecoverySchema, reviewReturnReport, respondReturnReport } from '../../src/services/returnRecovery.js';
import { ensureSafetyReviewSchema, reviewSafetyReport } from '../../src/services/safetyReview.js';

const staff = randomUUID(), owner = randomUUID(), borrower = randomUUID(), item = randomUUID();
const base = '/api/admin/dashboard/disputes';
const app = express();
app.use(express.json(), protectMediaResponses);
app.use('/api/admin/dashboard', dashboard);
app.use('/api/admin/safety-reports', mobileSafety);
app.get('/me', authenticate, (_req, res) => res.sendStatus(200));
const cookie = 'x'.repeat(43);
const headers = {
  Host: 'ops.example.test', Origin: 'http://ops.example.test',
  'X-Borrowhood-Admin': '1', Cookie: '__Secure-borrowhood-admin=' + cookie,
};
const read = path => request(app).get(base + path).set(headers);
const note = 'Reviewed the evidence and exchange timeline.';
const review = (path, action, version = 0, extra = {}) => request(app).post(base + path + '/review').set(headers)
  .send({ action, note, version, ...extra });
const rows = async (sql, args) => (await state.db.query(sql, args)).rows;
const safetyId = randomUUID(), returnId = randomUUID();
const safety = '/safety/' + safetyId, nonReturn = '/return/' + returnId;
const photo = 'https://ops.example.test/uploads/evidence.jpg';
const mobileReview = () => request(app).post('/api/admin/safety-reports/' + safetyId + '/review')
  .set('Authorization', 'Bearer ' + jwt.sign({ userId: staff }, process.env.JWT_SECRET))
  .send({ action: 'dismiss', version: 0, note });

beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', 'isolated-case-test');
  vi.stubEnv('API_URL', 'https://ops.example.test');
  state.db = new PGlite();
  await state.db.exec(`CREATE TYPE user_status AS ENUM ('pending','verified','suspended');
    CREATE TABLE users(id UUID PRIMARY KEY, email TEXT, first_name TEXT, last_name TEXT, display_name TEXT,
      status user_status DEFAULT 'pending', is_admin BOOLEAN DEFAULT false, is_verified BOOLEAN DEFAULT false,
      token_invalidated_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW(), password_hash TEXT DEFAULT 'secret');
    CREATE TABLE listings(id UUID PRIMARY KEY, listing_type TEXT DEFAULT 'lend', title TEXT DEFAULT 'Ladder');
    CREATE TABLE borrow_transactions(id UUID PRIMARY KEY, listing_id UUID REFERENCES listings(id),
      lender_id UUID REFERENCES users(id), borrower_id UUID REFERENCES users(id), status TEXT,
      actual_pickup_at TIMESTAMPTZ, actual_return_at TIMESTAMPTZ, requested_end_date DATE);
    CREATE TABLE safety_reports(id UUID PRIMARY KEY, reporter_id UUID, reported_id UUID, reason TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW());
    CREATE TABLE messages(id UUID PRIMARY KEY, content TEXT, image_url TEXT, deleted_at TIMESTAMPTZ);`);
  await ensureSafetyReviewSchema();
  await ensureReturnRecoverySchema();
  await ensureAdminSessionSchema();
  await ensureAdminMemberSchema();
}, 30000);
afterAll(async () => { await state.db?.close(); vi.unstubAllEnvs(); });

beforeEach(async () => {
  sendNotification.mockClear();
  await state.db.exec('TRUNCATE users, listings, messages CASCADE');
  await rows(`INSERT INTO users(id,first_name,is_admin,email) VALUES ($1,'Admin',true,'admin@example.test'),
    ($2,'Owner',false,'owner@example.test'),($3,'Borrower',false,'borrower@example.test')`, [staff, owner, borrower]);
  await rows("INSERT INTO admin_sessions(token_hash,user_id,expires_at) VALUES($1,$2,NOW()+interval '1 hour')",
    [createHash('sha256').update(cookie).digest('hex'), staff]);
  await rows('INSERT INTO listings(id) VALUES ($1)', [item]);
  await rows(`INSERT INTO borrow_transactions VALUES ($1,$1,$2,$3,'picked_up',NOW()-INTERVAL '7 days',NULL,CURRENT_DATE-2)`,
    [item, owner, borrower]);
  await rows(`INSERT INTO return_reports(id,transaction_id,owner_id,borrower_id,detail,photos)
    VALUES($1,$2,$3,$4,'No return yet.', $5)`, [returnId, item, owner, borrower, [photo, 'https://bad.example/photo']]);
  await rows("INSERT INTO messages(id,content) VALUES ($1,'Reported message')", [item]);
  await rows(`INSERT INTO safety_reports(id,reporter_id,reported_id,reason,content_type,content_id,content_snapshot)
    VALUES ($1,$2,$3,'Harassment','message',$4,$5)`, [safetyId, owner, borrower, item, {
    title: 'Private message', content: 'Reported message', photos: [photo, 'https://bad.example/tracker', null, {}],
    secret: 'unrelated-data', transactionId: item, email: 'private@example.test',
  }]);
});

it('protects reads and reviews with dashboard credentials, same-origin headers and live roles', async () => {
  await read(safety).unset('Cookie').expect(401);
  await review(nonReturn, 'dismiss').unset('Cookie').expect(401);
  await review(safety, 'dismiss').unset('Origin').expect(403);
  await review(safety, 'dismiss').set('Origin', 'https://other.example.test').expect(403);
  await read(nonReturn).unset('X-Borrowhood-Admin').expect(403);
  await rows('UPDATE users SET is_admin=false WHERE id=$1', [staff]);
  await read(safety).expect(401);
  await review(nonReturn, 'dismiss').expect(401);
  expect(await rows('SELECT * FROM return_review_actions')).toHaveLength(0);
});

it('returns only case evidence, safe links, named roles and editable decisions', async () => {
  const result = await read(safety).expect(200);
  expect(result.headers['cache-control']).toBe('private, no-store');
  expect(result.body).toMatchObject({ id: safetyId, source: 'safety', issue: 'other', queueStatus: 'ready',
    title: 'Private message', detail: 'Reported message', reportedName: 'Borrower', reportedId: borrower,
    reporterName: 'Owner', reporterId: owner, noteVisibility: 'admins', activeExchanges: 1,
    actions: ['dismiss', 'remove_content', 'suspend'], history: [] });
  for (const res of [result, await read(nonReturn).expect(200)]) {
    expect(res.body.photos).toHaveLength(1);
    expect(res.body.photos[0]).toMatch(/^https:\/\/ops\.example\.test\/api\/private-photos\//);
    for (const hidden of [photo, 'bad.example', 'secret', 'unrelated-data', '@example.test', item]) {
      expect(res.text).not.toContain(hidden);
    }
  }
});

it('rejects invalid paths, payloads, finance actions and stale versions without writing', async () => {
  await read('/legacy/' + returnId).expect(400);
  await read('/safety/invalid').expect(400);
  await read('/return/' + randomUUID()).expect(404);
  for (const extra of [{ note: '  hi ' }, { note: 'a'.repeat(2001) }, { note: null }, { version: '0' },
    { version: -1 }, { version: 0.5 }, { amount: 100 }, { adminId: owner }]) {
    await review(safety, 'dismiss', 0, extra).expect(400);
  }
  await review(nonReturn, 'confirm', 0, { note: 'too short' }).expect(400);
  await review(safety, 'refund').expect(400);
  await review(safety, 'reopen').expect(409);
  await review(safety, 'dismiss', 1).expect(409);
  expect(await rows('SELECT * FROM safety_review_actions')).toHaveLength(0);
});

it('rejects self-review for both participants, including a lender on a borrower damage disclosure', async () => {
  await rows('UPDATE return_reports SET owner_id=$1', [staff]);
  await rows('UPDATE safety_reports SET reported_id=$1', [staff]);
  for (const path of [nonReturn, safety]) {
    expect((await read(path).expect(200)).body).toMatchObject({ selfCase: true, actions: [] });
    await review(path, 'dismiss').expect(403);
  }
  await rows('UPDATE borrow_transactions SET lender_id=$1', [staff]);
  await rows(`UPDATE safety_reports SET content_type='exchange', reporter_id=$1, reported_id=$1,
    content_snapshot='{"reporterRole":"borrower","title":"Ladder","content":"Bent step"}'`, [borrower]);
  expect((await read(safety).expect(200)).body).toMatchObject({ issue: 'damage', detail: 'Bent step',
    reporterRole: 'borrower', selfCase: true, actions: [] });
  await review(safety, 'suspend').expect(403);
  await mobileReview().expect(403);
});

it('applies the same self-review and double-submit guards across mobile and browser sessions', async () => {
  await rows('UPDATE safety_reports SET reporter_id=$1', [staff]);
  await mobileReview().expect(403);
  await review(safety, 'dismiss').expect(403);
  await rows('UPDATE safety_reports SET reporter_id=$1', [owner]);
  const attempts = await Promise.all([mobileReview(), review(safety, 'dismiss')]);
  expect(attempts.map(r => r.status).sort()).toEqual([200, 409]);
  expect(await rows('SELECT * FROM safety_review_actions')).toHaveLength(1);
});

it('rechecks the administrator’s status and role inside both decision transactions', async () => {
  for (const sql of ["UPDATE users SET status='suspended'", "UPDATE users SET status='pending', is_admin=false"]) {
    await rows(sql + ' WHERE id=$1', [staff]);
    await expect(reviewSafetyReport(staff, safetyId, { action: 'dismiss', note, version: 0 })).rejects.toMatchObject({ status: 403 });
    await expect(reviewReturnReport(returnId, staff, 'dismiss', note, 0)).rejects.toMatchObject({ status: 403 });
  }
  expect(await rows('SELECT * FROM safety_review_actions')).toHaveLength(0);
  expect(await rows('SELECT * FROM return_review_actions')).toHaveLength(0);
});

it('rechecks the response window and records shared decisions, notifications and appeals', async () => {
  expect((await read(nonReturn).expect(200)).body).toMatchObject({ issue: 'non_return', title: 'Ladder',
    reporterRole: 'owner', actions: ['dismiss'], noteVisibility: 'participants', queueStatus: 'waiting' });
  await review(nonReturn, 'confirm').expect(409);
  await respondReturnReport(returnId, borrower, 'I left it at the gate.', 0);
  expect((await read(nonReturn).expect(200)).body).toMatchObject({ queueStatus: 'ready', response: 'I left it at the gate.',
    version: 1, actions: ['confirm', 'dismiss'] });
  await review(nonReturn, 'confirm').expect(409);
  sendNotification.mockClear();
  await review(nonReturn, 'confirm', 1).expect(200, { ok: true });
  expect(sendNotification).toHaveBeenCalledTimes(2);
  await review(nonReturn, 'confirm', 2).expect(409);
  await respondReturnReport(returnId, borrower, 'Please check the receipt.', 2, true);
  expect((await read(nonReturn)).body).toMatchObject({ queueStatus: 'appeal', actions: ['overturn', 'uphold'] });
  await review(nonReturn, 'overturn', 3).expect(200);
  expect((await read(nonReturn)).body).toMatchObject({ status: 'dismissed', appealStatus: 'upheld',
    history: [{ action: 'overturn', note }, { action: 'confirm', note }], actions: [] });
});

it('never confirms a resolved return and rolls back a dismissal if notification fails', async () => {
  await rows("UPDATE return_reports SET response_due_at=NOW()-INTERVAL '1 hour'");
  await rows('UPDATE borrow_transactions SET actual_return_at=NOW()');
  expect((await read(nonReturn)).body.actions).toEqual(['dismiss']);
  await review(nonReturn, 'confirm', 1).expect(409);
  sendNotification.mockRejectedValueOnce(new Error('confidential database detail'));
  const result = await review(nonReturn, 'dismiss', 1).expect(503);
  expect(result.text).not.toContain('confidential');
  expect((await read(nonReturn)).body).toMatchObject({ status: 'open', version: 1, history: [] });
});

it('prevents duplicate content removal after reopening or when another report removed it', async () => {
  await review(safety, 'remove_content').expect(200, { ok: true });
  expect((await rows('SELECT content FROM messages'))[0].content).toBe('Message removed');
  await review(safety, 'remove_content', 1).expect(409);
  await review(safety, 'reopen', 1).expect(200);
  expect((await read(safety)).body).toMatchObject({ actions: ['dismiss', 'suspend'], history: [
    { action: 'reopen', adminName: 'Admin' }, { action: 'remove_content', note },
  ] });
  await review(safety, 'remove_content', 2).expect(409);
  await rows('DELETE FROM safety_review_actions');
  await review(safety, 'remove_content', 2).expect(409);
});

it('limits suspension decisions to eligible accounts and the originating safety case', async () => {
  await rows('UPDATE users SET is_admin=true WHERE id=$1', [borrower]);
  await review(safety, 'suspend').expect(409);
  await rows('UPDATE users SET is_admin=false WHERE id=$1', [borrower]);
  await review(safety, 'suspend').expect(200);
  const [{ iat }] = await rows(`SELECT floor(extract(epoch FROM moderation_suspended_at))::int AS iat
    FROM users WHERE id=$1`, [borrower]);
  const token = jwt.sign({ userId: borrower, iat }, process.env.JWT_SECRET);
  const mobile = () => request(app).get('/me').set('Authorization', 'Bearer ' + token);
  await mobile().expect(403);
  const member = await getAdminMember(borrower);
  expect(member.suspensionReportId).toBe(safetyId);
  expect(member.actions).not.toContain('restore');
  await expect(reviewAdminMember(staff, borrower, { action: 'restore', note, version: member.version }))
    .rejects.toMatchObject({ status: 409 });
  expect((await read(safety)).body).toMatchObject({ accountStatus: 'suspended', actions: ['reopen', 'restore'] });
  const unrelated = randomUUID();
  await rows("INSERT INTO safety_reports(id,reported_id,reporter_id,reason) VALUES ($1,$2,$3,'Different report')",
    [unrelated, borrower, owner]);
  await review('/safety/' + unrelated, 'restore').expect(409);
  await expect(reviewSafetyReport(staff, unrelated, { action: 'restore', note, version: 0 })).rejects.toMatchObject({ status: 409 });
  await review(safety, 'restore', 1).expect(200);
  await mobile().expect(401);
  expect((await read(safety)).body).toMatchObject({ accountStatus: 'pending', actions: ['reopen'] });
  await rows("UPDATE users SET email='deleted@deleted.borrowhood.com' WHERE id=$1", [borrower]);
  await review('/safety/' + unrelated, 'suspend').expect(409);
});

it('restores borrowing only after the hold expires and the item is returned', async () => {
  await rows("UPDATE return_reports SET status='confirmed'");
  await rows("INSERT INTO borrowing_restrictions(user_id,state) VALUES($1,'hold')", [borrower]);
  await review(nonReturn, 'restore').expect(409);
  await rows("UPDATE borrowing_restrictions SET until_at=NOW()-INTERVAL '1 hour'");
  await review(nonReturn, 'restore').expect(409);
  await rows('UPDATE borrow_transactions SET actual_return_at=NOW()');
  expect((await read(nonReturn)).body).toMatchObject({ actions: ['restore'], restriction: { state: 'hold' } });
  await review(nonReturn, 'restore', 1).expect(200);
  expect((await read(nonReturn)).body).toMatchObject({ actions: [], restriction: null });
});

it('does not let a prior safety case reverse a later suspension from Members', async () => {
  await review(safety, 'suspend').expect(200);
  await review(safety, 'restore', 1).expect(200);
  const { version } = await getAdminMember(borrower);
  await reviewAdminMember(staff, borrower, { action: 'suspend', note, version });
  await review(safety, 'restore', 2).expect(409);
  await expect(reviewSafetyReport(staff, safetyId, { action: 'restore', version: 2, note })).rejects.toMatchObject({ status: 409 });
  expect((await getAdminMember(borrower)).actions).toContain('restore');
});

it('requires pending appeals to be decided before banning and rejects duplicate bans across reports', async () => {
  await rows("UPDATE return_reports SET status='confirmed'");
  const more = [randomUUID(), randomUUID()];
  for (const id of more) {
    await rows('INSERT INTO users(id) VALUES($1)', [id]);
    await rows(`INSERT INTO borrow_transactions VALUES ($1,$2,$1,$3,'picked_up',NOW(),NULL,CURRENT_DATE)`, [id, item, borrower]);
    await rows(`INSERT INTO return_reports(id,transaction_id,owner_id,borrower_id,detail,status)
      VALUES($1,$1,$1,$2,'No return','confirmed')`, [id, borrower]);
  }
  await rows("INSERT INTO borrowing_restrictions(user_id,state) VALUES($1,'review')", [borrower]);
  await rows("UPDATE return_reports SET appeal_status='pending' WHERE id=$1", [more[0]]);
  await review(nonReturn, 'ban').expect(409);
  await review('/return/' + more[0], 'uphold').expect(200);
  expect((await read(nonReturn)).body.actions).toEqual(['ban']);
  await review(nonReturn, 'ban').expect(200);
  await review('/return/' + more[1], 'ban').expect(409);
  await expect(reviewReturnReport(more[1], staff, 'ban', note, 0)).rejects.toMatchObject({ status: 409 });
  expect(await rows("SELECT 1 FROM return_review_actions WHERE action='ban'")).toHaveLength(1);
});
