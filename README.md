# Vinit Simulation Hub 🚀

Mobile-friendly interactive physics simulation platform for JEE aspirants and science enthusiasts. Inspired by oPhysics breadth with a clean, modern UI.

**Live site:** https://vinit-simulation.is-a.dev/

**GitHub Pages:** https://vinitprajapat0822-coder.github.io/vinit-simulations/

## Current Status

### 12 Live Labs
**Kinematics**
- Projectile Motion Lab (vectors, target mode, physics-core)
- Minimum Speed to Hit Target
- 1D Motion Graphs
- Uniform Acceleration (SUVAT)
- Free Fall & Gravity
- 2D Vector Lab
- Motion on Incline

**Fluids**
- Floating Ice & Rope Length Lab (Archimedes / buoyancy)

### Planned
~130+ activities across Forces, Conservation, Waves, Optics, E&M, Rotation, Modern Physics, Tools & Fun.

## Features
- Accurate JEE-level equations and formulas
- Interactive controls + real-time canvas rendering
- Mobile-first responsive design
- Shared `physics-core.js` for reliable calculations
- Multiple hub themes
- Basic unit tests for projectile physics

## Structure
```
index.html              → Hub + catalog
catalog.js              → Activity list (live / coming-soon)
physics-core.js         → Shared projectile physics engine
hub-experiences.js/css  → Theme & experience system
hub-home-themes.css     → Home themes
projects/               → Individual simulation labs
tests/                  → Unit tests
```

## AI-assisted frontend development

Repository-level coding-agent instructions live in [AGENTS.md](AGENTS.md). The VSH-specific visual design and frontend engineering skill is in [.agents/skills/vsh-frontend-architect/SKILL.md](.agents/skills/vsh-frontend-architect/SKILL.md). It preserves the vanilla JavaScript architecture and protects simulation, catalog, PYQ, and student-state systems.

See [VSH Frontend Engineering System](docs/VSH_FRONTEND_ENGINEERING_SYSTEM.md) for the product plan, architecture boundaries, verification requirements, and source notes.

## Local Development
Just open `index.html` or any file in `projects/` in a browser. No build step required.

## Next Focus
1. Polish existing live labs for consistency
2. Modern Physics section (Photoelectric, Bohr, de Broglie, Radioactivity)
3. Forces & Waves labs