/* WhenWhere drone light shows — formation geometry.
   The pure geometry behind the Formation Studio: the shapes, the word
   renderer, and the helpers, bound to a canvas of W x H by the
   createGeometry factory. No DOM reads except the offscreen canvases
   glyphSkeleton/wordPoints use to rasterise text. The drone page and
   the workbench both load this file; neither duplicates the math.
   Loaded before studio.ts (see index.html); studio.ts calls
   WhenWhereGeometry.create(W, H) once and aliases the functions it
   uses. The geometry tests and the Readability Lab read the bound
   instance back through window.WHENWHERE.geometry / .tuning. */
/**
 * Creates the geometry bound to a canvas of W x H. The formation
 * functions place drones relative to W/H (hearts at W*.42, the finale
 * at W/2, H/2, words fit to W-40), so a different canvas size gets a
 * different instance — the drone page passes 900x732, the workbench
 * passes its own canvas. heartPair colours each point from the
 * palettes (left heart from palettes.heart, right from palettes.rings),
 * so the palettes travel in too. The returned object is the full set
 * the page needs: the formation functions for its SHAPES registry, the
 * word renderer, the pure helpers the tests exercise, and TUNING.
 */
var WhenWhereGeometry = (function () {
    function createGeometry(W, H, palettes) {
        /* ---- Even drone placement (2026-11-12): the old raster + stride
           thinning picked dots in row-major order, so one side of a shape
           could end up denser than the other and dots wobbled off the
           outline. Outline shapes are now placed evenly along their true
           contour by arc length; words are drawn one character at a time
           as single-line skeletons - each glyph is rastered, thinned to
           its stroke centerline, and the drones sit on that line one
           wide, so identical glyphs get identical dots. The hearts
           interlock in depth: every crossing along one heart's outline
           is found and the under-heart alternates at each crossing — not
           by cutting gaps out of the outline (that broke the hearts)
           but by pushing the under-heart's drones back at the crossing,
           so both outlines stay complete and the weave reads in the
           sky. */
        /**
         * One cubic Bezier segment, sampled at n points.
         */
        function cubic(p0, p1, p2, p3, n) {
            var pts = [];
            for (var i = 0; i <= n; i++) {
                var t = i / n, u = 1 - t;
                pts.push({ x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
                    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y });
            }
            return pts;
        }
        /** Resample a contour to exactly n points, evenly spaced by arc length. */
        function resample(pts, n) {
            var L = [0];
            for (var i = 1; i < pts.length; i++)
                L.push(L[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
            var total = L[L.length - 1];
            if (!total || n <= 0)
                return [];
            var out = [], j = 0;
            for (var k = 0; k < n; k++) {
                var d = total * k / n;
                while (j < L.length - 2 && L[j + 1] < d)
                    j++;
                var seg = (L[j + 1] - L[j]) || 1, f = (d - L[j]) / seg;
                out.push({ x: pts[j].x + (pts[j + 1].x - pts[j].x) * f, y: pts[j].y + (pts[j + 1].y - pts[j].y) * f });
            }
            return out;
        }
        /**
         * Points around a circle (squashed vertically when squash < 1).
         */
        function circlePts(cx, cy, r, n, squash) {
            var pts = [];
            for (var i = 0; i < n; i++) {
                var a = i / n * Math.PI * 2 - Math.PI / 2;
                pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * (squash || 1) });
            }
            return pts;
        }
        /**
         * A dense heart outline (the raw contour heartPair thins down).
         */
        function heartDense(cx, cy, s) {
            var tip = { x: cx, y: cy + s * .85 };
            var dense = cubic(tip, { x: cx - s * 1.5, y: cy - s * .1 }, { x: cx - s * .75, y: cy - s * 1.15 }, { x: cx, y: cy - s * .35 }, 48);
            dense = dense.concat(cubic({ x: cx, y: cy - s * .35 }, { x: cx + s * .75, y: cy - s * 1.15 }, { x: cx + s * 1.5, y: cy - s * .1 }, tip, 48).slice(1));
            return dense;
        }
        /**
         * Length of one run (polyline) in px.
         */
        function runLen(r) { var L = 0; for (var i = 1; i < r.length; i++)
            L += Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y); return L; }
        /** Resample without interpolating across a break: split the contour into runs, share dots by run length. */
        function resampleRuns(pts, n) {
            var runs = [[]];
            for (var i = 0; i < pts.length; i++) {
                if (i && Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) > 25)
                    runs.push([]);
                runs[runs.length - 1].push(pts[i]);
            }
            runs = runs.filter(function (r) { return r.length > 1; });
            if (!runs.length)
                return resample(pts, n);
            var lens = runs.map(runLen), total = lens.reduce(function (a, b) { return a + b; }, 0);
            if (!total)
                return resample(pts, n);
            var shares = lens.map(function (L) { return Math.max(1, Math.floor(n * L / total)); });
            var sum = shares.reduce(function (a, b) { return a + b; }, 0);
            var order = lens.map(function (L, i) { return i; }).sort(function (a, b) { return lens[b] - lens[a]; });
            var k = 0, guard = 0;
            while (sum < n && guard++ < 100) {
                shares[order[k % order.length]]++;
                sum++;
                k++;
            }
            while (sum > n && guard++ < 100) {
                var idx = order[k % order.length];
                if (shares[idx] > 1) {
                    shares[idx]--;
                    sum--;
                }
                k++;
            }
            var out = [];
            runs.forEach(function (r, i) { out = out.concat(resample(r, shares[i])); });
            return out;
        }
        /** Two interlocking hearts, side by side at the same height. */
        function heartPair(n) {
            var s = 100;
            // Side by side at the same height, upright: that gives TWO
            // crossings (top and bottom of the overlap), and the weave
            // alternates in depth — left behind at the top, in front at
            // the bottom, right the opposite — so they read as linked,
            // like two chain links, with both outlines complete. The old
            // diagonal (left up, right down, tilted in) gave only ONE
            // crossing, so there was nothing to alternate and the hearts
            // just touched instead of interlocking.
            var cA = { x: W * .42, y: H * .5 }, cB = { x: W * .58, y: H * .5 };
            var dA = heartDense(cA.x, cA.y, s);
            var dB = heartDense(cB.x, cB.y, s);
            function nearest(p, arr) { var m = Infinity; for (var i = 0; i < arr.length; i++) {
                var d = (p.x - arr[i].x) * (p.x - arr[i].x) + (p.y - arr[i].y) * (p.y - arr[i].y);
                if (d < m)
                    m = d;
            } return Math.sqrt(m); }
            function centroid(list) { if (!list.length)
                return null; var sx = 0, sy = 0; list.forEach(function (p) { sx += p.x; sy += p.y; }); return { x: sx / list.length, y: sy / list.length }; }
            // crossings, in order along dA: consecutive dA points near dB form one cluster
            var candIdx = [];
            dA.forEach(function (p, i) { if (nearest(p, dB) < 12)
                candIdx.push(i); });
            var clusters = [];
            candIdx.forEach(function (i) { var last = clusters[clusters.length - 1]; if (last && i - last[last.length - 1] <= 8)
                last.push(i);
            else
                clusters.push([i]); });
            var crossings = clusters.map(function (idxs) { return centroid(idxs.map(function (i) { return dA[i]; })); }).filter(function (c) { return c !== null; });
            // merge crossings closer than 40px (one crossing split by sparse candidates, or wrapping the tip)
            for (var m = 0; m < crossings.length - 1; m++) {
                if (Math.hypot(crossings[m + 1].x - crossings[m].x, crossings[m + 1].y - crossings[m].y) < 40) {
                    crossings[m] = { x: (crossings[m].x + crossings[m + 1].x) / 2, y: (crossings[m].y + crossings[m + 1].y) / 2 };
                    crossings.splice(m + 1, 1);
                    m--;
                }
            }
            // The weave is in depth now, not gaps: each heart's outline
            // stays complete — no drone is ever cut out — and at each
            // crossing one heart passes in front of the other. The depth is
            // a smooth cosine along the outline, +/-DEPTH_PX at the
            // crossings and 0 midway along each arc, so from the front each
            // heart still reads as a flat heart and only the crossings step
            // forward/back: left behind at the top crossing, in front at the
            // bottom, right the opposite. d is in canvas px, positive
            // toward the audience; skyc maps it to skyX = -d * scale
            // (about 2m each way at the 3m spacing). With anything other
            // than exactly two crossings there is nothing to alternate
            // around, so the hearts stay flat (d = 0) and just overlap.
            var DEPTH_PX = s * 0.1;
            function depthProfile(dense, flip) {
                var depths = dense.map(function () { return 0; });
                if (crossings.length !== 2)
                    return depths;
                var top = crossings[0].y <= crossings[1].y ? crossings[0] : crossings[1];
                var bot = crossings[0].y <= crossings[1].y ? crossings[1] : crossings[0];
                var cum = [0];
                for (var i = 1; i < dense.length; i++)
                    cum.push(cum[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y));
                var total = cum[cum.length - 1] || 1;
                function nearestIdx(p) { var bi = 0, bd = Infinity; for (var j = 0; j < dense.length; j++) {
                    var dd = (dense[j].x - p.x) * (dense[j].x - p.x) + (dense[j].y - p.y) * (dense[j].y - p.y);
                    if (dd < bd) {
                        bd = dd;
                        bi = j;
                    }
                } return bi; }
                var sTop = cum[nearestIdx(top)] / total;
                var sBot = cum[nearestIdx(bot)] / total;
                var fwdLen = (sBot - sTop + 1) % 1 || 1;
                var backLen = 1 - fwdLen;
                for (var k = 0; k < dense.length; k++) {
                    var fwd = (cum[k] / total - sTop + 1) % 1;
                    var d;
                    if (fwd <= fwdLen)
                        d = -DEPTH_PX * Math.cos(Math.PI * fwd / fwdLen);
                    else
                        d = DEPTH_PX * Math.cos(Math.PI * (fwd - fwdLen) / backLen);
                    depths[k] = flip ? -d : d;
                }
                return depths;
            }
            // Resample the full outline (no breaks), carrying each point's
            // depth from its nearest dense-contour point.
            function withDepth(dense, prof, count) {
                var pts = resample(dense, count);
                pts.forEach(function (p) {
                    var bi = 0, bd = Infinity;
                    for (var j = 0; j < dense.length; j++) {
                        var dd = (dense[j].x - p.x) * (dense[j].x - p.x) + (dense[j].y - p.y) * (dense[j].y - p.y);
                        if (dd < bd) {
                            bd = dd;
                            bi = j;
                        }
                    }
                    p.d = prof[bi];
                });
                return pts;
            }
            var h = Math.floor(n / 2);
            var left = withDepth(dA, depthProfile(dA, false), h), right = withDepth(dB, depthProfile(dB, true), n - h);
            left.forEach(function (p, i) { p.c = palettes.heart[i % palettes.heart.length]; });
            right.forEach(function (p, i) { p.c = palettes.rings[i % palettes.rings.length]; });
            return left.concat(right);
        }
        /**
         * The champagne-glass formation (bowl + stem + base).
         */
        function glassPts(n) {
            var P = function (x, y) { return { x: W * x, y: H * y }; };
            var dense = [P(.40, .10), P(.60, .10)];
            dense = dense.concat(cubic(P(.60, .10), P(.60, .34), P(.55, .44), P(.52, .47), 32).slice(1));
            dense = dense.concat([P(.52, .78), P(.60, .78), P(.60, .86), P(.40, .86), P(.40, .78), P(.48, .78), P(.48, .47)]);
            dense = dense.concat(cubic(P(.48, .47), P(.45, .44), P(.40, .34), P(.40, .10), 32).slice(1));
            return resample(dense, n);
        }
        /**
         * The starburst formation (12-point star).
         */
        function starPts(n) {
            var cx = W / 2, cy = H / 2, verts = [];
            for (var k = 0; k < 12; k++) {
                var a = k * Math.PI / 6 - Math.PI / 2;
                verts.push({ x: cx + Math.cos(a) * 165, y: cy + Math.sin(a) * 165 * .82 });
                var a2 = a + Math.PI / 12;
                verts.push({ x: cx + Math.cos(a2) * 95, y: cy + Math.sin(a2) * 95 * .82 });
            }
            verts.push(verts[0]);
            return resample(verts, n);
        }
        /**
         * The wedding-rings formation (two interlocked rings + gem).
         */
        function ringsPts(n) {
            var per = Math.floor((n - 12) / 2);
            var pts = circlePts(W * .42, H * .52, 105, per).concat(circlePts(W * .58, H * .52, 105, n - 12 - per));
            var gx = W * .58, gy = H * .52 - 105 - 30;
            var gem = [{ x: gx, y: gy - 30 }, { x: gx + 26, y: gy }, { x: gx, y: gy + 30 }, { x: gx - 26, y: gy }, { x: gx, y: gy - 30 }];
            return pts.concat(resample(gem, 12));
        }
        /**
         * The grand-finale formation (outer ring, mid ring, core, rays).
         */
        function finalePts(n) {
            var cx = W / 2, cy = H / 2;
            // Split n across the four parts so the spokes read, not the
            // rings: the rays take half the fleet (120 of the 240-drone
            // original, 7-8 per ray), the rings share the rest (outer 72,
            // mid 41, core 7). The old split (95 + 65 + 8 + 72) put 120
            // drones on the two rings and only 54 on the rays, 4-5 per ray,
            // so it read as a ship's steering wheel. The remainder goes to
            // the rays so the total is exactly n — spread evenly around the
            // wheel, so the long spokes alternate with the short ones
            // instead of all landing on one half (at 180 drones the 6
            // spares used to go to the first six spokes, and the top-right
            // half of the wheel came out a step longer than the bottom-left).
            var outer = Math.round(n * 72 / 240), mid = Math.round(n * 41 / 240), core = Math.round(n * 7 / 240);
            var rays = n - outer - mid - core;
            var pts = circlePts(cx, cy, 175, outer).concat(circlePts(cx, cy, 118, mid));
            pts = pts.concat(circlePts(cx, cy, 15, core));
            var perRay = Math.floor(rays / 12), extra = rays - perRay * 12;
            for (var k = 0; k < 12; k++) {
                var a = k * Math.PI / 6 - Math.PI / 2;
                var count = perRay + ((k * extra) % 12 < extra ? 1 : 0);
                for (var j = 0; j < count; j++) {
                    var r = 95 + j * 22;
                    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
                }
            }
            return pts;
        }
        /**
         * The Christmas-tree formation: three stacked tiers, a trunk, and
         * a gold star on top. The body is one closed zigzag outline (the
         * trunk is a notch cut into the bottom edge), resampled to n-10;
         * the star is a fixed 10-drone outline, like the rings' gem.
         * Colours are baked per point (p.c): green tiers with a gold,
         * red or white ornament every ninth dot, gold star — the same
         * rule as the hearts, so a palette override still wins.
         */
        function treePts(n) {
            var GREENS = ['#2fae5f', '#37c978', '#1f8f4d'];
            var ORNAMENTS = ['#ffd166', '#ff5a5a', '#ffffff'];
            // Star topper: a 5-point star centred over the apex.
            var sx = W / 2, sy = 95, star = [];
            for (var k = 0; k < 5; k++) {
                var a = k * Math.PI * 2 / 5 - Math.PI / 2;
                star.push({ x: sx + Math.cos(a) * 30, y: sy + Math.sin(a) * 30 });
                var a2 = a + Math.PI / 5;
                star.push({ x: sx + Math.cos(a2) * 12, y: sy + Math.sin(a2) * 12 });
            }
            star.push(star[0]);
            var starPts = resample(star, 10);
            starPts.forEach(function (p) { p.c = '#ffd166'; });
            // Body: clockwise from the apex, down the right side (each tier
            // steps in on its underside, further in than the next tier
            // steps out, so the tiers read as shelves, not one triangle),
            // the trunk notch in the bottom edge, then up the mirrored
            // left side. The first version stepped in only ~40px while
            // each tier grew ~45px, so the silhouette came out a plain
            // triangle with a cup for a trunk.
            var body = [
                { x: 450, y: 130 }, { x: 540, y: 260 }, { x: 480, y: 260 },
                { x: 590, y: 390 }, { x: 520, y: 390 }, { x: 635, y: 520 },
                { x: 490, y: 520 }, { x: 490, y: 610 }, { x: 410, y: 610 },
                { x: 410, y: 520 }, { x: 265, y: 520 }, { x: 380, y: 390 },
                { x: 310, y: 390 }, { x: 420, y: 260 }, { x: 360, y: 260 },
                { x: 450, y: 130 }
            ];
            var bodyPts = resample(body, Math.max(1, n - 10));
            bodyPts.forEach(function (p, i) {
                p.c = (i % 9 === 4) ? ORNAMENTS[Math.floor(i / 9) % ORNAMENTS.length] : GREENS[i % GREENS.length];
            });
            return starPts.concat(bodyPts);
        }
        /**
         * The garland tree: the plain Christmas tree (treePts(70), star
         * and ornaments included) plus warm-white light strings draped
         * from its three tier ledges — a second tree version to demo
         * alongside the plain one. Each swag is a shallow parabola
         * hanging a fixed drop below its ledge (so its end dots stay
         * clear of the outline points on the ledge) with a sag on top,
         * inset 15px from the ledge corners so it never touches them.
         * Counts share by swag length (the snowflake pattern), points sit
         * at segment midpoints. Colours are warm white / gold / white.
         */
        function garlandTreePts(n) {
            if (n <= 70)
                return treePts(n);
            var tree = treePts(70);
            var GARLAND = ['#fff3c4', '#ffd166', '#ffffff'];
            var DROP = 14, SAG = 14, INSET = 15;
            var swags = [
                { y: 260, x1: 360 + INSET, x2: 540 - INSET, sag: SAG },
                { y: 390, x1: 310 + INSET, x2: 590 - INSET, sag: SAG + 2 },
                { y: 520, x1: 265 + INSET, x2: 635 - INSET, sag: SAG + 4 }
            ];
            var total = swags.reduce(function (s, g) { return s + (g.x2 - g.x1); }, 0);
            var want = n - 70;
            var counts = swags.map(function (g) { return Math.max(2, Math.round(want * (g.x2 - g.x1) / total)); });
            var sum = counts.reduce(function (s, c) { return s + c; }, 0);
            var order = swags.map(function (g, i) { return i; }).sort(function (a, b) { return (swags[b].x2 - swags[b].x1) - (swags[a].x2 - swags[a].x1); });
            var i = 0, guard = 0;
            while (sum < want && guard++ < 200) {
                counts[order[i % order.length]]++;
                sum++;
                i++;
            }
            while (sum > want && guard++ < 200) {
                var idx = order[i % order.length];
                if (counts[idx] > 2) {
                    counts[idx]--;
                    sum--;
                }
                i++;
            }
            var garland = [];
            swags.forEach(function (g, gi) {
                for (var j = 0; j < counts[gi]; j++) {
                    var t = (j + 0.5) / counts[gi];
                    var p = {
                        x: g.x1 + t * (g.x2 - g.x1),
                        y: g.y + DROP + g.sag * 4 * t * (1 - t)
                    };
                    p.c = GARLAND[(garland.length) % GARLAND.length];
                    garland.push(p);
                }
            });
            // The swags cross the tier slants near their ends, so a garland
            // dot can land within a few px of an outline dot on a slant
            // (measured 3.28px on the middle swag). Nudge a colliding dot
            // straight down — further onto the tree face, still reading as
            // a draped light — until it clears 10px from every tree dot.
            // The tree itself is never moved: it stays exactly treePts(70).
            garland.forEach(function (p) {
                var tries = 0;
                var tooClose = function () {
                    for (var k = 0; k < tree.length; k++) {
                        var dx = p.x - tree[k].x, dy = p.y - tree[k].y;
                        if (dx * dx + dy * dy < 100)
                            return true;
                    }
                    return false;
                };
                while (tooClose() && tries++ < 5)
                    p.y += 4;
            });
            return tree.concat(garland);
        }
        /**
         * The snowflake formation: six arms, each a stem with three pairs
         * of side branches (60 degrees off the stem, pointing outward).
         * Built as explicit segments with counts shared by length (the
         * finale's pattern) and points placed at segment midpoints, so no
         * drone ever lands on a shared endpoint — the first version
         * sampled the segments densely and let resampleRuns thin them,
         * which collapsed every short branch to its base point on the
         * stem (closest pair 0m, picture 472m wide at 100 drones).
         */
        function snowflakePts(n) {
            var cx = W / 2, cy = H / 2, ARM = 200, BRANCH = 48;
            var segs = [];
            for (var k = 0; k < 6; k++) {
                var a = k * Math.PI / 3 - Math.PI / 2;
                var dx = Math.cos(a), dy = Math.sin(a);
                segs.push({ x1: cx, y1: cy, x2: cx + dx * ARM, y2: cy + dy * ARM, len: ARM });
                [0.4, 0.6, 0.8].forEach(function (t) {
                    var bx = cx + dx * ARM * t, by = cy + dy * ARM * t;
                    [1, -1].forEach(function (s) {
                        var ba = a + s * Math.PI / 3;
                        segs.push({ x1: bx, y1: by, x2: bx + Math.cos(ba) * BRANCH, y2: by + Math.sin(ba) * BRANCH, len: BRANCH });
                    });
                });
            }
            var total = segs.reduce(function (s, g) { return s + g.len; }, 0);
            var counts = segs.map(function (g) { return Math.max(2, Math.round(n * g.len / total)); });
            var sum = counts.reduce(function (s, c) { return s + c; }, 0);
            var order = segs.map(function (g, i) { return i; }).sort(function (a, b) { return segs[b].len - segs[a].len; });
            var i = 0, guard = 0;
            while (sum < n && guard++ < 200) {
                counts[order[i % order.length]]++;
                sum++;
                i++;
            }
            while (sum > n && guard++ < 200) {
                var idx = order[i % order.length];
                if (counts[idx] > 2) {
                    counts[idx]--;
                    sum--;
                }
                i++;
            }
            var pts = [];
            segs.forEach(function (g, gi) {
                for (var j = 0; j < counts[gi]; j++) {
                    var t = (j + 0.5) / counts[gi];
                    pts.push({ x: g.x1 + (g.x2 - g.x1) * t, y: g.y1 + (g.y2 - g.y1) * t });
                }
            });
            return pts;
        }
        /**
         * The bead-pattern snowflake: the "Simple Snowflake" 23x23 Perler
         * pattern from mybeadpattern.com (CC0 1.0 — the pattern page's
         * license block dedicates the original pattern, its square-grid
         * data, chart images and previews to the public domain, including
         * commercial use). 95 beads: 94 blue plus one white centre bead.
         * The pattern is fixed, so n is ignored — the function always
         * returns the 95 bead points. Beads sit on a 22px pitch, centred
         * on the canvas, so the picture is 15 beads wide by 19 tall.
         */
        var BEADFLAKE_GRID = [
            '.......................',
            '.......................',
            '...........B...........',
            '...........B...........',
            '.........BBBBB.........',
            '..........BBB..........',
            '.....BB....B....BB.....',
            '....BBB....B....BBB....',
            '.....BBB...B...BBB.....',
            '....BB.BB..B..BB.BB....',
            '........BBBBBBB........',
            '.........BBWBB.........',
            '........BBBBBBB........',
            '....BB.BB..B..BB.BB....',
            '.....BBB...B...BBB.....',
            '....BBB....B....BBB....',
            '.....BB....B....BB.....',
            '..........BBB..........',
            '.........BBBBB.........',
            '...........B...........',
            '...........B...........',
            '.......................',
            '.......................'
        ];
        function beadSnowflakePts(n) {
            var pts = [];
            BEADFLAKE_GRID.forEach(function (row, r) {
                for (var c = 0; c < row.length; c++) {
                    var ch = row.charAt(c);
                    if (ch === '.')
                        continue;
                    pts.push({ x: W / 2 + (c - 11) * 22, y: H / 2 + (r - 11) * 22, c: ch === 'W' ? '#ffffff' : '#4a9ccf' });
                }
            });
            return pts;
        }
        /**
         * Thins a point cloud to exactly target points, spread evenly:
         * one point per grid cell, then farthest-point top-up.
         */
        function thinUniform(pts, target) {
            if (pts.length <= target)
                return pts.slice();
            var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, i, p;
            for (i = 0; i < pts.length; i++) {
                p = pts[i];
                if (p.x < minX)
                    minX = p.x;
                if (p.x > maxX)
                    maxX = p.x;
                if (p.y < minY)
                    minY = p.y;
                if (p.y > maxY)
                    maxY = p.y;
            }
            var w = Math.max(1, maxX - minX + 1), h = Math.max(1, maxY - minY + 1);
            var cols = Math.max(1, Math.round(Math.sqrt(target * w / h)));
            var rows = Math.max(1, Math.round(target / cols));
            var cw = w / cols, ch = h / rows, cells = {};
            for (i = 0; i < pts.length; i++) {
                p = pts[i];
                var cx = Math.min(cols - 1, Math.floor((p.x - minX) / cw));
                var cy = Math.min(rows - 1, Math.floor((p.y - minY) / ch));
                var k = cy * cols + cx, ccx = minX + (cx + .5) * cw, ccy = minY + (cy + .5) * ch;
                var d = (p.x - ccx) * (p.x - ccx) + (p.y - ccy) * (p.y - ccy);
                if (!cells[k] || d < cells[k].d)
                    cells[k] = { p: p, d: d };
            }
            var out = [];
            for (var key in cells)
                out.push(cells[key].p);
            while (out.length < target) {
                var best = null, bestD = -1;
                for (i = 0; i < pts.length; i++) {
                    p = pts[i];
                    if (out.indexOf(p) >= 0)
                        continue;
                    var m = Infinity;
                    for (var j = 0; j < out.length; j++) {
                        var dd = (p.x - out[j].x) * (p.x - out[j].x) + (p.y - out[j].y) * (p.y - out[j].y);
                        if (dd < m)
                            m = dd;
                    }
                    if (m > bestD) {
                        bestD = m;
                        best = p;
                    }
                }
                if (!best)
                    break;
                out.push(best);
            }
            return out.slice(0, target);
        }
        // Thins a binary grid to its 1px-wide skeleton (Zhang-Suen
        // thinning). The grid is an array of rows of 0/1 and is modified
        // in place. wordPoints thins each glyph's raster to its stroke
        // centerline, so the drones trace the letter one drone wide
        // instead of filling the stroke - a bright light stands on its
        // own and needs no 3-4 drones lumped together for bold text.
        /**
         * Thins a binary grid to its 1px-wide skeleton (Zhang-Suen
         * thinning). The grid is an array of rows of 0/1 and is modified
         * in place; wordPoints thins each glyph's raster to its stroke
         * centerline, so the drones trace the letter one drone wide.
         */
        function skeletonize(grid) {
            var rows = grid.length, cols = grid[0].length;
            function neighbors(r, c) {
                return [grid[r - 1][c], grid[r - 1][c + 1], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c], grid[r + 1][c - 1], grid[r][c - 1], grid[r - 1][c - 1]];
            }
            function transitions(n) {
                var count = 0;
                for (var i = 0; i < 8; i++)
                    if (n[i] === 0 && n[(i + 1) % 8] === 1)
                        count++;
                return count;
            }
            var changed = true;
            while (changed) {
                changed = false;
                for (var step = 0; step < 2; step++) {
                    var toDelete = [];
                    for (var r = 1; r < rows - 1; r++) {
                        for (var c = 1; c < cols - 1; c++) {
                            if (!grid[r][c])
                                continue;
                            var n = neighbors(r, c);
                            var b = n.reduce(function (a, v) { return a + v; }, 0);
                            if (b < 2 || b > 6)
                                continue;
                            if (transitions(n) !== 1)
                                continue;
                            if (step === 0) {
                                if (n[0] * n[2] * n[4] !== 0)
                                    continue;
                                if (n[2] * n[4] * n[6] !== 0)
                                    continue;
                            }
                            else {
                                if (n[0] * n[2] * n[6] !== 0)
                                    continue;
                                if (n[0] * n[4] * n[6] !== 0)
                                    continue;
                            }
                            toDelete.push([r, c]);
                        }
                    }
                    if (toDelete.length) {
                        changed = true;
                        toDelete.forEach(function (q) { grid[q[0]][q[1]] = 0; });
                    }
                }
            }
            return grid;
        }
        // Tunable word-pipeline settings. wordPoints reads these live,
        // and they are exposed as window.WHENWHERE.tuning for the
        // readability lab (tools/readability-lab.html) — the lab changes
        // them without reloading and the page re-renders. Defaults are
        // the shipped values; nothing else reads them.
        var TUNING = {
            font: 'Marcellus, Georgia, serif', weight: 700,
            size: 190, sizeMin: 60, maxW: W - 40,
            perGlyph: 25, targetMin: 50, targetMax: 100,
            // Dots closer than minGap merge into one smear: 2.5x the 4.2px
            // drone radius used in draw(). separatePoints enforces it.
            minGap: 10.5,
            // Raster sampling step, in px: the glyph is sampled into a
            // binary grid every sampleStep px, then thinned to its stroke
            // centerline. Smaller step = finer skeleton and straighter
            // diagonals, at ~4x the grid per halving (2px costs ~2ms more
            // per keystroke than the original 4px).
            sampleStep: 2,
            // Raster alpha threshold: a grid cell is ink when the glyph
            // pixel's alpha is above this (0-255).
            threshold: 110
        };
        // Splits a dot budget across glyphs in proportion to their stroke
        // lengths (skeleton pixel counts), so a wide letter gets more
        // drones than a narrow one and the density stays even across the
        // word. Returns shares that sum exactly to total: a glyph with
        // any stroke gets at least 1 dot (it never silently vanishes),
        // a glyph with no stroke gets 0, and the leftover from rounding
        // goes to the largest remainders.
        /**
         * Splits a dot budget across glyphs in proportion to their stroke
         * lengths. Every glyph with any stroke gets at least 1; the
         * leftover goes to the largest remainders.
         */
        function allocateCounts(lengths, total) {
            var sum = 0, i;
            for (i = 0; i < lengths.length; i++)
                sum += lengths[i];
            if (sum <= 0 || total <= 0)
                return lengths.map(function () { return 0; });
            var shares = lengths.map(function (L) {
                return L > 0 ? Math.max(1, Math.floor(total * L / sum)) : 0;
            });
            var have = shares.reduce(function (a, b) { return a + b; }, 0);
            var order = lengths.map(function (L, idx) { return idx; }).sort(function (a, b) {
                var ra = total * lengths[a] / sum - Math.floor(total * lengths[a] / sum);
                var rb = total * lengths[b] / sum - Math.floor(total * lengths[b] / sum);
                return rb - ra;
            });
            var k = 0;
            while (have < total) {
                shares[order[k % order.length]]++;
                have++;
                k++;
            }
            // The min-1 rule can overshoot a small budget — take back from
            // the largest shares, never below 1. (For real inputs the
            // budget is 50-100 across at most 9 glyphs, so there is always
            // room; the loop still terminates if every share is already 1.)
            var big = lengths.map(function (L, idx) { return idx; }).sort(function (a, b) { return shares[b] - shares[a]; });
            while (have > total) {
                var took = false;
                for (var j = 0; j < big.length; j++) {
                    if (shares[big[j]] > 1) {
                        shares[big[j]]--;
                        have--;
                        took = true;
                        if (have <= total)
                            break;
                    }
                }
                if (!took)
                    break;
            }
            return shares;
        }
        // Pushes apart dots closer than minDist so they never overlap.
        // Pairwise repulsion, repeated until a pass moves nothing (a
        // push can shove a dot toward a third one, so one pass is not
        // enough in a dense cluster); dots on a straight stroke stay on
        // it, since the push runs along their connecting vector.
        // Mutates the array in place (like skeletonize mutates its grid)
        // and returns it.
        /**
         * Pushes points apart (pairwise repulsion, up to 20 passes) so no
         * two are closer than minDist. Mutates in place.
         */
        function separatePoints(pts, minDist) {
            for (var pass = 0; pass < 20; pass++) {
                var moved = false;
                for (var i = 0; i < pts.length; i++) {
                    for (var j = i + 1; j < pts.length; j++) {
                        var dx = pts[j].x - pts[i].x, dy = pts[j].y - pts[i].y;
                        var d2 = dx * dx + dy * dy;
                        if (d2 >= minDist * minDist || d2 === 0)
                            continue;
                        var d = Math.sqrt(d2), push = (minDist - d) / 2;
                        var ux = dx / d, uy = dy / d;
                        pts[i].x -= ux * push;
                        pts[i].y -= uy * push;
                        pts[j].x += ux * push;
                        pts[j].y += uy * push;
                        moved = true;
                    }
                }
                if (!moved)
                    break;
            }
            return pts;
        }
        // One character at a time, each rastered on a tight canvas just big
        // enough for the glyph (not the full 900x732 stage): wordPoints runs
        // on every keystroke, and a full-stage canvas per character was ~2MB
        // of allocation per keystroke for a 4-letter word. The glyph is drawn
        // centered, so points translate back by the same offset.
        // Rasterize + skeletonize one glyph at the given size; returns
        // { cp, tw, th } in the glyph's own canvas coords. wordPoints
        // calls this per glyph; the readability lab calls it directly to
        // render any letter at any count.
        /**
         * Rasterises one glyph and thins it to its stroke centerline.
         */
        function glyphSkeleton(ch, size) {
            var mc2 = document.createElement('canvas').getContext('2d');
            mc2.font = TUNING.weight + ' ' + size + 'px ' + TUNING.font;
            var tw = Math.ceil(mc2.measureText(ch).width) + 16, th = Math.ceil(size * 1.5);
            var off = document.createElement('canvas');
            off.width = tw;
            off.height = th;
            var o = off.getContext('2d');
            o.font = TUNING.weight + ' ' + size + 'px ' + TUNING.font;
            o.textAlign = 'center';
            o.textBaseline = 'middle';
            o.fillStyle = '#fff';
            o.fillText(ch, tw / 2, th / 2 + 6);
            var img = null;
            try {
                img = o.getImageData(0, 0, tw, th).data;
            }
            catch (e) {
                img = null;
            }
            var cp = [];
            if (img) {
                // Binary grid at the sampling step, with a zero border
                // (the glyph is centered with padding, so the outer ring is
                // empty and the thinning has a border to stop at).
                var step = TUNING.sampleStep;
                var gw = Math.floor((tw - step) / step) + 1, gh = Math.floor((th - step) / step) + 1;
                var grid = [];
                for (var gy = 0; gy < gh + 2; gy++)
                    grid.push(new Array(gw + 2).fill(0));
                for (var y = step; y < th; y += step)
                    for (var xx = step; xx < tw; xx += step) {
                        if (img[(Math.floor(y) * tw + Math.floor(xx)) * 4 + 3] > TUNING.threshold)
                            grid[Math.floor((y - step) / step) + 1][Math.floor((xx - step) / step) + 1] = 1;
                    }
                skeletonize(grid);
                for (var sy = 1; sy < gh + 1; sy++)
                    for (var sx = 1; sx < gw + 1; sx++) {
                        if (grid[sy][sx])
                            cp.push({ x: (sx - 1) * step + step, y: (sy - 1) * step + step });
                    }
            }
            return { cp: cp, tw: tw, th: th };
        }
        /** Points for a word, rastered one character at a time on tight per-glyph canvases and thinned to the stroke centerline, plus the actual drone count per glyph. */
        function wordPointsDetailed(text) {
            var chars = text.replace(/\s/g, '').split('');
            if (!chars.length)
                return { points: [], glyphs: [] };
            var target = Math.max(TUNING.targetMin, Math.min(TUNING.targetMax, chars.length * TUNING.perGlyph));
            var mc = document.createElement('canvas').getContext('2d');
            // Layout items: one per character of the original text, so a
            // space keeps its place as a gap instead of vanishing (it takes
            // no drones). Measure at 190px, then shrink the type until the
            // whole phrase fits the stage — short words stay big, long words
            // shrink instead of running off the edges.
            var MAXW = TUNING.maxW;
            var size = TUNING.size;
            var items = [];
            var gap = 0;
            var totalW = 0;
            function measure() {
                mc.font = TUNING.weight + ' ' + size + 'px ' + TUNING.font;
                gap = size * .18;
                var spaceW = mc.measureText(' ').width;
                items = text.split('').map(function (c) {
                    return /\s/.test(c) ? { space: true, w: spaceW } : { c: c, w: mc.measureText(c).width };
                });
                totalW = items.reduce(function (a, it) { return a + it.w; }, 0) + gap * (items.length - 1);
            }
            measure();
            while (totalW > MAXW && size > TUNING.sizeMin) {
                size = Math.max(TUNING.sizeMin, Math.floor(size * MAXW / totalW));
                measure();
            }
            var x = W / 2 - totalW / 2;
            // Pass 1: rasterize + skeletonize every glyph, keeping its
            // stroke length (the skeleton pixel count) for the split.
            var glyphs = [];
            items.forEach(function (it) {
                if (it.space) {
                    x += it.w + gap;
                    return;
                }
                var gl = glyphSkeleton(it.c, size);
                glyphs.push({ c: it.c, cp: gl.cp, cx: x + it.w / 2, tw: gl.tw, th: gl.th });
                x += it.w + gap;
            });
            // Pass 2: split the budget in proportion to stroke length,
            // then thin + separate each glyph to its share.
            var shares = allocateCounts(glyphs.map(function (gl) { return gl.cp.length; }), target);
            var pts = [];
            var glyphsOut = [];
            glyphs.forEach(function (gl, idx) {
                var thinned = separatePoints(thinUniform(gl.cp, shares[idx]), TUNING.minGap);
                glyphsOut.push({ c: gl.c, count: thinned.length });
                thinned.forEach(function (p) { pts.push({ x: p.x - gl.tw / 2 + gl.cx, y: p.y - gl.th / 2 + H / 2 }); });
            });
            return { points: pts, glyphs: glyphsOut };
        }
        /** Points for a word — wordPointsDetailed without the per-glyph
            breakdown, for callers that only need the positions. */
        function wordPoints(text) {
            return wordPointsDetailed(text).points;
        }
        // Multi-slide words: '+' splits the box into separate moments
        // ("happy + new year" -> Happy, then New Year). Without '+',
        // whole words are packed into slides of at most
        // MAX_SLIDE_GLYPHS non-space glyphs - the most that still
        // reads at the 100-drone budget (HAPPY NEW is 8). A single
        // word longer than the cap is its own slide. At most
        // MAX_SLIDES slides; extras are dropped.
        var MAX_SLIDE_GLYPHS = 8;
        var MAX_SLIDES = 6;
        /**
         * Splits a word message into slides of at most 8 non-space glyphs.
         * '+' is an explicit separator; without it, whole words pack into
         * slides; a single long word is its own slide; at most 6 slides.
         */
        function splitSlides(text) {
            var slides = [];
            function pack(words) {
                var cur = '', curGlyphs = 0;
                words.forEach(function (w) {
                    var g = w.replace(/\s/g, '').length;
                    if (!g)
                        return;
                    if (curGlyphs > 0 && curGlyphs + g > MAX_SLIDE_GLYPHS) {
                        slides.push(cur);
                        cur = w;
                        curGlyphs = g;
                    }
                    else {
                        cur = cur ? cur + ' ' + w : w;
                        curGlyphs += g;
                    }
                });
                if (cur)
                    slides.push(cur);
            }
            String(text || '').split('+').forEach(function (part) {
                var words = part.trim().split(/\s+/).filter(Boolean);
                if (words.length)
                    pack(words);
            });
            return slides.slice(0, MAX_SLIDES);
        }
        /**
         * Splits a word message into its slides and rasterises each one
         * at its natural count (wordPointsDetailed's budget). Slides may
         * differ in count — a short slide holds fewer drones than a long
         * one — and the exporter parks the shortfall drones dark behind
         * the picture for that slide, so the fleet stays one size.
         */
        function wordShow(text) {
            var texts = splitSlides(text);
            return {
                slides: texts.map(function (t) {
                    return { text: t, points: wordPointsDetailed(t).points };
                }),
            };
        }
        return {
            heartPair: heartPair, ringsPts: ringsPts, glassPts: glassPts,
            starPts: starPts, finalePts: finalePts, treePts: treePts,
            garlandTreePts: garlandTreePts,
            snowflakePts: snowflakePts, beadSnowflakePts: beadSnowflakePts, wordPoints: wordPoints,
            wordPointsDetailed: wordPointsDetailed,
            resample: resample, resampleRuns: resampleRuns,
            thinUniform: thinUniform, skeletonize: skeletonize,
            allocateCounts: allocateCounts, separatePoints: separatePoints,
            glyphSkeleton: glyphSkeleton, splitSlides: splitSlides,
            wordShow: wordShow,
            tuning: TUNING
        };
    }
    return { create: createGeometry };
})();
