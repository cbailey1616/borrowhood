import { createHash } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';
import bcrypt from 'bcrypt';

const db = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../../src/utils/db.js', () => db);
import adminSession, { ensureAdminSessionSchema } from '../../src/routes/adminSession.js';

const app = express();
const path = '/api/admin/dashboard';
app.set('trust proxy', 1);
app.use(express.json());
app.use(path, adminSession);
app.get(path + '/protected', (req, res) => res.json(req.user));

const account = { email: 'owner@example.test', password: 'example-password' };
const host = 'ops.example.test';
let sql, passwordHash, ip = 0;
const headers = () => ({
  Host: host,
  'X-Forwarded-Proto': 'https',
  'X-Forwarded-For': '192.0.2.' + ip,
  'X-Borrowhood-Admin': '1',
  'Sec-Fetch-Site': 'same-origin',
});
const post = route => request(app).post(path + route).set(headers()).set('Origin', 'https://' + host);
const login = (credentials = account) => post('/login').send(credentials);
const cookie = reply => reply.headers['set-cookie'][0].split(';')[0];
const get = (value, route = '/protected') => request(app).get(path + route).set(headers()).set('Cookie', value);

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'production');
  passwordHash = await bcrypt.hash(account.password, 4);
  sql = new PGlite();
  db.query.mockImplementation((...args) => sql.query(...args));
  await sql.exec(`CREATE TYPE user_status AS ENUM ('pending', 'verified', 'suspended');
    CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE, password_hash text,
      first_name text DEFAULT 'Test', last_name text DEFAULT 'Owner', status user_status DEFAULT 'pending',
      is_admin boolean DEFAULT true, token_invalidated_at timestamptz)`);
  await ensureAdminSessionSchema();
  await ensureAdminSessionSchema();
}, 20000);
beforeEach(async () => {
  ip++;
  await sql.exec('TRUNCATE users CASCADE');
  await sql.query('INSERT INTO users(email,password_hash) VALUES ($1,$2)', [account.email, passwordHash]);
});
afterAll(async () => {
  await sql?.close();
  vi.unstubAllEnvs();
});

it('issues a separate scoped admin cookie with a fixed expiry and keeps only its hash', async () => {
  const result = await login({ ...account, email: ' OWNER@EXAMPLE.TEST ' }).expect(200);
  const value = cookie(result);
  const serialized = result.headers['set-cookie'][0];
  expect(value).toMatch(/^__Secure-borrowhood-admin=[a-zA-Z0-9_-]{43}$/);
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=' + path, 'Max-Age=1800']) {
    expect(serialized).toContain(flag);
  }
  expect(serialized).not.toContain('Domain=');
  expect(result.headers['cache-control']).toContain('no-store');
  const { rows: [stored] } = await sql.query('SELECT * FROM admin_sessions');
  expect(stored.token_hash).toBe(createHash('sha256').update(value.split('=')[1]).digest('hex'));
  expect(stored.expires_at - stored.created_at).toBe(1800000);
  expect(result.body).toEqual({
    user: { firstName: 'Test', lastName: 'Owner' }, expiresAt: stored.expires_at.toISOString(),
  });
  const current = await get('other=1; ' + value, '/session').expect(200);
  expect(current.body).toEqual(result.body);
  const access = await get(value).expect(200);
  expect(access.headers['cache-control']).toContain('no-store');
  expect(access.body).toMatchObject({ id: stored.user_id, is_admin: true, status: 'pending' });
  expect(access.body).not.toHaveProperty('password_hash');
  await sql.exec("UPDATE users SET status='verified'");
  await get(value).expect(200);
});

it('rejects missing, duplicate, malformed or forged cookies and mobile bearer tokens', async () => {
  const value = cookie(await login().expect(200));
  await get('').set('Authorization', 'Bearer mobile-credential').expect(401);
  await get(value + '; ' + value).expect(401);
  await get(value + '_').expect(401);
  await get(value.slice(0, -1) + (value.endsWith('1') ? '2' : '1')).expect(401);
});

it('requires same-origin JSON and a custom header, rejecting cross-site reads and logout', async () => {
  await login().unset('Origin').expect(403);
  await login().set('Origin', 'https://other.example.test').expect(403);
  await login().set('X-Forwarded-Proto', 'http').set('Origin', 'http://' + host).expect(403);
  await post('/login').type('form').send(account).expect(403);
  const value = cookie(await login().expect(200));
  await get(value).unset('X-Borrowhood-Admin').expect(403);
  await get(value).set('Sec-Fetch-Site', 'same-site').expect(403);
  await get(value).set('Origin', 'null').expect(403);
  await post('/logout').set('Cookie', value).set('Origin', 'https://other.example.test').send({}).expect(403);
  await get(value).expect(200);
});

it('does not disclose whether credentials, account status, password support or admin rights failed', async () => {
  const failed = await login({ ...account, password: 'wrong' }).expect(401);
  expect(failed.headers['set-cookie']).toBeUndefined();
  for (const change of [
    'UPDATE users SET is_admin=false',
    "UPDATE users SET is_admin=true, status='suspended'",
    "UPDATE users SET status='verified', password_hash=NULL",
    'DELETE FROM users',
  ]) {
    await sql.exec(change);
    const response = await login().expect(401);
    expect(response.body).toEqual(failed.body);
    expect(response.headers['set-cookie']).toBeUndefined();
  }
  expect((await sql.query('SELECT * FROM admin_sessions')).rows).toHaveLength(0);
});

it('limits repeated failed logins even when they use invalid input', async () => {
  for (let i = 0; i < 5; i++) await login({ ...account, password: ['invalid'] }).expect(401);
  const response = await login().expect(429);
  expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
});

it.each([
  'UPDATE users SET is_admin=false',
  "UPDATE users SET status='suspended'",
  'UPDATE users SET password_hash=NULL',
  'UPDATE users SET token_invalidated_at=NOW()',
  "UPDATE admin_sessions SET expires_at=NOW()-INTERVAL '1 second'",
  'DELETE FROM users',
])('revokes access on the next read after %s', async mutation => {
  const value = cookie(await login().expect(200));
  await sql.exec(mutation);
  await get(value, '/session').expect(401);
  await get(value).expect(401);
});

it('rotates only the current browser session, removes expired rows, and revokes a logged-out cookie', async () => {
  await login().expect(200);
  await sql.exec("UPDATE admin_sessions SET expires_at=NOW()-INTERVAL '1 minute'");
  const other = cookie(await login().expect(200));
  const old = cookie(await login().expect(200));
  const fresh = cookie(await login().set('Cookie', old).expect(200));
  await get(old).expect(401);
  expect((await sql.query('SELECT token_hash FROM admin_sessions')).rows).toHaveLength(2);
  const logout = await post('/logout').set('Cookie', fresh).send({}).expect(204);
  expect(logout.headers['set-cookie'][0]).toContain('Expires=Thu, 01 Jan 1970');
  await get(fresh).expect(401);
  await get(other).expect(200);
  await post('/logout').send({}).expect(204);
});

it('does not lose a valid session or disclose database errors during a transient outage', async () => {
  const value = cookie(await login().expect(200));
  db.query.mockRejectedValueOnce(new Error('private database error'));
  const failed = await get(value).expect(503);
  expect(failed.text).not.toContain('private database error');
  expect(failed.headers['set-cookie']).toBeUndefined();
  await get(value).expect(200);
});
