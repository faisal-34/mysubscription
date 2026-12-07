# Release hardening — 2026-12-07
Decision: NO-GO for production; GO for local review. No remote changes or live credentials used.

## Changes
- Expired Stripe subscription checkout webhook releases only matching pending lock via atomic compare/delete; replay cannot delete a newer lock. Lock TTL increased from 24 to 25 hours to cover default Stripe session lifetime with a buffer. Active subscription rejection releases its own lock. Closed sessions are rejected. Ambiguous network errors retain locks deliberately.
- Subscription lookup paginates items when needed. Signed subscription lifecycle events store a minimal status snapshot using atomic timestamp comparison; older and equal-second events do not overwrite. This is not entitlement fulfillment or authoritative reconciliation. Equal-second ordering and missed events require Stripe retrieval/reconciliation before production.
- IP limit of 20/10 minutes precedes existing email and global limits; optional mandatory trusted Vercel IP header. Verify platform overwrites header before enabling. Distributed abuse and global quota exhaustion remain possible.
- Event receipts and subscription snapshots expire after 90 days; this is a proposed retention period, not a compliance determination. Stripe remains billing source of truth.
- Checkout availability endpoint checks configuration presence and explicit enablement; UI fails closed on failed probe. It does not verify service health or individual price availability.
- Existing prices unchanged. No live services contacted.

## Tests
22/22 Node mocked API tests; 8/8 checkout/contact in-memory Chromium viewport checks; homepage results in evidence/hardening-home.log. JS syntax checked. New tests cover expiration replay, invalid metadata, retention command, snapshot ordering command, webhook sequencing, IP limit and missing trusted header, availability default. Redis Lua behavior is not independently executed against Redis. Full 17-page matrix not rerun in this phase; prior evidence retained. No hosted navigation or actual Stripe sandbox testing.

## Staging procedure (not executed)
1. Create isolated Vercel preview environment only after authorization; set SITE_ORIGIN to exact HTTPS preview origin. Use .env.staging.example as variable checklist. Keep CHECKOUT_ENABLED=false.
2. Install dependencies, generate lockfile, run npm audit and review findings. Configure separate Redis database and test-only Stripe key, webhook signing secret, four test price IDs matching USD monthly amounts 19900/29900/79900/199900 cents. Never use live credentials. Verify trusted IP header behavior, storage access, retention and CSP.
3. Configure Stripe test webhook for checkout.session.expired and customer.subscription.created/updated/deleted. Verify raw body signatures and retries. Enable checkout only in isolated test environment after configuration verification.
4. Test successful and declined cards, canceled and expired sessions, concurrent attempts, replay, out-of-order and same-second events, Redis outage, network timeout, subscription cancellation, multiple customers and item pagination. Verify no duplicate charge and reconcile against Stripe API. Disable checkout after testing.
5. Before release: implement authoritative periodic reconciliation, fulfillment and customer identity verification; address lock recovery after ambiguous failures and browser cancellation (cancel URL does not expire Stripe session); review rate limiting, retention, dependency audit, contact/booking, legal/content, hosted accessibility/performance. Rollback: disable checkout, restore previous verified deployment only with approval, preserve billing data and reconcile Stripe events.
