"""Regression tests for rebuilding the NYC donation-intake directory from CSV."""
import csv
import importlib.util
import tempfile
import unittest
from collections import Counter
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("donatenyc", Path(__file__).with_name("import-donatenyc.py"))
importer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(importer)


def row(**changes):
    fields = dict(SiteName="Community Store", SiteAddress="24 First Street", Borough="Brooklyn",
                  Latitude="40.70", Longitude="-73.95", OBJECTID="1", CategoriesAccepted="Electronics",
                  CategoriesAvailable="Footwear", MoreInfo="", Hours="", Website="", NTAName="", PhoneNumber="")
    return {**fields, "DSNY District": "BKN01", **changes}


class IntakeTests(unittest.TestCase):
    def test_incoming_tags_and_restrictions(self):
        unknown = Counter()
        branch, reason = importer.normalize(row(CategoriesAccepted="Office Supplies/Stationery, House",
                                               MoreInfo="Appointments only."), unknown)
        self.assertIsNone(reason)
        self.assertEqual(branch["accepts"], "Office Supplies")
        self.assertEqual(unknown, {"House": 1})
        self.assertTrue(branch["dsnyGeneralOnly"])
        self.assertEqual(branch["description"], "Appointments only.")
        self.assertEqual(importer.normalize(row(CategoriesAccepted=""), unknown)[1], "no incoming material")
        self.assertEqual(importer.phone_number("(111) 111-1111"), "")
        self.assertEqual(importer.phone_number("(212) 555-0120"), "")

    def test_unusable_location_is_not_pinned(self):
        week = ", ".join(day + " Closed" for day in
                         "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split())
        for overrides, reason in [
                ({"Hours": week}, "listed as closed"),
                ({"MoreInfo": "Drop off at different site."}, "pickup, alternate or unconfirmed intake location"),
                ({"Borough": "Manhattan"}, "missing or inconsistent NYC geography"),
                ({"Latitude": "39.99"}, "outside NYC coordinate bounds")]:
            with self.subTest(overrides=overrides):
                self.assertEqual(importer.normalize(row(**overrides), Counter())[1], reason)

    def test_overlapping_and_conflicting_branches_are_audited(self):
        entries = [row(), row(OBJECTID="2", SiteAddress="24 First St"),
                   row(OBJECTID="3", SiteAddress="26 First Street"),
                   row(OBJECTID="4", SiteAddress="26 First St", CategoriesAccepted="Footwear")]
        sheet = [{"source": "Donation sites sheet", "id": "sheet-10", "name": "The Community Store",
                  "borough": "Brooklyn", "address": "24 First St"}]
        with tempfile.TemporaryDirectory() as temp, patch.object(importer, "read_sites", return_value=sheet):
            path = Path(temp) / "source.csv"
            with path.open("w", newline="", encoding="utf-8") as target:
                writer = csv.DictWriter(target, entries[0])
                writer.writeheader()
                writer.writerows(entries)
            published, audit = importer.clean_directory(path)
        self.assertEqual(len(published), 1)
        self.assertEqual(published[0]["sheetBranch"], ["The Community Store", "24 First St"])
        self.assertEqual(audit["outcomes"], {"enriched project branch": 1, "repeat of same city branch": 1,
                                            "same branch with differing intake, notes or hours": 2})


if __name__ == "__main__":
    unittest.main()
