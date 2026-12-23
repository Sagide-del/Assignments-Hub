# Curriculum source inventory

The current tool is a read-only ZIP inventory, not a database importer. It requires Python with sqlite3 support for Connection.deserialize (Python 3.11 or later). From the repository root:

```powershell
python backend/scripts/curriculum-inventory.py "C:\Users\Frank\Downloads\Curriculum.zip"
```

It reads the SQLite database into memory without extracting the archive or connecting to PostgreSQL. It prints a SHA-256 fingerprint, counts, grade distribution, edition statuses, review issues, integrity and foreign-key checks. Exit code 0 means the snapshot matches the expected baseline and integrity checks; 1 means discrepancies; 2 means the archive could not be inspected. Counts are a baseline, not proof of source rights, correctness or current availability.

No production import command exists yet. The future importer must be idempotent, support dry runs, preserve approvals and existing app records, and be tested on isolated PostgreSQL before production use.

Run the inventory's failure-path tests with `python -m unittest discover -s backend/scripts -p test_curriculum_inventory.py`.
