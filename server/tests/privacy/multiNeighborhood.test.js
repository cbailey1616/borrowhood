import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ db: null }));
vi.mock('../../src/utils/db.js', () => ({
  query: async (...args) => {
    const result = await state.db.query(...args);
    return { ...result, rowCount: result.affectedRows ?? result.rows.length };
  },
  withTransaction: fn => state.db.transaction(fn),
}));
vi.mock('../../src/middleware/auth.js', () => ({
  authenticate: (req, res, next) => { req.user = { id: req.headers['x-user'] }; next(); },
  requireVerified: (req, res, next) => next(), ENABLE_PAID_TIERS: false,
}));
vi.mock('../../src/services/privatePhotos.js', () => ({ ownedPhotoReferences: async photos => photos, readOwnedPhoto: vi.fn() }));
vi.mock('../../src/services/imageAnalysis.js', () => ({ analyzeItemImage: vi.fn() }));
vi.mock('../../src/services/notifications.js', () => ({ sendNotification: vi.fn(), sendBulkNotification: vi.fn() }));
import { sendBulkNotification } from '../../src/services/notifications.js';
import { leaveCommunity } from '../../src/services/communityMemberships.js';
import { ensurePublicationSchema } from '../../src/services/publicationReceipts.js';
import { ensureFeedWindowSchema } from '../../src/services/feedWindows.js';
import feed from '../../src/routes/feed.js';
import listings from '../../src/routes/listings.js';
import requests from '../../src/routes/requests.js';

const app = express();
app.use(express.json());
app.use('/listings', listings);
app.use('/requests', requests);
app.use('/feed', feed);
const owner = randomUUID(), onlyA = randomUUID(), onlyB = randomUUID(), both = randomUUID();
const onlyC = randomUUID(), blocked = randomUUID();
const a = randomUUID(), b = randomUUID(), c = randomUUID(), other = randomUUID();
const get = (path, user, params = {}) => request(app).get(path).query(params).set('x-user', user);
const patch = (path, body) => request(app).patch(path).set('x-user', owner).send(body);
const audience = (...communityIds) => ({
  visibility: ['neighborhood'], sharingConfirmed: true, communityIds,
  ...(communityIds.length === 1 && { communityId: communityIds[0] }),
});

beforeAll(async () => {
  state.db = new PGlite();
  for (const file of ['../helpers/launch-schema.sql', '../../migrations/020_exchange_endorsements.sql',
    '../../migrations/025_discussion_thread_controls.sql']) {
    await state.db.exec(await readFile(new URL(file, import.meta.url), 'utf8'));
  }
  await state.db.exec(`
    ALTER TABLE listings DROP COLUMN community_ids, ADD COLUMN min_duration INT, ADD COLUMN max_duration INT;
    ALTER TABLE item_requests DROP COLUMN community_ids;
    ALTER TABLE borrow_transactions ADD COLUMN requested_start_date DATE, ADD COLUMN requested_end_date DATE;
  `);
  // Apply the real column constraints to this isolated, pre-migration fixture.
  await state.db.exec(await readFile(new URL('../../migrations/027_post_neighborhoods.sql', import.meta.url), 'utf8'));
  await ensurePublicationSchema();
  await ensureFeedWindowSchema();
  await state.db.query('INSERT INTO users(id) VALUES ($1),($2),($3),($4),($5),($6)', [owner, onlyA, onlyB, both, onlyC, blocked]);
  await state.db.query('INSERT INTO user_blocks(user_id, blocked_id) VALUES ($1,$2)', [owner, blocked]);
  await state.db.query("INSERT INTO communities(id,name) VALUES ($1,'A'),($2,'B'),($3,'C'),($4,'Other')", [a, b, c, other]);
}, 20000);

beforeEach(async () => {
  await state.db.exec('UPDATE communities SET is_active = true');
  vi.clearAllMocks();
  await state.db.exec('TRUNCATE listings, item_requests, community_memberships, borrow_transactions CASCADE');
  for (const [group, members] of [[a, [owner, onlyA, both, blocked]], [b, [owner, onlyB, both, blocked]], [c, [owner, onlyC, both]]]) {
    await state.db.query('INSERT INTO community_memberships(community_id, user_id) SELECT $1, unnest($2::uuid[])', [group, members]);
  }
});
afterAll(async () => state.db.close());

const chairs = { title: 'Folding chairs', condition: 'good', isFree: true, photos: ['chairs'] };

it('checks the saved text before resuming or broadening a listing and permits correction', async () => {
  const { rows: [listing] } = await state.db.query(`INSERT INTO listings(owner_id,title,description)
    VALUES ($1,'Old item','Stolen goods') RETURNING id`, [owner]);
  const path = '/listings/' + listing.id;
  await patch(path, { status: 'paused' }).expect(200);
  for (const changes of [{ status: 'active' }, audience(a, b)]) {
    const response = await patch(path, changes).expect(422);
    expect(response.body.code).toBe('CONTENT_NOT_ALLOWED');
  }
  await patch(path, { status: 'active', description: '' }).expect(200);
});

it('checks the saved text before renewing or sharing a legacy Wanted post', async () => {
  const { rows: [wanted] } = await state.db.query(`INSERT INTO item_requests(user_id,title,expires_at)
    VALUES ($1,'Stolen goods',NOW()-INTERVAL '1 day') RETURNING id`, [owner]);
  const path = '/requests/' + wanted.id;
  const renew = () => request(app).post(path + '/renew').set('x-user', owner).send({ expiresIn: '1w' });
  expect((await renew().expect(422)).body.code).toBe('CONTENT_NOT_ALLOWED');
  await patch(path, audience(a, b)).expect(422);
  expect((await state.db.query('SELECT expires_at < NOW() AS expired FROM item_requests')).rows[0].expired).toBe(true);
  await patch(path, { title: 'Folding chairs' }).expect(200);
  await renew().expect(200);
});

it.each(['giveaway', 'sell'])('publishes a single %s with the same inventory in both neighborhoods', async listingType => {
  const post = { ...chairs, ...audience(a, b), listingType, clientRequestId: randomUUID() };
  if (listingType === 'sell') post.directFee = { unit: 'flat', amount: 20 };
  const publish = () => request(app).post('/listings').set('x-user', owner).send(post).expect(201);
  const { body: { id } } = await publish();
  expect((await publish()).body.id).toBe(id);
  for (const viewer of [onlyA, onlyB, both]) {
    expect((await get('/listings', viewer).expect(200)).body).toMatchObject([{ id, listingType }]);
  }
  await get('/listings', onlyC).expect(200, []);
});

it('keeps private offers from being published to neighborhoods', async () => {
  const { rows: [wanted] } = await state.db.query(
    "INSERT INTO item_requests(user_id, title) VALUES ($1, 'Need chairs') RETURNING id", [onlyA]);
  await request(app).post('/listings').set('x-user', owner)
    .send({ ...chairs, ...audience(a, b), requestMatchId: wanted.id }).expect(400);
  expect((await state.db.query('SELECT id FROM listings')).rows).toEqual([]);
});

it('enforces the active listing and exchange rules when leaving a second neighborhood', async () => {
  const { body: { id } } = await request(app).post('/listings').set('x-user', owner)
    .send({ ...chairs, ...audience(a, b) }).expect(201);
  await expect(leaveCommunity(c, owner)).resolves.toMatchObject({ success: true });
  await expect(leaveCommunity(b, owner)).rejects.toMatchObject({ code: 'ACTIVE_NEIGHBORHOOD_LISTINGS' });
  await state.db.query(`INSERT INTO borrow_transactions(listing_id, lender_id, borrower_id, status)
    VALUES ($1,$2,$3,'approved')`, [id, owner, onlyB]);
  await expect(leaveCommunity(b, onlyB)).rejects.toMatchObject({ code: 'ACTIVE_NEIGHBORHOOD_EXCHANGES' });
  await state.db.query("UPDATE borrow_transactions SET status = 'completed' WHERE listing_id = $1", [id]);
  await expect(leaveCommunity(b, onlyB)).resolves.toMatchObject({ success: true });
  await get('/listings', onlyB).expect(200, []);
});

describe.each([
  ['/listings', 'listings', chairs],
  ['/requests', 'item_requests', { title: 'Need folding chairs', expiresIn: 'never' }],
])('%s in multiple neighborhoods', (path, table, input) => {
  const post = selection => request(app).post(path).set('x-user', owner)
    .send({ ...input, ...selection, clientRequestId: randomUUID() });
  const stored = async () => (await state.db.query(`SELECT community_id, community_ids FROM ${table}`)).rows;
  const feedIds = async (user, params) => {
    const { body } = await get('/feed', user, params).expect(200);
    return body.items.map(item => item.id);
  };

  it('shows one post per eligible reader and sends Wanted alerts once without exposing other neighborhoods', async () => {
    const { body: { id } } = await post(audience(a, b)).expect(201);
    if (path === '/requests') {
      await vi.waitFor(() => expect(sendBulkNotification).toHaveBeenCalledTimes(1));
      const [recipients, type] = sendBulkNotification.mock.calls[0];
      expect(type).toBe('new_request');
      expect([...recipients].sort()).toEqual([onlyA, onlyB, both].sort());
    }
    expect(await stored()).toEqual([{ community_id: null, community_ids: [a, b] }]);
    const detail = `${path}/${id}`;
    expect((await get(detail, owner).expect(200)).body.communityIds).toEqual([a, b]);
    expect((await get(`${path}/mine`, owner).expect(200)).body).toMatchObject([{ id, communityIds: [a, b] }]);
    for (const [viewer, communityId, hidden] of [[onlyA, a, b], [onlyB, b, a]]) {
      const response = await get(detail, viewer).expect(200);
      expect(response.body.id).toBe(id);
      expect(response.text).not.toContain(hidden);
      const browse = await get(path, viewer, { communityId }).expect(200);
      expect(browse.body.map(item => item.id)).toEqual([id]);
      expect(browse.text).not.toContain(hidden);
      await get(path, viewer, { communityId: hidden }).expect(200, []);
      expect(await feedIds(viewer, { communityId, search: 'chairs', visibility: 'neighborhood' })).toEqual([id]);
    }
    expect(await feedIds(both)).toEqual([id]);
    expect(await feedIds(both, { communityId: c })).toEqual([]);
    expect(await feedIds(onlyC)).toEqual([]);
    await get(detail, onlyC).expect(404);
    expect(await feedIds(blocked)).toEqual([]);
    await get(detail, blocked).expect(404);
  });

  it('preserves both selections on unrelated edits and removes access in cached feeds when narrowed', async () => {
    const { body: { id } } = await post(audience(a, b)).expect(201);
    const detail = `${path}/${id}`;
    await patch(detail, { description: 'Four chairs' }).expect(200);
    const session = randomUUID();
    expect(await feedIds(onlyB, { session })).toEqual([id]);
    await patch(detail, audience(a)).expect(200);
    expect(await stored()).toEqual([{ community_id: a, community_ids: null }]);
    expect(await feedIds(onlyB, { session })).toEqual([]);
    await get(detail, onlyB).expect(404);
    await get(detail, onlyA).expect(200);
    await patch(detail, audience(a, b)).expect(200);
    await get(detail, onlyB).expect(200);
    await patch(detail, { visibility: [path === '/listings' ? 'private' : 'close_friends'], communityIds: [] }).expect(200);
    expect(await stored()).toEqual([{ community_id: null, community_ids: null }]);
    await get(detail, both).expect(404);
  });

  it('rejects partially unauthorized selections and rechecks current memberships', async () => {
    await post(audience(a, other)).expect(403);
    await post({ ...audience(a, b), communityId: a }).expect(400);
    await post(audience()).expect(400);
    expect(await stored()).toEqual([]);
    const { body: { id } } = await post(audience(a, b)).expect(201);
    const detail = `${path}/${id}`;
    await patch(detail, audience(a, other)).expect(403);
    await get(detail, onlyB).expect(200);
    await state.db.query('DELETE FROM community_memberships WHERE community_id = $1 AND user_id = $2', [b, owner]);
    await get(detail, onlyB).expect(404);
    await get(detail, both).expect(200);
    expect(await feedIds(both, { communityId: b })).toEqual([]);
  });

  it('stops sharing via an archived neighborhood and refuses new posts to it', async () => {
    const { body: { id } } = await post(audience(a, b)).expect(201);
    await state.db.query('UPDATE communities SET is_active = false WHERE id = $1', [b]);
    await get(`${path}/${id}`, onlyB).expect(404);
    await get(`${path}/${id}`, onlyA).expect(200);
    await post(audience(a, b)).expect(403);
  });

  it('accepts legacy single selections but never silently replaces a multi-neighborhood post with one', async () => {
    const legacy = { visibility: ['neighborhood'], sharingConfirmed: true };
    const { body: { id } } = await post({ ...legacy, communityId: a }).expect(201);
    const detail = `${path}/${id}`;
    expect((await get(detail, owner).expect(200)).body).toMatchObject({ communityId: a, communityIds: [a] });
    await patch(detail, { ...legacy, communityId: b }).expect(200);
    await get(detail, onlyA).expect(404);
    await get(detail, onlyB).expect(200);
    await patch(detail, audience(a, b, a)).expect(200);
    await patch(detail, { ...legacy, communityId: a }).expect(409);
    await patch(detail, { ...legacy, description: 'Set of four' }).expect(200);
    expect(await stored()).toEqual([{ community_id: null, community_ids: [a, b] }]);
  });

  it('ignores stale neighborhood IDs on older posts shared only with friends', async () => {
    const { body: { id } } = await post(audience(a)).expect(201);
    const detail = `${path}/${id}`;
    await state.db.query(`UPDATE ${table} SET visibility = 'close_friends' WHERE id = $1`, [id]);
    expect((await get(detail, owner).expect(200)).body.communityIds).toEqual([]);
    await patch(detail, { visibility: ['neighborhood'], sharingConfirmed: true }).expect(400);
    await get(detail, onlyA).expect(404);
  });
});
