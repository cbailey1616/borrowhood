import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
const state = vi.hoisted(() => ({ db: null, maxCandidates: 0 }));
vi.mock('../../src/utils/db.js', () => ({ query: async (...args) => {
  const result = await state.db.query(...args);
  if (/FROM (listings l|item_requests r)/.test(args[0])) state.maxCandidates = Math.max(state.maxCandidates,result.rows.length);
  return result;
} }));
import feed from '../../src/routes/feed.js';
import { ensureFeedWindowSchema, cleanupFeedHistory, loadFeedWindow, saveFeedWindow } from '../../src/services/feedWindows.js';
const owner=randomUUID(),viewer=randomUUID();
const app=express();app.use(express.json());app.use('/feed',feed);
let token;
const get=(params, userToken=token) => request(app).get('/feed').query(params).set('Authorization',`Bearer ${userToken}`);
beforeAll(async()=>{
  vi.stubEnv('JWT_SECRET','isolated-feed-windows');
  token=jwt.sign({userId:viewer},process.env.JWT_SECRET);
  state.db=new PGlite();
  await state.db.exec(await readFile(new URL('../helpers/launch-schema.sql',import.meta.url),'utf8'));
  await state.db.exec(await readFile(new URL('../../migrations/020_exchange_endorsements.sql',import.meta.url),'utf8'));
  await state.db.exec(await readFile(new URL('../../migrations/025_discussion_thread_controls.sql',import.meta.url),'utf8'));
  await ensureFeedWindowSchema();
  await state.db.query('INSERT INTO users(id) VALUES($1),($2)',[owner,viewer]);
  // Equal microsecond timestamps expose skipped/duplicated keyset boundaries.
  await state.db.query(`INSERT INTO listings(owner_id,title,created_at)
    SELECT $1,'Tool '||n,'2026-01-01 12:00:00.123456+00'::timestamptz+n*INTERVAL '1 microsecond' FROM generate_series(1,225) n`,[owner]);
},15000);
afterAll(async()=>{await state.db.close();vi.unstubAllEnvs();});
it('uses the latest visible listing or request in one unfiltered summary', async () => {
  const createdAt = '2026-03-01T00:00:00.000Z';
  const latest = async () => (await get({ summary: 'true' }).expect(200)).body.latestPostAt;
  expect(await latest()).toBe('2026-01-01T12:00:00.123Z');
  const { rows: [inserted] } = await state.db.query(
    "INSERT INTO item_requests(user_id,title,created_at) VALUES($1,'Newer ask',$2) RETURNING id",
    [owner, createdAt]);
  try {
    expect(await latest()).toBe(createdAt);
    await state.db.query("UPDATE item_requests SET visibility='private' WHERE id=$1", [inserted.id]);
    expect(await latest()).toBe('2026-01-01T12:00:00.123Z');
  } finally {
    await state.db.query('DELETE FROM item_requests WHERE id=$1', [inserted.id]);
  }
});

it('scrolls beyond a bounded ranking window without duplicates, truncation, or reshuffling',async()=>{
  const session=randomUUID();const ids=[];
  for(let page=1;page<=12;page++){
    state.maxCandidates = 0;
    const res=await get({session,page,layout:'sections'});
    expect(res.status).toBe(200);
    ids.push(...res.body.items.map(item=>item.id));
    expect(res.body.hasMore).toBe(page<12);
    expect(state.maxCandidates).toBeLessThanOrEqual(201);
    // The tenth page should only read its remaining 20 unexpired listings.
    if (page === 10) expect(state.maxCandidates).toBe(20);
  }
  expect(ids).toHaveLength(225);expect(new Set(ids).size).toBe(225);
  const again=await get({session,layout:'sections'});
  expect(again.body.items.map(item=>item.id)).toEqual(ids.slice(0,20));
  expect(state.maxCandidates).toBeLessThanOrEqual(201);
});
it('rechecks revoked access for a cached window and excludes new posts until refresh',async()=>{
  const session=randomUUID();const first=await get({session,layout:'sections'});
  const hidden=first.body.items[0].id;
  await state.db.query("UPDATE listings SET visibility='private' WHERE id=$1",[hidden]);
  const newId=(await state.db.query("INSERT INTO listings(owner_id,title) VALUES($1,'New tool') RETURNING id",[owner])).rows[0].id;
  const repeat=await get({session,layout:'sections'});
  expect(repeat.status).toBe(200);
  expect(repeat.body.items.map(item=>item.id)).toEqual(first.body.items.slice(1).map(item=>item.id));
  expect(repeat.body.items.some(item=>item.id===newId)).toBe(false);
  const fresh=await get({session:randomUUID(),layout:'sections'});
  expect(fresh.body.items.some(item=>item.id===newId)).toBe(true);
});
it('keeps unverified town previews anonymous through the new paging path',async()=>{
  await state.db.query('UPDATE users SET is_verified=false WHERE id=$1',[viewer]);
  await state.db.query('UPDATE listings SET town_preview_enabled=true WHERE owner_id=$1',[owner]);
  const res=await get({session:randomUUID(),layout:'sections'});
  expect(res.status).toBe(200);expect(res.body.items).toHaveLength(20);
  expect(res.body.items.every(item=>item.previewOnly && item.user.id===null)).toBe(true);
  expect(JSON.stringify(res.body)).not.toContain(owner);
});
it('paginates mixed listings and Wanted posts without losing either type',async()=>{
  await state.db.query('UPDATE users SET is_verified=true WHERE id=$1',[viewer]);
  await state.db.query(`INSERT INTO item_requests(user_id,title,created_at)
    SELECT $1,'Need '||n,'2026-01-01 12:00:00.123456+00'::timestamptz FROM generate_series(1,25)n`,[owner]);
  const session=randomUUID(),seen=[];
  for(let page=1;page<=13;page++){
    const res=await get({session,page});
    expect(res.status).toBe(200);seen.push(...res.body.items.map(item=>`${item.type}:${item.id}`));
    expect(res.body.hasMore).toBe(page<13);
  }
  expect(seen).toHaveLength(250);expect(new Set(seen).size).toBe(250);
  expect(seen.filter(key=>key.startsWith('request:'))).toHaveLength(25);
});
it('keeps the Wanted ribbon stable across windows and cannot leak it through a changed filter',async()=>{
  const session=randomUUID();
  const first=await get({session,layout:'sections'});
  const next=await get({session,layout:'sections',page:11});
  expect(next.status).toBe(200);
  expect(next.body.requests.map(item=>item.id)).toEqual(first.body.requests.map(item=>item.id));
  expect(next.body.requestCount).toBe(25);
  const privateSearch=await get({session,search:'No matching posts'});
  expect(privateSearch.status).toBe(200);expect(privateSearch.body.items).toEqual([]);
});
it('refreshes an expired snapshot and rejects out-of-sequence deep requests',async()=>{
  const session=randomUUID();await get({session});
  await state.db.query("UPDATE feed_windows SET created_at=NOW()-INTERVAL '2 days' WHERE token=$1",[session]);
  expect((await get({session})).status).toBe(200);
  expect((await get({session:randomUUID(),page:11})).status).toBe(409);
});
it('rotates viewed posts on a fresh session while preserving the current order and search access',async()=>{
  const observer=randomUUID(),otherObserver=randomUUID();
  await state.db.query('INSERT INTO users(id) VALUES($1),($2)',[observer,otherObserver]);
  const observerToken=jwt.sign({userId:observer},process.env.JWT_SECRET);
  const session=randomUUID();
  const first=await get({session,layout:'sections'},observerToken);
  expect(first.status).toBe(200);
  const listingKeys=first.body.items.map(item=>item.id);
  const requestKeys=first.body.requests.map(item=>item.id);
  const events=[...listingKeys.map(id=>({id,type:'listing',event:'seen'})),...requestKeys.map(id=>({id,type:'request',event:'seen'}))];
  expect((await request(app).post('/feed/events').set('Authorization',`Bearer ${observerToken}`).send({events})).status).toBe(200);
  const repeated=await get({session,layout:'sections'},observerToken);
  expect(repeated.body.items.map(item=>item.id)).toEqual(listingKeys);
  expect(repeated.body.requests.map(item=>item.id)).toEqual(requestKeys);
  const fresh=await get({session:randomUUID(),layout:'sections'},observerToken);
  expect(fresh.body.items.every(item=>!listingKeys.includes(item.id))).toBe(true);
  expect(fresh.body.requests.every(item=>!requestKeys.includes(item.id))).toBe(true);
  // A recent view by somebody else must not reset this viewer's cooldown.
  const selected=listingKeys[0];
  await state.db.query("UPDATE feed_events SET seen_at=NOW()-INTERVAL '8 days' WHERE user_id=$1 AND item_id=$2",[observer,selected]);
  await state.db.query("INSERT INTO feed_events(user_id,item_type,item_id,seen_at) VALUES($1,'listing',$2,NOW())",[otherObserver,selected]);
  const recovered=await get({session:randomUUID(),layout:'sections'},observerToken);
  expect(recovered.body.items.some(item=>item.id===selected)).toBe(true);
  const matching=await get({session:randomUUID(),search:first.body.items[0].title},observerToken);
  expect(matching.body.items.some(item=>item.id===selected)).toBe(true);
  // Keep the retention test below independent of this scenario's impressions.
  await state.db.query('DELETE FROM feed_events WHERE user_id=ANY($1::uuid[])',[[observer,otherObserver]]);
});
it('cleans expired ranking data while retaining current snapshots and recent clicks',async()=>{
  const old=randomUUID(),recent=randomUUID(),session=randomUUID();
  await get({session});
  await state.db.query(`INSERT INTO feed_events(user_id,item_type,item_id,seen_at,clicked_at) VALUES
    ($1,'listing',$2,NOW()-INTERVAL '40 days',NULL),
    ($1,'listing',$3,NOW()-INTERVAL '40 days',NOW())`,[viewer,old,recent]);
  await state.db.query(`INSERT INTO feed_sessions(user_id,token,filter_key,item_keys,created_at)
    VALUES($1,$2,'old','[]',NOW()-INTERVAL '2 days')`,[viewer,randomUUID()]);
  await cleanupFeedHistory();
  expect((await state.db.query('SELECT item_id FROM feed_events WHERE user_id=$1',[viewer])).rows).toEqual([{item_id:recent}]);
  expect((await state.db.query('SELECT token FROM feed_sessions')).rows).toHaveLength(0);
  expect((await state.db.query('SELECT token FROM feed_windows WHERE token=$1',[session])).rows).toHaveLength(1);
});

it('preserves microseconds when persisting and reusing a feed snapshot',async()=>{
  const filter='clock-regression', session=randomUUID();
  {
    const snapshot=await loadFeedWindow(viewer,session,filter,0);
    expect(snapshot.snapshot_at).toMatch(/\.\d{6}Z$/);
    const exact='2026-10-23T12:34:56.123456Z';
    await saveFeedWindow(viewer,session,filter,0,{snapshot_at:exact,item_keys:[],request_keys:[],next_cursor:null,has_more:true,request_count:0});
    const stored=await loadFeedWindow(viewer,session,filter,0);
    expect(stored.snapshot_at).toBe(exact);
    const next=await loadFeedWindow(viewer,session,filter,1);
    expect(next.snapshot_at).toBe(exact);
  }
});

it('keeps cross-town grants and rejects hidden authors when narrowing the feed by town', async () => {
  const reader = randomUUID(), local = randomUUID(), distant = randomUUID();
  const blocked = randomUUID(), suspended = randomUUID(), group = randomUUID(), circle = randomUUID();
  const readerToken = jwt.sign({ userId: reader }, process.env.JWT_SECRET);
  const session = randomUUID();
  await state.db.query(`INSERT INTO users(id, city, state, status) VALUES
    ($1, 'Upton', 'MA', 'verified'), ($2, ' uPTon ', ' ma ', 'verified'),
    ($3, 'Mendon', 'MA', 'verified'), ($4, 'Upton', 'MA', 'verified'), ($5, 'Upton', 'MA', 'suspended')`,
  [reader, local, distant, blocked, suspended]);
  await state.db.query('INSERT INTO user_blocks VALUES ($1, $2)', [blocked, reader]);
  await state.db.query("INSERT INTO friendships VALUES ($1, $2, 'accepted')", [distant, reader]);
  await state.db.query('INSERT INTO communities(id) VALUES ($1)', [group]);
  await state.db.query('INSERT INTO community_memberships(community_id,user_id) VALUES ($1,$2),($1,$3)', [group, reader, distant]);
  await state.db.query("INSERT INTO lending_circle_members VALUES ($1,$2,'active'),($1,$3,'active')", [circle, reader, distant]);
  await state.db.query(`INSERT INTO listings(owner_id, title, visibility, community_id, circle_id, town_preview_enabled) VALUES
    ($1, 'Fixture nearby', 'town', NULL, NULL, true),
    ($2, 'Fixture outside', 'town', NULL, NULL, true),
    ($2, 'Fixture friend', 'town,close_friends', NULL, NULL, false),
    ($2, 'Fixture group', 'neighborhood', $5, NULL, false),
    ($2, 'Fixture circle', 'circle', NULL, $6, false),
    ($3, 'Fixture blocked', 'town', NULL, NULL, true),
    ($4, 'Fixture suspended', 'town', NULL, NULL, true)`, [local, distant, blocked, suspended, group, circle]);
  await state.db.query(`INSERT INTO item_requests(user_id, title, visibility) VALUES
    ($1, 'Fixture local ask', 'town'), ($2, 'Fixture far ask', 'town'),
    ($2, 'Fixture friend ask', 'close_friends,town'), ($3, 'Fixture blocked ask', 'town'),
    ($4, 'Fixture suspended ask', 'town')`, [local, distant, blocked, suspended]);
  const params = { search: 'Fixture', session };
  const first = await get(params, readerToken);
  expect(first.status).toBe(200);
  expect(first.body.items.map(row => row.title).sort()).toEqual([
    'Fixture circle', 'Fixture friend', 'Fixture friend ask', 'Fixture group', 'Fixture local ask', 'Fixture nearby',
  ]);
  // A previously granted multi-audience post must disappear on revocation,
  // including when the request reuses its saved window.
  await state.db.query("UPDATE users SET status='suspended' WHERE id=$1", [distant]);
  const second = await get(params, readerToken);
  expect(second.body.items.map(row => row.title).sort()).toEqual(['Fixture local ask', 'Fixture nearby']);
  const hidden = await get({ search: 'Fixture blocked', summary: 'true' }, readerToken);
  expect(hidden.body.latestPostAt).toBeNull();
});

it('filters listings, Wanted and summaries by the same single or multiple categories', async () => {
  const tools = '00000000-0000-0000-0000-000000000001', kitchen = randomUUID(), other = randomUUID();
  const neighbor = randomUUID(), reader = randomUUID();
  const readerToken = jwt.sign({userId:reader}, process.env.JWT_SECRET);
  await state.db.query('INSERT INTO users(id) VALUES ($1), ($2)', [neighbor, reader]);
  await state.db.query(`INSERT INTO listings(owner_id,title,category_id,visibility) VALUES
    ($1,'Filter drill',$2,'town'), ($1,'Filter mixer',$3,'town'),
    ($1,'Filter kayak',$4,'town'), ($1,'Filter hidden',$2,'private')`, [neighbor,tools,kitchen,other]);
  await state.db.query(`INSERT INTO item_requests(user_id,title,category_id) VALUES
    ($1,'Filter saw',$2), ($1,'Filter toaster',$3), ($1,'Filter tent',$4)`, [neighbor,tools,kitchen,other]);
  const single = await get({categoryId:tools, search:'Filter'}, readerToken);
  expect(single.status).toBe(200);
  expect(single.body.items.map(row => row.title).sort()).toEqual(['Filter drill','Filter saw']);
  expect(single.body.items.find(row => row.type === 'request')).toMatchObject({ categoryId: tools });
  const categoryId = [tools,kitchen,...Array.from({length:12}, () => randomUUID())].join(',');
  const result = await get({categoryId,layout:'sections',session:randomUUID()}, readerToken);
  expect(result.status).toBe(200);
  expect(result.body.items.map(row => row.title).sort()).toEqual(['Filter drill','Filter mixer']);
  expect(result.body.requests.map(row => row.title).sort()).toEqual(['Filter saw','Filter toaster']);
  expect(result.body.requests.find(row => row.title === 'Filter toaster')).toMatchObject({ categoryId: kitchen });
  const summary = await get({categoryId:randomUUID(), summary:'true'}, readerToken);
  expect(summary.status).toBe(200);
  expect(summary.body.latestPostAt).toBeNull();
});

it('rejects malformed and excessive category lists before running feed queries', async () => {
  const id = randomUUID();
  for (const categoryId of ['abc', id + ',', id + ',abc', [id,id], Array(41).fill(id).join(',')]) {
    expect((await get({categoryId})).status).toBe(400);
  }
});

it('limits owner listings to the matching tab and excludes private, unavailable, legacy and moderated posts', async () => {
  const reader = randomUUID(), neighbor = randomUUID(), reserved = randomUUID();
  const readerToken = jwt.sign({ userId: reader }, process.env.JWT_SECRET);
  const neighborToken = jwt.sign({ userId: neighbor }, process.env.JWT_SECRET);
  await state.db.query('INSERT INTO users(id) VALUES ($1),($2)', [reader, neighbor]);
  await state.db.query(`INSERT INTO listings(owner_id,title,listing_type,visibility,status,is_available,privacy_version,moderation_removed_at) VALUES
    ($1,'AirPods gift','giveaway','close_friends','active',true,1,NULL),
    ($1,'AirPods loan','lend','town','active',true,1,NULL),
    ($1,'AirPods sale','sell','town','active',true,1,NULL),
    ($1,'AirPods paused','giveaway','town','paused',true,1,NULL),
    ($1,'AirPods claimed','giveaway','town','given_away',false,1,NULL),
    ($1,'AirPods unavailable','giveaway','town','active',false,1,NULL),
    ($1,'AirPods legacy','giveaway','town','active',true,0,NULL),
    ($1,'AirPods removed','giveaway','town','active',true,1,NOW()),
    ($1,'AirPods private','giveaway','private','active',true,1,NULL),
    ($2,'AirPods neighbor private','giveaway','private','active',true,1,NULL)`, [reader,neighbor]);
  await state.db.query(`INSERT INTO listings(id,owner_id,title,listing_type) VALUES ($1,$2,'AirPods reserved','giveaway')`, [reserved, reader]);
  await state.db.query(`INSERT INTO borrow_transactions(listing_id,borrower_id,lender_id,status) VALUES ($1,$2,$3,'approved')`, [reserved, neighbor, reader]);
  const params = { search: 'AirPods', session: randomUUID(), layout: 'sections' };
  for (const [type, title] of [['giveaway','AirPods gift'], ['listings','AirPods loan'], ['sell','AirPods sale']]) {
    const result = await get({ ...params, type }, readerToken).expect(200);
    expect(result.body).toMatchObject({ items: [{ title, isOwner: true, user: { id: reader } }], latestPostAt: null });
  }
  expect((await get({ ...params, type: 'giveaway' }, neighborToken).expect(200)).body.items).toEqual([]);
  expect((await get({ ...params, type: 'listings,giveaway,sell' }, readerToken).expect(200)).body.items).toEqual([]);
  expect((await get(params, readerToken).expect(200)).body.items).toEqual([]);
});

it('pages active requests by the viewer into Wanted only and rechecks moderation on refresh', async () => {
  const reader = randomUUID(), neighbor = randomUUID(), blocked = randomUUID();
  const readerToken = jwt.sign({ userId: reader }, process.env.JWT_SECRET);
  const neighborToken = jwt.sign({ userId: neighbor }, process.env.JWT_SECRET);
  await state.db.query('INSERT INTO users(id) VALUES ($1),($2),($3)', [reader, neighbor, blocked]);
  await state.db.query('INSERT INTO user_blocks VALUES ($1,$2)', [blocked, reader]);
  await state.db.query(`INSERT INTO item_requests(user_id,title,visibility,status,expires_at,needed_until,moderation_removed_at) VALUES
    ($1,'Spare chairs','close_friends','open',NULL,NULL,NULL),
    ($1,'Spare expired','town','open',NOW() - INTERVAL '1 hour',NULL,NULL),
    ($1,'Spare past date','town','open',NULL,CURRENT_DATE - 1,NULL),
    ($1,'Spare closed','town','closed',NULL,NULL,NULL),
    ($1,'Spare removed','town','open',NULL,NULL,NOW()),
    ($2,'Spare table','town','open',NULL,NULL,NULL),
    ($3,'Spare blocked','town','open',NULL,NULL,NULL)`, [reader, neighbor, blocked]);

  const wanted = { type: 'requests', layout: 'sections', search: 'Spare', session: randomUUID(), limit: 1 };
  const first = await get(wanted, readerToken).expect(200);
  const next = await get({ ...wanted, page: 2 }, readerToken).expect(200);
  expect(first.body.hasMore).toBe(true);
  expect(next.body.hasMore).toBe(false);
  const posts = [...first.body.items, ...next.body.items];
  expect(posts.map(post => post.title).sort()).toEqual(['Spare chairs', 'Spare table']);
  expect(posts.find(post => post.isOwner)).toMatchObject({ title: 'Spare chairs', user: { id: reader } });

  const own = { ...wanted, search: 'Spare chairs' };
  expect((await get(own, neighborToken).expect(200)).body.items).toEqual([]);
  expect((await get({ ...own, visibility: 'town' }, readerToken).expect(200)).body.items).toEqual([]);
  expect((await get({ ...own, summary: 'true' }, readerToken).expect(200)).body.latestPostAt).toBeNull();
  expect((await get({ search: own.search }, readerToken).expect(200)).body.items).toEqual([]);
  expect((await get(own, readerToken).expect(200)).body).toMatchObject({ items: [{ isOwner: true }], latestPostAt: null });
  await state.db.query("UPDATE item_requests SET status='closed', moderation_removed_at=NOW() WHERE user_id=$1", [reader]);
  expect((await get(own, readerToken).expect(200)).body.items).toEqual([]);
});
