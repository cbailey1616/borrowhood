import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
const state = vi.hoisted(() => ({ db: null }));
vi.mock('../../src/utils/db.js', () => ({ query: (s,p) => state.db.query(s,p), withTransaction: fn => state.db.transaction(fn) }));
vi.mock('../../src/middleware/auth.js', () => ({
 authenticate: (req,res,next) => { req.user={id:req.headers['x-user']}; next(); },
 requireVerified: (req,res,next) => next(), requireOrganizer: (req,res,next) => next(),
}));
import router from '../../src/routes/communities.js';
import { ensureCommunityMembershipSchema } from '../../src/services/communityMemberships.js';
import { ensureCommunityChatSchema, communityConversations } from '../../src/services/communityChat.js';
const app=express();app.use(express.json());app.use('/communities',router);
const a=randomUUID(),b=randomUUID(),outsider=randomUUID(),group=randomUUID(),other=randomUUID();
const url=`/communities/${group}/chat`;
const send=(user,content,extra={},community=group)=>request(app).post(`/communities/${community}/chat`).set('x-user',user).send({content,clientRequestId:randomUUID(),...extra});
beforeAll(async()=>{
 state.db=new PGlite();
 await state.db.exec(`CREATE TABLE users(id UUID PRIMARY KEY,first_name TEXT,display_name TEXT,profile_photo_url TEXT,city TEXT);
 CREATE TABLE communities(id UUID PRIMARY KEY,name TEXT,banner_url TEXT,city TEXT,is_active BOOLEAN DEFAULT true,community_type TEXT DEFAULT 'town');
 CREATE TABLE community_memberships(community_id UUID REFERENCES communities,user_id UUID REFERENCES users,role TEXT DEFAULT 'member',joined_at TIMESTAMPTZ DEFAULT NOW(),PRIMARY KEY(community_id,user_id));
 CREATE TABLE user_blocks(user_id UUID,blocked_id UUID);`);
 await ensureCommunityChatSchema();await ensureCommunityChatSchema();
 await ensureCommunityMembershipSchema();
 await state.db.query("INSERT INTO users(id,first_name) VALUES($1,'Alex'),($2,'Blair'),($3,'Outside')",[a,b,outsider]);
 await state.db.query("INSERT INTO communities(id,name) VALUES($1,'Maple'),($2,'Other')",[group,other]);
},20000);
beforeEach(async()=>{
 await state.db.query("INSERT INTO users(id,first_name) VALUES($1,'Blair') ON CONFLICT(id) DO NOTHING",[b]);
 await state.db.exec('TRUNCATE community_chat_messages,community_memberships,user_blocks RESTART IDENTITY CASCADE');
 await state.db.exec("UPDATE communities SET community_type='town', is_active=true");
 await state.db.query("INSERT INTO community_memberships(community_id,user_id,role) VALUES($1,$2,'organizer'),($1,$3,'member'),($4,$2,'organizer')",[group,a,b,other]);
});
afterAll(async()=>state.db.close());
it('restricts all operations to current members',async()=>{
 expect((await send(outsider,'hello')).status).toBe(403);
 expect((await request(app).get(url).set('x-user',outsider)).status).toBe(403);
 expect((await request(app).get(`${url}/summary`).set('x-user',outsider)).status).toBe(403);
 expect((await request(app).post(`${url}/read`).set('x-user',outsider).send({sequence:'1'})).status).toBe(403);
 expect((await request(app).patch(`${url}/preferences`).set('x-user',outsider).send({muted:true})).status).toBe(403);
 await state.db.query('DELETE FROM community_memberships WHERE user_id=$1',[b]);
 expect((await send(b,'removed')).status).toBe(403);expect(await communityConversations(b)).toEqual([]);
});
it('keeps legacy joined neighborhoods in chat and Inbox while denying inactive groups',async()=>{
 expect((await request(app).get(url).set('x-user',b)).status).toBe(200);
 expect((await communityConversations(b))[0]).toMatchObject({communityId:group,name:'Maple'});
 await state.db.query('UPDATE communities SET is_active=false WHERE id=$1',[group]);
 expect((await request(app).get(url).set('x-user',b)).status).toBe(403);
 expect((await send(b,'hidden')).status).toBe(403);
 expect(await communityConversations(b)).toEqual([]);
});
it('deduplicates retries; keeps read state private and later arrivals unread',async()=>{
 const key=randomUUID();const first=await send(a,'hello',{clientRequestId:key});expect(first.status).toBe(200);
 expect((await send(a,'hello',{clientRequestId:key})).body.id).toBe(first.body.id);
 expect((await send(a,'changed',{clientRequestId:key})).status).toBe(409);
 const page=await request(app).get(url).set('x-user',b);expect(page.body.messages).toHaveLength(1);
 expect(JSON.stringify(page.body)).not.toMatch(/isRead|readBy|lastRead/);
 await send(a,'second');await request(app).post(`${url}/read`).set('x-user',b).send({sequence:page.body.readSequence});
 expect((await communityConversations(b))[0]).toMatchObject({kind:'community',name:'Maple',unreadCount:1});
});
it('isolates threads and enforces deletion permissions',async()=>{
 const root=(await send(a,'root')).body.id;
 expect((await send(b,'reply',{parentId:root})).status).toBe(200);
 expect((await send(a,'wrong channel',{parentId:root},other)).status).toBe(404);
 expect((await request(app).get(`/communities/${other}/chat?parentId=${root}`).set('x-user',a)).status).toBe(404);
 const page=await request(app).get(url).set('x-user',b);expect(page.body.messages[0].replyCount).toBe(1);
 expect((await request(app).get(`${url}?parentId=${root}`).set('x-user',b)).body.messages).toHaveLength(2);
 expect((await request(app).delete(`${url}/${root}`).set('x-user',b)).status).toBe(403);
 const reply=(await send(b,'remove me')).body.id;
 expect((await request(app).delete(`${url}/${reply}`).set('x-user',a)).status).toBe(200);
 expect((await request(app).get(url).set('x-user',b)).body.messages[0]).toMatchObject({content:'Message removed',deleted:true});
});
it('honors blocks in history, threads, previews and badges; persists mute',async()=>{
 const root=(await send(a,'hidden')).body.id;await state.db.query('INSERT INTO user_blocks VALUES($1,$2)',[b,a]);
 expect((await request(app).get(url).set('x-user',b)).body.messages).toEqual([]);
 expect((await request(app).get(`${url}?parentId=${root}`).set('x-user',b)).status).toBe(404);
 expect((await send(b,'reply',{parentId:root})).status).toBe(404);
 expect((await communityConversations(b))[0]).toMatchObject({lastMessage:null,unreadCount:0});
 await state.db.exec('DELETE FROM user_blocks');await request(app).patch(`${url}/preferences`).set('x-user',b).send({muted:true});
 expect((await communityConversations(b))[0]).toMatchObject({muted:true,unreadCount:0});
 expect((await request(app).get(url).set('x-user',b)).body.muted).toBe(true);
});
it('paginates without duplicates and validates input',async()=>{
 await state.db.query(`INSERT INTO community_chat_messages(community_id,sender_id,content,client_request_id)
 SELECT $1,$2,'Hello',gen_random_uuid() FROM generate_series(1,55)`,[group,a]);
 const first=(await request(app).get(url).set('x-user',b)).body;expect(first.messages).toHaveLength(50);
 const older=(await request(app).get(`${url}?before=${first.nextBefore}`).set('x-user',b)).body;expect(older.messages).toHaveLength(5);
 expect(new Set([...first.messages,...older.messages].map(m=>m.id)).size).toBe(55);
 expect((await send(a,' ')).status).toBe(400);expect((await send(a,'x'.repeat(2001))).status).toBe(400);
 expect((await request(app).get(`${url}?before=bad`).set('x-user',b)).status).toBe(400);
});
it('returns a read-only overview preview scoped to that neighborhood',async()=>{
 await send(a,'First message');await send(a,'Other neighborhood',{},other);
 const preview=await request(app).get(`${url}/summary`).set('x-user',b);
 expect(preview.status).toBe(200);
 expect(preview.body).toMatchObject({communityId:group,lastMessage:'First message',unreadCount:1});
 expect((await communityConversations(b))[0].unreadCount).toBe(1);
 expect((await request(app).get(`${url}/summary`).set('x-user',b)).body.unreadCount).toBe(1);
 await state.db.query('INSERT INTO user_blocks VALUES($1,$2)',[a,b]);
 expect((await request(app).get(`${url}/summary`).set('x-user',b)).body).toMatchObject({lastMessage:null,unreadCount:0});
 await state.db.query('DELETE FROM community_memberships WHERE user_id=$1',[b]);
 expect((await request(app).get(`${url}/summary`).set('x-user',b)).status).toBe(403);
});
it('starts history at joining and preserves that boundary when join is retried',async()=>{
 await state.db.query('DELETE FROM community_memberships WHERE user_id=$1',[b]);
 const old=(await send(a,'Before joining')).body.id;
 await request(app).post(`/communities/${group}/join`).set('x-user',b).expect(200);
 const joinedAt=(await state.db.query('SELECT joined_at::text FROM community_memberships WHERE user_id=$1',[b])).rows[0].joined_at;
 expect((await request(app).get(url).set('x-user',b)).body.messages).toEqual([]);
 expect((await request(app).get(`${url}/summary`).set('x-user',b)).body).toMatchObject({lastMessage:null,unreadCount:0});
 const fresh=(await send(a,'After joining')).body.id;
 await request(app).post(`/communities/${group}/join`).set('x-user',b).expect(200);
 expect((await state.db.query('SELECT joined_at::text FROM community_memberships WHERE user_id=$1',[b])).rows[0].joined_at).toBe(joinedAt);
 expect((await request(app).get(url).set('x-user',b)).body.messages.map(m=>m.id)).toEqual([fresh]);
 expect((await request(app).get(`${url}/summary`).set('x-user',b)).body).toMatchObject({lastMessage:'After joining',unreadCount:1});
 expect((await request(app).get(url).set('x-user',a)).body.messages.map(m=>m.id)).toEqual([fresh,old]);
});
it('keeps the join boundary on every page without rounding away microseconds',async()=>{
 await state.db.query("UPDATE community_memberships SET joined_at='2026-09-26T12:00:00.123456Z' WHERE user_id=$1",[b]);
 await state.db.query(`INSERT INTO community_chat_messages(community_id,sender_id,content,client_request_id,created_at)
 SELECT $1,$2,'Before joining',gen_random_uuid(),'2026-09-26T12:00:00.123455Z'::timestamptz FROM generate_series(1,55)`,[group,a]);
 await state.db.query(`INSERT INTO community_chat_messages(community_id,sender_id,content,client_request_id,created_at)
 SELECT $1,$2,'Since joining',gen_random_uuid(),'2026-09-26T12:00:00.123456Z'::timestamptz FROM generate_series(1,55)`,[group,a]);
 const first=(await request(app).get(url).set('x-user',b)).body;
 const next=(await request(app).get(`${url}?before=${first.nextBefore}`).set('x-user',b)).body;
 expect(first.messages).toHaveLength(50);expect(next.messages).toHaveLength(5);
 expect(next.nextBefore).toBeNull();
 expect([...first.messages,...next.messages].every(m=>m.content==='Since joining')).toBe(true);
 expect((await communityConversations(b))[0].unreadCount).toBe(55);
});
it('keeps older threads out of history, direct links, previews and unread counts',async()=>{
 await state.db.query('DELETE FROM community_memberships WHERE user_id=$1',[b]);
 const root=(await send(a,'Older thread')).body.id;
 await request(app).post(`/communities/${group}/join`).set('x-user',b).expect(200);
 const reply=(await send(a,'Reply in older thread',{parentId:root})).body.id;
 expect((await request(app).get(url).set('x-user',b)).body.messages).toEqual([]);
 expect((await request(app).get(`${url}?parentId=${root}`).set('x-user',b)).status).toBe(404);
 expect((await send(b,'Reply',{parentId:root})).status).toBe(404);
 expect((await communityConversations(b))[0]).toMatchObject({lastMessage:null,unreadCount:0});
 await state.db.query("UPDATE community_memberships SET role='organizer' WHERE user_id=$1",[b]);
 expect((await request(app).delete(`${url}/${root}`).set('x-user',b)).status).toBe(403);
 expect((await request(app).delete(`${url}/${reply}`).set('x-user',b)).status).toBe(403);
 const fresh=(await send(a,'New thread')).body.id;
 expect((await send(b,'New reply',{parentId:fresh})).status).toBe(200);
 expect((await request(app).get(`${url}?parentId=${fresh}`).set('x-user',b)).body.messages).toHaveLength(2);
});
it('starts again after leaving and rejoining without reviving an old send retry',async()=>{
 const key=randomUUID();await send(b,'Earlier membership',{clientRequestId:key});
 await state.db.query('DELETE FROM community_memberships WHERE user_id=$1',[b]);
 await send(a,'While away');
 await request(app).post(`/communities/${group}/join`).set('x-user',b).expect(200);
 expect((await request(app).get(url).set('x-user',b)).body.messages).toEqual([]);
 expect((await send(b,'Earlier membership',{clientRequestId:key})).status).toBe(409);
 const fresh=(await send(b,'Joined again')).body.id;
 expect((await request(app).get(url).set('x-user',b)).body.messages.map(m=>m.id)).toEqual([fresh]);
});
it('starts legacy memberships with missing join dates at migration without changing known dates',async()=>{
 const known=(await state.db.query('SELECT joined_at::text FROM community_memberships WHERE user_id=$1 AND community_id=$2',[a,group])).rows[0].joined_at;
 await send(a,'Older archive');
 await state.db.query('UPDATE community_memberships SET joined_at=NULL WHERE user_id=$1',[b]);
 await ensureCommunityChatSchema();
 expect((await request(app).get(url).set('x-user',b)).body.messages).toEqual([]);
 expect((await state.db.query('SELECT joined_at::text FROM community_memberships WHERE user_id=$1 AND community_id=$2',[a,group])).rows[0].joined_at).toBe(known);
 const fresh=(await send(a,'After migration')).body.id;
 expect((await request(app).get(url).set('x-user',b)).body.messages.map(m=>m.id)).toEqual([fresh]);
});
it('deleting an author cannot prevent account deletion when other members replied',async()=>{
 const root=(await send(b,'root')).body.id;await send(a,'reply',{parentId:root});
 await state.db.query('DELETE FROM community_memberships WHERE user_id=$1',[b]);
 await state.db.query('DELETE FROM users WHERE id=$1',[b]);
 expect((await request(app).get(url).set('x-user',a)).status).toBe(200);
});

it('keeps neighborhood reactions scoped to visible messages, replies and current membership',async()=>{
 const root=(await send(a,'Root')).body.id;const reply=(await send(a,'Reply',{parentId:root})).body.id;
 const react=(user,id,emoji='❤️')=>request(app).post(`${url}/${id}/react`).set('x-user',user).send({emoji});
 expect((await react(b,root)).status).toBe(200);expect((await react(b,reply)).status).toBe(200);
 expect((await react(b,reply,'👍')).status).toBe(200);
 expect((await request(app).get(url).set('x-user',a)).body.messages[0].reactions).toEqual([{userId:b,emoji:'❤️'}]);
 const thread=(await request(app).get(`${url}?parentId=${root}`).set('x-user',a)).body;
 expect(thread.parent.reactions).toEqual([{userId:b,emoji:'❤️'}]);expect(thread.messages.find(m=>m.id===reply).reactions).toEqual([{userId:b,emoji:'👍'}]);
 expect((await react(outsider,root)).status).toBe(403);
 expect((await request(app).post(`/communities/${other}/chat/${root}/react`).set('x-user',a).send({emoji:'❤️'})).status).toBe(404);
 expect((await request(app).delete(`${url}/${reply}/react`).set('x-user',b)).status).toBe(200);
 await state.db.query('INSERT INTO user_blocks VALUES($1,$2)',[a,b]);
 expect((await request(app).get(url).set('x-user',a)).body.messages[0].reactions).toEqual([]);
 expect((await react(b,root)).status).toBe(404);
 await state.db.exec('DELETE FROM user_blocks');await state.db.query('UPDATE community_memberships SET joined_at=NOW()+INTERVAL \'1 second\' WHERE user_id=$1',[b]);
 expect((await react(b,reply)).status).toBe(404);
 await state.db.query('DELETE FROM community_memberships WHERE user_id=$1',[b]);expect((await react(b,root)).status).toBe(403);
});

it('does not rewrite memberships on idle polls, duplicate or stale acknowledgements', async () => {
  const ack = sequence => request(app).post(`${url}/read`).set('x-user',b).send({ sequence }).expect(200);
  const version = async () => (await state.db.query(
    'SELECT ctid::text AS version, chat_read_sequence::text AS position FROM community_memberships WHERE community_id=$1 AND user_id=$2',
    [group, b]
  )).rows[0];
  const initial = await version();
  await ack('0');
  expect(await version()).toEqual(initial);
  await send(a,'Ready for pickup');
  const { readSequence } = (await request(app).get(url).set('x-user',b)).body;
  await ack(readSequence);
  const read = await version();
  expect(read.position).toBe(readSequence);
  await ack(readSequence);
  await ack('0');
  await ack('999999999999999999');
  expect(await version()).toEqual(read);
  await send(a,'New message');
  await ack(readSequence);
  expect((await communityConversations(b))[0].unreadCount).toBe(1);
});

it('only counts replies visible in the selected neighborhood, including deleted placeholders', async () => {
  await state.db.query('INSERT INTO community_memberships(community_id,user_id) VALUES($1,$2)',[group,outsider]);
  const root=(await send(a,'Table available')).body.id;
  const removed=(await send(a,'Private detail',{parentId:root})).body.id;
  await send(b,'Can I pick up?',{parentId:root});
  await send(outsider,'Hidden reply',{parentId:root});
  await request(app).delete(`${url}/${removed}`).set('x-user',a).expect(200);
  await state.db.query('INSERT INTO user_blocks VALUES($1,$2)',[outsider,b]);
  const page = await request(app).get(url).set('x-user',b).expect(200);
  expect(page.body.messages[0]).toMatchObject({id:root,replyCount:2});
  const thread=await request(app).get(`${url}?parentId=${root}`).set('x-user',b).expect(200);
  expect(thread.body.messages.filter(m=>m.parentId===root)).toHaveLength(2);
  expect(thread.body.messages.find(m=>m.id===removed)).toMatchObject({deleted:true,content:'Message removed'});
  expect(JSON.stringify(thread.body)).not.toMatch(/Private detail|Hidden reply/);
  expect((await request(app).get(url).set('x-user',a)).body.messages[0].replyCount).toBe(3);
});

it('links Inbox previews to a reply and leaves other threads and later arrivals unread', async () => {
  const first = (await send(a, 'first')).body.id;
  const second = (await send(a, 'second')).body.id;
  const one = (await send(a, 'one', { parentId: first })).body.id;
  const two = (await send(a, 'two', { parentId: second })).body.id;
  const summary = async () => (await communityConversations(b))[0];
  const page = async (parentId) => (await request(app).get(url).query({ parentId }).set('x-user', b)).body;
  const read = (sequence, messageIds) => request(app).post(`${url}/read`).set('x-user', b).send({ sequence, messageIds });
  expect(await summary()).toMatchObject({ lastMessage: 'two', lastMessageParentId: second, unreadCount: 4 });
  const opened = await page(second);
  expect(opened.readMessageIds.sort()).toEqual([second, two].sort());
  expect((await read(opened.readSequence, [])).status).toBe(200);
  expect((await read(opened.readSequence, ['bad'])).status).toBe(400);
  expect((await summary()).unreadCount).toBe(4);
  const later = (await send(a, 'later')).body.id;
  expect((await read(opened.readSequence, [...opened.readMessageIds, later])).status).toBe(200);
  expect((await summary()).unreadCount).toBe(3);
  const roots = await page();
  expect(roots.messages.find(m => m.id === first).unreadReplyCount).toBe(1);
  expect(roots.messages.find(m => m.id === second).unreadReplyCount).toBe(0);
  expect((await read(roots.readSequence, roots.readMessageIds)).status).toBe(200);
  expect((await summary()).unreadCount).toBe(1);
  const replies = await page(first);
  expect(replies.readMessageIds).toEqual([one]);
  await read(replies.readSequence, replies.readMessageIds);
  expect((await summary()).unreadCount).toBe(0);
  expect((await state.db.query('SELECT * FROM community_chat_seen')).rows).toHaveLength(0);
});

it('hides replies to a blocked root in both Inbox and unread counts', async () => {
  await state.db.query('INSERT INTO community_memberships(community_id,user_id) VALUES($1,$2)', [group, outsider]);
  const root = (await send(a, 'root')).body.id;
  await send(outsider, 'reply', { parentId: root });
  await state.db.query('INSERT INTO user_blocks VALUES($1,$2)', [b, a]);
  expect((await communityConversations(b))[0]).toMatchObject({ lastMessage: null, lastMessageParentId: null, unreadCount: 0 });
});

it('compacts across hidden roots and blocked senders without creating a stale badge after unblock', async () => {
  await state.db.query('INSERT INTO community_memberships(community_id,user_id) VALUES($1,$2)', [group, outsider]);
  const hidden = (await send(a, 'blocked')).body.id;
  await send(outsider, 'hidden reply', { parentId: hidden });
  await state.db.query('INSERT INTO user_blocks VALUES($1,$2)', [b, a]);
  const visible = (await send(outsider, 'visible')).body.id;
  const { readSequence, readMessageIds } = (await request(app).get(url).set('x-user', b)).body;
  expect(readMessageIds).toEqual([visible]);
  await request(app).post(`${url}/read`).set('x-user', b).send({ sequence: readSequence, messageIds: readMessageIds }).expect(200);
  expect((await state.db.query('SELECT * FROM community_chat_seen')).rows).toHaveLength(0);
  await state.db.query('DELETE FROM user_blocks WHERE user_id=$1', [b]);
  expect((await communityConversations(b))[0].unreadCount).toBe(0);
  await send(a, 'new');
  expect((await communityConversations(b))[0].unreadCount).toBe(1);
});

it('does not repeatedly acknowledge an older parent outside the newest reply page', async () => {
  const parentId = (await send(a, 'Old parent')).body.id;
  await state.db.query(`INSERT INTO community_chat_messages(community_id,sender_id,content,client_request_id,parent_id)
    SELECT $1,$2,'Reply',gen_random_uuid(),$3 FROM generate_series(1,55)`,[group,a,parentId]);
  const fetchPage = async () => (await request(app).get(url).query({ parentId }).set('x-user', b)).body;
  const page = await fetchPage();
  expect(page.readMessageIds).toHaveLength(51);
  expect(page.readMessageIds).toContain(parentId);
  await request(app).post(`${url}/read`).set('x-user', b).send({ sequence: page.readSequence, messageIds: page.readMessageIds }).expect(200);
  expect((await fetchPage()).readMessageIds).toEqual([]);
  expect((await communityConversations(b))[0].unreadCount).toBe(5);
});
