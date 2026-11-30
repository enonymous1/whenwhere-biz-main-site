# Screenshots

The current set — the live page as it looks right now — lives at the
top of this directory, dark and light side by side at the same
viewports, so the two themes compare directly:

- `desktop.png` — 1440×900 viewport, dark mode
- `mobile.png` — 390×844 viewport, dark mode, deviceScaleFactor 2
- `desktop-light.png` — 1440×900 viewport, light mode
- `mobile-light.png` — 390×844 viewport, light mode, deviceScaleFactor 2
- `manifest.json` — the commit the set was taken at, the date, and the
  viewport + theme each shot used

The page follows the OS. The hero, nav, and services strip are night
in both themes by design, so the above-fold pair looks the same in
dark and light — the light theme shows below the fold (manifesto,
gallery, and the light page background). The dark pair is the one the
README shows and the one the portfolio (jpl-dev) will pull for the
project card — one known set, same sizes everywhere. The light pair
is the same page in warm ivory, kept for comparison.

## Re-shooting

By hand, from the Actions tab: run the `Screenshots` workflow, with
`force` checked to re-shoot even when the set looks current. It
shoots the live site (`https://whenwhere.biz/`), so it confirms what
is actually deployed. The capture logic lives in the central
`enonymous1/gh-actions` screenshot action; the workflow here is only
the caller.

## When a set goes stale

A set is stale when a commit touching `index.html` or `assets/` is
newer than the commit in `manifest.json` — compare against the page
files, not raw HEAD, because the commit that lands the shots is
itself newer than the manifest by one. When the page changes,
re-shoot, then move the superseded set into `archive/` under their
original names before committing the new one. Never delete a
superseded shot outright: the archive is the visual history of the
page.

## Automation

`.github/workflows/screenshots.yml` keeps this directory current
without a hand: after every successful deploy it runs three jobs —
`check` (is the set stale, by the rule above), `shoot` (the central
screenshot workflow in `enonymous1/gh-actions`, narrowed to this
set: 1440×900 + 390×844, light + dark), and `commit` (copies the
four PNGs in, writes a fresh `manifest.json` with `source: "live"`
and the deployed commit, pushes, then dispatches the deploy
workflow so the new shots go live — a push made with GitHub's own
token does not trigger other workflows, so the dispatch is what
publishes them). The same workflow runs by hand from the Actions
tab, with `force` to re-shoot even when the set looks current — the
only way back from a bad set (a manifest that calls an error page
current), since the gate would otherwise skip every re-shoot.

## Deployment

`screenshots/` deploys with the site (the Pages workflow stages it
into `site/` alongside `index.html` and `assets/`), so the current
pair is also directly linkable, e.g.
`https://whenwhere.biz/screenshots/desktop.png`.
