import { lockReportedPost, resolveReportContent } from '../services/contentReports.js';
import { reviewFlaggedPost } from '../services/safetyReview.js';
import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { query, withTransaction } from '../utils/db.js';
import rateLimit from 'express-rate-limit';
const router = Router();
router.use(authenticate);
const reportLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false,
  keyGenerator: req => req.user.id, message: { error: 'Please try again later or contact chris@borrowhood.net.' } });
router.get('/content/:type/:id/report', async (req, res) => {
  const { type, id } = req.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
    || !['listing','request','discussion','community_message','message'].includes(type)) {
    return res.status(400).json({ error: 'Choose valid content.' });
  }
  try {
    await resolveReportContent(type, id, req.user.id);
    const result = await query('SELECT 1 FROM content_report_submissions WHERE reporter_id=$1 AND content_type=$2 AND content_id=$3', [req.user.id,type,id]);
    res.json({ submitted: result.rows.length > 0 });
  } catch (error) { res.status(error.status || 500).json({ error: error.status ? error.message : 'Could not check report status. Please try again.' }); }
});
router.post('/content/:type/:id/:action', reportLimit, async (req, res) => {
  const { type, id, action } = req.params;
  const reasons = ['Scam or fraud','Harassment','Unsafe behavior','Inappropriate content'];
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
    || !['listing','request','discussion','community_message','message'].includes(type)
    || !['report','block'].includes(action) || (action === 'report' && !reasons.includes(req.body.reason))) {
    return res.status(400).json({ error: 'Choose valid content and a reason.' });
  }
  try {
    if (action === 'block') {
      const item = await resolveReportContent(type, id, req.user.id);
      await query('INSERT INTO user_blocks(user_id,blocked_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [req.user.id,item.author]);
    } else {
      await withTransaction(async db => {
        await lockReportedPost(db, type, id);
        const item = await resolveReportContent(type, id, req.user.id, db);
        const receipt = await db.query(`INSERT INTO content_report_submissions(reporter_id,content_type,content_id)
          VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING reporter_id`, [req.user.id,type,id]);
        if (!receipt.rows.length) return;
        await db.query(`INSERT INTO safety_reports(reporter_id,reported_id,reason,content_type,content_id,content_snapshot)
          VALUES($1,$2,$3,$4,$5,$6::jsonb)`, [req.user.id,item.author,req.body.reason,type,id,
          JSON.stringify({ title:item.title, content:item.content, photos:item.photos })]);
        await reviewFlaggedPost(db, type, id, item);
      });
    }
    res.json({ ok: true });
  } catch (error) { res.status(error.status || 500).json({ error: error.status ? error.message : 'Could not complete that action. Please try again.' }); }
});
// Return only blocks initiated by this member. Never reveal an incoming block,
// contact details, photos, or a legal name behind a chosen display name.
router.get('/blocked', async (req, res) => {
  const { after } = req.query;
  if (after !== undefined && (typeof after !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(after))) {
    return res.status(400).json({ error: 'Invalid page.' });
  }
  try {
    const { rows } = await query(`
      SELECT b.blocked_id AS id, COALESCE(NULLIF(TRIM(u.display_name), ''),
        NULLIF(TRIM(CONCAT_WS(' ', NULLIF(TRIM(u.first_name), ''), LEFT(NULLIF(TRIM(u.last_name), ''), 1) || '.')), ''),
        'Neighbor') AS name
      FROM user_blocks b JOIN users u ON u.id=b.blocked_id
      WHERE b.user_id=$1 AND ($2::uuid IS NULL OR b.blocked_id > $2)
      ORDER BY b.blocked_id LIMIT 51`, [req.user.id, after ?? null]);
    res.set('Cache-Control', 'no-store');
    res.json({ people: rows.slice(0, 50), next: rows.length > 50 ? rows[49].id : null });
  } catch {
    res.status(500).json({ error: 'Could not load blocked people.' });
  }
});
router.param('userId', async (req, res, next, id) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) || id === req.user.id) return res.status(400).json({ error: 'Choose another user' });
  try {
    const user = await query('SELECT id FROM users WHERE id=$1', [id]);
    if (!user.rows.length) return res.status(404).json({ error: 'User not found' });
    next();
  } catch { res.status(500).json({ error: 'Could not check user' }); }
});
router.get('/:userId', async (req, res) => {
  try {
    const result = await query('SELECT 1 FROM user_blocks WHERE user_id=$1 AND blocked_id=$2', [req.user.id,req.params.userId]);
    res.json({ blocked: result.rows.length > 0 });
  } catch { res.status(500).json({ error: 'Could not load settings' }); }
});
router.post('/:userId/block', async (req, res) => {
  try {
    await query('INSERT INTO user_blocks(user_id,blocked_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[req.user.id,req.params.userId]);
    res.json({ blocked: true });
  } catch { res.status(500).json({ error: 'Could not block user' }); }
});
router.delete('/:userId/block', async (req, res) => {
  try {
    await query('DELETE FROM user_blocks WHERE user_id=$1 AND blocked_id=$2',[req.user.id,req.params.userId]);
    res.json({ blocked: false });
  } catch { res.status(500).json({ error: 'Could not unblock user' }); }
});
router.post('/:userId/report', rateLimit({ windowMs: 60 * 60 * 1000, max: 10,
  standardHeaders: true, legacyHeaders: false, keyGenerator: req => req.user.id,
  message: { error: 'You have submitted several reports. Please try again later or contact chris@borrowhood.net.' },
}), async (req, res) => {
  if (!['Scam or fraud','Harassment','Unsafe behavior','Inappropriate content'].includes(req.body.reason)) return res.status(400).json({ error: 'Choose a reason' });
  try {
    await query('INSERT INTO safety_reports(reporter_id,reported_id,reason) VALUES($1,$2,$3)',[req.user.id,req.params.userId,req.body.reason]);
    res.json({ ok: true });
  } catch { res.status(500).json({ error: 'Could not send report' }); }
});
export default router;
