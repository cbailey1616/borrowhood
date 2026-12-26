import pg from 'pg';
import { AsyncLocalStorage } from 'node:async_hooks';
import logger from './logger.js';

const { Pool } = pg;

const context = new AsyncLocalStorage();
const requestDiagnostics = new AsyncLocalStorage();

// Keep only the server-generated ID and allowlisted route, never the request.
export function withRequestDiagnostics(requestId, route, callback) {
  return requestDiagnostics.run({ requestId, route }, callback);
}

const positiveInteger = (value, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : fallback;
};
const apiMax = positiveInteger(process.env.DATABASE_POOL_MAX, 10);
const connectionTimeoutMillis = positiveInteger(process.env.DATABASE_CONNECTION_TIMEOUT_MS, 5000);
const waitingLimit = process.env.DATABASE_POOL_WAITING_MAX?.trim() === '0'
  ? 0 : positiveInteger(process.env.DATABASE_POOL_WAITING_MAX, 20 * apiMax);

function connectionOptions(name) {
  return {
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis,
    statement_timeout: 15000, idle_in_transaction_session_timeout: 30000,
    application_name: `borrowhood-${name}`,
  };
}

// A session-level advisory lock must never be returned to a general-purpose pool.
export function createSchedulerSession() {
  return new pg.Client({ ...connectionOptions('scheduler'), keepAlive: true, query_timeout: 5000 });
}

function createPool(max, name) {
  const value = new Pool({ ...connectionOptions(name), max, idleTimeoutMillis: 30000 });
  value.on('error', error => logger.error('Database connection failed', { pool: name, code: error.code || 'unknown' }));
  return value;
}
export const pool = createPool(apiMax, 'api');

// Check only at HTTP admission. A request already in progress may still need
// multiple queries to complete a write. Background work has a separate pool.
export function apiPoolBacklogged() {
  return waitingLimit > 0 && pool.idleCount === 0 && pool.waitingCount >= waitingLimit;
}

let backgroundPool;
export function withBackgroundDatabase(callback) {
  backgroundPool ||= createPool(positiveInteger(process.env.BACKGROUND_DATABASE_POOL_MAX, 8), 'jobs');
  return context.run(backgroundPool, callback);
}
export function databasePoolMetrics() {
  const stats = value => ({ total: value?.totalCount || 0, idle: value?.idleCount || 0, waiting: value?.waitingCount || 0 });
  return { api: stats(pool), jobs: stats(backgroundPool) };
}
export async function closeDatabase() {
  await Promise.all([pool.end(), backgroundPool?.end()]);
}

// Helper for single queries
export async function query(text, params) {
  const target = context.getStore() || pool;
  const waitingAtStart = target.waitingCount;
  const idleAtStart = target.idleCount;
  const totalAtStart = target.totalCount;
  const start = Date.now();
  const result = await target.query(text, params);
  const duration = Date.now() - start;
  if (duration > 100) {
    // Pool.query includes connection acquisition. Queue snapshots describe
    // pool pressure, not the wait time of this particular statement.
    logger.warn('Slow database query', {
      ...requestDiagnostics.getStore(),
      pool: target === pool ? 'api' : 'jobs',
      waitingAtStart, idleAtStart, totalAtStart, waitingAtEnd: target.waitingCount,
      durationMs: duration, rows: result.rowCount,
    });
  }
  return result;
}

// Helper for transactions
export async function withTransaction(callback) {
  const client = await (context.getStore() || pool).connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

export default { pool, query, withTransaction };
