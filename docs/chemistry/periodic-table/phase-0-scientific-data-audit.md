# VSH Elemental Observatory — Phase 0 Scientific Data Audit

**Status:** Phase 0 foundation prepared; measured-value ingestion is not yet complete.  
**Repository baseline:** `main` at `f90a705dacebbfe30bedbe82ac4964d41abe8134` (checked 2026-12-13).  
**Scope:** 118-element identity baseline, property taxonomy, source/provenance rules, graphics/audio feasibility contract, validation tests.  
**Not in scope:** production UI, live 3D renderer, final atomic-weight import, bulk measured-property ingestion, Supabase writes.

## 1. Decisions made

1. Use IUPAC group numbering 1–18. Keep La and Ac in the main table's group-3 positions and render Ce–Lu / Th–Lr in separate f-block rows, matching the poster-style long-form layout.
2. Keep a canonical 118-record identity file separate from measured values. The current JSON deliberately has null atomic weights and empty `propertyValues`; this is an explicit not-yet-imported state, not missing validation.
3. Store numeric observations with a provenance envelope: value, unit, uncertainty, source identifier, citation locator, method, phase/species, and reference conditions. Never put a naked numeric value into a trend array.
4. Model data at the correct level: element, atom/ion, compound, aqueous solution, bond/molecule, solid/crystal, reaction, or theoretical model. Do not attach compound-specific thermal stability or solution conductivity to an element as if it were an intrinsic constant.
5. Separate observed, recommended-standard, estimated, predicted, qualitative-model, disputed-classification, and unavailable data.
6. Build the requested 2D long-form table first, then add route-isolated 3D scenes. Reuse the installed VSH Three.js baseline after dependency verification; do not migrate the whole vanilla website to React.
7. Treat React Three Fiber v9 as an optional isolated-route UI/rendering integration (React 19 compatible according to its migration guide), not a repository-wide conversion. VSH root currently has no `package.json`; a route-only build strategy must be designed before adding React dependencies.
8. High realism is a scientific-data requirement as much as a graphics requirement: a texture cannot be labelled a real specimen photograph unless the image's provenance and license are verified.
9. Audio has two distinct products: real recordings (only where an actual, licensed recording exists) and scientific sonification. Atomic spectral lines are electromagnetic transitions, not audible recordings of atoms; sonification is a documented mapping into audible frequencies and must be labelled as such.

## 2. Source audit

| Source ID | Authority / latest version observed | Suitable fields | Important limitation |
|---|---|---|---|
| `iupac-periodic-table-2022` | IUPAC table release 2022-05-04 | Identity, symbols, names, group 1–18 convention, long-form arrangement | Do not use its older atomic-weight column as current values |
| `ciaaw-atomic-weights-2024` | CIAAW current standard atomic-weight table with 2024 revisions | Standard atomic weights for normal materials, intervals and footnotes | Some elements have ranges; many radioactive elements have no standard atomic weight |
| `ciaaw-radioactive-nubase-2026` | CIAAW page cites NUBASE 2026 | Radioactive reference mass numbers and half-lives | A few nuclides may tie within uncertainty; preserve multiple candidates |
| `nist-webbook-srd69` | NIST SRD 69 data update marked 2025 | Ionisation energetics, electron affinity, proton affinity, acidity, thermochemistry, phase data and spectra where available | Compound/species coverage is partial; conditions and source notes must be retained |
| `nist-asd-srd78-v5-12` | NIST ASD 5.12; data update November 2024 | Atomic/ionic spectral lines, energy levels, transition probabilities, ground states, ionisation energies | Coverage differs across elements, ions and transitions |
| `pubchem-periodic-table-secondary` | NCBI PubChem PUG REST periodic-table JSON endpoint | Secondary cross-check for 118 element rows and commonly displayed values | Not the sole primary source; definitions/conditions/uncertainty may be insufficient |
| `cod-cc0` | Crystallography Open Database; CC0 data | CIF/crystal structures and source records | Data availability is material/phase-specific; acknowledge original contributors |
| `iupac-gold-book-2025` | IUPAC Compendium, 5th ed., online 5.0.0 | Standard terminology and definitions | Definitions are not measured-value tables; term-specific CC BY-SA 4.0 attribution applies |
| `threejs-webglrenderer`, `threejs-instancedmesh` | Current Three.js docs; VSH currently pins 0.187.0 in its solar-system import map | WebGL2, GPU resources, instanced tile rendering | Three.js has no WebGL1 fallback since r163 |
| `react-three-fiber-v9` | R3F v9 guide, React 19 compatibility | Optional isolated React view | Existing site has no root package.json; do not impose a global build-system migration |
| `mdn-web-audio` | MDN Web Audio best practices | User gesture, AudioContext state and playback control | Browser autoplay policies block unexpected playback in many cases |

### Source handling rules

- CIAAW intervals (e.g. square-bracket ranges) remain intervals; uncertainty notation and footnotes are not rounded away.
- Use CIAAW's current standard table for normal materials. Do not substitute PubChem's rounded atomic-weight field as the standard.
- For elements without standard atomic weights, store the selected radioactive isotope's mass number and half-life as a separate field sourced from the CIAAW/NUBASE page. Do not label that number a standard atomic weight.
- PubChem values are secondary cross-checks; their field presence does not prove complete coverage or equal measurement conditions.
- NIST WebBook and ASD are queried per species/ion. Missing holdings remain unavailable; never interpolate or invent spectral lines.
- COD structures retain COD identifier, original contributor/citation, CIF license status, phase, temperature and pressure when reported.

## 3. Property taxonomy and coverage decisions

The `property-registry.v1.json` has **${registryProperties.length} entries**. It deliberately separates five classes:

1. **Element/atomic properties:** atomic radius, ionisation energy, electron affinity, electronegativity, density, abundance, electronic screening and effective nuclear charge.
2. **Ion/species properties:** ionic radius, hydration enthalpy, hydrated radius, oxidation-state-specific redox behaviour and successive ionisation.
3. **Compound properties:** hydride/oxide/oxoacid behaviour, halide covalent character and carbonate/nitrate/sulfate/hydroxide thermal stability.
4. **Solution properties:** hydration and molar conductivity with solvent, temperature and concentration context.
5. **Bond/solid/model properties:** bond length/enthalpy/order/angle, potential-energy surfaces, lattice energy, Jahn–Teller distortion, inert-pair effect and Fajans-rule polarisation.

### Critical comparability rules

- **Atomic radius:** choose and label one definition at a time (covalent, metallic, van der Waals, empirical/calculated); never blend values.
- **Ionic radius:** key by charge, coordination number, geometry, spin state and convention.
- **Ionisation energy:** store the ionisation stage and gas-phase species. IUPAC lists “ionisation potential” as a synonym for ionisation energy; keep the displayed modern term and map the synonym.
- **Electron affinity:** preserve whether the source reports attachment energy released or detachment energy required. Normalise signs in a documented conversion layer.
- **Electronegativity:** scale is mandatory (Pauling, Mulliken, Allen, etc.); values from different scales are not directly interchangeable.
- **Oxidising/reducing nature:** belongs to a redox couple/species and conditions (solvent, pH, temperature, standard state), not an isolated elemental scalar.
- **Valency relative to oxygen/hydrogen:** treat as formula/oxidation-state patterns, potentially multiple, not one fixed element property.
- **Hydride/oxide/oxoacid character:** store compound formulas and reaction/equilibrium evidence. Acid/base strength depends on species and solvent.
- **Thermal stability:** record the actual compound, decomposition equation, phase, atmosphere, pressure, heating rate and reported onset/equilibrium temperature. A textbook qualitative group trend is not a numeric universal temperature.
- **Hydration enthalpy/radius:** key to the ion and solution convention. Fe²⁺ and Fe³⁺ require separate records.
- **Molar conductivity:** key to the electrolyte/ion, solvent, temperature and concentration; separate limiting from finite-concentration values.
- **Bond properties/potential energy:** key to the molecule, bond, electronic state, geometry and computational/experimental method.
- **Lattice energy:** make the sign convention explicit (formation vs dissociation) and distinguish Born–Haber-derived from model-calculated values.

### Voice-note terms preserved as unresolved

- “5 digestion potential”: probable voice-transcription error; possible dissociation potential, but no interpretation is committed.
- “Jet effect”: likely **Jahn–Teller effect**, recorded as probable pending confirmation.
- “the secret of hydride”: likely a hydride acidity/basicity phrase; both acidic and basic hydride behaviour are registered.
- “strength of CSC”: possible oxoacid-strength reference; retained unresolved pending confirmation.
- “FCX SEED”: possible Fajans' rule; recorded as a candidate, not silently corrected.

The registry also adds the **inert-pair effect** as an important separate periodic/chemical concept, not as an assumed decoding of the voice note.

## 4. 118-element baseline

`elements.v1.json` contains 118 unique records in atomic-number order. It includes:
- atomic number, symbol, IUPAC element name;
- period, group (null for the detached f-block rows), s/p/d/f block;
- series, family label, category-confidence status and table region;
- explicit pending placeholders for atomic weight and radioactive reference mass number;
- empty property-value map and source IDs.

For the f-block, La (57) and Ac (89) occupy main-table group 3; Ce–Lu and Th–Lr occupy separate 14-element rows. The family labels are presentation metadata, not a claim that every boundary classification is undisputed. Po and group-12 classifications are marked as convention-dependent; superheavy-element family labels are marked predicted.

## 5. Graphics and realism contract

- **Main table:** a 2D, responsive IUPAC long-form layout remains the reliable fallback and keyboard-accessible source of truth.
- **3D board:** use the repository's existing Three.js 0.187.0 baseline after exact runtime compatibility testing. Build 118 tile placements with a small number of shared geometries/material batches and `InstancedMesh`; avoid 118 independently expensive render loops.
- **Element surfaces:** use physically based materials only where reference imagery/material information supports them. Otherwise label surfaces as illustrative/procedural rather than photographic or experimentally validated.
- **Atomic view:** distinguish shell diagrams, orbital/probability-density views and conceptual animations. A Bohr-style shell animation is not a literal electron trajectory.
- **Crystal view:** render only structure records with a source/COD ID, CIF citation, phase and reported conditions. Allotrope and phase alternatives must be selectable.
- **Spectra:** display measured NIST spectral lines and energy levels; missing holdings remain blank. Link the selected transition to its source record.
- **Real sound:** only call an asset a “recording” when the recording source, actual subject/experiment and reuse license are documented.
- **Scientific sonification:** map measured spectral data to audible frequencies with a documented algorithm. Clearly label it as sonification, not the literal sound of an atom/element.
- **Audio interaction:** audio starts only after user activation; provide Play/Pause/Stop/Mute/Volume and respect page visibility and reduced-motion/accessibility preferences.
- **Performance:** desktop high-quality profile may enable higher shadow/texture/post-processing budgets; mobile uses stronger but controlled glass blur and adaptive render scale/LOD. Choose graphics quality from actual WebGL2 support and runtime frame timing, not screen pixel count alone.
- **Fallback:** Three.js uses WebGL2; since r163 WebGL1 is unsupported. Provide a 2D Canvas fallback for missing WebGL2 or context loss. Dispose GPU resources and stop animations when hidden/unmounted.

## 6. Architecture decision

The existing VSH is a static vanilla-JS application and currently has no root `package.json`. The solar-system route imports Three.js 0.187.0 through an import map and already contains a Canvas fallback.

**Decision for Phase 0:** do not migrate the site. Keep the periodic-table route isolated. Use Three.js directly for the first 3D scene. Evaluate React Three Fiber v9 only in a separately bundled route-level spike if its component model adds enough value to justify adding and pinning React/build dependencies. No change is permitted to unrelated simulations or PYQ modules.

## 7. Acceptance / exit criteria

- [x] 118 element identities and positions have a deterministic machine-readable baseline.
- [x] Source registry records exact observed releases/access dates and limitations.
- [x] Requested properties are catalogued with data scope, units, context requirements and source mapping/status.
- [x] Compound-, ion-, solution- and bond-level values are not misrepresented as elemental constants.
- [x] Ambiguous voice-note phrases are preserved without false certainty.
- [x] High-graphics, scientific-sound, mobile/desktop adaptation and fallback requirements are documented.
- [ ] CIAAW atomic-weight and NUBASE reference-mass values imported into records.
- [ ] Per-property numeric values ingested, independently cross-checked and completeness reported.
- [ ] All crystal/spectral assets individually sourced and license/citation checked.

**Phase 0 status:** the source/schema audit and 118 identity baseline are prepared; measured-property ingestion remains explicitly open and belongs in the next data-import work package.


## Phase 1 data addition — CIAAW atomic-weight display

Phase 1 imports CIAAW's **Abridged Standard Atomic Weights 2024** for elements with a recommended standard value. The exact displayed abridged uncertainty is retained as a string rather than parsed into a false exact scalar. Where CIAAW marks the abridged value unavailable, the tile uses square-bracket mass-number candidates from its NUBASE 2026 radioactive-elements table, including multiple candidates where CIAAW lists them. All 118 records retain explicit source IDs and no guessed fallback is used.

Source records:
- CIAAW abridged standard weights 2024: https://www.ciaaw.org/abridged-atomic-weights.htm
- CIAAW radioactive elements / NUBASE 2026: https://www.ciaaw.org/radioactive-elements.htm



## Phase 2 trend-engine data snapshot

A source-attributed 118-row adapted CSV snapshot was imported from the Folio dataset page. Folio identifies PubChem as the underlying data source and labels the table as adapted. Snapshot date: **2026-09-04**. The source page documents that long-form period/group/layout coordinates are derived display fields, not original PubChem fields.

| Field | Available | Missing |
|---|---:|---:|
| Pauling electronegativity | 95 | 23 |
| PubChem atomic radius | 99 | 19 |
| Ionisation energy | 102 | 16 |
| Electron affinity | 57 | 61 |
| Density | 96 | 22 |
| Melting point | 103 | 15 |
| Boiling point | 93 | 25 |

The trend-values file excludes the adapted CSV atomic-mass and position columns. Atomic weights remain separately sourced from CIAAW abridged 2024/NUBASE 2026.

**Scientific limitations:** the atomic-radius field has no explicit radius-type definition; EN is Pauling scale; electron-affinity signs are preserved without conversion; density and phase-transition conditions are incompletely normalised. The imported values are secondary snapshot data, not primary CIAAW/NIST evaluations. Missing values remain null. The UI labels these limitations and renders gaps rather than fabricating data.

Source page: https://folio.evanzhou.org/tessera/data/periodic_table
CSV snapshot: https://assets.evanzhou.org/tessera/csv/periodic_table.csv
Underlying source interface: https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON
PUG REST documentation: https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest


## Phase 3 — compound and species trend atlas

Phase 3 introduces a separate **compound/species trend dataset** rather than writing contextual properties into `elements.v1.json`. The modules distinguish Group 15 and Group 16 hydrides, Period 3 and Group 15 oxides, Fajans-rule halide comparisons, Group 2 oxysalt thermal stability, halogen standard redox couples, oxoacid acidity rules, selected-ion hydration enthalpies, Group 15 metallic-character progression, and carbocation structure effects.

### Source-derived conditions and limitations

- Group 15 hydride orders, oxide character and halide context: CIET–NCERT Class XII module.
- Group 16 hydride numerical table: CBSE 2026–27 support material. Its first dissociation constants are aqueous at 298 K.
- Period 3 oxide acid-base trend: the simplest order is for highest oxides/highest oxidation states; SiO2 is labelled as a network acidic oxide, not an ordinary soluble acid.
- Group 2 carbonate/nitrate/sulfate/hydroxide thermal trends: qualitative series only; decomposition temperatures vary with experimental conditions. Hydroxide enthalpy examples are source-marked teaching values.
- Halogen E° data: half-reaction-specific standard reduction potentials at 25 °C; not a generic elemental 'oxidising number'.
- Hydration enthalpies: selected-ion values from the University of York Chemistry Data Book at 298 K; single-ion conventions matter.
- Slater calculator: semi-empirical estimate using source-listed electron configurations; predicted/calculated superheavy configurations retain explicit labels.
- Carbocation ordering: structure-dependent organic intermediate stability. It is shown as a separate organic-chemistry module, not a periodic-table scalar.

### Important chemistry guard

Thermal stability, solubility, hydration enthalpy, lattice enthalpy and polarising power are related but not interchangeable. For example, the broad eGyanKosh salt-stability chapter distinguishes small and large anions; the Observatory therefore binds each displayed order to an explicit family (carbonate, nitrate, sulfate or hydroxide), cation group and decomposition context. The same rule is never applied indiscriminately across all salts.

### Phase 3 data source snapshot
