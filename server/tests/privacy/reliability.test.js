import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
const state=vi.hoisted(()=>({pools:[],jobsBlocked:false,release:null}));
vi.mock('pg',()=>({default:{Pool:class {
  constructor(config){this.config=config;this.handlers={};state.pools.push(this);}
  on(name,fn){this.handlers[name]=fn;}
  async query(){if(this.config.application_name==='borrowhood-jobs'&&state.jobsBlocked)await new Promise(resolve=>{state.release=resolve;});return {rows:[{pool:this.config.application_name}]};}
  async connect(){return {query:this.query.bind(this),release(){}};}
  async end(){}
}}}));
vi.mock('../../src/utils/logger.js',()=>({default:{warn:vi.fn(),error:vi.fn()}}));
import {query,withBackgroundDatabase,pool} from '../../src/utils/db.js';
import {healthCheck} from '../../src/services/health.js';
import {safeRoute, observeRequest} from '../../src/services/observability.js';
import logger from '../../src/utils/logger.js';
const app=express();app.get('/health',healthCheck);
afterEach(()=>{vi.restoreAllMocks();state.jobsBlocked=false;state.release?.();});
it('serves API database work while a background connection is blocked',async()=>{
  state.jobsBlocked=true;
  const background=withBackgroundDatabase(()=>query('SELECT 1'));
  const response=await query('SELECT 1');
  expect(response.rows[0].pool).toBe('borrowhood-api');
  state.release();
  expect((await background).rows[0].pool).toBe('borrowhood-jobs');
  expect((await query('SELECT 1')).rows[0].pool).toBe('borrowhood-api');
});
it('reports database outages as unavailable and recovers without revealing credentials',async()=>{
  const spy=vi.spyOn(pool,'query').mockRejectedValueOnce(new Error('private database detail'));
  const failed=await request(app).get('/health');
  expect(failed.status).toBe(503);expect(failed.body).toEqual({status:'unavailable'});
  spy.mockRestore();
  expect((await request(app).get('/health')).status).toBe(200);
});
it('redacts bearer photo URLs and identifiers from request diagnostics',()=>{
  expect(safeRoute('/api/private-photos/private-bearer-token')).toBe('/api/private-photos/:token');
  expect(safeRoute('/api/users/11111111-1111-4111-8111-111111111111')).toBe('/api/users/:id');
  expect(safeRoute('/api/rentals/123/approve')).toBe('/api/rentals/:id/approve');
  expect(safeRoute('/api/messages/conversations/name@example.com')).toBe('/api/messages/conversations/:id');
  expect(safeRoute('/api/unrecognized-token/secret')).toBe('/api/other');
  expect(safeRoute('/invite/secret')).toBe('other');
});

it('attributes concurrent slow queries without logging paths, SQL or request data', async () => {
  logger.warn.mockClear();
  let clock = 1000;
  vi.spyOn(Date, 'now').mockImplementation(() => clock);
  const finish = [];
  const pending = vi.spyOn(pool, 'query').mockImplementation(() =>
    new Promise(resolve => finish.push(resolve)));
  const run = path => {
    const req = { method: 'GET', path, headers: { 'x-request-id': 'spoofed', authorization: 'secret' },
      query: { token: 'secret' }, body: { email: 'private@example.com' } };
    const res = { set: vi.fn(), once: vi.fn() };
    const promise = observeRequest(req, res, () => query('SELECT private_column WHERE name = $1', ['secret']));
    expect(res.set).toHaveBeenCalledWith('X-Request-Id', expect.stringMatching(/^[a-f0-9-]{36}$/));
    return { promise, requestId: res.set.mock.calls[0][1] };
  };

  Object.assign(pool, { waitingCount: 3, idleCount: 0, totalCount: 10 });
  try {
    const photos = run('/api/private-photos/secret');
    const badge = run('/api/notifications/badge-count');
    expect(photos.requestId).not.toBe(badge.requestId);
    expect(pending).toHaveBeenCalledTimes(2);
    const jobs = withBackgroundDatabase(() => query('SELECT private_job'));
    clock += 105;
    await jobs;
    pool.waitingCount = 1;
    clock += 50;
    finish[1]({ rowCount: 1 });
    await badge.promise;
    clock += 100;
    finish[0]({ rowCount: 2 });
    await photos.promise;
    const warnings = logger.warn.mock.calls;
    expect(warnings).toHaveLength(3);
    expect(warnings[0][1]).toMatchObject({ pool: 'jobs', durationMs: 105 });
    expect(warnings[0][1]).not.toHaveProperty('requestId');
    expect(warnings[0][1]).not.toHaveProperty('route');
    expect(warnings[1]).toEqual(['Slow database query', {
      pool: 'api', route: '/api/notifications/badge-count', requestId: badge.requestId,
      waitingAtStart: 3, idleAtStart: 0, totalAtStart: 10, waitingAtEnd: 1,
      durationMs: 155, rows: 1,
    }]);
    expect(warnings[2][1]).toMatchObject({ pool: 'api', route: '/api/private-photos/:token',
      requestId: photos.requestId, durationMs: 255, rows: 2 });
    expect(JSON.stringify(warnings)).not.toMatch(/spoofed|secret|private@example|SELECT|private_column|private_job/);
  } finally {
    delete pool.waitingCount;
    delete pool.idleCount;
    delete pool.totalCount;
  }
});

it('leaves fast queries quiet and passes through pool results and errors', async () => {
  logger.warn.mockClear();
  const result = { rows: [{ ok: true }], rowCount: 1 };
  const error = new Error('pool error');
  const run = vi.spyOn(pool, 'query').mockResolvedValueOnce(result).mockRejectedValueOnce(error);
  const statement = { text: 'SELECT 1', query_timeout: 250 };
  expect(await query(statement)).toBe(result);
  expect(run).toHaveBeenCalledWith(statement, undefined);
  await expect(query('SELECT 1')).rejects.toBe(error);
  expect(logger.warn).not.toHaveBeenCalled();
});
it('shares an in-flight health probe and returns 503 within its deadline',async()=>{
  vi.useFakeTimers();
  let release;
  const spy=vi.spyOn(pool,'query').mockImplementation(()=>new Promise(resolve=>{release=resolve;}));
  const response=()=>{const res={set:vi.fn(),status:vi.fn(),json:vi.fn()};res.set.mockReturnValue(res);res.status.mockReturnValue(res);return res;};
  const a=response(),b=response();
  try{
    const checks=[healthCheck({},a),healthCheck({},b)];
    await vi.advanceTimersByTimeAsync(2000);await Promise.all(checks);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(a.status).toHaveBeenCalledWith(503);expect(b.status).toHaveBeenCalledWith(503);
    release({rows:[{}]});await Promise.resolve();
  }finally{vi.useRealTimers();}
});

async function loadCapacitySettings(waiters, timeout) {
  vi.resetModules();
  vi.stubEnv('DATABASE_POOL_MAX', '3');
  vi.stubEnv('DATABASE_POOL_WAITING_MAX', waiters);
  vi.stubEnv('DATABASE_CONNECTION_TIMEOUT_MS', timeout);
  const db = await import('../../src/utils/db.js');
  const { checkApiCapacity } = await import('../../src/services/health.js');
  db.pool.idleCount = 0;
  db.pool.waitingCount = 0;
  const api = express();
  api.use('/api', checkApiCapacity);
  api.get('/health', healthCheck);
  api.post('/webhooks/stripe', (_req, res) => res.sendStatus(204));
  return { db, api };
}

afterEach(() => vi.unstubAllEnvs());

it('rejects new API requests before work starts and recovers as the API queue clears', async () => {
  const { db, api } = await loadCapacitySettings('2', '750');
  expect(db.pool.config.connectionTimeoutMillis).toBe(750);
  const handler = vi.fn((_req, res) => res.sendStatus(201));
  api.post('/api/requests', express.json(), handler);
  db.pool.waitingCount = 1;
  await request(api).post('/api/requests').expect(201);
  db.pool.waitingCount = 2;
  const result = await request(api).post('/api/requests')
    .type('json').send('invalid JSON').expect(503);
  expect(result.headers['retry-after']).toBe('2');
  expect(result.headers['cache-control']).toBe('no-store');
  expect(result.body).toMatchObject({ code: 'SERVICE_BUSY', retryAfter: 2 });
  expect(handler).toHaveBeenCalledTimes(1);
  await request(api).get('/health').expect(200);
  await request(api).post('/webhooks/stripe').expect(204);
  db.pool.waitingCount = 0;
  await request(api).post('/api/requests').expect(201);
  expect(handler).toHaveBeenCalledTimes(2);
});

it('allows a previously admitted write to finish during saturation', async () => {
  const { db, api } = await loadCapacitySettings('1', '5000');
  const write = vi.spyOn(db.pool, 'query');
  api.post('/api/requests', async (_req, res) => {
    db.pool.waitingCount = 3;
    await db.query('SELECT 1');
    res.sendStatus(201);
  });
  await request(api).post('/api/requests').expect(201);
  await request(api).post('/api/requests').expect(503);
  expect(write).toHaveBeenCalledTimes(1);
});

it('uses safe defaults for invalid capacity settings and ignores background queue pressure', async () => {
  const { db } = await loadCapacitySettings('bad', '2147483648');
  expect(db.pool.config.connectionTimeoutMillis).toBe(5000);
  db.withBackgroundDatabase(() => {
    const jobs = state.pools.at(-1);
    jobs.waitingCount = 1000;
    jobs.idleCount = 0;
  });
  expect(db.apiPoolBacklogged()).toBe(false);
  db.pool.waitingCount = 59;
  expect(db.apiPoolBacklogged()).toBe(false);
  db.pool.waitingCount = 60;
  expect(db.apiPoolBacklogged()).toBe(true);
  db.pool.idleCount = 1;
  expect(db.apiPoolBacklogged()).toBe(false);
});

it('allows disabling API queue admission independently of connection timeouts', async () => {
  const { db } = await loadCapacitySettings('0', '0');
  db.pool.waitingCount = 1000;
  expect(db.apiPoolBacklogged()).toBe(false);
  expect(db.pool.config.connectionTimeoutMillis).toBe(5000);
});
