import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { body, validationResult } from 'express-validator';
import { query } from '../utils/db.js';

const router = Router();
const cookieName = '__Secure-borrowhood-admin';
const cookieOptions = { path: '/api/admin/dashboard', httpOnly: true, secure: true, sameSite: 'strict' };
const lifetime = 30 * 60;
const digest = token => createHash('sha256').update(token).digest('hex');

// A random browser credential has no meaning to the mobile API. Store only
// its digest so logout can take effect across processes and after restarts.
export async function ensureAdminSessionSchema() {
  await query(`CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL)`);
  await query('CREATE INDEX IF NOT EXISTS admin_sessions_expiry ON admin_sessions(expires_at)');
  await query('CREATE INDEX IF NOT EXISTS admin_sessions_user ON admin_sessions(user_id)');
  await query('DELETE FROM admin_sessions WHERE expires_at <= NOW()');
}

function cookieHash(req) {
  const prefix = cookieName + '=';
  const matching = (req.get('Cookie') || '').split(';').map(p => p.trim()).filter(p => p.startsWith(prefix));
  if (matching.length !== 1) return null;
  const token = matching[0].slice(prefix.length);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? digest(token) : null;
}

// The API's general CORS configuration also allows other Borrowhood sites.
// Keep this cookie strictly same-origin, including login and logout.
router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  const origin = req.get('Origin');
  const site = req.get('Sec-Fetch-Site');
  if ((process.env.NODE_ENV === 'production' && !req.secure)
    || req.get('X-Borrowhood-Admin') !== '1'
    || (site && site !== 'same-origin')
    || (origin && origin !== `${req.protocol}://${req.get('Host')}`)
    || (req.method === 'POST' && (!origin || !req.is('application/json')))) {
    return res.status(403).json({ error: 'Open this dashboard on the Borrowhood site.' });
  }
  next();
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode !== 401,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
});

const denied = res => res.status(401).json({ error: 'Could not sign in with those administrator credentials.' });
const unavailable = res => res.status(503).json({ error: 'Could not check your session. Please try again.' });
const session = user => ({
  user: { firstName: user.first_name, lastName: user.last_name },
  expiresAt: user.expires_at,
});

// 'pending' means pending optional identity verification in Borrowhood.
const activeAdmin = "is_admin IS TRUE AND status IN ('pending', 'verified') AND password_hash <> ''";
router.post('/login', loginLimiter,
  body('email').isString().bail().trim().isLength({ max: 255 }).bail().isEmail().normalizeEmail(),
  body('password').isString().bail().notEmpty().custom(password => Buffer.byteLength(password) <= 72),
  async (req, res) => {
    if (!validationResult(req).isEmpty()) return denied(res);
    const { email, password } = req.body;
    try {
      const { rows: [user] } = await query(
        `SELECT id, password_hash FROM users WHERE email = $1 AND ${activeAdmin}`, [email]);
      // Keep missing, OAuth-only and unauthorized accounts on a bcrypt path too.
      if (!user) {
        await bcrypt.hash(password, 12);
        return denied(res);
      }
      if (!await bcrypt.compare(password, user.password_hash)) return denied(res);

      const token = randomBytes(32).toString('base64url');
      // Recheck credentials and role after bcrypt, rotate this browser's old
      // cookie, and opportunistically clear expired sessions on each login.
      const { rows: [created] } = await query(`WITH account AS (
          SELECT id, first_name, last_name FROM users
          WHERE id = $1 AND email = $2 AND password_hash = $3 AND ${activeAdmin}
          AND (token_invalidated_at IS NULL OR token_invalidated_at < NOW()) FOR SHARE
        ), cleanup AS (
          DELETE FROM admin_sessions WHERE expires_at <= NOW() OR token_hash = $4
        ), issued AS (
          INSERT INTO admin_sessions (token_hash, user_id, expires_at)
          SELECT $5, id, NOW() + $6 * INTERVAL '1 second' FROM account
          RETURNING expires_at
        )
        SELECT first_name, last_name, expires_at FROM account CROSS JOIN issued`,
      [user.id, email, user.password_hash, cookieHash(req), digest(token), lifetime]);
      if (!created) return denied(res);
      res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetime * 1000 });
      res.json(session(created));
    } catch { unavailable(res); }
  }
);

router.post('/logout', async (req, res) => {
  const hash = cookieHash(req);
  try {
    if (hash) await query('DELETE FROM admin_sessions WHERE token_hash = $1', [hash]);
    res.clearCookie(cookieName, cookieOptions).status(204).end();
  } catch { unavailable(res); }
});

// Mount this router before every dashboard data route. The browser can
// never extend expiry by polling or supply its own role or user ID.
router.use(async (req, res, next) => {
  const hash = cookieHash(req);
  if (hash) {
    try {
      const { rows: [user] } = await query(`
        SELECT u.id, u.first_name, u.last_name, u.status, u.is_admin, s.expires_at
        FROM admin_sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > NOW() AND ${activeAdmin}
        AND (u.token_invalidated_at IS NULL OR u.token_invalidated_at < s.created_at)`, [hash]);
      if (user) {
        req.user = user;
        return next();
      }
    } catch { return unavailable(res); }
  }
  return res.status(401).json({ error: 'Sign in to the admin dashboard.' });
});

router.get('/session', (req, res) => res.json(session(req.user)));

export default router;
