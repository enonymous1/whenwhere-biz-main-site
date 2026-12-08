# When&Where Drone Light Shows

Custom drone light shows for weddings, vineyard celebrations, alumni
weekends, corporate events, and festivals across Charlottesville and
Central Virginia. Visitors register interest for the 2027 founding season
through an inquiry form, and can preview formations in an interactive
Formation Studio that draws each design with the drone count it actually
needs.

**Live site:** <https://whenwhere.biz/drone-light-shows/>
— GitHub Pages, deployed from the main-site repo (`enonymous1/whenwhere-biz-main-site`, under
`drone-light-shows/`). The dev home for the tools stays live at
<https://enonymous1.github.io/whenwhere-drone-light-shows/> — see below.

## Description

A single static page (`index.html`) plus `style.css` and the page
scripts in `js/` — emitted from TypeScript in `src/` (see [Building
the page scripts](#building-the-page-scripts-typescript)):
`config.js` (launch settings), `rules.js` (flight rules),
`geometry.js` (formation geometry — see below), `studio.js` (the
page's JavaScript), `preview-3d.js` (the 3D preview), and
`js/workbench/` (the Formation Workbench). No framework, no build
step to view it — open the page and it runs — with:

- **Hero + six occasion cards** — weddings, vineyards & wineries,
  corporate, festivals, alumni, proposals & private estates.
- **Formation Studio** — an interactive canvas preview. Tap a design and
  the fleet assembles it: interlocking hearts, wedding rings, a wine
  glass, a starburst, a grand finale, or your own words (initials, a year,
  a short word). The word box has a clickable "happy + new year" example
  pill (try the `+` split with no typing) and a ↺ reset back to LOVE;
  clicking the already-active "Your words" button resets to LOVE too.
  Every design is sized to the real fleet — see
  [Fleet sizing](#fleet-sizing).
- **Three packages** — The Moment, The Signature Show, Show + Party (with
  DJ & MC), plus how-it-works steps, a drones-vs-fireworks comparison, and
  an FAQ (FAA Part 107 licensed pilots, insured operations).
- **Inquiry form** — saves to a private Sheet and emails you through an
  Apps Script backend (see
  [Connecting the inquiry form](#connecting-the-inquiry-form-apps-script)),
  the same setup as the main site; the endpoint is connected, so the
  live form works end to end. With no endpoint configured it falls back
  to **demo mode**: submitting builds the inquiry to copy or download,
  and the page says so.

![The fleet assembling the interlocking hearts](docs/screenshots/formation-assembly.gif)

*The Formation Studio assembling the interlocking hearts — 80 drones,
two tones, woven over/under at each crossing.*

### Fleet sizing

Opening fleet is **100 drones**; larger shows need extra lead time to
secure additional units. The studio caption says so per design.

| Design | Drones | Where |
|---|---|---|
| Interlocking hearts | 80 | Main page + workbench |
| Wedding rings | 100 | Main page + workbench |
| Wine glass | 60 | Main page + workbench |
| Your words (initials / dates) | 50–100 per moment | Main page + workbench — + splits a message into separate moments (max 6) |
| Starburst | 120 | Main page + workbench — larger show, extra lead time |
| Grand finale (twin rings + 12 radiating spikes) | 180 | Main page + workbench — larger show, extra lead time |
| Christmas tree | 70 | Workbench only |
| Garland tree | 100 | Workbench only |
| Snowflake | 130 | Workbench only |
| Beadflake | 95 | Workbench only |

The hero says "Up to 100 synchronized drones", the packages carry fleet
lines (Moment: 50–100 drones; Signature: up to 100 per scene, 200+
finales with extra lead time), and the "How far ahead" FAQ notes that
200+ finales need the earliest possible word.

![Interlocking hearts — 80 drones](docs/screenshots/formation-hearts.png)
![Grand finale — 180 drones, rotating](docs/screenshots/formation-finale.gif)
![Your words: LOVE — 100 drones](docs/screenshots/formation-love.png)

*Three formations as drawn in the studio: interlocking hearts (rose +
gold, woven), the grand finale (twin rings + 12 spikes, slowly rotating),
and your words (LOVE).*

Word legibility is measured, not assumed: the minimum dots per letter and
per word are recorded in [docs/readability-floor.md](docs/readability-floor.md). Fleet sizes, crew
rules, pricing, and the documented shows behind them are in
[docs/small-and-mid-scale-drone-shows.md](docs/small-and-mid-scale-drone-shows.md) — a verified
rewrite of a 2015–2026 research survey, with each claim tagged
[verified], [corroborated], [unverified], or [corrected]. To play with the settings live, serve the repo
over HTTP and open [tools/readability-lab.html](tools/readability-lab.html) —
it re-renders every letter from the real pipeline as you move the controls.

## Formation Workbench & 3D preview

> Held back from the public site for now — the workbench and the 3D
> preview are not deployed from the main repo (they are excluded
> from the Pages artifact). They stay live in the dev repo above
> until the auth gate for them is designed.

The studio on the main page shows the five public formations. The
unlisted [Formation Workbench](workbench/index.html) is the design
tool for customer meetings — the same geometry, more controls, and it
exports the formation as a flyable show.

- **Nine formations** — the five from the main page, plus four
  workbench-only: a Christmas tree (70 drones, gold star topper,
  ornaments), the same tree with warm-white garland light strings
  (100 drones), a six-arm Snowflake (130 drones), and a Beadflake
  traced from a CC0 perler-bead chart (95 drones — 94 blue beads, 1
  white bead at the centre).
- **Your words, split into moments** — type a message, split it with
  `+` ("happy + new year"), and the drones hold each moment, go dark,
  reconfigure, and light up again. Per-letter drone counts are shown
  live, and four example pills cover the common messages.
- **Exports** — a Skybrush `.skyc` show file (takeoff grid → held
  shape → landing), a zipped set of per-drone CSVs (one file per
  drone, position + colour every second), and a Google Earth `.kmz`
  anchored to the venue's latitude and longitude.
- **Venue picker** — type an address or pick the takeoff grid on a
  map (Leaflet, vendored locally), with demo venues around
  Charlottesville saved as presets.
- **Rules in one place** — `src/rules.ts` holds the FAA Part 107
  baseline (120 m ceiling, 0.5 m takeoff floor, 1.5 m minimum
  distance) plus an optional per-venue override; the preview, the
  warnings, and the exports all follow it. A show whose lowest drone
  would fall below the ground is blocked from export.

The same formation opens in the [3D preview](preview-3d.html)
(Three.js, vendored locally) — the show as glowing drones in a night
sky. A show is shaped like this:

```mermaid
flowchart LR
    T[Takeoff · 30 s] --> H1[Hold · moment 1] --> D[Dark reconfigure] --> H2[Hold · moment 2] --> L[Landing · 30 s]
```

- **Timeline** — a video-editor timeline with a 10 s ruler, shaded
  segments (takeoff, each moment, dark reconfigures, landing), click
  to seek with snap, drag to scrub.
- **Camera** — orbit with Audience / Top / Side presets, a "Tilt
  toward the audience" slider (0–45° — the top leans toward the
  viewers, so the picture faces them on the ground), an on-screen pad
  and arrow keys. The arrows move the camera: up raises it, so the
  picture shifts down. `+` / `−` zoom, `0` resets.
- **Measurements** — dashed dimension lines for the picture's width
  and height, its centre altitude and how far above the ground it
  spans, the takeoff grid's footprint, and a safety-buffer circle on
  the ground.
- A ← Back link returns to where you came from — the workbench from
  the workbench, the main site from the studio or a direct visit.

Both pages are unlisted on purpose: no link from the site,
`<meta name="robots" content="noindex">`, opened by bookmark or
pasted link.

## Screenshots

The live page, as it looks right now — the set in `screenshots/` at
the repo root, kept current automatically after each deploy by
`.github/workflows/screenshots.yml` (see `screenshots/README.md`).
It is the set the portfolio pulls for the project card.

| Desktop, dark | Desktop, light |
| --- | --- |
| <img src="screenshots/desktop.png" width="480" alt="Drone light shows on desktop, dark mode — the nav, headline, and starfield hero"> | <img src="screenshots/desktop-light.png" width="480" alt="Drone light shows on desktop, light mode — the same page in warm ivory"> |

| Mobile, dark | Mobile, light |
| --- | --- |
| <img src="screenshots/mobile.png" width="300" alt="Drone light shows on mobile, dark mode — hamburger nav, stacked hero"> | <img src="screenshots/mobile-light.png" width="300" alt="Drone light shows on mobile, light mode — the same page in warm ivory"> |

The Occasions section is shot the same way
(`occasions-desktop.png`, `occasions-mobile.png`, dark + light) —
the files land with the next re-shoot; the workflow change is in,
the shots are not yet taken. `manifest.json` next to them records
the commit each set was taken at.

These are headless captures, not photos of a physical phone — a
real-phone screenshot of the studio is still the gold standard (see
[Still to capture](#still-to-capture-needs-real-shows-cannot-be-faked)).
The formations as drawn in the studio — hearts, finale, LOVE — are
in the [Description](#description) above, from `docs/screenshots/`.

## Prerequisites

To **view** the page you need nothing but a browser. To **rebuild** it
from the source, or run the tests, you need:

| Tool | Needed for | Version |
|---|---|---|
| Python 3 | Running the build script | 3.9+ |
| Pillow (`pip install Pillow`) | Extracting + resizing the photos in the build | any recent |
| Node.js | The build's JS syntax check (`node --check`) and the smoke test | 22+ |
| Chrome or Chromium | The smoke test and the assembly-GIF capture | any recent |

Node and Chrome are optional: without Node the build prints a warning
and skips the JS syntax check; without Chrome the smoke test cannot run.

## Installation

```bash
git clone https://github.com/enonymous1/whenwhere-drone-light-shows.git
cd whenwhere-drone-light-shows
pip install Pillow
```

There are no other dependencies — the page is plain HTML, CSS, and
JavaScript, and its only external requests are Google Fonts (Marcellus +
Jost) and, once connected, the Apps Script backend.

## Local Development

### Preview

Open `index.html` in a browser, or serve the folder so relative paths
resolve exactly as they will on Pages:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

### Editing the page

**`index.html` is the source of truth — edit it by hand.** The build
script (`tools/build.py`) only optimizes the photos and checks the
result: it downsizes any referenced photo over spec (hero 1248px wide,
occasion cards 900px; JPEG quality 80, progressive), syncs each
`<img>` tag's width and height to the file on disk, and validates the
page. To swap a photo, drop the replacement into `assets/` under the
same name and rebuild:

```bash
python3 tools/build.py
# index.html written: ~42,100 chars
# node --check: OK
```

Check the committed page without rebuilding it, and see the usage:

```bash
python3 tools/build.py --check   # exit 0 if index.html matches a fresh build, 1 if stale
python3 tools/build.py --help
```

### Building the page scripts (TypeScript)

The page scripts are TypeScript, under `src/`: `src/config.ts` +
`src/rules.ts` + `src/geometry.ts` + `src/studio.ts`,
`src/workbench/workbench.ts` + `src/workbench/skyc.ts` +
`src/workbench/venue-map.ts`, and `src/preview-3d.ts`
(an ES module — the rest are classic scripts). The shared types live
in `src/types.ts` (global, no exports — the classic scripts see them
without importing). `tsc` emits the `.js` files the pages load at the
repo root; edit a `.ts` file and rebuild:

```bash
npm ci            # once, to install TypeScript (dev-only)
npm run build     # tsc — emits the .js files the pages load
npm run typecheck # tsc --noEmit — checks without emitting
```

The emitted `.js` are committed (a gitignored `.js` would not reach
the Pages artifact, so the deployed site would have no scripts), and
`.gitattributes` marks them `linguist-generated` so the Languages bar
counts the `.ts` sources. `src/types.ts` emits an empty `types.js` that
is gitignored and never loaded. The check is deliberately not strict
(see `tsconfig.json`): it catches shape mistakes in the geometry +
config, not every `getElementById` null. The build also runs in CI,
before the smoke + geometry tests, and a PR fails if the committed
`.js` differ from a fresh build.

The deployed page carries a `<!-- whenwhere-drone-light-shows v1.5.3 -->`
comment at the top so it can be traced to a build; releases are listed
in [CHANGELOG.md](CHANGELOG.md). To release a new version, bump that
comment in `index.html` and add a section to the changelog.

The page's scripts live in `src/studio.ts` — the Formation Studio
renderer, the inquiry form, the package shortcuts, and the mobile
nav — with the launch settings in `src/config.ts` (loaded before it).
The formation geometry itself lives in `src/geometry.ts`, loaded between
`src/config.ts` and `src/studio.ts`: a `WhenWhereGeometry.create(W, H,
palettes)` factory that returns the formation functions, the word
renderer, and TUNING bound to a canvas of W×H (the drone page passes
900×732). `src/studio.ts` calls it once and aliases the functions it uses;
the same file is what the workbench will load, so the geometry is
never duplicated. Edit the `.ts` sources and run `npm run build` —
the `.js` files the pages load are generated, never edited by hand.
Edit them there, never inline: `index.html` carries
no inline executable script (only the JSON-LD data block), and the
build fails if one appears, because the page's Content Security Policy
allows `script-src 'self'` only.
The page's CSS lives in `style.css`, linked from `index.html` — edit
it there, never inline (the page still has a few inline `style=""`
attributes on individual elements, so `style-src` keeps
`'unsafe-inline'` alongside `'self'`). The policy also covers the
Google Fonts stylesheet (`style-src`), the font files (`font-src`),
and the form's POST (`connect-src` for the Apps Script endpoints).
The pure geometry functions are exposed as
`window.WHENWHERE.geometry` and covered by the geometry unit tests.

The build fails loudly (non-zero exit) on a missing or corrupt photo,
and it validates the result: it runs `js/config.js`, `js/geometry.js`, and
`js/studio.js` through `node --check` when Node is available, asserts the
load order (config → geometry → studio), and asserts the fleet
counts are present in `js/config.js`. A rebuild with nothing changed is a no-op. Run it from any
directory — paths resolve from the script's own location.

### Editing the site content (Google Sheets)

The page's text and photos are editable from a Google Sheet — no code
changes and no redeploy for copy edits. The page reads the Sheet
(published as CSV) and overrides the matching text and images; the
text baked into `index.html` stays as the fallback, so the page is
unchanged if the Sheet is unreachable.

**How it works:** every editable bit of copy is tagged in the HTML
with `data-content="key"` (text) or `data-content-img="key"` (an
`<img>`). A loader at the end of `js/studio.js` fetches the content and
applies it. The content source is `CONTENT_CSV_URL` in `js/config.js`;
when it is blank the page reads `content.json` beside `index.html`
instead. Blank cells are ignored, so a half-filled Sheet never wipes
text. The page's Content Security Policy allows the content fetch:
`connect-src` includes `'self'` (for `content.json`),
`https://docs.google.com` (for the published Sheet CSV), and
`https://*.googleusercontent.com` — the published Sheet URL redirects
to a per-document `doc-*-sheets.googleusercontent.com` host, and the
fetch is blocked without that wildcard (the page then silently falls
back to `content.json`).

**The Sheet** has four columns — `key | text | image | alt` — one row
per item. Text rows fill in `text`; image rows fill in `image` (a
filename in `assets/`, e.g. `assets/weddings.jpg`, or a full URL) and
`alt` (the accessibility description). Image size is set by the
page's CSS, not the Sheet. A few rows keep markup in `text` — the
hero headline and a couple of labels — and those must keep their
`<span>` / `<br />` / `<a>` tags when edited; everything else is
plain text. `docs/content.csv` is the current Sheet contents in CSV
form (133 rows) — paste it into a new Sheet to start. Note: an
external image URL (as opposed to a repo filename) also needs adding
to the CSP's `img-src` in `index.html`, which currently allows
`'self'` and `data:` only.

**To connect a Sheet:**

1. Create a new Google Sheet (one per site) and paste in
   `docs/content.csv` — File → Import → Upload, or paste the rows.
2. File → Share → Publish to web → choose the Sheet, format CSV,
   Publish. Copy the link.
3. Paste the link as `CONTENT_CSV_URL` in `js/config.js` and push once.
   After that, editing the Sheet updates the page with no redeploy
   (the page fetches with `no-store`, so edits show on the next load).

**What is and isn't in the Sheet:** the marketing copy (hero,
occasions, studio intro, packages, how it works, why drones, FAQ,
form labels, footer) and the seven photos. Not in it: the nav labels,
the studio's shape buttons and drone counts (those are driven by
`FLEET` in `js/config.js`), the submit button and form note (both set by
the form's mode in JS), the send-failure result panel, the validation
messages, and the checkbox/radio option labels (they contain the
inputs, so overriding their text would wipe the control). To add a new
editable bit later, tag the element with `data-content="new-key"` (or
`data-content-img`), add the row to the Sheet and to `content.json`,
and the loader picks it up. Swapping the back-end later (for example
to a CMS that emits the same `key → {text, image, alt}` map) only
means changing how the map is fetched — the override mechanism stays
the same.

**Privacy — the two Sheets:** the content Sheet and the Inquiries
Sheet are separate, and private in different ways. The content Sheet
holds only the page's public copy and photos — the same words anyone
can already read on the website. Its published CSV link is
**read-only**: anyone who finds it can read the current copy, but
cannot change anything through it. Editing is controlled by the
Sheet's **Share** settings: set General access to **Restricted**
("Only people added can open"), add the editing accounts as
**Editor**, and leave **Publish to web** turned on — that is the
read-only copy the page fetches, and restricting Share does not turn
it off. If the Sheet is ever set to "Anyone with the link can edit",
anyone with the edit link can change the site's copy. The Inquiries
Sheet is never published at all — it holds visitor contact details,
stays Restricted, and is only ever written to by the Apps Script
backend. The full steps are in
[docs/content-editing.md](docs/content-editing.md).

### Tests

```bash
node tests/smoke.mjs            # loads the page in headless Chrome and
                                # asserts every formation's drone count,
                                # the button labels, and no JS errors
node tests/geometry.mjs         # unit tests for the pure geometry
                                # (resample, resampleRuns, heartPair,
                                # thinUniform, wordPoints, skeletonize,
                                # finalePts, allocateCounts,
                                # separatePoints, splitSlides) — 93 assertions on
                                # window.WHENWHERE.geometry, no JS errors
node --check tests/smoke.mjs    # syntax-check the tests themselves
node --check tests/geometry.mjs
```

Both tests need Chrome (set `CHROME_PATH` if it is not on the
usual paths). They run against the built `index.html` in this folder, so
rebuild first if you changed the build script. In CI the workflow
passes the setup-chrome binary explicitly (`CHROME_PATH` from the
setup-chrome step's `chrome-path` output) — the runner's preinstalled
Chrome failed to start under the test's flags in Nov 2026, so the tests
never guess which Chrome to use. The geometry test is mutation-checked:
it fails on a word count of 20 per character instead of 25, and on a
resampleRuns that interpolates across a break.

### Regenerating the screenshots and GIF

The images in `docs/screenshots/` are captured from the built page with
headless Chrome (see `tests/capture-assembly.mjs` for the GIF — it drives
the real browser over the DevTools Protocol because the animation is
`requestAnimationFrame`-driven and virtual time cannot fast-forward it):

```bash
node tests/capture-assembly.mjs heart /tmp/ww-gif/frames
python3 - <<'EOF'
from PIL import Image
import pathlib
frames = sorted(pathlib.Path('/tmp/ww-gif/frames').glob('frame-*.png'))
imgs = [Image.open(f).convert('RGB').resize((640, 459), Image.LANCZOS) for f in frames]
imgs[0].save('docs/screenshots/formation-assembly.gif', save_all=True,
             append_images=imgs[1:], duration=200, loop=0, optimize=True)
EOF
```

The finale GIF is the same recipe, with a settle delay so the frames
show the settled formation's rotation instead of the assembly (the
finale takes ~2s to assemble; it rotates at 0.15 rad/s, a full turn
in ~42s, so 3s of frames shows the 12 spikes sweep ~26°):

```bash
node tests/capture-assembly.mjs finale /tmp/ww-gif/finale-frames 3000
python3 - <<'EOF'
from PIL import Image
import pathlib
frames = sorted(pathlib.Path('/tmp/ww-gif/finale-frames').glob('frame-*.png'))
imgs = [Image.open(f).convert('RGB').resize((640, 459), Image.LANCZOS) for f in frames]
imgs[0].save('docs/screenshots/formation-finale.gif', save_all=True,
             append_images=imgs[1:], duration=200, loop=0, optimize=True)
EOF
```

Settled-formation stills are plain headless screenshots with
`--force-prefers-reduced-motion` (which snaps the fleet to its final
positions), cropped to the stage. The hero still is a plain headless
screenshot of the top of the page at 1920×1080, served over a local
server so the fonts load. The mobile hero and mobile studio stills are
the same recipe at 390×844 (a typical phone viewport), with the studio
shot scrolled to the canvas so the formation is in frame. The hero background is the animated
starfield canvas now (not the old hero photo), so it draws the same
over `file://` or HTTP — the photo is kept in `assets/` only as the
social-preview (`og:image`) image. Capture it in dark mode (the page follows the OS;
the README's hero is the dark rendering, which is where the themed
scrollbar shows).

### Configuration — the two things to set before launch

Everything launch-specific lives in one place, `WHENWHERE_CONFIG`, in
`js/config.js` (loaded before `js/studio.js`, which reads it and fails loudly
if it is missing):

```js
window.WHENWHERE_CONFIG = {
  // the deployed Apps Script Web app URL — set in js/config.js
  INQUIRY_ENDPOINT: '<the deployed Apps Script Web app URL>'
  // ... plus FLEET, COLORS, PALETTES, COOLDOWN_MS, INQUIRY_KEY,
  // DATE_MIN_DAYS_AHEAD, DATE_MIN_FLOOR — see js/config.js
};
```

The endpoint is connected: the live form saves to the private Sheet and
emails you. If the Apps Script deployment is ever replaced, paste the
new URL as `INQUIRY_ENDPOINT` in `js/config.js` and push.

- **No business inbox is set up yet**, so the page lists no email address:
  the brand and footer link to the main site
  (`https://whenwhere.biz/`), and
  inquiries arrive through the connected Apps Script backend below. If a real
  business inbox is added later, that is when a contact email belongs
  here.
- **Fleet counts** are the single source of truth in `FLEET` (in
  `js/config.js`): the count tags on the formation buttons are filled
  from it at load, so the labels can never drift from the real counts.

## Deployment

Hosted on GitHub Pages via GitHub Actions — free, fast, versioned in
git, and the form posts to a free Apps Script Web app (no server to run).
This page lives in the main-site repo (`enonymous1/whenwhere-biz-main-site`,
under `drone-light-shows/`), and its deploy is the unified workflow at
the repo root (`.github/workflows/pages.yml`): it validates the main
site, runs this page's gates (build.py, TypeScript build, smoke tests,
geometry tests, cache-bust), stages the whole site, and deploys on
every push to `main`. The live page is always current with the repo:
you never deploy by hand, and you never have to remember to rebuild
before pushing — the workflow does both.

The 3D preview and Formation Workbench are held back from this deploy
(see above) — they stay live in the dev repo
(`enonymous1/whenwhere-drone-light-shows`, at its github.io URL), which
keeps its own deploy workflow, until the auth gate for them is designed.

**One-time setup (already done for the main repo):** repo →
**Settings → Pages → Build and deployment → Source: GitHub Actions** →
Save. (Not "Deploy from a branch" — that would publish the committed
file and skip the build.) Push to `main`. Watch the run under the
repo's **Actions** tab; it takes a few minutes. The live URL is
`https://whenwhere.biz/drone-light-shows/`.

**How it stays current:** any push to `main` — a copy change, a fleet
count, a new photo, a build-script fix — triggers a fresh build, the
smoke test, and a deploy. A push that changes a `.ts` source without
rebuilding the committed `.js` fails the gates (rebuild locally and
commit it). To redeploy without a code change:
**Actions → Deploy to GitHub Pages → Run workflow**.

When the full site is ready, move these files under
`whenwhere.biz/drone-light-shows/` — the canonical URL and `og:image` in
`index.html` already point there. Note they point at `whenwhere.biz`
today, so social cards will not resolve until the move (the page itself
works fine on Pages in the meantime).

## Connecting the inquiry form (Apps Script)

Same setup as the main site — and it is connected: `INQUIRY_ENDPOINT`
is set in `js/config.js`, so the live form saves to the private Sheet
and emails you. The steps below are the record of how it was connected
(and how to redo it if the deployment is ever replaced). With no
endpoint configured the form falls back to **demo mode**: submitting
shows the inquiry to copy/download and says so ("Demo mode: no inquiry
endpoint is connected yet…"). To connect (or reconnect):

1. Create a new **private** Google Sheet, e.g. "When&Where Drone
   Inquiries". This is where inquiries land — keep it private, it holds
   visitor contact details.
2. In that Sheet: **Extensions → Apps Script**, create four files
   named `00-config`, `01-endpoints`, `02-emails`, `03-sheet` (the
   editor adds `.gs`), paste each repo file from `apps-script/`
   into its namesake, and delete the default `Code.gs` contents so
   nothing is defined twice.
3. In `00-config`, change the one setting, `NOTIFY_EMAIL`,
   to the personal email you want notifications sent to. It accepts
   several addresses separated by commas.
4. **Deploy → New deployment → Web app** — Execute as: Me, Who has
   access: Anyone. Copy the Web app URL.
5. In `js/config.js`, find `WHENWHERE_CONFIG` and paste the URL as
   `INQUIRY_ENDPOINT`.
6. Rebuild (`python3 tools/build.py`) and push to `main` — the workflow
   rebuilds, smoke-tests, and redeploys automatically — then submit a
   test inquiry from the live page. It should appear as a row in the
   Sheet's **Inquiries** tab within seconds, under the header row in
   row 1 (the script writes the headers when the tab is still empty;
   if the sheet already has rows, insert a row at the top for the
   headers instead of typing over row 1), and the notification email
   ("New drone light show inquiry — …") should arrive with all 12
   fields. The page shows a short "Thank you" on success — the full
   details only appear in demo mode or if the send fails, so the
   visitor can copy them.

From then on the form saves straight to the private Sheet and emails
you — reply from that personal Gmail. If you change the script after
deploying, **Deploy → Manage deployments → edit the deployment and
pick the new version**, or the live URL keeps running the old code.

How one inquiry travels:

```mermaid
flowchart TB
    V[Visitor fills in the inquiry form] --> P[POST to the Apps Script Web app]
    P --> D{Same email + date in the last 5 min?}
    D -- Yes --> O[Return ok — no second row or email]
    D -- No --> S[Append a row to the Inquiries tab]
    S --> C[Confirmation email to the visitor]
    S --> N[Notify email to the manager]
    O --> T[Page shows: Thank you]
    C --> T
```

The full visitor + manager workflow is in
[docs/inquiry-pipeline.md](docs/inquiry-pipeline.md).

**Live submission confirmed 2026-11-30:** a test inquiry from the
live page landed in the Sheet and the notification email arrived.
The test rows still need deleting from the Sheet.

Spam guard: the script drops a repeat of the same email + event date
inside 5 minutes (same "ok" back, no second row or email), and the
form itself won't re-send from the same browser inside 5 minutes
either. A different event date, or waiting it out, goes through.

## Before launch checklist

- [x] Live submission confirmed 2026-11-30 (see above) — the test
      rows still need deleting from the Sheet. Inquiries arrive
      through the Apps Script backend — no business inbox exists
      yet, so the page lists no email address.
- [ ] Check the canonical / `og:image` URLs still point at the final home
      once the page moves to `whenwhere.biz` (they already say
      `whenwhere.biz/drone-light-shows/`).
- [ ] Swap the illustrative photos for real founding-season show photos
      when you have them (the honest disclaimer line under the occasion
      cards stays until then).
- [x] Analytics — GoatCounter is live on the site
      (`whenwherebiz.goatcounter.com`).

## Open items

Moved here from the Nov 12 staff review (`REVIEW.md`, deleted
2026-11-18 — its fixes are in git history; only the still-open items
survive below). Each was re-checked against the shipped page before
moving it. The five small fixes (canvas guard, clipboard fallback,
clear-word behaviour, UTC date minimum, `currentName` guard) were
implemented 2026-11-18 and removed from this list — clearing the
custom-word input now clears the sky to 0 drones. The Documentation
items (form IIFE header comment, `setFormation` comment, JSDoc on the
four geometry functions) were done 2026-11-18 and removed from this list.
The version + changelog item was done 2026-11-18 and removed from this list.
The `index.html` as source of truth item was done 2026-11-18 and removed from this list.
The `studio.js` split was done 2026-11-18 and removed from this list.
The unit tests were done 2026-11-18 and removed from this list —
probing showed the hearts cross once in the current layout, not twice
as the review guessed, so the test asserts the one observed crossing
(one gap in the left heart, right heart continuous) rather than ≥ 2
crossings.

### Longer term

- **Performance, when it matters:** `draw()` sets `shadowBlur = 12` per
  drone per frame — replace with a pre-rendered glow sprite when the
  page gets real mobile traffic (it changes the glow's look, so not
  casually). Add `srcset` with a 480 w variant when the photos are
  replaced with real show photos.
- **Magic numbers:** the geometry still carries its constants
  scattered through the formation functions — extract a `GEOMETRY`
  object with named fields (heart size, centers, tilt, weave depth,
  crossing thresholds, spin, pulse) when the next formation lands.
- **Sequencer (next phase):** the workbench exports a straight takeoff → hold → landing show; a real sequencer with layered takeoffs is the next phase.

### Still to capture (needs real shows, cannot be faked)

- **A real phone screenshot** of the studio on a small screen. A
  headless capture at a 390×844 phone viewport now exists
  (`docs/screenshots/studio-mobile.png`)
  — a photo of a physical phone is still the gold standard.
- **A 15-second screen recording** of a full show night, if one exists
  from a rehearsal — that belongs in the gallery/showcase, not the
  hero (the hero is the starfield canvas now).

## Project structure

```text
whenwhere-drone-light-shows/
├── .github/
│   └── workflows/
│       ├── pages.yml           # build + type-check + smoke test + geometry tests + deploy on push to main
│       └── screenshots.yml     # shoot the live main page after a successful deploy, commit the fresh set
├── apps-script/                # Apps Script backend for the inquiry Sheet (00-config … 03-sheet + README)
├── index.html                  # the page (source of truth — see Local Development)
├── preview-3d.html             # 3D preview page (Three.js, vendored) — unlisted
├── style.css                   # the page's CSS, linked from index.html
├── src/                        # the page scripts (TypeScript — the .js the pages load are emitted into js/)
│   ├── config.ts               # launch settings (endpoint, fleet, palettes, cooldown, dates, content CSV) — emits ../js/config.js
│   ├── rules.ts                # flight rules (FAA baseline + venue override) — emits ../js/rules.js
│   ├── geometry.ts             # formation geometry (createGeometry factory: shapes, words, TUNING) — emits ../js/geometry.js
│   ├── studio.ts               # page TypeScript (studio renderer, form, shortcuts, nav, content loader) — emits ../js/studio.js
│   ├── preview-3d.ts           # 3D preview (ES module, imports vendored Three.js) — emits ../js/preview-3d.js
│   ├── types.ts                # shared types (the canonical typedefs; global, no exports) — emits an empty, gitignored ../js/types.js
│   ├── vendor/
│   │   └── three/
│   │       └── three.module.min.d.ts  # Three.js types (any) for the src/ import — the .js is vendored at vendor/three/
│   └── workbench/
│       ├── workbench.ts        # workbench renderer + controls — emits ../../js/workbench/workbench.js
│       ├── skyc.ts             # Skybrush .skyc export: 2D→3D mapping, show.json builder, ledctrl encoder, ZIP writer — emits ../../js/workbench/skyc.js
│       └── venue-map.ts        # venue picker (Leaflet map in a modal) — emits ../../js/workbench/venue-map.js
├── tsconfig.json              # TypeScript build settings (emit into js/; the .js are committed)
├── package.json               # dev-only: TypeScript (npm run build / npm run typecheck)
├── package-lock.json           # pins the TypeScript version
├── content.json                # the page content, local fallback for the Sheet
├── tools/
│   ├── build.py                # image optimization + checks (index.html is the source of truth)
│   ├── cache_bust.py           # stamps local script/link refs with ?v=<sha> in CI (repo files stay clean)
│   └── readability-lab.html    # word-readability diagnostic (drives the live page)
├── js/                         # generated page scripts (committed — see src/ above)
│   ├── config.js               # launch settings (generated from src/config.ts)
│   ├── rules.js                # flight rules (generated from src/rules.ts)
│   ├── geometry.js             # formation geometry (generated from src/geometry.ts)
│   ├── studio.js               # page scripts (generated from src/studio.ts)
│   ├── preview-3d.js           # 3D preview (generated from src/preview-3d.ts)
│   └── workbench/
│       ├── workbench.js        # workbench renderer + controls (generated from src/workbench/workbench.ts)
│       ├── skyc.js             # Skybrush .skyc export (generated from src/workbench/skyc.ts)
│       └── venue-map.js        # venue picker (generated from src/workbench/venue-map.ts)
├── workbench/
│   ├── index.html              # Formation Workbench (unlisted, noindex) — design tool for customer meetings
│   └── style.css               # workbench styles (Night & Gold, system-aware; the canvas stays a dark sky)
├── screenshots/               # the live main page, desktop + mobile, dark + light (auto-committed — see screenshots/README.md)
│   ├── desktop.png             # current desktop shot (1440×900, dark mode)
│   ├── mobile.png              # current mobile shot (390×844, dark mode)
│   ├── desktop-light.png      # current desktop shot (1440×900, light mode)
│   ├── mobile-light.png       # current mobile shot (390×844, light mode)
│   ├── occasions-desktop.png   # Occasions section, desktop (dark + light) — lands with the next re-shoot
│   ├── occasions-mobile.png    # Occasions section, mobile (dark + light) — lands with the next re-shoot
│   ├── occasions-desktop-light.png  # Occasions section, desktop, light — lands with the next re-shoot
│   ├── occasions-mobile-light.png   # Occasions section, mobile, light — lands with the next re-shoot
│   ├── manifest.json           # commit + date the set was taken at
│   ├── README.md               # the screenshots convention
│   └── archive/                # superseded shots, original names kept
├── assets/                     # photos (social-preview hero + 6 occasion cards, optimized JPEG)
│   ├── hero.jpg                # og:image only — the hero is the starfield canvas (1248×832, 161 KB)
│   └── weddings.jpg … proposals.jpg   # occasion cards (900 px wide, ~30–104 KB)
├── docs/
│   ├── content.csv             # the Sheet contents (key | text | image | alt), 133 rows
│   ├── content-editing.md      # how to edit the site's text + photos in the Sheet
│   ├── inquiry-pipeline.md     # inquiry-to-show workflow, visitor + manager views
│   ├── readability-floor.md    # measured minimum dots per letter/word (25px floor)
│   ├── readability-floor/      # probe renders behind that table
│   ├── small-and-mid-scale-drone-shows.md  # verified rewrite of a 2015–2026 research survey
│   ├── small-and-mid-scale-drone-shows.pdf # the source survey it verifies
│   └── screenshots/            # hero (desktop + mobile), mobile studio, formation stills, assembly + finale GIFs (for this README)
├── tests/
│   ├── smoke.mjs               # CDP smoke test: formation counts, labels, JS errors
│   ├── workbench-smoke.mjs     # CDP smoke test for the workbench: formations, words, palette, design summary, Skybrush export
│   ├── geometry.mjs            # CDP unit tests: pure geometry, 93 assertions
│   └── capture-assembly.mjs    # CDP frame capture for the assembly GIF
├── vendor/
│   ├── three/
│   │   └── three.module.min.js   # Three.js r170, for the 3D preview
│   └── leaflet/
│       ├── leaflet.js          # Leaflet 1.9.4, for the venue map
│       └── leaflet.css
├── CHANGELOG.md                # one line per shipped change, dated
├── README.md
└── LICENSE                     # © 2026 When&Where.biz, all rights reserved
```

## License

© 2026 When&Where.biz — All rights reserved. See `LICENSE`.
