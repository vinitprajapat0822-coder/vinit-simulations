# VSH Execution Roadmap — 2027

**Document status:** Proposed execution baseline  
**Snapshot date:** 16 December 2026  
**Repository baseline:** `main` at `4db8c2e0e3a5178546a26a9b2f087cb0b26f73da`  
**Product:** Vinit Simulation Hub (VSH)  
**Architecture constraint:** Existing vanilla HTML, CSS and JavaScript; no framework migration is implied.

This roadmap converts the current repository state into a gated delivery sequence. It is not a promise that every workstream is already staffed or scheduled. Any owner not explicitly assigned remains **unassigned**.

## 1. Executive status

| Workstream | Verified position at this snapshot | Next state required |
|---|---|---|
| Release baseline | PR #22 merged; main Quality Gate #949 passed; Pages deployment #1593 passed; Production Smoke #588 passed on Ubuntu + Windows | Obtain administrator confirmation that `main` branch protection is active |
| Main protection | Owner handoff issue #20 open; connected integration cannot administer branch rules | Repository owner applies required branch rules |
| Learn taxonomy | 54 units, 169 topics and 457 subtopics | Keep taxonomy as source of truth |
| Learn lesson content | 1 Hinglish Kinematics subtopic draft; 0 published/verified lessons | Independent subject review before publication |
| Kinematics scope | Official 2027 Physics Unit 2; 6 taxonomy subtopics | Review pilot, then complete the other 5 subtopics |
| PYQ archive | 42 inventory rows across four exam tracks; archive document marks none complete; legacy bundle snapshot is 25 records | Source-by-source paper and answer-key reconciliation |
| Simulation catalogue | 131 live entries; 18 chemistry entries marked coming soon; no dedicated Math catalogue | Build Math catalogue and complete planned Chemistry entries in separate workstreams |
| Physical-device QA | Desktop/mobile browser CI exists | Hands-on touch, thermal, audio, rendering and memory checks on physical devices |
| Licence | No root-level LICENSE | Owner selects and publishes the licence |

**Important distinction:** an inventory row is not a question paper imported; a database row count is not proof of complete official historical coverage; a passing browser test is not physical-device certification.

## 2. Delivery order and exit gates

### M0 — Stabilise and protect the release

**Purpose:** Ensure every future change enters main through a reproducible review path.

Tasks:
1. Production Runtime Smoke #588 completed successfully on both Ubuntu and Windows. The run passed homepage/subject switching/simulation interactions, Elemental Observatory desktop/mobile interactions, and public verified-PYQ plus anonymous Supabase access checks.
2. Have a repository owner configure protection for `main`.
3. Require pull requests and these two Quality Gate checks:
   - `Regression and integrity checks`
   - `Desktop and mobile browser smoke`
4. Block force-push and branch deletion. Require the branch to be up to date before merging.
5. Keep Production Runtime Smoke as a post-merge release check unless it is deliberately reconfigured to run on pull requests.

**Exit gate:** both production jobs pass; branch rules are visible and confirmed by a repository administrator; a test PR cannot merge with either required check failing.

**Owner:** repository administrator — currently unassigned.  
**Evidence:** main commit `4db8c2e0e3a5178546a26a9b2f087cb0b26f73da`; Quality Gate #949; Pages deployment #1593; Production Smoke #588 (Ubuntu + Windows); issue #20. Branch-protection read remains blocked by the connected integration's 403 response; admin confirmation is still required.

### M1 — Independently review the Kinematics pilot

**Purpose:** Turn the first draft into a trustworthy lesson only after academic review.

Pilot record:
`data/jee-main/learn/lessons/physics/physics-kinematics/physics-kinematics-linear-motion/physics-kinematics-linear-motion-position-displacement-speed-velocity.json`

Tasks:
1. Assign a subject-matter reviewer who did not author the draft.
2. Check the lesson against the official JEE Main 2027 Paper 1 syllabus and the pinned VSH taxonomy.
3. Recalculate every worked example independently, including signs, distance/displacement distinction and units.
4. Check the definitions, derivative assumptions, limiting statement and equality conditions.
5. Check language, diagrams/fallbacks, accessibility and the three mapped live simulations.
6. Confirm the PYQ block stays empty until actual canonical questions and answer keys are verified.
7. Record the reviewer identity, review date and review notes. Set review flags only after the corresponding checks have actually passed.

**Exit gate:** every required publication gate in the Learn architecture is met; review metadata is real; all required automated tests pass; lesson status advances only through the documented lifecycle.

**Owner:** independent Physics reviewer — unassigned.  
**Tracking issue:** [#21 — Learn M1: independent academic review of Kinematics pilot](https://github.com/vinitprajapat0822-coder/vinit-simulations/issues/21).  
**Do not:** self-approve, invent a reviewer, fabricate a PYQ, or mark the current draft as verified merely because CI passes.

### M2 — Complete the Kinematics pilot slice

The current JEE Main 2027 Physics Kinematics taxonomy has six subtopics:

| Topic | Subtopic | Current state |
|---|---|---|
| Linear motion | Frame of reference | Not authored |
| Linear motion | Position, displacement, speed and velocity | Draft pilot exists |
| Uniform acceleration | Equations and graphs | Not authored |
| Plane motion | Projectiles | Not authored |
| Plane motion | Circular motion | Not authored |
| Plane motion | Relative velocity | Not authored |

Tasks:
1. Finish review of the existing pilot first.
2. Author the five remaining subtopics in small reviewable batches (proposed batch size: 2–3 lessons per PR).
3. Reuse the same 12-section lesson contract, formula metadata and review lifecycle.
4. Reuse existing live simulations through catalogue IDs only.
5. Keep PYQ references empty or explicitly pending until canonical IDs and source evidence exist.

**Exit gate:** all six Kinematics subtopic records exist, each passes schema/taxonomy/integrity checks, and each is either independently verified or visibly remains a draft. A completed chapter is not claimed until every required lesson has passed review.

### M3 — Expand Learn across the JEE Main 2027 taxonomy

**Purpose:** Grow from one pilot to the 457-subtopic syllabus without sacrificing correctness.

Tasks:
1. Prioritise chapter slices by prerequisite order and JEE learning value.
2. Use 2–3 lessons per review PR while the content process is new; revisit batch size only after the review throughput is proven.
3. Every lesson includes the 12 controlled sections, correct formula conditions/units, worked examples, mistakes, revision and mastery checks.
4. Link only live catalogue IDs and verified canonical PYQ IDs.
5. Publish only after the full academic/accessibility/publication gate.
6. Maintain separate counts for planned, draft, in-review, verified and published records.

**Exit gate:** progress can be reported per subtopic and chapter; no placeholder is counted as published; each published record has traceable review metadata.

### M4 — Build the verified historical PYQ archive

**Purpose:** Make archive completeness evidence-based rather than inferred from an inventory or imported-row total.

Scope includes four distinct exam tracks:
- IIT-JEE (2006–2012)
- AIEEE (2006–2012)
- JEE Main (2013–2026)
- JEE Advanced (2013–2026), Papers 1 and 2

Tasks:
1. Work from official exam/publisher sources first. For every source, record URL, publisher, retrieval date, checksum and source-specific rights status.
2. Reconcile each paper's year, exam identity, date, shift/set, paper, question numbering and available answer key.
3. Extract candidate records to a staging/audit artifact first; do not write directly into the public verified table.
4. Validate the canonical question schema, exact exam identity, duplicate groups, diagrams/asset rights and syllabus-edition mapping.
5. Verify final answers against official keys or an explicitly documented independent double-check.
6. Map questions to topics only when evidence supports the mapping; otherwise leave them pending review.
7. Promote reviewed rows through a controlled approval step. Preserve the existing Supabase RLS, RPCs and public table contract.

**Exit gate:** per-paper/question reconciliation is measurable; no year is marked complete from a PDF index alone; only source- and answer-verified questions enter the verified public feed.

**Never:** label third-party mirror content as official, infer a rights grant from public download access, bulk-write unreviewed candidates, or use incomplete coverage for predictive weightage claims.

### M5 — Create the dedicated Mathematics simulation catalogue

**Purpose:** Make Mathematics a first-class workspace catalogue without replacing its existing graphing, vector and numerical tools.

Tasks:
1. Map the 14 official Mathematics units to existing tools and identify genuine gaps.
2. Select the first simulation candidates by learning value, not by an artificial one-simulation-per-unit quota.
3. Start with existing strengths such as vector algebra, coordinate geometry and calculus visualisation.
4. Add each approved simulation through the existing `CATALOG` source of truth, with a stable ID, live URL, subject/category metadata and tests.
5. Add accessible non-canvas controls/fallbacks, mobile layout and reduced-motion handling.
6. Update Learn chapter-lab crosswalks only after the catalogue entry is live.

**Exit gate:** dedicated Math catalogue is discoverable; all entries resolve to working routes; catalogue, subject navigation, tests and responsive smoke agree.

### M6 — Complete planned Chemistry catalogue entries

Current catalogue snapshot: 11 Chemistry live entries and 18 coming-soon entries.

Tasks:
1. Inventory each of the 18 planned entries by Physical, Inorganic and Practical Chemistry category.
2. Order work by syllabus importance, scientific-data readiness and availability of validated models.
3. For each module, document scientific equations/data provenance, model limitations, assumptions and units before visual polish.
4. Use the existing rendering and sonification systems; label synthetic sound accurately.
5. Add model/data tests, accessibility, fallback behaviour and browser smoke.
6. Move a catalog entry to live only when its route and acceptance tests pass.

**Exit gate:** each released module is independently usable and scientifically documented; no placeholder is presented as a live lab.

### M7 — Physical-device and accessibility qualification

Automated browser checks are necessary but are not device certification.

Test matrix:
- Android phone: touch targets, scrolling, controls, orientation, memory and thermal behaviour.
- Desktop browser: keyboard navigation, focus order, high-density rendering and console/network errors.
- Tablet/large screen: layout scaling and workspace navigation.
- WebGL-capable and fallback paths: context-loss/no-WebGL behaviour.
- Audio: user-initiated playback, mute/stop behaviour, volume and clear distinction between synthetic sonification and recorded sound.

**Exit gate:** a dated device/browser matrix records hardware, OS, browser version, tested routes, results, defects and retests. Untested devices remain explicitly unverified.

### M8 — Licensing and public release declaration

Tasks:
1. Repository owner chooses the intended licence after checking ownership and third-party assets/dependencies.
2. Add a root-level LICENSE only after that decision.
3. Audit attribution, data/source rights and bundled media.
4. Publish an accurate completion statement, change log and known-limitations list.
5. Tag a release only after M0–M7 gates applicable to that release are satisfied.

**Exit gate:** explicit licence exists, asset/source provenance is checked, and release claims match test evidence.

## 3. Dependency chart

```mermaid
flowchart TD
  M0["M0 Release stability + main protection"] --> M1["M1 Independent review of Kinematics pilot"]
  M1 --> M2["M2 Finish 6-subtopic Kinematics slice"]
  M2 --> M3["M3 Expand 457-subtopic Learn curriculum"]
  M0 --> M4["M4 Verified PYQ archive pipeline"]
  M2 --> M4
  M0 --> M5["M5 Mathematics simulation catalogue"]
  M0 --> M6["M6 Chemistry planned modules"]
  M2 --> M7["M7 Physical-device + accessibility qualification"]
  M4 --> M7
  M5 --> M7
  M6 --> M7
  M3 --> M8["M8 Licence + release declaration"]
  M4 --> M8
  M5 --> M8
  M6 --> M8
  M7 --> M8
```

M4, M5 and M6 may proceed in parallel after the release baseline is stable, provided each uses a separate branch/PR and respects the protected data and architecture boundaries. Lesson publication still depends on M1 review.

## 4. Standard implementation workflow

Every work unit follows this sequence:

1. **Issue:** define one observable user outcome, scope, risks and acceptance tests.
2. **Inspect:** read `AGENTS.md`, relevant skill/docs, source data and current main SHA.
3. **Plan:** name exact files, exclusions, source provenance and rollback/recovery.
4. **Branch:** create a focused branch from current main.
5. **Implement:** smallest compatible change; no unrelated refactor.
6. **Validate:** unit/data/schema/integrity tests and browser tests where applicable.
7. **Review:** subject-matter review for learning/scientific content; code review for implementation.
8. **PR:** attach changed-file list, test-run links, evidence, risks and unfinished items.
9. **Merge:** only when the required PR checks pass and the relevant human review is complete.
10. **Release:** inspect deployment and post-merge production smoke; update counts/status from actual evidence.

Do not mark a task complete from source edits alone.

## 5. Standard short status report

Each PR or milestone report should contain exactly these fields:

| Field | Required report |
|---|---|
| Goal | One observable outcome |
| Baseline | Main SHA and source/data versions |
| Changed | Exact files and record counts |
| Tests | Run IDs, job names and pass/fail state |
| Review | Reviewer, date and checks actually completed; otherwise pending |
| Deployment | Deployment run and production smoke state |
| Risks | Known limitations or unverified behaviours |
| Next gate | One specific blocker/acceptance condition |

## 6. Progress metrics

Report these separately; do not combine them into a single misleading completion percentage.

- Learn: planned / draft / academic-review / verified / published counts out of 457.
- PYQ: papers indexed / papers reconciled / question records extracted / answers verified / records published, by exam/year/shift.
- Simulations: live / coming-soon / broken-route counts, by subject.
- Quality: PR check pass rate and unresolved regressions.
- Device QA: tested route/device/browser combinations and unresolved defects.
- Governance: branch protection confirmed, licence decision recorded, source-rights reviews completed.

No target completion date is declared in this roadmap because reviewer availability, source-paper rights and physical-device access are not yet assigned.

## 7. Decisions and unassigned owners

| Decision / owner | Current status | Required action |
|---|---|---|
| Repository administrator | Unassigned | Apply and verify `main` branch protection; see issue #20 |
| Independent Physics reviewer | Unassigned | Review the Kinematics pilot before publication |
| PYQ source/rights reviewer | Unassigned | Review each source family and its reuse conditions |
| Device QA operator and test hardware | Unassigned | Run the physical-device qualification matrix |
| Licence selection | Owner decision pending | Confirm ownership and intended reuse before adding LICENSE |

## 8. Source of truth

- [NTA JEE Main 2027 Syllabus — official page](https://jeemain.nta.nic.in/document/syllabus-2027/)
- [NTA JEE Main 2027 Syllabus — official PDF](https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf)
- [VSH Learn architecture](LEARN_MODULE_ARCHITECTURE.md)
- [VSH PYQ archive inventory](PYQ_ARCHIVE_2006_2026.md)
- [VSH PYQ data contract](PYQ_DATA_CONTRACT.md)
- [VSH frontend engineering system](VSH_FRONTEND_ENGINEERING_SYSTEM.md)
- [VSH repository README](../README.md)

Codelit planning structure used: Product Plan and Connected Implementation Handoff templates. These templates were used to organise this document; they do not represent a saved Codelit project or an executed external agent team.

---

**Current next action:** obtain repository-administrator confirmation that `main` branch protection is active, then obtain an independent Physics review of the existing Kinematics pilot. With the automated release baseline green, M4/M5/M6 may proceed as isolated, evidence-backed workstreams. Do not publish the Kinematics lesson or bulk-author the remaining 456 subtopic lessons before the review process is proven.
