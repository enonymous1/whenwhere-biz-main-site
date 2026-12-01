// Types for the vendored Three.js build (vendor/three/three.module.min.js).
// The library has no types of its own; the preview only needs the
// names to exist so tsc can check the preview's own code — the
// library itself is untyped here. This file sits at src/vendor/three/
// so the './vendor/three/three.module.min.js' import in
// src/preview-3d.ts resolves to it; the emitted preview-3d.js sits at
// the repo root, so the same specifier resolves to
// vendor/three/three.module.min.js at runtime.
declare const THREE: any;
export = THREE;
