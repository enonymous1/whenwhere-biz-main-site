// Types for the vendored Three.js build (three.module.min.js).
// The library has no types of its own; the preview only needs the
// names to exist so tsc can check the preview's own code — the
// library itself is untyped here. This file sits next to the .js so
// tsc picks it up for the './vendor/three/three.module.min.js'
// import in preview-3d.ts.
declare const THREE: any;
export = THREE;
