import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';
const state = vi.hoisted(() => ({ db: null }));
vi.mock('../../src/utils/db.js', () => ({ query: (...args) => state.db.query(...args) }));
vi.mock('../../src/middleware/auth.js', () => ({ authenticate: (req, res, next) => { req.user = { id: req.headers['x-user'] }; next(); }, requireVerified: (req,res,next)=>next(), requireAdmin:(req,res,next)=>next(), ENABLE_PAID_TIERS:false }));
vi.mock('../../src/services/stripe.js', () => ({ stripe: {}, createConnectAccount:vi.fn(), createConnectAccountLink:vi.fn(), getConnectAccount:vi.fn(), cancelPaymentIntent:vi.fn() }));
vi.mock('../../src/services/notifications.js', () => ({ sendNotification:vi.fn() }));
vi.mock('../../src/services/endorsements.js', () => ({ endorsementSummary:vi.fn(async()=>({})) }));
import users from '../../src/routes/users.js';
const owner='10000000-0000-4000-8000-000000000001', viewer='10000000-0000-4000-8000-000000000002', other='10000000-0000-4000-8000-000000000003';
const app=express();app.use(express.json());app.use('/users',users);
const get=(path,user=viewer)=>request(app).get('/users'+path).set('x-user',user);
beforeAll(async()=>{
 state.db=new PGlite();
 await state.db.exec(`CREATE TABLE users(id UUID PRIMARY KEY, first_name TEXT DEFAULT 'Neighbor', last_name TEXT DEFAULT 'Bailey', display_name TEXT, profile_photo_url TEXT, bio TEXT DEFAULT 'My bio', city TEXT DEFAULT 'Upton', state TEXT DEFAULT 'MA', latitude NUMERIC, longitude NUMERIC, status TEXT DEFAULT 'active', lender_rating NUMERIC DEFAULT 5, lender_rating_count INT DEFAULT 1, total_transactions INT DEFAULT 1, is_verified BOOLEAN DEFAULT true, created_at TIMESTAMPTZ DEFAULT NOW(), email TEXT, phone TEXT);
 CREATE TABLE user_blocks(user_id UUID, blocked_id UUID);
 CREATE TABLE friendships(id UUID DEFAULT gen_random_uuid(), user_id UUID, friend_id UUID, status TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), UNIQUE(user_id,friend_id));
 CREATE TABLE community_memberships(community_id UUID, user_id UUID, joined_at TIMESTAMPTZ DEFAULT NOW());
 CREATE TABLE ratings(ratee_id UUID,rater_id UUID,rating INT,comment TEXT,created_at TIMESTAMPTZ DEFAULT NOW());`);
},20000);
afterAll(async()=>state.db.close());
beforeEach(async()=>{
 await state.db.exec('TRUNCATE users,user_blocks,friendships,community_memberships,ratings');
 await state.db.query('INSERT INTO users(id,phone) VALUES($1,$4),($2,NULL),($3,NULL)',[owner,viewer,other,'5551234567']);
 await state.db.query("INSERT INTO friendships(user_id,friend_id,status) VALUES($1,$2,'accepted'),($2,$1,'accepted')",[owner,viewer]);
 await state.db.query('INSERT INTO community_memberships VALUES($1,$1),($1,$2)',[owner,viewer]);
 await state.db.query("INSERT INTO ratings(ratee_id,rater_id,rating,comment) VALUES($1,$2,5,'Helpful')",[owner,other]);
});
it('hides the blocker profile and ratings from the blocked viewer, including direct links, and restores access on unblock',async()=>{
 expect((await get('/'+owner)).status).toBe(200);
 await state.db.query('INSERT INTO user_blocks VALUES($1,$2)',[owner,viewer]);
 expect((await get('/'+owner)).status).toBe(404);
 expect((await get('/'+owner+'/ratings')).body).toEqual([]);
 // The initiator retains access to the other profile to reach Unblock user.
 expect((await get('/'+viewer,owner)).status).toBe(200);
 expect((await get('/'+owner,owner)).status).toBe(200);
 await state.db.exec('DELETE FROM user_blocks');
 expect((await get('/'+owner)).status).toBe(200);
 expect((await get('/'+owner+'/ratings')).body).toHaveLength(1);
});
it.each([[owner,viewer],[viewer,owner]])('filters search, suggestions, friends and phone matching after either member blocks',async(blocker,blocked)=>{
 expect((await get('/search?q=Neighbor')).body.map(u=>u.id)).toContain(owner);
 await state.db.query('INSERT INTO user_blocks VALUES($1,$2)',[blocker,blocked]);
 for(const path of ['/search?q=Neighbor','/suggested','/suggested?neighborhood='+owner,'/me/friends']) {
  const res=await get(path);expect(res.status).toBe(200);expect(res.body.map(u=>u.id)).not.toContain(owner);
 }
 const contacts=await request(app).post('/users/contacts/match').set('x-user',viewer).send({phoneNumbers:['5551234567']});
 expect(contacts.status).toBe(200);expect(contacts.body).toEqual([]);
 const friend=await request(app).post('/users/me/friends').set('x-user',viewer).send({friendId:owner});
 expect(friend.status).toBe(404);
});
it('hides blocked authors ratings on a third party profile',async()=>{
 await state.db.query("INSERT INTO ratings(ratee_id,rater_id,rating,comment) VALUES($1,$2,5,'Private from blocked user')",[other,owner]);
 await state.db.query('INSERT INTO user_blocks VALUES($1,$2)',[owner,viewer]);
 expect((await get('/'+other+'/ratings')).body).toEqual([]);
});

it.each([[owner,viewer],[viewer,owner]])('denies blocked friend acceptance without affecting unrelated requests',async(blocker,blocked)=>{
 await state.db.query("UPDATE friendships SET status='pending' WHERE user_id=$1 AND friend_id=$2",[owner,viewer]);
 const target=(await state.db.query('SELECT id FROM friendships WHERE user_id=$1 AND friend_id=$2',[owner,viewer])).rows[0].id;
 await state.db.query('INSERT INTO user_blocks VALUES($1,$2)',[blocker,blocked]);
 const accept=(id)=>request(app).post('/users/me/friend-requests/'+id+'/accept').set('x-user',viewer);
 expect((await accept(target)).status).toBe(404);
 const separate=(await state.db.query("INSERT INTO friendships(user_id,friend_id,status) VALUES($1,$2,'pending') RETURNING id",[other,viewer])).rows[0].id;
 expect((await accept(separate)).status).toBe(200);
 await state.db.exec('DELETE FROM user_blocks');
 expect((await accept(target)).status).toBe(200);
});

it.each(['none', 'pending', 'received', 'accepted'])('uses profile status %s in search, suggestions and contacts', async status => {
  if (status !== 'accepted') await state.db.exec('DELETE FROM friendships');
  if (['pending', 'received'].includes(status)) {
    const pair = status === 'pending' ? [viewer, owner] : [owner, viewer];
    await state.db.query("INSERT INTO friendships(user_id, friend_id, status) VALUES($1,$2,'pending')", pair);
  }
  const results = await Promise.all([
    get('/search?q=Neighbor'), get('/suggested'),
    request(app).post('/users/contacts/match').set('x-user', viewer).send({ phoneNumbers: ['5551234567'] }),
  ]);
  for (const result of results) {
    expect(result.status).toBe(200);
    expect(result.body.find(person => person.id === owner)).toMatchObject({
      isFriend: status === 'accepted', requestPending: status === 'pending', friendship: { status },
    });
  }
});

it('clears stale coordinates when editing town and ignores coordinate data from older clients', async () => {
  await state.db.query('UPDATE users SET latitude=43, longitude=-71, is_verified=false WHERE id=$1', [viewer]);
  const edit = body => request(app).patch('/users/me').set('x-user', viewer).send(body);
  expect((await edit({ city: 'Boston', state: 'MA', latitude: 42, longitude: -70 })).status).toBe(200);
  for (const location of [{ latitude: 42, longitude: -70 }, { latitude: 42 }, { longitude: -70 }]) {
    const response = await edit(location);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true });
  }
  expect((await edit({})).status).toBe(400);
  expect((await edit({ unsupported: true })).status).toBe(400);
  const { rows } = await state.db.query('SELECT city, state, latitude, longitude FROM users WHERE id=$1', [viewer]);
  expect(rows[0]).toEqual({ city: 'Boston', state: 'MA', latitude: null, longitude: null });
});

it('allows setup without legacy coordinate columns and still locks verified towns', async () => {
  await state.db.exec('ALTER TABLE users DROP COLUMN latitude, DROP COLUMN longitude');
  try {
    const edit = () => request(app).patch('/users/me').set('x-user', viewer).send({ city: 'Newport', state: 'RI' });
    expect((await edit()).status).toBe(403);
    await state.db.query('UPDATE users SET is_verified = false WHERE id = $1', [viewer]);
    expect((await edit()).status).toBe(200);
  } finally {
    await state.db.exec('ALTER TABLE users ADD COLUMN latitude NUMERIC, ADD COLUMN longitude NUMERIC');
  }
});

it('acknowledges a retried outgoing request without notifying the recipient twice', async () => {
  const { sendNotification } = await import('../../src/services/notifications.js');
  sendNotification.mockClear();
  const add = () => request(app).post('/users/me/friends').set('x-user', viewer).send({ friendId: other });
  expect((await add()).status).toBe(201);
  const retry = await add();
  expect(retry.status).toBe(200);
  expect(retry.body).toEqual({ success: true, status: 'pending' });
  expect(sendNotification).toHaveBeenCalledTimes(1);
});

// Standalone accounts with no shared neighborhood, phone permission or ID check.
async function newMembers() {
  await state.db.exec('TRUNCATE friendships, community_memberships');
  await state.db.query(`UPDATE users SET first_name='Samuel', last_name='Rivera', email='samrivera@gmail.com',
    city=NULL, state=NULL, phone=NULL, status='pending', is_verified=false WHERE id=$1`, [owner]);
  await state.db.query(`UPDATE users SET first_name='Jordan', last_name='Quinn', display_name='Jay', email='jay@example.org',
    city='Portland', state='OR', phone='+1 (555) 111-2233', is_verified=false WHERE id=$1`, [viewer]);
}
const findPeople = (q, who = viewer) => get('/search', who).query({ q }).expect(200);
const matchPhones = (phoneNumbers, who = viewer) => request(app).post('/users/contacts/match')
  .set('x-user', who).send({ phoneNumbers }).expect(200);

it('finds unrelated new members in either direction and returns only public names', async () => {
  await newMembers();
  for (const q of ['  saMUEL   riVERA   ', 'Sam Rivera', 'Samuel R.', 'Rivera', 'Sam R', 'SAMRIVERA@gmail.com', 'sam.rivera+news@gmail.com']) {
    const { body: results } = await findPeople(q);
    expect(results, q).toHaveLength(1);
    expect(results[0]).toEqual({
      id: owner, firstName: 'Samuel', lastName: 'R.', profilePhotoUrl: null, city: null, state: null,
      friendship: { status: 'none' }, isFriend: false, requestPending: false,
    });
  }
  for (const q of ['Jay', 'Jay Q.', 'Jordan Quinn', 'JAY@EXAMPLE.ORG']) {
    const { body: results } = await findPeople(q, owner);
    expect(results, q).toHaveLength(1);
    expect(results[0]).toMatchObject({ id: viewer, firstName: 'Jay', lastName: '' });
    expect(JSON.stringify(results)).not.toMatch(/Jordan|Quinn|example.org|555/);
  }
  expect((await matchPhones(['5551112233'])).body).toEqual([]);
  expect((await matchPhones(['5551112233'], owner)).body.map(p => p.id)).toEqual([viewer]);
});

it('handles apostrophes, multi-word names and literal punctuation without wildcard or domain searches', async () => {
  await newMembers();
  await state.db.query("UPDATE users SET first_name='Mary  Ann',last_name='O’Neil' WHERE id=$1", [owner]);
  for (const q of ["Mary Ann O'Neil", 'mary ann oneil', 'O’Neil', 'Mary O.']) {
    expect((await findPeople(q)).body.map(p => p.id), q).toEqual([owner]);
  }
  for (const q of [' ', ' a  ', '__', '%%', '@gmail.com', 'jay@example.org', 'samrivera@', 'Jordan Quinn']) {
    expect((await findPeople(q)).body, q).toEqual([]);
  }
});

it('ranks an exact name ahead of 25 similar names before the page limit', async () => {
  await newMembers();
  await state.db.exec(`INSERT INTO users(id, first_name, last_name)
    SELECT gen_random_uuid(), 'A Samuel', 'Rivera' || i FROM generate_series(1, 25) i`);
  const { body: results } = await findPeople('Samuel Rivera');
  expect(results).toHaveLength(20);
  expect(results[0].id).toBe(owner);
  expect((await findPeople('samrivera@gmail.com')).body.map(p => p.id)).toEqual([owner]);
});

it('deduplicates contact matches, tolerates malformed entries and preserves international prefixes', async () => {
  await newMembers();
  await state.db.query("UPDATE users SET phone='(555) 222-3344 ext. 10' WHERE id=$1", [owner]);
  await state.db.query("UPDATE users SET phone='+44 555 222 3344' WHERE id=$1", [other]);
  const contacts = [null, '', 123, '555', '5551112233', '+1 555-222-3344 x7', '1.555.222.3344', '5552223344'];
  const { body: matches } = await matchPhones(contacts);
  expect(matches).toHaveLength(1);
  expect(matches[0]).toMatchObject({ id: owner, matchedPhone: '5552223344', firstName: 'Samuel', lastName: 'R.' });
  expect(matches[0]).not.toHaveProperty('phone');
  expect(matches[0]).not.toHaveProperty('email');
  expect((await matchPhones(['+44 555 222 3344'])).body.map(p => p.id)).toEqual([other]);
  expect((await matchPhones(['+33 555 222 3344', null, '2223344'])).body).toEqual([]);
});

it('connects new members via search, keeps retries idempotent and shows the accepted friend on both sides', async () => {
  await newMembers();
  const add = () => request(app).post('/users/me/friends').set('x-user', viewer).send({friendId: owner});
  expect((await add()).body.status).toBe('pending');
  expect((await add()).body.status).toBe('pending');
  expect((await findPeople('Samuel')).body[0].friendship.status).toBe('pending');
  const incoming = (await findPeople('Jay', owner)).body[0].friendship;
  expect(incoming.status).toBe('received');
  expect((await get('/me/friend-requests', owner)).body.map(p => p.requestId)).toEqual([incoming.requestId]);
  await request(app).post('/users/me/friend-requests/' + incoming.requestId + '/accept').set('x-user', owner).expect(200);
  expect((await findPeople('Jay', owner)).body[0].friendship.status).toBe('accepted');
  expect((await findPeople('Samuel')).body[0].friendship.status).toBe('accepted');
  expect((await get('/me/friends', viewer)).body.map(p => p.id)).toEqual([owner]);
  expect((await get('/me/friends', owner)).body.map(p => p.id)).toEqual([viewer]);
  expect((await get('/me/friend-requests', owner)).body).toEqual([]);
});
it.each([[viewer, owner], [owner, viewer]])('respects blocks even with an exact account email or phone', async (blocker, blocked) => {
  await newMembers();
  await state.db.query('INSERT INTO user_blocks VALUES($1, $2)', [blocker, blocked]);
  expect((await findPeople('samrivera@gmail.com')).body).toEqual([]);
  expect((await findPeople('jay@example.org', owner)).body).toEqual([]);
  expect((await matchPhones(['5551112233'], owner)).body).toEqual([]);
  expect((await findPeople('Sam Rivera')).body).toEqual([]);
});
