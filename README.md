# Vinit Simulation Hub

**Vinit Simulation Hub (VSH)** is a browser-based, Physics-first interactive STEM learning platform for JEE and senior-secondary learners. It combines interactive simulations, subject workspaces, Chemistry labs, a Learn architecture, and PYQ practice infrastructure.

- **Live site:** https://vinit-simulation.is-a.dev/
- **GitHub Pages:** https://vinitprajapat0822-coder.github.io/vinit-simulations/
- **Repository:** https://github.com/vinitprajapat0822-coder/vinit-simulations

## Current product status

Catalog snapshot: **16 December 2026**. Counts are taken from the explicit `status` fields in `catalog.js`; they describe catalog entries, not guaranteed unique pages or completed syllabus coverage.

| Area | Live entries | Coming soon |
|---|---:|---:|
| Physics: kinematics, forces, energy/momentum, waves, optics, E&M, rotation, fluids, modern physics, tools and exploration | 119 | 0 |
| Chemistry: physical, inorganic, organic and practical | 11 | 18 |
| **Total catalog entries** | **130** | **18** |

Some entries share a route, so catalog-entry counts must not be presented as unique page counts. The Mathematics workspace has graphing, vector and numerical tools, but Mathematics does not yet have its own dedicated simulation catalog. The Chemistry catalog is also uneven: practical chemistry and several physical/inorganic modules remain planned.

### Physics examples

- Projectile Motion, Minimum Speed to Hit Target, 1D Motion, Free Fall and Relative Velocity
- Newton's Laws, Friction, Inclined Plane, Atwood Machine and Tension
- Work–Energy, Collisions, Impulse, Momentum and Conservation
- SHM, Pendulum, Waves, Doppler Effect, Beats and Resonance
- Mirrors, Lenses, Prism, Interference, Diffraction and Polarization
- Coulomb's Law, Electric Fields, Capacitors, Kirchhoff's Laws and EMI
- Moment of Inertia, Angular Momentum, Rolling Motion and Centre of Mass
- Photoelectric Effect, Bohr Model, de Broglie Wavelength and Radioactivity

### Chemistry examples

- Organic Chemistry: inductive effect, resonance, hyperconjugation, acidity and carbocation stability
- Physical Chemistry: Mole Concept and selected interactive modules
- Inorganic Chemistry: Rutherford experiment and VSH Elemental Observatory
- Elemental Observatory routes: Periodic Table, Molecular Studio, Solid-State Studio, XRD Studio, and Ion & Solution Lab

## Learning and exam-practice infrastructure

- **Learn workspace:** subject/chapter/topic/subtopic navigation based on the JEE Main 2027 taxonomy (20 Physics, 20 Chemistry and 14 Mathematics units). Its architecture contains 169 topics and 457 subtopics. One Hinglish draft pilot now covers Physics → Kinematics → Linear motion → Position/displacement/speed/velocity; it is not published or shown as verified teaching content. There are still zero academically verified/published lesson records.
- **PYQ Practice:** Practice, Custom Test, Progress & Archive views, bookmarks and local progress features are implemented. The bundled question set is explicitly a small starter sample; the historical archive inventory is not a complete imported or verified IIT-JEE/AIEEE/JEE Main/JEE Advanced question corpus.
- **V-AI learning support:** the hub includes an offline knowledge layer and an optional Gemini/BYOK bridge. Availability of an external model depends on its configuration and network access.

Do not interpret the displayed public-bank inventory count as the total number of official questions asked in past examinations. See [PYQ archive status](docs/PYQ_ARCHIVE_2006_2026.md) and the [canonical PYQ data contract](docs/PYQ_DATA_CONTRACT.md).

## Technology and architecture

- Vanilla HTML, CSS and JavaScript; no React/Next.js application migration.
- Canvas 2D and SVG for many simulations, with selected Three.js/WebGL scientific scenes and explicit fallback paths.
- Shared rendering infrastructure in `core/CanvasManager.js` and `core/SimulationEngine.js`.
- `catalog.js` remains the activity catalog source of truth.
- Existing Premium UI components live in `components/premium-ui/`.
- Physics calculations use analytical models where appropriate; a visual physics engine is not treated as the authority for JEE equations.
- Selected Chemistry studios use adaptive rendering profiles and synthetic scientific sonification. Synthetic sonification is not an acoustic laboratory recording.

The project is designed for mobile and desktop browsers, but automated responsive checks do not replace testing on physical phones and tablets. Do not assume every WebGL feature or frame rate is available on every device.

## Development and verification

Most pages are static HTML/CSS/JS and can be served locally. From the repository root:

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/`.

The repository contains focused model, integrity, browser and data-contract tests under `tests/`. Useful examples:

```bash
node tests/quality-gate.test.js
node tests/moment-of-inertia.test.js
node tests/rolling-motion.test.js
node tests/periodic-table-phase9-render-audio.test.js
node tests/pyq-archive-coverage.test.js
```

Playwright-based browser tests require Playwright and its Chromium browser to be installed. The GitHub Actions Quality Gate and Production Runtime Smoke workflows provide the full CI environment.

For architecture boundaries and frontend contribution rules, see [VSH Frontend Engineering System](docs/VSH_FRONTEND_ENGINEERING_SYSTEM.md). For Chemistry scientific scope, see `docs/chemistry/periodic-table/`.

## Known limitations and roadmap

- **Execution roadmap:** [VSH 2027 gated delivery plan](docs/VSH_EXECUTION_ROADMAP_2027.md) — release gates, Learn review, PYQ verification, Mathematics/Chemistry workstreams, device QA and licensing.

1. Expand the Mathematics simulation catalog beyond the current graphing/vector/numerical tools.
2. Author and academically review actual Learn lessons against the existing syllabus blueprint.
3. Expand the verified PYQ corpus by source, exam, year, paper and shift; preserve explicit unverified/review states.
4. Complete the planned Chemistry modules, especially practical chemistry and remaining physical/inorganic areas.
5. Keep desktop/mobile browser smoke green, then validate touch, rendering, audio and thermal behaviour on physical devices.
6. Keep model assumptions, source provenance and scientific limitations visible for every relevant lab.

## AI-assisted frontend development

Repository-level coding-agent instructions live in [AGENTS.md](AGENTS.md). The VSH-specific visual design and frontend engineering skill is in [.agents/skills/vsh-frontend-architect/SKILL.md](.agents/skills/vsh-frontend-architect/SKILL.md). It preserves the vanilla HTML/CSS/JavaScript architecture and protects simulation models, the catalog, PYQ/Supabase systems and student state.

See [VSH Frontend Engineering System](docs/VSH_FRONTEND_ENGINEERING_SYSTEM.md) for product requirements, architecture boundaries, supervised implementation roles, acceptance tests and delivery constraints. These files document a supervised development process; they do not imply that independent agents have been deployed.

## License and reuse

No root-level `LICENSE` file is currently published in this repository. Until the project owner selects and adds an explicit licence, public repository visibility should not be interpreted as an open-source reuse grant. Do not assume permission to redistribute or incorporate the code under a licence that has not been chosen.


### Reusable rendering and media automation references

- [AI Development, 3D Rendering & Media Automation Stack](docs/AI_DEVELOPMENT_RENDERING_MEDIA_STACK.md) — TypeScript strict-mode defaults for new projects; Three.js/R3F, Rapier, PBR, shaders, incremental render passes, media tooling, package verification and device-safety gates.
- [Reusable rendering/media skill](.agents/skills/ai-development-rendering-media-stack/SKILL.md) — triggerable project-agent instructions for new projects.
- [Obscura agent-browser reference](.agents/skills/obscura-agent-browser/REFERENCE.md) — separate, verify-before-use browser/MCP research.

These references do not change VSH's vanilla HTML/CSS/JavaScript runtime or authorize React migration, new dependencies, MCP installation or external tool execution.
