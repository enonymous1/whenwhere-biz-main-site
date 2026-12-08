/* When&Where.biz inquiry backend — Settings (00-config)
   One of four files — paste each into the Apps Script project under
   its own name (00-config, 01-endpoints, 02-emails, 03-sheet; the
   editor adds .gs). Apps Script has no imports: all four share one
   global scope, so functions call across files freely. The numbers
   set load order and editor sort — config first, since the rest
   read it. Delete the default Code.gs contents so nothing is
   defined twice. See README.md in this folder for the full map. */

/**
 * When&Where.biz — inquiry form backend (Option A)
 *
 * Paste the four files in this folder into the PRIVATE bookings
 * Sheet's Apps Script project (Extensions → Apps Script), each under
 * its own name: 00-config, 01-endpoints, 02-emails, 03-sheet.
 * Delete the default Code.gs contents so nothing is defined twice.
 * This file (00-config) holds the settings; the rest is machinery.
 *
 * 1. Change NOTIFY_EMAIL below to the personal email you
 *    want new-inquiry notifications sent to. SEND_CONFIRMATION (just
 *    below it) is the only other setting: on by default, it sends
 *    the visitor a confirmation email styled like the notification.
 * 2. Deploy → New deployment → Web app
 *      Execute as: Me
 *      Who has access: Anyone
 * 3. Copy the Web app URL and paste it as INQUIRY_ENDPOINT in
 *    index.html (WHENWHERE_CONFIG, at the top of the calendar script)
 *    AND as the form's action="…" attribute. Both must match.
 * 4. Push the site once. From then on the form saves straight to the
 *    private Sheet and emails you. Reply from that personal Gmail.
 *
 * The script creates an 'Inquiries' tab on first submit if it does
 * not exist yet, and writes the header row (below) when the tab is
 * empty. It appends one row per inquiry, in this order:
 *   Submitted | Name | Email | Phone | Type | Date | Venue |
 *   Guests | Budget | Stage | Dream/notes
 * If the tab already has rows with no headers, the header row is now
 * inserted at the top (see ensureSheet) — the old version only wrote
 * headers to an empty tab and silently treated row 1 as a header.
 *
 * The notification email is sent twice over: a plain-text body for
 * clients that can't render HTML, and an htmlBody laid out like the
 * form itself (Night & Gold, one labelled row per field). Reply-To is
 * the visitor's email, so Reply in Gmail goes straight to them.
 *
 * The visitor gets the same treatment when SEND_CONFIRMATION is on:
 * a confirmation email in the same Night & Gold wrapper, same
 * labelled field rows, but no Sheet link — that stays owner-only.
 * It is sent FIRST, before the notification, so if the daily
 * MailApp quota runs out mid-send the visitor still gets proof
 * their inquiry landed. Two mails per inquiry on consumer Gmail
 * MailApp (100/day) = 50 inquiries/day. Deduped repeats get no
 * second confirmation: they return 'ok' before any mail is sent.
 *
 * If you change this code after deploying, Deploy → Manage deployments
 * → edit the deployment and pick the new version — otherwise the live
 * Web app URL keeps running the old code.
 *
 * Spam guard: one inquiry per email + event date per 5 minutes. A
 * repeat inside that window gets the same 'ok' back, but no second
 * row and no second email. The form itself also blocks a re-send
 * from the same browser for 5 minutes — the server check is the one
 * that can't be bypassed by posting straight at the endpoint.
 *
 * Spam filter (spamVerdict, added 2026-12-06 after the first two bot
 * submissions landed Dec 4-5, both with event dates in the 1980s):
 * a past or malformed event date is dropped silently ('ok' back, no
 * row, no email — the bot learns nothing). Links in the message are
 * deliberately NOT filtered: they land in the Sheet anyway, so they
 * are treated like any other inquiry.
 *
 * Response contract (the page depends on this — see R1 in REVIEW.md):
 *   doPost returns the literal body 'ok' on success (including a
 *   deduped repeat), and 'error: …' (generic, no internals) on failure,
 *   always HTTP 200. The page reads that body when CORS allows it; a
 *   non-'ok' body must never be treated as a saved inquiry.
 *   doGet returns a short plain-text note — the endpoint is POST-only,
 *   so a browser visit is a health check, not an error page.
 *
 * Reviewed 2026-11-25 (see REVIEW.md, R30–R38): the throttle key is
 * now only written AFTER a successful append + notify (the old code
 * wrote it first, so a failed append lost the inquiry AND blocked a
 * retry for 5 minutes); the whole check-append-notify runs under one
 * lock (the old lock covered only the cache check, so two first-ever
 * submits could both write the header row); mail failure can no
 * longer fail a saved inquiry (notification is best-effort — the
 * Sheet is the record); inputs are validated server-side (the old
 * code trusted the page's JS entirely, so a direct POST could store
 * an empty name/email); values starting with =, +, - or @ are stored
 * as text, not formulas; NOTIFY_EMAIL is validated before use.
 *
 * Known limits, deliberately not "fixed" here:
 * - The 5-minute dedup uses CacheService, which is best-effort storage:
 *   Google may evict a key early, so a duplicate could rarely slip
 *   through after a cache eviction. The browser-side throttle and the
 *   Sheet itself are the backstops; a stronger guarantee would need a
 *   Sheet scan on every submit (O(n) — slow at scale).
 * - No rate limit, CAPTCHA or origin check: anyone who can read the
 *   public page can POST to this endpoint (the URL is in view-source).
 *   Spam landed 2026-12-04/05; the date filter in spamVerdict
 *   cover what arrived. If it adapts, the next step is a honeypot
 *   field or a Turnstile challenge — not a secret URL.
 * - Timestamps use the script/Sheet timezone (new Date()); convert at
 *   export if you ever read the Sheet as UTC.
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

/** Header row for the Inquiries tab, in column order. */
var HEADERS = ['Submitted', 'Name', 'Email', 'Phone', 'Type', 'Date',
  'Venue', 'Guests', 'Budget', 'Stage', 'Dream/notes'];

/** Throttle window for one email + event date, in seconds (CacheService TTL). */
var THROTTLE_SECONDS = 300;

/** Same email pattern the page validates with — keep the two in sync,
    or the page will promise inquiries the server rejects (and vice versa). */
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Per-field length caps, matching the maxlengths on the form. Sheets
    cells cap at 50,000 characters; these fail fast with a clear error
    instead of failing obscurely inside appendRow. */
var MAX_LEN = { name: 100, email: 254, phone: 30, type: 60, date: 10,
  venue: 200, guests: 20, budget: 20, stage: 30, dream: 2000 };

