# Database backups on Railway Hobby

Railway's own backups need the Pro plan. This plan works on Hobby. It is a recommendation: nothing here is switched on yet.

## Recommended setup

1. **A small nightly job in Railway.** It opens the database read-only, exports it once, encrypts the export to a public key, saves it and stops. It never holds the private key, so the job cannot read its own old backups.
2. **Copy 1: a private Railway bucket.** Quick to restore from.
3. **Copy 2: a private Amazon S3 bucket in the AWS account that already hosts the website.** It survives the loss of the Railway project or account. Give the job an access key that can only add files to this one bucket, and turn on versioning.
4. **The recovery key: in the owner's password manager**, with a second copy somewhere offline. Without it no backup can be opened, by anyone.

## Keep

| Copies | How long |
| --- | --- |
| Nightly | 14 days |
| Weekly | 8 weeks |
| Monthly | 12 months |
| Before each release | 90 days |

Agree the monthly period with your privacy policy: backups contain learner records, and a deleted account stays in old backups until they expire.

## Cost

An encrypted export was 0.6 MB in December 2026, so the whole schedule holds about 20 MB. At Railway's bucket price of $0.015 per GB each month that is under one cent, and S3 costs about the same. The job runs for about ten seconds a night: also about a cent a month. Allow $0.10 a month in total. Even at 1 GB per export, storage for both copies would be about $1.50 a month.

For comparison, Pro costs $20 a month and includes $20 of usage. Consider it when losing up to a day of work is no longer acceptable, because it adds restore to a chosen minute.

## Recovery

- **Most that can be lost:** one day of changes. Run the job every six hours to cut that to six hours, at almost no extra cost.
- **Time to recover:** about 30 minutes.

1. Download the chosen backup and its checksum. Check it with `sha256sum -c`.
2. Decrypt it with the recovery key: `age -d -i backup-key.txt -o backup.dump production.dump.age`.
3. Restore into a **new, empty** PostgreSQL 18 database: `pg_restore --no-owner --no-acl --exit-on-error`.
4. Check the user, school and payment counts.
5. Point the backend at the new database. Keep the old one until everything is confirmed.

Never restore over the live database.

## Checks

- Alert if no new backup has arrived for 36 hours.
- Restore one into an empty database every month. A backup that has never been restored is not proven.

## Scripts

`backend/scripts/operations/export-encrypted-backup.sh` makes one read-only export and encrypts it. `backend/scripts/operations/rehearse-backup.sh`
restores that file in a private container, applies a release's migrations to a copy and compares every record. Keep them in separate jobs: only the
export may hold a database address, and only the rehearsal may read the recovery key.
