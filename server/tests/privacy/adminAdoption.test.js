import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../../src/utils/db.js';
import { ensureVerificationPurchaseSchema } from '../../src/services/verificationPurchases.js';

let db, getAdminAdoption;
vi.mock('../../src/utils/db.js', () => ({
  withTransaction: vi.fn(callback => db.transaction(callback)),
  query: (...args) => db.query(...args),
}));

beforeAll(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../helpers/launch-schema.sql', import.meta.url), 'utf8'));
  await db.exec(`
    SET TIME ZONE 'America/Los_Angeles';
    ALTER TABLE users ADD created_at TIMESTAMPTZ DEFAULT now(), ADD onboarding_completed BOOLEAN DEFAULT false,
      ADD verification_status TEXT, ADD stripe_identity_session_id TEXT;
    CREATE TABLE saved_listings (user_id UUID, listing_id UUID, created_at TIMESTAMPTZ DEFAULT now());`);
  await ensureVerificationPurchaseSchema();
}, 20000);
beforeEach(async () => {
  vi.resetModules();
  ({ getAdminAdoption } = await import('../../src/services/adminAdoption.js'));
  withTransaction.mockClear();
  await db.exec(`TRUNCATE users, feed_events, saved_listings, friendships, community_memberships,
    communities, borrow_transactions CASCADE`);
});
afterAll(async () => { await db.close(); });

it('counts independent signup milestones, current verification queues and social links without identifying members', async () => {
  const [member, other, older, deleted] = Array.from({ length: 4 }, () => randomUUID());
  await db.query(`INSERT INTO users(id,email,created_at,city,is_verified,verification_status,onboarding_completed) VALUES
    ($1,'private@example.test',now(),'Test',true,'processing',true),
    ($2,NULL,now(),'   ',false,'requires_input',false),
    ($3,NULL,now()-interval '7 days','Test',false,'processing',true),
    ($4,'deleted_' || $4::uuid || '@deleted.borrowhood.com',now(),NULL,false,'processing',true)`,
  [member, other, older, deleted]);
  await db.query(`INSERT INTO communities(id,is_active) VALUES ($1,true),($2,false)`, [member, other]);
  await db.query(`INSERT INTO community_memberships(community_id,user_id) VALUES ($1,$1),($2,$2)`, [member, other]);
  await db.query(`INSERT INTO listings(owner_id,privacy_version,visibility,status) VALUES
    ($1,1,'close_friends,town','active'),($1,1,'neighborhood','paused'),
    ($2,1,'private','active'),($2,0,'town','active'),($2,1,'town','deleted')`, [member, other]);
  await db.query('INSERT INTO borrow_transactions(borrower_id) VALUES ($1),($1)', [other]);
  await db.query(`INSERT INTO saved_listings VALUES
    ($1,gen_random_uuid(),now()),($1,gen_random_uuid(),now()),($2,gen_random_uuid(),now()-interval '7 days')`,
  [member, older]);
  await db.query(`INSERT INTO friendships VALUES
    ($1,$2,'accepted'), ($2,$1,'accepted'), ($3,$2,'accepted'), ($3,$1,'pending')`, [member, other, older]);
  const result = await getAdminAdoption(7);
  expect(result).toEqual({
    asOf: expect.stringMatching(/Z$/), days: 7,
    cohort: { signups: 2, townSet: 1, joinedNeighborhood: 1, onboarded: 1, listed: 1, requested: 1, verified: 1 },
    identity: { processing: 1, requiresInput: 1 },
    social: { friends: 2, pending: 1, saves: 2, savers: 1 },
    purchases: { production: 0, sandbox: 0, productionRevoked: 0, sandboxRevoked: 0, freeGrants: 0 },
    feed: { days: 7, views: 0, taps: 0, viewers: 0, tappers: 0 },
  });
});

it('distinguishes environments, restores, reversal state, grant and revocation dates', async () => {
  await db.exec(`
    INSERT INTO verification_entitlements
      (environment,original_transaction_id,source,product_id,app_account_token,revoked_at) VALUES
      ('Production','original','apple','test',gen_random_uuid(),NULL),
      ('Production','earlier','apple','test',gen_random_uuid(),now()),
      ('Sandbox','original','apple','test',gen_random_uuid(),now()),
      ('FreeLaunch','free','launch_free','test',gen_random_uuid(),NULL);
    INSERT INTO apple_verification_transactions
      (environment,transaction_id,original_transaction_id,product_id,app_account_token,purchased_at,signed_at_ms,revoked_at) VALUES
      ('Production','1','original','test',gen_random_uuid(),now(),1,now()),
      ('Production','2','original','test',gen_random_uuid(),now(),2,NULL),
      ('Production','3','earlier','test',gen_random_uuid(),now()-interval '15 days',3,NULL),
      ('Production','4','earlier','test',gen_random_uuid(),now(),4,NULL),
      ('Sandbox','1','original','test',gen_random_uuid(),now(),5,now());`);
  expect((await getAdminAdoption(7)).purchases).toEqual({
    production: 1, sandbox: 1, productionRevoked: 1, sandboxRevoked: 1, freeGrants: 1,
  });
  expect((await getAdminAdoption(30)).purchases.production).toBe(2);
});

it('uses UTC calendar days and limits the feed interval to retained history', async () => {
  const start = "(date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') - interval '144 hours'";
  await db.exec(`INSERT INTO users(id,created_at) VALUES
    (gen_random_uuid(),${start}), (gen_random_uuid(),${start}-interval '1 second')`);
  await db.query(`INSERT INTO feed_events VALUES
    ($1,'listing',$3,now(),now()), ($1,'request',$3,now(),now()-interval '12 days'),
    ($2,'listing',$3,now(),NULL), ($3,'listing',$3,now()-interval '30 days',NULL)`,
  [randomUUID(), randomUUID(), randomUUID()]);
  const recent = await getAdminAdoption(7);
  expect(recent.cohort.signups).toBe(1);
  expect(recent.feed).toEqual({ days: 7, views: 3, taps: 1, viewers: 2, tappers: 1 });
  const extended = await getAdminAdoption(90);
  expect(extended.cohort.signups).toBe(2);
  expect(extended.feed).toEqual({ days: 30, views: 3, taps: 2, viewers: 2, tappers: 1 });
});

it('rejects invalid intervals before querying, retries a failed snapshot, and shares successful reads', async () => {
  for (const days of [undefined, '7', 1, 31, NaN]) {
    await expect(getAdminAdoption(days)).rejects.toMatchObject({ status: 400 });
  }
  expect(withTransaction).not.toHaveBeenCalled();
  withTransaction.mockRejectedValueOnce(new Error('statement timeout'));
  await expect(getAdminAdoption(7)).rejects.toThrow('statement timeout');
  const [first, second] = await Promise.all([getAdminAdoption(7), getAdminAdoption(7)]);
  expect(first).toBe(second);
  expect(await getAdminAdoption(7)).toBe(first);
  expect(withTransaction).toHaveBeenCalledTimes(2);
});
