import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';

const state = vi.hoisted(() => ({ db: null, list: vi.fn(), get: vi.fn() }));
vi.mock('../../src/utils/db.js', () => ({
  query: (...args) => state.db.query(...args),
  withTransaction: callback => state.db.transaction(callback),
}));
// These requests passed authentication before a moderator acted.
vi.mock('../../src/middleware/auth.js', () => ({
  authenticate: (req, _res, next) => { req.user = { id: 'member' }; next(); },
  generateTokens: vi.fn(), ENABLE_PAID_TIERS: false,
}));
vi.mock('stripe', () => ({
  default: class { identity = { verificationSessions: { list: state.list } }; },
}));
vi.mock('../../src/services/stripe.js', () => ({ getIdentityVerificationSession: state.get }));

import authRoutes from '../../src/routes/auth.js';
import identityRoutes from '../../src/routes/identity.js';

const app = express();
app.use(express.json());
app.use('/auth', authRoutes);
app.use('/identity', identityRoutes);

const member = async () => (await state.db.query('SELECT * FROM users')).rows[0];
const suspend = () => state.db.exec("UPDATE users SET status='suspended'");
beforeAll(async () => {
  vi.stubEnv('ADMIN_SECRET', 'test-only');
  state.db = new PGlite();
  await state.db.exec(`
    CREATE TYPE user_status AS ENUM ('pending','verified','suspended');
    CREATE TABLE users(
      id text PRIMARY KEY, email text, status user_status DEFAULT 'pending', is_verified boolean DEFAULT false,
      stripe_customer_id text, stripe_identity_session_id text, first_name text, last_name text, address_line1 text,
      city text, state text, zip_code text, date_of_birth date, verified_at timestamptz, verification_status text,
      verification_grace_until timestamptz, identity_session_revision integer DEFAULT 0, stripe_subscription_id text,
      subscription_tier text, location text, onboarding_step integer, onboarding_completed boolean,
      is_founder boolean, stripe_connect_account_id text
    );
    CREATE TABLE community_memberships(user_id text);
  `);
}, 20000);
beforeEach(async () => {
  await state.db.exec(`TRUNCATE users;
    INSERT INTO users(id,email,stripe_customer_id,stripe_identity_session_id)
    VALUES ('member','member@example.test','cus_case','vs_case')`);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await state.db.close();
});

it('still lets an active member verify and reset verification', async () => {
  state.get.mockResolvedValueOnce({ status: 'verified' });
  await request(app).get('/identity/status').expect(200);
  expect(await member()).toMatchObject({ status: 'verified', is_verified: true });
  await request(app).post('/auth/reset-verification').send({}).expect(200);
  expect(await member()).toMatchObject({ status: 'pending', is_verified: false, stripe_identity_session_id: null });
});

it('preserves suspension when a verification check finishes late', async () => {
  state.list.mockImplementationOnce(async () => {
    await suspend();
    return { data: [{ status: 'verified', metadata: { customer_id: 'cus_case' } }] };
  });
  const response = await request(app).post('/auth/check-verification').send({}).expect(403);
  expect(response.body.code).toBe('ACCOUNT_SUSPENDED');
  expect(await member()).toMatchObject({ status: 'suspended', is_verified: false });
});

it('does not apply late identity results or overwrite a suspended profile', async () => {
  state.get.mockImplementationOnce(async () => {
    await suspend();
    return { status: 'verified', verified_outputs: { first_name: 'Late' } };
  });
  const response = await request(app).get('/identity/status').expect(403);
  expect(response.body.code).toBe('ACCOUNT_SUSPENDED');
  expect(await member()).toMatchObject({ status: 'suspended', is_verified: false, first_name: null });
});

it('still recognizes a successful verification when the webhook won the race', async () => {
  state.get.mockImplementationOnce(async () => {
    await state.db.exec("UPDATE users SET status='verified', is_verified=true");
    return { status: 'verified' };
  });
  const response = await request(app).get('/identity/status').expect(200);
  expect(response.body.verified).toBe(true);
});

it('does not let a pending verification reset restore access', async () => {
  await suspend();
  const response = await request(app).post('/auth/reset-verification').send({}).expect(403);
  expect(response.body.code).toBe('ACCOUNT_SUSPENDED');
  expect(await member()).toMatchObject({ status: 'suspended', stripe_identity_session_id: 'vs_case' });
});

it('preserves suspension during an administrative account reset', async () => {
  await suspend();
  await request(app).post('/auth/admin/reset-user')
    .send({ secret: 'test-only', email: 'member@example.test' }).expect(200);
  expect(await member()).toMatchObject({ status: 'suspended', stripe_identity_session_id: null });
});
