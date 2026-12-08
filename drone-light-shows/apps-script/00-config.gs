/* When&Where Drone inquiry backend — Settings (00-config)
   One of four files — paste each into the Apps Script project under
   its own name (00-config, 01-endpoints, 02-emails, 03-sheet; the
   editor adds .gs). Apps Script has no imports: all four share one
   global scope, so functions call across files freely. The numbers
   set load order and editor sort — config first, since the rest
   read it. Delete the default Code.gs contents so nothing is
   defined twice. See README.md in this folder for the full map. */

/**
 * When&Where Drone Light Shows — inquiry form backend
 * (same setup as the main site's inquiry form)
 *
 * Paste the four files in this folder into a PRIVATE Sheet's
 * Apps Script project, each under its own name: 00-config,
 * 01-endpoints, 02-emails, 03-sheet. Delete the default Code.gs
 * contents so nothing is defined twice. This file (00-config)
 * holds the settings; the rest is machinery.
 *   1. Create a new Google Sheet, e.g. "When&Where Drone Inquiries".
 *   2. Extensions → Apps Script, add the four files.
 *
 * 3. Change NOTIFY_EMAIL below to the personal email you
 *    want new-inquiry notifications sent to. SEND_CONFIRMATION (just
 *    below it) is on by default — it also sends the visitor a short
 *    confirmation email styled like the notification. Those two are
 *    the only settings — everything else stays as it is.
 * 4. Deploy → New deployment → Web app
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the Web app URL and paste it as INQUIRY_ENDPOINT in
 *    config.js (WHENWHERE_CONFIG, at the top of the file), then rebuild
 *    (python3 tools/build.py) and push.
 * 6. Push the site once. From then on the form saves straight to the
 *    private Sheet and emails you. Reply from that personal Gmail.
 *
 * The script creates an 'Inquiries' tab on first submit if it does
 * not exist yet. The first row is a header row, written when the tab
 * is still empty. It appends one row per inquiry, in this order:
 *   Submitted Date | Name | Email | Phone | Event Type | Event Date |
 *   Venue/Town | Expected guests | Budget Estimate | Package | Stage |
 *   isSurprise | Would love to see
 *
 * The notification email is sent twice over: a plain-text body for
 * clients that can't render HTML, and an htmlBody laid out like the
 * form itself (Night & Gold, one labelled row per field). Reply-To is
 * the visitor's email, so Reply in Gmail goes straight to them.
 *
 * If you change this code after deploying, Deploy → Manage deployments
 * → edit the deployment and pick the new version — otherwise the live
 * Web app URL keeps running the old code.
 *
 * Spam guard: one inquiry per email + event date per 5 minutes. A
 * repeat inside that window gets {"ok":true,"duplicate":true} back,
 * but no second row and no second email — the page treats that as
 * success, because the inquiry is already in. The form itself also
 * blocks a re-send from the same browser for 5 minutes — the server
 * check is the one that can't be bypassed by posting straight at the
 * endpoint.
 *
 * Spam filter (spamVerdict, added 2026-12-06 after bot submissions
 * hit the main site's form with event dates in the 1980s): a past or
 * malformed event date is dropped silently ({"ok":true} back, no
 * row, no email — the bot learns nothing). Links in the message are
 * deliberately NOT filtered: they land in the Sheet anyway, so they
 * are treated like any other inquiry. A link in the NAME drops too:
 * no real name carries a URL (the 2026-12-07 main-site spam put its
 * ad link there).
 *
 * Answers are JSON ({"ok":true} / {"ok":false,"error":...}) because
 * Apps Script always returns HTTP 200 — the page reads the body, not
 * the status. Values are sanitized before appendRow so a leading =,
 * + - or @ can't run as a formula in the Sheet.
 */
/* ---- Settings: change this one line, nothing else ----
   To notify more than one person, list addresses separated by
   commas, e.g. 'you@gmail.com, partner@example.com'. Everyone
   listed gets the same email, and Reply-To is still the visitor. */
var NOTIFY_EMAIL = 'your-personal-email@example.com';

/** On = each NEW inquiry also gets a short confirmation email (see
 * buildConfirmEmail), styled like the notification — same Night &
 * Gold wrapper, same field rows, no Sheet link (that stays
 * owner-only). Off = notify only. Either way the row is saved first
 * and mail is best-effort; a mail failure never fails a saved inquiry. */
var SEND_CONFIRMATION = true;

