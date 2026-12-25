import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';
import identity from '../../src/routes/identity.js';
import webhooks from '../../src/routes/webhooks.js';

const state = vi.hoisted(() => ({ db: null, session: null }));
vi.mock('../../src/utils/db.js', () => ({ query: (...args) => state.db.query(...args) }));
vi.mock('../../src/middleware/auth.js', () => ({
  authenticate: (req, _res, next) => { req.user = { id: 'member' }; next(); },
}));
vi.mock('../../src/services/stripe.js', () => ({
  stripe: {},
  getIdentityVerificationSession: async () => state.session,
  constructWebhookEvent: () => ({
    id: 'evt_test', type: 'identity.verification_session.verified', data: { object: state.session },
  }),
}));
vi.mock('../../src/services/identitySession.js', () => ({ startIdentitySession: vi.fn(), sendIdentityError: vi.fn() }));
vi.mock('../../src/services/verificationPurchases.js', () => ({
  getVerificationEligibility: vi.fn(), recordAppleVerificationPurchase: vi.fn(),
}));
vi.mock('../../src/services/notifications.js', () => ({ sendNotification: vi.fn() }));
vi.mock('../../src/utils/logger.js', () => ({ default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const app = express();
app.use('/identity', identity);
app.use('/webhooks', webhooks);
const poll = () => request(app).get('/identity/status');
const webhook = () => request(app).post('/webhooks/stripe');
const member = async () => (await state.db.query("SELECT *, date_of_birth::text AS dob FROM users WHERE id='member'")).rows[0];

beforeAll(async () => {
  state.db = new PGlite();
  await state.db.exec(`
    CREATE TYPE user_status AS ENUM ('pending','verified','suspended');
    CREATE TABLE processed_webhook_events(event_id TEXT PRIMARY KEY);
    CREATE TABLE users (
      id TEXT PRIMARY KEY, first_name TEXT, last_name TEXT, status user_status DEFAULT 'pending',
      is_verified BOOLEAN DEFAULT false, verification_status TEXT, verified_at TIMESTAMPTZ,
      stripe_customer_id TEXT, stripe_identity_session_id TEXT, verification_grace_until TIMESTAMPTZ,
      address_line1 TEXT, city TEXT, state TEXT, zip_code TEXT, date_of_birth DATE
    );
  `);
}, 20000);
afterAll(async () => { await state.db?.close(); });
beforeEach(async () => {
  state.session = {
    id: 'vs_test', status: 'verified', metadata: { customer_id: 'cus_test' },
    verified_outputs: {
      first_name: 'Alexander', last_name: 'Document',
      address: { line1: '1 Sample St', city: 'Upton', state: 'MA', postal_code: '01568' },
      dob: { year: 1990, month: 2, day: 3 },
    },
  };
  await state.db.exec(`
    TRUNCATE users, processed_webhook_events;
    INSERT INTO users(id, first_name, last_name, stripe_customer_id, stripe_identity_session_id)
    VALUES ('member', 'Alex', 'Chosen', 'cus_test', 'vs_test');
  `);
});

it.each(['poll', 'webhook'])('keeps the signup name when the %s completes verification first', async first => {
  for (const complete of first === 'poll' ? [poll, webhook] : [webhook, poll]) {
    const result = await complete().expect(200);
    expect(result.body).toMatchObject(complete === poll ? { verified: true } : { received: true });
    expect(await member()).toMatchObject({
      first_name: 'Alex', last_name: 'Chosen', is_verified: true, status: 'verified', verification_status: 'verified',
      address_line1: '1 Sample St', city: 'Upton', state: 'MA', zip_code: '01568', dob: '1990-02-03',
    });
  }
});

it('does not expose an ID surname when the member left it blank or reactivate a suspended account', async () => {
  await state.db.exec("UPDATE users SET last_name = '', status = 'suspended'");
  await poll().expect(403);
  await webhook().expect(200);
  expect(await member()).toMatchObject({ first_name: 'Alex', last_name: '', status: 'suspended' });
});
