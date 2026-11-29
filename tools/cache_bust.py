#!/usr/bin/env python3
"""Stamp the project's own scripts and stylesheets with a deploy version.

Usage: python3 tools/cache_bust.py <version>

Rewrites every local, project-owned <script src="...js"> and
<link href="...css"> in index.html, preview-3d.html and
workbench/index.html to carry ?v=<version> (the first 7 chars of the
deploy commit's SHA). A browser treats js/preview-3d.js?v=abc1234 as a
different URL from js/preview-3d.js, so a push can never serve a stale
cached script against new HTML.

Why this exists: on 2026-11-29 the live preview loaded the new HTML
but a cached old preview-3d.js (inside GitHub Pages' 10-minute
Cache-Control window) — the old script crashed on the removed
#timeRange before the first frame, leaving a black sky, an empty
timeline and dead controls. The stats line still filled in, because
that runs before the crash.

The rewrite happens in the CI checkout only (the Pages workflow runs
this after every check, before the artifact upload) — the repo files
stay clean, with plain src="js/..." references. Vendored files
(vendor/three, vendor/leaflet) and external URLs (Google Fonts) never
change, so they are left alone. Re-running on an already-stamped file
replaces the old version instead of stacking one.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["index.html", "preview-3d.html", "workbench/index.html"]

SCRIPT_RE = re.compile(r'(<script[^>]*\bsrc=")([^"]+\.js)(\?v=[0-9a-f]+)?(")')
LINK_RE = re.compile(r'(<link[^>]*\bhref=")([^"]+\.css)(\?v=[0-9a-f]+)?(")')


def is_project_owned(url: str) -> bool:
    """Only the generated js/ files and the two project stylesheets."""
    return (
        url.startswith("js/")
        or url.startswith("../js/")
        or url in ("style.css", "workbench/style.css")
    )


def stamp(text: str, version: str) -> str:
    def repl(m: re.Match) -> str:
        url = m.group(2)
        if not is_project_owned(url):
            return m.group(0)
        return m.group(1) + url + "?v=" + version + m.group(4)

    out = SCRIPT_RE.sub(repl, text)
    return LINK_RE.sub(repl, out)


def main(argv: list[str]) -> int:
    if len(argv) != 2 or not re.fullmatch(r"[0-9a-f]{7,40}", argv[1]):
        print("usage: cache_bust.py <version-sha>", file=sys.stderr)
        return 2
    version = argv[1][:7]
    total = 0
    for rel in PAGES:
        path = ROOT / rel
        text = path.read_text(encoding="utf-8")
        stamped = stamp(text, version)
        count = stamped.count("?v=" + version)
        print(f"{rel}: stamped {count}")
        if count == 0:
            print(f"cache_bust: no references stamped in {rel}", file=sys.stderr)
            return 1
        path.write_text(stamped, encoding="utf-8")
        total += count
    print(f"stamped {total} references with ?v={version}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
