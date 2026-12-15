# VSH Elemental Observatory — Phase 4 Solid-State & Atomic Observatory

**Status:** Added to draft PR #15. Automated regression checks are wired; live browser/device verification and production deployment remain release gates.

## Delivered
- A dedicated Solid-State & Atomic Observatory; the Phase 3 table and existing Molecular Studio remain intact.
- Four COD crystal records: NaCl rock salt (1000041), diamond (9008564), hexagonal graphite (9008569), and ZnS zinc blende (9000107).
- Conventional-cell fractional positions expanded into 2 × 2 × 2 supercells, with space group and reported cell metrics.
- Three.js 0.187.0 renderer, physically based materials, instanced atoms and geometric neighbour connectors, OrbitControls, responsive pixel ratio and environment lighting.
- Hydrogen-like 1s, 2p(z), 3d(xy), and 3d(z²) analytic probability-density teaching models.
- NIST H I Balmer and Na I D line positions, air-wavelength convention and table-relative intensities.
- User-controlled Web Audio sonification mapping inverse wavelength into synthetic pitches from 220–440 Hz.

## Scientific limits
- COD data provide cited crystal positions and cell metrics. Unknown temperature/pressure conditions are not fabricated.
- Sphere radii, colours, material finish and connector cylinders are display encodings, not measured atomic radii, bond orders, electron-density surfaces or specimen photographs.
- Orbital clouds are analytic hydrogen-like teaching models, not measured multi-electron wavefunctions for a selected element and not electron trajectories.
- Spectral wavelengths are electromagnetic data. Audio is a deliberate sonification, not a literal atom recording or physical photon frequency.
- NIST relative intensities are table-specific, not universal emission probabilities.

## Performance and release gates
- The dedicated route probes WebGL2 and switches to Canvas 2D when unavailable or lost.
- Mobile begins at a lower pixel ratio; adaptive quality uses measured frame timing.
- Animation pauses for hidden pages and reduced-motion preferences. Audio starts only from Play and pauses when the page is hidden.
- Automated test covers data provenance, coordinates, controls, safe DOM updates, renderer/fallback/audio guardrails and service-worker wiring.
- Still required: observed final GitHub Actions success, desktop and target Android GPU/touch checks, screen-reader review and live-route verification.
- Production deployment is not performed. PR #15 remains draft; main, Supabase and PYQ records are untouched.

## Sources
- COD NaCl 1000041: https://www.crystallography.net/cod/1000041.cif (Abrahams & Bernstein, 1965).
- COD diamond 9008564: https://www.crystallography.net/cod/9008564.cif (Wyckoff, 1963).
- COD graphite 9008569: https://www.crystallography.net/cod/9008569.cif (Wyckoff, 1963).
- COD zinc blende 9000107: https://www.crystallography.net/cod/9000107.cif (Skinner, 1961 as catalogued by COD).
- NIST hydrogen: https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm.
- NIST sodium: https://physics.nist.gov/PhysRefData/Handbook/Tables/sodiumtable2.htm.
- Three.js: https://threejs.org/docs/.
- MDN Web Audio: https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices.

The connected Codelit implementation-handoff template was used for scope, acceptance criteria and release gates. The connected Codelit tools expose planning templates only; no independent Codelit agent run is claimed.
