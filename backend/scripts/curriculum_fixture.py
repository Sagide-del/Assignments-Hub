"""Synthetic archive with the package's shape and row counts. It contains no KICD text."""
import sqlite3
import tempfile
import zipfile
from pathlib import Path

GRADES = {"PP1": 7, "PP2": 7, "G1": 9, "G2": 9, "G3": 9, "G4": 15, "G5": 15, "G6": 15, "G7": 16, "G8": 16,
          "G9": 15, "G10": 39, "G11": 39, "G12": 39, "DTE": 30}
SCHEMA = """
CREATE TABLE level(code TEXT PRIMARY KEY, stage TEXT, sort_order INTEGER);
CREATE TABLE subject(id TEXT PRIMARY KEY, label TEXT, domain TEXT);
CREATE TABLE course(id TEXT PRIMARY KEY, level TEXT REFERENCES level, subject TEXT REFERENCES subject);
CREATE TABLE document(id TEXT PRIMARY KEY, preview_url TEXT);
CREATE TABLE edition(id TEXT PRIMARY KEY, document TEXT REFERENCES document, drive_title TEXT, pages INTEGER,
  preview_hash TEXT, state TEXT, rights_ok INTEGER);
CREATE TABLE listing(id TEXT PRIMARY KEY, source_url TEXT, source_label TEXT, category TEXT, document TEXT REFERENCES document);
CREATE TABLE source_range(course TEXT REFERENCES course, edition TEXT REFERENCES edition, first_page INTEGER, last_page INTEGER);
CREATE TABLE page_index(edition TEXT REFERENCES edition, page_no INTEGER, kind TEXT, label_hint TEXT, text_hash TEXT);
CREATE TABLE outcome_candidate(id TEXT PRIMARY KEY, course TEXT, edition TEXT, page_no INTEGER, ordinal INTEGER,
  action_hint TEXT, fingerprint TEXT);
CREATE TABLE practice_link(dte_course TEXT, school_course TEXT, basis TEXT);
CREATE TABLE review_issue(id TEXT PRIMARY KEY, source_area TEXT, concern TEXT, resolution TEXT);
CREATE TABLE reviewed_outcome(id TEXT, state TEXT);
CREATE TABLE rotation(id TEXT, enabled INTEGER);
CREATE TABLE segment(id TEXT);
CREATE TABLE resource_type(id TEXT);
"""


def build_archive(path, marker="synthetic"):
    with tempfile.TemporaryDirectory() as directory:
        file = Path(directory) / "AssignmentHub.sqlite"
        db = sqlite3.connect(file)
        db.executescript(SCHEMA)
        put = lambda table, rows: db.executemany(f"INSERT INTO {table} VALUES ({','.join('?' * len(rows[0]))})", rows)
        put("level", [(code, "Teacher education" if code == "DTE" else "School", i) for i, code in enumerate(GRADES)])
        labels = ["Core Mathematics", "Essential Mathematics"] + [f"Sample subject {i}" for i in range(2, 39)]
        put("subject", [(f"s{i}", label, marker) for i, label in enumerate(labels)] + [(f"d{i}", f"DTE area {i}", marker) for i in range(30)])
        courses = [(f"{g}-{i}", g, f"d{i}" if g == "DTE" else f"s{i}") for g, n in GRADES.items() for i in range(n)]
        put("course", courses)
        put("document", [(f"doc{i}", f"https://example.test/{marker}/{i}") for i in range(249)])
        # 248 readable editions share 18,710 indexed pages; one is blocked.
        pages = [76 if i < 110 else 75 for i in range(248)]
        put("edition", [(f"e{i}", f"doc{i}", f"Sample {i}", n, f"hash{i}", "pending", 0) for i, n in enumerate(pages)]
            + [("e248", "doc248", None, None, None, "blocked", 0)])
        put("listing", [(f"l{i}", f"https://example.test/list/{i}", f"Listing {i}", "school", f"doc{min(i, 248)}") for i in range(250)])
        put("source_range", [(c[0], f"e{i % 248}", 1, 60) for i, c in enumerate(courses)])
        put("page_index", [(f"e{i}", p, "outcomes", None, f"h{i}-{p}") for i, n in enumerate(pages) for p in range(1, n + 1)])
        put("outcome_candidate", [(f"c{i}", courses[i % 280][0], f"e{i % 280 % 248}", i // 280 % 60 + 1, i // 280,
                                   "sample cue", f"f{i}") for i in range(23366)])
        school = [c[0] for c in courses if c[1] != "DTE"]
        put("practice_link", [(f"DTE-{i % 30}", school[i // 30], "suggested") for i in range(1151)])
        put("review_issue", [("i1", "Grade 9", "Sample concern", "Check the source")])
        put("rotation", [(f"r{i}", 0) for i in range(80)])
        put("segment", [(f"g{i}",) for i in range(5)])
        put("resource_type", [(f"t{i}",) for i in range(22)])
        db.commit()
        db.close()
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.write(file, "AssignmentHub.sqlite")
    return path
