"""Integration checks for the already-migrated disposable local staging database."""
import importlib.util
import json
import os
import subprocess
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("curriculum_import", HERE / "curriculum-import.py")
importer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(importer)
URL = os.getenv("CURRICULUM_TEST_DATABASE_URL", "")
ARCHIVE = os.getenv("CURRICULUM_TEST_ARCHIVE", "")


@unittest.skipUnless(URL and ARCHIVE, "Set CURRICULUM_TEST_DATABASE_URL and CURRICULUM_TEST_ARCHIVE")
class StagingImportIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not importer.local_test_url(URL):
            raise RuntimeError("Integration tests are restricted to localhost/curriculum_isolated_test")
        if not Path(ARCHIVE).is_file():
            raise RuntimeError("Curriculum source archive does not exist")

    def sql(self, sql):
        return subprocess.run(["psql", "-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-d", URL, "-c", sql],
                              text=True, capture_output=True)

    def test_repeated_import_and_foreign_keys(self):
        for _ in range(2):
            process = subprocess.run([sys.executable, str(HERE / "curriculum-import.py"), ARCHIVE, "--apply-local", URL],
                                     text=True, capture_output=True)
            self.assertEqual(process.returncode, 0, process.stderr)
            fingerprint = json.loads(process.stdout)["fingerprint"]
        result = self.sql("SELECT count(*) FROM curriculum_import_snapshot WHERE fingerprint='" + fingerprint + "'")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), "1")
        result = self.sql("SELECT count(*) FROM curriculum_import_course WHERE fingerprint='" + fingerprint + "'")
        self.assertEqual(result.stdout.strip(), "280")
        result = self.sql("SELECT count(*) FROM curriculum_import_candidate WHERE fingerprint='" + fingerprint + "'")
        self.assertEqual(result.stdout.strip(), "23366")
        result = self.sql("INSERT INTO curriculum_import_course(fingerprint,id,level,subject) VALUES ('invalid','invalid','invalid','invalid')")
        self.assertNotEqual(result.returncode, 0)
        result = self.sql("UPDATE curriculum_import_edition SET rights_ok = true WHERE fingerprint='" + fingerprint + "'")
        self.assertNotEqual(result.returncode, 0)


if __name__ == "__main__":
    unittest.main()
