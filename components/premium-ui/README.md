# VSH Premium UI Components

Framework-free UI controllers for Vinit Simulation Hub. This folder intentionally avoids adding React or a build step to the existing vanilla HTML/CSS/JavaScript application.

## Integration status

| Component | Homepage / lab integration | Behaviour |
|---|---|---|
| StatusBadge | Learning Dashboard | Accessible Ready / Calculating / Success / Error status |
| FocusGlowInput | Activity Catalog search | Theme-aware focus ring and input feedback |
| GlassSimulationCard | Learning Dashboard cards | Subtle glass surface and hover treatment |
| AdvancedParameterSlider | Projectile Motion Lab | Numeric tooltip, filled track and synced value label |
| MagneticGlowButton | Dynamic catalog category and View More buttons | Desktop hover magnetism and pointer ripple; disabled on touch/reduced-motion |
| ThinkingState | Experience theme switching and Projectile Motion startup | Accessible loading state with reduced-motion support |
| SuccessStateButton | Daily Quiz correct answer | Temporary success feedback while preserving original child nodes |
| HoldToConfirmButton | Ambient settings reset | Requires a 1.1-second pointer or keyboard hold; ordinary click is not a confirmation path |

## Files

- Each controller is a standalone browser script under `components/premium-ui/`.
- `home-components.css` and `lab-components.css` contain scoped styles. They do not import the generic `premium-ui.css`.
- `home-integration.js` initializes homepage elements, including dynamically-created filter controls.
- `lab-integration.js` initializes explicitly marked Projectile Motion sliders and the startup thinking indicator.
- `README.md` documents the integration contract.

## Safety and maintenance rules

- Keep the VSH vanilla architecture; do not add React solely to consume a component.
- Do not load `premium-ui.css` globally: it defines generic root variables such as `--cyan` that can override VSH theme tokens.
- Preserve simulation physics, existing event handlers, DOM IDs and storage keys.
- Components must be explicitly initialized and provide teardown where they attach listeners or observers.
- Respect reduced-motion preferences and mobile touch behaviour.
- Inspect third-party registry code and its licence before importing any external component.
