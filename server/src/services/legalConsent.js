// Switch only after counsel approval, publication of the versioned documents
// and release of compatible clients. Never reuse a version for revised text.
export const TERMS_VERSION = '2027-01-v1';
export const RISK_VERSION = 'exchange-2027-01-v1';
export function legalEnabled() {
  const configured = process.env.BORROWHOOD_LEGAL_VERSION;
  if (!configured) return false;
  if (configured !== TERMS_VERSION) throw new Error('Unknown Borrowhood terms version');
  return true;
}

const termsPath = '/legal/terms-' + TERMS_VERSION + '.html';
const statements = {
  terms: 'Your agreement is with Jive Labs LLC. Review the Terms before deciding. Sections 9–11 limit liability, address indemnity and include an assumption of risk and a release for ordinary negligence where lawful. Section 15 requires individual arbitration and waives jury trials and class actions, subject to small claims and other exceptions. Rights that cannot be waived remain yours.',
  risk: 'Meeting a stranger or using a defective or poorly maintained item can cause serious injury, death or property damage. Other risks include assault, fraud, theft, nonpayment and non-return. Verification, ratings and badges do not guarantee safety or honesty. Borrowhood does not inspect items or insure exchanges. Check for recalls and damage, follow instructions, arrange a safe handoff and walk away if unsure. This acknowledgment does not expand the release in Section 11.',
};
function challenge(kind, signup = false) {
  return {
    code: 'LEGAL_ACCEPTANCE_REQUIRED', kind, signup, termsPath, privacyPath: '/privacy',
    version: kind === 'terms' ? TERMS_VERSION : RISK_VERSION, statement: statements[kind],
    error: 'Review and accept the current terms and exchange notices to continue. Update Borrowhood if no prompt appears.',
  };
}
export function updateRequired() {
  return Object.assign(new Error('Please restart signup with the current Borrowhood app and Terms of Service.'),
    { status: 409, code: 'LEGAL_UPDATE_REQUIRED' });
}
export function validateSignup(acceptance, requiredVersion) {
  if (requiredVersion !== undefined && (!legalEnabled() || requiredVersion !== TERMS_VERSION)) throw updateRequired();
  if (!legalEnabled()) {
    if (acceptance !== undefined) throw updateRequired();
    return null;
  }
  if (acceptance?.accepted !== true || acceptance?.version !== TERMS_VERSION) {
    const prompt = challenge('terms', true);
    throw Object.assign(new Error(prompt.error), { status: 428, prompt });
  }
  return TERMS_VERSION;
}

export async function prepareLegalRollout(db) {
  if (!legalEnabled()) return;
  // Only the first process to insert this version can snapshot existing members.
  // Deploy with signup drained until all instances have the same version.
  await db.query(`WITH first_activation AS (
      INSERT INTO legal_rollouts (version) VALUES ($1) ON CONFLICT DO NOTHING RETURNING version
    ) INSERT INTO legal_legacy_members (user_id, version)
      SELECT u.id, a.version FROM users u CROSS JOIN first_activation a
      WHERE NOT EXISTS (SELECT 1 FROM legal_acceptances la
        WHERE la.user_id = u.id AND la.kind = 'terms' AND la.version = a.version)
      ON CONFLICT DO NOTHING`, [TERMS_VERSION]);
}

export async function saveAcceptance(client, userId, kind, source, acceptedAt = null) {
  const prompt = challenge(kind);
  await client.query(`INSERT INTO legal_acceptances (user_id,kind,version,source,statement,terms_path,accepted_at)
    VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7::timestamptz,CURRENT_TIMESTAMP))
    ON CONFLICT (user_id,kind,version) DO NOTHING`,
  [userId, kind, prompt.version, source, prompt.statement, prompt.termsPath, acceptedAt]);
}

export async function consentState(db, id) {
  const { rows: [state] } = await db.query(`SELECT
    EXISTS (SELECT 1 FROM legal_legacy_members WHERE user_id=$1 AND version=$2
      AND (notified_at IS NULL OR effective_at > CURRENT_TIMESTAMP OR
        notified_at + INTERVAL '720 hours' > CURRENT_TIMESTAMP)) AS grace,
    EXISTS (SELECT 1 FROM legal_acceptances WHERE user_id=$1 AND kind='terms' AND version=$2) AS terms,
    EXISTS (SELECT 1 FROM legal_acceptances WHERE user_id=$1 AND kind='risk' AND version=$3) AS risk`,
  [id, TERMS_VERSION, RISK_VERSION]);
  return state;
}

function guard(exchange) {
  return async (req, res, next) => {
    try {
      const wanted = req.headers['x-borrowhood-terms-version'];
      if (wanted !== undefined && (!legalEnabled() || wanted !== TERMS_VERSION)) {
        return res.status(409).json({ code: 'LEGAL_UPDATE_REQUIRED', error: 'The terms have changed. Update the app or try later.' });
      }
      if (!legalEnabled()) return next();
      const db = await import('../utils/db.js');
      const state = await consentState(db, req.user.id);
      if (state.grace) return next(); // Prior terms still apply. No record of acceptance is inferred.
      if (!state.terms) return res.status(428).json(challenge('terms'));
      if (exchange && !state.risk) return res.status(428).json(challenge('risk'));
      return next();
    } catch (err) { return next(err); }
  };
}
export const requireTermsConsent = guard(false);
export const requireExchangeConsent = guard(true);

export async function acceptCurrent(req, res, next) {
  try {
    const { kind, version, accepted } = req.body || {};
    if (!legalEnabled() || !['terms', 'risk'].includes(kind) ||
        accepted !== true || version !== challenge(kind).version) {
      return res.status(409).json({ code: 'LEGAL_UPDATE_REQUIRED', error: 'Review the current agreement and try again.' });
    }
    const { withTransaction } = await import('../utils/db.js');
    const saved = await withTransaction(async client => {
      // Serialize with deletion, including accounts that must be anonymized in place.
      const { rows } = await client.query('SELECT id FROM users WHERE id=$1 AND status IS DISTINCT FROM $2 FOR UPDATE',
        [req.user.id, 'suspended']);
      if (!rows.length) return false;
      const state = await consentState(client, req.user.id);
      if (state.grace || (kind === 'risk' && !state.terms)) return false;
      await saveAcceptance(client, req.user.id, kind, 'in_app');
      return true;
    });
    if (!saved) return res.status(409).json({ error: 'This agreement is not available for your account yet.' });
    return res.status(200).json({ kind, version, accepted: true });
  } catch (err) { return next(err); }
}
