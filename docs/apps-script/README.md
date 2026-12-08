# Inquiry backend — Apps Script files

The main site's inquiry form posts to this Apps Script web app,
bound to the private bookings Sheet. It validates the submission,
drops certain spam silently, appends one row to the Inquiries tab,
emails the visitor a confirmation, and emails the owner a
notification. The full design — response contract, spam rules,
known limits — is in the header comment of `00-config.gs`;
`docs/INQUIRY-PIPELINE.md` covers the whole path from form to inbox.

## Files

| File | Holds |
| --- | --- |
| `00-config.gs` | Settings and configured variables — `NOTIFY_EMAIL`, `SEND_CONFIRMATION`, headers, throttle, length caps. The only file with values to change. |
| `01-endpoints.gs` | `doGet` (health check), `doPost` (the inquiry flow), plus `validate` and `spamVerdict`. |
| `02-emails.gs` | `buildConfirmEmail` — the visitor confirmation, plain text + Night & Gold HTML. (The owner notification is built inline in `doPost`.) |
| `03-sheet.gs` | `ensureSheet` (tab creation/repair) and the small helpers: `esc`, `clean`, `asText` (formula-injection guard). |

Apps Script has no imports: all four files share one global scope,
so functions call across files freely. The numbers set load order
and editor sort — config first, since the rest read it. There are
no separate css/js/html files: this backend serves no page, so the
email HTML/CSS lives in `02-emails.gs` as template strings.

## Paste / update steps

1. Open the private Sheet → **Extensions → Apps Script**.
2. Create four files named `00-config`, `01-endpoints`,
   `02-emails`, `03-sheet` (the editor adds `.gs`) and paste each
   repo file into its namesake.
3. Delete the default `Code.gs` contents (or the file) so nothing
   is defined twice.
4. Set `NOTIFY_EMAIL` in `00-config` to the real address — the repo
   copy holds a placeholder.
5. **Deploy → Manage deployments → edit → new version.** The Web
   app URL does not change; until this step the live endpoint keeps
   running the old code.

First-time setup (creating the deployment, wiring the URL into the
page) is in `docs/CALENDAR-AND-FORM-SETUP.md`.
