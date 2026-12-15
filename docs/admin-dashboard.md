# Borrowhood admin

Open [the dashboard](https://borrowhood-production.up.railway.app/admin) or use **Profile → Admin → Dashboard**. The shortcut opens the browser without an app token. Sign in with a password-enabled Borrowhood account that already has the admin role. Apple and Google sign-in alone do not supply a password. Signing out of the dashboard ends its separate session.

## Daily checks

- Start with **Overview**. Pick 7, 30 or 90 calendar days and select a metric to change the daily chart. Hover, tap or use arrow keys to inspect a day. The final dashed segment covers the unfinished UTC day. Small trend lines cover completed days. The download button saves daily counts only.
- **Needs attention** opens the corresponding queue. Open reports exclude pending appeals, which have their own row. Overdue returns exclude sales and giveaways. Select **Disputes** to review the evidence and make a decision.
- **Growth & verification** follows people who signed up during the selected period. Milestones are independent, and the feed window caps at 30 days because old events expire. Verification access counts separate live Apple purchases, revocations, sandbox activity and free grants. They do not measure revenue.
- The community lists show current records across dates. Search by visible text or ID, then select the short ID to copy the full reference. Only eligible, visible Town titles appear. These lists exclude private drafts, conversation contents, evidence, identity documents and street addresses. A dispute detail can include the reported content and submitted evidence.
- **Messages** counts direct and neighborhood messages, including replies. Post comments are separate. Active members are distinct people who posted, commented, started a plan, sent a message or requested an exchange. Reading alone does not count.

## Manage a member

Open [Members](https://borrowhood-production.up.railway.app/admin#members) and search by name or ID. Select **Manage** to check the member’s active exchanges, identity status, recent reports and account history. An unverified member can have an active account.

- **Add note** records context for other admins. **Sign out everywhere** invalidates current app sessions and allows a new sign-in.
- **Suspend account** blocks access until an admin restores it. Check any active exchanges before confirming. Suspension leaves existing exchanges in place.
- To restore access, filter by **Suspended**. Use **Restore account** for a direct suspension or follow **Suspension report** to reverse the decision on its original case. Restoring access does not clear a separate borrowing restriction.

Each action requires a private note of 10–2,000 characters and records who made the change and when. Admin accounts are protected. The member view shows the latest 10 reports about the account and the latest 25 account actions.

## Review disputes

The [dispute queue](https://borrowhood-production.up.railway.app/admin#disputes) opens on pending cases with appeals first. Use **All disputes** for past decisions. Old report and dispute bookmarks still open the dashboard. Select **Review** to see the report, submitted photos, people involved, prior decisions and available actions. Selecting a person opens their member record. Use the back arrow to return to the case.

- For an **item not returned**, review the exchange and borrower’s response. Confirm only after the borrower responds or the 48-hour window closes. A report resolved by return or extension cannot be confirmed. Decide pending appeals before considering further restrictions. A borrowing restriction applies to new borrowing. Both participants receive an update and can read your decision note. Write 10–2,000 characters.
- For **damage or safety**, check who filed the report. Borrowers can report damage themselves. You can dismiss or reopen a case, remove eligible reported content, or suspend and restore the reported account. Check the removal confirmation carefully, including whether it covers replies. Only admins can see safety review notes. Write 3–2,000 characters.
- Ask another admin to decide any case involving you. If a record changes or a save cannot be confirmed, reload the record and check the history before acting again. The dashboard does not issue charges or refunds.

## Health and boundaries

The browser refreshes the current page every minute while visible. Aggregate windows share a cache for up to a minute. One service instance reports its own 15-minute API traffic and resets those counters on restart. A database outage can prevent authentication itself. Use external hosting health checks for outages. Mobile crashes, App Store analytics and the receipt of a push by a human are outside this dashboard.

Health flags server errors, database pool waiters, unavailable telemetry, failed push jobs from the last 24 hours, missing scheduler leadership, overdue delivery work over two minutes or rank work over five minutes. Device deletion can remove old delivery history. A push receipt reports provider acceptance only.

## Release checks

The web app ships with the server. Its static page contains no member data or third-party resources. Dashboard reads and decisions require a same-origin request with a separate secure cookie, current admin role and active account. Sessions have a fixed 30-minute lifetime. Startup creates the admin session and member action tables and a delivery time index. No role changes or data backfills are required.

Before release, run the server test suite with PostgreSQL and PostGIS, and the full mobile tests. On disposable fixtures verify login denial for ordinary accounts, all three periods, filtered queues, page navigation, chart keyboard controls, CSV totals, phone layout and logout. Test confirmation, stale decisions, reported content removal, case and account history, session revocation, and restoration on disposable records only. On production check the sign-in page and deployment health without inserting test members.
