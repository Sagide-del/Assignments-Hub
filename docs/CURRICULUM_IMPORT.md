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

This is **not yet a complete production integration**: Prisma models and application crosswalks, administrative review and access-control APIs, rights review, source-checking, full integration and regression testing, and an authorized production import path remain outstanding. The staging migration has only been tested on a fresh local PostgreSQL database, not the application's complete migration history. Do not deploy it yet.

Run the inventory's failure-path tests with `python -m unittest discover -s backend/scripts -p test_curriculum_inventory.py`.
