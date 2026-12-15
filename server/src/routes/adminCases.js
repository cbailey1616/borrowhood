import { Router } from 'express';
import { param, validationResult } from 'express-validator';
import { getAdminCase, reviewAdminCase } from '../services/adminCases.js';

// Mounted after the dashboard's same-origin and administrator session checks.
const router = Router();
const dispute = '/:source/:id';
const identify = [param('source').isIn(['return', 'safety']), param('id').isUUID().toLowerCase()];
const run = task => async (req, res) => {
  if (!req.user?.is_admin) return res.status(403).json({ error: 'Administrator access is required.' });
  if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Choose a valid dispute.' });
  try {
    res.json(await task(req.user.id, req.params.source, req.params.id, req.body));
  } catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ error: error.message });
    res.status(503).json({ error: 'Could not confirm this dispute’s details. Refresh and try again.' });
  }
};

router.get(dispute, identify, run(getAdminCase));
router.post(dispute + '/review', identify, run(reviewAdminCase));

export default router;
