# Borrowhood launch • agreement checks

Applies to the EAS production and launch-qa profiles. The server switch is off by default. This change does not send a notice, enable a store, allocate native build numbers, or approve any legal text. Keep counsel drafts out of the public repository.

## Release sequence

1. Confirm final wording, scope and notice dates with counsel. Freeze an unchanging copy at https://borrowhood.co/legal/terms-2027-01-v1.html with the #prohibited-items anchor. Publish the approved current version at /terms and the privacy disclosure at /privacy, retaining past versions. Reconcile the API host's legacy public pages separately so older builds get the right operator and policy. Record the final files, hashes, screenshots, checkbox copy and supporting releases privately. Never reuse a released version for revised text.
2. Rehearse with synthetic users and disposable PostgreSQL. Run the server migrations twice. Verify signup_email_codes.terms_version, legal_acceptances, legal_rollouts and legal_legacy_members. Use a development-only copy of the review HTML in docs/legal/terms-2027-01-review.html and enable BORROWHOOD_LOCAL_LEGAL_PREVIEW=1 only on the isolated development server. Test the real production links before release. No draft belongs under public/.
3. On the test API, set BORROWHOOD_LEGAL_VERSION=2027-01-v1. Use EXPO_PUBLIC_REQUIRED_TERMS_VERSION=2027-01-v1 for the Metro session and the launch-qa profile. Use the local API host accessible to the device. Confirm GET /api/legal/status returns enabled=true, termsVersion=2027-01-v1, riskVersion=exchange-2027-01-v1. A launch client pointed at an incompatible API must reject signup and new exchanges. POST /api/auth/{provider}/existing cannot create a user.
4. Verify users can read the documents before agreeing. Test on iPhone, iPad and Android, with screen readers, large text, back gestures and interruptions. Confirm an unchecked box, disabled primary action, functioning links, cancellation with no account or transaction, and fresh consent after a version or account change. Include email code resend, Apple Hide My Email, Google, credential expiry, account linking and existing login.
5. Check private offers, Wanted replies, loans, sales, giveaways, approvals on both routes, community library, pickup, and an already-approved handoff. Confirm two separate records when applicable. Confirm no duplicate exchange after retry. Try a child car seat, a recalled item and a permitted accessory. Check cancellation, reporting, returns, deletion, and anonymization. Audit preexisting listings and image-only posts separately. Text screening cannot verify actual recall status.
6. After release authorization, stage the API deployment with the switch off. Drain account creation while synchronizing the server version across all instances. Set the approved version only after the documents are available. The first successful activation snapshots existing members exactly once. Verify the snapshot against the pre-cutover count before reopening signup. Rehearse old-client upgrade messaging, and confirm both stores have compatible clients. Coordinate the activation window. Do not strand users without an upgrade path. Keep the launch switch separate from current test-only release jobs.
7. Verify current store build numbers before signing. The checked-in version numbers are templates. Allocate fresh unused numbers for each store, verify the built manifests, test native installs and check both policy URLs from those installs. The production profile includes the version pin. The separate testflight and android-store profiles do not. Do not submit an old testing binary as the launch build.

## Existing accounts

The default for a snapshotted account with no documented notice is the previous agreement. It will not receive the new exchange prompt until eligible. The code neither sends messages nor infers assent. Only after actual individual notice by email or in the app may an authorized operator import a receipt with user ID, version, channel, communicated time and stated effective date. Use opaque receipt identifiers. Do not copy email addresses, tokens or message bodies. Reconcile every legacy row, including delivery failures. No old accounts means no notice cohort.

Use a bound, access-controlled query inside a reviewed transaction for each verified delivery. Expect one returned row. Investigate any mismatch. Never backdate, bulk-confirm delivery, or populate legal_acceptances manually.

```sql
UPDATE legal_legacy_members
SET notified_at=$3, effective_at=$4, channel=$5, receipt=$6
WHERE user_id=$1 AND version=$2 AND notified_at IS NULL
  AND $3::timestamptz <= CURRENT_TIMESTAMP
  AND $4::timestamptz >= $3::timestamptz + INTERVAL '720 hours'
RETURNING user_id, version, effective_at;
```

Use an effective date allowing at least 30 full days after communication, including daylight-saving changes. The later date promised to the member controls. The user still has to agree separately. Earlier approvals are preserved and the app rechecks prohibited items at handoff. Do not apply the new release to past conduct.

## Operations and recovery

If the document or a version is wrong, pause new activity and restore the last compatible client, versioned files and API. Do not silently remove the switch after activation, which would let legacy clients create new accounts without a record. Reconcile any accounts created during mixed-version operation. Never drop evidence tables on rollback. Current deletion paths remove both acceptance and notice rows, including on account anonymization. Decide on any legally required preservation procedure before activation.

Run server tests with npm test and node --test tests/exchangeConsent.node.mjs. Run mobile npm run test:full and repeat the legalConsent, legalLaunch, LegalConsentHost and PopupLayer suites with both jest-expo/ios and jest-expo/android. Check real PostgreSQL startup, a clean dependency install, and native signing separately from local test and bundle checks.
