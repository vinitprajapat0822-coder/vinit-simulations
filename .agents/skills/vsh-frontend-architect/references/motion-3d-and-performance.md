# Motion, 3D, WebGL, and Performance Rules

## Motion hierarchy

Use three levels only when useful:
1. State feedback: press, select, save, success, error.
2. Spatial guidance: tab/route transitions, panel open/close, scroll reveal.
3. Ambient motion: slow, low-contrast movement that can stop and never competes with content.

The first two are usually enough for VSH. Ambient motion is optional and should be limited.

## Prefer simple rendering paths

- Use CSS transitions for small opacity/transform/color changes.
- Use the existing VSH spring controller for interactions that benefit from physical easing.
- Use Canvas2D or SVG for lightweight visual effects and scientific drawings.
- Use WebGL/Three.js only when a real 3D scene materially explains the topic or interaction.
- Do not add React Three Fiber, GSAP, Framer Motion, or a renderer framework just because an inspiration skill uses it.

## Spring animation

For a damped spring, reason about displacement, velocity, stiffness, and damping rather than using an arbitrary elastic CSS curve for every movement. Use the existing controller where possible. Any new loop should:
- Use requestAnimationFrame.
- Calculate elapsed time and clamp large frame deltas.
- Stop when the system settles.
- Pause when the page is hidden or the element is not relevant.
- Cancel on teardown and prevent duplicate loops/listeners.
- Avoid writing large numbers of DOM styles or triggering layout on every frame.
- Keep the semantic DOM state synchronized with the visual position.

## Reduced motion and interaction

- Read prefers-reduced-motion before starting non-essential movement.
- Provide a static or instant state change when reduced motion is requested.
- Never make essential information available only through motion.
- Hover effects must have keyboard focus and touch equivalents.
- Do not trigger a hover-only action on touch devices.
- Use visible focus and clear selected/pressed state.

## 3D decision and isolation

Before creating a scene, justify why Canvas2D/SVG cannot express the required concept. Document:
- Scene purpose and interaction.
- Renderer and asset source.
- Approximate scene complexity and device behavior.
- Lazy-load and loading-state behavior.
- Fallback and failure behavior.
- Cleanup of GPU resources, listeners, observers, and workers.
- Reduced-motion behavior and keyboard/touch alternative.

Keep 3D in an isolated module or route. Avoid changing shared simulation engines to support a decorative scene.

## WebGL resilience

- Feature-detect WebGL2, then WebGL where needed.
- Handle context creation failure and context loss.
- Provide a Canvas2D/SVG/DOM fallback with the same essential information and navigation.
- Do not block the rest of VSH if the 3D bundle, model, worker, or CDN is unavailable.
- Do not claim WebGL support based solely on browser name or user-agent string.
- Do not load large 3D assets before the user reaches the experience.

## Performance verification

Measure before and after when motion/3D affects shared screens:
- Main-thread long tasks and dropped frames.
- Frame-time distribution under active interaction.
- Canvas pixel ratio and total draw work.
- Asset transfer size and load timing.
- CPU/GPU cost on a representative low/mid-range mobile device.
- Idle behavior after animations settle.
- Battery/thermal impact for sustained scenes where practical.

60 FPS is a target on capable 60 Hz hardware, not a guarantee. Report measured devices and limits. Do not infer a performance result from the source code or from a short desktop recording.
