# VSH Frontend Engineering System

**Status:** Implemented as repository-level agent guidance and a reusable skill.  
**Source snapshot:** VSH main at 86bb3114cedabf9ccdfb42c373eb5a3da1b5db64 when reviewed.  
**Scope:** Frontend design, UI architecture, interactions, motion, 3D enhancement, responsive QA, and delivery discipline.  
**Not in scope:** Changes to simulation equations, PYQ content, Supabase records/schema, authentication, V-AI behavior, or user storage.

## 1. Product plan (Codelit-style)

### Outcome

When a coding agent works on VSH's visual interface, it should produce a product-aware, cohesive, responsive, accessible change that respects the existing vanilla architecture and can be verified without destabilizing scientific or student-data systems.

### User and problem

Primary users are students using VSH on mobile and desktop to explore science simulations, navigate subjects, practice JEE questions, and review learning progress. A generic web-design skill can suggest an attractive landing page but may accidentally impose the wrong framework, over-animate dense learning surfaces, or alter the data/model layer.

### First-release journey

Task brief → repository and constraint audit → visual/system proposal → bounded vanilla implementation → regression and browser verification → evidence-based handoff.

**Include:** project skill, root agent instructions, VSH architecture reference, design/token reference, motion/3D/performance reference, visual QA reference, evaluation cases, and a quality-gate assertion.

**Exclude:** runtime redesign, React/Next.js migration, new dependencies, Codelit account/workspace creation, autonomous agent deployment, broad visual refactor, and changes to domain data or physics models.

### Requirements and traceability

| ID | Requirement | Priority | Component | Owner | Task | Acceptance |
|---|---|---:|---|---|---|---|
| P-01 | Preserve VSH architecture and protected systems | Must | C-01 | Human/agent implementer | W-01 | T-01 |
| P-02 | Use product-aware visual research and a documented design system | Must | C-02 | Design reviewer | W-02 | T-02 |
| P-03 | Reuse existing motion/rendering components; justify 3D | Must | C-03 | Frontend implementer | W-03 | T-03 |
| P-04 | Verify responsive, accessible UI states | Must | C-04 | QA reviewer | W-04 | T-04 |
| P-05 | Report exact evidence and unresolved gaps | Must | C-05 | Delivery owner | W-05 | T-05 |

### Success measures

| Measure | How measured | Baseline | Target status |
|---|---|---|---|
| Architecture safety | Static assertions and regression suite | Existing VSH suite | Must remain green |
| Responsive quality | Browser screenshots at defined viewports | Unknown until captured | No clipping/overflow; visual review passed |
| Accessibility | Keyboard, focus, semantics, reduced-motion review | Unknown until tested | No critical interaction barriers |
| Motion performance | Browser profiler and device tests | Unknown | Measured frame behavior; no unverified 60 FPS claim |

Highest-risk assumption: the skill instructions will be reliably loaded by the coding agent in use.  
Validation: verify the agent recognizes the .agents/skills/vsh-frontend-architect/SKILL.md skill and follows the VSH constraints on a bounded UI task.

## 2. Architecture (Codelit-style)

### Observed implementation

- index.html is the homepage/entry composition.
- catalog.js owns the catalog/category data source.
- core/CanvasManager.js and core/SimulationEngine.js are shared rendering infrastructure.
- hub-experiences.js / hub-experiences.css own established experience presentation.
- components/premium-ui/vsh-app-shell.js / .css own the primary shell and workspace views.
- components/premium-ui/vsh-liquid-physics.js owns the existing spring-driven subject pill and surface pulse.
- components/premium-ui/home-integration.js initializes homepage Premium UI controllers.
- tests/quality-gate.test.js is the shared regression/integrity suite.

The skill adds no runtime dependencies and does not participate in simulation calculation or PYQ data requests.

### Proposed agent workflow

User task and constraints
→ AGENTS.md + VSH frontend skill
→ Read-only repository and visual audit
→ Bounded UI plan and acceptance checks
→ Vanilla HTML/CSS/JS implementation
→ Unit, regression and browser verification
→ Human review and commit/PR

This describes the proposed development process, not an autonomous Codelit execution or deployed agent graph.

### Components

| ID | Responsibility | Files |
|---|---|---|
| C-01 | Repository policy and source-of-truth | AGENTS.md |
| C-02 | Triggerable VSH design/engineering skill | .agents/skills/vsh-frontend-architect/SKILL.md |
| C-03 | VSH boundaries, design, motion, performance, and QA references | .agents/skills/vsh-frontend-architect/references/ |
| C-04 | Skill test scenarios | .agents/skills/vsh-frontend-architect/evals/evals.json |
| C-05 | Continuous regression assertion | tests/quality-gate.test.js |
| C-06 | Human-readable product/architecture rationale | docs/VSH_FRONTEND_ENGINEERING_SYSTEM.md |

## 3. Supervised agent-team proposal

This is a role design only. No independent agent has been deployed or run.

| ID | Role | Allowed work | Prohibited work | Output |
|---|---|---|---|---|
| A-01 | Product/design auditor | Read repository, inspect references, propose hierarchy/tokens/states | Write files or alter product scope | Design brief and acceptance criteria |
| A-02 | Frontend implementer | Edit the approved UI paths using existing vanilla patterns | Change physics, catalog/PYQ/Supabase/V-AI or stored user data outside scope | Small patch and changed-file report |
| A-03 | Verification reviewer | Read diff, run tests, inspect browser and screenshots | Modify application files or approve its own implementation | Findings, test results, evidence, release recommendation |

Human owner/approver: repository owner.  
Approval boundary: exact file scope and diff must be reviewed before merge/deployment. Any change to the approved scope needs a fresh review.

## 4. Delivery tasks

| Task | Work | Dependency | Evidence |
|---|---|---|---|
| W-01 | Add root AGENTS policy and VSH skill entry point | None | Files present and quality-gate assertion |
| W-02 | Add design/research and architecture references | W-01 | References linked from skill |
| W-03 | Add motion/3D/performance reference | W-01 | Explicit WebGL fallback and framework guard |
| W-04 | Add visual QA reference and task evals | W-01 | Valid JSON and test coverage |
| W-05 | Add source notes and Codelit-style system doc | W-01 | Source revisions and implementation boundaries documented |

## 5. Acceptance tests

- **T-01:** Root AGENTS.md and the skill both state the vanilla architecture and protect catalog, simulation, PYQ/Supabase, and user-state boundaries.
- **T-02:** Skill references the design research/token guide and forbids copying reference sites or proprietary assets.
- **T-03:** Skill and motion guide reuse current renderers/controllers, gate 3D, require WebGL fallback, and do not force React/Next.js or a new renderer.
- **T-04:** QA guide defines mobile/tablet/desktop, keyboard, touch, focus, reduced-motion, and runtime checks.
- **T-05:** Eval JSON is valid with unique IDs; quality gate checks all required files and source docs.
- **T-06:** Run node tests/quality-gate.test.js; inspect the GitHub Actions result for the commit. Browser visual checks remain task-specific and must not be assumed from this documentation-only integration.

## 6. Rollout and recovery

This change is guidance-only; the runtime does not load these files as application assets. A coding agent loads the root instruction file and project skill at task start. If an agent ignores the skill, stop the task, re-read the instructions, and use the acceptance criteria to review its patch.

Rollback: revert the documentation/skill commit. No application runtime or persisted user data is changed by the skill itself.

## 7. Evidence and execution boundary

- **Verified:** the cited source repositories, their visible README/skill/agent instructions/docs, and the VSH file paths listed above were inspected.
- **Implemented:** repository-level skill, references, evaluation cases, documentation, README pointer, and a quality-gate assertion are part of this change.
- **Not executed:** no Codelit project was created or updated; no Codelit agents were deployed; no new agent runner was installed; no visual redesign or 3D runtime was implemented by this skill integration.
- **Unknown:** whether a separately configured local coding agent will auto-load the skill until its first actual session is checked.

## Related Codelit planning collections

- [Product Plan](https://codelit.io/specs)
- [System Architecture](https://codelit.io/templates)
- [Supervised Agent Team](https://codelit.io/agent-templates)
- [Plan & Ship](https://codelit.io/plan-and-ship)
