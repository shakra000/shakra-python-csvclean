/*!
 * Shakra CSV cleaner core
 * Same rules as csvclean.py: tidy cells, fix headers, drop blank and repeated
 * rows, line up rows with the wrong number of cells.
 * No dependencies. Works in the browser and in Node.
 */
(function (root) {
  'use strict';

  var DELIMITERS = [',', ';', '\t', '|'];
  var DELIMITER_NAMES = { ',': 'comma', ';': 'semicolon', '\t': 'tab', '|': 'pipe' };

  function sniffDelimiter(text) {
    var firstLine = '';
    var lines = String(text).split('\n');
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].trim() !== '') { firstLine = lines[i]; break; }
    }
    var best = ',';
    var bestCount = 0;
    DELIMITERS.forEach(function (delimiter) {
      var count = firstLine.split(delimiter).length - 1;
      if (count > bestCount) { bestCount = count; best = delimiter; }
    });
    return { delimiter: best, name: DELIMITER_NAMES[best] };
  }

  function tidyCell(value) {
    if (value === null || value === undefined) return '';
    var text = String(value).replace(/\r\n/g, '\n').replace(/\t/g, ' ');
    text = text.replace(/ {2,}/g, ' ');
    return text.trim();
  }

  function cleanHeaders(rawHeaders) {
    var headers = [];
    var seen = {};
    rawHeaders.forEach(function (raw, index) {
      var name = tidyCell(raw);
      if (!name) name = 'column_' + (index + 1);
      if (Object.prototype.hasOwnProperty.call(seen, name)) {
        seen[name] += 1;
        name = name + '_' + seen[name];
      } else {
        seen[name] = 1;
      }
      headers.push(name);
    });
    return headers;
  }

  /* A small CSV reader: quotes, doubled quotes and newlines inside a cell. */
  function parseCsv(text, delimiter) {
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;
    var index = 0;

    while (index < text.length) {
      var char = text.charAt(index);

      if (inQuotes) {
        if (char === '"') {
          if (text.charAt(index + 1) === '"') { field += '"'; index += 2; continue; }
          inQuotes = false;
          index += 1;
          continue;
        }
        field += char;
        index += 1;
        continue;
      }

      if (char === '"') { inQuotes = true; index += 1; continue; }
      if (char === delimiter) { row.push(field); field = ''; index += 1; continue; }
      if (char === '\r') { index += 1; continue; }
      if (char === '\n') { row.push(field); rows.push(row); row = []; field = ''; index += 1; continue; }

      field += char;
      index += 1;
    }

    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function cleanCsv(text) {
    var source = String(text == null ? '' : text);
    if (source.charCodeAt(0) === 0xfeff) source = source.slice(1);

    var sniffed = sniffDelimiter(source);
    var records = parseCsv(source, sniffed.delimiter);

    var report = {
      delimiter: sniffed.delimiter,
      delimiterName: sniffed.name,
      rowsIn: 0,
      rowsOut: 0,
      emptyRemoved: 0,
      duplicatesRemoved: 0,
      raggedRows: 0,
      columns: 0
    };

    if (!records.length) return { headers: [], rows: [], report: report };

    var headers = cleanHeaders(records[0]);
    var width = headers.length;
    report.columns = width;
    report.rowsIn = records.length - 1;

    var rows = [];
    var seen = {};
    records.slice(1).forEach(function (record) {
      var cells = record.map(tidyCell);
      if (cells.length !== width) {
        report.raggedRows += 1;
        if (cells.length < width) {
          while (cells.length < width) cells.push('');
        } else {
          cells = cells.slice(0, width);
        }
      }
      var hasContent = cells.some(function (cell) { return cell !== ''; });
      if (!hasContent) { report.emptyRemoved += 1; return; }
      var key = JSON.stringify(cells);
      if (Object.prototype.hasOwnProperty.call(seen, key)) { report.duplicatesRemoved += 1; return; }
      seen[key] = true;
      rows.push(cells);
    });

    report.rowsOut = rows.length;
    return { headers: headers, rows: rows, report: report };
  }

  function quoteCell(value, delimiter) {
    var text = String(value == null ? '' : value);
    if (text.indexOf('"') !== -1 || text.indexOf(delimiter) !== -1 ||
        text.indexOf('\n') !== -1 || text.indexOf('\r') !== -1) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function toCsvText(headers, rows, delimiter) {
    var sep = delimiter || ',';
    var lines = [headers.map(function (cell) { return quoteCell(cell, sep); }).join(sep)];
    rows.forEach(function (row) {
      lines.push(row.map(function (cell) { return quoteCell(cell, sep); }).join(sep));
    });
    return lines.join('\n') + '\n';
  }

  var api = {
    cleanCsv: cleanCsv,
    parseCsv: parseCsv,
    sniffDelimiter: sniffDelimiter,
    tidyCell: tidyCell,
    cleanHeaders: cleanHeaders,
    toCsvText: toCsvText
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ShakraCsv = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
