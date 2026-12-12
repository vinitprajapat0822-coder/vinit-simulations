# VSH Visual QA, Responsive Design, and Accessibility

## Viewport matrix

For meaningful layout changes, inspect at least:
- Narrow phone: 360 × 800 or nearest available.
- Common phone: 390 × 844 or nearest available.
- Tablet: 768 × 1024.
- Desktop: 1366 × 768 or nearest available.
- Wide desktop: 1600 × 900 when the layout uses wide containers.

Record actual viewport sizes used. If one cannot be tested, report it rather than implying coverage.

## Responsive checks

- No horizontal page overflow or clipped actions.
- Headers, sidebar, dialogs, sticky surfaces, and workspace views do not overlap.
- Safe-area insets are respected.
- Search, inputs, sliders, graphs, and formula labels remain usable at phone width.
- Touch targets are comfortably operable and not separated by tiny gaps.
- On-screen keyboards do not obscure the active field or submit control.
- Scroll containers have predictable behavior and preserve important scroll position.

## Accessibility checks

- Semantic buttons, anchors, form labels, headings, and landmarks.
- Visible keyboard focus on every interactive element.
- Logical tab order and Escape behavior for overlays/dialogs.
- Appropriate state semantics such as aria-pressed, aria-expanded, aria-current, aria-live, and dialog labels.
- Screen-reader text for icon-only controls.
- No information communicated through color or animation alone.
- Reduced-motion mode has a complete, usable experience.
- Canvas/3D has a descriptive label when informative or is hidden from assistive technology when purely decorative; equivalent DOM content remains available.

## Functional states

Test normal, hover/focus, pressed, selected, disabled, loading, empty, error, retry, cancellation, and successful completion as applicable. Ensure animations never bypass validation or modify application state independently.

## Browser and runtime checks

- No uncaught console errors or unhandled promise rejections.
- No broken local paths, missing styles/scripts, or failed essential assets.
- Verify the real action behind each CTA/control.
- Verify page behavior after navigation, back/close, resize, visibility changes, and repeated activation.
- Test offline behavior when the feature is expected to work offline.
- Test no-WebGL and context-loss fallback for 3D features.
- Test keyboard, touch, pointer, and reduced-motion interaction paths.

## Evidence standard

Visual verification means screenshots or browser inspection of the actual rendered page, not a CSS review. Automated checks and screenshots are complementary:
- Unit/regression tests protect behavior.
- Browser smoke tests protect live interactions and routes.
- Screenshot inspection protects hierarchy, spacing, clipping, and responsive presentation.
- Performance profiling protects animation/rendering cost.

Report the test command, exact result, browser and viewport, and inspected screenshot/evidence location when available. If no browser run occurred, say visual verification remains outstanding.
