"""Integration checks for the already-migrated disposable local staging database."""
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("curriculum_import", HERE / "curriculum-import.py")
importer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(importer)
URL = os.getenv("CURRICULUM_TEST_DATABASE_URL", "")
ARCHIVE = os.getenv("CURRICULUM_TEST_ARCHIVE", "")  # the real package; a synthetic one is built when unset
sys.path.insert(0, str(HERE))
from curriculum_fixture import build_archive


@unittest.skipUnless(URL, "Set CURRICULUM_TEST_DATABASE_URL")
class StagingImportIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not importer.local_test_url(URL):
            raise RuntimeError("Integration tests are restricted to localhost/curriculum_isolated_test")
        cls.temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temp.cleanup)
        cls.archive = ARCHIVE or str(build_archive(Path(cls.temp.name) / "synthetic.zip"))
        if not Path(cls.archive).is_file():
            raise RuntimeError("Curriculum source archive does not exist")

    def sql(self, sql):
        return subprocess.run(["psql", "-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-d", URL, "-c", sql],
                              text=True, capture_output=True)

    def test_repeated_import_and_foreign_keys(self):
        for _ in range(2):
            process = subprocess.run([sys.executable, str(HERE / "curriculum-import.py"), self.archive, "--apply-local", URL],
                                     text=True, capture_output=True)
            self.assertEqual(process.returncode, 0, process.stderr)
            fingerprint = json.loads(process.stdout)["fingerprint"]
        result = self.sql("SELECT count(*) FROM curriculum_import_snapshot WHERE fingerprint='" + fingerprint + "'")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), "1")
        result = self.sql("SELECT count(*) >= 2, bool_and((counts->>'course')::int = 280) FROM curriculum_import_run WHERE fingerprint='" + fingerprint + "'")
        self.assertEqual(result.stdout.strip(), "t|t", "each run is recorded with its counts")
        result = self.sql("SELECT count(*) FROM curriculum_import_course WHERE fingerprint='" + fingerprint + "'")
        self.assertEqual(result.stdout.strip(), "280")
        result = self.sql("SELECT count(*) FROM curriculum_import_candidate WHERE fingerprint='" + fingerprint + "'")
        self.assertEqual(result.stdout.strip(), "23366")
        result = self.sql("INSERT INTO curriculum_import_course(fingerprint,id,level,subject) VALUES ('invalid','invalid','invalid','invalid')")
        self.assertNotEqual(result.returncode, 0)
        result = self.sql("UPDATE curriculum_import_edition SET rights_ok = true WHERE fingerprint='" + fingerprint + "'")
        self.assertNotEqual(result.returncode, 0)

        # A repeat import must leave review decisions alone.
        review = "f1x-" + fingerprint
        result = self.sql(f"""INSERT INTO curriculum_review(id,fingerprint,entity_type,course_id,status,reason,updated_at)
          SELECT '{review}', fingerprint, 'COURSE', min(id), 'REJECTED', 'kept by re-import', now()
          FROM curriculum_import_course WHERE fingerprint='{fingerprint}' GROUP BY fingerprint ON CONFLICT DO NOTHING""")
        self.assertEqual(result.returncode, 0, result.stderr)
        process = subprocess.run([sys.executable, str(HERE / "curriculum-import.py"), self.archive, "--apply-local", URL],
                                 text=True, capture_output=True)
        self.assertEqual(process.returncode, 0, process.stderr)
        result = self.sql(f"SELECT status, reason FROM curriculum_review WHERE id='{review}'")
        self.assertEqual(result.stdout.strip(), "REJECTED|kept by re-import")
        self.assertEqual(self.sql(f"DELETE FROM curriculum_review WHERE id='{review}'").returncode, 0)

    def test_tampered_snapshot_is_detected(self):
        """Missing or extra rows under a known fingerprint make the import fail and roll back."""
        with tempfile.TemporaryDirectory() as directory:
            archive = build_archive(Path(directory) / "tampered.zip", marker="tampered")
            run = lambda: subprocess.run([sys.executable, str(HERE / "curriculum-import.py"), str(archive), "--apply-local", URL],
                                         text=True, capture_output=True)
            process = run()
            self.assertEqual(process.returncode, 0, process.stderr)
            fingerprint = json.loads(process.stdout)["fingerprint"]
            self.assertEqual(self.sql(f"INSERT INTO curriculum_import_issue VALUES ('{fingerprint}','extra','x','x','x')").returncode, 0)
            process = run()
            self.assertEqual(process.returncode, 2)
            self.assertIn("does not match the source", process.stderr)
            self.sql(f"DELETE FROM curriculum_import_issue WHERE fingerprint='{fingerprint}' AND id='extra'")

    def test_write_sql_connects_to_nothing_and_never_overwrites(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "import.sql"
            command = [sys.executable, str(HERE / "curriculum-import.py"), self.archive, "--write-sql", str(output)]
            process = subprocess.run(command, text=True, capture_output=True, env={**os.environ, "PATH": ""})
            self.assertEqual(process.returncode, 0, process.stderr)
            sql = output.read_text(encoding="utf-8")
            self.assertTrue(sql.startswith("BEGIN;") and sql.rstrip().endswith("COMMIT;"))
            self.assertNotIn("curriculum_review", sql)
            self.assertEqual(subprocess.run(command, text=True, capture_output=True).returncode, 2)


if __name__ == "__main__":
    unittest.main()
