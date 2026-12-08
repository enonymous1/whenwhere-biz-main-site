/* When&Where.biz inquiry backend — Endpoints (01-endpoints)
   One of four files — paste each into the Apps Script project under
   its own name (00-config, 01-endpoints, 02-emails, 03-sheet; the
   editor adds .gs). Apps Script has no imports: all four share one
   global scope, so functions call across files freely. The numbers
   set load order and editor sort — config first, since the rest
   read it. Delete the default Code.gs contents so nothing is
   defined twice. See README.md in this folder for the full map. */

/**
 * Validate the posted fields. The page validates too, but a direct POST
 * bypasses the page entirely — the server is the only check that cannot
 * be skipped. Returns an error string, or '' when the inquiry is valid.
 * @param {Object} p The posted parameters (e.parameter).
 * @return {string} '' when valid, otherwise a short client-safe message.
 */
/* R34: server-side validation — the client checks are trivially bypassed by a direct POST. */
/* R34: server-side validation — the client checks are trivially bypassed by a direct POST. */
function validate(p) {
  if (!clean(p.name, MAX_LEN.name)) return 'name is required';
  /* Phone is optional, but a filled-in number must look like one —
     same rule the page checks (phoneOk in index.html); keep in sync.
     10 digits (or 11 starting with 1), or + and 7-15 digits (E.164);
     a trailing extension is ignored. */
  var phone = clean(p.phone, MAX_LEN.phone);
  if (phone) {
    var s = phone.replace(/\s*(x|ext\.?)\s*\d+$/i, '');
    var digits = s.replace(/\D/g, '');
    var phoneOk = /^\+?[0-9\s().-]+$/.test(s) &&
      (s.charAt(0) === '+' ? digits.length >= 7 && digits.length <= 15
        : digits.length === 10 || (digits.length === 11 && digits.charAt(0) === '1'));
    if (!phoneOk) return 'that phone number does not look complete';
  }
  var email = clean(p.email, MAX_LEN.email);
  if (!email || !EMAIL_RE.test(email)) return 'a valid email is required';
  if (!clean(p.type, MAX_LEN.type)) return 'type is required';
  return '';
}

/**
 * Spam verdict for one submission, run before anything is saved or
 * emailed. The endpoint URL is in the public page, so bots POST
 * straight at it — the first two landed 2026-12-04/05, both with
 * event dates decades in the past (1985, 1980), venue = name, and
 * one carrying an ad link. Returns:
 *   ''            plausible inquiry — save and email as normal
 *   a reason      certain spam — return 'ok', save no inquiry, email
 *                 nobody, so the bot sees success and learns
 *                 nothing; the reason ('honeypot', 'name-link',
 *                 'past-date', 'malformed-date') goes to the Spam
 *                 log tab with the payload (see logSpam)
 * An empty date is fine: the page does not require one (flexible-date
 * clients), so only a present-but-impossible date counts as spam.
 * Links in the message are not filtered — they land in the Sheet
 * anyway, so they are treated like any other inquiry. A link in the
 * NAME is different: no real name carries a URL (2026-12-07 spam put
 * its ad link there), so that drops too. So does a filled honeypot:
 * the form carries a hidden 'website' field people never see, and
 * auto-fill bots that complete every field trip it.
 * @param {Object} p The posted parameters (e.parameter).
 * @return {string} '' or the drop reason.
 */
function spamVerdict(p) {
  if (clean(p.website, 200)) return 'honeypot';
  var name = clean(p.name, MAX_LEN.name).toLowerCase();
  if (name.indexOf('http://') !== -1 || name.indexOf('https://') !== -1 ||
      name.indexOf('www.') !== -1) return 'name-link';
  var date = clean(p.date, MAX_LEN.date);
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

/**
 * Health check for a browser visit. The endpoint is POST-only; without
 * doGet a visit showed Google's generic script-error page, which reads
 * as "the form is broken" to anyone testing the URL by hand.
 * @return {TextOutput} Plain text noting the endpoint is POST-only.
 */
function doGet() {
  return ContentService.createTextOutput(
    'When&Where.biz inquiry endpoint — POST an inquiry here; see the site for the form.')
    .setMimeType(ContentService.MimeType.TEXT);
}

/**
 * Handle one inquiry POST from the site form (or a direct POST).
 * Order is deliberate: validate → lock → dedup-check → append →
 * confirmation (best-effort, visitor first) → notify (best-effort) →
 * mark throttled. The throttle key is written LAST, so a
 * failure before it leaves the visitor free to retry immediately instead
 * of being locked out for 5 minutes with a lost inquiry.
 * @param {Object} e The Apps Script event; e.parameter holds the fields.
 * @return {TextOutput} 'ok', or a generic 'error: …' (detail is logged,
 *   never returned — the endpoint is public and must not leak internals).
 */
function doPost(e) {
  try {
    var p = (e && e.parameter) || {};
    var problem = validate(p);
    if (problem) return ContentService.createTextOutput('error: ' + problem);

    /* Spam filter (see spamVerdict): certain spam is dropped
       silently — 'ok' back, no inquiry row, no email. The payload
       is recorded in the Spam log tab for pattern-spotting. */
    var verdict = spamVerdict(p);
    if (verdict) {
      logSpam(verdict, p);
      return ContentService.createTextOutput('ok');
    }

    var email = clean(p.email, MAX_LEN.email);
    var date = clean(p.date, MAX_LEN.date);
    var throttleKey = 'inq:' + email.toLowerCase() + '|' + date;
    var cache = CacheService.getScriptCache();
    var lock = LockService.getScriptLock();
    var haveLock = false;
    // R31: the lock wraps the whole check-append-notify pipeline — the old code locked only
    // the dedup check, so two first-ever submits could both write headers.
    // R31: the lock wraps the whole check-append-notify pipeline — the old code locked only
    // the dedup check, so two first-ever submits could both write headers.
    try { haveLock = lock.tryLock(10000); } catch (err) { haveLock = false; }
    if (!haveLock) {
      /* Another submit is being written right now. The visitor's retry is
         dedup-safe, so asking them to retry is correct — silently
         dropping the inquiry would be worse. */
      return ContentService.createTextOutput('error: busy, please retry');
    }
    try {
      if (cache.get(throttleKey)) return ContentService.createTextOutput('ok');

      var ss = SpreadsheetApp.getActiveSpreadsheet();
      if (!ss) throw new Error('no bound spreadsheet');
      var sheet = ensureSheet(ss);
      var row = [new Date(), clean(p.name, MAX_LEN.name), email,
        clean(p.phone, MAX_LEN.phone), clean(p.type, MAX_LEN.type), date,
        clean(p.venue, MAX_LEN.venue), clean(p.guests, MAX_LEN.guests),
        clean(p.budget, MAX_LEN.budget), clean(p.stage, MAX_LEN.stage),
        clean(p.dream, MAX_LEN.dream)];
      sheet.appendRow(row.map(asText));

      /* Link back to the Inquiries tab, for the full history — it goes in
         the notification email (plain text + HTML) so one click opens the
         Sheet at the row this inquiry just landed in. */
      var sheetUrl = ss.getUrl().split('#')[0] + '#gid=' + sheet.getSheetId();

      var fields = [
        ['Name', row[1]], ['Email', row[2]], ['Phone', row[3]],
        ['Here about', row[4]], ['Event date', row[5]],
        ['Venue / town', row[6]], ['Expected guests', row[7]],
        ['Rough budget', row[8]], ['Planning stage', row[9]]
      ];

      /* Plain-text body — also the fallback for clients without HTML. */
      var textLines = ['New When&Where inquiry — ' + (row[4] || 'event'), ''];
      for (var i = 0; i < fields.length; i++) {
        var v = (fields[i][1] || '').trim();
        if (v) textLines.push(fields[i][0] + ': ' + v);
      }
      var dream = (row[10] || '').trim();
      if (dream) textLines.push('', 'About the night:', dream);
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
          + 'font-size:15px;line-height:1.6;color:#e8ecff;">' + esc(dream).replace(/\r?\n/g, '<br>') + '</p>'
        : '';
      var html =
        '<div style="background:#060a1a;padding:28px 12px;font-family:Arial,Helvetica,sans-serif;">'
        + '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" '
        + 'style="width:100%;max-width:600px;background:#0d1230;border:1px solid #d9a441;'
        + 'border-radius:12px;padding:28px 30px;">'
        + '<tr><td style="font-size:11px;letter-spacing:.3em;color:#d9a441;font-weight:700;">'
        + 'WHEN&amp;WHERE.BIZ</td></tr>'
        + '<tr><td style="padding:8px 0 4px;font-family:Georgia,serif;font-size:26px;color:#ffffff;">'
        + 'New inquiry — ' + esc(row[4] || 'event') + '</td></tr>'
        + '<tr><td style="padding:0 0 14px;font-size:13px;color:#aab3d6;">'
        + 'Saved to your private Sheet &middot; Inquiries tab. Reply from your personal Gmail.</td></tr>'
        + '<tr><td><table role="presentation" cellpadding="0" cellspacing="0" border="0" '
        + 'style="width:100%;border-top:1px solid #2a3263;">' + rows + '</table></td></tr>'
        + (dream ? '<tr><td style="padding:16px 0 0;font-size:11px;letter-spacing:.14em;'
          + 'text-transform:uppercase;color:#d9a441;font-weight:700;">About the night</td></tr>'
          + '<tr><td>' + dreamHtml + '</td></tr>' : '')
        + '<tr><td style="padding:18px 0 0;font-size:14px;">'
        + '<a href="' + esc(sheetUrl) + '" style="color:#d9a441;">View all inquiries in the private Sheet &rarr;</a></td></tr>'
        + '</table></div>';

      /* R39: the visitor's confirmation goes FIRST, then the owner
         notification — if the daily MailApp quota runs out mid-send, the
         person waiting on proof their inquiry landed gets the email, not
         just the owner. Both are best-effort; neither can fail the save.
         Deduped repeats never reach here (they return 'ok' above), so
         nobody gets a second confirmation. */
      var notifyOk = NOTIFY_EMAIL && NOTIFY_EMAIL !== 'your-personal-email@example.com' &&
        NOTIFY_EMAIL.split(',').every(function (a) { return EMAIL_RE.test(a.trim()); });
      if (SEND_CONFIRMATION) {
        try {
          var confirm = buildConfirmEmail(email, fields, dream);
          var confirmOpts = { htmlBody: confirm.htmlBody, name: 'When&Where.biz' };
          if (notifyOk) confirmOpts.replyTo = NOTIFY_EMAIL;
          MailApp.sendEmail(email, confirm.subject, confirm.body, confirmOpts);
        } catch (confirmErr) {
          Logger.log('When&Where inquiry saved but confirmation email failed: ' + confirmErr);
        }
      }

      /* Notification is best-effort: the row above is already saved, so a
         mail failure (bad NOTIFY_EMAIL, daily MailApp quota) must not
         report a saved inquiry as failed. The old code let sendEmail
         throw after appendRow, so the visitor saw an error for an inquiry
         that had landed. A bad NOTIFY_EMAIL is logged and mail is skipped. */
      // R32/R33: mail is best-effort — a failure must not fail a saved inquiry — and the
      // notify address is validated first so a leftover placeholder never throws.
      if (notifyOk) {
        try {
          MailApp.sendEmail(NOTIFY_EMAIL,
            'New When&Where inquiry — ' + (row[4] || 'event'), text,
            { htmlBody: html, replyTo: email, name: 'When&Where.biz' });
        } catch (mailErr) {
          Logger.log('When&Where inquiry saved but notification email failed: ' + mailErr);
        }
      } else {
        Logger.log('When&Where inquiry saved; NOTIFY_EMAIL is unset or invalid, notification skipped.');
      }

      /* Only now — after the row and the notify attempt — mark the
         throttle key, so a failure above leaves the retry path open. */
      cache.put(throttleKey, '1', THROTTLE_SECONDS);
      return ContentService.createTextOutput('ok');
    } finally {
      if (haveLock) { try { lock.releaseLock(); } catch (err2) {} }
    }
  } catch (err) {
    /* Never leak internals to a public caller; the detail is in the
       Apps Script Executions log, where the owner looks. */
    Logger.log('When&Where doPost failed: ' + err);
    return ContentService.createTextOutput('error: unavailable, please try again');
  }
}
