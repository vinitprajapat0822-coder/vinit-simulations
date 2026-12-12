# AI Frontend Skill — Source Notes and Attribution

This repository contains an original VSH-specific agent skill. The workflow is informed by high-level engineering ideas visible in the following sources; it does not import their framework stack or copy their private implementation.

## 1. Devesh Punjabi — 3D Website Architect

- Repository: https://github.com/deveshpunjabi/3d-website-skill
- Reviewed revision: 98f4cd4bfdf4cbb87c0f40d59d681158c490e9a5
- License observed in source repository: MIT
- Useful ideas adopted at the level of approach: product understanding before code, visual reference research, explicit design-system planning, intentional animation hierarchy, a decision gate for 3D, progressive enhancement, performance budgets, responsive fallbacks, evaluation prompts, and a final quality/review loop.
- VSH adaptation: framework-neutral vanilla HTML/CSS/JavaScript; existing VSH Canvas/SVG, spring, shell, and Premium UI systems take precedence. React Three Fiber, Next.js, GSAP, and Framer Motion are not introduced by this skill.

No original source code or reference-document passages have been copied into the VSH skill. The MIT license is recorded here as source provenance; the upstream repository remains the authoritative source for its license and terms.

## 2. Kailash Developer — Product Engineering Portfolio

- Repository: https://github.com/Kailash-dev/kailash-dev.github.io
- Reviewed revision: 405e03c06529f5cf12d03e683ccad3b0479f75cd
- License observed in source repository README: private / all rights reserved.
- Useful public structural ideas considered: a permanent project source-of-truth document, dedicated architecture/design/roadmap/decision records, agent behavior rules, modular feature organization, centralized motion tokens, and build/lint/typecheck/CI gates.
- VSH adaptation: independently authored root AGENTS.md, skill references, Codelit-style architecture/traceability notes, and regression checks. No portfolio source code, copy, visual assets, or private implementation has been copied.

## 3. Medium article

- Article: https://medium.com/@theexplainer/6-github-repos-that-make-ai-coding-agents-build-better-looking-websites-992418cdee76
- Reviewed on 12 December 2026.
- High-level lesson used: agents need observable design references, responsive inspection, structured collaboration/review, and verification—not just a larger prompt.

## Scope note

These sources are research inputs. They do not grant permission to reproduce complete websites, assets, proprietary code, or another project's private design system. The VSH skill is written for VSH's own audience, architecture, constraints, and quality gates.
