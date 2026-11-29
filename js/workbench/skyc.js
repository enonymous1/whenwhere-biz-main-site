// Skybrush export for the Formation Workbench.
//
// Builds a .skyc file (Skybrush Compiled Format) for the formation
// currently on the workbench canvas: a takeoff from a ground grid, the
// held shape, and a landing back to the grid.
//
// What the format is (read from Skybrush's own docs and code, 2026-11-27):
// - A .skyc file is a ZIP archive containing a single `show.json` at its
//   root. (Proved by the fixture in skybrush-io/skybrush.js,
//   packages/show-format/test/fixtures/test-show.skyc, and by that
//   package's loader, which opens the file with JSZip and dereferences
//   `zip:show.json`.)
// - `show.json` has `version` (integer, must be 1 — the validator in
//   skybrush.js packages/show-format/src/validation.ts rejects anything
//   else), `environment` ({ type: "outdoor" }), and `swarm.drones[]`.
//   Each drone needs `settings.trajectory` ({ version: 1, points }) and
//   may carry `settings.lights` ({ version: 1, data: base64 ledctrl
//   bytecode }) and `settings.home`.
// - A trajectory point is [time, [x, y, z], controlPoints] — time in
//   seconds relative to takeoffTime, coordinates in meters, controlPoints
//   the intermediate Bezier points (empty for straight lines and for the
//   first keypoint). Coordinates are flat-Earth, right-handed, x-y-z =
//   front-left-up, in meters
//   (docs.skybrush.io/public/skybrush-file-formats/skyc/coordinates.html).
// - Light programs are ledctrl bytecode: SET_COLOR is opcode 0x04
//   (R, G, B, then a wait in frames as a varuint, 50 frames/second),
//   END is 0x00 (current colour held indefinitely). Colours are LINEAR
//   RGB, not sRGB, one byte per channel
//   (docs.skybrush.io/public/skybrush-file-formats/skyb/light_program_block.html).
//   The varuint is unsigned LEB128: 7 bits per byte, LSB first, MSB set
//   when another byte follows (the .skyb overview's example: 513 =
//   0x81 0x04).
// - Show segment ids are lowercase: 'takeoff' | 'show' | 'landing'
//   (skybrush.js packages/show-format/src/types.ts, ShowSegmentId).
//   `meta.segments` maps each to [start, end) in seconds.
//
// Why there is a takeoff and a landing (not just the held shape):
// - Skybrush Live 2.9.0+ validates a show on load: it measures the
//   minimum distance between the FIRST points of the trajectories
//   ("takeoff positions") and between the LAST points ("landing
//   positions"), and errors when any pair is too close. The check is
//   on the trajectory's first/last points, not on `home`, and it
//   measures separation in the ground plane — a vertical-plane
//   formation collapses to a line there (the hearts' closest 2D pair
//   is 0.016m, 34 pairs under the 0.4m outdoor threshold), so a
//   hold-only trajectory can never pass it. The trajectory therefore
//   starts and ends on a ground takeoff grid, and `home` is the
//   drone's grid slot. The real Studio fixture shows the same shape:
//   home on the ground (z=0), first trajectory point just above home.
// - The takeoff and landing here are straight lines (30s each) from
//   the grid to the formation and back. That is a minimal, flyable
//   show, not a layered takeoff: run Skybrush Live's show adaptation
//   for the layered takeoff on a real flight. The drones are dark
//   during takeoff and landing and lit only for the held shape.
//
// The mapping is canvas 2D -> a vertical plane in the sky: the canvas
// is viewed from the front, so canvas x (left->right) maps to Skybrush
// -y (the audience's right is -y, since +y is left), canvas y
// (top->bottom) maps to Skybrush -z (up is +z), and the formation sits
// at x = 0 — except for a design depth offset d (canvas px, positive
// toward the audience; only the hearts set one, to weave in depth):
//   skyX = -d * scale
//   skyY = (W/2 - px) * scale
//   skyZ = altitude + (H/2 - py) * scale
// The plane faces the audience, who stand at -x looking towards +x.
//
// The scale (meters per canvas pixel) is derived from the drone spacing,
// not set directly: scale = spacing / medianNN, where medianNN is the
// median nearest-neighbour distance between the formation's points in
// canvas pixels. The median (not the minimum) is the robust choice — the
// shapes have near-duplicates (the rings have two drones at the exact
// same point, min 0px; the finale has a pair 1px apart), so a
// minimum-derived scale would be infinite or absurd. The duplicates are
// fixed instead: the points are run through geometry's separatePoints
// with a minimum gap of medianNN/2 before mapping, so no two drones in
// the export are closer than half the nominal spacing. The resulting
// show width (W * scale) and the actual minimum spacing are reported
// back, so the user can see how big the picture is and how close the
// closest pair ends up.
//
// The takeoff grid has its own spacing, independent of the formation
// spacing, so the ground crew can keep the takeoff zone tight without
// shrinking the picture in the air. It is safely spaced in 2D by
// construction — the grid spacing is the minimum ground-plane
// separation, and the UI floors it at 0.5m, clear of Live's 0.4m
// outdoor threshold. The grid is centred under the formation at
// (0, 0, 0). Each formation drone is paired to a grid slot
// by sorting both by y (then by the other axis) and pairing in order,
// so nearby formation drones take off from nearby grid slots and the
// straight-line takeoff paths cross as little as possible.
//
// This module is pure (no DOM, no window) except for the ZIP writer,
// which only needs Uint8Array. It is loaded as a classic script after
// geometry.js; the caller passes geometry's separatePoints in.
var WhenWhereSkyc = (function () {
    'use strict';
    /** Canvas width/height the formations are drawn in (from workbench.js). */
    var CANVAS_W = 900;
    var CANVAS_H = 732;
    /**
     * Takeoff and landing durations, in seconds. Straight lines from the
     * ground grid to the formation and back; 30s is comfortable for the
     * ~40m climb at the default altitude and still sane at 100m. These
     * are fixed (not a UI setting) — Skybrush Live's show adaptation is
     * the place to refine them into a layered takeoff for a real flight.
     */
    var TAKEOFF_SECONDS = 30;
    var LANDING_SECONDS = 30;
    /**
     * Baked-in show effects, keyed on the design's shape (design.shape):
     * the Starburst grows and shrinks, the Grand finale rotates in the
     * picture plane. Both live in the exported show — the trajectories —
     * so the 3D preview shows them faithfully just by sampling the show,
     * and the .skyc flies them for real.
     *
     * Light pulse: an OPT-IN effect on ANY shape (options.lightPulse),
     * independent of the shape effects — the lights breathe between 40%
     * and 100% of their sRGB value on a period the user picks
     * (options.lightPulsePeriodSeconds, 3-10s, default 4s), in 1s
     * light-program steps, so the CSV stays exact. The 40% floor is in
     * sRGB terms: the .skyc stores linear light, so the LEDs read it as
     * about 13% of full output at the floor — a deep, clearly visible
     * breathe. The period floor is 3s, not 2s: with 1s steps a 2s period
     * samples sin(pi*t) = 0 at every integer second, so the light
     * program would sit at a constant 70% instead of breathing. It
     * composes with the Starburst's size pulse (a star can both grow
     * and breathe). Off by default: the lights stay at full formation
     * colour for the whole hold.
     *
     * Rotation: one full turn per 30s of hold (12 deg/s), sampled as
     * trajectory waypoints every 1s — the same 1s granularity the CSV
     * export samples at, so the CSV captures the rotation exactly. A
     * rotation is a rigid move around the formation centre (0, 0,
     * altitude) in the y-z plane, so drone-to-drone distances are
     * preserved; the swept extent is altitude +/- the farthest drone's
     * radius, which buildShow reports as the height range (the finale's
     * sweep dips 1.6m below its static bottom at the default altitude,
     * and the preview's ground warning is computed from that swept
     * range, so a too-low altitude still warns).
     *
     * 360 rotation: an opt-in turntable spin — the formation turns one
     * full revolution around the vertical axis through its centre during
     * the hold (12 deg/s, 1s trajectory waypoints, like the finale's
     * spin), so the audience sees the front, then the edge, then the
     * back, then the front again, while the show stays in one place.
     * Unlike the finale's in-plane spin, the picture stays upright the
     * whole time, so it works on any shape — hearts, rings, the glass,
     * words included. A yaw is a rigid move around the vertical axis, so
     * heights and drone-to-drone distances are unchanged: the swept
     * height range is the static range, and it composes with the star's
     * size pulse, the finale's in-plane spin and the light pulse. Off by
     * default. The hold starts and ends at the design pose (a 30s hold
     * is exactly one turn), so takeoff and landing stay straight lines.
     *
     * Size pulse: the Starburst swells to 12% bigger than its design size
     * and back, on a 5s period, sampled as trajectory waypoints every 1s.
     * The design size is the SMALLEST the formation ever is — the pulse
     * only grows — so the drone spacing never dips below the design
     * value (no closest-pair warning from the pulse) and the swept range
     * is just the static range scaled by up to 1.12 (the star's 11.2-68.8m
     * becomes 7.7-72.3m at the default altitude, still well clear of the
     * ground and the ceiling). A shrink below the design size is not
     * possible at this count: the design closest pair is pinned at
     * exactly 1.5m (70-120 drones), so any collapse would fly the drones
     * closer than the rule allows — and the stats use the design spacing,
     * so it would not even warn. The 5s period divides every hold the UI
     * offers (multiples of 5s), so the hold starts and ends at the design
     * size and the takeoff and landing are from the design pose.
     */
    var ROTATION_PERIOD_SECONDS = 30;
    var ROTATION_STEP_SECONDS = 1;
    var YAW_PERIOD_SECONDS = 30;
    var YAW_STEP_SECONDS = 1;
    var PITCH_MAX_DEGREES = 45;
    var PITCH_DEFAULT_DEGREES = 0;
    var SIZE_PULSE_PERIOD_SECONDS = 5;
    var SIZE_PULSE_STEP_SECONDS = 1;
    var SIZE_PULSE_MAX = 0.12;
    var PULSE_MIN = 0.4;
    var LIGHT_PULSE_PERIOD_DEFAULT = 4;
    var LIGHT_PULSE_PERIOD_MIN = 3;
    var LIGHT_PULSE_PERIOD_MAX = 10;
    /**
     * Multi-slide words: the dark reconfigure between moments. Between
     * slides the drones fly dark from one slide's positions to the
     * next — the same fleet, no landing. The transit is 1s waypoints
     * on a straight line, at most 5 m/s (a show drone's comfortable
     * transit speed), at least 5s (the audience needs a beat of
     * darkness to read the change) and at most 30s (a very long move
     * still lands inside the show). The time is computed from the
     * longest paired move, so a close pair of slides changes fast and
     * a far-apart pair takes the time it needs.
     *
     * A slide with fewer points than the fleet parks its shortfall
     * drones dark behind the picture (40m back, at the centre
     * altitude, 2m apart — clear of the 1.5m floor and of the picture
     * plane) for that slide, then flies them back in for the next one.
     * A short slide can never be rasterised up to the fleet: its
     * strokes only hold so many drones 1.5m apart.
     */
    var SLIDE_TRANSIT_SPEED_MPS = 5;
    var SLIDE_TRANSIT_MIN_SECONDS = 5;
    var SLIDE_TRANSIT_MAX_SECONDS = 30;
    var SLIDE_PARK_X_METRES = 40;
    var SLIDE_PARK_SPACING_METRES = 2;
    /**
     * The light-pulse brightness factor (0.4-1.0) at `secondsIntoHold`
     * seconds into the hold, on a `periodSeconds` breathe: a sine, 1.0
     * at a quarter period, 0.4 at three quarters, back to 1.0 every
     * period. Exported (see the module return) so the 3D preview can
     * colour the show the same way the light program does. The floor is
     * 40% in linear light (the LEDs and the .skyc both store linear RGB):
     * on an sRGB screen that reads as about 67%, a clear breathe that
     * never comes close to going dark.
     */
    function pulseFactor(secondsIntoHold, periodSeconds) {
        var period = periodSeconds || LIGHT_PULSE_PERIOD_DEFAULT;
        if (period < LIGHT_PULSE_PERIOD_MIN)
            period = LIGHT_PULSE_PERIOD_MIN;
        if (period > LIGHT_PULSE_PERIOD_MAX)
            period = LIGHT_PULSE_PERIOD_MAX;
        return PULSE_MIN + (1 - PULSE_MIN) * (0.5 + 0.5 * Math.sin((2 * Math.PI * secondsIntoHold) / period));
    }
    /**
     * The Starburst's size factor (1.0-1.05) at `secondsIntoHold` seconds
     * into the hold: a swell from the design size to 5% bigger and back,
     * every 5s. 1.0 at the hold start and end, 1.05 at 2.5s.
     */
    function sizePulseFactor(secondsIntoHold) {
        return 1 + SIZE_PULSE_MAX * (0.5 - 0.5 * Math.cos((2 * Math.PI * secondsIntoHold) / SIZE_PULSE_PERIOD_SECONDS));
    }
    /**
     * One formation position [x, y, z] scaled by `factor` around the
     * formation centre (0, 0, altitude) — the Starburst's grow/shrink.
     * The depth (x) is carried through unchanged.
     */
    function scaleFormationPoint(pos, altitude, factor) {
        return [pos[0], round3(pos[1] * factor), round3(altitude + (pos[2] - altitude) * factor)];
    }
    /**
     * The finale's rotation angle (radians) at `secondsIntoHold` seconds
     * into the hold: one full turn per 30s.
     */
    function rotationAngle(secondsIntoHold) {
        return (2 * Math.PI * secondsIntoHold) / ROTATION_PERIOD_SECONDS;
    }
    /**
     * One formation position [x, y, z] rotated around the formation
     * centre (0, 0, altitude) in the y-z plane — the picture plane the
     * audience sees. The audience-facing spin is clockwise. The depth
     * (x) is carried through unchanged.
     */
    function rotateFormationPoint(pos, altitude, angle) {
        var dy = pos[1];
        var dz = pos[2] - altitude;
        var c = Math.cos(angle);
        var s = Math.sin(angle);
        return [pos[0], round3(dy * c - dz * s), round3(altitude + dy * s + dz * c)];
    }
    /**
     * The 360 rotation angle (radians) at `secondsIntoHold` seconds
     * into the hold: one full turn per 30s.
     */
    function yawAngle(secondsIntoHold) {
        return (2 * Math.PI * secondsIntoHold) / YAW_PERIOD_SECONDS;
    }
    /**
     * One formation position [x, y, z] yawed around the vertical axis
     * through the formation centre (0, 0, altitude) — the turntable
     * spin. Heights are unchanged (z is preserved) and the move is
     * rigid, so drone-to-drone distances are preserved. Clockwise as
     * seen from above: the formation's left side swings away from the
     * audience first.
     */
    function yawRotatePoint(pos, altitude, angle) {
        var c = Math.cos(angle);
        var s = Math.sin(angle);
        return [round3(pos[0] * c - pos[1] * s), round3(pos[0] * s + pos[1] * c), pos[2]];
    }
    /**
     * One formation position [x, y, z] pitched around the horizontal
     * left-right axis through the formation centre (0, 0, altitude) —
     * the top of the picture leans toward the audience, so the picture
     * faces viewers standing on the ground below it. The audience side
     * is +x: the preview camera and the orange sightline both sit on
     * +x, so the top moves toward +x (a positive pitch puts the top at
     * positive x). The vertical span shrinks by cos(pitch) — a 70 m
     * picture at 30° stands ~61 m tall, so its top sits lower under a
     * ceiling — and the move is rigid, so drone-to-drone distances are
     * preserved. y is unchanged.
     */
    function pitchRotatePoint(pos, altitude, angle) {
        var dx = pos[0];
        var dz = pos[2] - altitude;
        var c = Math.cos(angle);
        var s = Math.sin(angle);
        return [round3(dx * c + dz * s), pos[1], round3(altitude - dx * s + dz * c)];
    }
    /**
     * One sRGB channel (0-255) -> linear-light 0-255, rounded. The .skyc
     * light programs store colours in linear RGB, while the palette hex
     * values are sRGB (CSS colours), so this conversion is what makes the
     * exported colours match the workbench.
     */
    function srgbToLinearByte(v) {
        var s = v / 255;
        var lin = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        return Math.max(0, Math.min(255, Math.round(lin * 255)));
    }
    /**
     * '#rrggbb' -> [r, g, b] (0-255, sRGB).
     */
    function hexToRgb(hex) {
        return [
            parseInt(hex.slice(1, 3), 16),
            parseInt(hex.slice(3, 5), 16),
            parseInt(hex.slice(5, 7), 16),
        ];
    }
    /**
     * Unsigned LEB128 varuint: 7 bits per byte, least significant group
     * first, the high bit set on every byte except the last.
     */
    function encodeVaruint(n) {
        var out = [];
        do {
            var b = n & 0x7f;
            n = Math.floor(n / 128);
            if (n > 0)
                b |= 0x80;
            out.push(b);
        } while (n > 0);
        return out;
    }
    /**
     * A constant-colour light program: SET_COLOR (0x04) with the colour in
     * linear RGB, waiting the hold time in frames (50 fps), then END
     * (0x00), which holds the colour indefinitely.
     */
    function encodeLightProgram(rgb, holdSeconds) {
        return encodeLightProgramSegments([{ rgb: rgb, seconds: holdSeconds }]);
    }
    /**
     * A light program of several colour segments in sequence: one
     * SET_COLOR (0x04, linear RGB) + wait per segment, then END (0x00).
     * Used for the takeoff/hold/landing shape: dark during takeoff and
     * landing, the formation colour only while the shape is held.
     */
    function encodeLightProgramSegments(segments) {
        var bytes = [];
        for (var s = 0; s < segments.length; s++) {
            var seg = segments[s];
            var frames = Math.max(1, Math.round(seg.seconds * 50));
            bytes.push(0x04);
            bytes.push(srgbToLinearByte(seg.rgb[0]));
            bytes.push(srgbToLinearByte(seg.rgb[1]));
            bytes.push(srgbToLinearByte(seg.rgb[2]));
            var wait = encodeVaruint(frames);
            for (var i = 0; i < wait.length; i++)
                bytes.push(wait[i]);
        }
        bytes.push(0x00);
        return new Uint8Array(bytes);
    }
    /**
     * A regular takeoff grid on the ground (z=0), centred at (0, 0),
     * `spacing` apart — so the grid is safely spaced in 2D by
     * construction (Skybrush Live checks the first/last trajectory
     * points' ground-plane separation against a 0.4m outdoor threshold;
     * the UI floors the spacing at 0.5m). Near-square:
     * cols = ceil(sqrt(n)), rows = ceil(n/cols).
     */
    function takeoffGrid(count, spacing) {
        var cols = Math.ceil(Math.sqrt(count));
        var rows = Math.ceil(count / cols);
        var slots = [];
        for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols; c++) {
                if (slots.length >= count)
                    break;
                slots.push([
                    round3((c - (cols - 1) / 2) * spacing),
                    round3((r - (rows - 1) / 2) * spacing),
                    0,
                ]);
            }
        }
        return slots;
    }
    /**
     * Base64-encode a byte array (the .skyc lights.data field).
     */
    function base64(bytes) {
        var bin = '';
        for (var i = 0; i < bytes.length; i++)
            bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    }
    // CRC-32 (IEEE, the one ZIP uses), table-driven. The table is built
    // once on first use.
    var crcTable = null;
    function crc32(bytes) {
        if (!crcTable) {
            crcTable = new Uint32Array(256);
            for (var n = 0; n < 256; n++) {
                var c = n;
                for (var k = 0; k < 8; k++)
                    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
                crcTable[n] = c >>> 0;
            }
        }
        var crc = 0xffffffff;
        for (var i = 0; i < bytes.length; i++) {
            crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
        }
        return (crc ^ 0xffffffff) >>> 0;
    }
    /**
     * A minimal ZIP writer: stored entries only (no compression). A .skyc
     * is a ZIP, and the browser has no built-in ZIP writer, so this is
     * the smallest correct one — local file header + data per file, then
     * the central directory, then the end-of-central-directory record.
     * Verified against Python's zipfile (see tests/skyc.mjs).
     */
    function buildZip(files) {
        var parts = [];
        var central = [];
        var offset = 0;
        function u16(v) { return [v & 0xff, (v >> 8) & 0xff]; }
        function u32(v) {
            return [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff];
        }
        for (var f = 0; f < files.length; f++) {
            var file = files[f];
            var nameBytes = new TextEncoder().encode(file.name);
            var crc = crc32(file.data);
            var header = [0x50, 0x4b, 0x03, 0x04]
                .concat(u16(20)) // version needed to extract
                .concat(u16(0x0800)) // flags: UTF-8 filenames
                .concat(u16(0)) // method: stored
                .concat(u16(0), u16(0x21)) // time, date (1980-01-01)
                .concat(u32(crc))
                .concat(u32(file.data.length), u32(file.data.length))
                .concat(u16(nameBytes.length), u16(0));
            parts.push(new Uint8Array(header));
            parts.push(nameBytes);
            parts.push(file.data);
            var dir = [0x50, 0x4b, 0x01, 0x02]
                .concat(u16(20), u16(20)) // version made by, version needed
                .concat(u16(0x0800), u16(0))
                .concat(u16(0), u16(0x21))
                .concat(u32(crc))
                .concat(u32(file.data.length), u32(file.data.length))
                .concat(u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0))
                .concat(u32(0)) // external attributes
                .concat(u32(offset));
            central.push(new Uint8Array(dir));
            central.push(nameBytes);
            offset += header.length + nameBytes.length + file.data.length;
        }
        var centralOffset = offset;
        var centralSize = 0;
        for (var c = 0; c < central.length; c++)
            centralSize += central[c].length;
        var end = [0x50, 0x4b, 0x05, 0x06]
            .concat(u16(0), u16(0))
            .concat(u16(files.length), u16(files.length))
            .concat(u32(centralSize), u32(centralOffset), u16(0));
        var all = parts.concat(central, [new Uint8Array(end)]);
        var total = 0;
        for (var a = 0; a < all.length; a++)
            total += all[a].length;
        var out = new Uint8Array(total);
        var at = 0;
        for (var b = 0; b < all.length; b++) {
            out.set(all[b], at);
            at += all[b].length;
        }
        return out;
    }
    /**
     * Nearest-neighbour distances of a point set, in canvas pixels.
     */
    function nearestNeighbourStats(pts) {
        var ds = [];
        for (var i = 0; i < pts.length; i++) {
            var best = Infinity;
            for (var j = 0; j < pts.length; j++) {
                if (i === j)
                    continue;
                var dx = pts[i].x - pts[j].x;
                var dy = pts[i].y - pts[j].y;
                var d = Math.sqrt(dx * dx + dy * dy);
                if (d < best)
                    best = d;
            }
            ds.push(best);
        }
        ds.sort(function (a, b) { return a - b; });
        return { min: ds[0], median: ds[Math.floor(ds.length / 2)] };
    }
    /**
     * Round to 3 decimals (millimetre precision in meters) — keeps the
     * file small and readable without losing anything a drone can use.
     */
    function round3(v) {
        return Math.round(v * 1000) / 1000;
    }
    /**
     * The altitude ceiling in force, in metres: the rules file's
     * effective ceiling when rules.js loaded, else the FAA Part 107
     * ceiling (120m). The typeof guard keeps this working when the
     * exporter is used standalone (tests, Readability Lab) without
     * rules.js on the page.
     */
    function rulesMaxAltitude() {
        if (typeof window !== 'undefined' && window.WHENWHERE_RULES_EFFECTIVE) {
            return window.WHENWHERE_RULES_EFFECTIVE.maxAltitudeMeters;
        }
        return 120;
    }
    /**
     * Round to 1 decimal — for the human-facing heights and grid
     * footprint, where 0.1m is plenty (and it matches what Skybrush
     * Live shows for max AHL).
     */
    function round1(v) {
        return Math.round(v * 10) / 10;
    }
    /**
     * Build the show.json for one formation: a takeoff from a ground grid,
     * the held shape, and a landing back to the grid.
     *
     * design: the formation — its name and its canvas points (c = the
     *   drone's hex colour, as drawn; defaults to white when absent).
     *   shape is the fleet shape key ('heart' | 'rings' | 'glass' |
     *   'star' | 'finale') when known — the Starburst grows and shrinks
     *   and the Grand finale rotates during the hold; designs without a
     *   key (words) hold still.
     * options: spacing = the nominal drone spacing in meters (the median
     *   nearest-neighbour distance maps to this); takeoffSpacing = the
     *   ground grid spacing in meters, independent of the formation
     *   spacing (falls back to spacing when absent); altitude = the show
     *   altitude in meters (the formation is centred on it); holdSeconds
     *   = how long the shape is held; separatePoints = geometry's
     *   min-gap enforcement, used to push near-duplicate points apart.
     */
    function buildShow(design, options) {
        // The held moments, in order. A design without slides holds its
        // single formation — the slide list has one entry and everything
        // below behaves exactly as it did before slides existed.
        var slideDefs = (design.slides && design.slides.length)
            ? design.slides
            : [{ name: design.name, label: design.name, points: design.points }];
        // Baked-in show effects, from the design's shape key: the
        // Starburst grows and shrinks, the Grand finale rotates. Designs
        // without a shape key (words, and callers that don't pass one)
        // hold still.
        var shape = design.shape || null;
        var rotates = shape === 'finale';
        var sizePulses = shape === 'star';
        // The opt-in light pulse, on any shape: the lights breathe on the
        // chosen period. Off by default.
        var lightPulse = !!options.lightPulse;
        // The opt-in 360 rotation, on any shape: the formation yaws one
        // full turn per 30s of hold. Off by default. It composes with the
        // shape effects (the star's size pulse, the finale's in-plane
        // spin) — the yaw is applied after them.
        var yaws = !!options.rotate360;
        // The opt-in pitch: tilt the picture toward the audience. A
        // static rotation of the held picture, applied after the shape
        // effects and before the yaw, so it composes with both. Clamped
        // to 0-45° — past that the picture leans over the audience more
        // than it faces them.
        var pitchDegrees = Math.max(0, Math.min(PITCH_MAX_DEGREES, options.pitchDegrees || 0));
        var pitches = pitchDegrees > 0;
        var pitchAngle = (pitchDegrees * Math.PI) / 180;
        var pitchSin = Math.sin(pitchAngle);
        var pitchCos = Math.cos(pitchAngle);
        // A held position with the pitch applied — except a parked drone
        // (x = 40 m), which is not part of the picture and stays parked
        // at the centre altitude.
        var pitchPos = function (pos) {
            return pitches && pos[0] !== SLIDE_PARK_X_METRES ? pitchRotatePoint(pos, options.altitude, pitchAngle) : pos;
        };
        var lightPulsePeriod = options.lightPulsePeriodSeconds || LIGHT_PULSE_PERIOD_DEFAULT;
        var W = CANVAS_W;
        var H = CANVAS_H;
        // Per slide: the separated points and their nearest-neighbour
        // stats, before the shared scale is known. separatePoints mutates
        // its input, so it runs on a copy, never the live formation.
        var separated = [];
        var preStats = [];
        var afterStats = [];
        for (var si = 0; si < slideDefs.length; si++) {
            var pts = slideDefs[si].points.map(function (p) {
                return { x: p.x, y: p.y, c: p.c || '#ffffff', d: p.d || 0 };
            });
            var st = nearestNeighbourStats(pts);
            preStats.push(st);
            // Enforce a minimum gap of half the nominal spacing, in canvas
            // px, so near-duplicates (the rings' 0px pair, the finale's 1px
            // pair) cannot ship as two drones at one point.
            options.separatePoints(pts, st.median / 2);
            afterStats.push(nearestNeighbourStats(pts));
            separated.push(pts);
        }
        // One scale for the whole show, from the tightest slide's median
        // — the most conservative, so no slide flies closer than the
        // nominal spacing. A single-slide show uses its own median, as
        // before.
        var minMedian = Math.min.apply(null, preStats.map(function (s) { return s.median; }));
        var scale = options.spacing / minMedian;
        // Map every slide to the sky (the vertical plane) with that
        // scale. A design depth offset d (canvas px, positive toward the
        // audience — the hearts' weave) maps to skyX = -d * scale; every
        // other shape has d = 0 and sits at x = 0. The show's height
        // range is the sweep across all slides: for an effect shape this
        // is the SWEPT range over the hold, not the static pose.
        var formations = [];
        var colours = [];
        var minHeight = Infinity;
        var maxHeight = -Infinity;
        for (var sj = 0; sj < slideDefs.length; sj++) {
            var form = separated[sj].map(function (p) {
                return [
                    round3(-p.d * scale),
                    round3((W / 2 - p.x) * scale),
                    round3(options.altitude + (H / 2 - p.y) * scale),
                ];
            });
            formations.push(form);
            colours.push(separated[sj].map(function (p) { return hexToRgb(p.c); }));
            var heights = form.map(function (p) { return p[2]; });
            var sMin = Math.min.apply(null, heights);
            var sMax = Math.max.apply(null, heights);
            if (pitches) {
                // The picture is tilted toward the audience (+x, the
                // sightline side): a point's height becomes
                // alt − dx·sinθ + dz·cosθ, so the span shrinks by cosθ and
                // the top sits lower under a ceiling.
                var pitchedHeights = form.map(function (p) {
                    return options.altitude - p[0] * pitchSin + (p[2] - options.altitude) * pitchCos;
                });
                sMin = Math.min.apply(null, pitchedHeights);
                sMax = Math.max.apply(null, pitchedHeights);
            }
            if (rotates) {
                // The swept range over a full turn. Each point sweeps a circle
                // of radius r in its own plane; with a pitch the circle's
                // heights run alt − dx·sinθ ± r·cosθ.
                var sMinR = Infinity;
                var sMaxR = -Infinity;
                for (var ri = 0; ri < form.length; ri++) {
                    var r = Math.hypot(form[ri][1], form[ri][2] - options.altitude);
                    var lo = options.altitude - form[ri][0] * pitchSin - r * pitchCos;
                    var hi = options.altitude - form[ri][0] * pitchSin + r * pitchCos;
                    if (lo < sMinR)
                        sMinR = lo;
                    if (hi > sMaxR)
                        sMaxR = hi;
                }
                sMin = sMinR;
                sMax = sMaxR;
            }
            else if (sizePulses) {
                sMin = options.altitude + (sMin - options.altitude) * (1 + SIZE_PULSE_MAX);
                sMax = options.altitude + (sMax - options.altitude) * (1 + SIZE_PULSE_MAX);
            }
            if (sMin < minHeight)
                minHeight = sMin;
            if (sMax > maxHeight)
                maxHeight = sMax;
        }
        minHeight = round1(minHeight);
        maxHeight = round1(maxHeight);
        // The fleet: the most drones any slide holds. A slide with fewer
        // points parks its shortfall drones dark behind the picture for
        // that slide (see completeSlide) — a short slide can never be
        // rasterised up to the fleet, its strokes only hold so many
        // drones 1.5m apart.
        var fleet = 0;
        for (var fi = 0; fi < formations.length; fi++) {
            if (formations[fi].length > fleet)
                fleet = formations[fi].length;
        }
        // Complete a slide's formation to the fleet: the slide's own
        // positions first, then dark parking spots behind the picture
        // (40m back, at the centre altitude, 2m apart) for the shortfall.
        // The parking line spans the slide's own width, or the room the
        // parked drones need, whichever is wider.
        function completeSlide(form, cols) {
            var positions = form.slice();
            var cs = cols.slice();
            var short = fleet - form.length;
            if (short > 0) {
                var ys = form.map(function (p) { return p[1]; });
                var yRange = Math.max.apply(null, ys) - Math.min.apply(null, ys);
                var span = Math.max(yRange, (short - 1) * SLIDE_PARK_SPACING_METRES);
                for (var j = 0; j < short; j++) {
                    var y = short === 1 ? 0 : -span / 2 + (span * j) / (short - 1);
                    positions.push([SLIDE_PARK_X_METRES, round3(y), options.altitude]);
                    cs.push([0, 0, 0]);
                }
            }
            return { positions: positions, colours: cs };
        }
        // Takeoff grid on the ground, its own spacing (independent of the
        // formation spacing). Falls back to the formation spacing when the
        // caller does not pass one.
        var takeoffSpacing = options.takeoffSpacing == null ? options.spacing : options.takeoffSpacing;
        var grid = takeoffGrid(fleet, takeoffSpacing);
        var gridCols = Math.ceil(Math.sqrt(fleet));
        var gridRows = Math.ceil(fleet / gridCols);
        var gridWidth = round1((gridCols - 1) * takeoffSpacing);
        var gridDepth = round1((gridRows - 1) * takeoffSpacing);
        // Pair each formation drone to a grid slot: sort both by y, then
        // by the other axis, and pair in order, so nearby formation drones
        // take off from nearby grid slots and the straight-line takeoff
        // paths cross as little as possible. `slotOf[i]` is the grid slot
        // for formation drone i.
        var first = completeSlide(formations[0], colours[0]);
        var formOrder = first.positions.map(function (_p, i) { return i; }).sort(function (a, b) {
            return (first.positions[a][1] - first.positions[b][1]) || (first.positions[a][2] - first.positions[b][2]);
        });
        var gridOrder = grid.map(function (_s, i) { return i; }).sort(function (a, b) {
            return (grid[a][1] - grid[b][1]) || (grid[a][0] - grid[b][0]);
        });
        var slotOf = [];
        for (var k = 0; k < formOrder.length; k++)
            slotOf[formOrder[k]] = grid[gridOrder[k]];
        // Per slide, each drone's position and colour, in drone order.
        // Slide 0 is the completed first formation; each later slide
        // pairs to the one before it by the same sort (positions sorted
        // by y then z), so a drone flies to the nearest matching spot in
        // the next picture — and a parked drone flies back in, or out to
        // park, the same way.
        var posOf = [first.positions];
        var colOf = [first.colours];
        var transits = [];
        for (var s = 1; s < slideDefs.length; s++) {
            var completed = completeSlide(formations[s], colours[s]);
            var prevOrder = posOf[s - 1].map(function (_p, i) { return i; }).sort(function (a, b) {
                return (posOf[s - 1][a][1] - posOf[s - 1][b][1]) || (posOf[s - 1][a][2] - posOf[s - 1][b][2]);
            });
            var nextOrder = completed.positions.map(function (_p, i) { return i; }).sort(function (a, b) {
                return (completed.positions[a][1] - completed.positions[b][1]) || (completed.positions[a][2] - completed.positions[b][2]);
            });
            var nextPos = [];
            var nextCol = [];
            var maxDist = 0;
            for (var r = 0; r < fleet; r++) {
                var from = posOf[s - 1][prevOrder[r]];
                var to = completed.positions[nextOrder[r]];
                nextPos[prevOrder[r]] = to;
                nextCol[prevOrder[r]] = completed.colours[nextOrder[r]];
                // Measured on the pitched endpoints: a parking move grows
                // when the picture tilts, because the picture end moves and
                // the parked end does not — the transit time has to cover it.
                var fromP = pitchPos(from);
                var toP = pitchPos(to);
                var d = Math.hypot(toP[0] - fromP[0], toP[1] - fromP[1], toP[2] - fromP[2]);
                if (d > maxDist)
                    maxDist = d;
            }
            posOf.push(nextPos);
            colOf.push(nextCol);
            // The dark reconfigure: long enough for the slowest drone at
            // 5 m/s, at least 5s, at most 30s.
            var transit = Math.ceil(maxDist / SLIDE_TRANSIT_SPEED_MPS);
            if (transit < SLIDE_TRANSIT_MIN_SECONDS)
                transit = SLIDE_TRANSIT_MIN_SECONDS;
            if (transit > SLIDE_TRANSIT_MAX_SECONDS)
                transit = SLIDE_TRANSIT_MAX_SECONDS;
            transits.push(transit);
        }
        // The timeline: 30s up, each slide held for holdSeconds, a dark
        // transit between slides, 30s down.
        var takeoff = TAKEOFF_SECONDS;
        var land = LANDING_SECONDS;
        var total = takeoff + slideDefs.length * options.holdSeconds;
        for (var ti = 0; ti < transits.length; ti++)
            total += transits[ti];
        total += land;
        // Each slide's hold window.
        var slideWindows = [];
        var cursor = takeoff;
        for (var w = 0; w < slideDefs.length; w++) {
            slideWindows.push({ name: slideDefs[w].name, label: slideDefs[w].label, startSeconds: cursor, endSeconds: cursor + options.holdSeconds });
            cursor += options.holdSeconds;
            if (w < transits.length)
                cursor += transits[w];
        }
        // The hold waypoints for one slide: for the Grand finale the
        // formation rotates, so the hold is a waypoint every second at
        // the rotated position (one full turn per 30s); every other shape
        // holds still on the two static hold points. The first and last
        // hold points are the unrotated formation when the hold is a
        // whole number of turns, so takeoff and landing stay straight
        // lines from the design. The shape effect runs first, the pitch
        // after it, the yaw after that; the yaw angle restarts at each
        // slide's hold. A parked drone is never pitched.
        var holdPointsForSlide = function (start, pos) {
            var hpList = [];
            if (rotates || sizePulses || yaws) {
                for (var ht = 0; ht < options.holdSeconds; ht += 1) {
                    var hp = pos;
                    if (rotates)
                        hp = rotateFormationPoint(hp, options.altitude, rotationAngle(ht));
                    else if (sizePulses)
                        hp = scaleFormationPoint(hp, options.altitude, sizePulseFactor(ht));
                    if (pitches)
                        hp = pitchPos(hp);
                    if (yaws)
                        hp = yawRotatePoint(hp, options.altitude, yawAngle(ht));
                    hpList.push([start + ht, hp, []]);
                }
                var hpEnd = pos;
                if (rotates)
                    hpEnd = rotateFormationPoint(hpEnd, options.altitude, rotationAngle(options.holdSeconds));
                else if (sizePulses)
                    hpEnd = scaleFormationPoint(hpEnd, options.altitude, sizePulseFactor(options.holdSeconds));
                if (pitches)
                    hpEnd = pitchPos(hpEnd);
                if (yaws)
                    hpEnd = yawRotatePoint(hpEnd, options.altitude, yawAngle(options.holdSeconds));
                hpList.push([start + options.holdSeconds, hpEnd, []]);
            }
            else {
                var pitched = pitchPos(pos);
                hpList.push([start, pitched, []], [start + options.holdSeconds, pitched, []]);
            }
            return hpList;
        };
        var drones = [];
        for (var i = 0; i < fleet; i++) {
            var slot = slotOf[i];
            // Dark during takeoff and landing, the formation colour only
            // while a slide is held — and dark again for the reconfigure
            // between slides. The Starburst's size pulse is a change of
            // size, so it lives in the trajectory, not here — but the
            // opt-in LIGHT pulse lives here, as a breathing light program:
            // 1s steps at the pulse brightness, on any shape. Adjacent
            // segments of the same colour merge, so a drone parked for a
            // whole slide reads as one long dark segment, not three.
            var lightSegments = [];
            var pushLight = function (rgb, seconds) {
                var last = lightSegments[lightSegments.length - 1];
                if (last && last.rgb[0] === rgb[0] && last.rgb[1] === rgb[1] && last.rgb[2] === rgb[2]) {
                    last.seconds += seconds;
                }
                else {
                    lightSegments.push({ rgb: rgb.slice(), seconds: seconds });
                }
            };
            pushLight([0, 0, 0], takeoff);
            var trajectoryPoints = [[0, slot, []]];
            for (var s2 = 0; s2 < slideDefs.length; s2++) {
                var win = slideWindows[s2];
                var slidePos = posOf[s2][i];
                var slideRgb = colOf[s2][i];
                trajectoryPoints = trajectoryPoints.concat(holdPointsForSlide(win.startSeconds, slidePos));
                if (lightPulse) {
                    for (var pt = 0; pt < options.holdSeconds; pt++) {
                        var f = pulseFactor(pt, lightPulsePeriod);
                        pushLight([Math.round(slideRgb[0] * f), Math.round(slideRgb[1] * f), Math.round(slideRgb[2] * f)], 1);
                    }
                }
                else {
                    pushLight(slideRgb, options.holdSeconds);
                }
                if (s2 < transits.length) {
                    var transitSeconds = transits[s2];
                    var fromPos = pitchPos(slidePos);
                    var toPos = pitchPos(posOf[s2 + 1][i]);
                    for (var tj = 1; tj < transitSeconds; tj++) {
                        var f2 = tj / transitSeconds;
                        trajectoryPoints.push([win.endSeconds + tj, [
                                round3(fromPos[0] + (toPos[0] - fromPos[0]) * f2),
                                round3(fromPos[1] + (toPos[1] - fromPos[1]) * f2),
                                round3(fromPos[2] + (toPos[2] - fromPos[2]) * f2),
                            ], []]);
                    }
                    pushLight([0, 0, 0], transitSeconds);
                }
            }
            trajectoryPoints.push([total, slot, []]);
            // Dark for the landing, as for the takeoff.
            pushLight([0, 0, 0], land);
            var lights = encodeLightProgramSegments(lightSegments);
            var name = 'drone-' + String(i + 1).padStart(String(fleet).length, '0');
            drones.push({
                settings: {
                    name: name,
                    trajectory: {
                        version: 1,
                        takeoffTime: 0,
                        landingTime: total,
                        points: trajectoryPoints,
                    },
                    lights: { version: 1, data: base64(lights) },
                    home: slot,
                },
            });
        }
        var show = {
            version: 1,
            environment: { type: 'outdoor' },
            meta: {
                title: options.title || ('When&Where — ' + design.name),
                segments: {
                    takeoff: [0, takeoff],
                    show: [takeoff, total - land],
                    landing: [total - land, total],
                },
            },
            settings: {
                validation: {
                    minDistance: round3((minMedian / 2) * scale),
                    // Altitude ceiling in force (rules.js: FAA Part 107, or a
                    // venue override). No drone may fly above this.
                    maxAltitude: rulesMaxAltitude(),
                    // Below the lowest formation drone the drones are on the
                    // ground grid or climbing straight up — do not check
                    // proximity there, or the tight ground grid would read as
                    // a violation of minDistance.
                    minNavAltitude: minHeight,
                },
            },
            swarm: { drones: drones },
        };
        return {
            show: show,
            stats: {
                scale: round3(scale),
                width: round3(W * scale),
                height: round3(H * scale),
                minSpacing: round3(Math.min.apply(null, afterStats.map(function (a) { return a.min; })) * scale),
                medianSpacing: round3(Math.min.apply(null, afterStats.map(function (a) { return a.median; })) * scale),
                drones: fleet,
                totalSeconds: total,
                gridCols: gridCols,
                gridRows: gridRows,
                minHeight: minHeight,
                maxHeight: maxHeight,
                gridSpacing: takeoffSpacing,
                gridWidth: gridWidth,
                gridDepth: gridDepth,
            },
            slides: slideWindows.map(function (win, s3) {
                return {
                    name: win.name,
                    label: win.label,
                    startSeconds: win.startSeconds,
                    endSeconds: win.endSeconds,
                    colours: colOf[s3].map(function (c) { return c.slice(); }),
                };
            }),
        };
    }
    /**
     * Build the .skyc file (a ZIP holding show.json) for one formation:
     * takeoff from a ground grid, the held shape, and a landing back to
     * the grid, ready to download.
     */
    function exportSkyc(design, options) {
        var built = buildShow(design, options);
        var json = JSON.stringify(built.show, null, 2);
        var bytes = buildZip([
            { name: 'show.json', data: new TextEncoder().encode(json) },
        ]);
        var slug = design.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return { bytes: bytes, filename: 'whenwhere-' + slug + '.skyc', stats: built.stats };
    }
    /**
     * Build the per-drone CSV exchange files for one formation, zipped:
     * one CSV per drone, Time_msec,x_m,y_m,z_m,R,G,B, sampled every
     * second from takeoff to landing. The trajectory is piecewise
     * linear, so a 1s sample captures it exactly, and the light program
     * only changes at whole-second segment boundaries. Colours are the
     * sRGB values as drawn (black during takeoff/landing, the formation
     * colour while held) — the linear-RGB conversion is only for the
     * .skyc ledctrl bytecode, not for exchange files.
     */
    function exportCsv(design, options) {
        var built = buildShow(design, options);
        var total = built.stats.totalSeconds;
        var files = built.show.swarm.drones.map(function (drone, i) {
            var traj = drone.settings.trajectory.points;
            var lines = ['Time_msec,x_m,y_m,z_m,R,G,B'];
            var lightPulse = !!options.lightPulse;
            var lightPulsePeriod = options.lightPulsePeriodSeconds || LIGHT_PULSE_PERIOD_DEFAULT;
            for (var t = 0; t <= total; t++) {
                var pos = sampleTrajectory(traj, t);
                // The Starburst's size pulse moves the drones (the trajectory
                // carries it), it does not change their colour. The opt-in
                // LIGHT pulse does: the colour is the pulse brightness at this
                // second (1s steps, so the 1s sampling captures every step
                // exactly, as the light program does). The colour is the
                // slide's colour for this drone at this second — black during
                // takeoff, landing and the dark reconfigures between slides,
                // and for a drone parked for a slide.
                var color = [0, 0, 0];
                for (var s = 0; s < built.slides.length; s++) {
                    var win = built.slides[s];
                    if (t >= win.startSeconds && t < win.endSeconds) {
                        var rgb = win.colours[i];
                        var f = lightPulse ? pulseFactor(t - win.startSeconds, lightPulsePeriod) : 1;
                        color = [Math.round(rgb[0] * f), Math.round(rgb[1] * f), Math.round(rgb[2] * f)];
                        break;
                    }
                }
                lines.push((t * 1000) + ',' + round3(pos[0]) + ',' + round3(pos[1]) + ',' + round3(pos[2]) + ',' + color[0] + ',' + color[1] + ',' + color[2]);
            }
            return { name: drone.settings.name + '.csv', data: new TextEncoder().encode(lines.join('\n') + '\n') };
        });
        var bytes = buildZip(files);
        var slug = design.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return { bytes: bytes, filename: 'whenwhere-' + slug + '-csv.zip', stats: built.stats };
    }
    /**
     * Linearly interpolate a trajectory's waypoints ([time, [x, y, z],
     * controlPoints]) at time t (seconds). The show's trajectories are
     * straight lines between waypoints, so this is exact.
     */
    function sampleTrajectory(points, t) {
        for (var k = 0; k < points.length - 1; k++) {
            var t0 = points[k][0];
            var t1 = points[k + 1][0];
            if (t <= t1) {
                var a = points[k][1];
                var b = points[k + 1][1];
                var f = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
                return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
            }
        }
        return points[points.length - 1][1];
    }
    /**
     * Build the Google Earth (.kmz) file for one formation: a ZIP holding
     * doc.kml, one LineString Placemark per drone (takeoff slot, up to
     * the formation, back to the slot), anchored to the venue's GPS
     * position. Altitudes are relativeToGround, so no home elevation is
     * needed. The local frame is Skybrush's front-left-up, and the
     * orientation is the X axis (front) vs North, clockwise positive —
     * the same convention as the .skyc. A flat-Earth conversion is used
     * (111,320 m per degree of latitude); for a show the size of a field
     * the error is centimetres.
     *
     * venue: the venue's home position (decimal degrees) and the show's
     *   orientation (degrees, X axis vs North, clockwise; 0 = front
     *   faces North).
     */
    function exportKmz(design, options, venue) {
        var lat0 = venue && venue.latitude;
        var lon0 = venue && venue.longitude;
        if (typeof lat0 !== 'number' || !isFinite(lat0) || lat0 < -90 || lat0 > 90) {
            throw new Error('exportKmz: venue.latitude must be a number between -90 and 90');
        }
        if (typeof lon0 !== 'number' || !isFinite(lon0) || lon0 < -180 || lon0 > 180) {
            throw new Error('exportKmz: venue.longitude must be a number between -180 and 180');
        }
        var theta = (((venue.orientationDegrees || 0)) * Math.PI) / 180;
        var built = buildShow(design, options);
        var lines = [];
        lines.push('<?xml version="1.0" encoding="UTF-8"?>');
        lines.push('<kml xmlns="http://www.opengis.net/kml/2.2">');
        lines.push('  <Document>');
        lines.push('    <name>' + xmlEscape('When&Where — ' + design.name) + '</name>');
        lines.push('    <description>' + xmlEscape('Drone light show flight paths — ' + built.stats.drones + ' drones, ' + built.stats.totalSeconds + 's total. Altitudes are metres above ground.') + '</description>');
        built.show.swarm.drones.forEach(function (drone, i) {
            var rgb = hexToRgb((design.points[i] && design.points[i].c) || '#ffffff');
            var name = drone.settings.name;
            lines.push('    <Style id="' + name + '"><LineStyle><color>' + hexToKmlColor(rgb) + '</color><width>2</width></LineStyle></Style>');
        });
        built.show.swarm.drones.forEach(function (drone) {
            var traj = drone.settings.trajectory.points;
            var coords = [];
            var last = null;
            traj.forEach(function (pt) {
                var p = pt[1];
                if (last && last[0] === p[0] && last[1] === p[1] && last[2] === p[2])
                    return;
                last = p;
                var ll = localToLonLat(p, lat0, lon0, theta);
                coords.push(ll[0].toFixed(6) + ',' + ll[1].toFixed(6) + ',' + ll[2].toFixed(3));
            });
            lines.push('    <Placemark>');
            lines.push('      <name>' + xmlEscape(drone.settings.name) + '</name>');
            lines.push('      <styleUrl>#' + drone.settings.name + '</styleUrl>');
            lines.push('      <LineString>');
            lines.push('        <altitudeMode>relativeToGround</altitudeMode>');
            lines.push('        <coordinates>' + coords.join(' ') + '</coordinates>');
            lines.push('      </LineString>');
            lines.push('    </Placemark>');
        });
        lines.push('  </Document>');
        lines.push('</kml>');
        var bytes = buildZip([
            { name: 'doc.kml', data: new TextEncoder().encode(lines.join('\n') + '\n') },
        ]);
        var slug = design.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return { bytes: bytes, filename: 'whenwhere-' + slug + '.kmz', stats: built.stats };
    }
    /**
     * Convert a local Skybrush point [x (front), y (left), z (up)] in
     * metres to [longitude, latitude, altitude], given the venue's home
     * position and the show's orientation (X axis vs North, clockwise).
     */
    function localToLonLat(p, lat0, lon0, theta) {
        var east = p[0] * Math.sin(theta) - p[1] * Math.cos(theta);
        var north = p[0] * Math.cos(theta) + p[1] * Math.sin(theta);
        var lat = lat0 + north / 111320;
        var lon = lon0 + east / (111320 * Math.cos((lat0 * Math.PI) / 180));
        return [lon, lat, p[2]];
    }
    /**
     * A hex colour (#RRGGBB, sRGB) as a KML colour (AABBGGRR, opaque).
     */
    function hexToKmlColor(rgb) {
        function h(v) { return ('0' + v.toString(16)).slice(-2); }
        return 'ff' + h(rgb[2]) + h(rgb[1]) + h(rgb[0]);
    }
    /**
     * Escape text for an XML element.
     */
    function xmlEscape(s) {
        return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    return {
        pulseFactor: pulseFactor,
        srgbToLinearByte: srgbToLinearByte,
        hexToRgb: hexToRgb,
        encodeVaruint: encodeVaruint,
        encodeLightProgram: encodeLightProgram,
        encodeLightProgramSegments: encodeLightProgramSegments,
        takeoffGrid: takeoffGrid,
        base64: base64,
        crc32: crc32,
        buildZip: buildZip,
        nearestNeighbourStats: nearestNeighbourStats,
        buildShow: buildShow,
        exportSkyc: exportSkyc,
        sampleTrajectory: sampleTrajectory,
        exportCsv: exportCsv,
        exportKmz: exportKmz,
        localToLonLat: localToLonLat,
    };
})();
