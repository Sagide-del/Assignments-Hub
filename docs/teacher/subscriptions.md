# Teacher subscriptions and PDF entitlement

## Behaviour

KES 199 buys 30 days. A verified renewal extends from an active subscription's expiry, preserving already-paid days. New, inactive, future-starting and expired subscriptions do not unlock the paywall. Only TEACHER accounts can initiate or inspect teacher payments.

The new teacher tables and additive migration from Phase 1 must be deployed before these routes are enabled. No student or school prices change.

## Routes (under the application's /api/v1 prefix)

- GET /teacher/subscription/status: authenticated teacher's current entitlement.
- POST /teacher/subscription/initiate with `{ "phone": "0712345678" }`: fixed KES 199 STK request. Caller-supplied amounts or teacher IDs are not used. The route has an explicit three-per-minute throttle guard.
- GET /teacher/subscription/payment/:id: authenticated owner-only status and provider refresh.
- POST /payments/teacher-callback: public provider webhook, challenge validated, raw JSON durably captured before acknowledgement, then provider verification asynchronously.

Teacher references start with TCHR_. The existing /payments/intasend/callback also dispatches these references to the teacher verifier, so an account's shared webhook can continue handling student, school and teacher collections.

## IntaSend configuration

Reuse existing INTASEND_ENABLED, INTASEND_PUBLISHABLE_KEY, INTASEND_SECRET_KEY, INTASEND_WEBHOOK_SECRET and INTASEND_TEST_MODE configuration. Production paid access requires live mode; sandbox confirmations never activate a subscription.

INTASEND_TEACHER_CALLBACK_URL documents the deployed teacher webhook URL:

https://assignments-hub-api.onrender.com/api/v1/payments/teacher-callback

Configure the URL and challenge in the IntaSend dashboard if using the dedicated endpoint. IntaSend's STK request contract does not accept an arbitrary per-payment callback URL; setting an environment variable alone does not reconfigure the provider. The current shared webhook remains supported. Do not point the callback at the static frontend unless it has a verified API proxy.

No real STK request was sent during development/testing.

## Verification and recovery

Callback booleans, reported state and receipts never grant access by themselves. The verifier queries IntaSend and checks invoice ID, order reference, currency, KES 199 amount and live mode. It records an M-Pesa receipt only when supplied by the verified status response.

The payment success and subscription upsert run in one transaction under a teacher row lock. Duplicate or concurrent callbacks cannot activate twice. An additional legitimate payment extends access once. Declined/cancelled invoices become FAILED; pending/processing invoices remain pending.

Ambiguous initiation timeouts retain a pending record and block automatic re-sending. A later callback can bind an invoice ID using the payment reference. Pending rows without an invoice ID need provider/support reconciliation if no callback arrives; no undocumented reference-lookup API is invented.

Durably captured callbacks retry every minute. Pending invoices older than 15 minutes are queried every 15 minutes. A storage outage before durable capture returns an error so IntaSend can retry instead of losing the event. Existing student/school callback verification is retained.

## Applying the PDF paywall

TeacherModule exports PaywallGuard. Apply it on future Teacher Productivity PDF generation/download routes, after authentication and before generating a file or issuing a signed URL. Existing application JWT and role guards still apply. The paywall returns 403 with `{ message: "Subscription required.", upgradeUrl: "/teacher/subscribe" }` when inactive.

Keep the existing ownership, school and stream checks: payment is not permission to access another teacher's portfolio. Never expose the paid file through a separate public asset URL.

Scheme of Work, TPAD and editable teacher document exports now apply this guard. See [editable workspace](editable-workspace.md) for the routes and ownership rules. Existing school report permissions are unchanged.

## Tests

Run `npm test -- --runInBand src/teacher`. PostgreSQL integration tests additionally require TEACHER_SUBSCRIPTION_TEST_DATABASE_URL pointing only to the disposable localhost teacher_subscription_test database. Provider calls are mocked. They cover auth/role restrictions, initiation/rate limits, ownership, raw capture, fast acknowledgement, forged/mismatched callbacks, duplicate/concurrent activation, renewals, expiry, sandbox refusal, rollback and reconciliation.

Several existing authentication test fixtures required the SMS dependency added by the preceding password-recovery work. Only their constructor mocks were updated; authentication implementation was not changed.

## Validation results

Backend TypeScript checking and Nest build passed. The complete backend suite passed: 98 suites, 603 tests; 10 suites / 121 tests requiring other optional integration environments were skipped. Teacher subscription and existing IntaSend database tests ran against isolated migrated PostgreSQL with mocked provider calls. The additive schema migration was applied locally; production deployment and live payment testing were not performed.

## Payment confirmation recovery

`GET /teacher/subscription/status` restores the signed-in teacher's latest payment and verifies an unresolved invoice directly with IntaSend. Recovery retains amount, currency, invoice, reference and live-mode checks; it never sends another STK request. Temporary provider failures leave payment pending and return a safe retry indication. Existing paid entitlement checks do not trigger provider requests. Payment detail responses include both `id` and `paymentId` for compatibility. The subscription page normalizes either field, keeps polling pending payments, and resumes checking after reload.
