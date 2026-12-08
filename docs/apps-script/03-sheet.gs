/* When&Where.biz inquiry backend — Sheet + helpers (03-sheet)
   One of four files — paste each into the Apps Script project under
   its own name (00-config, 01-endpoints, 02-emails, 03-sheet; the
   editor adds .gs). Apps Script has no imports: all four share one
   global scope, so functions call across files freely. The numbers
   set load order and editor sort — config first, since the rest
   read it. Delete the default Code.gs contents so nothing is
   defined twice. See README.md in this folder for the full map. */

/**
 * Escape a value for the HTML notification email.
 * @param {*} s The value to escape.
 * @return {string} The value with &, <, >, " and ' escaped.
 */
function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Trim a posted field to a string, capped at the given length.
 * @param {*} v The posted value (e.parameter values are strings).
 * @param {number} max Maximum length; longer values are truncated.
 * @return {string} The trimmed, capped value ('' when absent).
 */
/* R35: length caps — Sheets cells cap at 50,000 chars and an oversized field threw the append. */
/* R35: length caps — Sheets cells cap at 50,000 chars and an oversized field threw the append. */
function clean(v, max) {
  var s = String(v || '').trim();
  return max && s.length > max ? s.slice(0, max) : s;
}

/**
 * Guard a value against formula injection before it is written to the
 * Sheet. A cell starting with =, +, - or @ is interpreted as a formula
 * when the Sheet (or an exported CSV) is opened elsewhere — a visitor's
 * "dream" text of `=HYPERLINK("…")` would execute. Prefixing with a
 * single quote forces Sheets to store it as plain text (the quote is
 * not displayed).
 * @param {string} s The value to guard.
 * @return {string} The value, quote-prefixed when it needs it.
 */
/* R36: formula-injection guard — values starting = + - @ are stored as text, not formulas. */
/* R36: formula-injection guard — values starting = + - @ are stored as text, not formulas. */
function asText(s) {
  return /^[=+@-]/.test(s) ? "'" + s : s;
}

/**
 * Return the Inquiries sheet, creating it (with headers) when needed,
 * and repair a headerless tab. The old code wrote headers only when
 * getLastRow() === 0, so a tab with pasted rows and no headers silently
 * treated row 1 as a header and misaligned every column after it.
 * @param {Spreadsheet} ss The bound spreadsheet.
 * @return {Sheet} The Inquiries sheet, guaranteed to carry HEADERS in row 1.
 */
/* R37: a headerless tab used to silently treat row 1 as the header — repair it before appending. */
/* R37: a headerless tab used to silently treat row 1 as the header — repair it before appending. */
function ensureSheet(ss) {
  var sheet = ss.getSheetByName('Inquiries') || ss.insertSheet('Inquiries');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    return sheet;
  }
  var first = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  var ok = first.length === HEADERS.length &&
    first.every(function (v, i) { return String(v) === HEADERS[i]; });
  if (!ok) sheet.insertRowBefore(1).getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  return sheet;
}

