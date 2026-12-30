# Vinit Simulation Hub — Agent Instructions

These instructions apply to every coding agent working in this repository.

## Read before implementation

For any homepage, workspace, theme, interaction, animation, responsive-layout, visual-design, or 3D task, read:

- .agents/skills/vsh-frontend-architect/SKILL.md
- The relevant references linked from that skill
- docs/VSH_FRONTEND_ENGINEERING_SYSTEM.md for scope, architecture, and acceptance gates

The skill is a project-specific workflow, not permission to expand the user's requested scope.

## Repository invariants

1. Preserve the existing vanilla HTML/CSS/JavaScript architecture. Do not migrate the project to React, Next.js, Vue, a bundler, or a component framework for a visual task.
2. Preserve simulation mathematics, numerical models, formulas, units, presets, validation, and existing simulation behavior. A UI change must not silently change a scientific model.
3. Treat catalog.js and the exported CATALOG / CATEGORIES data as authoritative runtime data. Do not rewrite, reorder, regenerate, or delete catalog entries for visual-only work.
4. Do not edit core/CanvasManager.js, core/SimulationEngine.js, physics-core.js, or individual simulation model files for a styling task. A model change requires explicit scope and tests for the affected behavior.
5. Treat PYQ content, Supabase schema/RLS, live records, answer keys, import pipelines, authentication, and V-AI knowledge/prompt data as protected. Never delete, rewrite, reseed, or bulk-update them during a frontend-only task.
6. Preserve existing localStorage keys and stored user progress, favorites, profile, appearance, and recent activity. Do not perform storage migrations or clear data unless explicitly requested and justified.
7. Keep the four VSH themes as visual skins over the same structure and behavior. Theme selection must not change catalog meaning, navigation, or subject behavior.
8. Reuse the existing shell, Premium UI controllers, Canvas/SVG rendering, and design tokens before creating parallel systems.
9. Do not add external dependencies, remote scripts, fonts, models, or CDNs by default. Every new dependency needs an explicit technical reason, a fallback plan, and approval within the task scope.
10. Keep secrets, service-role keys, private environment values, and personal data out of source files, prompts, logs, screenshots, and test fixtures.

## Required workflow

1. Read the task constraints and inspect the current implementation before editing.
2. Record the starting branch/commit and the exact files in scope.
3. Describe the smallest viable change and the behavior that must remain unchanged.
4. Implement in existing project conventions; prefer isolated new files over broad rewrites.
5. Run the relevant unit/regression checks and node tests/quality-gate.test.js when the change affects shared UI or runtime wiring.
6. For visual changes, inspect real browser screenshots at mobile and desktop widths; do not treat source inspection or a green unit test as visual verification.
7. Inspect console errors, missing assets, layout overflow, keyboard/touch behavior, and reduced-motion behavior.
8. Report exact files changed, commands and results, screenshots or browser evidence actually inspected, remaining gaps, and the commit/PR reference.

## Scope and approval

- Never infer permission to edit a protected system from a nearby UI task.
- If a requested result conflicts with a repository invariant, explain the conflict and propose a bounded alternative.
- A plan, agent role, generated patch, or passing static assertion is not proof of a production runtime result.
- Do not report a deployment or production smoke test as successful until its actual run has completed successfully.


## Reusable cross-project technical references

For a **new standalone TypeScript/3D project** or an explicitly approved new 3D subsystem, also read:

- .agents/skills/ai-development-rendering-media-stack/SKILL.md
- docs/AI_DEVELOPMENT_RENDERING_MEDIA_STACK.md

For an explicitly requested browser-agent/MCP evaluation, read the separate reference:

- .agents/skills/obscura-agent-browser/REFERENCE.md

These are cross-project reference defaults only. They do not override this file's VSH invariants: do not migrate VSH to React/TypeScript, do not add packages or build tooling by default, and preserve its existing vanilla HTML/CSS/JavaScript, Canvas/SVG and protected data/model systems. Any dependency or architecture change still requires explicit task scope and approval.
