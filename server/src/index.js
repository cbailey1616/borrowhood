import 'dotenv/config';
import projectRoutes from './routes/projects.js';
import returnRecoveryRoutes from './routes/returnRecovery.js';
import { protectMediaResponses, servePrivatePhoto, blockPublicListingPhoto, assertPrivatePhotoStorage } from './services/privatePhotos.js';
import insightsRoutes from './routes/insights.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
import rateLimit from 'express-rate-limit';
import { logger } from './utils/logger.js';
import { runMigrations } from './utils/migrations.js';
import { ensureNotificationSchema } from './services/notificationSchema.js';
import { ensurePublicationSchema } from './services/publicationReceipts.js';
import { ensureVerificationPurchaseSchema } from './services/verificationPurchases.js';
import { validateStripeEnvironment } from './utils/stripeGuard.js';

// Validate Stripe keys match the environment
validateStripeEnvironment();

// Routes
import authRoutes from './routes/auth.js';
import legalRoutes from './routes/legal.js';
import userRoutes from './routes/users.js';
import profileLinkRoutes from './routes/profileLinks.js';
import communityRoutes from './routes/communities.js';
import listingRoutes from './routes/listings.js';
import transactionRoutes from './routes/transactions.js';
import disputeRoutes from './routes/disputes.js';
import notificationRoutes from './routes/notifications.js';
import webhookRoutes from './routes/webhooks.js';
import appleNotificationRoutes from './routes/appleNotifications.js';
import requestRoutes from './routes/requests.js';
import messageRoutes from './routes/messages.js';
import safetyRoutes from './routes/safety.js';
import safetyAdminRoutes from './routes/safetyAdmin.js';
import adminDashboardRoutes from './routes/adminDashboard.js';
import { ensureAdminSessionSchema } from './routes/adminSession.js';
import { ensureAdminMemberSchema } from './services/adminMembers.js';
import { observeAdminHealth } from './services/adminHealth.js';
import adminReportsRoutes from './routes/adminReports.js';
import uploadRoutes from './routes/uploads.js';
import discussionRoutes from './routes/discussions.js';
import requestDiscussionRoutes from './routes/requestDiscussions.js';
import feedRoutes from './routes/feed.js';
import sustainabilityRoutes from './routes/sustainability.js';
import badgeRoutes from './routes/badges.js';
import bundleRoutes from './routes/bundles.js';
import circleRoutes from './routes/circles.js';
import seasonalRoutes from './routes/seasonal.js';
import availabilityRoutes from './routes/availability.js';
import libraryRoutes from './routes/library.js';
import subscriptionRoutes from './routes/subscriptions.js';
import paymentMethodRoutes from './routes/paymentMethods.js';
import savedRoutes from './routes/saved.js';
import categoryRoutes from './routes/categories.js';
import referralRoutes from './routes/referrals.js';
import identityRoutes from './routes/identity.js';
import paymentRoutes from './routes/payments.js';
import rentalRoutes from './routes/rentals.js';
import onboardingRoutes from './routes/onboarding.js';
import earningsRoutes from './routes/earnings.js';
import { startScheduler } from './services/scheduler.js';
import { healthCheck, checkApiCapacity } from './services/health.js';
import { observeRequest, startPoolMonitoring } from './services/observability.js';
import { closeDatabase, createSchedulerSession } from './utils/db.js';
import { electScheduler } from './services/schedulerLeader.js';
import { IDENTITY_RETURN_PATH, serveIdentityReturn } from './services/identityReturn.js';

const app = express();

// Trust proxy for rate limiting behind reverse proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());
app.use(observeRequest);
app.use(observeAdminHealth);

// CORS configuration
const ALLOWED_ORIGINS = process.env.NODE_ENV === 'production'
  ? ['https://borrowhood.com', 'https://www.borrowhood.com', 'https://borrowhood-production.up.railway.app']
  : true;
app.use(cors({
  origin: ALLOWED_ORIGINS,
  credentials: true,
}));

// Rate limiting
const isProduction = process.env.NODE_ENV === 'production';
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProduction ? 1000 : 5000,
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health',
});

// Rate limit for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProduction ? 20 : 100,
  message: { error: 'Too many login attempts. Please wait 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter rate limit for Stripe/payment endpoints
const stripeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // Strict — payment creation is expensive
  message: { error: 'Too many payment requests. Please wait before trying again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply general rate limiting to all requests
app.use(limiter);

// Apply stricter rate limiting to auth routes
app.use('/api/auth', authLimiter);

// Apply strict rate limiting to Stripe-related endpoints
app.use('/api/payments', stripeLimiter);
app.use('/api/subscriptions', stripeLimiter);
app.use('/api/identity', stripeLimiter);
app.use('/api/rentals', stripeLimiter);

// Reject new API work before parsing bodies or starting writes. Health probes
// and webhook deliveries have their own paths and stay outside this check.
app.use('/api', checkApiCapacity);

// Stripe webhooks need raw body (before JSON parsing)
app.use('/webhooks/stripe', express.raw({ type: 'application/json' }));

// Parse JSON for all other routes
app.use(express.json({ limit: '10mb' }));

app.use('/api', protectMediaResponses);
app.get('/api/private-photos/:token', servePrivatePhoto);

// Serve uploaded files (for local development without S3)
app.use('/uploads', blockPublicListingPhoto, express.static(path.join(__dirname, '../uploads')));

// The entire dashboard, including dispute review, uses the same protected shell.
app.use('/admin', (req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow').set('Cache-Control', 'private, no-store');
  res.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  res.set('X-Frame-Options', 'DENY');
  next();
});
app.get(['/admin/disputes', '/admin/disputes.html'], (_req, res) => res.redirect('/admin#disputes'));
app.get('/admin', (_req, res) => res.sendFile(path.join(__dirname, '../public/admin/index.html')));

// Serve legal pages (terms, privacy)
app.use(profileLinkRoutes);
// Opt-in local QA only. A draft must never be exposed by production.
if (process.env.NODE_ENV === 'development' && process.env.BORROWHOOD_LOCAL_LEGAL_PREVIEW === '1') {
  app.get('/legal/terms-2027-01-v1.html', (_req, res) => {
    res.set('Cache-Control', 'no-store').sendFile(path.join(__dirname, '../../docs/legal/terms-2027-01-review.html'));
  });
}
app.use(express.static(path.join(__dirname, '../public')));
app.get('/terms', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/terms.html'));
});
app.get('/privacy', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/privacy.html'));
});

// Stripe accepts the HTTPS page; it resumes the app's existing auth callback.
app.get(IDENTITY_RETURN_PATH, serveIdentityReturn);

// Stripe Connect return — user taps Done in Safari to return to app
app.get('/connect/return', (req, res) => {
  res.send(`<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Payout Setup — Borrowhood</title>
<style>
  body{font-family:-apple-system,system-ui,sans-serif;background:#0D1F12;color:#E8E4DC;
  display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}
  .card{max-width:360px}
  h1{font-size:24px;margin:0 0 8px}
  p{color:#9CA38F;line-height:1.5;margin:0 0 24px}
  .icon{font-size:64px;margin-bottom:16px}
  .sub{color:#6B7A5E;font-size:13px}
</style>
</head><body>
<div class="card">
  <div class="icon">&#x2705;</div>
  <h1>Payout Setup Complete</h1>
  <p>Your payout account has been set up. Tap <strong>Done</strong> in the top corner to return to Borrowhood.</p>
  <p class="sub">Your payout status will update automatically.</p>
</div>
</body></html>`);
});

// Stripe Connect refresh — onboarding link expired
app.get('/connect/refresh', (req, res) => {
  res.send(`<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Payout Setup — Borrowhood</title>
<style>
  body{font-family:-apple-system,system-ui,sans-serif;background:#0D1F12;color:#E8E4DC;
  display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}
  .card{max-width:360px}
  h1{font-size:24px;margin:0 0 8px}
  p{color:#9CA38F;line-height:1.5;margin:0 0 24px}
  .icon{font-size:64px;margin-bottom:16px}
  .sub{color:#6B7A5E;font-size:13px}
</style>
</head><body>
<div class="card">
  <div class="icon">&#x1F504;</div>
  <h1>Session Expired</h1>
  <p>Your onboarding session expired. Tap <strong>Done</strong> in the top corner to return to Borrowhood and try again.</p>
  <p class="sub">Your payout status will update automatically.</p>
</div>
</body></html>`);
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/legal', legalRoutes);
app.use('/api/users', userRoutes);
app.use('/api/communities', communityRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/disputes', disputeRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/safety', safetyRoutes);
app.use('/api/admin/dashboard', adminDashboardRoutes);
app.use('/api/admin/safety-reports', safetyAdminRoutes);
app.use('/api/admin/reports', adminReportsRoutes);
app.use('/api/return-help', returnRecoveryRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/sustainability', sustainabilityRoutes);
app.use('/api/badges', badgeRoutes);
app.use('/api/bundles', bundleRoutes);
app.use('/api/circles', circleRoutes);
app.use('/api/seasonal', seasonalRoutes);
app.use('/api/listings', availabilityRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/payment-methods', paymentMethodRoutes);
app.use('/api/saved', savedRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/listings', discussionRoutes);
app.use('/api/requests', requestDiscussionRoutes);
app.use('/api/referrals', referralRoutes);
app.use('/api/identity', identityRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/rentals', rentalRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/insights', insightsRoutes);
app.use('/api/earnings', earningsRoutes);
app.use('/webhooks', webhookRoutes);
app.use('/webhooks', appleNotificationRoutes);

// Health check
app.get('/health', healthCheck);


// Error handling
app.use((err, req, res, next) => {
  logger.error('Unhandled request error', { code: err.code || err.name });
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

const PORT = process.env.PORT || 3000;

// Run migrations before starting server
runMigrations().then(ensureNotificationSchema).then(ensurePublicationSchema)
  .then(ensureVerificationPurchaseSchema).then(ensureAdminSessionSchema).then(ensureAdminMemberSchema)
  .then(assertPrivatePhotoStorage).then(() => {
  let stopScheduler;
  const stopMonitoring = startPoolMonitoring();
  const server = app.listen(PORT, '0.0.0.0', () => {
    logger.info(`Borrowhood server running on port ${PORT}`);
    if (process.env.SCHEDULER_ENABLED !== 'false') stopScheduler = electScheduler(createSchedulerSession, startScheduler);
  });
  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    stopMonitoring();
    const deadline = setTimeout(() => process.exit(1), 25000);
    deadline.unref();
    await Promise.all([new Promise(resolve => server.close(resolve)), stopScheduler?.()]);
    await closeDatabase();
    clearTimeout(deadline);
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}).catch(error => {
  logger.error('Server startup blocked by migration/storage readiness check', { message: error.message });
  process.exit(1);
});
