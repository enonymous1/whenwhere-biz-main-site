// 3D preview of a When&Where drone light show.
//
// Reads the show from localStorage (key `wwPreview3D`, written by the
// workbench / studio "Preview in 3D" button as { design, options }
// — plus `word`, the word settings, when the design is a word),
// and falls back to the interlocking hearts demo when nothing was
// saved. The show is built with the same WhenWhereSkyc.buildShow the
// .skyc export uses, so the 3D picture is the same show that flies.
//
// The drones are one THREE.Points cloud with a radial-gradient glow
// texture and additive blending — a drone show is, from the ground,
// glowing points in a dark sky, and a soft orb per drone is the
// closest simple render of that. Their show lights are off during
// takeoff and landing, so they are shown dim (a stand-in so the
// motion can be followed) unless the "dim" box is unchecked, in which
// case they fly dark, as they really do, and light up when the
// picture forms.
//
// Coordinates: Skybrush is front-left-up (x = front, y = left,
// z = up). Three.js is y-up, so a Skybrush point maps to
// (-y, z, x): the formation is a vertical plane at z = 0, the
// audience stands at +z, and the picture reads left-to-right the
// same way as the 2D canvas.
//
// The count slider (shown when the loaded design is one of the
// five built-in shapes) rebuilds the show at that count, live: the
// formation is regenerated from its shape function, the takeoff grid,
// measurements, safety buffer and camera fit all follow, and a
// warning appears when the bottom drones drop below ground — the
// count at which a shape stops fitting is exactly what the slider
// is for. Words have no slider: a word's count comes from its text.
//
// Three.js has no bundled types here — the import is declared as
// any in src/vendor/three/three.module.min.d.ts, so every THREE.* use
// is unchecked.
import * as THREE from '../vendor/three/three.module.min.js';
var PREVIEW_KEY = 'wwPreview3D';
// How bright a drone is while its show lights are off (takeoff /
// landing), so the climb can still be followed. 0 = fly dark, as
// the real show does.
var DIM = 0.12;
// The count slider's bounds: below the smallest fleet design (60
// drones) and above the old 240-drone finale, so a shape can be seen
// both sparse and blown up. Every fleet count is a multiple of 10.
var COUNT_MIN = 40;
var COUNT_MAX = 240;
var COUNT_STEP = 10;
// The altitude slider's bounds, matching the workbench's show
// altitude slider (20–100 m, step 5, default 40).
var ALT_MIN = 20;
var ALT_MAX = 100;
var ALT_STEP = 5;
// The shapes the count slider can rebuild, by their saved key.
var SHAPE_KEYS = ['heart', 'rings', 'glass', 'star', 'finale', 'tree', 'garland', 'snowflake', 'beadflake'];
function loadDesign(GEO) {
    var saved = null;
    try {
        var raw = localStorage.getItem(PREVIEW_KEY);
        if (raw)
            saved = JSON.parse(raw);
    }
    catch (e) { /* corrupt saved data — fall back to the demo */ }
    if (saved && saved.design && Array.isArray(saved.design.points) && saved.design.points.length
        && saved.options && typeof saved.options.spacing === 'number') {
        // The shape key, when the sender knew it — the count slider needs
        // it to rebuild the formation. Words and old saves have none.
        var shape = (saved.design.shape && SHAPE_KEYS.indexOf(saved.design.shape) !== -1)
            ? saved.design.shape : null;
        // The word settings, when the sender sent a word — the font and
        // the TUNING values the word box rasterises with, so a typed word
        // matches the workbench's.
        var word = (saved.word && typeof saved.word.text === 'string'
            && typeof saved.word.css2 === 'string' && typeof saved.word.font === 'string')
            ? saved.word : null;
        // The page that sent you here, when the sender said so — the Back
        // link falls back to it. An old save (no `from`) or a direct visit
        // has none, so the fallback is the main site, never the unlisted
        // workbench.
        var from = (saved.from === 'workbench' || saved.from === 'studio') ? saved.from : null;
        return {
            design: saved.design,
            options: {
                spacing: saved.options.spacing,
                takeoffSpacing: saved.options.takeoffSpacing,
                altitude: saved.options.altitude,
                holdSeconds: saved.options.holdSeconds,
                lightPulse: !!saved.options.lightPulse,
                lightPulsePeriodSeconds: saved.options.lightPulsePeriodSeconds || 4,
                rotate360: !!saved.options.rotate360,
                pitchDegrees: saved.options.pitchDegrees || 0,
                separatePoints: GEO.separatePoints,
            },
            shape: shape,
            fromSaved: true,
            word: word,
            from: from,
        };
    }
    return {
        design: { name: 'Interlocking hearts', points: GEO.heartPair(WHENWHERE_CONFIG.FLEET.heart) },
        options: { spacing: 3, takeoffSpacing: 3, altitude: 40, holdSeconds: 30, lightPulse: false, lightPulsePeriodSeconds: 4, rotate360: false, pitchDegrees: 0, separatePoints: GEO.separatePoints },
        shape: 'heart',
        fromSaved: false,
        word: null,
        from: null,
    };
}
function fmtTime(s) {
    var m = Math.floor(s / 60);
    var sec = Math.floor(s % 60);
    return m + ':' + (sec < 10 ? '0' : '') + sec;
}
// A soft round glow, drawn once on a canvas: white in the centre,
// fading to transparent at the edge. Used as the map for the drone
// points, so each drone reads as a glowing orb.
function makeGlowTexture() {
    var c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}
function main() {
    var GEO = WhenWhereGeometry.create(900, 732, WHENWHERE_CONFIG.PALETTES);
    var loaded = loadDesign(GEO);
    // The export settings as loaded, made mutable: the altitude slider
    // changes currentOptions.altitude and rebuilds, and the count
    // slider keeps whatever altitude is in force (and vice versa).
    var currentOptions = Object.assign({}, loaded.options);
    var SHAPE_FNS = {
        heart: GEO.heartPair, rings: GEO.ringsPts, glass: GEO.glassPts,
        star: GEO.starPts, finale: GEO.finalePts,
        tree: GEO.treePts, garland: GEO.garlandTreePts, snowflake: GEO.snowflakePts,
        beadflake: GEO.beadSnowflakePts,
    };
    var SHAPE_NAMES = {
        heart: 'Interlocking hearts', rings: 'Wedding rings', glass: 'Wine glass',
        star: 'Starburst', finale: 'Grand finale',
        tree: 'Christmas tree', garland: 'Christmas tree — garland lights', snowflake: 'Snowflake',
        beadflake: 'Snowflake — bead pattern',
    };
    // Shapes with a fixed drone count: the bead-pattern snowflake is a
    // 95-bead grid, not a shape the count slider can resize. The slider
    // hides for it, setCount no-ops, and the warning never suggests
    // lowering the count — the count on screen is always the pattern's 95.
    var FIXED_COUNT = { beadflake: true };
    var shape = loaded.shape;
    // The display name of the show on screen — the loaded design's name
    // at first, the picked shape's name after the picker is used.
    var showName = loaded.design.name;
    // The word design on screen (the loaded one, or one typed in the
    // preview's own word box) — the Show picker's "Your words" entry
    // restores it after a shape was picked. Null until a word is loaded
    // or typed.
    var wordDesign = shape ? null : loaded.design;
    // The word settings the workbench/studio sent (or the Marcellus
    // defaults): the font to load and the TUNING values the preview's
    // own word box rasterises with, so a typed word matches the
    // workbench's.
    var wordSettings = loaded.word || {
        text: '', css2: 'family=Marcellus', font: 'Marcellus, Georgia, serif', weight: 700,
        size: 190, perGlyph: 25, minGap: 10.5, sampleStep: 2, threshold: 110,
    };
    function round1(v) { return Math.round(v * 10) / 10; }
    // ---- Show state: rebuilt by buildShowState whenever the count changes. ----
    var show;
    var stats;
    var total;
    // The held moments, in order — one entry for a single formation,
    // one per slide for a word. The title and the per-frame colours
    // read this, not a single hold window.
    var slideSchedule = [];
    var drones;
    var n;
    var trajs;
    var minBX, maxBX, minBY, maxBY, bboxW, bboxH;
    var bufferRadius, fitRadius;
    var positions, colors, droneGeo;
    var measureLabels = [];
    var currentDesign = loaded.design;
    var titleEl = document.getElementById('previewTitle');
    var statsEl = document.getElementById('previewStats');
    var currentTitle = '3D Preview — ' + loaded.design.name;
    titleEl.textContent = currentTitle;
    /** Sets the title, remembering it so the frame loop can tell when the moment on screen has changed. */
    function setTitle(text) {
        if (text === currentTitle)
            return;
        currentTitle = text;
        titleEl.textContent = text;
    }
    var container = document.getElementById('scene');
    var renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    var loading = document.getElementById('sceneLoading');
    if (loading)
        loading.remove();
    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05070f);
    var camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 5000);
    var halfFovTan = Math.tan((camera.fov * Math.PI / 180) / 2);
    var aspect = container.clientWidth / container.clientHeight;
    // ---- Night sky: stars on a large sphere, upper hemisphere only. ----
    var starCount = 1200;
    var starPos = new Float32Array(starCount * 3);
    for (var s = 0; s < starCount; s++) {
        var u = Math.random() * Math.PI * 2;
        var v = Math.random() * Math.PI * 0.48; // up to just below the horizon
        var r = 1400 + Math.random() * 400;
        starPos[s * 3] = r * Math.sin(v) * Math.cos(u);
        starPos[s * 3 + 1] = r * Math.cos(v);
        starPos[s * 3 + 2] = r * Math.sin(v) * Math.sin(u);
    }
    var starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
        color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false,
    }));
    scene.add(stars);
    // ---- Ground: a dark plane and a faint grid for scale. ----
    var ground = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshBasicMaterial({ color: 0x0a0e1a }));
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    var grid = new THREE.GridHelper(400, 20, 0x2a3558, 0x16203a);
    grid.material.transparent = true;
    grid.material.opacity = 0.35;
    scene.add(grid);
    // ---- Drones: one Points cloud, positions + colours per frame. ----
    // The geometry is swapped by buildShowState whenever the count
    // changes (a different count means different-sized arrays); the
    // Points object itself stays in the scene.
    var droneMat = new THREE.PointsMaterial({
        size: 4.2,
        map: makeGlowTexture(),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
    });
    var dronePoints = new THREE.Points(new THREE.BufferGeometry(), droneMat);
    dronePoints.frustumCulled = false;
    scene.add(dronePoints);
    // ---- Measurements: dashed dimension lines + labels. ----
    // Width across the top, height down the left, the centre altitude
    // from the ground, and the takeoff grid's footprint on the ground
    // — so the show's size on the ground (where it starts) and in the
    // sky (where it grows to) can both be read off the picture. Each
    // line is a colour of its own, and the labels are HTML (crisp
    // text) projected from the same anchors every frame.
    var MMARGIN = 10; // how far the dimension lines sit off the picture
    var SIGHT_LEN = 300, SIGHT_STEP = 50;
    var BUFFER_SEG = 96;
    // How far past the safety-buffer line the opening camera stands:
    // the fit alone frames the whole buffer circle, so the camera can
    // sit right on its edge (HAPPY BIRTHDAY was 6 m clear) and the
    // view feels like standing inside it. The opening fit never goes
    // closer than the buffer edge plus this.
    var CAMERA_STANDOFF_METRES = 40;
    // Safety-buffer rate: the formation's half-width plus the
    // altitude-scaled buffer — FAA waiver structures widen the
    // restricted / free-fall area by at least 10 m for every 100 ft
    // of show altitude. The rules file owns the rate; fall back to
    // 10/30.48 if it didn't load.
    var bufferRate = (typeof WHENWHERE_RULES_EFFECTIVE !== 'undefined' && WHENWHERE_RULES_EFFECTIVE.bufferMetersPerAltitudeMeters) || (10 / 30.48);
    var measureGroup = new THREE.Group();
    scene.add(measureGroup);
    function dashedLine(points, color) {
        var g = new THREE.BufferGeometry().setFromPoints(points);
        var m = new THREE.LineDashedMaterial({ color: color, dashSize: 3, gapSize: 2, transparent: true, opacity: 0.9 });
        var l = new THREE.Line(g, m);
        l.computeLineDistances();
        return l;
    }
    function tick(cx, cy, cz, horizontal, color) {
        var h = 2.5;
        var pts = horizontal
            ? [new THREE.Vector3(cx - h, cy, cz), new THREE.Vector3(cx + h, cy, cz)]
            : [new THREE.Vector3(cx, cy - h, cz), new THREE.Vector3(cx, cy + h, cz)];
        return dashedLine(pts, color);
    }
    function clearGroup(group) {
        for (var i = group.children.length - 1; i >= 0; i--) {
            var child = group.children[i];
            group.remove(child);
            if (child.geometry)
                child.geometry.dispose();
            if (child.material)
                child.material.dispose();
        }
    }
    var measureLabelsEl = document.getElementById('measureLabels');
    function makeLabel(cls, text) {
        var d = document.createElement('div');
        d.className = 'measure-label ' + cls;
        d.textContent = text;
        measureLabelsEl.appendChild(d);
        return d;
    }
    // The camera's distance label: it follows the white stem below the
    // camera, and its text is the camera's ground distance from the
    // takeoff grid's centre, updated every frame. Created once — the
    // measurement labels are rebuilt on every count change, this one
    // is not.
    var camLabelEl = makeLabel('white', '');
    function clearLabels() {
        var kids = measureLabelsEl.children;
        for (var i = kids.length - 1; i >= 0; i--) {
            if (kids[i] !== camLabelEl)
                measureLabelsEl.removeChild(kids[i]);
        }
        measureLabels = [];
    }
    // Camera marker: a white stem on the ground directly below the
    // camera, so where the viewer is standing can be read off the
    // sightline. Its label (updated every frame) gives the camera's
    // distance from the takeoff grid.
    var camMarker = new THREE.Group();
    camMarker.add(dashedLine([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 8, 0)], 0xffffff));
    var camDot = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    camDot.position.set(0, 8, 0);
    camMarker.add(camDot);
    scene.add(camMarker);
    var measureOn = true;
    function setMeasurements(on) {
        measureOn = on;
        measureGroup.visible = on;
        measureLabelsEl.style.display = on ? '' : 'none';
    }
    function updateMeasureLabels() {
        if (!measureOn)
            return;
        var w = container.clientWidth, h = container.clientHeight;
        var v = new THREE.Vector3();
        measureLabels.forEach(function (item) {
            v.copy(item.anchor).project(camera);
            var visible = v.z < 1; // in front of the camera
            item.el.style.left = ((v.x * 0.5 + 0.5) * w) + 'px';
            item.el.style.top = ((-v.y * 0.5 + 0.5) * h) + 'px';
            item.el.style.display = visible ? '' : 'none';
        });
    }
    function updateCamMarker() {
        var cx = camera.position.x, cz = camera.position.z;
        camMarker.position.set(cx, 0, cz);
        camMarker.visible = measureOn;
        var dist = Math.round(Math.hypot(cx, cz));
        camLabelEl.textContent = 'Camera · ' + dist + ' m from the takeoff grid';
        var w = container.clientWidth, h = container.clientHeight;
        var v = new THREE.Vector3(cx, 9, cz).project(camera);
        camLabelEl.style.left = ((v.x * 0.5 + 0.5) * w) + 'px';
        camLabelEl.style.top = ((-v.y * 0.5 + 0.5) * h) + 'px';
        camLabelEl.style.display = (measureOn && v.z < 1) ? '' : 'none';
    }
    // ---- Camera: orbit around the formation centre. ----
    // The formation is centred on the show altitude, so the target is
    // the middle of the picture, not the ground.
    var target = new THREE.Vector3(0, currentOptions.altitude, 0);
    var orbit = { theta: 0, phi: 1.55, radius: 100 };
    var goal = null;
    // ---- Count slider: the palette the regenerated points cycle. ----
    // The workbench colours each dot when the formation is set (the
    // palette in force, override included), so the saved points carry
    // the colours. Fresh points from a shape function carry none
    // (except heartPair and treePts, which colour their own), so the
    // slider re-applies the loaded design's colours in first-appearance
    // order — the palette, as saved. Fixed at load, so it cannot drift
    // as the count is dragged back and forth — but it belongs to the
    // loaded formation, so picking another show resets it (below) and
    // the new shape gets its own palette.
    var countPalette = null;
    if (shape && shape !== 'heart') {
        countPalette = [];
        loaded.design.points.forEach(function (p) {
            var c = (p && p.c) || '#ffffff';
            if (countPalette.indexOf(c) === -1)
                countPalette.push(c);
        });
        if (!countPalette.length)
            countPalette = ['#ffffff'];
    }
    function colourPoints(pts) {
        // The saved palette, as loaded — a workbench palette override
        // included. When the loaded design is the hearts demo, there is
        // no saved palette (hearts colour themselves), so fresh points
        // would stay white; fall back to the shape's own palette instead.
        // Points that already carry their own colour (the hearts' two
        // tones, the tree's gold star and ornaments) keep it — the
        // palette only fills in dots the shape function left uncoloured.
        // Without the guard, dragging the count slider recoloured the
        // right heart pink, and picking another show after a tree
        // coloured the snowflake green and red.
        var palette = countPalette || (shape && WHENWHERE_CONFIG.PALETTES[shape]) || ['#ffffff'];
        pts.forEach(function (p, i) { if (!p.c)
            p.c = palette[i % palette.length]; });
    }
    var shapeSelect = document.getElementById('shapeSelect');
    var countRow = document.getElementById('countRow');
    var countRange = document.getElementById('countRange');
    var countValue = document.getElementById('countValue');
    var altRange = document.getElementById('altRange');
    var altValue = document.getElementById('altValue');
    var pitchRange = document.getElementById('pitchRange');
    var pitchValue = document.getElementById('pitchValue');
    var pulseCheck = document.getElementById('pulseCheck');
    var rotateCheck = document.getElementById('rotateCheck');
    var pulsePeriodRange = document.getElementById('pulsePeriodRange');
    var pulsePeriodValue = document.getElementById('pulsePeriodValue');
    var previewWarning = document.getElementById('previewWarning');
    // A "back to the previous page" link at the top: when the preview
    // was reached in the same tab there is history to go back to; when
    // it opened in its own tab (as both entry buttons do) there is
    // none, so the link's href is the page that sent you here — the
    // workbench when the preview came from it, the main site when it
    // came from the studio or a direct visit (the workbench is unlisted,
    // so it is never the fallback for a visitor who arrived on their
    // own). The static href in the HTML is the main site for the same
    // reason: it is what a no-script click follows.
    var backLink = document.getElementById('previewBackLink');
    if (backLink) {
        backLink.setAttribute('href', loaded.from === 'workbench' ? 'workbench/index.html' : 'index.html');
        backLink.addEventListener('click', function (e) {
            if (history.length > 1) {
                e.preventDefault();
                history.back();
            }
        });
    }
    // The warning line under the sliders: the bottom drones below
    // ground, or the highest drone above the FAA ceiling (from the
    // rules file, 120 m unless a venue waiver raises it). The fix it
    // names depends on what can change — shapes can drop the count,
    // words can only move the altitude.
    function updateWarning() {
        if (!stats)
            return;
        var ceiling = (typeof WHENWHERE_RULES_EFFECTIVE !== 'undefined' && WHENWHERE_RULES_EFFECTIVE.maxAltitudeMeters) || 120;
        var canCount = !!(shape && SHAPE_FNS[shape] && !FIXED_COUNT[shape]);
        var msgs = [];
        if (stats.minHeight < 0) {
            msgs.push('⚠ The bottom drones sit below ground — raise the centre altitude' + (canCount ? ', or lower the drone count' : '') + '.');
        }
        if (stats.maxHeight > ceiling) {
            msgs.push('⚠ The highest drone is above the ' + ceiling + ' m FAA ceiling — lower the centre altitude' + (canCount ? ', or lower the drone count' : '') + '.');
        }
        previewWarning.textContent = msgs.join(' ');
        previewWarning.hidden = msgs.length === 0;
    }
    // ---- buildShowState: (re)build everything the show defines. ----
    // Called once at load and again whenever the count slider changes.
    // The show is built with the same WhenWhereSkyc.buildShow the .skyc
    // export uses, so the 3D picture is the same show that flies. The
    // timeline keeps its place when it fits the new show — but the clock
    // belongs to the show, not the page: the timeline's ruler, bands and
    // label follow the new total, and a time past the new end restarts
    // from takeoff. Before, neither was refreshed on a rebuild, so
    // switching from a 2:07 word show to the 1:30 hearts at 1:32 left
    // the label reading "1:32 / 2:07" on a 1:30 show, the slider capped
    // at the old total, and the next frame silently restarted the show.
    // The guard skips the first build at load, before the timeline
    // controls exist — the init below sets them up from the same total.
    function buildShowState(design) {
        currentDesign = design;
        // The shape key (from the saved design) rides along so the
        // baked-in effects apply: the Starburst grows and shrinks, the
        // Grand finale rotates. The count slider rebuilds with a fresh
        // {name, points} design, so the key is attached here, not by the
        // caller. A word design carries its slides the same way.
        var designWithShape = { name: design.name, points: design.points };
        if (shape)
            designWithShape.shape = shape;
        if (design.slides)
            designWithShape.slides = design.slides;
        var built = WhenWhereSkyc.buildShow(designWithShape, currentOptions);
        show = built.show;
        stats = built.stats;
        slideSchedule = built.slides;
        total = stats.totalSeconds;
        if (timeline) {
            if (t >= total)
                t = 0;
            renderTimeline();
        }
        drones = show.swarm.drones;
        n = drones.length;
        // Per-drone trajectory waypoints.
        trajs = drones.map(function (d) { return d.settings.trajectory.points; });
        // The formation's actual bounding box, from the trajectory points
        // in the show segment (Skybrush [x, y, z] -> Three.js [-y, z, x]).
        // This is the picture as it flies — NOT the design canvas
        // (stats.width / stats.height), which is the full area the design
        // could occupy. The hearts, for instance, are 70.2m wide on a
        // 205.9m canvas. Every show-segment waypoint counts, not just the
        // first hold: a rotating shape sweeps a disc, and a word sweeps
        // every slide, so the box is the swept extent, not the starting
        // pose. Static shapes have two identical hold points, so their
        // box is unchanged.
        minBX = Infinity;
        maxBX = -Infinity;
        minBY = Infinity;
        maxBY = -Infinity;
        for (var b = 0; b < n; b++) {
            var tpts = trajs[b];
            for (var k = 0; k < tpts.length; k++) {
                if (tpts[k][0] < 30 || tpts[k][0] > total - 30)
                    continue;
                var fp = tpts[k][1]; // Skybrush [x (front), y (left), z (up)] in the show
                var bx = -fp[1];
                var by = fp[2];
                if (bx < minBX)
                    minBX = bx;
                if (bx > maxBX)
                    maxBX = bx;
                if (by < minBY)
                    minBY = by;
                if (by > maxBY)
                    maxBY = by;
            }
        }
        bboxW = Math.max(maxBX - minBX, 1);
        bboxH = Math.max(maxBY - minBY, 1);
        statsEl.textContent = stats.drones + ' drones · ' + round1(bboxW) + 'm wide · ' + round1(bboxH) + 'm tall · ' + stats.minHeight + '–' + stats.maxHeight + 'm above ground · ' + fmtTime(total) + ' total'
            + (loaded.fromSaved ? '' : ' · demo formation — open it from the workbench or the studio to preview your design');
        // Fresh drone arrays for this count, on a new geometry.
        positions = new Float32Array(n * 3);
        colors = new Float32Array(n * 3);
        var newGeo = new THREE.BufferGeometry();
        newGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        newGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        if (droneGeo)
            droneGeo.dispose();
        droneGeo = newGeo;
        dronePoints.geometry = droneGeo;
        // Fit the formation plus the measurement lines around it (and the
        // ground below, so the takeoff grid is in frame), so the dimensions
        // are visible when the measurements are on. The vertical span runs
        // from the ground to the top dimension line; the width also covers
        // the buffer circle — and the top-height line, which sits one
        // margin further right than the centre-altitude line.
        var altTop = currentOptions.altitude;
        bufferRadius = bboxW / 2 + stats.maxHeight * bufferRate;
        var fitH = (maxBY + MMARGIN) - 0;
        var fitW = Math.max(bboxW + 3 * MMARGIN, 2 * bufferRadius);
        // The opening camera stands at least a stand-off past the buffer
        // edge — never closer than the fit, never inside the clear zone.
        // Folding it into fitRadius keeps the opening view, the Audience
        // and Side buttons, and reset all on the same distance.
        fitRadius = Math.max(Math.max(fitH / (2 * halfFovTan), fitW / (2 * halfFovTan * aspect)) * 1.15, bufferRadius + CAMERA_STANDOFF_METRES);
        // Measurements, rebuilt for this count: width across the top of
        // the picture (gold), height down the left (cyan), the centre
        // altitude from the ground (green), the takeoff grid's footprint
        // on the ground (white/grey), the sightline out towards the
        // audience with a mark every 50 m (orange), and the safety-buffer
        // circle — the clear ground around the show (red).
        clearGroup(measureGroup);
        var centreY = (minBY + maxBY) / 2;
        // Width: across the top of the picture, gold.
        var widthY = maxBY + MMARGIN;
        measureGroup.add(dashedLine([new THREE.Vector3(minBX, widthY, 0), new THREE.Vector3(maxBX, widthY, 0)], 0xffc94d));
        measureGroup.add(tick(minBX, widthY, 0, false, 0xffc94d));
        measureGroup.add(tick(maxBX, widthY, 0, false, 0xffc94d));
        // Height: down the left side, cyan.
        var heightX = minBX - MMARGIN;
        measureGroup.add(dashedLine([new THREE.Vector3(heightX, minBY, 0), new THREE.Vector3(heightX, maxBY, 0)], 0x8fd8ff));
        measureGroup.add(tick(heightX, minBY, 0, true, 0x8fd8ff));
        measureGroup.add(tick(heightX, maxBY, 0, true, 0x8fd8ff));
        // Centre altitude: ground to the picture's centre, green, at the right.
        var altX = maxBX + MMARGIN;
        measureGroup.add(dashedLine([new THREE.Vector3(altX, 0, 0), new THREE.Vector3(altX, altTop, 0)], 0x7dffcb));
        measureGroup.add(tick(altX, 0, 0, true, 0x7dffcb));
        measureGroup.add(tick(altX, altTop, 0, true, 0x7dffcb));
        // Top height: ground to the highest drone, purple, one margin
        // further right than the centre-altitude line, so the two
        // ground-anchored measurements read side by side. This is the
        // number the ceiling warning is about.
        var topX = maxBX + 2 * MMARGIN;
        measureGroup.add(dashedLine([new THREE.Vector3(topX, 0, 0), new THREE.Vector3(topX, maxBY, 0)], 0xd8a0ff));
        measureGroup.add(tick(topX, 0, 0, true, 0xd8a0ff));
        measureGroup.add(tick(topX, maxBY, 0, true, 0xd8a0ff));
        // Takeoff grid: the footprint on the ground, white/grey.
        var gw = (stats.gridWidth || 0) / 2, gd = (stats.gridDepth || 0) / 2;
        var gy = 0.15; // just above the ground, so it is not z-fighting
        if (gw > 0 && gd > 0) {
            measureGroup.add(dashedLine([
                new THREE.Vector3(-gw, gy, -gd), new THREE.Vector3(gw, gy, -gd),
                new THREE.Vector3(gw, gy, gd), new THREE.Vector3(-gw, gy, gd),
                new THREE.Vector3(-gw, gy, -gd),
            ], 0xd5d9ea));
        }
        // Sightline: a straight line out from the takeoff grid towards the
        // audience (and past them), so the viewing distance can be read
        // off. Orange, dashed, with a tick and a label every 50 m,
        // measured from the takeoff grid's centre. The audience stands at
        // +z, so the line runs that way.
        var sightColor = 0xff9f43;
        if (gw > 0 && gd > 0) {
            measureGroup.add(dashedLine([new THREE.Vector3(0, gy, gd), new THREE.Vector3(0, gy, SIGHT_LEN)], sightColor));
            for (var sd = SIGHT_STEP; sd <= SIGHT_LEN; sd += SIGHT_STEP) {
                measureGroup.add(tick(0, gy, sd, true, sightColor));
            }
        }
        // Safety buffer: the clear ground around the show that must stay
        // free of uninvolved people and obstacles. A red dashed circle on
        // the ground, centred on the takeoff grid — the formation's
        // half-width plus the altitude-scaled buffer (see bufferRadius).
        // It runs through the sightline, so the viewing distance and the
        // keep-clear zone can be read together.
        var bufferPts = [];
        for (var bi = 0; bi <= BUFFER_SEG; bi++) {
            var ba = (bi / BUFFER_SEG) * Math.PI * 2;
            bufferPts.push(new THREE.Vector3(Math.cos(ba) * bufferRadius, gy, Math.sin(ba) * bufferRadius));
        }
        measureGroup.add(dashedLine(bufferPts, 0xff5a5a));
        // Labels, rebuilt for this count (the camera label is not one of
        // these — it is created once and survives the rebuild).
        clearLabels();
        measureLabels = [
            { el: makeLabel('gold', round1(bboxW) + ' m wide'), anchor: new THREE.Vector3((minBX + maxBX) / 2, widthY, 0) },
            { el: makeLabel('cyan', round1(bboxH) + ' m tall'), anchor: new THREE.Vector3(heightX, centreY, 0) },
            { el: makeLabel('green', altTop + ' m centre · ' + round1(minBY) + '–' + round1(maxBY) + ' m above ground'), anchor: new THREE.Vector3(altX, altTop / 2, 0) },
            { el: makeLabel('purple', round1(maxBY) + ' m to the top drone'), anchor: new THREE.Vector3(topX, maxBY / 2, 0) },
        ];
        if (gw > 0 && gd > 0) {
            measureLabels.push({ el: makeLabel('grey', 'Takeoff grid ' + stats.gridWidth + ' m × ' + stats.gridDepth + ' m'), anchor: new THREE.Vector3(0, gy, -gd) });
            for (var sd2 = SIGHT_STEP; sd2 <= SIGHT_LEN; sd2 += SIGHT_STEP) {
                measureLabels.push({ el: makeLabel('orange', sd2 + ' m'), anchor: new THREE.Vector3(0, gy, sd2) });
            }
        }
        measureLabels.push({ el: makeLabel('red', 'Safety buffer — keep clear · ' + Math.round(bufferRadius) + ' m radius'), anchor: new THREE.Vector3(-bufferRadius, gy, 0) });
        // Re-fit the camera on the new show, centred on the picture: a
        // count or altitude change is a new show, so the view starts from
        // the audience fit again (any pan or zoom is reset with it).
        target.set(0, currentOptions.altitude, 0);
        orbit.radius = fitRadius;
        goal = null;
        updateWarning();
    }
    // First build: the show as loaded (or the hearts demo).
    buildShowState(loaded.design);
    function applyOrbit() {
        var sp = Math.sin(orbit.phi);
        camera.position.set(target.x + orbit.radius * sp * Math.sin(orbit.theta), target.y + orbit.radius * Math.cos(orbit.phi), target.z + orbit.radius * sp * Math.cos(orbit.theta));
        // Never let the camera sink under the ground: at a low angle and
        // a long radius the orbit math would put it below y = 0, so
        // clamp it to eye height and let it look up at the picture.
        if (camera.position.y < 2)
            camera.position.y = 2;
        camera.lookAt(target);
    }
    function setView(name) {
        if (name === 'top')
            goal = { theta: 0, phi: 0.18, radius: fitRadius * 1.25 };
        else if (name === 'side')
            goal = { theta: Math.PI / 2, phi: 1.55, radius: fitRadius };
        else
            goal = { theta: 0, phi: 1.55, radius: fitRadius };
        document.querySelectorAll('.views button').forEach(function (b) {
            b.setAttribute('aria-pressed', b.getAttribute('data-view') === name ? 'true' : 'false');
        });
    }
    document.querySelectorAll('.views button').forEach(function (b) {
        b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
    });
    // ---- Manual view control: pan, zoom, reset. ----
    // How many metres one screen pixel is at the target's distance,
    // so a drag or a button press moves the picture by the same amount
    // on screen whatever the zoom.
    function metersPerPixel() {
        return (2 * orbit.radius * Math.tan((camera.fov * Math.PI / 180) / 2)) / container.clientHeight;
    }
    // Move the picture on screen by (dx, dy) pixels: positive dx moves
    // it right, positive dy moves it down — the drag convention, so
    // the content follows the pointer (and the on-screen arrows and
    // the arrow keys move it the way they point).
    function panBy(dxPx, dyPx) {
        var mpp = metersPerPixel();
        var forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        var worldUp = new THREE.Vector3(0, 1, 0);
        var right = new THREE.Vector3().crossVectors(forward, worldUp);
        if (right.lengthSq() < 1e-6)
            right.set(1, 0, 0);
        right.normalize();
        var up = new THREE.Vector3().crossVectors(right, forward).normalize();
        target.addScaledVector(right, -dxPx * mpp);
        target.addScaledVector(up, dyPx * mpp);
    }
    function zoomBy(factor) {
        orbit.radius = Math.max(25, Math.min(900, orbit.radius * factor));
    }
    // Back to the audience view, centred on the picture.
    function resetView() {
        target.set(0, currentOptions.altitude, 0);
        goal = { theta: 0, phi: 1.55, radius: fitRadius };
        document.querySelectorAll('.views button').forEach(function (b) {
            b.setAttribute('aria-pressed', b.getAttribute('data-view') === 'audience' ? 'true' : 'false');
        });
    }
    // Drag to orbit, wheel to zoom, two-finger pinch to zoom.
    // Right-drag (or Shift-drag) moves the view instead of orbiting.
    var canvas = renderer.domElement;
    var pointers = new Map();
    var lastPinch = 0;
    var dragMode = 'orbit';
    canvas.addEventListener('pointerdown', function (e) {
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        goal = null;
        dragMode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
        if (pointers.size === 2) {
            var pts = Array.from(pointers.values());
            lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        }
    });
    canvas.addEventListener('pointermove', function (e) {
        if (!pointers.has(e.pointerId))
            return;
        var prev = pointers.get(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 1) {
            if (dragMode === 'pan') {
                panBy(e.clientX - prev.x, e.clientY - prev.y);
            }
            else {
                orbit.theta -= (e.clientX - prev.x) * 0.005;
                orbit.phi = Math.max(0.08, Math.min(1.85, orbit.phi - (e.clientY - prev.y) * 0.005));
            }
        }
        else if (pointers.size === 2) {
            var pts = Array.from(pointers.values());
            var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (lastPinch > 0 && d > 0)
                orbit.radius = Math.max(25, Math.min(900, orbit.radius * (lastPinch / d)));
            lastPinch = d;
        }
    });
    function endPointer(e) { pointers.delete(e.pointerId); lastPinch = 0; dragMode = 'orbit'; }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    // No context menu on right-drag: the right button pans instead.
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('wheel', function (e) {
        e.preventDefault();
        goal = null;
        orbit.radius = Math.max(25, Math.min(900, orbit.radius * (1 + e.deltaY * 0.001)));
    }, { passive: false });
    // On-screen controls (the pad at the bottom right of the sky).
    // A press moves one step at once, so a tap moves a visible amount;
    // holding keeps moving (the flags are read every frame). Without
    // the step, a tap only applied a few frames of the per-second rate
    // and looked like nothing happened.
    //
    // The arrows move the CAMERA, so the picture shifts the opposite
    // way — up raises the camera, so the picture moves down; right
    // moves the camera right, so the picture moves left. That is the
    // way a camera (and a map) behaves, and the way the arrows read.
    var held = { zoomIn: false, zoomOut: false, up: false, down: false, left: false, right: false };
    function stepHeld(key) {
        if (key === 'zoomIn')
            zoomBy(0.85);
        else if (key === 'zoomOut')
            zoomBy(1.18);
        else {
            var step = container.clientHeight * 0.08; // 8% of the view
            if (key === 'up')
                panBy(0, step);
            else if (key === 'down')
                panBy(0, -step);
            else if (key === 'left')
                panBy(step, 0);
            else if (key === 'right')
                panBy(-step, 0);
        }
    }
    function bindHold(el, key) {
        if (!el)
            return;
        el.addEventListener('pointerdown', function (e) { e.preventDefault(); held[key] = true; stepHeld(key); });
    }
    bindHold(document.getElementById('zoomInBtn'), 'zoomIn');
    bindHold(document.getElementById('zoomOutBtn'), 'zoomOut');
    document.querySelectorAll('[data-pan]').forEach(function (b) {
        bindHold(b, b.getAttribute('data-pan'));
    });
    // Any release anywhere stops every held button (so a drag off a
    // button cannot leave the view drifting).
    window.addEventListener('pointerup', function () { for (var k in held)
        held[k] = false; });
    window.addEventListener('pointercancel', function () { for (var k in held)
        held[k] = false; });
    document.getElementById('resetViewBtn').addEventListener('click', resetView);
    // Keyboard: arrows move the view, + / - zoom, 0 resets, Space
    // plays/pauses. Ignored while typing in a field (so the arrows
    // still scrub the timeline when it has focus), and Space is
    // ignored on a button (so it does not both click it and pause).
    document.addEventListener('keydown', function (e) {
        var tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA')
            return;
        var step = container.clientHeight * 0.08; // 8% of the view per press
        var handled = true;
        if (e.key === 'ArrowUp')
            panBy(0, step);
        else if (e.key === 'ArrowDown')
            panBy(0, -step);
        else if (e.key === 'ArrowLeft')
            panBy(step, 0);
        else if (e.key === 'ArrowRight')
            panBy(-step, 0);
        else if (e.key === '+' || e.key === '=')
            zoomBy(0.85);
        else if (e.key === '-' || e.key === '_')
            zoomBy(1.18);
        else if (e.key === '0')
            resetView();
        else if (e.key === ' ' && tag !== 'BUTTON')
            setPlaying(!playing);
        else
            handled = false;
        if (handled)
            e.preventDefault();
    });
    // ---- Timeline: play / pause / scrub. ----
    // The show flies once and stops at the end — pressing Play then
    // replays it from takeoff. It used to loop silently, so a show left
    // playing never ended and a switch mid-show restarted without
    // warning.
    var timeline = document.getElementById('timeline');
    var timelineRuler = document.getElementById('timelineRuler');
    var timelineTrack = document.getElementById('timelineTrack');
    var timelinePlayhead = document.getElementById('timelinePlayhead');
    var timeLabel = document.getElementById('timeLabel');
    var playBtn = document.getElementById('playBtn');
    var dimToggle = document.getElementById('dimToggle');
    var measureToggle = document.getElementById('measureToggle');
    measureToggle.addEventListener('change', function () { setMeasurements(measureToggle.checked); });
    setMeasurements(measureToggle.checked);
    var t = 0;
    var playing = true;
    var scrubbing = false;
    var wasPlaying = false;
    // Snap targets: every 5s, plus every segment boundary (the gold
    // bars). A click within a second of one lands on it exactly.
    var snapPoints = [];
    function setPlaying(p) {
        // Pressing Play at the end of the show replays it from takeoff.
        if (p && t >= total) {
            t = 0;
            updateTimeLabel();
        }
        playing = p;
        playBtn.textContent = playing ? 'Pause' : 'Play';
    }
    playBtn.addEventListener('click', function () { setPlaying(!playing); });
    function updateTimeLabel() {
        timeLabel.textContent = fmtTime(t) + ' / ' + fmtTime(total);
        if (timelinePlayhead)
            timelinePlayhead.style.left = (total > 0 ? (t / total) * 100 : 0) + '%';
        if (timeline) {
            timeline.setAttribute('aria-valuenow', String(Math.round(t * 10) / 10));
            timeline.setAttribute('aria-valuetext', fmtTime(t) + ' of ' + fmtTime(total));
        }
    }
    // ---- The timeline: a video-editor ruler, not a plain slider. ----
    // The ruler marks every 10s (minor ticks every 5s); the track is
    // shaded by segment — takeoff and landing dim, each hold gold with
    // its moment's name, each dark reconfigure black — and a gold bar
    // stands at every segment boundary. Click to seek, drag to scrub,
    // and a click within a second of a 5s mark or a boundary snaps
    // onto it. Rebuilt on every show rebuild, so the bands always
    // match the show on screen.
    function renderTimeline() {
        if (!timeline || !timelineRuler || !timelineTrack)
            return;
        timelineRuler.innerHTML = '';
        for (var s = 0; s <= total; s += 5) {
            var pct = (s / total) * 100;
            if (s % 10 === 0 || s === total) {
                var lab = document.createElement('span');
                lab.className = 'tl-tick';
                lab.style.left = pct + '%';
                lab.textContent = fmtTime(s);
                timelineRuler.appendChild(lab);
            }
            else {
                var tick = document.createElement('span');
                tick.className = 'tl-minor';
                tick.style.left = pct + '%';
                timelineRuler.appendChild(tick);
            }
        }
        // The end of the show gets its own label when the total is not a
        // multiple of 5 — a 127s show ends at 2:07, not 2:00.
        if (total % 5 !== 0) {
            var endLab = document.createElement('span');
            endLab.className = 'tl-tick';
            endLab.style.left = '100%';
            endLab.textContent = fmtTime(total);
            timelineRuler.appendChild(endLab);
        }
        var old = timelineTrack.querySelectorAll('.timeline-band, .timeline-snap');
        for (var o = 0; o < old.length; o++)
            old[o].remove();
        var bands = [{ start: 0, end: 30, cls: 'timeline-band-takeoff' }];
        for (var i = 0; i < slideSchedule.length; i++) {
            var w = slideSchedule[i];
            bands.push({ start: w.startSeconds, end: w.endSeconds, cls: 'timeline-band-hold', label: w.label });
            if (i + 1 < slideSchedule.length)
                bands.push({ start: w.endSeconds, end: slideSchedule[i + 1].startSeconds, cls: 'timeline-band-transit' });
        }
        bands.push({ start: total - 30, end: total, cls: 'timeline-band-landing' });
        snapPoints = [];
        for (var g = 0; g <= total; g += 5)
            snapPoints.push(g);
        for (var b = 0; b < bands.length; b++) {
            var band = document.createElement('div');
            band.className = 'timeline-band ' + bands[b].cls;
            band.style.left = (bands[b].start / total) * 100 + '%';
            band.style.width = ((bands[b].end - bands[b].start) / total) * 100 + '%';
            if (bands[b].label && (bands[b].end - bands[b].start) / total >= 0.08) {
                var bl = document.createElement('span');
                bl.className = 'timeline-band-label';
                bl.textContent = bands[b].label;
                band.appendChild(bl);
            }
            timelineTrack.appendChild(band);
            var edge = bands[b].start;
            if (edge > 0 && edge < total) {
                if (snapPoints.indexOf(edge) === -1)
                    snapPoints.push(edge);
                var bar = document.createElement('div');
                bar.className = 'timeline-snap';
                bar.style.left = (edge / total) * 100 + '%';
                timelineTrack.appendChild(bar);
            }
        }
        snapPoints.sort(function (a, b) { return a - b; });
        timeline.setAttribute('aria-valuemax', String(total));
        updateTimeLabel();
    }
    function snapTime(v) {
        for (var i = 0; i < snapPoints.length; i++) {
            if (Math.abs(v - snapPoints[i]) <= 1)
                return snapPoints[i];
        }
        return v;
    }
    function seekFromPointer(e) {
        var rect = timelineTrack.getBoundingClientRect();
        var f = (e.clientX - rect.left) / rect.width;
        f = Math.max(0, Math.min(1, f));
        t = snapTime(f * total);
        updateTimeLabel();
    }
    timeline.addEventListener('pointerdown', function (e) {
        wasPlaying = playing;
        setPlaying(false);
        scrubbing = true;
        try {
            timeline.setPointerCapture(e.pointerId);
        }
        catch (err) { /* a synthetic event carries no live pointer to capture */ }
        seekFromPointer(e);
    });
    timeline.addEventListener('pointermove', function (e) {
        if (scrubbing)
            seekFromPointer(e);
    });
    timeline.addEventListener('pointerup', function () {
        scrubbing = false;
        if (wasPlaying)
            setPlaying(true);
    });
    window.addEventListener('pointerup', function () { scrubbing = false; });
    timeline.addEventListener('keydown', function (e) {
        var step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowLeft') {
            t = Math.max(0, t - step);
            updateTimeLabel();
            e.preventDefault();
            e.stopPropagation();
        }
        else if (e.key === 'ArrowRight') {
            t = Math.min(total, t + step);
            updateTimeLabel();
            e.preventDefault();
            e.stopPropagation();
        }
        else if (e.key === 'Home') {
            t = 0;
            updateTimeLabel();
            e.preventDefault();
            e.stopPropagation();
        }
        else if (e.key === 'End') {
            t = total;
            updateTimeLabel();
            e.preventDefault();
            e.stopPropagation();
        }
    });
    renderTimeline();
    // Skybrush [x (front), y (left), z (up)] -> Three.js (-y, z, x).
    function sampleDrone(i, time) {
        var p = WhenWhereSkyc.sampleTrajectory(trajs[i], time);
        return [-p[1], p[2], p[0]];
    }
    function updateDrones(time) {
        var dim = dimToggle.checked ? DIM : 0;
        // Which moment is on screen, if any: a slide's hold shows its
        // colours (breathing with the light pulse when that is on); the
        // takeoff, the dark reconfigures and the landing show the drones
        // dim (or dark, when the dim box is unchecked). A drone parked
        // for a slide reads black in that slide's colours, so it flies
        // dark, as it really does.
        var slide = null;
        for (var s = 0; s < slideSchedule.length; s++) {
            if (time >= slideSchedule[s].startSeconds && time < slideSchedule[s].endSeconds) {
                slide = slideSchedule[s];
                break;
            }
        }
        for (var i = 0; i < n; i++) {
            var p = sampleDrone(i, time);
            positions[i * 3] = p[0];
            positions[i * 3 + 1] = p[1];
            positions[i * 3 + 2] = p[2];
            if (slide) {
                // Full formation colour for the whole hold — unless the
                // opt-in light pulse is on, in which case the lights breathe
                // on the chosen period, the same factor the exported light
                // program uses, counted from this slide's hold. The
                // Starburst's size pulse is a change of size, and it lives in
                // the trajectory, so the positions above already carry it.
                var c = slide.colours[i];
                var f = currentOptions.lightPulse
                    ? WhenWhereSkyc.pulseFactor(time - slide.startSeconds, currentOptions.lightPulsePeriodSeconds || 4) : 1;
                colors[i * 3] = (c[0] / 255) * f;
                colors[i * 3 + 1] = (c[1] / 255) * f;
                colors[i * 3 + 2] = (c[2] / 255) * f;
            }
            else {
                colors[i * 3] = dim;
                colors[i * 3 + 1] = dim * 0.92;
                colors[i * 3 + 2] = dim * 0.85;
            }
        }
        droneGeo.attributes.position.needsUpdate = true;
        droneGeo.attributes.color.needsUpdate = true;
    }
    function resize() {
        var w = container.clientWidth;
        var h = container.clientHeight;
        if (!w || !h)
            return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }
    window.addEventListener('resize', resize);
    var last = performance.now();
    function frame(now) {
        var dt = Math.max(0, Math.min((now - last) / 1000, 0.1));
        last = now;
        if (playing && !scrubbing) {
            t += dt;
            if (t >= total) {
                t = total;
                setPlaying(false);
            }
            updateTimeLabel();
        }
        // The title names the moment on screen: the slide's name during
        // its hold, the show's name while taking off, reconfiguring or
        // landing.
        var titleNow = '3D Preview — ' + showName;
        for (var ts = 0; ts < slideSchedule.length; ts++) {
            if (t >= slideSchedule[ts].startSeconds && t < slideSchedule[ts].endSeconds) {
                titleNow = '3D Preview — ' + slideSchedule[ts].name;
                break;
            }
        }
        setTitle(titleNow);
        // Held on-screen buttons: zoom and pan keep moving while held.
        if (held.zoomIn)
            zoomBy(Math.exp(-0.5 * dt));
        if (held.zoomOut)
            zoomBy(Math.exp(0.5 * dt));
        var panRate = container.clientHeight * 0.4; // px per second
        if (held.up)
            panBy(0, panRate * dt);
        if (held.down)
            panBy(0, -panRate * dt);
        if (held.left)
            panBy(panRate * dt, 0);
        if (held.right)
            panBy(-panRate * dt, 0);
        if (goal) {
            orbit.theta += (goal.theta - orbit.theta) * 0.12;
            orbit.phi += (goal.phi - orbit.phi) * 0.12;
            orbit.radius += (goal.radius - orbit.radius) * 0.12;
            if (Math.abs(goal.theta - orbit.theta) < 0.001 && Math.abs(goal.phi - orbit.phi) < 0.001 && Math.abs(goal.radius - orbit.radius) < 0.5)
                goal = null;
        }
        updateDrones(t);
        applyOrbit();
        updateMeasureLabels();
        updateCamMarker();
        renderer.render(scene, camera);
    }
    updateTimeLabel();
    applyOrbit();
    renderer.setAnimationLoop(frame);
    // ---- Drone count slider: rebuild the show at a new count. ----
    // Only for the built-in shapes with a resizable count — words have
    // no shape key, so the row stays hidden for them (and for old
    // saves), and the bead-pattern snowflake's count is fixed at 95.
    // The readout updates at once while dragging; the rebuild is
    // debounced so the drag stays smooth. The timeline keeps its time
    // and playing state when the time fits the rebuilt show; a time
    // past the new end restarts from takeoff (buildShowState handles that).
    function setCount(count) {
        if (!shape || !SHAPE_FNS[shape] || FIXED_COUNT[shape])
            return;
        count = Math.max(COUNT_MIN, Math.min(COUNT_MAX, count));
        count = Math.round(count / COUNT_STEP) * COUNT_STEP;
        countRange.value = String(count);
        countValue.textContent = String(count);
        var pts = SHAPE_FNS[shape](count);
        colourPoints(pts);
        buildShowState({ name: showName, points: pts });
    }
    // The count slider is wired whether or not a shape loaded — setCount
    // no-ops without one — and the row is shown only for the built-in
    // shapes with a resizable count, so picking a show from the picker
    // (from a word) can reveal it.
    var rebuildTimer = null;
    countRange.addEventListener('input', function () {
        var count = Number(countRange.value);
        countValue.textContent = String(count);
        if (rebuildTimer)
            clearTimeout(rebuildTimer);
        rebuildTimer = setTimeout(function () { setCount(count); }, 150);
    });
    if (shape && SHAPE_FNS[shape] && !FIXED_COUNT[shape]) {
        countRow.hidden = false;
        countRange.value = String(stats.drones);
        countValue.textContent = String(stats.drones);
    }
    // ---- Show picker: switch to any of the nine built-in shows, or back to the words. ----
    // Each show opens at its designed fleet count; the altitude keeps
    // its place and the timeline keeps its time when it fits the new
    // show, otherwise it restarts from takeoff. Words have no shape key, so the picker
    // starts on "Your words" for them — picking a show replaces the
    // word with that show, and picking "Your words" puts the loaded
    // (or last typed) word design back.
    function setShape(newShape) {
        if (!newShape)
            return;
        if (newShape === 'word') {
            // The word box is the way in: picking "Your words" with no
            // word design yet flies the message in the box (or the
            // placeholder — "Happy birthday" — when the box is empty), so
            // picking this show changes the sky like picking any other
            // show. Before, it only revealed the box and the sky kept
            // flying the old shape, which read as broken. With a design,
            // it restores it, as before.
            if (wordRow)
                wordRow.hidden = false;
            if (!wordDesign) {
                showWords(wordInput.value);
                return;
            }
            shape = null;
            showName = wordDesign.name;
            shapeSelect.value = 'word';
            setTitle('3D Preview — ' + showName);
            countRow.hidden = true;
            buildShowState(wordDesign);
            return;
        }
        if (!SHAPE_FNS[newShape])
            return;
        shape = newShape;
        showName = SHAPE_NAMES[newShape];
        shapeSelect.value = newShape;
        setTitle('3D Preview — ' + showName);
        countRow.hidden = !!FIXED_COUNT[newShape];
        if (wordRow)
            wordRow.hidden = true;
        // The saved palette belonged to the loaded formation, not to
        // this one — without the reset the new shape would fly in the
        // old shape's colours (a tree's greens on a snowflake).
        countPalette = null;
        if (FIXED_COUNT[newShape]) {
            // A fixed-count shape cannot go through setCount (it no-ops
            // for them, by design) — build its pattern directly.
            var fixedPts = SHAPE_FNS[newShape](WHENWHERE_CONFIG.FLEET[newShape]);
            colourPoints(fixedPts);
            buildShowState({ name: showName, points: fixedPts });
        }
        else {
            setCount(WHENWHERE_CONFIG.FLEET[newShape]);
        }
    }
    shapeSelect.value = shape || (wordDesign ? 'word' : '');
    shapeSelect.addEventListener('change', function () { setShape(shapeSelect.value); });
    // ---- Your words: type a message and fly it. ----
    // Rasterises the text with the workbench's settings (or the
    // Marcellus defaults), so the preview's words match the workbench's
    // — the font loads on demand first, the same way the workbench
    // loads it, because canvas measurements fall back to Georgia until
    // the face is really there. Long messages split into moments, and
    // the show flies each one with a dark reconfigure between them,
    // exactly as the export does.
    var wordInput = document.getElementById('wordInput');
    var wordShowBtn = document.getElementById('wordShowBtn');
    var wordRow = document.getElementById('wordRow');
    // The word box only shows when words are the show on screen — a
    // shape show has no use for it (it sat under every shape, as the
    // Snowflake screenshot showed). Picking "Your words" reveals it
    // and flies the message in the box (or the placeholder when the
    // box is empty); a loaded word design shows it from the start.
    // The dropdown's "Your words" entry is never disabled now: it is
    // the way to reach the box when no word design exists yet.
    if (wordRow)
        wordRow.hidden = !(wordDesign && !shape);
    if (loaded.word)
        wordInput.value = loaded.word.text;
    function applyWordSettings() {
        var T = GEO.tuning;
        T.font = wordSettings.font;
        T.weight = wordSettings.weight;
        T.size = wordSettings.size;
        T.perGlyph = wordSettings.perGlyph;
        T.minGap = wordSettings.minGap;
        T.sampleStep = wordSettings.sampleStep;
        T.threshold = wordSettings.threshold;
    }
    function ensureWordFont(done) {
        // Quotes stripped: the workbench quotes 'Press Start 2P' in the
        // stack because its "2P" starts with a digit (an unquoted family
        // name cannot), and the FontFace family itself is unquoted.
        var family = wordSettings.font.split(',')[0].replace(/^['"]|['"]$/g, '');
        var id = 'pv-font-' + family.replace(/\s+/g, '-');
        if (!document.getElementById(id)) {
            var link = document.createElement('link');
            link.id = id;
            link.rel = 'stylesheet';
            link.href = 'https://fonts.googleapis.com/css2?' + wordSettings.css2 + '&display=swap';
            document.head.appendChild(link);
        }
        var tries = 0;
        (function poll() {
            var faces = [];
            document.fonts.forEach(function (face) { if (face.family === family)
                faces.push(face); });
            if (faces.some(function (face) { return face.status === 'loaded'; })) {
                done();
                return;
            }
            if (tries++ >= 100) {
                done();
                return;
            }
            document.fonts.load(wordSettings.weight + ' ' + wordSettings.size + 'px "' + family + '"').catch(function () { return null; });
            setTimeout(poll, 100);
        })();
    }
    function buildWordDesign(text) {
        var shown = GEO.wordShow(text);
        if (!shown.slides.length)
            return null;
        var palette = WHENWHERE_CONFIG.PALETTES.word;
        var slides = shown.slides.map(function (slide, i) {
            var sname = '“' + slide.text + '” — your words in the sky';
            if (shown.slides.length > 1)
                sname += ' (' + (i + 1) + ' of ' + shown.slides.length + ')';
            return {
                name: sname,
                label: slide.text,
                points: slide.points.map(function (p, idx) {
                    return { x: p.x, y: p.y, c: palette[idx % palette.length] };
                }),
            };
        });
        var name = slides.length > 1
            ? '“' + shown.slides.map(function (s) { return s.text; }).join('” then “') + '” — your words in the sky (' + slides.length + ' moments)'
            : '“' + shown.slides[0].text + '” — your words in the sky';
        return { name: name, points: slides[0].points, slides: slides };
    }
    function showWords(text) {
        text = (text || '').trim();
        if (!text) {
            // The placeholder reads like a message ("Happy birthday") but
            // is not a value — clicking "Show my words" with an empty box
            // silently did nothing. Fly the placeholder instead, and put
            // it in the box so it reads as the message on screen.
            text = wordInput.placeholder || 'Happy birthday';
            wordInput.value = text;
        }
        text = text.toUpperCase();
        applyWordSettings();
        ensureWordFont(function () {
            var design = buildWordDesign(text);
            if (!design)
                return;
            wordDesign = design;
            if (wordRow)
                wordRow.hidden = false;
            shape = null;
            showName = design.name;
            shapeSelect.value = 'word';
            countRow.hidden = true;
            buildShowState(design);
            setTitle('3D Preview — ' + showName);
        });
    }
    wordShowBtn.addEventListener('click', function () { showWords(wordInput.value); });
    wordInput.addEventListener('keydown', function (e) { if (e.key === 'Enter')
        showWords(wordInput.value); });
    // ---- Centre altitude slider: move the picture up or down. ----
    // The formation points are untouched — only the centre altitude
    // changes, so this works for words as well as shapes. The readout
    // updates at once while dragging; the rebuild is debounced, as
    // with the count slider. The count (if any) is kept.
    function setAltitude(alt) {
        alt = Math.max(ALT_MIN, Math.min(ALT_MAX, alt));
        alt = Math.round(alt / ALT_STEP) * ALT_STEP;
        altRange.value = String(alt);
        altValue.textContent = alt + ' m';
        currentOptions.altitude = alt;
        buildShowState(currentDesign);
    }
    altRange.value = String(currentOptions.altitude);
    altValue.textContent = currentOptions.altitude + ' m';
    var altTimer = null;
    altRange.addEventListener('input', function () {
        var alt = Number(altRange.value);
        altValue.textContent = alt + ' m';
        if (altTimer)
            clearTimeout(altTimer);
        altTimer = setTimeout(function () { setAltitude(alt); }, 150);
    });
    // The pitch slider: tilts the picture toward the audience. A live
    // try-out like the altitude — it rebuilds the show with the tilt,
    // and works for words as well as shapes. The readout updates at
    // once while dragging; the rebuild is debounced.
    function setPitch(degrees) {
        degrees = Math.max(0, Math.min(45, degrees));
        degrees = Math.round(degrees / 5) * 5;
        pitchRange.value = String(degrees);
        pitchValue.textContent = degrees + '°';
        currentOptions.pitchDegrees = degrees;
        buildShowState(currentDesign);
    }
    pitchRange.value = String(currentOptions.pitchDegrees || 0);
    pitchValue.textContent = (currentOptions.pitchDegrees || 0) + '°';
    var pitchTimer = null;
    pitchRange.addEventListener('input', function () {
        var degrees = Number(pitchRange.value);
        pitchValue.textContent = degrees + '°';
        if (pitchTimer)
            clearTimeout(pitchTimer);
        pitchTimer = setTimeout(function () { setPitch(degrees); }, 150);
    });
    // ---- Light pulse: a live try-out of the opt-in breathe. ----
    // Starts at whatever the workbench saved (or off, for the demo and
    // old saves). Flipping it rebuilds the show with the pulse on or
    // off; the period slider rebuilds too, debounced like the others.
    // This only changes the preview — the workbench holds the setting
    // that gets exported.
    function setLightPulse(enabled, periodSeconds) {
        currentOptions.lightPulse = !!enabled;
        if (periodSeconds)
            currentOptions.lightPulsePeriodSeconds = periodSeconds;
        pulseCheck.checked = currentOptions.lightPulse;
        pulsePeriodRange.value = String(currentOptions.lightPulsePeriodSeconds || 4);
        pulsePeriodValue.textContent = (currentOptions.lightPulsePeriodSeconds || 4) + ' s';
        pulsePeriodRange.disabled = !currentOptions.lightPulse;
        buildShowState(currentDesign);
    }
    pulseCheck.checked = !!currentOptions.lightPulse;
    pulsePeriodRange.value = String(currentOptions.lightPulsePeriodSeconds || 4);
    pulsePeriodValue.textContent = (currentOptions.lightPulsePeriodSeconds || 4) + ' s';
    pulsePeriodRange.disabled = !currentOptions.lightPulse;
    pulseCheck.addEventListener('change', function () { setLightPulse(pulseCheck.checked); });
    var pulseTimer = null;
    pulsePeriodRange.addEventListener('input', function () {
        var period = Number(pulsePeriodRange.value);
        pulsePeriodValue.textContent = period + ' s';
        if (pulseTimer)
            clearTimeout(pulseTimer);
        pulseTimer = setTimeout(function () { setLightPulse(pulseCheck.checked, period); }, 150);
    });
    // The 360 rotation toggle: same pattern as the light pulse — it
    // starts at whatever the workbench saved (or off, for the demo and
    // old saves). Flipping it rebuilds the show with the yaw on or off.
    // This only changes the preview — the workbench holds the setting
    // that gets exported.
    function setRotation(enabled) {
        currentOptions.rotate360 = !!enabled;
        rotateCheck.checked = currentOptions.rotate360;
        buildShowState(currentDesign);
    }
    rotateCheck.checked = !!currentOptions.rotate360;
    rotateCheck.addEventListener('change', function () { setRotation(rotateCheck.checked); });
    // Exposed for tests: the show, the current time, and the camera.
    window.WHENWHERE = window.WHENWHERE || {};
    window.WHENWHERE.preview3d = {
        get time() { return t; },
        get playing() { return playing; },
        get drones() { return n; },
        get totalSeconds() { return total; },
        get target() { return [target.x, target.y, target.z]; },
        get radius() { return orbit.radius; },
        get measurements() { return measureOn; },
        get measureLabels() { return measureLabels.map(function (item) { return item.el.textContent; }); },
        get cameraDistance() { return Math.round(Math.hypot(camera.position.x, camera.position.z)); },
        get cameraLabel() { return camLabelEl.textContent; },
        get bufferRadius() { return Math.round(bufferRadius); },
        get shape() { return shape; },
        get warning() { return previewWarning.hidden ? '' : previewWarning.textContent; },
        get currentSlide() {
            for (var s = 0; s < slideSchedule.length; s++) {
                if (t >= slideSchedule[s].startSeconds && t < slideSchedule[s].endSeconds)
                    return slideSchedule[s].name;
            }
            return '';
        },
        get slideLabels() { return slideSchedule.map(function (s) { return s.label; }); },
        setWords: showWords,
        setTime: function (v) { t = Math.max(0, Math.min(v, total)); updateTimeLabel(); },
        setPlaying: setPlaying,
        setCount: setCount,
        setShape: setShape,
        setAltitude: setAltitude,
        get pitch() { return currentOptions.pitchDegrees || 0; },
        setPitch: setPitch,
        get lightPulse() { return !!currentOptions.lightPulse; },
        setLightPulse: setLightPulse,
        get rotate360() { return !!currentOptions.rotate360; },
        setRotation: setRotation,
        sampleDrone: sampleDrone,
        panBy: panBy,
        zoomBy: zoomBy,
        resetView: resetView,
        setMeasurements: setMeasurements,
    };
}
main();
