// Run from server/ with PRIVACY_PG_BIN=/path/to/postgres/bin node scripts/benchmark-members.js.
// Synthetic bursts against real Express handlers and a new local PostgreSQL cluster.
// This does not model sustained traffic, hosted resources, blob storage or push delivery.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { once } from 'node:events';

const bin = process.env.PRIVACY_PG_BIN;
assert(bin, 'Set PRIVACY_PG_BIN to the local PostgreSQL bin directory.');
const pg = (tool, ...args) =>
  promisify(execFile)(path.join(bin, tool), args, {
    env: { PATH: process.env.PATH, LANG: 'C' },
    timeout: 60000,
  });
const host = '127.0.0.1';
const socket = createServer().listen(0, host);
await once(socket, 'listening');
const port = socket.address().port;
await new Promise((resolve) => socket.close(resolve));
const dir = await mkdtemp(path.join(tmpdir(), 'borrowhood-benchmark-'));
const cluster = path.join(dir, 'data');
const password = randomUUID();
const pgCtl = (...args) => pg('pg_ctl', '-D', cluster, ...args);
const localGet = http.request.bind(http);
function readLocal(port, route, token) {
  return new Promise((resolve, reject) => {
    const req = localGet(
      {
        host,
        port,
        path: route,
        method: 'GET',
        headers: { Authorization: 'Bearer ' + token },
        signal: AbortSignal.timeout(30000),
      },
      (response) => {
        let data = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          data += chunk;
        });
        response.on('error', reject);
        response.on('end', () => {
          try {
            resolve({ status: response.statusCode, body: JSON.parse(data) });
          } catch (e) {
            reject(e);
          }
        });
      },
    );
    req.once('error', reject);
    req.end();
  });
}
const failExternal = () => {
  throw new Error('Outbound HTTP disabled in member benchmark.');
};
http.request = https.request = globalThis.fetch = failExternal;
// Never inherit a database, API token or external service configuration.
for (const key of Object.keys(process.env)) if (key !== 'PATH') delete process.env[key];
Object.assign(process.env, {
  DATABASE_URL: `postgresql://bench:${password}@${host}:${port}/postgres`,
  NODE_ENV: 'test',
  LOG_LEVEL: 'error',
  JWT_SECRET: randomUUID(),
  AWS_EC2_METADATA_DISABLED: 'true',
  ENABLE_PAYMENTS: 'false',
});

async function prepare(db) {
  for (const file of [
    'tests/helpers/launch-schema.sql',
    'migrations/020_exchange_endorsements.sql',
    'migrations/023_private_message_threads.sql',
    'migrations/025_discussion_thread_controls.sql',
  ]) {
    await db.query(await readFile(new URL('../' + file, import.meta.url), 'utf8'));
  }
  // Match the relevant production indexes missing from the minimal launch fixture.
  await db.query(`
    CREATE INDEX idx_listings_owner ON listings(owner_id);
    CREATE INDEX idx_item_requests_user ON item_requests(user_id);
    CREATE INDEX idx_notifications_user ON notifications(user_id,is_read);
    CREATE INDEX idx_notifications_unread ON notifications(user_id) WHERE is_read=false;
    CREATE INDEX idx_messages_unread ON messages(conversation_id,sender_id) WHERE is_read=false;
  `);
  await (await import('../src/services/feedWindows.js')).ensureFeedWindowSchema();
  await (await import('../src/services/notificationSchema.js')).ensureNotificationSchema();
}

// Grow the same dataset in steps. Each town has 5,000 members. The timestamps
// interleave towns rather than making every new post belong to the newest town.
const member = (n) => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const conversation = (n) => '20000000-0000-4000-8000-' + String(n).padStart(12, '0');
async function seed(db, before, count) {
  const insert = (sql) => db.query(sql + ' FROM generate_series($1::int+1,$2::int) n', [before, count]);
  const uid = "('10000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid";
  const timestamp = "now()-((n*7919)%100000)*interval '1 minute'";
  await insert(
    `INSERT INTO users(id,email,city) SELECT ${uid}, 'user-'||n||'@example.invalid', 'Town '||((n-1)/5000)`,
  );
  await db.query(
    `INSERT INTO listings(owner_id,title,description,created_at)
    SELECT ${uid}, 'Ladder '||n, 'Synthetic item', ${timestamp}
    FROM generate_series($1::int+2,$2::int,2) n`,
    [before, count],
  );
  await db.query(
    `INSERT INTO item_requests(user_id,title,description,created_at)
    SELECT ${uid}, 'Wanted '||n,'Synthetic request',${timestamp}
    FROM generate_series($1::int+50,$2::int,50) n`,
    [before, count],
  );
  await insert(`INSERT INTO notifications(user_id,type,title,body,push_data)
    SELECT ${uid},'rank_up','Synthetic update','Synthetic activity',NULL`);
  await db.query(
    `INSERT INTO conversations(id,user1_id,user2_id)
    SELECT ('20000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid, ${uid},
      ('10000000-0000-4000-8000-'||lpad((n+1)::text,12,'0'))::uuid
    FROM generate_series($1::int+1,$2::int,10) n`,
    [before, count],
  );
  await db.query(
    `INSERT INTO messages(conversation_id,sender_id,content,created_at)
    SELECT c.id,c.user2_id,'Synthetic message '||j,now()-j*interval '1 minute'
    FROM conversations c CROSS JOIN generate_series(1,20) j WHERE c.user1_id > $1`,
    [member(before)],
  );
  await db.query('ANALYZE');
  const {
    rows: [totals],
  } = await db.query(`SELECT (SELECT count(*)::int FROM users) AS members,
    (SELECT count(*)::int FROM listings) AS listings,(SELECT count(*)::int FROM item_requests) AS wanted,
    (SELECT count(*)::int FROM messages) AS messages,(SELECT count(*)::int FROM notifications) AS notifications`);
  assert.deepEqual(totals, {
    members: count,
    listings: count / 2,
    wanted: count / 50,
    messages: count * 2,
    notifications: count,
  });
  return totals;
}

function timing(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const percentile = (p) => Math.round(sorted[Math.ceil(sorted.length * p) - 1]);
  return { requests: sorted.length, p50Ms: percentile(0.5), p95Ms: percentile(0.95), maxMs: percentile(1) };
}

async function burst(apiPort, jwt, members, clients) {
  const routes = {},
    errors = [];
  const users = Array.from({ length: clients }, (_, i) => {
    const n = 1 + 10 * Math.floor(((members / 10) * i) / clients);
    const token = jwt.sign({ userId: member(n) }, process.env.JWT_SECRET, { expiresIn: '5m' });
    return { token, n, session: randomUUID() };
  });
  // One sequential five-read journey per client, all clients start together.
  let peakWaiting = 0;
  const samplePool = setInterval(() => {
    peakWaiting = Math.max(peakWaiting, db.databasePoolMetrics().api.waiting);
  }, 10);
  const start = performance.now();
  await Promise.all(
    users.map(async ({ token, n, session }) => {
      const feed = '/feed?layout=sections&session=' + session;
      for (const [name, url, valid] of [
        ['home', feed, (b) => b.items?.length === 20 && b.page === 1],
        ['next', feed + '&page=2', (b) => b.items?.length === 20 && b.page === 2],
        [
          'dm',
          '/messages/conversations/' + conversation(n) + '?threaded=true',
          (b) => b.conversation?.id === conversation(n) && b.messages?.length === 20,
        ],
        ['activity', '/notifications?limit=50', (b) => b.notifications?.length === 1],
        ['summary', '/feed?summary=true', (b) => Boolean(b.latestPostAt)],
      ]) {
        const then = performance.now();
        try {
          const { status, body } = await readLocal(apiPort, url, token);
          if (status !== 200 || !valid(body))
            errors.push({ name, status, error: body.error || 'Unexpected response' });
        } catch (error) {
          errors.push({ name, error: error.message });
        }
        (routes[name] ||= []).push(performance.now() - then);
      }
    }),
  ).finally(() => clearInterval(samplePool));
  const durationMs = Math.round(performance.now() - start);
  return {
    clients,
    ...timing(Object.values(routes).flat()),
    errors: errors.length,
    peakWaiting,
    ...(errors.length && { firstError: errors[0] }),
    durationMs,
    routes: Object.fromEntries(Object.entries(routes).map(([name, samples]) => [name, timing(samples)])),
  };
}

let started = false,
  db,
  listener;
try {
  const pwfile = path.join(dir, 'password');
  await writeFile(pwfile, password + '\n', { mode: 0o600 });
  await pg(
    'initdb',
    '-D',
    cluster,
    '-U',
    'bench',
    '--pwfile',
    pwfile,
    '--auth=scram-sha-256',
    '--no-locale',
    '--encoding=UTF8',
  );
  await pgCtl(
    '-l',
    path.join(dir, 'pg.log'),
    '-o',
    `-h ${host} -p ${port} -c unix_socket_directories=''`,
    '-w',
    'start',
  );
  started = true;
  db = await import('../src/utils/db.js');
  await prepare(db);
  const { default: express } = await import('express');
  const { default: jwt } = await import('jsonwebtoken');
  const app = express();
  app.use((await import('../src/services/health.js')).checkApiCapacity);
  for (const route of ['feed', 'messages', 'notifications'])
    app.use('/' + route, (await import('../src/routes/' + route + '.js')).default);
  listener = app.listen(0, host);
  await once(listener, 'listening');
  const apiPort = listener.address().port;
  let previous = 0;
  for (const [members, clients] of [
    [5000, 10],
    [10000, 25],
    [100000, 100],
  ]) {
    const fixtures = await seed(db, previous, members);
    previous = members;
    const warmup = await burst(apiPort, jwt, members, 1);
    if (warmup.errors) throw new Error('Warmup failed: ' + JSON.stringify(warmup.firstError));
    // The constant 10-client baseline isolates data growth from burst size.
    for (const concurrency of new Set([10, clients])) {
      const result = await burst(apiPort, jwt, members, concurrency);
      console.log(JSON.stringify({ fixtures, ...result }));
      if (result.errors) process.exitCode = 1;
    }
  }
} finally {
  try {
    if (listener) await new Promise((resolve) => listener.close(resolve));
    if (db) await db.closeDatabase();
  } finally {
    if (started) await pgCtl('-m', 'fast', '-w', 'stop');
    await rm(dir, { recursive: true, force: true });
  }
}
