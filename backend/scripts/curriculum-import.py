"""Import an inspected ZIP into local-only, unapproved PostgreSQL staging tables."""
import argparse
import base64
import hashlib
import importlib.util
import json
import sqlite3
import subprocess
import sys
import zipfile
from pathlib import Path
from urllib.parse import urlparse

spec = importlib.util.spec_from_file_location("inventory", Path(__file__).with_name("curriculum-inventory.py"))
inventory = importlib.util.module_from_spec(spec)
spec.loader.exec_module(inventory)

# Destination columns, SQLite columns, and PostgreSQL record types.
TABLES = [
    ("level", "level", "code,stage,sort_order", "code text,stage text,sort_order integer"),
    ("subject", "subject", "id,label,domain", "id text,label text,domain text"),
    ("course", "course", "id,level,subject", "id text,level text,subject text"),
    ("document", "document", "id,preview_url", "id text,preview_url text"),
    ("edition", "edition", "id,document,drive_title,pages,preview_hash,source_state", "id text,document text,drive_title text,pages integer,preview_hash text,source_state text"),
    ("listing", "listing", "id,source_url,source_label,category,document", "id text,source_url text,source_label text,category text,document text"),
    ("source_range", "source_range", "course,edition,first_page,last_page", "course text,edition text,first_page integer,last_page integer"),
    ("page_index", "page", "edition,page_no,kind,label_hint,text_hash", "edition text,page_no integer,kind text,label_hint text,text_hash text"),
    ("outcome_candidate", "candidate", "id,course,edition,page_no,ordinal,action_hint,source_fingerprint", "id text,course text,edition text,page_no integer,ordinal integer,action_hint text,source_fingerprint text"),
    ("practice_link", "practice_link", "dte_course,school_course,basis", "dte_course text,school_course text,basis text"),
    ("review_issue", "issue", "id,source_area,concern,resolution", "id text,source_area text,concern text,resolution text"),
]


def local_test_url(url):
    parsed = urlparse(url)
    return (parsed.scheme in ("postgres", "postgresql") and parsed.hostname in ("localhost", "127.0.0.1", "::1")
            and parsed.path == "/curriculum_isolated_test" and not parsed.query and not parsed.fragment)


# Confirmed independently against the original Curriculum.zip.
VALIDATED_DATABASE_SHA256 = "6ec39270d34a3b9fb1fdda332a71a06ccaf628c3fe2d2bf529ba48e4881b09b8"
VALIDATED_PACKAGE_SHA256 = "efb3e353392026d2a43f7cd544ee7c198c0972d6097f56953d0e490a47626e2d"


def build_sql(data, fingerprint, package_sha256):
    db = sqlite3.connect(":memory:")
    try:
        db.deserialize(data)
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA query_only=ON")
        expected = {}
        lines = ["BEGIN;", f"INSERT INTO curriculum_import_snapshot(fingerprint) VALUES ('{fingerprint}') ON CONFLICT DO NOTHING;"]
        for source, dest, columns, types in TABLES:
            records = []
            for row in db.execute(f'SELECT * FROM "{source}"'):
                record = dict(row)
                if source == "edition":
                    record["source_state"] = record.pop("state")
                if source == "outcome_candidate":
                    record["source_fingerprint"] = record.pop("fingerprint")
                records.append(record)
            expected[dest] = len(records)
            for start in range(0, len(records), 500):
                raw = json.dumps(records[start:start + 500], ensure_ascii=True, separators=(",", ":")).encode()
                payload = base64.b64encode(raw).decode("ascii")
                lines.append(f"INSERT INTO curriculum_import_{dest}(fingerprint,{columns}) SELECT '{fingerprint}',{columns} FROM jsonb_to_recordset(convert_from(decode('{payload}','base64'),'UTF8')::jsonb) AS r({types}) ON CONFLICT DO NOTHING;")
        # Roll back unless the stored snapshot holds exactly the source rows.
        for dest, count in expected.items():
            lines.append(f"DO $$ BEGIN IF (SELECT count(*) FROM curriculum_import_{dest} WHERE fingerprint = '{fingerprint}') <> {count} "
                         f"THEN RAISE EXCEPTION 'curriculum_import_{dest} does not match the source'; END IF; END $$;")
        # Every run is recorded, including repeats that add no rows.
        lines.append(f"INSERT INTO curriculum_import_run(fingerprint,package_sha256,counts) VALUES ('{fingerprint}','{package_sha256}','{json.dumps(expected)}');")
        lines.append("COMMIT;")
        return "\n".join(lines)
    finally:
        db.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--apply-local", metavar="DATABASE_URL", help="Apply only to localhost/curriculum_isolated_test; omit for dry run")
    parser.add_argument("--write-sql", type=Path, metavar="FILE",
                        help="Write the import transaction to a new file for a separately authorised import; connects to nothing")
    parser.add_argument("--require-validated", action="store_true",
                        help="Refuse any file other than the independently validated Curriculum.zip")
    args = parser.parse_args()
    try:
        report = inventory.inspect_archive(args.archive)
        if report["discrepancies"]:
            raise ValueError("Archive failed baseline or integrity checks: " + "; ".join(report["discrepancies"]))
        package_sha256 = hashlib.sha256(args.archive.read_bytes()).hexdigest()
        validated = (report["database_sha256"], package_sha256) == (VALIDATED_DATABASE_SHA256, VALIDATED_PACKAGE_SHA256)
        report.update(package_sha256=package_sha256, matches_validated_package=validated)
        if args.require_validated and not validated:
            raise ValueError("This is not the validated Curriculum.zip: its SHA-256 fingerprints differ")
        if args.apply_local and args.write_sql:
            raise ValueError("Choose either --apply-local or --write-sql")
        if not args.apply_local and not args.write_sql:
            print(json.dumps(report, indent=2))
            return 0
        if args.apply_local and not local_test_url(args.apply_local):
            raise ValueError("Only localhost database curriculum_isolated_test is permitted")
        with zipfile.ZipFile(args.archive) as archive:
            data = archive.read("AssignmentHub.sqlite")
        # Detect archive replacement between validation and use.
        if hashlib.sha256(data).hexdigest() != report["database_sha256"]:
            raise ValueError("Archive changed after validation")
        sql = build_sql(data, report["database_sha256"], package_sha256)
        if args.write_sql:
            with open(args.write_sql, "x", encoding="utf-8", newline="\n") as output:  # never overwrites
                output.write(sql + "\n")
            print(json.dumps({"status": "SQL written; nothing imported", "file": str(args.write_sql),
                              "fingerprint": report["database_sha256"], "source_counts": report["counts"]}))
            return 0
        result = subprocess.run(["psql", "-X", "-v", "ON_ERROR_STOP=1", "-d", args.apply_local],
                                input=sql, text=True, encoding="utf-8", capture_output=True)
        if result.returncode:
            raise ValueError("Local import failed; transaction was rolled back: " + result.stderr.strip())
        print(json.dumps({"status": "imported locally", "fingerprint": report["database_sha256"], "source_counts": report["counts"],
                          "note": "Segments and resource types are counted in the source but are not imported."}))
        return 0
    except (OSError, ValueError, sqlite3.Error, zipfile.BadZipFile, KeyError) as exc:
        print(f"Import failed: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
