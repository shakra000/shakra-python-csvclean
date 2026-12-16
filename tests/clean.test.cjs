/* node tests/clean.test.cjs  -- the browser cleaner must agree with csvclean.py */
const assert = require('node:assert/strict');
const csv = require('../docs/clean.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

test('cells are trimmed and squeezed', () => {
  assert.equal(csv.tidyCell('  Majeda   Shakra  '), 'Majeda Shakra');
  assert.equal(csv.tidyCell('\tA\t\tB\t'), 'A B');
  assert.equal(csv.tidyCell(null), '');
});

test('empty and repeated header names are fixed', () => {
  assert.deepEqual(csv.cleanHeaders(['Name', '', 'Phone']), ['Name', 'column_2', 'Phone']);
  assert.deepEqual(csv.cleanHeaders(['Email', 'Email', 'Email']), ['Email', 'Email_2', 'Email_3']);
});

test('the separator is guessed', () => {
  assert.equal(csv.sniffDelimiter('a,b,c\n1,2,3').delimiter, ',');
  assert.equal(csv.sniffDelimiter('a;b;c\n1;2;3').delimiter, ';');
  assert.equal(csv.sniffDelimiter('a\tb\n1\t2').delimiter, '\t');
  assert.equal(csv.sniffDelimiter('a|b\n1|2').delimiter, '|');
  assert.equal(csv.sniffDelimiter('name\nMajeda').delimiter, ',');
});

test('quoted cells keep their commas and quotes', () => {
  assert.deepEqual(csv.parseCsv('a,"b,c"\nd,"say ""hi"""', ','), [['a', 'b,c'], ['d', 'say "hi"']]);
});

test('duplicates and blank rows are dropped', () => {
  const result = csv.cleanCsv('name,email\nMajeda,a@x.com\n\nMajeda,a@x.com\nAhmad,b@x.com\n');
  assert.deepEqual(result.rows, [['Majeda', 'a@x.com'], ['Ahmad', 'b@x.com']]);
  assert.equal(result.report.duplicatesRemoved, 1);
  assert.equal(result.report.emptyRemoved, 1);
  assert.equal(result.report.rowsIn, 4);
  assert.equal(result.report.rowsOut, 2);
});

test('spaces are trimmed before comparing rows', () => {
  const result = csv.cleanCsv('name\nMajeda\n  Majeda  \n');
  assert.deepEqual(result.rows, [['Majeda']]);
  assert.equal(result.report.duplicatesRemoved, 1);
});

test('short rows are padded and long rows trimmed', () => {
  const result = csv.cleanCsv('a,b,c\n1,2\n1,2,3,4\n');
  assert.deepEqual(result.rows, [['1', '2', ''], ['1', '2', '3']]);
  assert.equal(result.report.raggedRows, 2);
});

test('a byte order mark is dropped', () => {
  const result = csv.cleanCsv('\ufeffname,email\nMajeda,a@x.com\n');
  assert.deepEqual(result.headers, ['name', 'email']);
});

test('semicolon files keep their separator', () => {
  const result = csv.cleanCsv('name;email\nMajeda;a@x.com\n');
  assert.equal(result.report.delimiter, ';');
  assert.deepEqual(result.rows, [['Majeda', 'a@x.com']]);
});

test('empty input is handled', () => {
  const result = csv.cleanCsv('');
  assert.deepEqual(result.rows, []);
  assert.equal(result.report.columns, 0);
});

test('the output reads back as the same table', () => {
  const first = csv.cleanCsv('name,note\nMajeda,"likes commas, a lot"\n');
  const text = csv.toCsvText(first.headers, first.rows, first.report.delimiter);
  const second = csv.cleanCsv(text);
  assert.deepEqual(second.headers, first.headers);
  assert.deepEqual(second.rows, first.rows);
});

test('cells that need quoting are quoted', () => {
  const text = csv.toCsvText(['a', 'b'], [['x,y', 'say "hi"']], ',');
  assert.equal(text, 'a,b\n"x,y","say ""hi"""\n');
});

console.log('\n' + passed + ' tests passed');
