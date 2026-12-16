"""Tests for csvclean.py. Run with: python3 tests/test_csvclean.py"""

import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import csvclean  # noqa: E402


class CellTests(unittest.TestCase):
    def test_tidy_trims_and_squeezes(self):
        self.assertEqual(csvclean.tidy_cell("  Majeda   Shakra  "), "Majeda Shakra")
        self.assertEqual(csvclean.tidy_cell("\tA\t\tB\t"), "A B")
        self.assertEqual(csvclean.tidy_cell(None), "")

    def test_newlines_inside_a_cell_survive(self):
        self.assertEqual(csvclean.tidy_cell("line one\nline two"), "line one\nline two")


class HeaderTests(unittest.TestCase):
    def test_empty_names_get_a_placeholder(self):
        self.assertEqual(csvclean.clean_headers(["Name", "", "Phone"]), ["Name", "column_2", "Phone"])

    def test_repeated_names_are_made_unique(self):
        self.assertEqual(csvclean.clean_headers(["Email", "Email", "Email"]), ["Email", "Email_2", "Email_3"])

    def test_headers_are_trimmed(self):
        self.assertEqual(csvclean.clean_headers(["  Name  ", " E mail "]), ["Name", "E mail"])


class DelimiterTests(unittest.TestCase):
    def test_guesses(self):
        self.assertEqual(csvclean.sniff_delimiter("a,b,c\n1,2,3")[0], ",")
        self.assertEqual(csvclean.sniff_delimiter("a;b;c\n1;2;3")[0], ";")
        self.assertEqual(csvclean.sniff_delimiter("a\tb\n1\t2")[0], "\t")
        self.assertEqual(csvclean.sniff_delimiter("a|b\n1|2")[0], "|")

    def test_single_column_falls_back_to_comma(self):
        self.assertEqual(csvclean.sniff_delimiter("name\nMajeda")[0], ",")


class CleanTests(unittest.TestCase):
    def test_duplicates_and_empty_rows_go(self):
        text = "name,email\nMajeda,a@x.com\n\nMajeda,a@x.com\nAhmad,b@x.com\n"
        headers, rows, report = csvclean.clean_csv(text)
        self.assertEqual(headers, ["name", "email"])
        self.assertEqual(rows, [["Majeda", "a@x.com"], ["Ahmad", "b@x.com"]])
        self.assertEqual(report["duplicates_removed"], 1)
        self.assertEqual(report["empty_removed"], 1)
        self.assertEqual(report["rows_in"], 4)
        self.assertEqual(report["rows_out"], 2)

    def test_spaces_are_trimmed_before_comparing(self):
        text = "name\nMajeda\n  Majeda  \n"
        _, rows, report = csvclean.clean_csv(text)
        self.assertEqual(rows, [["Majeda"]])
        self.assertEqual(report["duplicates_removed"], 1)

    def test_short_rows_are_padded_and_long_ones_trimmed(self):
        text = "a,b,c\n1,2\n1,2,3,4\n"
        _, rows, report = csvclean.clean_csv(text)
        self.assertEqual(rows, [["1", "2", ""], ["1", "2", "3"]])
        self.assertEqual(report["ragged_rows"], 2)

    def test_byte_order_mark_is_dropped(self):
        text = "\ufeffname,email\nMajeda,a@x.com\n"
        headers, rows, _ = csvclean.clean_csv(text)
        self.assertEqual(headers, ["name", "email"])

    def test_quoted_comma_stays_in_one_cell(self):
        text = 'name,note\nMajeda,"likes commas, a lot"\n'
        _, rows, _ = csvclean.clean_csv(text)
        self.assertEqual(rows, [["Majeda", "likes commas, a lot"]])

    def test_semicolon_file_keeps_its_delimiter(self):
        text = "name;email\nMajeda;a@x.com\n"
        _, rows, report = csvclean.clean_csv(text)
        self.assertEqual(report["delimiter"], ";")
        self.assertEqual(rows, [["Majeda", "a@x.com"]])

    def test_empty_input(self):
        headers, rows, report = csvclean.clean_csv("")
        self.assertEqual(headers, [])
        self.assertEqual(rows, [])
        self.assertEqual(report["rows_in"], 0)

    def test_output_round_trips(self):
        headers = ["name", "note"]
        rows = [["Majeda", "likes commas, a lot"]]
        text = csvclean.to_csv_text(headers, rows)
        again_headers, again_rows, _ = csvclean.clean_csv(text)
        self.assertEqual(again_headers, headers)
        self.assertEqual(again_rows, rows)


class CommandTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name) / "messy.csv"
        self.path.write_text("name , email\n Majeda , a@x.com \nMajeda,a@x.com\n", encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def run_main(self, argv):
        buffer = io.StringIO()
        with redirect_stdout(buffer):
            code = csvclean.main(argv)
        return code, buffer.getvalue()

    def test_report_only(self):
        code, output = self.run_main([str(self.path), "--report-only"])
        self.assertEqual(code, 0)
        self.assertIn("rows       2 in, 1 out", output)
        self.assertNotIn("Majeda", output)

    def test_writes_the_cleaned_file(self):
        out = Path(self.tmp.name) / "clean.csv"
        code, output = self.run_main([str(self.path), "--out", str(out)])
        self.assertEqual(code, 0)
        self.assertTrue(out.exists())
        self.assertIn("written", output)
        self.assertEqual(out.read_text().splitlines()[0], "name,email")

    def test_json_report(self):
        code, output = self.run_main([str(self.path), "--json"])
        report = json.loads(output)
        self.assertEqual(report["rows_out"], 1)
        self.assertEqual(report["duplicates_removed"], 1)

    def test_missing_file(self):
        code, _ = self.run_main([str(Path(self.tmp.name) / "nope.csv")])
        self.assertEqual(code, 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
