import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';

const state = vi.hoisted(() => ({ db: null }));
vi.mock('../../src/utils/db.js', () => ({
  query: (...args) => state.db.query(...args),
  withTransaction: fn => state.db.transaction(fn),
}));
vi.mock('../../src/middleware/auth.js', () => ({
  authenticate(req, _res, next) { req.user = { id: 'me' }; next(); },
  requireVerified: vi.fn(), ENABLE_PAID_TIERS: false,
}));
vi.mock('../../src/services/stripe.js', () => ({
  stripe: {}, createPaymentIntent: vi.fn(), getPaymentIntent: vi.fn(),
  capturePaymentIntent: vi.fn(), cancelPaymentIntent: vi.fn(),
  createEphemeralKey: vi.fn(), refundPayment: vi.fn(),
}));
import transactions from '../../src/routes/transactions.js';

const app = express();
app.use('/transactions', transactions);
const read = params => request(app).get('/transactions').query(params).expect(200).then(r => r.body);
const ids = rows => rows.map(t => t.id).sort();

beforeAll(async () => {
  state.db = new PGlite();
  await state.db.exec(`
    CREATE TABLE users(id text PRIMARY KEY, first_name text, last_name text, display_name text,
      profile_photo_url text DEFAULT 'avatar', is_verified boolean DEFAULT true);
    INSERT INTO users(id,first_name) VALUES ('me','Alex'), ('friend','Morgan'), ('other','Pat');
    CREATE TABLE listings(id text PRIMARY KEY, title text, listing_type text, direct_fee jsonb);
    INSERT INTO listings VALUES ('item','Ladder','lend',NULL);
    CREATE TABLE listing_photos(listing_id text, sort_order integer, url text);
    INSERT INTO listing_photos VALUES ('item',1,'second'), ('item',0,'cover');
    CREATE TABLE borrow_transactions(id text PRIMARY KEY, borrower_id text, lender_id text,
      status text, payment_status text, listing_id text DEFAULT 'item', requested_start_date date,
      requested_end_date date, actual_pickup_at timestamptz, pickup_review_at timestamptz DEFAULT now() - interval '1 hour',
      rental_days integer DEFAULT 2, rental_fee numeric DEFAULT 4, deposit_amount numeric DEFAULT 10, created_at timestamptz DEFAULT now());
    CREATE TABLE return_reports(transaction_id text, status text, response_due_at timestamptz,
      response_at timestamptz, resolved_at timestamptz, appeal_status text);
    CREATE TABLE disputes(id text, transaction_id text, created_at timestamptz);
    CREATE TABLE notifications(user_id text, transaction_id text);
    INSERT INTO borrow_transactions(id,borrower_id,lender_id,status,payment_status) VALUES
      ('queue','friend','me','pending',NULL), ('pickup','friend','me','approved',NULL),
      ('loan','me','friend','picked_up',NULL), ('claim','me','friend','disputed',NULL),
      ('return','friend','me','returned','authorized'), ('reply','me','friend','closed_not_returned',NULL),
      ('closed','me','friend','completed',NULL), ('past','friend','me','completed',NULL),
      ('unrelated','other','friend','pending',NULL), ('foreign','other','friend','completed',NULL);
    INSERT INTO disputes VALUES ('issue','claim',now());
    INSERT INTO return_reports(transaction_id,status) VALUES ('reply','open');
    INSERT INTO notifications VALUES ('me','closed'), ('me','closed'), ('friend','past'), ('me','foreign');
  `);
}, 20000);
afterAll(async () => { await state.db?.close(); });

it('keeps complete history and full photos for existing clients', async () => {
  const rows = await read({});
  expect(ids(rows)).toEqual(['claim','closed','loan','past','pickup','queue','reply','return']);
  expect(rows[0]).toMatchObject({ listing: { photoUrl: 'cover' }, borrower: { profilePhotoUrl: 'avatar' },
    lender: { profilePhotoUrl: 'avatar' }, rentalDays: 2, rentalFee: 4, depositAmount: 10 });
  expect(ids(await read({ role: 'borrower', status: 'completed' }))).toEqual(['closed']);
});

it('loads actionable exchanges without either avatar or any home photo', async () => {
  const rows = await read({ view: 'active' });
  expect(ids(rows)).toEqual(['claim','loan','pickup','queue','reply','return']);
  expect(rows.find(t => t.id === 'claim')).toMatchObject({ hasDispute: true, disputeId: 'issue' });
  expect(rows.find(t => t.id === 'pickup').pickupReview.needed).toBe(true);
  expect(rows.find(t => t.id === 'reply').returnReport).toMatchObject({ responded: false, resolved: false });
  expect(rows.every(t => t.listing.photoUrl === 'cover' && !t.borrower.profilePhotoUrl && !t.lender.profilePhotoUrl)).toBe(true);
  const home = await read({view:'home'});
  expect(ids(home)).toEqual(ids(rows));
  expect(JSON.stringify(home)).not.toMatch(/photoUrl/i);
});

it('preserves historical inbox context without leaking another account’s activity or bypassing filters', async () => {
  expect(ids(await read({ view: 'inbox' }))).toEqual(['claim','closed','loan','pickup','queue','reply','return']);
  expect(ids(await read({ view: 'inbox', role: 'lender', status: 'completed' }))).toEqual([]);
  expect(ids(await read({ view: 'active', role: 'lender' }))).toEqual(['pickup','queue','return']);
});

it('keeps paid and pending returns while dropping reports that no longer need a reply', async () => {
  await state.db.exec(`
    INSERT INTO borrow_transactions(id,borrower_id,lender_id,status) VALUES
      ('paid','friend','me','paid'), ('handoff','me','friend','return_pending'),
      ('answered','me','friend','closed_not_returned'), ('resolved','me','friend','closed_not_returned');
    INSERT INTO return_reports(transaction_id,status,response_at,resolved_at) VALUES
      ('answered','open',now(),NULL), ('resolved','open',NULL,now());
  `);
  try {
    for (const view of ['active', 'home', 'inbox']) {
      const rows = ids(await read({ view }));
      expect(rows).toEqual(expect.arrayContaining(['paid', 'handoff', 'reply']));
      expect(rows).not.toContain('answered');
      expect(rows).not.toContain('resolved');
    }
  } finally {
    await state.db.exec(`
      DELETE FROM return_reports WHERE transaction_id IN ('answered','resolved');
      DELETE FROM borrow_transactions WHERE id IN ('paid','handoff','answered','resolved');
    `);
  }
});
