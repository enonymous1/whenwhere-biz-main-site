/* When&Where Drone inquiry backend — Endpoints (01-endpoints)
   One of four files — paste each into the Apps Script project under
   its own name (00-config, 01-endpoints, 02-emails, 03-sheet; the
   editor adds .gs). Apps Script has no imports: all four share one
   global scope, so functions call across files freely. The numbers
   set load order and editor sort — config first, since the rest
   read it. Delete the default Code.gs contents so nothing is
   defined twice. See README.md in this folder for the full map. */

/* JSON answer — Apps Script always returns HTTP 200, even when doPost
   rejects the submission, so the body is the verdict, not the status.
   The page parses this and only shows "thank you" when ok is true. */
function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Spam verdict for one submission, run before anything is saved or
 * emailed. The endpoint URL is in the public page, so bots POST
 * straight at it. Returns:
 *   ''            plausible inquiry — save and email as normal
 *   a reason      certain spam — return ok, save no inquiry, email
 *                 nobody, so the bot sees success and learns
 *                 nothing; the reason ('honeypot', 'name-link',
 *                 'past-date', 'malformed-date') goes to the Spam
 *                 log tab with the payload (see logSpam)
 * An empty date is fine: the page does not require one (flexible-date
 * clients), so only a present-but-impossible date counts as spam.
 * Links in the message are not filtered — they land in the Sheet
 * anyway, so they are treated like any other inquiry. A filled
 * honeypot drops too: the form carries a hidden 'website' field
 * people never see, and auto-fill bots that complete every field
 * trip it.
 * @param {Object} p The posted parameters (e.parameter).
 * @return {string} '' or the drop reason.
 */
function spamVerdict(p) {
  if (String(p.website || '').trim()) return 'honeypot';
  var name = String(p.name || '').trim().toLowerCase();
  if (name.indexOf('http://') !== -1 || name.indexOf('https://') !== -1 ||
      name.indexOf('www.') !== -1) return 'name-link';
  var date = String(p.date || '').trim();
  if (date) {
    /* The page's date input only ever posts yyyy-MM-dd, and never a
       past date (its floor blocks that in the browser). Anything else
       here is a direct POST, not a person using the form. ISO dates
       compare correctly as strings. */
    var today = Utilities.formatDate(new Date(),
      Session.getScriptTimeZone(), 'yyyy-MM-dd');
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) return 'malformed-date';
    if (date < today) return 'past-date';
  }
  return '';
}

function doPost(e) {
  try {
    return doPostInner(e);
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message || err) });
  }
}

function doPostInner(e) {
  var p = (e && e.parameter) || {};

  /* Spam filter (see spamVerdict): certain spam is dropped silently
     — ok back, no inquiry row, no email. The payload is recorded in
     the Spam log tab for pattern-spotting. */
  var verdict = spamVerdict(p);
  if (verdict) {
    logSpam(verdict, p);
    return jsonOut({ ok: true });
  }

  /* Phone is optional, but a filled-in number must look like one —
     same rule the page checks (phoneOk in src/studio.ts); keep in
     sync. 10 digits (or 11 starting with 1), or + and 7-15 digits
     (E.164); a trailing extension is ignored. */
  var phone = String(p.phone || '').trim();
  if (phone) {
    var s = phone.replace(/\s*(x|ext\.?)\s*\d+$/i, '');
    var digits = s.replace(/\D/g, '');
    var phoneOk = /^\+?[0-9\s().-]+$/.test(s) &&
      (s.charAt(0) === '+' ? digits.length >= 7 && digits.length <= 15
        : digits.length === 10 || (digits.length === 11 && digits.charAt(0) === '1'));
    if (!phoneOk) return jsonOut({ ok: false, error: 'that phone number does not look complete' });
  }

  /* Spam guard — drop a repeat of the same email + event date inside
     5 minutes. The lock keeps two simultaneous posts from both
     slipping through; if the lock can't be had, check the cache
     anyway and carry on (fail open, never drop a real inquiry). */
  if (p.email) {
    var throttleKey = 'inq:' + String(p.email).trim().toLowerCase()
      + '|' + String(p.date || '').trim();
    var cache = CacheService.getScriptCache();
    var lock = LockService.getScriptLock();
    var haveLock = false;
    try { haveLock = lock.tryLock(5000); } catch (err) { haveLock = false; }
    try {
      if (cache.get(throttleKey)) return jsonOut({ ok: true, duplicate: true });
      cache.put(throttleKey, '1', 300);
    } finally {
      if (haveLock) { try { lock.releaseLock(); } catch (err2) {} }
    }
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Inquiries') || ss.insertSheet('Inquiries');
  /* First row is the header. It is written once, when the tab is still
     empty — a sheet that already has rows keeps whatever headers it
     has, so this never duplicates them. If you are adding headers to
     an existing sheet by hand, insert a row at the top instead of
     typing over row 1. */
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Submitted Date', 'Name', 'Email', 'Phone', 'Event Type',
      'Event Date', 'Venue/Town', 'Expected guests', 'Budget Estimate',
      'Package', 'Stage', 'isSurprise', 'Would love to see']);
  }
  sheet.appendRow([new Date(), safeCell(p.name), safeCell(p.email),
    safeCell(p.phone), safeCell(p.type), safeCell(p.date),
    safeCell(p.venue), safeCell(p.guests), safeCell(p.budget),
    safeCell(p.pkg), safeCell(p.stage), safeCell(p.surprise),
    safeCell(p.dream)]);

  /* Link back to the Inquiries tab, for the full history — it goes in
     the notification email (plain text + HTML) so one click opens the
     Sheet at the row this inquiry just landed in. */
  var sheetUrl = ss.getUrl().split('#')[0] + '#gid=' + sheet.getSheetId();

  var fields = [
    ['Name', p.name], ['Email', p.email], ['Phone', p.phone],
    ['Event type', p.type], ['Event date', p.date],
    ['Venue / town', p.venue], ['Expected guests', p.guests],
    ['Rough budget', p.budget], ['Package of interest', p.pkg],
    ['Planning stage', p.stage], ['Surprise', p.surprise]
  ];

  /* Plain-text body — also the fallback for clients without HTML. */
  var textLines = ['New drone light show inquiry — ' + (p.type || 'event'), ''];
  for (var i = 0; i < fields.length; i++) {
    var v = (fields[i][1] || '').trim();
    if (v) textLines.push(fields[i][0] + ': ' + v);
  }
  var dream = (p.dream || '').trim();
  if (dream) textLines.push('', 'In the sky, we would love to see:', dream);
  textLines.push('', 'View all inquiries in the Sheet: ' + sheetUrl);
  var text = textLines.join('\n');

  /* HTML body — same fields, laid out like the form. */
  var rows = '';
  for (var j = 0; j < fields.length; j++) {
    var val = (fields[j][1] || '').trim();
    if (!val) continue;
    rows += '<tr><td style="padding:9px 14px 9px 0;vertical-align:top;width:150px;'
      + 'font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#d9a441;'
      + 'font-weight:700;">' + esc(fields[j][0]) + '</td>'
      + '<td style="padding:9px 0;vertical-align:top;font-size:15px;color:#ffffff;">'
      + esc(val) + '</td></tr>';
  }
  var dreamHtml = dream
    ? '<p style="margin:18px 0 0;padding:14px 16px;background:#141a3d;border-radius:8px;'
      + 'font-size:15px;line-height:1.6;color:#e8ecff;">' + esc(dream).replace(/\n/g, '<br>') + '</p>'
    : '';
  var html =
    '<div style="background:#060a1a;padding:28px 12px;font-family:Arial,Helvetica,sans-serif;">'
    + '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" '
    + 'style="width:100%;max-width:600px;background:#0d1230;border:1px solid #d9a441;'
    + 'border-radius:12px;padding:28px 30px;">'
    + '<tr><td style="font-size:11px;letter-spacing:.3em;color:#d9a441;font-weight:700;">'
    + 'WHEN&amp;WHERE.BIZ</td></tr>'
    + '<tr><td style="padding:8px 0 4px;font-family:Georgia,serif;font-size:26px;color:#ffffff;">'
    + 'New drone inquiry — ' + esc(p.type || 'event') + '</td></tr>'
    + '<tr><td style="padding:0 0 14px;font-size:13px;color:#aab3d6;">'
    + 'Saved to your private Sheet &middot; Inquiries tab. Reply from your personal Gmail.</td></tr>'
    + '<tr><td><table role="presentation" cellpadding="0" cellspacing="0" border="0" '
    + 'style="width:100%;border-top:1px solid #2a3263;">' + rows + '</table></td></tr>'
    + (dream ? '<tr><td style="padding:16px 0 0;font-size:11px;letter-spacing:.14em;'
      + 'text-transform:uppercase;color:#d9a441;font-weight:700;">In the sky</td></tr>'
      + '<tr><td>' + dreamHtml + '</td></tr>' : '')
    + '<tr><td style="padding:18px 0 0;font-size:14px;">'
      + '<a href="' + esc(sheetUrl) + '" style="color:#d9a441;">View all inquiries in the private Sheet &rarr;</a></td></tr>'
    + '</table></div>';

  /* The visitor's confirmation goes FIRST, then the owner
     notification — if the daily MailApp quota runs out mid-send, the
     person waiting on proof their inquiry landed gets the email, not
     just the owner. Both are best-effort; neither can fail the save.
     Deduped repeats never reach here (they return 'ok' above), so
     nobody gets a second confirmation. A leftover placeholder
     NOTIFY_EMAIL is never mailed to — the notify is skipped and the
     confirmation's replies go to the script owner's Gmail. */
  var email = (p.email || '').trim();
  var notifyOk = !!NOTIFY_EMAIL && NOTIFY_EMAIL !== 'your-personal-email@example.com';
  if (SEND_CONFIRMATION && email) {
    try {
      var confirm = buildConfirmEmail(email, fields, dream);
      var confirmOpts = { htmlBody: confirm.htmlBody, name: 'When&Where.biz' };
      if (notifyOk) confirmOpts.replyTo = NOTIFY_EMAIL;
      MailApp.sendEmail(email, confirm.subject, confirm.body, confirmOpts);
    } catch (confirmErr) {
      Logger.log('Drone inquiry saved but confirmation email failed: ' + confirmErr);
    }
  }
  /* Notification is best-effort: the row above is already saved, so a
     mail failure (bad NOTIFY_EMAIL, daily MailApp quota) must not
     report a saved inquiry as failed. */
  if (notifyOk) {
    try {
      MailApp.sendEmail(NOTIFY_EMAIL,
        'New drone light show inquiry — ' + (p.type || 'event'), text,
        { htmlBody: html, replyTo: email, name: 'When&Where.biz' });
    } catch (mailErr) {
      Logger.log('Drone inquiry saved but notification email failed: ' + mailErr);
    }
  }
  return jsonOut({ ok: true });
}
