# Keeping and reusing existing questions

Investigated 2026-12-25, read-only. No AI provider was called. Nothing was written to, restored into or deployed to production. This file holds counts only.

## What is where

| Store | Owner | Notes |
| --- | --- | --- |
| `question_bank` | Platform. Every code path creates `PLATFORM`, `is_global = true`, `school_id` empty. | Has answer, explanation, curriculum reference, status and publication fields. |
| `questions` | The school of its assignment. Assignments of the `INDEPENDENT` school are the platform's. | Has answer and explanation. No status or curriculum field of its own: publication belongs to the assignment, and a curriculum record may exist in `curriculum_resource_provenance`. |
| `ai_content_artifacts`, `lab_questions` | School / laboratory | Older generator drafts; laboratory questions. |

Flow: created as `GENERATED` → an administrator approves (`APPROVED`) or rejects → published to independent learners, or chosen by a teacher whose school has access. Publishing **copies** a question into `questions`. The bank row stays, so reuse costs nothing.

## What the live Railway database shows

Railway offers sizes and running estimates, not queries. These are therefore not a full inventory.

| Item | Finding | Certainty |
| --- | --- | --- |
| Bank questions | about 4 | Estimate. It can miss rows loaded before the counters started on 5 December. The table's size allows some dozens at most, not hundreds. |
| Assignment questions / assignments | about 2 / 1 | Estimate, same limit |
| Use of bank questions in assignments (`question_bank_usages`) | none | Its indexes hold no entries |
| Older generator drafts (`ai_content_artifacts`) | none | Its indexes hold no entries |
| All records on 24 December, before the curriculum import | 377 across 132 tables | Exact, from a restored backup |

Source, grade, subject, status, ownership, missing fields and duplicates are **not known yet** for production. `question-inventory.sql` reports them once it may run.

## Backups

| Copy | State |
| --- | --- |
| Encrypted export of 24 December, about 20:18 UTC, on the private volume `encrypted-database-backup` | Restored and compared in full: 48,657 records, none changed. It does not hold anything created since. |
| Railway's own database backups | None, and no schedule |
| Uploaded pictures (`assignments-hub-volume`) | No backup found |
| Old Render-era database | **Not accessible.** No address, dump or export is in the repository, its history or Railway. `render.yaml` declares no database, so it may have been at Render or another provider. |
| Repository | No question export. `check*.sql` are old one-line checks. |

The recovery key is in the private bucket of the same Railway project. The owner should also keep a copy in a password manager.

**Time limit:** Render deletes a free database 14 days after it expires, 30 days after creation, and keeps no backup of it (https://render.com/docs/free). The API moved to Railway on 14 December, so the owner should check now.

## Safety rules

- Old copies and backups stay encrypted, in the private Railway volume or bucket. Never GitHub, never chat.
- Restore an old copy into a new, empty, private PostgreSQL. Never over the live database.
- Only platform-owned bank rows can be copied. School-owned rows and assignment questions are counted and left out. Platform-authored assignment questions need a separate decision.
- Every insert gets a new number. Nothing existing is updated or deleted.
- Same grade, subject and wording: left out if already present; also left out, and counted, if the answer differs.
- Restored rows wait for review (`GENERATED`); rejected ones stay rejected. Nothing reaches a teacher or learner until approved.
- Links to old users, batches, documents, curriculum units and assignments are dropped, because the same number means another record here. They are counted. Approval needs no AI call.

## Steps

Each production step needs the owner's approval first.

1. **Fresh backup.** Temporary service, image `postgres:18-bookworm`, volume at `/backup`, variables `SOURCE_DATABASE_URL` (reference to the database) and `AGE_PUBLIC_KEY`. An existing export is never replaced, so use a new folder:

   ```bash
   mkdir -p /backup/2026-12-25 && BACKUP_DIR=/backup/2026-12-25 bash export-encrypted-backup.sh
   ```

2. **Count.** In the same job, read-only:

   ```bash
   psql -X -v ON_ERROR_STOP=1 -f question-inventory.sql "$SOURCE_DATABASE_URL"
   ```

3. **Prove the backup** with `rehearse-backup.sh` in a separate job that has no database address, then remove both temporary services. Keep the volume.
4. **Old database, if the owner finds it.** The owner puts its address into a Railway variable, never into chat. Run steps 1 and 2 on it, in its own folder.
5. **Restore the old export into a private PostgreSQL**, then compare, changing nothing:

   ```bash
   pg_restore --no-owner --no-acl --exit-on-error -d "$SOURCE_DATABASE_URL" old.dump
   node scripts/operations/restore-question-bank.cjs
   ```

   Do this first with a restored copy of production as the target, including the apply step.
6. **Report the numbers and ask for approval.** Then, straight after a fresh backup:

   ```bash
   node scripts/operations/restore-question-bank.cjs --apply --expect=APPROVED_NUMBER --manifest=/private/restore.json
   ```

   It stops if the number differs, and undoes everything if any existing question or assignment changed.
7. **Review and approve** the restored questions in the question bank. Check those with uploaded pictures, which are not in a database export.

**Undo without deleting:** the run's id is printed and stored in `generation_batch_id`. Before approval nothing is visible to schools, so set those rows to `REJECTED`. After approval, published copies must be checked first.

## Tests

`restore-question-bank.test.cjs`, 6 of 6 passed on PostgreSQL 16 with synthetic rows: a dry run writes nothing; the apply refuses a wrong number or a missing rollback list; school rows and conflicts stay out; existing bank rows and the source are identical afterwards; a repeat adds nothing; the same database twice is refused; neither tool prints question content.

```bash
ADMIN_URL=postgresql://postgres@127.0.0.1:PORT TEMPLATE=EMPTY_MIGRATED_DATABASE node --test scripts/operations/restore-question-bank.test.cjs
```

Not tested: PostgreSQL 18, a real old copy, or production.

## Blockers

1. Exact production counts need a temporary read-only job on Railway.
2. The old database needs the owner to look in their Render account, or wherever it was hosted.
