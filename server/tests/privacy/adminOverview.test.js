import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const state = vi.hoisted(() => ({ db: null, transact: vi.fn() }));
vi.mock('../../src/utils/db.js', () => ({ withTransaction: state.transact }));
const a = randomUUID(), b = randomUUID(), c = randomUUID();
const home = randomUUID(), item = randomUUID(), gift = randomUUID();
let getAdminOverview;
beforeAll(async () => {
  state.db = new PGlite();
  const schema = await readFile(new URL('../helpers/launch-schema.sql', import.meta.url), 'utf8');
  await state.db.exec(`${schema}
    ALTER TABLE users ADD COLUMN created_at timestamptz DEFAULT NOW();
    ALTER TABLE borrow_transactions ADD COLUMN actual_return_at timestamptz,
      ADD COLUMN actual_pickup_at timestamptz, ADD COLUMN requested_end_date date;
    ALTER TABLE listing_discussions ADD COLUMN created_at timestamptz DEFAULT NOW();
    CREATE TABLE community_chat_messages(sender_id uuid, parent_id uuid, content text,
      created_at timestamptz DEFAULT NOW(), deleted_at timestamptz);
    CREATE TABLE borrow_projects(user_id uuid, name text, created_at timestamptz DEFAULT NOW());
    CREATE TABLE safety_reports(status text, reason text);
    CREATE TABLE return_reports(status text, appeal_status text, detail text);`);
}, 20000);

beforeEach(async () => {
  vi.resetModules();
  ({ getAdminOverview } = await import('../../src/services/adminOverview.js'));
  state.transact.mockReset().mockImplementation(run => state.db.transaction(run));
  await state.db.exec(`SET TIME ZONE 'UTC';
    TRUNCATE users, communities, community_memberships, listings, borrow_transactions, item_requests,
      messages, community_chat_messages, listing_discussions, borrow_projects, safety_reports, return_reports CASCADE;`);
});
afterAll(async () => { await state.db?.close(); });

it('zero-fills empty ranges and rejects arbitrary date windows before accessing the database', async () => {
  for (const days of [1, 8, 365, '30', NaN]) await expect(getAdminOverview(days)).rejects.toThrow(RangeError);
  expect(state.transact).not.toHaveBeenCalled();
  const result = await getAdminOverview(90);
  expect(result.daily).toHaveLength(90);
  expect(result.daily.at(-1).date).toBe(result.asOf.slice(0, 10));
  expect(result.topCommunities).toEqual([]);
  expect(result.current).toEqual(result.previous);
  expect(Object.values(result.current).every(value => value === 0)).toBe(true);
  expect(Object.values(result.totals).every(value => value === 0)).toBe(true);
});

it('uses UTC days, deduplicates active members across days and sources, and returns no private text or identifiers', async () => {
  await state.db.exec(`
    INSERT INTO users(id,email,created_at) VALUES
      ('${a}', 'private@example.test', CURRENT_DATE - 6),
      ('${b}', 'other@example.test', CURRENT_DATE - 7),
      ('${c}', 'deleted_${c}@deleted.borrowhood.com', CURRENT_DATE);
    INSERT INTO listings(owner_id,title,created_at,visibility,privacy_version) VALUES
      ('${a}', 'private item', CURRENT_DATE - 2, 'neighborhood', 1),
      ('${b}', 'private draft', CURRENT_DATE - 2, 'private', 1),
      ('${b}', 'mixed draft', CURRENT_DATE - 2, 'private,town', 1),
      ('${b}', 'legacy', CURRENT_DATE - 2, 'town', 0);
    INSERT INTO item_requests(user_id,title) VALUES ('${b}', 'private request');
    INSERT INTO borrow_projects(user_id,name) VALUES ('${a}', 'private plan');
    INSERT INTO listing_discussions(user_id,is_hidden) VALUES ('${b}', true), ('${a}', false);
    INSERT INTO messages(sender_id,content,parent_id,created_at,deleted_at) VALUES
      ('${a}', 'secret', NULL, CURRENT_DATE - 6, NULL),
      ('${a}', 'secret reply', gen_random_uuid(), CURRENT_DATE - 6, NULL),
      ('${b}', 'deleted', NULL, CURRENT_DATE - 6, NOW()),
      ('${b}', 'future', NULL, NOW() + interval '1 day', NULL),
      ('${b}', 'previous', NULL, CURRENT_DATE - 13, NULL),
      ('${b}', 'too early', NULL, (CURRENT_DATE - 13) - interval '1 second', NULL);
    INSERT INTO community_chat_messages(sender_id, content, parent_id, deleted_at) VALUES
      ('${a}', 'secret', NULL, NULL), ('${a}', 'secret reply', gen_random_uuid(), NULL),
      ('${b}', 'deleted', NULL, NOW());
    INSERT INTO borrow_transactions(borrower_id,status,created_at,actual_return_at) VALUES
      ('${b}', 'completed', CURRENT_DATE - 7, CURRENT_DATE),
      ('${a}', 'returned', CURRENT_DATE, CURRENT_DATE),
      ('${a}', 'cancelled', CURRENT_DATE, NULL);
    SET TIME ZONE 'Pacific/Kiritimati';`);
  const result = await getAdminOverview(7);
  expect(result.current).toEqual({
    signups: 1, listings: 1, wants: 1, requests: 2, completed: 2, activeMembers: 2,
    messages: 4, direct: 2, community: 2, replies: 2, plans: 1, comments: 1,
  });
  expect(result.previous).toMatchObject({ signups: 1, requests: 1, completed: 0, messages: 1, activeMembers: 1 });
  expect(result.daily[0]).toMatchObject({ signups: 1, messages: 2, replies: 1, activeMembers: 1 });
  expect(result.daily[1]).toMatchObject({ signups: 0, messages: 0, activeMembers: 0 });
  expect(result.daily[4]).toMatchObject({ listings: 1, activeMembers: 1 });
  expect(result.daily[6]).toMatchObject({ plans: 1, comments: 1, community: 2, activeMembers: 2 });
  expect(result.totals.members).toBe(2);
  expect(JSON.stringify(result)).not.toMatch(/private|secret|email|example\.test|deleted/);
  for (const id of [a,b,c]) expect(JSON.stringify(result)).not.toContain(id);
  expect((await state.db.query('SHOW TIME ZONE')).rows[0].TimeZone).toBe('Pacific/Kiritimati');
});

it('separates available inventory, current needs, overdue loans, and pending reviews without join fanout', async () => {
  await state.db.exec(`
    INSERT INTO users(id,status,is_verified) VALUES
      ('${a}', 'verified', true), ('${b}', 'pending', false), ('${c}', 'suspended', false);
    INSERT INTO communities(id,name,is_active) VALUES
      ('${home}', 'Oak Street', true), (gen_random_uuid(), 'Archived', false);
    INSERT INTO community_memberships(community_id,user_id) VALUES ('${home}', '${a}'), ('${home}', '${b}');
    INSERT INTO listings(id,community_id,listing_type,status,is_available) VALUES
      ('${item}', '${home}', 'lend', 'active', false),
      ('${gift}', '${home}', 'giveaway', 'active', true),
      (gen_random_uuid(), '${home}', 'lend', 'paused', false);
    INSERT INTO item_requests(status,expires_at) VALUES ('open', NOW() - interval '1 hour'), ('open', NULL), ('closed', NULL);
    INSERT INTO borrow_transactions(listing_id,status,actual_pickup_at,requested_end_date) VALUES
      ('${item}', 'picked_up', NOW() - interval '2 days', CURRENT_DATE - 1),
      ('${item}', 'return_pending', NOW() - interval '1 day', CURRENT_DATE),
      ('${item}', 'pending', NULL, CURRENT_DATE - 1),
      ('${item}', 'approved', NULL, CURRENT_DATE - 1),
      ('${item}', 'completed', NOW() - interval '2 days', CURRENT_DATE - 1),
      ('${gift}', 'picked_up', NOW() - interval '2 days', CURRENT_DATE - 1);
    INSERT INTO safety_reports(status,reason) VALUES ('open', 'secret'), ('dismissed', 'secret');
    INSERT INTO return_reports(status,appeal_status,detail) VALUES
      ('open', NULL, 'secret'), ('confirmed', 'pending', 'secret'), ('dismissed', NULL, 'secret');`);
  const result = await getAdminOverview(30);
  expect(result.totals).toEqual({
    members: 3, verified: 1, suspended: 1, communities: 1, listings: 2, available: 1, openWants: 1,
    exchanges: 6, pending: 1, inProgress: 4, overdue: 1, completed: 1, openSafety: 1, openReturns: 1, appeals: 1,
  });
  expect(result.topCommunities).toEqual([{ name: 'Oak Street', members: 2, listings: 2 }]);
  expect(JSON.stringify(result)).not.toContain('secret');
});

it('counts a shared item once overall and once in each selected neighborhood', async () => {
  const second = randomUUID();
  await state.db.exec(`
    INSERT INTO users(id) VALUES ('${a}');
    INSERT INTO communities(id,name) VALUES ('${home}', 'Oak Street'), ('${second}', 'South Hill');
    INSERT INTO community_memberships(community_id,user_id) VALUES ('${home}', '${a}'), ('${second}', '${a}');
    INSERT INTO listings(owner_id,visibility,community_ids)
      VALUES ('${a}', 'neighborhood', ARRAY['${home}', '${second}']::uuid[]);`);
  const result = await getAdminOverview(7);
  expect(result.totals.listings).toBe(1);
  expect(result.topCommunities).toEqual([
    { name: 'Oak Street', members: 1, listings: 1 },
    { name: 'South Hill', members: 1, listings: 1 },
  ]);
});

it('coalesces concurrent snapshots, never caches failures and expires each period independently', async () => {
  state.transact.mockRejectedValueOnce(new Error('database busy'));
  await expect(getAdminOverview(7)).rejects.toThrow('database busy');
  await Promise.all([getAdminOverview(7), getAdminOverview(7), getAdminOverview(7)]);
  await getAdminOverview(30);
  expect(state.transact).toHaveBeenCalledTimes(3);
  const time = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 65000);
  try { await getAdminOverview(7); } finally { time.mockRestore(); }
  expect(state.transact).toHaveBeenCalledTimes(4);
});
