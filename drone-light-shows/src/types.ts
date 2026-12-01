// WhenWhere drone light shows — shared types.
//
// The canonical home for the types the page's scripts use. The page's
// scripts are classic scripts (no import/export), so these are plain
// global types, not a module the page loads — a classic script sees
// them without importing anything, and declaring the same name twice
// is a TS6200 conflict, so each type lives here and nowhere else.
// TypeScript compiles the page scripts from their .ts sources and
// emits the .js the HTML loads; this file is types only, so its
// emitted types.js is empty and never loaded (see .gitignore).
//
// The globals the classic scripts share (the config, the rules, the
// geometry factory, the exporter) are declared on Window below, so
// the checker knows the shape on both sides of the load: a var in a
// classic script IS a window property at runtime.

// The globals the classic scripts share: a var in a classic script
// IS a window property at runtime, so the checker knows them here.
interface Window {
  /** Launch settings (config.ts), or undefined when config.ts did not load. */
  WHENWHERE_CONFIG?: WhenWhereConfig;
  /** The FAA baseline rules (rules.ts), or undefined when rules.ts did not load. */
  WHENWHERE_RULES?: WhenWhereRules;
  /** The rules in force (rules.ts), or undefined when rules.ts did not load. */
  WHENWHERE_RULES_EFFECTIVE?: WhenWhereRulesEffective;
  /** The namespace the page exposes (studio.js / workbench.js / preview-3d.ts). */
  WHENWHERE?: WhenWhereNS;
}

/** Launch settings for the drone light shows page (config.ts). */
interface WhenWhereConfig {
  /** Deployed Apps Script Web app URL ('' = demo mode: copy/download fallback). */
  INQUIRY_ENDPOINT: string;
  /** Drones per formation. */
  FLEET: { heart: number; rings: number; glass: number; star: number; finale: number; tree: number; garland: number; snowflake: number; beadflake: number };
  /** Fallback colours per formation. */
  COLORS: string[];
  /** Colours per formation. */
  PALETTES: { heart: string[]; rings: string[]; glass: string[]; star: string[]; word: string[]; finale: string[]; tree: string[]; garland: string[]; snowflake: string[]; beadflake: string[] };
  /** Re-send cooldown in ms. */
  COOLDOWN_MS: number;
  /** localStorage key recording the last send. */
  INQUIRY_KEY: string;
  /** Earliest bookable date, days out. */
  DATE_MIN_DAYS_AHEAD: number;
  /** Earliest bookable date, ISO floor ('2027-01-01'). */
  DATE_MIN_FLOOR: string;
  /** Published Sheet CSV for site content ('' = content.json fallback). */
  CONTENT_CSV_URL: string;
  /** Published availability Sheet CSV (Date | Status | Note) for the
      calendar ('' = sample dates). Shared with the main site — one
      source of truth for the business's dates. */
  AVAILABILITY_CSV_URL: string;
}

/** One venue's rule overrides (rules.ts). Any field left out keeps the FAA baseline. */
interface WhenWhereVenue {
  /** Human-readable venue name, shown where the rules are in force. */
  name?: string;
  /** Ceiling for this venue, in metres above ground level. */
  maxAltitudeMeters?: number;
  /** Takeoff grid spacing floor for this venue, in metres. */
  minTakeoffSpacingMeters?: number;
  /** Minimum distance between drones in flight for this venue, in metres. */
  minDroneDistanceMeters?: number;
  /** Launch-pad pitch norm for this venue, in metres. */
  minLaunchPitchMeters?: number;
  /** Safety-buffer expansion for this venue, in metres of extra clear ground per metre of altitude. */
  bufferMetersPerAltitudeMeters?: number;
}

/** Flight rules (rules.ts): the FAA Part 107 baseline, plus an optional venue override. */
interface WhenWhereRules {
  /** Maximum altitude above ground level, in metres (FAA Part 107: 120m / 400ft). */
  maxAltitudeMeters: number;
  /** Takeoff grid spacing floor, in metres (must clear Skybrush Live's 0.4m outdoor check). */
  minTakeoffSpacingMeters: number;
  /** Minimum distance between drones in flight, in metres. */
  minDroneDistanceMeters: number;
  /** Launch-pad pitch norm, in metres: swarm drones are spaced 2–3 m apart so downwash doesn't buffet neighbours. */
  minLaunchPitchMeters: number;
  /** Safety-buffer expansion, in metres of extra clear ground per metre of show altitude (10 m per 100 ft ≈ 0.328). */
  bufferMetersPerAltitudeMeters: number;
  /** Venue override, or null for the FAA baseline. */
  venue?: WhenWhereVenue | null;
}

/** The rules in force: the FAA baseline with any venue override applied (rules.ts). */
interface WhenWhereRulesEffective {
  readonly maxAltitudeMeters: number;
  readonly minTakeoffSpacingMeters: number;
  readonly minDroneDistanceMeters: number;
  readonly minLaunchPitchMeters: number;
  readonly bufferMetersPerAltitudeMeters: number;
  /** The venue name, or null when the FAA baseline is in force. */
  readonly venueName: string | null;
}

/** A single drone position on the canvas. `c` is set only by heartPair; `d` is the depth offset in canvas px, set only by heartPair — positive toward the audience, so the hearts weave in depth (one passes in front of the other at each crossing) instead of cutting gaps out of the outlines. */
interface Point {
  x: number;
  y: number;
  c?: string;
  d?: number;
}

/** The word renderer tuning (see TUNING in the studio). */
interface Tuning {
  font: string;
  weight: number;
  size: number;
  sizeMin: number;
  maxW: number;
  perGlyph: number;
  targetMin: number;
  targetMax: number;
  minGap: number;
  sampleStep: number;
  threshold: number;
}

/** One layout item in wordPoints: a glyph ({c, w}) or a space gap ({space: true, w}) — a space takes no drones. */
interface WordItem {
  space?: boolean;
  c?: string;
  w: number;
}

/** A rasterised + skeletonised glyph. */
interface Glyph {
  cp: Point[];
  tw: number;
  th: number;
}

/** One glyph's share of a word's drones, from wordPointsDetailed: the letter and its actual point count after thinning and separation. */
interface WordGlyphCount {
  c: string;
  count: number;
}

/** A drone on the canvas: start (sx, sy), current (x, y), target (tx, ty), delay d, colour c, twinkle phase ph. */
interface Drone {
  sx: number;
  sy: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  d: number;
  c: string;
  ph: number;
}

/** A background star (studio + hero starfields). */
interface Star {
  x: number;
  y: number;
  r: number;
  p: number;
}

/** What collectInquiry() returns: the visitor's first name, the plain-text inquiry, and the URLSearchParams posted to the Apps Script endpoint. */
interface Inquiry {
  first: string;
  lines: string;
  params: URLSearchParams;
}

/** One row of the content Sheet, keyed by content key. */
interface ContentItem {
  text: string;
  image: string;
  alt: string;
}

/** One slide of a word show, rasterised: the slide's text and its points (no colours — the caller colours them from its palette). */
interface WordShowSlide {
  readonly text: string;
  readonly points: Point[];
}

/** The pure geometry the page exposes for tests and the Readability Lab (window.WHENWHERE.geometry). */
interface WhenWhereGeometry {
  resample: (pts: Point[], n: number) => Point[];
  resampleRuns: (pts: Point[], n: number) => Point[];
  heartPair: (n: number) => Point[];
  thinUniform: (pts: Point[], target: number) => Point[];
  wordPoints: (word: string) => Point[];
  wordPointsDetailed: (word: string) => { points: Point[]; glyphs: WordGlyphCount[] };
  skeletonize: (grid: number[][]) => number[][];
  finalePts: (n: number) => Point[];
  /** The Christmas tree: three tiers, a trunk, a gold star on top. */
  treePts: (n: number) => Point[];
  /** The garland tree: the plain tree plus warm-white light strings draped from its three tier ledges. */
  garlandTreePts: (n: number) => Point[];
  /** The snowflake: six arms, each a stem with three pairs of branches. */
  snowflakePts: (n: number) => Point[];
  /** The bead-pattern snowflake: the 95-bead mybeadpattern grid, fixed — n is ignored. */
  beadSnowflakePts: (n: number) => Point[];
  allocateCounts: (lengths: number[], total: number) => number[];
  separatePoints: (pts: Point[], minDist: number) => Point[];
  glyphSkeleton: (ch: string, size: number) => Glyph;
  splitSlides: (text: string) => string[];
  /** Splits a word message into its slides and rasterises each one at its natural count. Slides may differ in count — the exporter parks the shortfall drones dark. */
  wordShow: (text: string) => { slides: WordShowSlide[] };
}

/** The namespace the page exposes (window.WHENWHERE). */
interface WhenWhereNS {
  geometry: WhenWhereGeometry;
  tuning: Tuning;
  workbench?: WhenWhereWorkbench;
  skyc?: WhenWhereSkycModule;
  preview3d?: WhenWherePreview3d;
}

/** The 3D preview page's live state (preview-3d.ts). */
interface WhenWherePreview3d {
  /** The show time in seconds. */
  readonly time: number;
  /** Whether the show is playing. */
  readonly playing: boolean;
  /** The number of drones in the show. */
  readonly drones: number;
  /** The show's total length in seconds. */
  readonly totalSeconds: number;
  /** The orbit target (the point the camera looks at), [x, y, z]. */
  readonly target: number[];
  /** The camera's distance from the target, in metres. */
  readonly radius: number;
  /** Whether the measurement lines and labels are shown. */
  readonly measurements: boolean;
  /** The measurement label texts, in order: width, height, altitude, top height, takeoff grid, then the sightline distances. */
  readonly measureLabels: string[];
  /** The camera's ground distance from the takeoff grid's centre, in metres. */
  readonly cameraDistance: number;
  /** The camera marker's label text. */
  readonly cameraLabel: string;
  /** The safety-buffer circle's radius, in metres. */
  readonly bufferRadius: number;
  /** The formation's shape key ('heart' | 'rings' | 'glass' | 'star' | 'finale' | 'tree' | 'garland' | 'snowflake' | 'beadflake'), or null for words and old saves. */
  readonly shape: string | null;
  /** The slide on screen at the current time (its display name), or '' during takeoff, a dark reconfigure, or landing. */
  readonly currentSlide: string;
  /** The held moments' short labels, in order (one entry for a single formation). */
  readonly slideLabels: string[];
  /** The warning text (bottom below ground, or top above the FAA ceiling), or '' when the show clears both. */
  readonly warning: string;
  /** Whether the opt-in light pulse is on (the lights breathe during the hold). */
  readonly lightPulse: boolean;
  /** Whether the opt-in 360° rotation is on (the formation yaws one full turn during the hold). */
  readonly rotate360: boolean;
  /** The current tilt toward the audience, in degrees (0–45). */
  readonly pitch: number;
  /** Fly a typed word message: splits it into moments and rebuilds the show (the word box's button does this). */
  setWords(text: string): void;
  setTime(v: number): void;
  setPlaying(p: boolean): void;
  /** Rebuild the show at a different drone count (40–240, snapped to 10). No-op for words. */
  setCount(n: number): void;
  /** Switch to one of the five built-in shows, at its fleet count. */
  setShape(newShape: string): void;
  /** Rebuild the show at a different centre altitude (20–100 m, snapped to 5). Works for words too. */
  setAltitude(m: number): void;
  /** Turn the opt-in light pulse on or off (and set its period in seconds, 3-10). A live try-out only — the workbench holds the exported setting. */
  setLightPulse(enabled: boolean, periodSeconds?: number): void;
  /** Turn the opt-in 360° rotation on or off. A live try-out only — the workbench holds the exported setting. */
  setRotation(enabled: boolean): void;
  /** Rebuild the show tilted toward the audience (0–45°, snapped to 5). A live try-out only — the workbench holds the exported setting. */
  setPitch(degrees: number): void;
  /** A drone's Three.js position [-y, z, x] at time t (seconds). */
  sampleDrone(i: number, t: number): number[];
  /** Move the picture on screen by (dx, dy) pixels (right / down). */
  panBy(dxPx: number, dyPx: number): void;
  /** Multiply the camera's distance by factor (smaller = closer). */
  zoomBy(factor: number): void;
  /** Back to the audience view, centred on the picture. */
  resetView(): void;
  /** Show or hide the measurement lines and labels. */
  setMeasurements(on: boolean): void;
}

/** The workbench page's current design state (workbench/workbench.ts). */
interface WhenWhereWorkbench {
  readonly currentName: string;
  readonly wordSlides: string[];
  readonly droneCount: number;
  readonly paletteOverride: string[] | null;
  /** The formation on screen as design points (targets + colours). */
  readonly points: Point[];
  /** The design the exporters get: all slides for a word, the on-screen formation for a shape. */
  readonly exportDesign: WhenWhereSkycDesign;
}

/** The numbers a .skyc export reports back (workbench/skyc.ts). */
interface WhenWhereSkycStats {
  readonly scale: number;
  readonly width: number;
  readonly height: number;
  readonly minSpacing: number;
  readonly medianSpacing: number;
  readonly drones: number;
  /** Takeoff + hold + landing, in seconds. */
  readonly totalSeconds: number;
  /** The takeoff grid's columns and rows. */
  readonly gridCols: number;
  readonly gridRows: number;
  /** Lowest and highest drone height above home level, in metres. */
  readonly minHeight: number;
  readonly maxHeight: number;
  /** The takeoff grid spacing and its footprint, in metres. */
  readonly gridSpacing: number;
  readonly gridWidth: number;
  readonly gridDepth: number;
}

/** One formation, as the .skyc exporter takes it. */
interface WhenWhereSkycDesign {
  readonly name: string;
  readonly points: Point[];
  /**
   * The fleet shape key ('heart' | 'rings' | 'glass' | 'star' |
   * 'finale' | 'tree' | 'garland' | 'snowflake' | 'beadflake') when known. The Starburst grows and shrinks and the
   * Grand finale rotates during the hold; designs without a key
   * (words) hold still.
   */
  readonly shape?: string;
  /**
   * The held moments of a multi-slide word show, in order. When
   * present, this is the show: `points` is the first slide's points
   * (kept so callers that only read one formation still work) and
   * the drones fly each slide in turn, going dark to reconfigure
   * between them. Slides may have fewer points than the fleet —
   * the shortfall drones park dark behind the picture for that
   * slide. A design without slides holds its single formation.
   */
  readonly slides?: WhenWhereSkycSlideDesign[];
}

/** One moment of a multi-slide word show, as the exporter takes it: the slide's display name, its short label for the stats line, and its rasterised points (colours ride on the points, as in the design). */
interface WhenWhereSkycSlideDesign {
  readonly name: string;
  readonly label: string;
  readonly points: Point[];
}

/** One held moment of the built show: the slide's display name and short label, its hold window in seconds, and each drone's sRGB colour during it, in drone order. A drone parked for this slide (its slide has fewer points than the fleet) reads [0, 0, 0] — dark. */
interface WhenWhereSkycSlide {
  readonly name: string;
  readonly label: string;
  readonly startSeconds: number;
  readonly endSeconds: number;
  readonly colours: number[][];
}

/** The export settings (workbench/skyc.ts). */
interface WhenWhereSkycOptions {
  readonly spacing: number;
  /** Ground grid spacing, independent of the formation spacing. */
  readonly takeoffSpacing?: number;
  readonly altitude: number;
  readonly holdSeconds: number;
  /** Opt-in light pulse: the lights breathe on the chosen period, on any shape. Off by default. */
  readonly lightPulse?: boolean;
  /** The light-pulse breathe period in seconds (3-10, default 4). Only read when lightPulse is on. */
  readonly lightPulsePeriodSeconds?: number;
  /** Tilt the picture toward the audience: the top leans forward, so the picture faces viewers on the ground and its top sits lower (the vertical span shrinks by cos(pitch)). Degrees, 0-45, default 0. */
  readonly pitchDegrees?: number;
  /** Turn the formation one full revolution around the vertical axis during the hold (default false). */
  readonly rotate360?: boolean;
  readonly title?: string;
  readonly separatePoints: (pts: Point[], minDist: number) => Point[];
}

/** A mutable working copy of the export settings: the 3D preview edits the altitude, light pulse and rotation live, so it holds its own copy rather than the exporter's read-only input. */
type MutableSkycOptions = { -readonly [K in keyof WhenWhereSkycOptions]: WhenWhereSkycOptions[K] };

/** A mutable working copy of a design: the studio and workbench attach the shape key after building the {name, points} pair, and the preview does the same when rebuilding. */
type MutableSkycDesign = { -readonly [K in keyof WhenWhereSkycDesign]: WhenWhereSkycDesign[K] };

/** The word settings the workbench/studio send the 3D preview with a word design, so the preview's own text input rasterises the same way: the full text, the font to load (Google Fonts css2 fragment + stack + weight), and the TUNING values. */
interface WhenWhereWordSettings {
  readonly text: string;
  readonly css2: string;
  readonly font: string;
  readonly weight: number;
  readonly size: number;
  readonly perGlyph: number;
  readonly minGap: number;
  readonly sampleStep: number;
  readonly threshold: number;
}

/** A venue for the Google Earth export (workbench/skyc.ts). */
interface WhenWhereKmzVenue {
  /** Home latitude, decimal degrees (-90 to 90). */
  latitude: number;
  /** Home longitude, decimal degrees (-180 to 180). */
  longitude: number;
  /** Show orientation in degrees, X axis (front) vs North, clockwise; 0 = front faces North. */
  orientationDegrees?: number;
}

/** One drone in the built show.json (workbench/skyc.ts). */
interface WhenWhereShowDrone {
  settings: {
    name: string;
    trajectory: {
      version: 1;
      takeoffTime: number;
      landingTime: number;
      /** [time, [x, y, z], controlPoints] waypoints. */
      points: [number, number[], number[]][];
    };
    lights: { version: 1; data: string };
    /** The drone's ground grid slot, [x, y, 0]. */
    home: number[];
  };
}

/** The show.json buildShow builds (workbench/skyc.ts): the .skyc payload, the CSV source and the KMZ source. */
interface WhenWhereShowJson {
  version: 1;
  environment: { type: 'outdoor' };
  meta: {
    title: string;
    segments: { takeoff: number[]; show: number[]; landing: number[] };
  };
  settings: {
    validation: {
      minDistance: number;
      maxAltitude: number;
      minNavAltitude: number;
    };
  };
  swarm: { drones: WhenWhereShowDrone[] };
}

/** The .skyc export module (workbench/skyc.ts). */
interface WhenWhereSkycModule {
  /** The light-pulse brightness factor (0.4-1.0) at this many seconds into the hold, on the given period (3-10s, default 4). */
  pulseFactor(secondsIntoHold: number, periodSeconds?: number): number;
  srgbToLinearByte(v: number): number;
  hexToRgb(hex: string): number[];
  encodeVaruint(n: number): number[];
  encodeLightProgram(rgb: number[], holdSeconds: number): Uint8Array;
  encodeLightProgramSegments(
    segments: { rgb: number[]; seconds: number }[],
  ): Uint8Array;
  takeoffGrid(count: number, spacing: number): number[][];
  base64(bytes: Uint8Array): string;
  crc32(bytes: Uint8Array): number;
  buildZip(files: { name: string; data: Uint8Array }[]): Uint8Array<ArrayBuffer>;
  nearestNeighbourStats(pts: Point[]): { min: number; median: number };
  buildShow(
    design: WhenWhereSkycDesign,
    options: WhenWhereSkycOptions
  ): { show: WhenWhereShowJson; stats: WhenWhereSkycStats; slides: WhenWhereSkycSlide[] };
  exportSkyc(
    design: WhenWhereSkycDesign,
    options: WhenWhereSkycOptions
  ): { bytes: Uint8Array<ArrayBuffer>; filename: string; stats: WhenWhereSkycStats };
  sampleTrajectory(points: [number, number[], number[]][], t: number): number[];
  exportCsv(
    design: WhenWhereSkycDesign,
    options: WhenWhereSkycOptions
  ): { bytes: Uint8Array<ArrayBuffer>; filename: string; stats: WhenWhereSkycStats };
  exportKmz(
    design: WhenWhereSkycDesign,
    options: WhenWhereSkycOptions,
    venue: WhenWhereKmzVenue
  ): { bytes: Uint8Array<ArrayBuffer>; filename: string; stats: WhenWhereSkycStats };
  localToLonLat(p: number[], lat0: number, lon0: number, theta: number): number[];
}

/**
 * The full set a geometry instance provides: the 11 functions the
 * tests and the Readability Lab read through window.WHENWHERE.geometry,
 * plus the formation functions the page's SHAPES registry needs
 * (ringsPts / glassPts / starPts are not in the 11), plus TUNING.
 * Returned by WhenWhereGeometry.create(W, H) in geometry.ts.
 */
interface WhenWhereGeometrySet extends WhenWhereGeometry {
  ringsPts: (n: number) => Point[];
  glassPts: (n: number) => Point[];
  starPts: (n: number) => Point[];
  tuning: Tuning;
}
