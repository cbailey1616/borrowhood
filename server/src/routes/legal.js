import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { legalEnabled, TERMS_VERSION, RISK_VERSION, acceptCurrent } from '../services/legalConsent.js';

const router = Router();
router.get('/status', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(legalEnabled() ? { enabled: true, termsVersion: TERMS_VERSION, riskVersion: RISK_VERSION } : { enabled: false });
});
router.post('/accept', authenticate, acceptCurrent);
export default router;
