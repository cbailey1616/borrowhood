-- Startup creates signup_email_codes even on installations without numbered migrations.
ALTER TABLE IF EXISTS signup_email_codes ADD COLUMN IF NOT EXISTS terms_version TEXT;
CREATE TABLE IF NOT EXISTS legal_acceptances (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('terms','risk')),
  version TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('email','apple','google','in_app')),
  statement TEXT NOT NULL,
  terms_path TEXT NOT NULL,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, kind, version)
);
-- Members present at initial activation stay on their existing agreement until
-- actual notice is documented AND the new terms are due AND affirmatively accepted.
CREATE TABLE IF NOT EXISTS legal_rollouts (
  version TEXT PRIMARY KEY,
  activated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS legal_legacy_members (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version TEXT NOT NULL REFERENCES legal_rollouts(version),
  notified_at TIMESTAMPTZ,
  effective_at TIMESTAMPTZ,
  channel TEXT CHECK (channel IN ('email','in_app')),
  receipt TEXT,
  PRIMARY KEY (user_id, version),
  CHECK ((notified_at IS NULL AND effective_at IS NULL AND channel IS NULL AND receipt IS NULL) OR
         (notified_at IS NOT NULL AND effective_at IS NOT NULL AND channel IS NOT NULL
          AND receipt IS NOT NULL AND length(trim(receipt)) > 0
          AND effective_at >= notified_at + INTERVAL '720 hours'))
);
