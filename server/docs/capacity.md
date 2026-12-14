# Borrowhood capacity checks

A user count describes stored data. Plan server capacity around concurrent activity, request mix and response times. The numbers below are local measurements on synthetic data from December 14, 2026.

## Repeat the read benchmark

From the server directory, install the locked dependencies with `npm ci`, then run the following as an unprivileged user. Set the path to a local PostgreSQL installation containing initdb and pg_ctl.

```sh
PRIVACY_PG_BIN=/usr/lib/postgresql/16/bin node scripts/benchmark-members.js
```

The script builds and removes an isolated cluster, generates its own credentials and uses loopback HTTP. It does not accept a remote database or API target. It exits nonzero if any response fails validation. Each client authenticates and reads Home, the next page, one DM conversation, activity and feed summary, in order. Clients start together after a warmup. A second run at ten clients separates changes in data size from increases in concurrent traffic.

| Members | Simultaneous clients | Reads | Errors | Median | p95 | Home p95 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5,000 | 10 | 50 | 0 | 14 ms | 127 ms | 129 ms |
| 10,000 | 10 | 50 | 0 | 12 ms | 224 ms | 230 ms |
| 10,000 | 25 | 125 | 0 | 28 ms | 226 ms | 229 ms |
| 100,000 | 10 | 50 | 0 | 14 ms | 168 ms | 173 ms |
| 100,000 | 100 | 500 | 0 | 102 ms | 983 ms | 1,000 ms |

The final dataset contains 20 towns, 50,000 listings, 2,000 Wanted posts, 200,000 messages and 100,000 notifications. The largest burst peaked at 90 waiting database clients on a 10-connection API pool. The same scenario before the feed changes had 31 failed requests out of 500. Results vary with available CPU, memory and cache state. These short bursts do not establish a production throughput limit. The benchmark uses a fixture schema, local Express routes and PostgreSQL. It excludes real network latency, image delivery, third-party services and production edge limits.

## Scaling the service

1. Measure Home and message p95, errors, pool waiting counts, CPU and database saturation during peak periods. Compare a normal period with a busy one at the same release. Check slow query plans before raising connection limits.
2. For CPU-bound application traffic with database headroom, add a replica in staging and repeat the same mix. Check that all replicas share object storage and the same database. Rate limits maintained in process are per replica. Use a shared or upstream limiter when running several replicas.
3. Budget a conservative upper bound of `DATABASE_POOL_MAX` (10 by default) per API process, plus `BACKGROUND_DATABASE_POOL_MAX` (8) and one scheduler coordination connection per scheduler-enabled process. Include overlapping deployments, maintenance and database reserve. Existing pool limits remain unchanged. Set `SCHEDULER_ENABLED=false` on API-only services and retain at least one eligible worker.
4. The scheduler holds a session-level PostgreSQL advisory lock on a dedicated direct connection. It requires a persistent database session. Avoid transaction-pooling proxies on that connection. Standbys retry every 10–15 seconds. Graceful shutdown drains jobs before releasing the lock. Keep jobs idempotent because abrupt connection loss can leave work in progress.
5. New API requests receive HTTP 503 with `Retry-After` when all pool connections are occupied and the wait queue reaches `DATABASE_POOL_WAITING_MAX` (default 20 times the API pool size, 0 disables). The default checkout timeout is 5 seconds. Monitor queue growth and rejection rates. Retry reads with backoff and jitter. Preserve request IDs when retrying supported writes.

Before projecting sustained traffic, run a production-sized staging rehearsal with a large single town, mixed reads and writes, message bursts, photo uploads and downloads, background jobs, and a replica restart under load. Verify permission revocation, sign-in, delivery backlog, duplicate writes, and recovery after saturation. Scale back the replica count if latency or errors increase.
