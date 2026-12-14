# VSH Elemental Observatory — Phase 5 X-ray Diffraction Laboratory

**Status:** Implemented on draft PR #15 branch. Automated regression is wired; browser/device verification and full Quality Gate result remain pending.

## Delivered
- New route: `simulations/chemistry/periodic-table/xrd-studio.html`.
- Uses the existing COD-linked `crystal-structures.v1.json` records for NaCl, diamond, graphite and ZnS; no duplicate crystallographic dataset.
- Interactive powder-pattern teaching plot, crystal selector, wavelength control, two-theta window, reflection table and selected-peak inspector.
- General unit-cell reciprocal metric tensor supports non-cubic cells; interplanar spacing is computed from the inverse direct-space metric.
- First-order Bragg relation `lambda = 2 d sin(theta)`; displayed peak position is `2 theta`.
- Structure-factor teaching approximation uses atomic-number weights and source fractional sites to show phase cancellation and systematic absences.
- Offline cache includes the new route and increments the cache namespace to v38.

## Scientific boundaries
- Peak positions are model calculations from the supplied unit-cell metrics, not experimental scans.
- Relative intensity is an intentionally simplified atomic-number-weighted structure-factor approximation. It is not measured intensity and is not a publication-grade powder refinement.
- Wavelength-dependent atomic form factors, anomalous dispersion, thermal factors, Lorentz-polarization, absorption, preferred orientation, detector response, crystallite-size/strain effects and instrument broadening are not included.
- COD measurement temperature/pressure is not invented when the source record omits it.
- The plot does not label generated sonification or synthetic output as real laboratory recordings.

## Verification
- Added `tests/periodic-table-phase5-xrd.test.js` and Quality Gate workflow step.
- Regression checks cover HTML/inline-JS syntax, four-record dataset contract, cubic d-spacing reference cases, Bragg-angle sanity, model disclaimer and v38 offline cache wiring.
- GitHub Actions full Quality Gate must be observed after the final branch commit; no pass is claimed before that run completes.
- Browser visual QA, desktop/mobile interaction and target Android device checks remain manual gates.

## Protected scope
No changes to main, physics simulation mathematics, catalog records, Supabase, live PYQ records, V-AI prompt/knowledge data or user progress. Production deployment is not performed.
