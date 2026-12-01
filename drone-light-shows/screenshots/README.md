# Screenshots

The current set — the live main page as it looks right now — lives at
the top of this directory, dark and light side by side at the same
viewports, so the two themes compare directly:

- `desktop.png` — 1440×900 viewport, dark mode
- `mobile.png` — 390×844 viewport, dark mode, deviceScaleFactor 2
- `desktop-light.png` — 1440×900 viewport, light mode
- `mobile-light.png` — 390×844 viewport, light mode, deviceScaleFactor 2
- `occasions-desktop.png` — the Occasions section, 1440×900, dark mode
- `occasions-mobile.png` — the Occasions section, 390×844, dark mode
- `occasions-desktop-light.png` — the Occasions section, 1440×900, light mode
- `occasions-mobile-light.png` — the Occasions section, 390×844, light mode
- `manifest.json` — the commit the set was taken at, the date, and the
  viewport + theme each shot used

Two shots per theme pair: the home viewport, and the Occasions
section (`#occasions`), the first themed section on the page. The
home pair looks the same in both themes — the nav, hero, and strip
are night in both by design — so the Occasions pair is where light
vs dark is visible (warm ivory vs deep navy). The Occasions shot
scrolls the section into view first, then waits 2s: its six photos
are `loading="lazy"` and come out empty without the scroll.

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
this set: 1440×900 + 390×844, light + dark, home viewport plus the
Occasions section), and `commit` (copies the eight PNGs in, writes a fresh `manifest.json` with `source:
"live"` and the deployed commit, pushes, then dispatches the deploy
workflow so the new shots go live — a push made with GitHub's own
token does not trigger other workflows, so the dispatch is what
publishes them). The same workflow runs by hand from the Actions
tab. There is no local re-shoot script for this set yet; the
workflow is the re-shoot path.
