import { query } from '../utils/db.js';
import { legalEnabled, requireExchangeConsent, TERMS_VERSION } from './legalConsent.js';

// Keep a previous deal on its own terms. A pending request alone is not
// approval. Older rows and instant library checkouts may lack accepted_at.
// This read can only exempt a participant. The pickup service revalidates
// role, status and safety under the transaction and listing locks.
export async function requirePickupConsent(req, res, next) {
  try {
    if (legalEnabled()) {
      const { rows } = await query(`SELECT 1 FROM borrow_transactions bt
        WHERE bt.id=$1 AND (bt.borrower_id=$2 OR bt.lender_id=$2)
          AND (bt.actual_pickup_at IS NOT NULL OR
            (bt.status IN ('approved','paid') AND EXISTS (
              SELECT 1 FROM legal_legacy_members lm
              WHERE lm.user_id=$2 AND lm.version=$3
                AND COALESCE(bt.accepted_at, bt.created_at) < lm.effective_at
            )))`, [req.params.id, req.user.id, TERMS_VERSION]);
      if (rows.length) return next();
    }
    return requireExchangeConsent(req, res, next);
  } catch (error) { return next(error); }
}
