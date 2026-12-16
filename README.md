# csvclean

> **بالعربية:** أداة تنظّف ملفات CSV الفوضوية: تقصّ المسافات، تصلح أسماء الأعمدة، تحذف الصفوف الفارغة والمكرّرة، وتضبط عدد الخلايا، ومعها صفحة تجرّبها في المتصفح.

**Try it in your browser:** https://shakra000.github.io/shakra-python-csvclean/

Make a messy CSV tidy: trim the cells, fix the header names, drop blank and repeated rows, line up rows with the wrong number of cells, and keep the file's own separator.

## Why

Every export is a little broken. A byte order mark at the top that turns `name` into `﻿name`. Header cells with trailing spaces, so `email` and `email ` become two columns. Blank rows from the end of the sheet, the same customer twice because someone pasted twice, one row with an extra cell that shifts everything after it.

Cleaning that by hand in a spreadsheet takes an afternoon and is easy to get wrong. `csvclean` does it the same way every time, and tells you exactly what it dropped.

## Use it

One line, no install step:

```bash
curl -fsSL -o ~/.local/bin/csvclean https://raw.githubusercontent.com/shakra000/shakra-python-csvclean/main/csvclean.py && chmod +x ~/.local/bin/csvclean && csvclean export.csv
```

Or clone and run it in place:

```bash
git clone https://github.com/shakra000/shakra-python-csvclean.git
cd shakra-python-csvclean
python3 csvclean.py export.csv --out clean.csv
```

## What it prints

```
csvclean: export.csv
  delimiter  ',' (comma)
  columns    4
  rows       5 in, 3 out
  dropped    1 duplicate rows, 1 empty rows
  note       2 rows had the wrong number of cells and were lined up
  written    clean.csv
```

## What it fixes

- **The separator**: guessed from the header row, so comma, semicolon, tab and pipe files all work.
- **Spaces**: trimmed around every cell, and runs of spaces inside a cell squeezed to one.
- **Header names**: trimmed, empty ones named `column_3`, and repeated ones made unique (`Email`, `Email_2`).
- **Blank rows**: rows with nothing in any cell.
- **Repeated rows**: exact repeats after the spaces were trimmed, keeping the first.
- **Wrong cell counts**: short rows are padded with empty cells, long ones trimmed, and the count is reported.

It does not guess at your data: nothing is deleted because it "looks" like a duplicate.

## Options

| Option | What it does |
| --- | --- |
| `path` | The CSV file to clean. |
| `--out FILE` | Write the cleaned CSV there instead of printing it. |
| `--report-only` | Print the report and nothing else. |
| `--json` | Machine readable report for scripts. |

## In the browser

The same rules, without installing anything: https://shakra000.github.io/shakra-python-csvclean/

Paste a CSV, read what changed, look at the preview, and download the cleaned file. The page never uploads your data; the cleaning happens in the tab.

The browser version is `docs/clean.js`, and it has its own tests so the page and the terminal keep agreeing.

## Files

```
csvclean.py       the command line tool
tests/            python tests for it
docs/index.html   the browser page
docs/clean.js     the browser cleaner, same rules
docs/app.js       wiring the page
docs/styles.css   the dark circuit look
tests/clean.test.cjs  node tests for the browser cleaner
```

## Tests

```bash
python3 tests/test_csvclean.py     # 19 checks
node tests/clean.test.cjs          # 12 checks, same rules in the browser
```

They cover trimming and squeezing, empty and repeated header names, the separator guess, quoted cells with commas and quotes inside, duplicates and blank rows, padding and trimming short and long rows, a byte order mark, semicolons, empty input, and the round trip from cleaned table back to text.

## One honest limit

It works on UTF-8 text. A file saved in an older Windows encoding (Arabic or Greek from an old Excel, for example) has to be opened and saved as UTF-8 CSV first, otherwise the letters arrive broken and this tool will faithfully keep them broken. It also cleans one file at a time.

## Ideas or something missing?

Email majidayehyashakra@gmail.com, or open an issue here.

## License

MIT. See [LICENSE](LICENSE).
