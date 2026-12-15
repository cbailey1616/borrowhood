# Borrowhood admin

Open [the dashboard](https://borrowhood-production.up.railway.app/admin) or use **Profile → Admin → Dashboard**. The shortcut opens the browser without an app token. Sign in with a password-enabled Borrowhood account that already has the admin role. Apple and Google sign-in alone do not supply a password. Signing out of the dashboard ends its separate session.

## Daily checks

- Start with **Overview**. Pick 7, 30 or 90 calendar days and select a metric to change the daily chart. Hover, tap or use arrow keys to inspect a day. The final dashed segment covers the unfinished UTC day. Small trend lines cover completed days. The download button saves daily counts only.
- **Needs attention** opens the corresponding queue. Open reports exclude pending appeals, which have their own row. Overdue returns exclude sales and giveaways. Review case details and take moderation actions under **Profile → Admin → Reports** in the app.
- **Growth & verification** follows people who signed up during the selected period. Milestones are independent, and the feed window caps at 30 days because old events expire. Verification access counts separate live Apple purchases, revocations, sandbox activity and free grants. They do not measure revenue.
- The community lists show current records across dates. Search by visible text or ID, then select the short ID to copy the full reference. Only eligible, visible Town titles appear. The dashboard excludes private drafts, conversation contents, evidence, identity documents and street addresses.
- **Messages** counts direct and neighborhood messages, including replies. Post comments are separate. Active members are distinct people who posted, commented, started a plan, sent a message or requested an exchange. Reading alone does not count.

## Health and boundaries

The browser refreshes the current page every minute while visible. Aggregate windows share a cache for up to a minute. One service instance reports its own 15-minute API traffic and resets those counters on restart. A database outage can prevent authentication itself. Use external hosting health checks for outages. Mobile crashes, App Store analytics and the receipt of a push by a human are outside this dashboard.

Health flags server errors, database pool waiters, unavailable telemetry, failed push jobs from the last 24 hours, missing scheduler leadership, overdue delivery work over two minutes or rank work over five minutes. Device deletion can remove old delivery history. A push receipt reports provider acceptance only.

## Release checks

The web app ships with the server. Its static page contains no member data or third-party resources. Dashboard reads require a same-origin request with a separate secure cookie, current admin role and active account. Sessions have a fixed 30-minute lifetime. Startup creates the admin session table and a delivery time index. No role changes or data backfills are required.

Before release, run the server test suite with PostgreSQL and PostGIS, and the full mobile tests. On disposable fixtures verify login denial for ordinary accounts, all three periods, filtered queues, page navigation, chart keyboard controls, CSV totals, phone layout and logout. On production check the sign-in page and deployment health without inserting test members.
