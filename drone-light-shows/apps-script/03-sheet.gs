/* When&Where Drone inquiry backend — Sheet + helpers (03-sheet)
   One of four files — paste each into the Apps Script project under
   its own name (00-config, 01-endpoints, 02-emails, 03-sheet; the
   editor adds .gs). Apps Script has no imports: all four share one
   global scope, so functions call across files freely. The numbers
   set load order and editor sort — config first, since the rest
   read it. Delete the default Code.gs contents so nothing is
   defined twice. See README.md in this folder for the full map. */

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* Sheets formula injection: a value starting with =, +, - or @ (or a
   tab / carriage return) is read as a formula when the Sheet is opened.
   Prefix such values with a single quote so a hostile dream or name
   field can't run code in the leads Sheet. The quote is a display
   marker, not part of the value. */
function safeCell(v) {
  var s = String(v == null ? '' : v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

/* Header row for the Spam log tab, in column order. */
var SPAM_HEADERS = ['Submitted', 'Reason', 'Name', 'Email', 'Phone',
  'Type', 'Date', 'Venue', 'Message', 'Fill seconds', 'Webdriver',
  'Timezone', 'Language'];

/* Record one dropped submission in the Spam log tab, so repeat
   templates, domains and phone shapes can be spotted across hits.
   The form-side signals (fill time, webdriver flag, timezone,
   language) are stored ONLY here — clean inquiries discard them.
   Best-effort: a logging failure must never change the silent-drop
   response, so everything is caught. Cells go through safeCell like
   the Inquiries tab — a spam payload must not run as a formula in
   the log either. */
function logSpam(reason, p) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return;
    var sheet = ss.getSheetByName('Spam log') || ss.insertSheet('Spam log');
    if (sheet.getLastRow() === 0) sheet.appendRow(SPAM_HEADERS);
    function cap(v, max) { return String(v || '').trim().slice(0, max); }
    var row = [new Date(), reason, cap(p.name, 100), cap(p.email, 254),
      cap(p.phone, 30), cap(p.type, 60), cap(p.date, 10),
      cap(p.venue, 200), cap(p.dream, 2000), cap(p.fillSeconds, 10),
      cap(p.webdriver, 10), cap(p.tz, 60), cap(p.lang, 20)];
    sheet.appendRow(row.map(safeCell));
  } catch (err) {
    Logger.log('Spam log failed: ' + err);
  }
}
