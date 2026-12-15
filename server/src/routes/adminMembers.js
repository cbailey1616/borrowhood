import { Router } from 'express';
import { param, validationResult } from 'express-validator';
import { getAdminMember, reviewAdminMember } from '../services/adminMembers.js';

// Mounted only behind the dashboard's same-origin, admin-session middleware.
const router = Router();
const memberId = param('id').isUUID().toLowerCase();
const run = task => async (req, res) => {
  if (!req.user?.is_admin) return res.status(403).json({ error: 'Administrator access is required.' });
  if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'Choose a valid member.' });
  try { res.json(await task(req)); }
  catch (error) {
    if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ error: error.message });
    res.status(503).json({ error: 'Could not confirm this member’s details. Refresh and try again.' });
  }
};

router.get('/:id', memberId, run(req => getAdminMember(req.params.id)));
router.post('/:id/review', memberId, run(req => {
  const { action, version } = req.body || {};
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
  if (!['note', 'sign_out', 'suspend', 'restore'].includes(action)
    || typeof version !== 'string' || !/^[0-9a-f]{64}$/.test(version)
    || note.length > 2000 || note.includes('\0') || Array.from(note).length < 10) {
    throw Object.assign(new Error('Choose an action and add a note of 10–2,000 characters.'), { status: 400 });
  }
  return reviewAdminMember(req.user.id, req.params.id, { action, version, note });
}));

export default router;
