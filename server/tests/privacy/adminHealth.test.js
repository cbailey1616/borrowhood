import { EventEmitter } from 'node:events';
import { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const run = vi.hoisted(() => vi.fn());
const pools = vi.hoisted(() => vi.fn());
vi.mock('../../src/utils/db.js', () => ({
  query: run, databasePoolMetrics: pools, withBackgroundDatabase: fn => fn(),
}));

const ready = { total: 1, idle: 1, waiting: 0 };
const healthyRow = { rows: [{ schedulerActive: true, rankLagSeconds: 0, failed: 0, lagSeconds: 0 }] };
let getAdminHealth, observeAdminHealth;
beforeEach(async () => {
  vi.resetModules();
  run.mockReset().mockResolvedValue(healthyRow);
  pools.mockReset().mockReturnValue({ api: ready, jobs: ready });
  ({ getAdminHealth, observeAdminHealth } = await import('../../src/services/adminHealth.js'));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('reads only aggregate job outcomes, current backlog and the scheduler lock in PostgreSQL', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE push_devices (token text);
      CREATE TABLE push_deliveries (status text, attempts int, created_at timestamptz, available_at timestamptz,
        lease_until timestamptz, sent_token text DEFAULT 'private-token', last_error text DEFAULT 'private-error');
      CREATE TABLE neighbor_rank_pending (dirty_at timestamptz);
      INSERT INTO push_devices VALUES ('private-device');
      INSERT INTO push_deliveries(status, attempts, created_at, available_at, lease_until) VALUES
        ('failed', 6, NOW()-INTERVAL '25 hours', NOW(), NULL),
        ('failed', 3, NOW(), NOW(), NULL),
        ('delivered', 1, NOW(), NOW(), NULL),
        ('suppressed', 1, NOW(), NOW(), NULL),
        ('receipt', 1, NOW(), NOW()+INTERVAL '15 minutes', NULL),
        ('sending', 1, NOW(), NOW()-INTERVAL '1 hour', NOW()+INTERVAL '2 minutes'),
        ('pending', 2, NOW()-INTERVAL '30 hours', NOW()-INTERVAL '5 minutes', NULL);
      INSERT INTO neighbor_rank_pending VALUES (NOW()-INTERVAL '10 minutes'), (NOW());
      SELECT pg_advisory_lock(812771);
    `);
    run.mockImplementation(({ text }) => db.query(text));
    const snapshot = await getAdminHealth();
    expect(snapshot).toMatchObject({
      status: 'attention', database: { ok: true },
      push: { devices: 1, created: 5, attempts: 7, delivered: 1, failed: 1, suppressed: 1, pending: 2, awaitingReceipt: 1 },
      jobs: { schedulerActive: true, ranksPending: 2 },
    });
    expect(snapshot.push.lagSeconds).toBeGreaterThanOrEqual(300);
    expect(snapshot.push.lagSeconds).toBeLessThan(360);
    expect(snapshot.jobs.rankLagSeconds).toBeGreaterThanOrEqual(600);
    expect(JSON.stringify(snapshot)).not.toContain('private');
    await db.exec('SELECT pg_advisory_unlock(812771)');
    const clock = performance.now();
    vi.spyOn(performance, 'now').mockReturnValue(clock + 31000);
    expect((await getAdminHealth()).jobs.schedulerActive).toBe(false);
    expect((await db.query('SELECT pg_advisory_unlock(812771) AS held')).rows[0].held).toBe(false);
  } finally {
    await db.close();
  }
}, 20000);

it('records completed API timings and 5xx counts, excluding the dashboard, probes and preflight', async () => {
  let now = 2000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const finish = (path, statusCode, duration, method = 'GET') => {
    const response = Object.assign(new EventEmitter(), { statusCode });
    const next = vi.fn();
    observeAdminHealth({ path, method }, response, next);
    expect(next).toHaveBeenCalledTimes(1);
    now += duration;
    response.emit('finish');
  };
  finish('/health', 503, 5000);
  finish('/api/admin/dashboard/health', 500, 5000);
  finish('/api/listings', 204, 2000, 'OPTIONS');
  finish('/api/private-photos/private-key', 200, 100);
  finish('/api/listings', 403, 200);
  finish('/api/messages', 503, 300);
  const snapshot = await getAdminHealth();
  expect(snapshot.status).toBe('attention');
  expect(snapshot.traffic).toEqual({
    windowMinutes: 15, requests: 3, errors: 1, errorRate: 33.33, avgMs: 200, maxMs: 300,
  });
  expect(JSON.stringify(snapshot)).not.toContain('private-key');
  now += 900000;
  expect(await getAdminHealth()).toMatchObject({
    status: 'ok', traffic: { requests: 0, errors: 0, errorRate: null, avgMs: null, maxMs: null },
  });
  finish('/api/listings', 201, 50);
  expect((await getAdminHealth()).traffic).toMatchObject({ requests: 1, errors: 0, avgMs: 50 });
});

it('bounds and combines probes during outages without exposing driver details or starting queue work', async () => {
  vi.useFakeTimers();
  let rejectProbe;
  run.mockImplementationOnce(() => new Promise((_, reject) => { rejectProbe = reject; }));
  const checks = Promise.all([getAdminHealth(), getAdminHealth()]);
  await vi.advanceTimersByTimeAsync(1500);
  for (const snapshot of await checks) {
    expect(snapshot).toMatchObject({
      status: 'unavailable', database: { ok: false, latencyMs: null }, push: null, jobs: null,
    });
  }
  expect(run).toHaveBeenCalledTimes(1);
  rejectProbe(new Error('private connection detail'));
  await vi.advanceTimersByTimeAsync(10);
  expect((await getAdminHealth()).status).toBe('ok');
});

it('shares queue reads and caches successes separately, keeping pool pressure and partial failures visible', async () => {
  run.mockResolvedValueOnce(healthyRow).mockRejectedValueOnce(new Error('secret driver error'));
  const first = await getAdminHealth();
  expect(first).toMatchObject({ status: 'attention', push: null, jobs: { schedulerActive: true } });
  expect(JSON.stringify(first)).not.toContain('secret');
  run.mockClear();
  await Promise.all([getAdminHealth(), getAdminHealth()]);
  expect(run).toHaveBeenCalledTimes(2); // one probe, one push retry
  run.mockClear();
  pools.mockReturnValue({ api: { ...ready, waiting: 1 }, jobs: ready });
  expect((await getAdminHealth()).status).toBe('attention');
  expect(run).toHaveBeenCalledTimes(1);
});

it('times out blocked queue reads independently and never fans out another pending read', async () => {
  vi.useFakeTimers();
  let unblock;
  run.mockResolvedValueOnce(healthyRow)
    .mockImplementationOnce(() => new Promise(resolve => { unblock = resolve; }));
  const first = getAdminHealth();
  await vi.advanceTimersByTimeAsync(3000);
  expect(await first).toMatchObject({
    status: 'attention', database: { ok: true }, push: null, jobs: { schedulerActive: true },
  });
  const second = getAdminHealth();
  await vi.advanceTimersByTimeAsync(10);
  unblock(healthyRow);
  expect((await second).status).toBe('ok');
  expect(run).toHaveBeenCalledTimes(4); // two API probes, one read per background queue
});
