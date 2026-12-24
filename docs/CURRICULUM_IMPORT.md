# Curriculum source inventory

The current tool is a read-only ZIP inventory, not a database importer. It requires Python with sqlite3 support for Connection.deserialize (Python 3.11 or later). From the repository root:

```powershell
python backend/scripts/curriculum-inventory.py "C:\Users\Frank\Downloads\Curriculum.zip"
```

It reads the SQLite database into memory without extracting the archive or connecting to PostgreSQL. It prints a SHA-256 fingerprint, counts, grade distribution, edition statuses, review issues, integrity and foreign-key checks. Exit code 0 means the snapshot matches the expected baseline and integrity checks; 1 means discrepancies; 2 means the archive could not be inspected. Counts are a baseline, not proof of source rights, correctness or current availability.

An experimental staging importer now exists. It defaults to dry-run and only allows writes to a local PostgreSQL database named `curriculum_isolated_test`. Apply the staging migration to a disposable local database first, then run:

```powershell
python backend/scripts/curriculum-import.py "C:\Users\Frank\Downloads\Curriculum.zip" --apply-local "postgresql://USER@127.0.0.1:PORT/curriculum_isolated_test"
```

The importer inserts immutable, fingerprint-scoped source snapshots using one transaction. Re-importing the same source does not duplicate rows. It stages levels, subjects, courses, documents, listings, editions, source ranges, page indexes, outcome candidates, suggested practice links and review issues. Candidate cues are not approved outcomes. Access segments and resource types are counted but not imported. The importer cannot update the existing curriculum models, user accounts, subscriptions or publishing state.

Before committing, the importer checks that each stored table holds exactly the source's row count for that fingerprint, and rolls back otherwise. Review decisions are never touched.

## Tables read from KICD's previews

Run this after the listed designs (`alignment/2-data-completeness.md`). Keep the pack outside the repository. From `backend`, after a build:

```bash
DATABASE_URL=... node scripts/curriculum-designs.cjs --pack=PACK_FOLDER --checklist=KICD-all-subjects.csv
```

Each design is compared with the staged copy of the same edition. Outcomes already there are skipped, missing ones are added, and different wording is listed under Gaps and issues. Existing rows and reviews never change. It can be stopped and repeated.

Corrections and extra information: `CURRICULUM_SUPPLEMENTS.md`.

## Rebuild the registry from the private package

The package is kept outside GitHub. It holds the KICD base data, the supplement, the cover facts, checksums and its own instructions. On a migrated database the order is: base data, supplement, cover facts, permission. The cover facts mark KICD's drafts; without them a draft looks like any other design.

```bash
DATABASE_URL=... node scripts/curriculum-designs.cjs --covers=cover-facts.json --as=ADMIN_ID
```

List what is ready for a person to review, by subject:

```bash
DATABASE_URL=... node scripts/curriculum-designs.cjs --review-batches=review-batches.csv
```

The same list is under Review together. A shared decision always leaves out outcomes with an open problem, no recorded permission, no assessment information or only one reading. Approving sources in the same decision also leaves out drafts: a person approves a draft document on its own first.

## Importing outside the local test database

The importer never connects to any other database. For a separately authorised import, write the transaction to a file, inspect it, then run it with `psql` after a verified backup:

```bash
python backend/scripts/curriculum-import.py Curriculum.zip --write-sql curriculum-import.sql
psql "$TARGET_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f curriculum-import.sql
```

Add `--require-validated` to refuse any file other than the independently validated `Curriculum.zip`. Each run, including a repeat, adds one row to `curriculum_import_run`.

`--write-sql` refuses to overwrite an existing file. Do not commit the generated SQL. Rerunning it adds no curriculum rows. Tested twice in a row against a disposable database with the synthetic package.

Run the inventory's failure-path tests with `python -m unittest discover -s backend/scripts -p test_curriculum_inventory.py`.
