import { beforeAll, afterAll, beforeEach, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const state = vi.hoisted(() => ({ db: null }));
vi.mock('../../src/utils/db.js', () => ({
  query: (...args) => state.db.query(...args),
  withTransaction: callback => state.db.transaction(callback),
}));
vi.mock('../../src/services/notifications.js', () => ({ sendNotification: vi.fn() }));
import { sendNotification } from '../../src/services/notifications.js';
import { requirePickupConsent } from '../../src/services/pickupConsent.js';
import { confirmBorrowPickup } from '../../src/services/borrowPickup.js';
import { TERMS_VERSION, saveAcceptance } from '../../src/services/legalConsent.js';

const borrower = '11111111-1111-4111-8111-111111111111';
const owner = '22222222-2222-4222-8222-222222222222';
const outsider = '33333333-3333-4333-8333-333333333333';
const app = express();
app.use((req, res, next) => { req.body = {}; req.user = { id: req.headers['x-member'] }; next(); });
for (const group of ['transactions', 'rentals']) {
  app.post('/' + group + '/:id/pickup', requirePickupConsent, confirmBorrowPickup({ borrowerOnly: group === 'transactions' }));
}
const pickup = (member = borrower, group = 'transactions') =>
  request(app).post('/' + group + '/exchange/pickup').set('x-member', member);
const sql = query => state.db.exec(query);

beforeAll(async () => {
  vi.stubEnv('BORROWHOOD_LEGAL_VERSION', TERMS_VERSION);
  state.db = new PGlite();
  await sql(`CREATE TABLE users (id UUID PRIMARY KEY);
    INSERT INTO users VALUES ('${borrower}'), ('${owner}'), ('${outsider}');
    CREATE TABLE listings (id TEXT PRIMARY KEY, title TEXT, description TEXT, listing_type TEXT, condition TEXT);
    CREATE TABLE borrow_transactions (id TEXT PRIMARY KEY, listing_id TEXT, borrower_id UUID, lender_id UUID, status TEXT,
      created_at TIMESTAMPTZ, accepted_at TIMESTAMPTZ, actual_pickup_at TIMESTAMPTZ, condition_at_pickup TEXT);`);
  await sql(await readFile(new URL('../../migrations/028_legal_consent.sql', import.meta.url), 'utf8'));
  await sql(`INSERT INTO legal_rollouts(version) VALUES ('${TERMS_VERSION}');
    INSERT INTO legal_legacy_members (user_id,version,notified_at,effective_at,channel,receipt)
    SELECT id,'${TERMS_VERSION}',NOW()-INTERVAL '40 days', NOW()-INTERVAL '5 days','email','receipt' FROM users;`);
}, 20000);
afterAll(async () => { vi.unstubAllEnvs(); await state.db?.close(); });
beforeEach(async () => {
  vi.clearAllMocks();
  await sql(`TRUNCATE listings, borrow_transactions, legal_acceptances;
    INSERT INTO listings VALUES ('item','Hammer','Claw hammer','lend','good');
    INSERT INTO borrow_transactions VALUES ('exchange','item','${borrower}','${owner}','approved',
      NOW()-INTERVAL '15 days', NOW()-INTERVAL '10 days', NULL, NULL);`);
});

it('allows prior approvals and repeats without rewriting acceptance, role or notification history', async () => {
  await pickup(owner).expect(403);
  await pickup(outsider).expect(428);
  await pickup().expect(200);
  await sql("UPDATE listings SET title='Recalled drill'");
  await pickup(owner, 'rentals').expect(200);
  expect(sendNotification).toHaveBeenCalledTimes(1);
  expect((await state.db.query('SELECT * FROM legal_acceptances')).rows).toEqual([]);
});
it('honors pre-cutover instant checkouts with no recorded approval time', async () => {
  await sql('UPDATE borrow_transactions SET accepted_at=NULL');
  await pickup(owner, 'rentals').expect(200);
});
it('still requires consent for an old request approved after cutover', async () => {
  await sql("UPDATE borrow_transactions SET accepted_at=NOW(), status='paid'");
  expect((await pickup().expect(428)).body.kind).toBe('terms');
  await saveAcceptance(state.db, borrower, 'terms', 'in_app');
  expect((await pickup().expect(428)).body.kind).toBe('risk');
  await saveAcceptance(state.db, borrower, 'risk', 'in_app');
  await pickup().expect(200);
  expect(sendNotification).toHaveBeenCalledTimes(1);
});
it('prevents both sides from confirming a hazardous, previously approved item', async () => {
  await sql("UPDATE listings SET description='Recalled drill'");
  await pickup().expect(422);
  await pickup(owner, 'rentals').expect(422);
  expect(sendNotification).not.toHaveBeenCalled();
  expect((await state.db.query('SELECT actual_pickup_at FROM borrow_transactions')).rows[0].actual_pickup_at).toBeNull();
});
