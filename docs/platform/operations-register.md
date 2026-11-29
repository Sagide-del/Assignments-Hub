# Platform operations register

The five navigation entries are Overview, Schools, Users & access, Payments and Workspace tools. Specialist publishing tools remain under Workspace tools; existing routes remain supported.

## Accounting scope

`GET /platform/operations/payments?kind=learner|teacher|school|legacy&page=1` is platform-admin-only, private/no-store and paginated at 25 rows. Repeatable-read transactions keep each response's aggregates and rows consistent. Learner IntaSend CONFIRMED, teacher SUCCESS and school CONFIRMED KES rows feed separate **gross recorded collection** totals. Pending/failed attempts are not revenue. Historical `Payment` ledger records have their own view and are not added into the new collection totals: historical imports may overlap. This is not an IntaSend settlement/fee/bank reconciliation report and does not make live calls per row. Existing provider reconciliation/webhooks remain responsible for confirming payments.

Expiry is current account/subscription expiry, not the historical duration purchased by each payment. Active flags with elapsed dates display expired. Future-start teacher subscriptions are inactive. Teacher expiry is specifically the paid download entitlement, not school teaching access. School invoices and manual verification remain reachable from Payments.

The register never returns passwords, password hashes or complete provider payloads. A receipt is shown only if stored/returned by the verified invoice; a provider reference is labelled accordingly. `GET /platform/operations/accounts` supports paginated search by name, email, admission number or account contact.

## Phones and recovery

Payer phone and account contact are separate. A guardian may pay for a learner. `Teacher_Payment.payer_phone` now stores the normalized number submitted for new payment requests; historical values remain null. Verified learner invoice payloads supply their receipt when present. No bulk provider customer import overwrites account contacts. Existing independent learner/teacher OTP recovery uses the registration contact; this register does not claim contact ownership verification. School account recovery remains administrator-assisted. No new SMS is sent by viewing these screens.

## School management

School directory/metrics exclude the independent learner container and private personal-teacher tenants. Create/edit profile supports PNG logo upload using existing authenticated S3 upload, school contact/address/type and generated school codes. Creation leads to administrator setup using the existing role-scoped users API. Generated credentials appear in the current browser dialog and are cleared on close; passwords are not retrievable from the server. Deliver them privately. No email/SMS is sent automatically.

Permanent deletion requires exact school-code confirmation, platform-admin access and a serializable transaction. Actor's own tenant, platform-admin tenants and private/system containers cannot be deleted. Any financial ledger/invoice/purchase blocks deletion, preserving the payment register. Other protected foreign keys also block the entire operation and roll back; this is not an unrestricted historical-data purge. Eligible schools and cascade-linked records are removed with an audit event preserved outside the deleted tenant. No production school was deleted during implementation/testing.

## Release verification

Additive migration: `20261129230000_teacher_payment_payer_phone`. Deployment readiness checks the public version-only capabilities route and the real new database column before publishing frontend. PostgreSQL regression cases cover ledger totals, payer/contact separation, expiry, pagination, tenant-directory exclusion, confirmation, deletion/audit and retention blocks. Browser checks cover logo, admin credential creation, typed deletion and phone widths. External payment and SMS services are mocked in tests; no real charge or message is sent.
