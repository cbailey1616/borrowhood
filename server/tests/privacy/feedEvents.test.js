import { beforeAll, beforeEach, afterAll, expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import feed from '../../src/routes/feed.js';
import { query } from '../../src/utils/db.js';
import { feedRankingSignals } from '../../src/services/feedEvents.js';
import { MAX_RANKED_CLICKS, rankFeed } from '../../src/utils/feedRanking.js';

const viewer = randomUUID(), owner = randomUUID(), blocked = randomUUID();
let db;
vi.mock('../../src/utils/db.js', () => ({ query: vi.fn((...args) => db.query(...args)) }));
vi.mock('../../src/middleware/auth.js', () => ({
  authenticate: (req, _res, next) => { req.user = { id: viewer }; next(); },
  ENABLE_PAID_TIERS: false,
}));
const app = express();
app.use(express.json());
app.use('/feed', feed);
const post = events => request(app).post('/feed/events').send({ events });
const event = (id, type = 'listing', action = 'seen') => ({ id, type, event: action });

beforeAll(async () => {
  db = new PGlite();
  await db.exec(await readFile(new URL('../helpers/launch-schema.sql', import.meta.url), 'utf8'));
  await db.query('INSERT INTO users(id, is_verified) VALUES ($1,false),($2,true),($3,true)', [viewer, owner, blocked]);
  await db.query('INSERT INTO user_blocks VALUES ($1, $2)', [blocked, viewer]);
}, 15000);
beforeEach(async () => {
  await db.query('DELETE FROM feed_events');
  query.mockClear();
});
afterAll(async () => { await db.close(); });

it('writes 30 events with one query and keeps clicks when duplicate impressions arrive', async () => {
  const { rows } = await db.query(`INSERT INTO listings(owner_id, town_preview_enabled)
    SELECT $1, true FROM generate_series(1, 28) RETURNING id`, [owner]);
  const id = rows[0].id;
  await db.query('INSERT INTO item_requests(id, user_id) VALUES ($1, $2)', [id, owner]);
  const batch = [event(id.toUpperCase(), 'listing', 'click'), ...rows.map(row => event(row.id)), event(id, 'request')];
  expect((await post(batch)).status).toBe(200);
  expect(query).toHaveBeenCalledTimes(1);
  const written = await db.query('SELECT * FROM feed_events');
  expect(written.rows).toHaveLength(29);
  expect(written.rows.filter(row => row.clicked_at)).toEqual([
    expect.objectContaining({ item_type: 'listing', item_id: id, user_id: viewer }),
  ]);
  expect((await post([event(id)])).status).toBe(200);
  expect((await db.query('SELECT COUNT(*)::int AS n FROM feed_events WHERE clicked_at IS NOT NULL')).rows[0].n).toBe(1);
  expect((await post([event(id, 'request', 'click')])).status).toBe(200);
  expect((await db.query("SELECT clicked_at FROM feed_events WHERE item_type='request'")).rows[0].clicked_at).toBeTruthy();
});

it('excludes private inventory, disabled previews, blocked authors and missing records, and ignores self-clicks', async () => {
  const self = randomUUID(), privateItem = randomUUID(), hidden = randomUUID(), blockedPost = randomUUID();
  await db.query(`INSERT INTO listings(id, owner_id, visibility, town_preview_enabled) VALUES
    ($1, $2, 'private', false), ($3, $4, 'private', true), ($5, $4, 'town', false)`,
  [self, viewer, privateItem, owner, hidden]);
  await db.query('INSERT INTO item_requests(id, user_id) VALUES ($1, $2)', [blockedPost, blocked]);
  const result = await post([
    event(self, 'listing', 'click'), event(privateItem), event(hidden),
    event(blockedPost, 'request', 'click'), event(randomUUID()),
  ]);
  expect(result.body).toEqual({ ok: true });
  expect((await db.query('SELECT item_id, clicked_at FROM feed_events')).rows).toEqual([{ item_id: self, clicked_at: null }]);
});

it('checks access again after a preview is withdrawn', async () => {
  const id = randomUUID();
  await db.query('INSERT INTO listings(id, owner_id, town_preview_enabled) VALUES ($1, $2, true)', [id, owner]);
  expect((await post([event(id)])).status).toBe(200);
  await db.query('UPDATE listings SET town_preview_enabled=false WHERE id=$1', [id]);
  expect((await post([event(id, 'listing', 'click')])).status).toBe(200);
  expect((await db.query('SELECT clicked_at FROM feed_events')).rows).toEqual([{ clicked_at: null }]);
});

it('rejects malformed or oversized batches before querying and accepts an idle flush', async () => {
  expect((await post([])).status).toBe(200);
  expect((await post([event([randomUUID()])])).status).toBe(400);
  expect((await post([event(randomUUID(), 'other')])).status).toBe(400);
  expect((await post(Array(31).fill(event(randomUUID())))).status).toBe(400);
  expect(query).not.toHaveBeenCalled();
});

it('keeps only the viewer’s cooldown and recent clicks from others, capped at the existing score ceiling', async () => {
  const id = randomUUID();
  await db.query(`INSERT INTO feed_events(user_id,item_type,item_id,seen_at,clicked_at) VALUES
    ($1,'listing',$3,NOW()-INTERVAL '1 day',NOW()), ($2,'listing',$3,NOW(),NOW()-INTERVAL '15 days'),
    ($2,'request',$3,NOW(),NOW())`, [viewer, owner, id]);
  const items = [event(id), event(id, 'request')];
  const signals = await feedRankingSignals(viewer, items);
  expect(query).toHaveBeenCalledTimes(1);
  expect(Number(signals.get('listing:' + id).clicks)).toBe(0);
  expect(signals.get('listing:' + id).last_seen_at).toBeTruthy();
  expect(Number(signals.get('request:' + id).clicks)).toBe(1);
  expect(signals.get('request:' + id).last_seen_at).toBeNull();
  await db.query(`INSERT INTO feed_events(user_id,item_type,item_id,seen_at,clicked_at)
    SELECT gen_random_uuid(),'request',$1,NOW(),NOW() FROM generate_series(1,1000)`, [id]);
  const popular = await feedRankingSignals(viewer, items);
  expect(Number(popular.get('request:' + id).clicks)).toBe(MAX_RANKED_CLICKS);
  const now = Date.now();
  const posts = items.map(item => ({ ...item, createdAt: new Date(now) }));
  const uncapped = new Map(popular).set('request:' + id, { clicks: 1001 });
  expect(rankFeed(posts, popular, now, 'seed')).toEqual(rankFeed(posts, uncapped, now, 'seed'));
});
