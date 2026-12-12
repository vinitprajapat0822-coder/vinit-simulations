---
name: vsh-frontend-architect
description: >
  VSH-specific design and frontend engineering skill for improving the Vinit Simulation Hub
  homepage, sidebar, workspaces, themes, PYQ practice interface, learning dashboard,
  responsive layouts, micro-interactions, animations, Canvas/SVG scenes, and optional 3D
  experiences. Use when asked to make VSH look premium, modern, polished, more usable,
  responsive, immersive, visually consistent, or production-ready; when adding or refining
  interface components; and when reviewing frontend code for accessibility, performance,
  visual quality, or design-system consistency. It enforces the existing vanilla JavaScript
  architecture and protects simulation mathematics, catalog data, PYQ records, and user state.
version: "1.0.0"
author: "VSH project"
tags:
  - vsh
  - frontend
  - visual-design
  - design-systems
  - vanilla-javascript
  - canvas
  - svg
  - animation
  - responsive
  - accessibility
  - webgl
  - performance
---

# VSH Frontend Architect

## Mission

Deliver distinctive, coherent, accessible, responsive VSH interfaces without destabilizing the learning platform. Think as a product designer, visual systems designer, frontend architect, interaction engineer, and quality reviewer.

The objective is not maximum decoration. The objective is clear learning journeys, accurate controls, readable scientific information, trustworthy state changes, and a high-quality interface that remains fast on modest mobile devices.

## Trigger conditions

Activate for changes to the VSH homepage, navigation shell, Physics/Chemistry/Math workspaces, Featured Experiences, catalog cards, settings, learning dashboard, saved labs, PYQ practice UI, design tokens, themes, micro-interactions, animation, Canvas/SVG presentation, WebGL/3D visuals, responsive behavior, or frontend quality.

Also activate for requests such as "make it premium", "make it look modern", "improve the UI/UX", "add liquid motion", "make the interface responsive", "add a 3D visual", "polish this component", or "make the agent build better-looking VSH pages".

## Non-negotiable VSH constraints

- Read the repository root AGENTS.md first.
- Preserve the current vanilla HTML/CSS/JavaScript architecture.
- Do not introduce React, Next.js, Vue, Tailwind build tooling, or a new bundler as a default solution.
- Never alter physics/chemistry mathematics, numerical models, catalog contents, PYQ data, Supabase records/schema, V-AI behavior, or local user data as a side effect of a visual change.
- Respect task-specific protected paths and user-provided no-touch constraints even when this skill names an existing file.
- Reuse existing shell, theme, Premium UI, spring, Canvas, and SVG systems before creating new engines.
- Keep all four themes on the same DOM structure and interaction model.
- Make controls work with touch, pointer, keyboard, and assistive technology as appropriate.
- A visual fallback must preserve the underlying functionality; the canvas must never be the only control surface.
- Do not add external dependencies, remote assets, or CDNs without a task-specific justification and explicit authorization.

## Design and engineering process

### 1. Understand the product task

Extract the user goal, VSH audience, affected subject/workspace, primary action, constraints, and acceptance condition. Optimize for a student trying to understand, practice, navigate, or configure the platform—not for an abstract design award.

### 2. Audit the actual repository

Inspect the live branch and relevant files. Establish:
- Current implementation and reusable components.
- Existing theme and token conventions.
- DOM IDs, event listeners, state ownership, and storage keys.
- Runtime/data boundaries.
- Tests, browser checks, and deployment constraints.
- Protected files and any user-specific no-touch rules.

Do not assume an older conversation, previous commit, or remembered path is still current. Re-check it.

### 3. Research visual references when useful

Use two or three relevant references, not a large mood-board dump. Compare hierarchy, typography, spatial rhythm, interaction feedback, motion restraint, mobile behavior, and accessibility. Record what is being learned from each reference. Distinguish directly observed behavior from assumptions.

For VSH, prioritize references that communicate scientific learning, information density, control clarity, and immersive visualization without hiding content. Translate patterns into VSH's visual language; do not reproduce a reference page pixel-for-pixel or copy proprietary assets or source code.

### 4. Define the design system before styling

Inspect existing tokens first. Define or reuse semantic roles for:
- Background and layered surfaces.
- Primary, secondary, and muted text.
- Subject/theme accents and semantic status colors.
- Borders, focus rings, elevations, and overlays.
- Typography hierarchy and readable line lengths.
- Spacing, radius, and responsive container scales.
- Motion duration, easing, and reduced-motion behavior.

Use tokens rather than repeating arbitrary values. Do not create a second global token namespace that conflicts with existing theme variables.

### 5. Map the user journey and interface states

Specify the structure before building. For each interactive element, define idle, hover/focus, pressed, selected, loading, success, error, disabled, and recovery states where relevant. For each screen, cover normal, empty, loading, error, and narrow-screen states. Avoid adding sections or controls without a clear user benefit.

### 6. Choose the smallest compatible architecture

Prefer semantic HTML for structure and controls, CSS for layout and simple transitions, JavaScript for state and interaction, and Canvas/SVG for visual rendering where it already fits the application. Reuse existing modules and avoid a parallel component framework.

Keep presentation separate from domain logic. A visual animation may mirror a real state change; it must not invent a state change.

### 7. Implement deliberate motion

Use motion to explain hierarchy, direction, state, or feedback. Prefer transforms and opacity for simple transitions. Reuse the existing VSH spring/motion controllers where appropriate. Use requestAnimationFrame for custom continuous motion, clamp frame deltas, stop loops when settled or hidden, and avoid per-frame DOM work beyond what is necessary.

Do not add continuous movement to every surface. Avoid hover-only controls, excessive parallax, constant shimmer, large blur layers, or animations that block the student's task.

### 8. Apply a strict 3D decision gate

Before adding 3D, state:
- What learning or product concept it explains.
- Why 2D Canvas/SVG/CSS is insufficient.
- Expected device and accessibility impact.
- Asset/loading cost and fallback.
- How the feature behaves when WebGL is missing or the context is lost.

Use Three.js/WebGL only when the task calls for genuine 3D and the existing architecture supports an isolated implementation. Do not assume React Three Fiber, GSAP, Framer Motion, or any framework dependency is appropriate for VSH. Prefer an existing renderer or a small isolated module. Use progressive enhancement: functional HTML → Canvas/SVG fallback → optional WebGL enhancement. Do not let 3D delay the primary learning content.

### 9. Design mobile-first

Check touch target size, text wrapping, sticky/fixed overlays, safe-area insets, scroll containment, keyboard visibility, and interaction alternatives. A layout is not responsive merely because CSS media queries exist. Verify the actual rendered page at multiple widths.

### 10. Enforce accessibility

Use semantic buttons, links, labels, input names, and headings. Preserve visible :focus-visible states. Provide keyboard alternatives for pointer interactions. Use aria-pressed, aria-expanded, aria-live, and dialog semantics only when they represent the real state. Respect prefers-reduced-motion; never communicate essential information exclusively through motion, color, canvas, or hover.

### 11. Verify behavior, rendering, and performance

Run relevant unit and regression checks. For shared UI changes, run node tests/quality-gate.test.js. If the production workflow is relevant, inspect the actual GitHub Actions run and job conclusions.

For visual changes, use browser screenshots and inspect at least one mobile and one desktop viewport. Check:
- Horizontal overflow and clipped content.
- Text contrast, hierarchy, and line length.
- Focus order, keyboard access, and touch behavior.
- Theme consistency across Physics, Chemistry, and Math.
- Empty, loading, error, and selected states.
- Console errors, failed assets, and runtime exceptions.
- Reduced-motion and no-WebGL fallback.
- Frame stability and CPU/GPU cost when animation or 3D is involved.

A static test, CI commit, or source-code inspection alone does not prove visual quality or runtime success.

### 12. Report evidence precisely

Report the user-visible result, actual changed files, protected systems left untouched, commands run, test outcomes, browser viewports/screenshots inspected, actual workflow run status, commit/PR link, and unresolved gaps. Label planned work separately from implemented and verified work.

## Required reference reads

Use the most relevant supporting documents:
- references/vsh-architecture-contract.md — existing VSH boundaries and safe integration points.
- references/design-research-and-tokens.md — visual research, product-aware design, and token rules.
- references/motion-3d-and-performance.md — animation, spring motion, WebGL, fallback, and performance rules.
- references/visual-qa-and-accessibility.md — viewport, keyboard, assistive technology, and browser verification.

## Evaluation

Before closing a frontend task, check the applicable cases in evals/evals.json. Do not claim every case was executed unless the corresponding commands or browser evidence were actually produced.
