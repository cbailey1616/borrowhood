import { randomUUID } from 'node:crypto';
import logger from '../utils/logger.js';
import { databasePoolMetrics, withBackgroundDatabase, withRequestDiagnostics, query } from '../utils/db.js';

// This middleware runs before routing. Only known labels are safe to log,
// even for unrecognized paths, bearer tokens and non-UUID identifiers.
const apiFamilies = new Set([
  'admin', 'auth', 'badges', 'bundles', 'categories', 'circles', 'communities',
  'disputes', 'earnings', 'feed', 'identity', 'insights', 'library', 'listings',
  'messages', 'notifications', 'onboarding', 'payment-methods', 'payments',
  'projects', 'referrals', 'rentals', 'requests', 'return-help', 'safety', 'saved',
  'seasonal', 'subscriptions', 'sustainability', 'transactions', 'uploads', 'users',
]);

export function safeRoute(path) {
  const [, scope, family, resource, action] = path.split('/', 5);
  if (scope === 'health') return '/health';
  if (scope === 'webhooks') return '/webhooks';
  if (scope !== 'api') return 'other';
  if (family === 'private-photos') return '/api/private-photos/:token';
  if (family === 'notifications' && resource === 'badge-count') return '/api/notifications/badge-count';
  if (family === 'messages' && resource === 'conversations') {
    return action ? '/api/messages/conversations/:id' : '/api/messages/conversations';
  }
  if (family === 'rentals' && action === 'approve') return '/api/rentals/:id/approve';
  if ((family === 'users' || family === 'transactions') && resource) return `/api/${family}/:id`;
  return apiFamilies.has(family) ? `/api/${family}` : '/api/other';
}

export function observeRequest(req, res, next) {
  const started = performance.now();
  const requestId = randomUUID();
  const route = safeRoute(req.path);
  res.set('X-Request-Id', requestId);
  res.once('finish', () => {
    const durationMs = Math.round(performance.now()-started);
    // Never log bearer URLs, query strings, request bodies, or user identities.
    const data = { requestId, method: req.method, route, status: res.statusCode, durationMs };
    if (res.statusCode >= 500) logger.error('HTTP request failed', data);
    else if (durationMs >= 1000) logger.warn('HTTP request slow', data);
  });
  return withRequestDiagnostics(requestId, route, next);
}

export function startPoolMonitoring() {
  let checking = false;
  const timer = setInterval(async () => {
    const pools = databasePoolMetrics();
    if (pools.api.waiting || pools.jobs.waiting) logger.warn('Database pool waiting', pools);
    if (checking) return;
    checking = true;
    try {
      const { rows: [lag] } = await withBackgroundDatabase(() => query(`SELECT
        (SELECT EXTRACT(EPOCH FROM NOW()-available_at)::int FROM push_deliveries
          WHERE status IN ('pending','receipt','sending') AND available_at<NOW()
          AND (lease_until IS NULL OR lease_until<NOW()) ORDER BY available_at LIMIT 1) AS push_seconds,
        (SELECT EXTRACT(EPOCH FROM NOW()-dirty_at)::int FROM neighbor_rank_pending
          ORDER BY dirty_at LIMIT 1) AS rank_seconds`));
      if (lag?.push_seconds > 120 || lag?.rank_seconds > 300) logger.warn('Background queue delayed', lag);
    } catch {
      logger.error('Background queue monitoring failed');
    } finally { checking = false; }
  }, 30000);
  timer.unref();
  return () => clearInterval(timer);
}
