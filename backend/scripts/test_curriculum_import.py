import importlib.util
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


if __name__ == "__main__":
    unittest.main()
