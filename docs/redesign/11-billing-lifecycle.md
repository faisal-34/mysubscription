# Billing lifecycle and staging integration — 2026-12-07

Decision: GO for local review; NO-GO for production or checkout activation.

## Changes
- Cancellation endpoint verifies a random request capability hashed into Stripe metadata, origin, mode, and lock metadata; expires open sessions before compare-and-delete. Browser stores session ID and request capability in sessionStorage, not email. Missing storage or ambiguous expiration fails closed. Existing sessions without metadata cannot be cancelled via this endpoint.
- Webhook reconciliation retrieves authoritative Stripe subscription state under a 60-second Redis lease; atomic fenced write prevents an expired lease from writing. Completed and async checkout events also reconcile. Persistent current snapshots do not expire; event receipts retain existing 90-day TTL. No entitlement side effects. Busy or failed reconciliation returns retryable 503. Existing legacy snapshot method retained for old tests, real store uses authoritative method.
- Staging suite verifies four test prices, concurrent Redis locks, compare-and-delete, Stripe test Checkout creation/idempotency/expiration; optional existing test subscription and SDK signature checks. It does not pay a session, invoke hosted APIs or deliver actual webhooks. Cleanup attempts expiration and deletes its random lock; optional subscription reconciliation writes a staging snapshot.

## Executed
- node --test tests/*api.test.js: 29 passed, 0 failed (22 previous + 7 new).
- python tests/phase3_browser.py: 8 passed (in-memory Chromium, mocked network).
- node --check on API, browser and test JS: passed.
- Staging script without opt-in: refused execution as intended. No credentials or network services used. Full site matrix not rerun.

## Run staging
Install dependencies with npm install in a trusted environment; generate and review lockfile, run npm audit. Set environment variables from .env.staging.example using a secure secret manager. Use dedicated test Stripe account and isolated Redis; verify staging origin. Set RUN_STAGING_INTEGRATION=true and STAGING_STORAGE_CONFIRMED=true only after verifying isolation. Run npm run test:staging. CHECKOUT_ENABLED remains false for this direct SDK suite. Optional STAGING_SUBSCRIPTION_ID must identify an existing test subscription. Never use live credentials. Inspect logs and confirm test session expired. No hosted deployment authorized.

## Remaining blockers
- Real Stripe/Redis suite not executed; no credentials supplied. Hosted endpoint, real signed webhook delivery, successful/declined test payments, concurrent API requests and storage failure recovery require isolated integration environment.
- No periodic reconciliation or durable fulfillment; missed events require operator recovery. Current snapshots need retention policy and reconciliation schedule. Customer identity remains email based; separate identities and price migrations can bypass duplicate detection. Completed session lock can remain until TTL or subsequent existing-subscription check; lost response or lost browser capability may require operator recovery. No automated cancellation of ambiguous sessions. Existing global rate limits can be exhausted; cancellation rate limit is session/global, not trusted IP. Cancellation UI only handles same-tab return. No proof of full concurrency safety against real Redis yet.
- Dependency lockfile/audit, hosted browser QA, accessibility, contact delivery, booking, content and legal approval remain outstanding.
- No commit, push, deployment or live payments performed. Original archive preserved.
