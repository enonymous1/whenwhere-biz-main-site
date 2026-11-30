# Screenshots

The current set — the live main page as it looks right now — lives at
the top of this directory, dark and light side by side at the same
viewports, so the two themes compare directly:

- `desktop.png` — 1440×900 viewport, dark mode
- `mobile.png` — 390×844 viewport, dark mode, deviceScaleFactor 2
- `desktop-light.png` — 1440×900 viewport, light mode
- `mobile-light.png` — 390×844 viewport, light mode, deviceScaleFactor 2
- `manifest.json` — the commit the set was taken at, the date, and the
  viewport + theme each shot used

Main page only. The workbench and the 3D preview are not shot here
(they need longer waits and interaction); the formation stills and
GIFs in `docs/screenshots/` are a separate set, for this README.

The dark pair is the one the portfolio (jpl-dev) will pull for the
project card — one known set, same sizes everywhere. The light pair
is the same page in warm ivory, kept for comparison.

## When a set goes stale

A set is stale when a commit touching `index.html`, `style.css`,
`src/`, `js/`, or `tools/build.py` is newer than the commit in
`manifest.json` — compare against the page files, not raw HEAD,
because the commit that lands the shots is itself newer than the
manifest by one. When the page changes, re-shoot, then move the
superseded set into `archive/` under their original names before
committing the new one. Never delete a superseded shot outright:
the archive is the visual history of the page.

## Automation

`.github/workflows/screenshots.yml` keeps this directory current
without a hand: after every successful deploy it runs three jobs —
`check` (is the set stale, by the rule above; no manifest at all
counts as stale, so the first run seeds the set), `shoot` (the
central screenshot workflow in `enonymous1/gh-actions`, narrowed to
this set: 1440×900 + 390×844, light + dark), and `commit` (copies
the four PNGs in, writes a fresh `manifest.json` with `source:
"live"` and the deployed commit, pushes, then dispatches the deploy
workflow so the new shots go live — a push made with GitHub's own
token does not trigger other workflows, so the dispatch is what
publishes them). The same workflow runs by hand from the Actions
tab. There is no local re-shoot script for this set yet; the
workflow is the re-shoot path.
