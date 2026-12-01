#!/usr/bin/env python3
"""Optimize the WhenWhere drone page's images and check the result.

`index.html` is the source of truth, edited by hand. This script is
what is left of the generator: it makes sure every photo the page
references meets the site's spec (hero at most 1248px wide, occasion
cards at most 900px; JPEG quality 80, progressive), syncs each <img>
tag's width and height attributes to the file on disk, and validates
the page (the generated js/config.js and js/studio.js through `node --check`
— the sources are src/config.ts and src/studio.ts, compiled by `npm run build`,
the fleet counts, and that no inline executable script remains — the
Content Security Policy allows script-src 'self' only).

Photos already at spec are left byte-for-byte alone, so a rebuild with
nothing changed is a no-op. Drop a replacement photo into assets/ and
rebuild: an oversize file is downsized in place, and the tag's
dimensions are updated to match.

Run from anywhere: `python3 tools/build.py` from the repo root.
`--check` does the same work in memory and exits non-zero if the
committed index.html differs (the same check CI runs on pull requests),
without writing anything. `--help` shows the usage.
"""
import argparse
import difflib
import io
import pathlib
import re
import shutil
import subprocess

from PIL import Image

# Paths resolve from this file, not the working directory: the build used to
# fail unless run from ~ (relative "workspace/..." paths). This script lives
# in tools/, so the repo root is its parent.
BASE = pathlib.Path(__file__).resolve().parent.parent
INDEX = BASE / "index.html"
ASSETS = BASE / "assets"

# Widest a photo may be, by file: the hero is shown large, the occasion
# cards display ~360px wide, so 900px is plenty at 2x.
MAX_WIDTH = {"hero.jpg": 1248}
DEFAULT_MAX_WIDTH = 900

IMG_RE = re.compile(r"<img\b[^>]*>", re.S)
SRC_RE = re.compile(r'\bsrc="assets/([^"]+)"')


def _set_dimension(tag, name, value):
    """Set one width/height attribute on an <img> tag, adding it if missing."""
    m = re.search(rf'\b{name}="\d+"', tag)
    if m:
        return tag[:m.start()] + f'{name}="{value}"' + tag[m.end():]
    if tag.rstrip().endswith("/>"):
        i = tag.rfind("/>")
        return tag[:i] + f' {name}="{value}"' + tag[i:]
    i = tag.rfind(">")
    return tag[:i] + f' {name}="{value}"' + tag[i:]


def optimize_images(html, write=True):
    """Bring every referenced photo to spec; sync tag dimensions.

    Returns (html, changed): changed is True when a photo would be
    downsized or a tag's dimensions would change. With write=False
    nothing is written to disk: oversize photos are resized in memory
    only, so --check can tell the build would change something without
    touching files. (Comparing HTML strings alone cannot see a file
    resize when the tag already has the right dimensions.)
    """
    out = []
    pos = 0
    changed = False
    for m in IMG_RE.finditer(html):
        tag = m.group(0)
        src = SRC_RE.search(tag)
        if not src:
            continue
        name = src.group(1)
        path = ASSETS / name
        assert path.is_file(), f"referenced photo missing: assets/{name}"
        with Image.open(path) as im:
            assert im.format == "JPEG", f"assets/{name} is not a JPEG"
            im.load()  # fail loud on a corrupt file, not just a bad header
            width, height = im.width, im.height
            max_w = MAX_WIDTH.get(name, DEFAULT_MAX_WIDTH)
            if width > max_w:
                changed = True
                resized = im.convert("RGB").resize(
                    (max_w, round(max_w * height / width)), Image.LANCZOS)
                buf = io.BytesIO()
                resized.save(buf, "JPEG", quality=80, progressive=True, optimize=True)
                if write:
                    path.write_bytes(buf.getvalue())
                width, height = resized.size
                print(f"{name}: downsized to {width}x{height}" +
                      ("" if write else " (check mode: not written)"))
        new_tag = _set_dimension(_set_dimension(tag, "width", width), "height", height)
        if new_tag != tag:
            changed = True
            print(f"{name}: tag dimensions set to {width}x{height}" +
                  ("" if write else " (check mode: not written)"))
        out.append(html[pos:m.start()])
        out.append(new_tag)
        pos = m.end()
    out.append(html[pos:])
    return "".join(out), changed


def _validate_built_html(html):
    """Fail the build if the shipped page is broken.

    The page is hand-edited and its scripts live in src/config.ts (the
    launch settings), src/rules.ts (the flight rules: FAA baseline +
    venue override), src/geometry.ts (the formation geometry, bound by
    the createGeometry factory), src/workbench/skyc.ts (the .skyc
    exporter, reused here for the preview's compliance line), and
    src/studio.ts (the machinery) — compiled to the .js files the page
    loads by `npm run build`, so a typo in any of them would ship
    silently without this. Check the page loads js/config.js before js/rules.js
    before js/geometry.js before js/workbench/skyc.js before js/studio.js, carries no
    inline executable script (the Content Security Policy allows
    script-src 'self' only), and run all five generated .js files
    through `node --check` when node is available; also assert the
    fleet counts made it into the page.
    """
    # the button labels are filled from FLEET at load, so check the wiring
    # (data-fleet spans) in the page and the source (the FLEET map) in
    # js/config.js, not a literal "80 drones" string, which appears in
    # neither.
    for key, count in (("heart", 80), ("rings", 100), ("glass", 60),
                       ("star", 120), ("finale", 180)):
        assert f'data-fleet="{key}"' in html, f"fleet button missing for {key}"
    assert '<script src="js/config.js">' in html, "index.html does not load js/config.js"
    assert '<script src="js/rules.js">' in html, "index.html does not load js/rules.js"
    assert '<script src="js/geometry.js">' in html, "index.html does not load js/geometry.js"
    assert '<script src="js/workbench/skyc.js">' in html, "index.html does not load js/workbench/skyc.js"
    assert '<script src="js/studio.js">' in html, "index.html does not load js/studio.js"
    assert html.index('<script src="js/config.js">') < html.index('<script src="js/rules.js">'), \
        "js/config.js must load before js/rules.js"
    assert html.index('<script src="js/rules.js">') < html.index('<script src="js/geometry.js">'), \
        "js/rules.js must load before js/geometry.js"
    assert html.index('<script src="js/geometry.js">') < html.index('<script src="js/workbench/skyc.js">'), \
        "js/geometry.js must load before js/workbench/skyc.js"
    assert html.index('<script src="js/workbench/skyc.js">') < html.index('<script src="js/studio.js">'), \
        "js/workbench/skyc.js must load before js/studio.js"
    assert '<link rel="stylesheet" href="style.css"' in html, "index.html does not link style.css"
    style = BASE / "style.css"
    assert style.is_file(), "style.css missing"
    for m in re.finditer(r"<script\b[^>]*>", html):
        tag = m.group(0)
        assert "src=" in tag or "application/ld+json" in tag, \
            f"inline executable <script> found — move it to js/studio.js (CSP allows script-src 'self' only): {tag[:80]!r}"
    config = BASE / "js" / "config.js"
    assert config.is_file(), "js/config.js missing"
    config_text = config.read_text(encoding="utf-8")
    for key, count in (("heart", 80), ("rings", 100), ("glass", 60),
                       ("star", 120), ("finale", 180)):
        assert f"{key}: {count}" in config_text, f"FLEET count missing for {key}"
    studio = BASE / "js" / "studio.js"
    assert studio.is_file(), "js/studio.js missing"
    geometry = BASE / "js" / "geometry.js"
    assert geometry.is_file(), "js/geometry.js missing"
    rules = BASE / "js" / "rules.js"
    assert rules.is_file(), "js/rules.js missing"
    skyc = BASE / "js" / "workbench" / "skyc.js"
    assert skyc.is_file(), "js/workbench/skyc.js missing"
    node = shutil.which("node")
    if not node:
        print("WARNING: node not found — skipping JS syntax check (install node to enable it)")
        return
    for js in (config, rules, geometry, skyc, studio):
        r = subprocess.run([node, "--check", str(js)], capture_output=True, text=True)
        assert r.returncode == 0, f"{js.name} failed node --check:\n{r.stderr}"
    print("node --check: OK")


def _validate_workbench():
    """Fail the build if the workbench page is broken.

    The workbench (workbench/index.html) is a second page in the same
    repo: it loads the shared config + geometry + skyc exporter from
    js/ and its own js/workbench/workbench.js — all compiled from their
    .ts sources by `npm run build`. Same rules as the main
    page — config before geometry before skyc.js before workbench.js,
    no inline executable script (there is no CSP on the workbench, but
    the rule keeps the scripts checkable), the page carries noindex
    (it is unlisted), and the generated js/workbench/workbench.js +
    js/workbench/skyc.js pass node --check.
    """
    wb = BASE / "workbench" / "index.html"
    assert wb.is_file(), "workbench/index.html missing"
    html = wb.read_text(encoding="utf-8")
    assert '<meta name="robots" content="noindex"' in html, \
        "workbench/index.html must carry noindex (it is unlisted)"
    assert '<script src="../js/config.js">' in html, "workbench does not load ../js/config.js"
    assert '<script src="../js/rules.js">' in html, "workbench does not load ../js/rules.js"
    assert '<script src="../js/geometry.js">' in html, "workbench does not load ../js/geometry.js"
    assert '<script src="../js/workbench/skyc.js">' in html, "workbench does not load ../js/workbench/skyc.js"
    assert '<script src="../js/workbench/workbench.js">' in html, "workbench does not load ../js/workbench/workbench.js"
    assert '<script src="../vendor/leaflet/leaflet.js">' in html, "workbench does not load the vendored Leaflet"
    assert '<script src="../js/workbench/venue-map.js">' in html, "workbench does not load ../js/workbench/venue-map.js"
    assert '<link rel="stylesheet" href="../vendor/leaflet/leaflet.css"' in html, "workbench does not link the vendored Leaflet CSS"
    assert html.index('<script src="../js/config.js">') < html.index('<script src="../js/rules.js">'), \
        "workbench: js/config.js must load before js/rules.js"
    assert html.index('<script src="../js/rules.js">') < html.index('<script src="../js/geometry.js">'), \
        "workbench: js/rules.js must load before js/geometry.js"
    assert html.index('<script src="../js/geometry.js">') < html.index('<script src="../js/workbench/skyc.js">'), \
        "workbench: js/geometry.js must load before js/workbench/skyc.js"
    assert html.index('<script src="../js/workbench/skyc.js">') < html.index('<script src="../js/workbench/workbench.js">'), \
        "workbench: js/workbench/skyc.js must load before js/workbench/workbench.js"
    assert html.index('<script src="../js/workbench/workbench.js">') < html.index('<script src="../vendor/leaflet/leaflet.js">'), \
        "workbench: js/workbench/workbench.js must load before leaflet.js"
    assert html.index('<script src="../vendor/leaflet/leaflet.js">') < html.index('<script src="../js/workbench/venue-map.js">'), \
        "workbench: leaflet.js must load before js/workbench/venue-map.js"
    assert '<link rel="stylesheet" href="style.css"' in html, "workbench does not link style.css"
    assert (BASE / "workbench" / "style.css").is_file(), "workbench/style.css missing"
    for m in re.finditer(r"<script\b[^>]*>", html):
        tag = m.group(0)
        assert "src=" in tag, \
            f"inline executable <script> in workbench — move it to js/workbench/workbench.js: {tag[:80]!r}"
    wbjs = BASE / "js" / "workbench" / "workbench.js"
    assert wbjs.is_file(), "js/workbench/workbench.js missing"
    skycjs = BASE / "js" / "workbench" / "skyc.js"
    assert skycjs.is_file(), "js/workbench/skyc.js missing"
    venuejs = BASE / "js" / "workbench" / "venue-map.js"
    assert venuejs.is_file(), "js/workbench/venue-map.js missing"
    leafletjs = BASE / "vendor" / "leaflet" / "leaflet.js"
    assert leafletjs.is_file(), "vendor/leaflet/leaflet.js missing (Leaflet, vendored)"
    leafletcss = BASE / "vendor" / "leaflet" / "leaflet.css"
    assert leafletcss.is_file(), "vendor/leaflet/leaflet.css missing (Leaflet CSS, vendored)"
    node = shutil.which("node")
    if not node:
        print("WARNING: node not found — skipping workbench JS syntax check (install node to enable it)")
        return
    rulesjs = BASE / "js" / "rules.js"
    assert rulesjs.is_file(), "js/rules.js missing"
    for js in (wbjs, skycjs, rulesjs, venuejs, leafletjs):
        r = subprocess.run([node, "--check", str(js)], capture_output=True, text=True)
        assert r.returncode == 0, f"{js.name} failed node --check:\n{r.stderr}"
    print("workbench: node --check OK")


def _validate_preview():
    """Fail the build if the 3D preview page is broken.

    The preview (preview-3d.html) is a third page in the same repo: it
    loads the shared config + rules + geometry + skyc exporter from the
    js/ and its own js/preview-3d.js (an ES module, which imports
    the vendored Three.js core) — all compiled from their .ts sources
    by `npm run build`. Same rules as the other pages —
    config before rules before geometry before skyc.js before
    preview-3d.js, no inline executable script (the Content Security
    Policy allows script-src 'self' only), the page carries noindex
    (it is a tool, not a landing page), the vendored Three.js exists,
    and the generated js/preview-3d.js passes node --check.
    """
    pv = BASE / "preview-3d.html"
    assert pv.is_file(), "preview-3d.html missing"
    html = pv.read_text(encoding="utf-8")
    assert '<meta name="robots" content="noindex"' in html, \
        "preview-3d.html must carry noindex (it is a tool, not a landing page)"
    assert '<script src="js/config.js">' in html, "preview does not load js/config.js"
    assert '<script src="js/rules.js">' in html, "preview does not load js/rules.js"
    assert '<script src="js/geometry.js">' in html, "preview does not load js/geometry.js"
    assert '<script src="js/workbench/skyc.js">' in html, "preview does not load js/workbench/skyc.js"
    assert '<script type="module" src="js/preview-3d.js">' in html, "preview does not load js/preview-3d.js"
    assert html.index('<script src="js/config.js">') < html.index('<script src="js/rules.js">'), \
        "preview: js/config.js must load before js/rules.js"
    assert html.index('<script src="js/rules.js">') < html.index('<script src="js/geometry.js">'), \
        "preview: js/rules.js must load before js/geometry.js"
    assert html.index('<script src="js/geometry.js">') < html.index('<script src="js/workbench/skyc.js">'), \
        "preview: js/geometry.js must load before js/workbench/skyc.js"
    assert html.index('<script src="js/workbench/skyc.js">') < html.index('<script type="module" src="js/preview-3d.js">'), \
        "preview: js/workbench/skyc.js must load before js/preview-3d.js"
    for m in re.finditer(r"<script\b[^>]*>", html):
        tag = m.group(0)
        assert "src=" in tag, \
            f"inline executable <script> in preview — move it to js/preview-3d.js: {tag[:80]!r}"
    three = BASE / "vendor" / "three" / "three.module.min.js"
    assert three.is_file(), "vendor/three/three.module.min.js missing (Three.js core, vendored)"
    pvjs = BASE / "js" / "preview-3d.js"
    assert pvjs.is_file(), "js/preview-3d.js missing"
    node = shutil.which("node")
    if not node:
        print("WARNING: node not found — skipping preview JS syntax check (install node to enable it)")
        return
    r = subprocess.run([node, "--check", str(pvjs)], capture_output=True, text=True)
    assert r.returncode == 0, f"{pvjs.name} failed node --check:\n{r.stderr}"
    print("preview: node --check OK")


def build(write=True):
    """Optimize images, sync tag dimensions, validate.

    Returns (html, changed): changed is True when the build resized a
    photo or changed a tag, i.e. a plain build would write something new.
    """
    html = INDEX.read_text(encoding="utf-8")
    html, changed = optimize_images(html, write=write)
    _validate_built_html(html)
    _validate_workbench()
    _validate_preview()
    return html, changed


def main(argv=None):
    """Build the page, or --check it against the committed copy."""
    parser = argparse.ArgumentParser(
        description="Optimize the WhenWhere drone light shows page's images and check the result.")
    parser.add_argument("--check", action="store_true",
                        help="do not write anything; exit 0 if index.html matches a fresh build, 1 if it is stale (prints the first differences)")
    args = parser.parse_args(argv)
    html, changed = build(write=not args.check)
    if args.check:
        current = INDEX.read_text(encoding="utf-8")
        if not changed and current == html:
            print("index.html is up to date")
            return 0
        print("index.html is stale - run `python3 tools/build.py` to rebuild.")
        diff = list(difflib.unified_diff(
            current.splitlines(), html.splitlines(),
            fromfile="index.html (committed)", tofile="index.html (fresh build)", lineterm=""))
        if diff:
            print("First differences:")
            print("\n".join(diff[:30]))
            if len(diff) > 30:
                print(f"... ({len(diff) - 30} more diff lines)")
        return 1
    INDEX.write_text(html, encoding="utf-8")
    print("index.html written:", len(html), "chars")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
