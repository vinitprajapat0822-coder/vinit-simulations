# Visual Research and VSH Design-System Rules

## Design from the user task

Start with the student's job:
- Find a relevant topic or simulation.
- Understand a concept or physical relationship.
- Change a parameter and see the result.
- Practice a JEE question or test an answer.
- Review progress or return to a saved lab.

Design hierarchy, copy, density, and motion around that job. Do not make a learning tool behave like a generic marketing page.

## Visual reference method

1. Find two or three relevant references (scientific learning tools, technical dashboards, interactive explainers, or a specific high-quality control pattern).
2. Inspect the actual rendered page or provided screenshots rather than relying on promotional descriptions alone.
3. Extract design evidence: content hierarchy, spacing, type scale, control behavior, motion timing, responsive adaptation, and accessibility cues.
4. Record what is useful and why. Distinguish directly observed behavior from assumptions.
5. Create an original VSH implementation using the existing visual language. Never copy a complete layout, brand identity, proprietary asset, or source code.

Reference research is optional for a small bug fix. It is useful for a substantial redesign or new visual experience.

## Design-system inventory

Inspect existing variables and scoped styles before introducing values. Prefer semantic roles over one-off color names:
- Background and layered surfaces.
- Primary, secondary, and muted text.
- Subject/theme accents and semantic status colors.
- Borders, focus rings, elevations, and overlays.
- Typography hierarchy and readable line lengths.
- Spacing, radius, and responsive container scales.
- Motion duration, easing, and reduced-motion behavior.

These are conceptual token roles, not a requirement to overwrite VSH's existing token names. Map to current CSS variables first. Avoid global values that override theme-specific tokens.

## Typography

- Use a clear three-level hierarchy: screen/section title, component title, explanatory/body text.
- Keep formulas, units, graph labels, and numeric outputs legible at phone width.
- Avoid oversized display headings inside dense scientific workspaces.
- Use tabular numerals for values that update frequently when it improves scanning.
- Keep text selectable and available in the DOM; do not bake essential instructions into a canvas image.

## Layout and spacing

- Establish consistent content width and spacing rhythm.
- Group related controls; keep the active simulation/result visually dominant.
- Avoid walls of identical cards. Use hierarchy, grouping, and alignment to communicate importance.
- Maintain predictable positions for labels, values, and actions so students can compare states.
- Use safe-area insets for edge-to-edge mobile UI and preserve scroll context in workspaces.

## Glass and depth

Glass effects should separate layers, not reduce readability. Use blur sparingly, ensure text contrast over variable backgrounds, and avoid applying expensive backdrop filters to large scrolling regions. Borders, spacing, and elevation should carry hierarchy even when blur is unavailable.

## Color and subject identity

- Physics, Chemistry, and Math may use different accent palettes where already established.
- Use semantic state colors consistently; do not rely on color alone to indicate correctness or status.
- All themes must preserve contrast, focus indication, and the same information hierarchy.
- Keep visual decoration subordinate to controls, equations, graphs, and learning content.

## Design review questions

- Can a student identify the current subject, workspace, and primary action immediately?
- Are values, labels, formulas, and controls easy to scan?
- Does each decorative effect improve grouping, feedback, or explanation?
- Does the screen remain clear with reduced motion and blur disabled?
- Is the narrow viewport designed deliberately rather than compressed from desktop?
