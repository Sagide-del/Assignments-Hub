import importlib.util
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("curriculum_import", Path(__file__).with_name("curriculum-import.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class LocalDatabaseGuardTests(unittest.TestCase):
    def test_only_named_local_database_is_allowed(self):
        self.assertTrue(module.local_test_url("postgresql://user@127.0.0.1:55439/curriculum_isolated_test"))
        self.assertTrue(module.local_test_url("postgres://user@localhost/curriculum_isolated_test"))
        for value in ("postgresql://user@production.example/curriculum_isolated_test",
                      "postgresql://user@localhost/production",
                      "postgresql://user@localhost/curriculum_isolated_test?host=production.example",
                      "postgresql://localhost.evil.example/curriculum_isolated_test",
                      "https://localhost/curriculum_isolated_test"):
            with self.subTest(value=value):
                self.assertFalse(module.local_test_url(value))


class ValidatedPackageTests(unittest.TestCase):
    def test_fingerprints_match_the_dashboard(self):
        source = (Path(__file__).parents[1] / "src/curriculum-registry/import-baseline.ts").read_text()
        self.assertEqual(re.search(r'fingerprint: "(\w+)"', source).group(1), module.VALIDATED_DATABASE_SHA256)
        self.assertEqual(re.search(r'package_sha256: "(\w+)"', source).group(1), module.VALIDATED_PACKAGE_SHA256)

    def test_another_file_is_refused_and_writes_nothing(self):
        sys.path.insert(0, str(Path(__file__).parent))
        from curriculum_fixture import build_archive
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "import.sql"
            archive = build_archive(Path(directory) / "synthetic.zip")
            result = subprocess.run([sys.executable, str(Path(__file__).with_name("curriculum-import.py")), str(archive),
                                     "--require-validated", "--write-sql", str(output)], text=True, capture_output=True)
            self.assertEqual(result.returncode, 2)
            self.assertIn("not the validated Curriculum.zip", result.stderr)
            self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
