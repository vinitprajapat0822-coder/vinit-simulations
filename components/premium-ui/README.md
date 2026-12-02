# VSH Premium UI Components

This folder contains framework-free JavaScript component controllers and their isolated styles for Vinit Simulation Hub.

## Integration rules

- Keep the VSH vanilla HTML/CSS/JavaScript architecture; do not introduce React solely to use a component.
- Load only the component JavaScript required by a page.
- Prefer component-scoped CSS. Do not import `premium-ui.css` globally until its `:root` tokens are namespaced; it currently defines generic variables such as `--cyan` and can override VSH theme tokens.
- Initialize only elements explicitly marked with the relevant `data-pui-*` attribute.
- Preserve existing simulation IDs, event handlers, physics code and shared runtime files.
- Check reduced-motion behaviour, keyboard focus, mobile interaction and local asset references before integrating.
- Third-party snippets must be reviewed and adapted; do not paste unreviewed scripts directly into production.

## Existing controllers

| Controller | Purpose | Integration status |
|---|---|---|
| `StatusBadge` | Accessible ready/calculating/success/error status | Homepage integration started |
| `FocusGlowInput` | Focus treatment for input and textarea | Pending |
| `GlassSimulationCard` | Glass panel styling and header/body/footer slots | Pending |
| `AdvancedParameterSlider` | Range slider fill, value tooltip and output binding | Pending review |
| `MagneticGlowButton` | Hover glow, optional magnetic movement and ripple | Pending review |
| `ThinkingState` | Accessible loading/thinking indicator | Pending review |
| `SuccessStateButton` | Temporary success feedback for buttons | Pending review |
| `HoldToConfirmButton` | Press-and-hold confirmation | Pending security/interaction fix |

## Status badge

The homepage loads `status-badge.css`, `status-badge.js` and `home-integration.js`. Add `data-pui-status-badge` to an element and supply a valid `data-state` (`ready`, `calculating`, `success`, or `error`). Existing text content is preserved as the visible label.

No external package, build step or network request is required.
