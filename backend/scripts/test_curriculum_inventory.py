import importlib.util
import sqlite3
import tempfile
import unittest
import zipfile
from pathlib import Path


spec = importlib.util.spec_from_file_location("curriculum_inventory", Path(__file__).with_name("curriculum-inventory.py"))
inventory = importlib.util.module_from_spec(spec)
spec.loader.exec_module(inventory)


class CurriculumInventoryTests(unittest.TestCase):
    def test_missing_archive_fails(self):
        with self.assertRaises(FileNotFoundError):
            inventory.inspect_archive(Path("this-archive-does-not-exist.zip"))

    def test_invalid_zip_fails(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / "invalid.zip"
            archive.write_bytes(b"not a zip file")
            with self.assertRaises(zipfile.BadZipFile):
                inventory.inspect_archive(archive)

    def test_missing_database_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / "empty.zip"
            with zipfile.ZipFile(archive, "w") as output:
                output.writestr("README.md", "empty")
            with self.assertRaises(ValueError):
                inventory.inspect_archive(archive)

    def test_unexpected_database_schema_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            database = Path(directory) / "empty.sqlite"
            connection = sqlite3.connect(database)
            try:
                connection.execute("CREATE TABLE other (id INTEGER)")
                connection.commit()
            finally:
                connection.close()
            archive = Path(directory) / "source.zip"
            with zipfile.ZipFile(archive, "w") as output:
                output.write(database, "AssignmentHub.sqlite")
            with self.assertRaises(sqlite3.Error):
                inventory.inspect_archive(archive)


if __name__ == "__main__":
    unittest.main()
