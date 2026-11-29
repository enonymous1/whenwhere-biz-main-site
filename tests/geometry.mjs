// Unit tests for the pure geometry in js/geometry.js.
//
// The geometry functions (resample, resampleRuns, heartPair, thinUniform,
// wordPoints, skeletonize, finalePts, allocateCounts, separatePoints) are
// exposed on the page as
// window.WHENWHERE.geometry, so this
// test loads the page in headless Chrome over the DevTools Protocol and
// asserts on them there — the same harness as tests/smoke.mjs, no extra
// dependencies beyond Node >= 22 (built-in WebSocket client) and a
// Chrome/Chromium binary. The Chrome path is taken from CHROME_PATH, or
// from the usual install locations. In CI the workflow sets CHROME_PATH
// from the setup-chrome step's chrome-path output.
//
// What the assertions guard:
// - resampleRuns never interpolates across a break: points from two
//   segments separated by a gap stay out of the gap entirely.
// - The interlock: the two hearts cross TWICE (top and bottom of the
//   overlap, probed 2026-11-28 — the old diagonal layout crossed once
//   and only the left heart carried a gap, so they merely touched).
//   Both outlines stay complete — no jump over 25px between
//   consecutive points in either heart — and the weave is in depth:
//   each point carries d (canvas px, positive toward the audience),
//   -10px where its heart passes behind and +10px where it passes in
//   front, alternating — left behind at the top, right behind at the
//   bottom. The 25px threshold separates a real break from normal
//   resample spacing (~15px at 80 drones); at small counts (37)
//   normal spacing exceeds it, so the jump assertions only run at 80
//   and 200.
// - wordPoints returns exactly its target (clamped 50-100) for known
//   strings, including the clamp edges and empty input, split across
//   glyphs in proportion to their stroke lengths, with no two dots
//   closer than the minimum gap.
// - skeletonize thins a binary grid to its centerline (a block to its
//   center, a bar to its middle line) — wordPoints relies on it to put
//   the drones on the stroke, one drone wide.
// - finalePts returns exactly n points (it used to ignore n and always
//   output 240), and they stay inside the canvas.
//
// Usage:
//   node tests/geometry.mjs [path/to/index.html]
// Exit code is 0 on pass, 1 on any failure.
import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PAGE = resolve(process.argv[2] || 'index.html');

// CHROME_PATH wins, then PATH (browser-actions/setup-chrome in CI puts
// a binary named `chrome` on PATH), then the usual install locations.
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  (() => {
    try {
      return execSync('which google-chrome || which chromium || which chromium-browser || which chrome',
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch { return undefined; }
  })(),
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  join(process.env.HOME || '', '.cache/ms-playwright/chromium-1248/chrome-linux64/chrome'),
].filter(Boolean);

function findChromeBinary() {
  return CHROME_CANDIDATES.find((p) => existsSync(p)) || null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Wait for Chrome's DevTools endpoint, failing fast with a diagnosis if
// Chrome dies first. A bare timeout hides the cause (a missing library,
// a bad flag, no display) — the exit code and stderr tail name it.
function stderrTail(stderr) {
  const lines = stderr.trim().split('\n');
  return lines.slice(-20).join('\n') || '(no stderr captured)';
}

async function waitForEndpoint(url, child, stderr, tries = 150) {
  for (let i = 0; i < tries; i++) {
    if (child.exitCode !== null) {
      throw new Error(
        `Chrome exited before the DevTools endpoint came up ` +
        `(code ${child.exitCode}${child.signalCode ? `, signal ${child.signalCode}` : ''}).\n` +
        `Chrome stderr (last lines):\n${stderrTail(stderr())}`);
    }
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error(
    `DevTools endpoint never came up: ${url}\n` +
    `Chrome stderr (last lines):\n${stderrTail(stderr())}`);
}

// The assertions, run in the page. Returns an array of
// { name, ok, detail }: one entry per assertion, so a failure names
// exactly what broke. Pure functions of the geometry — no DOM reads
// beyond window.WHENWHERE.geometry.
const ASSERTIONS = `(() => {
  const g = window.WHENWHERE.geometry;
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: String(detail) });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const jumpsOver = (pts, px) => {
    const out = [];
    for (let i = 1; i < pts.length; i++) {
      const d = dist(pts[i], pts[i - 1]);
      if (d > px) out.push({ i, dist: Math.round(d * 10) / 10 });
    }
    return out;
  };
  const inCanvas = (pts) => pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x <= 900 && p.y >= 0 && p.y <= 732);

  // resample: exactly n points, evenly spaced by arc length.
  const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  check('resample returns exactly n', g.resample(line, 10).length === 10, g.resample(line, 10).length);
  check('resample of an empty contour is empty', g.resample([], 10).length === 0, g.resample([], 10).length);
  check('resample with n = 0 is empty', g.resample(line, 0).length === 0, g.resample(line, 0).length);

  // resampleRuns: never interpolates across a break. Two segments with a
  // 100px gap between them (x 100..200): no returned point may lie in it.
  const seg = [];
  for (let x = 0; x <= 100; x += 10) seg.push({ x, y: 0 });
  for (let x = 200; x <= 300; x += 10) seg.push({ x, y: 0 });
  const rr = g.resampleRuns(seg, 20);
  check('resampleRuns returns exactly n', rr.length === 20, rr.length);
  check('resampleRuns puts no point inside the gap', rr.filter((p) => p.x > 100 && p.x < 200).length === 0,
    rr.filter((p) => p.x > 100 && p.x < 200).map((p) => p.x).join(',') || 'none in gap');
  check('resampleRuns falls back to resample on a single run',
    g.resampleRuns([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }], 7).length === 7, 'single run');

  // heartPair: exact counts at the shipped size and either side of it.
  check('heartPair(80) returns exactly 80', g.heartPair(80).length === 80, g.heartPair(80).length);
  check('heartPair(37) returns exactly 37', g.heartPair(37).length === 37, g.heartPair(37).length);
  check('heartPair(200) returns exactly 200', g.heartPair(200).length === 200, g.heartPair(200).length);

  // The interlock, at the shipped size: both outlines complete (no
  // jump over 25px anywhere), and the weave in depth — each heart
  // passes behind at one crossing and in front at the other (left
  // behind at the top, right behind at the bottom), d reaching -10px
  // behind and +10px in front.
  const hp80 = g.heartPair(80);
  const left80 = hp80.slice(0, 40), right80 = hp80.slice(40);
  const leftJumps = jumpsOver(left80, 25), rightJumps = jumpsOver(right80, 25);
  check('heartPair(80): left heart has no break (no jump over 25px)', leftJumps.length === 0, JSON.stringify(leftJumps));
  check('heartPair(80): right heart has no break (no jump over 25px)', rightJumps.length === 0, JSON.stringify(rightJumps));
  check('heartPair(80): every point carries a finite depth', hp80.every((p) => Number.isFinite(p.d)), 'd from ' + Math.min(...hp80.map((p) => p.d)) + ' to ' + Math.max(...hp80.map((p) => p.d)) + 'px');
  const minD = (arr, yMax) => Math.min(...arr.filter((p) => p.y < yMax).map((p) => p.d));
  const maxD = (arr, yMin) => Math.max(...arr.filter((p) => p.y > yMin).map((p) => p.d));
  check('heartPair(80): left heart passes behind at the top crossing', minD(left80, 340) < -5, 'min d above y=340: ' + minD(left80, 340) + 'px');
  check('heartPair(80): left heart passes in front at the bottom crossing', maxD(left80, 370) > 5, 'max d below y=370: ' + maxD(left80, 370) + 'px');
  check('heartPair(80): right heart passes in front at the top crossing', Math.max(...right80.filter((p) => p.y < 340).map((p) => p.d)) > 5, 'max d above y=340: ' + Math.max(...right80.filter((p) => p.y < 340).map((p) => p.d)) + 'px');
  check('heartPair(80): right heart passes behind at the bottom crossing', Math.min(...right80.filter((p) => p.y > 370).map((p) => p.d)) < -5, 'min d below y=370: ' + Math.min(...right80.filter((p) => p.y > 370).map((p) => p.d)) + 'px');
  check('heartPair(80): depth amplitude is ~10px', Math.max(...hp80.map((p) => Math.abs(p.d))) > 9 && Math.max(...hp80.map((p) => Math.abs(p.d))) <= 10, 'max |d| ' + Math.max(...hp80.map((p) => Math.abs(p.d))) + 'px');
  check('heartPair(80): all points inside the 900x732 canvas', inCanvas(hp80), hp80.length + ' points');
  // Same complete-outline + alternating-depth pattern at 200 drones,
  // so it is not a coincidence of 80.
  const hp200 = g.heartPair(200);
  check('heartPair(200): neither heart has a break',
    jumpsOver(hp200.slice(0, 100), 25).length === 0 && jumpsOver(hp200.slice(100), 25).length === 0,
    'left ' + JSON.stringify(jumpsOver(hp200.slice(0, 100), 25)) + ' right ' + JSON.stringify(jumpsOver(hp200.slice(100), 25)));
  check('heartPair(200): the depths still alternate (left behind at the top, in front at the bottom)',
    minD(hp200.slice(0, 100), 340) < -5 && maxD(hp200.slice(0, 100), 370) > 5,
    'left min d above y=340: ' + minD(hp200.slice(0, 100), 340) + ' max d below y=370: ' + maxD(hp200.slice(0, 100), 370));

  // thinUniform: exactly the target, drawn from the input, no duplicates;
  // a short input comes back whole.
  const grid = [];
  for (let x = 0; x < 20; x++) for (let y = 0; y < 20; y++) grid.push({ x: x * 10, y: y * 10 });
  const thinned = g.thinUniform(grid, 50);
  check('thinUniform returns exactly the target', thinned.length === 50, thinned.length);
  check('thinUniform returns points from the input', thinned.every((p) => grid.indexOf(p) >= 0), 'all from input');
  check('thinUniform returns no duplicates', new Set(thinned.map((p) => p.x + ',' + p.y)).size === thinned.length, thinned.length + ' unique');
  check('thinUniform returns a short input whole', g.thinUniform([{ x: 1, y: 1 }, { x: 2, y: 2 }], 100).length === 2, '2 points in, 2 out');

  // wordPoints: exactly the target (clamped 50-100).
  const words = { TEST: 100, LOVE: 100, 2027: 100, 'E + J': 75 };
  for (const [word, target] of Object.entries(words)) {
    const got = g.wordPoints(word).length;
    check('wordPoints(' + JSON.stringify(word) + ') returns ' + target, got === target, got);
  }
  check("wordPoints('A') hits the lower clamp (50)", g.wordPoints('A').length === 50, g.wordPoints('A').length);
  check("wordPoints('WEDDINGS') hits the upper clamp (100)", g.wordPoints('WEDDINGS').length === 100, g.wordPoints('WEDDINGS').length);
  check('wordPoints of empty / whitespace-only text is empty',
    g.wordPoints('').length === 0 && g.wordPoints('   ').length === 0, "'' -> " + g.wordPoints('').length + ", '   ' -> " + g.wordPoints('   ').length);
  check("wordPoints('TEST') points inside the 900x732 canvas", inCanvas(g.wordPoints('TEST')), 'all inside');

  // Spaces are gaps, not vanished: 'MARRY ME' has the same 100 drones as
  // 'MARRYME' (a space takes no drones), and the gap between the Y and M
  // clusters is a word space wider than a plain letter gap. The gap is
  // found as the largest jump in sorted x, not by glyph indices — the
  // split is proportional now, so glyph boundaries move. Thresholds
  // from probed values in both fonts (Marcellus 106.3 vs 60.7px, the
  // fallback serif 83.5 vs 55.2px). A long word shrinks to fit instead
  // of running off the stage.
  const marryMe = g.wordPoints('MARRY ME'), marryMeNoSpace = g.wordPoints('MARRYME');
  check("wordPoints('MARRY ME') still returns 100 (a space takes no drones)", marryMe.length === 100, marryMe.length);
  const largestGap = (pts) => {
    const xs = pts.map((p) => p.x).sort((a, b) => a - b);
    let g = 0;
    for (let i = 1; i < xs.length; i++) g = Math.max(g, xs[i] - xs[i - 1]);
    return g;
  };
  const gapSpaced = largestGap(marryMe), gapPlain = largestGap(marryMeNoSpace);
  check("wordPoints('MARRY ME') leaves a word-sized gap between Y and M",
    gapSpaced > 75 && gapSpaced - gapPlain > 20,
    Math.round(gapSpaced * 10) / 10 + 'px vs ' + Math.round(gapPlain * 10) / 10 + 'px without the space');
  const congrats = g.wordPoints('CONGRATULATIONS');
  check("wordPoints('CONGRATULATIONS') returns 100", congrats.length === 100, congrats.length);
  check("wordPoints('CONGRATULATIONS') stays inside the canvas", inCanvas(congrats), 'all inside');

  // allocateCounts: the budget splits in proportion to stroke length
  // and sums exactly to the target. A glyph with any stroke keeps at
  // least 1 dot; a glyph with no stroke gets 0.
  check('allocateCounts splits a budget in proportion to stroke length',
    JSON.stringify(g.allocateCounts([44, 104, 60, 68], 100)) === JSON.stringify([16, 38, 22, 24]),
    JSON.stringify(g.allocateCounts([44, 104, 60, 68], 100)));
  check('allocateCounts sums exactly to the target',
    g.allocateCounts([10, 20, 30], 60).reduce((a, b) => a + b, 0) === 60, 'sum');
  check('allocateCounts keeps at least 1 dot for a tiny glyph',
    JSON.stringify(g.allocateCounts([100, 1], 50)) === JSON.stringify([49, 1]),
    JSON.stringify(g.allocateCounts([100, 1], 50)));
  check('allocateCounts gives 0 dots to a glyph with no stroke',
    JSON.stringify(g.allocateCounts([10, 0, 10], 40)) === JSON.stringify([20, 0, 20]),
    JSON.stringify(g.allocateCounts([10, 0, 10], 40)));

  // separatePoints: a close pair is pushed to the minimum gap, along
  // their connecting vector (dots on a straight stroke stay on it),
  // and an already-separated set is left alone.
  const closePair = g.separatePoints([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 100, y: 0 }], 10);
  check('separatePoints pushes a close pair to the minimum gap',
    Math.abs(Math.hypot(closePair[1].x - closePair[0].x, closePair[1].y - closePair[0].y) - 10) < 1e-9,
    Math.round(Math.hypot(closePair[1].x - closePair[0].x, closePair[1].y - closePair[0].y) * 100) / 100 + 'px');
  check('separatePoints keeps dots on a straight stroke',
    closePair[0].y === 0 && closePair[1].y === 0, 'y ' + closePair[0].y + ', ' + closePair[1].y);
  check('separatePoints leaves an already-separated set alone',
    JSON.stringify(g.separatePoints([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 40, y: 0 }], 10)) ===
    JSON.stringify([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 40, y: 0 }]), 'unchanged');

  // End to end: the thin I gets fewer drones than the long W (the old
  // equal split gave them 25 each), and no two LOVE dots sit closer
  // than the minimum gap (the old code's closest pair was 8px). The
  // IW split is found the same way as the word gap — largest jump in
  // sorted x — and holds in both fonts (Marcellus 10 vs 40, the
  // fallback serif 16 vs 34).
  const iw = g.wordPoints('IW');
  const iwXs = iw.map((p) => p.x).sort((a, b) => a - b);
  let iwGap = 0, iwAt = -1;
  for (let i = 1; i < iwXs.length; i++) { if (iwXs[i] - iwXs[i - 1] > iwGap) { iwGap = iwXs[i] - iwXs[i - 1]; iwAt = i; } }
  check("wordPoints('IW') gives the long W more drones than the thin I",
    iwAt > 0 && iwGap > 30 && (iw.length - iwAt) - iwAt >= 15,
    'I ' + iwAt + ' vs W ' + (iw.length - iwAt) + ', gap ' + Math.round(iwGap * 10) / 10 + 'px');
  const love = g.wordPoints('LOVE');
  let loveMin = Infinity;
  for (let i = 0; i < love.length; i++) for (let j = i + 1; j < love.length; j++) {
    loveMin = Math.min(loveMin, dist(love[i], love[j]));
  }
  check("wordPoints('LOVE') keeps every pair of dots at least 10px apart",
    loveMin >= 10, Math.round(loveMin * 100) / 100 + 'px');

  // splitSlides: '+' marks an explicit break; without one, whole words
  // are packed into slides of at most 8 non-space glyphs (HAPPY NEW
  // is the proof that 8 reads at the 100-drone budget). A single long
  // word is its own slide; at most 6 slides.
  check("splitSlides splits on '+' into separate moments",
    JSON.stringify(g.splitSlides('HAPPY + NEW YEAR')) === JSON.stringify(['HAPPY', 'NEW YEAR']),
    JSON.stringify(g.splitSlides('HAPPY + NEW YEAR')));
  check("splitSlides honours four '+' breaks",
    JSON.stringify(g.splitSlides('WILL + YOU + MARRY + ME')) === JSON.stringify(['WILL', 'YOU', 'MARRY', 'ME']),
    JSON.stringify(g.splitSlides('WILL + YOU + MARRY + ME')));
  check("splitSlides packs whole words to 8 glyphs without '+'",
    JSON.stringify(g.splitSlides('HAPPY NEW YEAR')) === JSON.stringify(['HAPPY NEW', 'YEAR']),
    JSON.stringify(g.splitSlides('HAPPY NEW YEAR')));
  check("splitSlides keeps a single short word on one slide",
    JSON.stringify(g.splitSlides('LOVE')) === JSON.stringify(['LOVE']),
    JSON.stringify(g.splitSlides('LOVE')));
  check("splitSlides keeps a single long word on its own slide",
    JSON.stringify(g.splitSlides('CONGRATULATIONS')) === JSON.stringify(['CONGRATULATIONS']),
    JSON.stringify(g.splitSlides('CONGRATULATIONS')));
  check("splitSlides drops empty parts and a trailing '+'",
    JSON.stringify(g.splitSlides('HAPPY +')) === JSON.stringify(['HAPPY']) && JSON.stringify(g.splitSlides('')) === JSON.stringify([]),
    JSON.stringify(g.splitSlides('HAPPY +')));
  check('splitSlides caps at 6 slides',
    g.splitSlides('A + B + C + D + E + F + G + H').length === 6,
    g.splitSlides('A + B + C + D + E + F + G + H').length + ' slides');

  // wordShow: the whole multi-moment word show — { slides: [...] },
  // one entry per slide, each rasterized at its natural count (no
  // count matching; the exporter parks a short slide's spare drones
  // behind the picture).
  const happyBirthday = g.wordShow('HAPPY BIRTHDAY').slides;
  check("wordShow('HAPPY BIRTHDAY') returns two slides, HAPPY then BIRTHDAY",
    happyBirthday.length === 2 && happyBirthday[0].text === 'HAPPY' && happyBirthday[1].text === 'BIRTHDAY',
    JSON.stringify(happyBirthday.map((s) => s.text)));
  check("wordShow('HAPPY BIRTHDAY') gives both slides 100 drones",
    happyBirthday[0].points.length === 100 && happyBirthday[1].points.length === 100,
    happyBirthday.map((s) => s.points.length).join(' + '));
  const loveYou = g.wordShow('LOVE + YOU').slides;
  check("wordShow('LOVE + YOU') keeps the short slide short — 100 + 75, not re-rasterized",
    loveYou.length === 2 && loveYou[0].points.length === 100 && loveYou[1].points.length === 75,
    loveYou.map((s) => s.points.length).join(' + '));
  check("wordShow('LOVE') is a single slide with 100 drones",
    g.wordShow('LOVE').slides.length === 1 && g.wordShow('LOVE').slides[0].points.length === 100,
    g.wordShow('LOVE').slides.length + ' slide(s)');
  check("wordShow('') is empty",
    g.wordShow('').slides.length === 0 && g.wordShow('   ').slides.length === 0,
    g.wordShow('').slides.length + ' slide(s)');
  check("wordShow('HI + CONGRATULATIONS') shows the count mismatch — 50 + 100",
    g.wordShow('HI + CONGRATULATIONS').slides[0].points.length === 50 && g.wordShow('HI + CONGRATULATIONS').slides[1].points.length === 100,
    g.wordShow('HI + CONGRATULATIONS').slides.map((s) => s.points.length).join(' + '));
  check("wordShow('HAPPY BIRTHDAY') keeps both slides inside the canvas",
    happyBirthday.every((s) => inCanvas(s.points)), 'all inside');

  // skeletonize: Zhang-Suen thinning — a solid block collapses to its
  // center, a bar to its middle line. wordPoints relies on this to put
  // the drones on the stroke centerline, one wide.
  const countOnes = (grid) => grid.flat().reduce((a, v) => a + v, 0);
  const block5 = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => (r >= 1 && r <= 5 && c >= 1 && c <= 5 ? 1 : 0)));
  const skel5 = g.skeletonize(block5);
  check('skeletonize thins a 5x5 block to its single center pixel', countOnes(skel5) === 1 && skel5[3][3] === 1, countOnes(skel5) + ' pixels left');
  const bar = Array.from({ length: 5 }, (_, r) => Array.from({ length: 11 }, (_, c) => (r >= 1 && r <= 3 && c >= 1 && c <= 9 ? 1 : 0)));
  const skelBar = g.skeletonize(bar);
  // Zhang-Suen also eats a pixel or two off each end while it peels the
  // rows (probed 2026-11-18: a 3x9 bar leaves a 6-pixel middle line, not
  // 9), so the assertion is the line's place and shape, not its length.
  const midCols = skelBar[2].map((v, c) => (v ? c : -1)).filter((c) => c >= 0);
  check('skeletonize thins a 3x9 bar to a line in its middle row',
    countOnes(skelBar) === 6 && midCols.length === 6 && midCols[5] - midCols[0] === 5 &&
    skelBar.every((row, r) => r === 2 || row.every((v) => v === 0)),
    countOnes(skelBar) + ' pixels left, row 2 cols ' + midCols.join(','));
  const block3 = Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c) => (r >= 1 && r <= 3 && c >= 1 && c <= 3 ? 1 : 0)));
  const skel3 = g.skeletonize(block3);
  check('skeletonize thins a 3x3 block to its center pixel', countOnes(skel3) === 1 && skel3[2][2] === 1, countOnes(skel3) + ' pixels left');

  // finalePts: the count is exactly n, and the points stay inside the
  // 900x732 canvas at both the shipped count and a smaller one.
  const fin240 = g.finalePts(240);
  check('finalePts(240) returns 240 points', fin240.length === 240, fin240.length);
  const fin120 = g.finalePts(120);
  check('finalePts(120) returns 120 points', fin120.length === 120, fin120.length);
  check('finalePts points stay inside the canvas', inCanvas(fin240) && inCanvas(fin120), 'all inside');

  // finalePts: the spare ray drones are spread evenly around the
  // wheel — the long spokes alternate with the short ones. At 180 the
  // 6 spares used to go to the first six spokes, so the top-right
  // half of the wheel came out a step longer than the bottom-left.
  // A ray point sits exactly on its spoke (angle k*30-90deg) at radius
  // 95 + 22j; ring points never match a ray radius (the 118px mid ring
  // sits 1px off the 117px ray radius), so angle + radius isolates
  // the spokes.
  const fin180 = g.finalePts(180);
  const rayCount = (pts, k) => {
    const want = (k * 30 - 90) * Math.PI / 180;
    let n = 0, maxR = 0;
    for (const p of pts) {
      const dx = p.x - 450, dy = p.y - 366;
      const r = Math.hypot(dx, dy);
      let a = Math.atan2(dy, dx) - want;
      while (a > Math.PI) a -= 2 * Math.PI;
      while (a < -Math.PI) a += 2 * Math.PI;
      if (Math.abs(a) > 0.0002) continue;
      const j = Math.round((r - 95) / 22);
      if (j < 0 || j > 11 || Math.abs(r - (95 + 22 * j)) > 0.5) continue;
      n++;
      if (r > maxR) maxR = r;
    }
    return { n: n, maxR: maxR };
  };
  const counts180 = Array.from({ length: 12 }, (_, k) => rayCount(fin180, k));
  check('finalePts(180): long spokes alternate with short ones (8,7,8,7…)',
    counts180.every((c, k) => c.n === (k % 2 === 0 ? 8 : 7)),
    counts180.map((c) => c.n).join(','));
  check('finalePts(180): even spokes reach 249px, odd spokes 227px',
    counts180.every((c, k) => Math.abs(c.maxR - (k % 2 === 0 ? 249 : 227)) < 0.01),
    counts180.map((c) => c.maxR).join(','));
  const counts240 = Array.from({ length: 12 }, (_, k) => rayCount(fin240, k));
  check('finalePts(240): all 12 spokes have 10 drones',
    counts240.every((c) => c.n === 10),
    counts240.map((c) => c.n).join(','));

  // treePts: the Christmas tree — a gold star on top, three tiers
  // that step out as they go down, a trunk notched into the bottom
  // edge. The star is the first 10 points, all gold; every body
  // point carries its own colour (greens, with a gold/red/white
  // ornament every ninth dot).
  const tree70 = g.treePts(70);
  check('treePts(70) returns 70 points', tree70.length === 70, tree70.length);
  check('treePts points stay inside the canvas', inCanvas(tree70), 'all inside');
  check('treePts: the first 10 points are the gold star on top',
    tree70.slice(0, 10).every((p) => p.c === '#ffd166') && tree70.slice(0, 10).every((p) => p.y < 130),
    tree70.slice(0, 10).map((p) => Math.round(p.y)).join(','));
  check('treePts: every body point has its own colour',
    tree70.slice(10).every((p) => typeof p.c === 'string' && p.c.length > 0),
    tree70.slice(10).filter((p) => !p.c).length + ' uncoloured');
  check('treePts: the trunk hangs below the bottom tier',
    tree70.some((p) => p.y > 520 && p.x >= 420 && p.x <= 480),
    'trunk points: ' + tree70.filter((p) => p.y > 520 && p.x >= 420 && p.x <= 480).length);
  const treeTopW = Math.max.apply(null, tree70.filter((p) => p.y >= 130 && p.y <= 260).map((p) => Math.abs(p.x - 450)));
  const treeBotW = Math.max.apply(null, tree70.filter((p) => p.y >= 500 && p.y <= 520).map((p) => Math.abs(p.x - 450)));
  check('treePts: the bottom tier is wider than the top tier',
    treeBotW > treeTopW, 'top half-width ' + Math.round(treeTopW) + 'px, bottom ' + Math.round(treeBotW) + 'px');
  const treeMin = (function () { let m = Infinity; for (let i = 0; i < tree70.length; i++) for (let j = i + 1; j < tree70.length; j++) m = Math.min(m, dist(tree70[i], tree70[j])); return m; })();
  check('treePts: no two drones share a spot (min pair 8px+)',
    treeMin >= 8, Math.round(treeMin * 10) / 10 + 'px');

  // garlandTreePts: the plain tree (the first 70 points, identical
  // to treePts(70)) plus warm-white light strings draped from the
  // three tier ledges. The swags cross the tier slants near their
  // ends, so a garland dot used to land 3.28px from an outline dot —
  // colliding dots are nudged straight down onto the tree face, and
  // the tree itself is never moved.
  const gar100 = g.garlandTreePts(100);
  check('garlandTreePts(100) returns 100 points', gar100.length === 100, gar100.length);
  check('garlandTreePts points stay inside the canvas', inCanvas(gar100), 'all inside');
  check('garlandTreePts: the first 70 points are the plain tree',
    gar100.slice(0, 70).every((p, i) => p.x === tree70[i].x && p.y === tree70[i].y && p.c === tree70[i].c),
    'first 70 match treePts(70)');
  check('garlandTreePts: 30 garland dots in warm white / gold / white',
    gar100.slice(70).length === 30 && gar100.slice(70).every((p) => ['#fff3c4', '#ffd166', '#ffffff'].indexOf(p.c) !== -1),
    gar100.slice(70).filter((p) => ['#fff3c4', '#ffd166', '#ffffff'].indexOf(p.c) === -1).length + ' other-coloured');
  check('garlandTreePts: each swag sags below its ledge',
    [260, 390, 520].every((ledge) => gar100.slice(70).some((p) => p.y > ledge + 20 && p.y < ledge + 60)),
    gar100.slice(70).map((p) => Math.round(p.y)).join(','));
  const garMin = (function () { let m = Infinity; for (let i = 0; i < gar100.length; i++) for (let j = i + 1; j < gar100.length; j++) m = Math.min(m, dist(gar100[i], gar100[j])); return m; })();
  check('garlandTreePts: no two drones share a spot (min pair 8px+)',
    garMin >= 8, Math.round(garMin * 10) / 10 + 'px');

  // snowflakePts: six arms, each a stem with three pairs of
  // branches. Points sit at segment midpoints, never on a shared
  // endpoint — the first version let resampleRuns thin dense
  // samples, which collapsed every short branch to its base point
  // on the stem (closest pair 0m, a 472m picture at 100 drones).
  const flake130 = g.snowflakePts(130);
  check('snowflakePts(130) returns 130 points', flake130.length === 130, flake130.length);
  check('snowflakePts points stay inside the canvas', inCanvas(flake130), 'all inside');
  const sectors = [0, 0, 0, 0, 0, 0];
  flake130.forEach((p) => { let a = Math.atan2(p.y - 366, p.x - 450) + Math.PI / 2; if (a < 0) a += 2 * Math.PI; sectors[Math.floor(a / (Math.PI / 3)) % 6]++; });
  check('snowflakePts: all six arms carry drones',
    sectors.every((s) => s > 0), sectors.join(','));
  const flakeMaxR = Math.max.apply(null, flake130.map((p) => Math.hypot(p.x - 450, p.y - 366)));
  check('snowflakePts: the arms reach ~190px (arm 200, midpoints)',
    flakeMaxR >= 180 && flakeMaxR <= 205, Math.round(flakeMaxR) + 'px');
  const flakeMinR = Math.min.apply(null, flake130.map((p) => Math.hypot(p.x - 450, p.y - 366)));
  check('snowflakePts: no drone sits on the centre point',
    flakeMinR > 5, Math.round(flakeMinR * 10) / 10 + 'px');
  const flakeMin = (function () { let m = Infinity; for (let i = 0; i < flake130.length; i++) for (let j = i + 1; j < flake130.length; j++) m = Math.min(m, dist(flake130[i], flake130[j])); return m; })();
  check('snowflakePts: no two drones share a spot (min pair 8px+)',
    flakeMin >= 8, Math.round(flakeMin * 10) / 10 + 'px');

  // beadSnowflakePts: the 95-bead mybeadpattern grid (CC0). The
  // pattern is fixed — n is ignored — so the count is 95 whatever
  // is asked for, 94 blue beads plus one white centre bead.
  const bead95 = g.beadSnowflakePts(95);
  check('beadSnowflakePts(95) returns 95 points', bead95.length === 95, bead95.length);
  check('beadSnowflakePts ignores n (fixed pattern)', g.beadSnowflakePts(200).length === 95, g.beadSnowflakePts(200).length);
  check('beadSnowflakePts points stay inside the canvas', inCanvas(bead95), 'all inside');
  const beadBlue = bead95.filter((p) => p.c === '#4a9ccf').length;
  const beadWhite = bead95.filter((p) => p.c === '#ffffff').length;
  check('beadSnowflakePts: 94 blue beads, one white centre', beadBlue === 94 && beadWhite === 1, beadBlue + ' blue, ' + beadWhite + ' white');
  const centre = bead95.find((p) => p.c === '#ffffff');
  check('beadSnowflakePts: the white bead is the canvas centre',
    !!centre && Math.abs(centre.x - 450) < 0.01 && Math.abs(centre.y - 366) < 0.01,
    centre ? centre.x + ',' + centre.y : 'no white bead');
  const beadMin = (function () { let m = Infinity; for (let i = 0; i < bead95.length; i++) for (let j = i + 1; j < bead95.length; j++) m = Math.min(m, dist(bead95[i], bead95[j])); return m; })();
  check('beadSnowflakePts: no two drones share a spot (min pair 20px+)',
    beadMin >= 20, Math.round(beadMin * 10) / 10 + 'px');

  return results;
})()`;

async function main() {
  const chrome = findChromeBinary();
  if (!chrome) {
    console.error('No Chrome/Chromium found. Set CHROME_PATH to your browser binary.');
    process.exit(1);
  }
  const profile = mkdtempSync(join(tmpdir(), 'ww-geometry-'));
  // A random port per run: a fixed port lets a leftover Chrome from an
  // earlier run (or another job on the same runner) answer the DevTools
  // probe and hand the test a blank page.
  const port = Number(process.env.CDP_PORT) || 9300 + Math.floor(Math.random() * 500);
  // --headless is the current flag (old headless is gone; --headless=new
  // is an alias that some builds no longer accept). --disable-dev-shm-usage
  // is standard CI hardening: /dev/shm is small in containers.
  const child = spawn(chrome, [
    '--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--force-prefers-reduced-motion', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderrText = '';
  child.stderr.on('data', (d) => {
    stderrText += d;
    if (stderrText.length > 8000) stderrText = stderrText.slice(-8000);
  });

  const failures = [];
  let count = 0;
  try {
    await waitForEndpoint(`http://127.0.0.1:${port}/json/version`, child, () => stderrText);
    // Open a blank target first: the fonts block below has to be in
    // place before the page navigates, or the fonts request is already
    // hanging and the block cannot stop it.
    const target = await (await fetch(
      `http://127.0.0.1:${port}/json/new?${encodeURIComponent('about:blank')}`,
      { method: 'PUT' },
    )).json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    };
    const send = (method, params = {}) => new Promise((res) => {
      const mid = ++id;
      pending.set(mid, res);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
      return r.result?.result?.value;
    };
    await send('Runtime.enable');
    await send('Page.enable');
    // The page's Google Fonts stylesheet precedes the scripts, so a
    // hanging fonts request blocks studio.js (a classic script waits
    // for earlier stylesheets) and geometry never appears. The
    // assertions do not need fonts at all, so block them: the
    // stylesheet fails fast instead of hanging, on this box (direct
    // egress fails, no proxy in this launch) and anywhere else the
    // fonts CDN is slow. The smoke tests keep the real fonts load.
    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*'] });
    await send('Page.navigate', { url: pathToFileURL(PAGE).href });
    // Collect page errors from the start.
    await evaluate(`window.__errors = [];
      window.addEventListener('error', (e) => window.__errors.push(String(e.message)));`);
    // studio.js runs after the page's fonts stylesheet resolves; wait for
    // the geometry export rather than assuming a fixed delay.
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      ready = await evaluate(`!!(window.WHENWHERE && window.WHENWHERE.geometry)`);
      if (!ready) await sleep(500);
    }
    if (!ready) {
      failures.push('geometry never appeared (window.WHENWHERE.geometry is missing — studio.js did not run)');
    } else {
      const results = await evaluate(ASSERTIONS);
      count = results.length;
      for (const r of results) {
        if (!r.ok) failures.push(`${r.name}: ${r.detail}`);
      }
    }
    const errors = await evaluate('window.__errors');
    if (errors.length) failures.push(`page JS errors: ${errors.join(' | ')}`);
    ws.close();
  } finally {
    child.kill('SIGKILL');
    // Wait for the browser to actually exit before removing its
    // profile: SIGKILL is async, and a profile dir still being written
    // to makes the recursive remove fail with ENOTEMPTY — the run went
    // red in CI on teardown before it could report pass/fail
    // (2026-11-20). The 5s cap is a backstop; SIGKILL normally lands
    // in well under a second.
    await new Promise((resolve) => {
      if (child.exitCode !== null || child.signalCode !== null) return resolve();
      const timer = setTimeout(resolve, 5000);
      child.once('exit', () => { clearTimeout(timer); resolve(); });
    });
    try {
      // maxRetries covers the stragglers (a child process flushing a
      // file a beat after the main process dies).
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch (e) {
      // A leftover temp profile is harmless (/tmp is cleaned by the
      // OS); it must not fail a run whose assertions passed, and it
      // must not hide the verdict by throwing out of the finally.
      console.error(`warning: could not remove temp profile ${profile}: ${e.message}`);
    }
  }

  if (failures.length) {
    console.error('GEOMETRY TESTS FAILED:');
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`Geometry tests passed: ${count} assertions + no JS errors.`);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
