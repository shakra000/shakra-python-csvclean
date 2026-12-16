/* Wires the page to the cleaner in clean.js. */
(function () {
  'use strict';

  var csv = window.ShakraCsv;

  var input = document.getElementById('csv');
  var statusEl = document.getElementById('status');
  var resultsEl = document.getElementById('results');
  var reportEl = document.getElementById('report');
  var previewEl = document.getElementById('preview');
  var previewNote = document.getElementById('preview-note');
  var downloadButton = document.getElementById('download');

  var PREVIEW_ROWS = 40;

  var SAMPLE = [
    '\ufeffName , Email ,,Phone',
    '"  Majeda  ",majeda@example.com,,+961 78 936 310',
    'Ahmad,  ahmad@example.com , ,+961 71 000 000',
    '',
    'Majeda,majeda@example.com,,+961 78 936 310',
    'Sara,sara@example.com,extra,cell,here'
  ].join('\n');

  var current = null;
  var timer = null;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function plural(count, word) {
    return count + ' ' + word + (count === 1 ? '' : 's');
  }

  function setStatus(text, isError) {
    statusEl.textContent = text;
    statusEl.className = 'status' + (isError ? ' error' : '');
  }

  function render() {
    var text = input.value;

    if (!text.trim()) {
      resultsEl.hidden = true;
      downloadButton.disabled = true;
      current = null;
      setStatus('Paste a CSV to start.');
      return;
    }

    var result = csv.cleanCsv(text);
    var report = result.report;

    if (!report.columns) {
      resultsEl.hidden = true;
      downloadButton.disabled = true;
      current = null;
      setStatus('That does not look like a CSV: there is no header row in it.', true);
      return;
    }

    current = result;
    resultsEl.hidden = false;
    downloadButton.disabled = false;

    var items = [];
    items.push({ kind: 'good', html: 'Detected <strong>' + escapeHtml(report.delimiterName) + '</strong> as the separator and <strong>' +
      plural(report.columns, 'column') + '</strong>.' });
    items.push({ html: '<strong>' + plural(report.rowsIn, 'row') + '</strong> in, <strong>' +
      plural(report.rowsOut, 'row') + '</strong> out.' });

    if (report.duplicatesRemoved) {
      items.push({ kind: 'warn', html: 'Removed <strong>' + plural(report.duplicatesRemoved, 'repeated row') + '</strong>.' });
    }
    if (report.emptyRemoved) {
      items.push({ kind: 'warn', html: 'Removed <strong>' + plural(report.emptyRemoved, 'blank row') + '</strong>.' });
    }
    if (report.raggedRows) {
      items.push({ kind: 'warn', html: 'Lined up <strong>' + plural(report.raggedRows, 'row') +
        '</strong> that had the wrong number of cells.' });
    }
    if (!report.duplicatesRemoved && !report.emptyRemoved && !report.raggedRows) {
      items.push({ kind: 'good', html: 'Nothing was dropped: only the spacing and the header names needed fixing.' });
    }

    reportEl.innerHTML = items.map(function (item) {
      return '<li class="' + (item.kind || '') + '">' + item.html + '</li>';
    }).join('');

    var head = '<thead><tr>' + result.headers.map(function (name) {
      return '<th scope="col">' + escapeHtml(name) + '</th>';
    }).join('') + '</tr></thead>';

    var body = result.rows.slice(0, PREVIEW_ROWS).map(function (row) {
      return '<tr>' + row.map(function (cell) {
        return '<td>' + (cell === '' ? '<span class="empty-cell">·</span>' : escapeHtml(cell)) + '</td>';
      }).join('') + '</tr>';
    }).join('');

    previewEl.innerHTML = head + '<tbody>' + body + '</tbody>';
    previewNote.textContent = result.rows.length > PREVIEW_ROWS
      ? 'first ' + PREVIEW_ROWS + ' of ' + result.rows.length + ' rows'
      : '';

    setStatus('Ready. The download has the cleaned CSV with all ' + plural(result.rows.length, 'row') + '.');
  }

  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(render, 200);
  }

  function download() {
    if (!current) return;
    var text = csv.toCsvText(current.headers, current.rows, current.report.delimiter);
    var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'cleaned.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    setStatus('Downloaded cleaned.csv with ' + plural(current.rows.length, 'row') + '.');
  }

  input.addEventListener('input', schedule);
  downloadButton.addEventListener('click', download);

  document.getElementById('sample').addEventListener('click', function () {
    input.value = SAMPLE;
    render();
  });

  document.getElementById('clear').addEventListener('click', function () {
    input.value = '';
    input.focus();
    render();
  });

  render();
})();
