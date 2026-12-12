# VSH Architecture Contract for Frontend Work

This reference records observed repository entry points and the boundaries a visual implementation must respect. It is not a replacement for inspecting the current branch before each task.

## Observed entry points and reusable systems

| Area | Observed path | Contract |
|---|---|---|
| Homepage and top-level page structure | index.html | Main UI composition and script/style integration; changes can affect many modules. |
| Catalog | catalog.js | Exports the catalog/category data used by browser controllers; data source, not a styling playground. |
| Shared renderers | core/CanvasManager.js, core/SimulationEngine.js | Shared rendering and frame infrastructure; avoid for isolated visual tasks. |
| Experience/theme system | hub-experiences.js, hub-experiences.css | Existing experience/theme presentation system. |
| App shell | components/premium-ui/vsh-app-shell.js, components/premium-ui/vsh-app-shell.css | Sidebar, views, header/search placement, Saved Labs, local profile, and shell interactions. |
| Existing spring/liquid controller | components/premium-ui/vsh-liquid-physics.js | Existing mass-spring-damper behavior for the homepage subject pill and surface pulse. |
| Homepage component integration | components/premium-ui/home-integration.js | Initializes existing Premium UI controllers on homepage surfaces. |
| Shared Premium UI components | components/premium-ui/ | Reusable browser-global controllers and scoped component styles. |
| Regression suite | tests/quality-gate.test.js | Validates catalog, homepage wiring, protected behavior, and shared modules. |

Re-check paths and current implementations before relying on this table. Existing branch changes may supersede this snapshot.

## Safe integration principles

### Presentation versus domain behavior

- Keep UI-only changes in scoped CSS, component presentation code, and existing shell integrations.
- Reuse the existing UI controller or event/state owner where available.
- Keep formulas, numerical models, simulation presets, input ranges, and scientific units independent from visual effects.
- A progress ring, glow, spring, or transition must reflect actual state; it must not fabricate completion, download progress, authentication, or data persistence.

### Catalog and data boundaries

- Read from CATALOG / CATEGORIES; do not create a second copy of catalog data for a visual experience.
- A category filter, card, or search suggestion must keep the existing source-of-truth item ID and URL.
- Never remove or silently mutate existing catalog entries to simplify the UI.
- PYQ question content, answer keys, Supabase schemas/RLS, live records, social data, and import pipelines are protected unless a task explicitly includes them.

### App shell boundaries

- Inspect VSHAppShell methods and DOM ownership before adding navigation or workspace controls.
- Do not add duplicate sidebars, overlays, settings roots, search inputs, or competing event handlers.
- Preserve focus restoration, inert background behavior, scroll locking, keyboard shortcuts, and theme state.
- Keep the existing four themes as palette/skin changes over the same layout and interaction structure.
- A theme must not change data, navigation destinations, question order, scientific calculations, or feature availability.

### Storage compatibility

- Read existing storage keys before introducing state.
- Preserve saved labs, local profile/avatar, recent activity, subject/theme/appearance settings, progress, streaks, and completion state.
- Do not clear, rename, or migrate storage as a side effect of a UI enhancement.
- For any required migration, specify old/new formats, backup behavior, rollback behavior, and tests before implementation.

### Dependency policy

The default is no new dependency and no build-step change. Before adding a library or remote asset, document the functionality gap, bundle/runtime cost, offline impact, licence, mobile behavior, fallback, and maintenance cost. Wait for explicit task authorization when the change expands the dependency surface.

## Integration decision tree

1. Can existing VSH DOM, CSS, a Premium UI controller, or the existing Canvas/SVG renderer solve the task? Reuse it.
2. Is the change a self-contained new interaction? Add a small isolated controller and scoped stylesheet; preserve existing event/state ownership.
3. Does it require new 3D rendering? Isolate the scene, lazy-load it, retain usable content before it loads, and provide Canvas/SVG/DOM fallback.
4. Does the task cross into simulation math, catalog content, PYQ/Supabase, auth, V-AI, or stored user state? Stop treating it as a visual-only task; require explicit scope and domain-specific regression tests.
