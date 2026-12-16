#!/usr/bin/env python3
"""csvclean - make a messy CSV file tidy, and say what it changed.

    csvclean.py export.csv                 print the cleaned CSV
    csvclean.py export.csv --out clean.csv write it to a file
    csvclean.py export.csv --report-only   just the report

What it fixes: a byte order mark, the wrong delimiter guess, spaces around
cells, empty header names, duplicate header names, blank rows, repeated rows,
and rows with the wrong number of cells.

Standard library only.
"""

import argparse
import csv
import io
import json
import sys

DELIMITERS = [",", ";", "\t", "|"]


def sniff_delimiter(text):
    """Guess the delimiter from the first line that has content."""
    first_line = ""
    for line in text.splitlines():
        if line.strip():
            first_line = line
            break
    counts = {delimiter: first_line.count(delimiter) for delimiter in DELIMITERS}
    best = max(counts, key=counts.get)
    if counts[best] == 0:
        return ",", "comma"
    names = {",": "comma", ";": "semicolon", "\t": "tab", "|": "pipe"}
    return best, names[best]


def tidy_cell(value):
    """Trim a cell and squeeze runs of spaces and tabs into one space."""
    if value is None:
        return ""
    text = str(value).replace("\r\n", "\n")
    text = text.replace("\t", " ")
    while "  " in text:
        text = text.replace("  ", " ")
    return text.strip()


def clean_headers(raw_headers):
    """Readable, unique, non-empty column names."""
    headers = []
    seen = {}
    for index, raw in enumerate(raw_headers):
        name = tidy_cell(raw)
        if not name:
            name = "column_%d" % (index + 1)
        if name in seen:
            seen[name] += 1
            name = "%s_%d" % (name, seen[name])
        else:
            seen[name] = 1
        headers.append(name)
    return headers


def clean_csv(text):
    """Return (headers, rows, report) for one CSV document."""
    if text.startswith("\ufeff"):
        text = text[1:]

    delimiter, delimiter_name = sniff_delimiter(text)
    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    records = list(reader)

    report = {
        "delimiter": delimiter,
        "delimiter_name": delimiter_name,
        "rows_in": 0,
        "rows_out": 0,
        "empty_removed": 0,
        "duplicates_removed": 0,
        "ragged_rows": 0,
        "columns": 0,
    }

    if not records:
        return [], [], report

    headers = clean_headers(records[0])
    body = records[1:]
    report["rows_in"] = len(body)

    width = len(headers)
    report["columns"] = width

    cleaned = []
    seen_rows = set()
    for record in body:
        cells = [tidy_cell(cell) for cell in record]
        if len(cells) != width:
            report["ragged_rows"] += 1
            if len(cells) < width:
                cells = cells + [""] * (width - len(cells))
            else:
                cells = cells[:width]
        if not any(cells):
            report["empty_removed"] += 1
            continue
        key = tuple(cells)
        if key in seen_rows:
            report["duplicates_removed"] += 1
            continue
        seen_rows.add(key)
        cleaned.append(cells)

    report["rows_out"] = len(cleaned)
    return headers, cleaned, report


def to_csv_text(headers, rows, delimiter=","):
    buffer = io.StringIO()
    writer = csv.writer(buffer, delimiter=delimiter, lineterminator="\n")
    writer.writerow(headers)
    writer.writerows(rows)
    return buffer.getvalue()


def print_report(report, path=None):
    print("csvclean%s" % (": " + path if path else ""))
    print("  delimiter  %r (%s)" % (report["delimiter"], report["delimiter_name"]))
    print("  columns    %d" % report["columns"])
    print("  rows       %d in, %d out" % (report["rows_in"], report["rows_out"]))
    dropped = []
    if report["duplicates_removed"]:
        dropped.append("%d duplicate rows" % report["duplicates_removed"])
    if report["empty_removed"]:
        dropped.append("%d empty rows" % report["empty_removed"])
    print("  dropped    %s" % (", ".join(dropped) if dropped else "nothing"))
    if report["ragged_rows"]:
        print("  note       %d rows had the wrong number of cells and were lined up" % report["ragged_rows"])


def main(argv=None):
    parser = argparse.ArgumentParser(prog="csvclean", description="Make a messy CSV file tidy.")
    parser.add_argument("path", help="the CSV file to clean")
    parser.add_argument("--out", help="write the cleaned CSV here instead of printing it")
    parser.add_argument("--report-only", action="store_true", help="print the report and nothing else")
    parser.add_argument("--json", action="store_true", help="machine readable report")
    args = parser.parse_args(argv)

    try:
        with open(args.path, "r", encoding="utf-8-sig", newline="") as handle:
            text = handle.read()
    except OSError as error:
        print("cannot read %s: %s" % (args.path, error), file=sys.stderr)
        return 2

    headers, rows, report = clean_csv(text)
    cleaned_text = to_csv_text(headers, rows, report["delimiter"])

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print_report(report, args.path)
        if not args.out and not args.report_only:
            print()
            print(cleaned_text, end="")

    if args.out:
        try:
            with open(args.out, "w", encoding="utf-8", newline="") as handle:
                handle.write(cleaned_text)
        except OSError as error:
            print("cannot write %s: %s" % (args.out, error), file=sys.stderr)
            return 2
        if not args.json:
            print("  written    %s" % args.out)

    return 0


if __name__ == "__main__":
    sys.exit(main())
