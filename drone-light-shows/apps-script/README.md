# Inquiry backend — Apps Script files

The drone page's inquiry form posts to this Apps Script web app,
bound to a private Sheet. It drops certain spam silently, appends
one row per inquiry, emails the visitor a confirmation, and emails
the owner a notification, answering JSON (`{"ok":true}` /
`{"ok":false,...}`) because Apps Script always returns HTTP 200.
The full design — response contract, spam rules, known limits — is
in the header comment of `00-config.gs`; `docs/inquiry-pipeline.md`
covers the whole path from form to inbox.

## Files

| File | Holds |
| --- | --- |
| `00-config.gs` | Settings — `NOTIFY_EMAIL`, `SEND_CONFIRMATION`. The only file with values to change. |
| `01-endpoints.gs` | `doPost` / `doPostInner` (the inquiry flow), plus `spamVerdict` and `jsonOut`. |
| `02-emails.gs` | `buildConfirmEmail` — the visitor confirmation, plain text + Night & Gold HTML. (The owner notification is built inline in `doPostInner`.) |
| `03-sheet.gs` | The small helpers: `esc` (HTML escaping) and `safeCell` (formula-injection guard). |

Apps Script has no imports: all four files share one global scope,
so functions call across files freely. The numbers set load order
and editor sort — config first, since the rest read it. There are
no separate css/js/html files: this backend serves no page, so the
email HTML/CSS lives in `02-emails.gs` as template strings.

## Paste / update steps

1. Open the private drone-inquiries Sheet → **Extensions →
   Apps Script**.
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

This folder is mirrored in the main-site repo under
`drone-light-shows/apps-script/` — keep the two copies identical.
