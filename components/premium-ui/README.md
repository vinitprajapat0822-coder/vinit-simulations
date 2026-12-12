# VSH Premium UI Components

Framework-free UI controllers for Vinit Simulation Hub. This folder intentionally avoids adding React or a build step to the existing vanilla HTML/CSS/JavaScript application.

## Integration status

| Component | Homepage / lab integration | Behaviour |
|---|---|---|
| StatusBadge | Learning Dashboard | Accessible Ready / Calculating / Success / Error status |
| FocusGlowInput | Activity Catalog search | Theme-aware focus ring and input feedback |
| GlassSimulationCard | Learning Dashboard cards | Subtle glass surface and hover treatment |
| AdvancedParameterSlider | Projectile Motion Lab | Numeric tooltip, filled track and synced value label |
| MagneticGlowButton | Dynamic catalog category, View More, lab-save and Saved Labs removal controls | Subtle desktop pointer magnetism and ripple; disabled on touch/reduced-motion |
| ThinkingState | Experience theme switching and Projectile Motion startup | Accessible loading state with reduced-motion support |
| SuccessStateButton | Daily Quiz correct answer | Temporary success feedback while preserving original child nodes |
| HoldToConfirmButton | Ambient settings reset | Requires a 1.1-second pointer or keyboard hold; ordinary click is not a confirmation path |
| Saved Labs Split Confirm | Saved Labs removal | First action opens explicit Remove / Keep choices; removal only occurs after the second confirmation |

## Files

- Each controller is a standalone browser script under `components/premium-ui/`.
- `home-components.css` and `lab-components.css` contain scoped styles. They do not import the generic `premium-ui.css`.
- `home-integration.js` initializes homepage elements, including dynamically-created filter controls.
- `vsh-microinteractions.js` attaches the existing magnetic controller to save controls and adds the delegated Saved Labs split-confirm flow; `vsh-microinteractions.css` keeps the confirmation controls theme-aware and touch-sized.
- `lab-integration.js` initializes explicitly marked Projectile Motion sliders and the startup thinking indicator.
- `README.md` documents the integration contract.

## Safety and maintenance rules

- Keep the VSH vanilla architecture; do not add React solely to consume a component.
- Do not load `premium-ui.css` globally: it defines generic root variables such as `--cyan` that can override VSH theme tokens.
- Preserve simulation physics, existing event handlers, DOM IDs and storage keys.
- Components must be explicitly initialized and provide teardown where they attach listeners or observers.
- Respect reduced-motion preferences and mobile touch behaviour.
- Inspect third-party registry code and its licence before importing any external component.


## VSH Main Interface V2.1

- `vsh-app-shell.js` owns the single sidebar, full-screen workspace views, header search placement, Saved Labs and device-local display profile.
- `vsh-app-shell.css` owns the shared shell, responsive layout, liquid-glass search pill, safe-area spacing and subject-aware visual tokens.
- `vsh-liquid-physics.js` already drives the Physics/Chemistry subject selector with a bounded mass-spring-damper active pill; the new microinteraction layer reuses rather than duplicates that motion system.
- The original `#search` input is moved into the header. Its existing catalog search listener remains the single source of truth.
- The mobile header reserves the left half for the menu/logo and uses the right half for the search pill; safe-area insets protect edge cutouts.
- Settings, Learning Dashboard, Featured Labs, Quick Start, About, Help, Recent Activity, Saved Labs and Local Profile open as dedicated full-screen workspace views.
- A workspace view makes the underlying page inert and restores its previous focus/scroll state on close.
- The four theme choices use one shared Featured Experiences structure. Theme changes update the visual palette; they do not select a different layout.
- Physics uses the established Holographic, Control Room and Constellation palettes; Terminal keeps its monospace identity with a restrained accent refinement.
- Chemistry uses a distinct Emerald palette for each of the four themes.
- Saved Labs reuses the existing favorites key (`vsh-favorites-v1`) so previous favorites remain visible; Local Profile (`vsh-local-profile-v1`) is stored in browser Local Storage. They are device-local and are not a cloud account.
- Existing subject, theme, appearance, ambient, progress, recent-activity and completion storage keys are preserved.
- The AI study tutor is intentionally outside this UI change.

### V2.1 regression coverage

`tests/quality-gate.test.js` checks the shell integration, layout consistency, subject palettes and preservation requirements. `tests/production-smoke.test.js` covers desktop/mobile header search, sidebar navigation, workspace views, theme switching, appearance settings and Saved Labs.
