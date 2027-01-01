import { readFile } from 'node:fs/promises';
import { it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';

const s = vi.hoisted(() => ({ db: null, send: vi.fn(), tokens: vi.fn() }));
vi.mock('../../src/utils/db.js', () => ({
  query: (...args) => s.db.query(...args), withTransaction: work => s.db.transaction(work),
}));
vi.mock('../../src/services/stripe.js', () => ({ cancelPaymentIntent: vi.fn(),
  createIdentityVerificationSession: vi.fn(), getIdentityVerificationSession: vi.fn() }));
vi.mock('../../src/services/notifications.js', () => ({ sendNotification: vi.fn() }));
vi.mock('../../src/services/email.js', () => ({ sendResetCodeEmail: vi.fn(), sendAccountHintEmail: vi.fn(),
  sendSignupCodeEmail: s.send, sendSocialLinkCodeEmail: vi.fn() }));
vi.mock('../../src/middleware/auth.js', () => ({
  generateTokens: s.tokens, authenticate: (req, res, next) => {
    if (!req.headers['x-member']) return res.sendStatus(401);
    req.user = { id: req.headers['x-member'] };
    return next();
  },
}));
vi.mock('../../src/services/socialAuth.js', async load => ({
  ...await load(), verifySocialIdentity: async provider => ({
    provider, subject: 'provider-sub', email: provider + '@example.org', firstName: 'Test', lastName: 'Member',
  }),
}));
import { prepareLegalRollout, TERMS_VERSION, RISK_VERSION, requireExchangeConsent } from '../../src/services/legalConsent.js';
import { ensureSignupSchema } from '../../src/services/signupVerification.js';
import auth from '../../src/routes/auth.js';
import legal from '../../src/routes/legal.js';

const app = express().use(express.json()).use('/api/auth', auth).use('/api/legal', legal);
app.post('/exchange', (req, res, next) => { req.user = { id: req.headers['x-member'] }; next(); },
  requireExchangeConsent, (_req, res) => res.sendStatus(201));
const form = { email: 'new@example.org', firstName: 'New', lastName: 'Member',
  password: 'new-user-test-only', verificationFlow: 'email-code-v1', requiredTermsVersion: TERMS_VERSION };
const termsAcceptance = { accepted: true, version: TERMS_VERSION };
const accept = (id, kind, version, extra = {}) => request(app).post('/api/legal/accept')
  .set('x-member', id).send({ kind, version, accepted: true, ...extra });
const attempt = id => request(app).post('/exchange').set('x-member', id);
const member = async email => (await s.db.query('INSERT INTO users(email) VALUES ($1) RETURNING id', [email])).rows[0].id;
const records = async () => (await s.db.query('SELECT * FROM legal_acceptances ORDER BY accepted_at')).rows;
beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', 'local-legal-consent-test');
  s.db = new PGlite();
  await s.db.exec(`CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE,
    password_hash text, first_name text, last_name text, phone text, referred_by uuid REFERENCES users(id),
    referral_code text UNIQUE, onboarding_step int DEFAULT 0, status text DEFAULT 'pending', is_verified boolean DEFAULT false,
    profile_photo_url text, google_id text UNIQUE, apple_id text UNIQUE, onboarding_completed boolean DEFAULT false)`);
  await ensureSignupSchema();
  const sql = await readFile(new URL('../../migrations/028_legal_consent.sql', import.meta.url), 'utf8');
  await s.db.exec(sql);
  await s.db.exec(sql);
}, 20000);
beforeEach(async () => {
  vi.stubEnv('BORROWHOOD_LEGAL_VERSION', TERMS_VERSION);
  vi.clearAllMocks();
  s.tokens.mockImplementation(id => ({ accessToken: 'test-' + id }));
  s.send.mockResolvedValue(undefined);
  await s.db.exec('TRUNCATE users, signup_email_codes, legal_rollouts CASCADE');
});
afterAll(async () => { await s.db?.close(); vi.unstubAllEnvs(); });

it('describes the active versions and rejects missing or stale assent before sending a code', async () => {
  const result = await request(app).get('/api/legal/status').expect(200);
  expect(result.body).toEqual({ enabled: true, termsVersion: TERMS_VERSION, riskVersion: RISK_VERSION });
  expect(result.headers['cache-control']).toBe('no-store');
  for (const value of [undefined, { accepted: 'true', version: TERMS_VERSION }, { accepted: true, version: 'old' }]) {
    const r = await request(app).post('/api/auth/register').send({ ...form, termsAcceptance: value }).expect(428);
    expect(r.body).toMatchObject({ kind: 'terms', signup: true, version: TERMS_VERSION, termsPath: '/legal/terms-2027-01-v1.html' });
  }
  expect(s.send).not.toHaveBeenCalled();
  expect(await records()).toHaveLength(0);
});
it('binds email assent to the verified form, ignores forged timestamps and does not backfill a legacy member', async () => {
  const r = await request(app).post('/api/auth/register').send({ ...form, termsAcceptance: { ...termsAcceptance, acceptedAt: '1990' } }).expect(202);
  expect(await records()).toHaveLength(0);
  const { created_at } = (await s.db.query('SELECT created_at FROM signup_email_codes')).rows[0];
  const user = await request(app).post('/api/auth/register/verify').send({ challengeId: r.body.challengeId,
    code: s.send.mock.calls[0][1], requiredTermsVersion: TERMS_VERSION }).expect(201);
  expect(await records()).toMatchObject([{ user_id: user.body.user.id, accepted_at: created_at, source: 'email', version: TERMS_VERSION }]);
  await prepareLegalRollout(s.db);
  expect((await attempt(user.body.user.id).expect(428)).body.kind).toBe('risk');
});
it('requires a fresh signup if the version changes during email verification', async () => {
  const r = await request(app).post('/api/auth/register').send({ ...form, termsAcceptance }).expect(202);
  await s.db.exec("UPDATE signup_email_codes SET terms_version='old'");
  await request(app).post('/api/auth/register/verify').send({ challengeId: r.body.challengeId, code: s.send.mock.calls[0][1] }).expect(409);
  expect(s.tokens).not.toHaveBeenCalled();
  expect((await s.db.query('SELECT id FROM users')).rows).toHaveLength(0);
});
it.each(['apple', 'google'])('requires consent only when creating a %s account', async provider => {
  const path = '/api/auth/' + provider;
  await request(app).post(path + '/existing').send({}).expect(409);
  const result = await request(app).post(path).send({}).expect(428);
  expect(result.body).toMatchObject({ kind: 'terms', signup: true, code: 'LEGAL_ACCEPTANCE_REQUIRED' });
  expect(s.tokens).not.toHaveBeenCalled();
  expect((await s.db.query('SELECT id FROM users')).rows).toHaveLength(0);
  const r = await request(app).post(path).send({ termsAcceptance }).expect(201);
  await request(app).post(path).send({}).expect(200);
  await request(app).post(path + '/existing').send({}).expect(200);
  expect(await records()).toMatchObject([{ user_id: r.body.user.id, version: TERMS_VERSION, source: provider, kind: 'terms' }]);
});
it('separates recorded notice, effective date, acceptance and first risk acknowledgment', async () => {
  const id = await member('existing@example.org');
  await prepareLegalRollout(s.db);
  const late = await member('later@example.org');
  await prepareLegalRollout(s.db);
  await attempt(id).expect(201);
  await accept(id, 'terms', TERMS_VERSION).expect(409);
  await attempt(late).expect(428);
  await expect(s.db.exec(`UPDATE legal_legacy_members SET notified_at=NOW(),effective_at=NOW()+INTERVAL '29 days',
    receipt='delivery',channel='email'`)).rejects.toThrow();
  await s.db.exec(`UPDATE legal_legacy_members SET notified_at=NOW()-INTERVAL '35 days',
    effective_at=NOW()+INTERVAL '5 days', receipt='delivery', channel='email'`);
  await attempt(id).expect(201);
  await s.db.exec("UPDATE legal_legacy_members SET effective_at=NOW()-INTERVAL '1 hour'");
  expect((await attempt(id).expect(428)).body).toMatchObject({ kind: 'terms', signup: false });
  await request(app).post('/api/legal/accept').send({ kind: 'terms', ...termsAcceptance }).expect(401);
  await accept(id, 'terms', 'wrong').expect(409);
  await accept(id, 'terms', TERMS_VERSION, { accepted: 1 }).expect(409);
  await accept(id, 'risk', RISK_VERSION).expect(409);
  expect(await records()).toHaveLength(0);
  await accept(id, 'terms', TERMS_VERSION, { userId: late }).expect(200);
  expect((await attempt(id).expect(428)).body).toMatchObject({ kind: 'risk', signup: false, version: RISK_VERSION });
  await accept(id, 'risk', RISK_VERSION).expect(200);
  const original = await records();
  await accept(id, 'risk', RISK_VERSION).expect(200);
  await attempt(id).expect(201);
  await attempt(late).expect(428);
  expect(original).toHaveLength(2);
  expect(await records()).toEqual(original);
  await s.db.query('DELETE FROM users WHERE id=$1', [id]);
  expect(await records()).toHaveLength(0);
});
it('rejects launch writes when the server version is off or different', async () => {
  const id = await member('viewer@example.org');
  await attempt(id).set('X-Borrowhood-Terms-Version', 'old').expect(409);
  vi.stubEnv('BORROWHOOD_LEGAL_VERSION', '');
  await attempt(id).set('X-Borrowhood-Terms-Version', TERMS_VERSION).expect(409);
  await attempt(id).expect(201);
  await request(app).post('/api/auth/register').send(form).expect(409);
  await request(app).post('/api/auth/apple').send({ requiredTermsVersion: TERMS_VERSION }).expect(409);
  await accept(id, 'terms', TERMS_VERSION).expect(409);
});
it('rolls back account creation if consent cannot be recorded', async () => {
  await s.db.exec("ALTER TABLE legal_acceptances ADD CONSTRAINT fail_test CHECK (source <> 'google')");
  try {
    await request(app).post('/api/auth/google').send({ termsAcceptance }).expect(500);
    expect((await s.db.query('SELECT * FROM users')).rows).toHaveLength(0);
    expect(s.tokens).not.toHaveBeenCalled();
  } finally { await s.db.exec('ALTER TABLE legal_acceptances DROP CONSTRAINT fail_test'); }
});
