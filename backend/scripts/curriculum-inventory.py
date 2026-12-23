"""Read-only validation of the supplied curriculum ZIP; never connects to Postgres."""
import argparse
import hashlib
import json
import sqlite3
import sys
import zipfile
from pathlib import Path

EXPECTED = {
    "course": 280, "listing": 250, "document": 249, "page_index": 18710,
    "outcome_candidate": 23366, "practice_link": 1151, "segment": 5,
    "resource_type": 22,
}
GRADES = {"PP1": 7, "PP2": 7, "G1": 9, "G2": 9, "G3": 9,
          "G4": 15, "G5": 15, "G6": 15, "G7": 16, "G8": 16,
          "G9": 15, "G10": 39, "G11": 39, "G12": 39, "DTE": 30}


def inspect_archive(path):
    with zipfile.ZipFile(path) as archive:
        matches = [name for name in archive.namelist() if name == "AssignmentHub.sqlite"]
        if len(matches) != 1:
            raise ValueError("Archive must contain exactly one root AssignmentHub.sqlite")
        info = archive.getinfo(matches[0])
        if info.file_size > 256 * 1024 * 1024:
            raise ValueError("SQLite database exceeds the 256 MiB inspection limit")
        data = archive.read(info)
    db = sqlite3.connect(":memory:")
    try:
        db.deserialize(data)
        db.execute("PRAGMA query_only=ON")
        counts = {table: db.execute('SELECT count(*) FROM "' + table + '"').fetchone()[0]
                  for table in EXPECTED}
        grades = dict(db.execute("SELECT level, count(*) FROM course GROUP BY level"))
        integrity = [row[0] for row in db.execute("PRAGMA integrity_check")]
        foreign_keys = db.execute("PRAGMA foreign_key_check").fetchall()
        editions = [{"state": state, "rights_ok": rights, "count": count}
                    for state, rights, count in db.execute(
                        "SELECT state, rights_ok, count(*) FROM edition GROUP BY state, rights_ok")]
        issues = [{"area": area, "concern": concern, "resolution": resolution}
                  for area, concern, resolution in db.execute(
                      "SELECT source_area, concern, resolution FROM review_issue ORDER BY id")]
        errors = []
        for name, expected in EXPECTED.items():
            if counts[name] != expected:
                errors.append(f"{name}: expected {expected}, found {counts[name]}")
        if grades != GRADES:
            errors.append("Grade distribution differs from the supplied baseline")
        if integrity != ["ok"]:
            errors.append("SQLite integrity check failed")
        if foreign_keys:
            errors.append(f"{len(foreign_keys)} foreign key violations")
        return {"mode": "read-only inventory; no import", "database_sha256": hashlib.sha256(data).hexdigest(),
                "counts": counts, "grades": grades, "editions": editions,
                "approved_outcomes": db.execute("SELECT count(*) FROM reviewed_outcome WHERE state='approved'").fetchone()[0],
                "enabled_rotations": db.execute("SELECT count(*) FROM rotation WHERE enabled=1").fetchone()[0],
                "integrity": integrity, "foreign_key_violations": len(foreign_keys),
                "review_issues": issues, "discrepancies": errors}
    finally:
        db.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Path to the supplied Curriculum.zip")
    args = parser.parse_args()
    try:
        report = inspect_archive(args.archive)
    except (OSError, ValueError, sqlite3.Error, zipfile.BadZipFile, KeyError) as exc:
        print(f"Inventory failed: {exc}", file=sys.stderr)
        return 2
    print(json.dumps(report, indent=2, ensure_ascii=True))
    return 1 if report["discrepancies"] else 0


if __name__ == "__main__":
    sys.exit(main())
