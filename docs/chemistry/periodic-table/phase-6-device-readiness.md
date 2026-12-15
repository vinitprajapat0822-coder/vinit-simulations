# VSH Elemental Observatory — Phase 6 Device Readiness

**Status:** Renderer/audio lifecycle hardening and automated browser smoke are included in draft PR #15. Physical Android GPU/audio verification remains a separate release gate.

## Implemented
- Molecular Studio stops/suspends sonification on hidden-page transitions, closes AudioContext on teardown, observes scene size with ResizeObserver and refreshes capped DPR after resize.
- Molecular sonification now uses four harmonic partials, low-pass filtering and dynamics compression with bounded output. It remains synthetic sonification, not a laboratory recording.
- Solid-State Lab disconnects oscillator/gain/filter nodes, suspends audio when hidden, and relies on actual Three.js renderer creation instead of allocating a disposable WebGL probe context.
- XRD plot resizes through ResizeObserver, uses a smaller mobile DPR cap and exposes reflection selection through labelled native buttons.
- Service-worker script revision triggers reinstallation and re-fetch of its existing CORE_ASSETS with cache reload; no cache namespace or core offline data is removed.

## Browser verification
Playwright smoke is configured for Molecular Studio, Solid-State & Atomic Observatory and XRD at 1366×768 desktop and 390×844 mobile touch emulation, plus 844×390 resize. It checks overflow, keyboard XRD selection, audio shutdown on hidden-page events, WebGL-disabled Canvas fallback, runtime exceptions and captures screenshots as a workflow artifact.

Emulation does not certify Redmi Note 7S GPU drivers, thermal behavior, actual speakers/headphones, Android browser quirks or physical touch latency. Those checks remain required before full release readiness.

## Protected scope
No edits to main, physics models, catalog, the 7,989 live JEE PYQ rows, Supabase, V-AI prompts/knowledge or user progress. No merge or production deployment; PR #15 stays draft.
