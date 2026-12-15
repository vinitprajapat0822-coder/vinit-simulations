# Elemental Observatory — Phase 4: Molecular Motion & Spectral Studio

**Branch:** \`phase-4/molecular-realism-audio\`  
**Base checkpoint:** Phase 3 PR head \`016a0c83aed4cd0167218afab80048bd9268fe80\`  
**Scope:** isolated 3D molecular viewer, explanatory vibrational-mode animation, NIST-linked gas-phase vibrational data, generated Web Audio sonification, and Canvas 2D fallback.

## User outcome

Students can inspect H₂O, NH₃ and CH₄ as interactive molecular models, switch between documented vibrational modes, see illustrative atomic displacement, and listen to a frequency-mapped sonification.

## Scientific provenance

Spectral wavenumbers are transcribed from NIST Chemistry WebBook entries compiled by Takehiko Shimanouchi (1972):
- Water: https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=C0F
- Ammonia: https://webbook.nist.gov/cgi/cbook.cgi?ID=C7664417&Mask=C08
- Methane: https://webbook.nist.gov/cgi/cbook.cgi?ID=C74828&Mask=FFFFFF

NIST rating A is reported as 0–1 cm⁻¹ uncertainty; rating C is reported as 3–6 cm⁻¹ uncertainty in the source notes. The model preserves those ratings.

Molecular coordinates use representative VSEPR/reference geometry for a teaching visualization. They are not imported quantum-chemistry optimized structures. Atom radii and bond thickness are visually enhanced. Vibrational displacement vectors are explanatory illustrations and do not claim to be a complete normal-coordinate calculation.

## Audio definition

The audio control maps each measured wavenumber (cm⁻¹) to an audible fundamental using:
\`f = clamp(80 + 0.18(ν̃ - 900), 70, 760) Hz\`
A small harmonic stack is added for timbre. This is **generated scientific sonification**, not a real acoustic recording of molecular vibration. Browsers require a user gesture before audio starts.

## Rendering and resilience

- Isolated vanilla JavaScript route; no framework migration.
- Three.js 0.187.0 reused from the repository's existing pinned solar-system import-map baseline (WebGL2 renderer).
- Progressive enhancement: WebGL2 scene when available; Canvas 2D fallback when the CDN, renderer, or WebGL context is unavailable.
- WebGL context loss switches to the fallback renderer.
- DPR is capped; the scene is small and lazy-loaded only when the route is opened.
- Reduced-motion preference reduces animation speed; all key actions remain button/select controls.
- Three.js resources and controls are disposed on page exit.

## Acceptance checks

The shared Observatory regression fixtures are aligned with the Phase 4 service-worker cache namespace v36.

- \`node tests/periodic-table-phase4-molecular-studio.test.js\`
- Existing full Quality Gate (including Phase 0–3 and VSH/PYQ/V-AI regression checks).
- Browser visual QA still required at narrow phone, common phone, tablet and desktop sizes; inspect WebGL and fallback paths, touch rotation, zoom, audio start/stop, console, and pagehide cleanup.

## Explicit limitations

This phase does not provide measured electron-density surfaces, ab-initio normal-mode eigenvectors, force-field molecular dynamics, a physical acoustic recording, or a full IR spectrum trace. Those require separately sourced data and validation.