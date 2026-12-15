import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import adminSession from './adminSession.js';
import adminCases from './adminCases.js';
import adminMembers from './adminMembers.js';
import { getAdminOverview } from '../services/adminOverview.js';
import { getAdminAdoption } from '../services/adminAdoption.js';
import { getAdminRecords } from '../services/adminRecords.js';
import { getAdminHealth } from '../services/adminHealth.js';
import { logger } from '../utils/logger.js';

const router = Router();
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store').set('X-Robots-Tag', 'noindex, nofollow');
  next();
});
router.use(adminSession);
router.use(rateLimit({
  windowMs: 60_000, max: 90, keyGenerator: req => req.user.id,
  standardHeaders: true, legacyHeaders: false,
  message: { error: 'Please wait a minute before refreshing.' },
}));

router.use('/members', adminMembers);
router.use('/disputes', adminCases);

const read = getData => async (req, res) => {
  try {
    const days = req.query.days ?? '30';
    if (!['7', '30', '90'].includes(days)) return res.status(400).json({ error: 'Choose 7, 30 or 90 days.' });
    res.json(await getData(req, Number(days)));
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ error: 'Check the section, search or filters.' });
    logger.error('Admin dashboard read failed', { route: req.route.path, code: error.code || error.name });
    res.status(503).json({ error: 'This data is temporarily unavailable.' });
  }
};

router.get('/overview', read((_, days) => getAdminOverview(days)));
router.get('/adoption', read((_, days) => getAdminAdoption(days)));
router.get('/health', read(() => getAdminHealth()));
router.get('/records/:section', read(req => getAdminRecords(req.params.section, req.query, req.user.id)));

export default router;
