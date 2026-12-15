import { databasePoolMetrics, query, withBackgroundDatabase } from '../utils/db.js';

// A fixed-size ring per application process. Only counts and timings survive
// a response. Never store a path, payload, header, identity or individual event.
const windowMinutes = 15;
const traffic = new Array(windowMinutes * 60);
const currentSecond = () => Math.floor(performance.now() / 1000);

export function observeAdminHealth(req, res, next) {
  if (req.method !== 'OPTIONS' && /^\/api\/(?!admin(?:\/|$))/i.test(req.path)) {
    const start = performance.now();
    res.once('finish', () => {
      const second = currentSecond();
      const index = second % traffic.length;
      if (traffic[index]?.second !== second) {
        traffic[index] = { second, requests: 0, errors: 0, total: 0, max: 0 };
      }
      const bucket = traffic[index];
      const elapsed = performance.now() - start;
      bucket.requests++;
      if (res.statusCode >= 500) bucket.errors++;
      bucket.total += elapsed;
      bucket.max = Math.max(bucket.max, elapsed);
    });
  }
  next();
}

function trafficSnapshot() {
  const earliest = currentSecond() - traffic.length + 1;
  let requests = 0, errors = 0, total = 0, max = 0;
  for (const sample of traffic) {
    if (!sample || sample.second < earliest) continue;
    requests += sample.requests;
    errors += sample.errors;
    total += sample.total;
    max = Math.max(max, sample.max);
  }
  return {
    windowMinutes, requests, errors,
    errorRate: requests ? Math.round(errors * 10000 / requests) / 100 : null,
    avgMs: requests ? Math.round(total / requests) : null,
    maxMs: requests ? Math.round(max) : null,
  };
}

// Outcomes describe remaining per-device jobs created in the last 24h.
// Device removal can cascade to jobs. A successful receipt is not a read.
const pushSql = `
  SELECT recent.*, queue.*, (SELECT count(*)::int FROM push_devices) AS devices
  FROM (
    SELECT count(*)::int AS created, COALESCE(sum(attempts), 0)::int AS attempts,
      count(*) FILTER (WHERE status='delivered')::int AS delivered,
      count(*) FILTER (WHERE status='failed')::int AS failed,
      count(*) FILTER (WHERE status='suppressed')::int AS suppressed
    FROM push_deliveries WHERE created_at >= NOW() - INTERVAL '24 hours'
  ) recent CROSS JOIN (
    SELECT count(*) FILTER (WHERE status IN ('pending', 'sending'))::int AS pending,
      count(*) FILTER (WHERE status='receipt')::int AS "awaitingReceipt",
      COALESCE(EXTRACT(EPOCH FROM NOW() - min(available_at) FILTER (
        WHERE available_at < NOW() AND (lease_until IS NULL OR lease_until < NOW())
      ))::int, 0) AS "lagSeconds"
    FROM push_deliveries WHERE status IN ('pending', 'sending', 'receipt')
  ) queue`;

// Inspect the existing schedulerLeader lock across all replicas for this
// database. Never try to acquire it on a pooled connection.
const jobsSql = `
  SELECT EXISTS (
    SELECT 1 FROM pg_locks WHERE locktype='advisory' AND granted
      AND database=(SELECT oid FROM pg_database WHERE datname=current_database())
      AND classid=0 AND objid=812771 AND objsubid=1
  ) AS "schedulerActive",
    count(*)::int AS "ranksPending",
    GREATEST(EXTRACT(EPOCH FROM NOW() - min(dirty_at))::int, 0) AS "rankLagSeconds"
  FROM neighbor_rank_pending`;

// pg's query_timeout starts after acquiring a connection. Bound the overall
// wait too, sharing outstanding reads even if a caller's deadline expires.
async function bounded(read, timeout) {
  let timer;
  try {
    return await Promise.race([
      read,
      new Promise(resolve => { timer = setTimeout(() => resolve(null), timeout); }),
    ]);
  } catch {
    // Never include driver errors or connection details in a dashboard response.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let probe;
function databaseLatency() {
  const start = performance.now();
  probe ||= query({ text: 'SELECT 1', query_timeout: 1250 })
    .then(() => Math.round(performance.now() - start))
    .finally(() => { probe = null; });
  return bounded(probe, 1500);
}

function queueReader(text) {
  let cached, expires = 0, pending;
  return () => {
    if (performance.now() < expires) return cached;
    pending ||= withBackgroundDatabase(() => query({ text, query_timeout: 2500 }))
      .then(({ rows }) => {
        cached = rows[0];
        expires = performance.now() + 30000;
        return cached;
      })
      .finally(() => { pending = null; });
    return bounded(pending, 3000);
  };
}

const readPush = queueReader(pushSql);
const readJobs = queueReader(jobsSql);

export async function getAdminHealth() {
  const latencyMs = await databaseLatency();
  const ok = latencyMs !== null;
  const [push, jobs] = ok ? await Promise.all([readPush(), readJobs()]) : [null, null];
  const database = { ok, latencyMs, ...databasePoolMetrics() };
  const activity = trafficSnapshot();
  const attention = activity.errors || database.api.waiting || database.jobs.waiting ||
    !push || push.failed || push.lagSeconds > 120 || !jobs?.schedulerActive || jobs.rankLagSeconds > 300;
  return {
    asOf: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    status: !ok ? 'unavailable' : attention ? 'attention' : 'ok',
    traffic: activity, database, push, jobs,
  };
}
