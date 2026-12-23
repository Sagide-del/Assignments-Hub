# Curriculum staging review API

The following endpoints are read-only and restricted to authenticated `PLATFORM_ADMIN` users. They read staged snapshot metadata, not verified learning outcomes, and return `Cache-Control: private, no-store`.

- `GET /platform/curriculum/overview`: snapshot fingerprints and source counts.
- `GET /platform/curriculum/coverage`: counts by source level and snapshot.
- `GET /platform/curriculum/documents?page=1`: paginated source metadata and edition status, 50 rows per page.
- `GET /platform/curriculum/issues?page=1`: paginated source review issues, 50 rows per page.

The existing global API prefix applies. This is an incomplete review API: there are no endpoints to approve, publish, import, export candidate outcomes, or invoke AI generation. No public curriculum catalogue or trainee access has been implemented in this phase. Do not deploy until schema integration, authentication tests, full migration-history verification and operational review are complete.
