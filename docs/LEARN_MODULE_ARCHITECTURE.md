# VSH Learn Module — Architecture and Content Structure

**Phase:** 2 — Learn architecture and content foundation  
**Syllabus baseline:** JEE Main 2027 Paper 1 (B.E./B.Tech.)  
**Implementation:** vanilla JavaScript, HTML, CSS and versioned static JSON

## 1. Product information architecture

Learn is embedded inside the existing Physics, Chemistry and Mathematics workspaces. It does not add another sidebar destination or replace the existing PYQ Practice route, simulation catalogue, Math tools, profile or settings.

`Subject workspace → Chapter → Topic → Subtopic → Lesson`

- **Subject:** Physics, Chemistry or Mathematics, selected through the current workspace navigation.
- **Chapter:** an official NTA syllabus unit in the pinned 2027 taxonomy.
- **Topic:** a conceptual grouping inside that chapter.
- **Subtopic:** the smallest syllabus-addressable lesson target and the canonical lesson-record key.
- **Lesson:** a reviewed content record attached to exactly one subject/chapter/topic/subtopic reference.

The Physics and Chemistry workspace renders Learn first, then the existing simulation catalogue. Mathematics renders Learn first, then its existing graphing/vector/numerical tools. The existing subject workspace controls and catalogue behaviour are retained.

## 2. Runtime architecture

| Layer | Source | Responsibility |
| --- | --- | --- |
| Syllabus taxonomy | `data/jee-main/taxonomy/jee-main-2027-paper1.json` | Official units and stable chapter/topic/subtopic IDs |
| Lesson blueprint | `data/jee-main/learn/learn-blueprint.json` | Learning sequence, lesson sections, authoring and review policy |
| Lesson schema | `data/jee-main/learn/lesson.schema.json` | Canonical topic-level lesson record contract |
| Simulation crosswalk | `data/jee-main/learn/chapter-lab-map.json` | Map chapter IDs to existing `CATALOG` IDs only |
| Renderer | `vsh-learn.js` | Fetch static data, filter chapters, render hierarchy and lesson blueprint |
| Presentation | `vsh-learn.css` | Responsive, theme-aware and reduced-motion-aware Learn interface |
| App integration | `components/premium-ui/vsh-app-shell.js` | Mount Learn inside subject workspaces without changing sidebar destinations |

All content is data-first. The renderer does not own syllabus definitions, copy question-bank content or hard-code simulation URLs. It resolves mapped lab IDs against the existing live `CATALOG` at runtime.

## 3. Learning journey

The teaching sequence is consistent across subjects:

1. **Orient:** define scope, relevance and expected outcomes.
2. **Understand:** explain intuition and the conceptual model.
3. **Formalise:** introduce definitions, symbols, assumptions and sign conventions.
4. **Derive:** show derivation logic line by line where relevant.
5. **Apply:** work through graded examples with unit and boundary checks.
6. **Visualise:** connect the idea to a VSH simulation or accessible diagram.
7. **Practise:** reference mapped PYQs and original practice items.
8. **Debug mistakes:** explain common conceptual, algebraic, unit and interpretation traps.
9. **Revise:** provide a compact summary and formula sheet.
10. **Master:** check retrieval and application, then recommend a revision interval.

## 4. Required lesson sections

Each subtopic lesson uses the same 12-section publication checklist:

| Order | Section | Required | Minimum content contract |
| ---: | --- | --- | --- |
| 1 | Learning outcomes | Yes | Observable skills, not vague promises |
| 2 | Prerequisites | Yes | Explicit prerequisite taxonomy references |
| 3 | Concept and intuition | Yes | Physical/mathematical meaning and conceptual model |
| 4 | Definitions and assumptions | Yes | Definitions, notation, conditions and conventions |
| 5 | Formula bank and conditions | Yes | Equation, symbol meanings, units, assumptions and validity conditions |
| 6 | Derivations and proof logic | When relevant | Each transition explained; state assumptions |
| 7 | Worked examples | Yes | Known data, target, method choice, steps, answer and unit check |
| 8 | Visual learning and simulation | When relevant | Live catalogue reference or accessible authored diagram |
| 9 | Previous-year questions | Yes | Stable PYQ IDs; no duplicate question text in lesson records |
| 10 | Common mistakes and exam traps | Yes | Incorrect approach, corrected rule and why it fails |
| 11 | Quick revision sheet | Yes | High-signal summary and formula recall |
| 12 | Mastery check | Yes | Short questions with verified expected answers and explanations |

A lesson record is not considered complete because its page exists. Its section statuses and review record must reach the required publication state.

## 5. Lesson record location and identity

Canonical record schema: `data/jee-main/learn/lesson.schema.json`.

Recommended future path:

`data/jee-main/learn/lessons/<subjectId>/<chapterId>/<topicId>/<subtopicId>.json`

Every lesson record carries:
- schema version and stable lesson ID;
- syllabus version and exact taxonomy reference;
- language, difficulty and estimated study time;
- learning objectives and explicit prerequisite IDs;
- ordered typed content blocks inside the 12 controlled section IDs;
- lifecycle status and academic review metadata.

Content block types are text, formula, derivation, worked example, simulation reference, PYQ reference, mistake, revision list and mastery check. Formula blocks must declare notation and conditions; worked examples must include method selection and a unit check.

## 6. Content lifecycle and publication gates

`planned → draft → academic-review → verified → published → retired`

Before a lesson can be published:
1. Its taxonomy references exist in the pinned syllabus file.
2. The chapter/topic/subtopic mapping matches the official syllabus wording and scope.
3. Every formula has correct notation, dimensions/units, assumptions and validity conditions.
4. Worked examples are recalculated independently, including signs, boundary cases and units.
5. Any answer-bearing PYQ references point to canonical records with verified answer status.
6. Simulation references resolve to a current `status: live` catalogue entry.
7. Language, accessibility and rendering are reviewed on mobile and desktop.
8. The review record identifies what was checked and who approved it.

Unreviewed content must remain `planned`, `draft` or `academic-review`. The Learn interface deliberately labels the current pages as lesson blueprints; it does not display placeholders as complete teaching notes.

## 7. Simulation and PYQ integration rules

- Lesson content stores simulation catalogue IDs, not raw URLs. The runtime resolves titles and URLs from `CATALOG` and rejects unknown, non-live or placeholder entries.
- The chapter simulation map is an optional crosswalk. A chapter without a live simulation remains fully navigable and clearly states that no lab is mapped yet.
- Lesson content references PYQs by stable canonical question IDs only. It does not duplicate question text, options, answer keys or third-party explanations.
- The current PYQ starter bank is still a small Physics-only set. Chemistry/Mathematics question content is not claimed as available by this phase.

## 8. Loading, accessibility and responsive behaviour

- Static JSON is fetched in parallel and cached for the current page session.
- Failed/malformed fetches show an explicit error state and retry action; there is no silent empty-syllabus fallback.
- Search matches chapter, topic and subtopic names. Chemistry can also be filtered by Physical, Inorganic and Organic Chemistry grouping.
- Native buttons, inputs and `<details>/<summary>` provide keyboard-operable navigation. Generated text uses DOM text APIs rather than inserting taxonomy strings as HTML.
- CSS uses the existing VSH theme variables, responsive grids, focus-visible outlines and `prefers-reduced-motion` handling.
- The page does not transmit answers, notes or learner performance to analytics. Progress tracking is intentionally a later phase.

## 9. Phase 2 implementation boundary

Implemented: the shared subject-workspace Learn mount, 54-unit taxonomy navigation, searchable chapter map, topic/subtopic hierarchy, 12-part lesson blueprint, lesson schema, live simulation crosswalk, responsive presentation, visible data-load retry and automated integrity tests.

Not implemented in Phase 2: authored full theory for all 457 subtopics, PYQ ingestion, answer explanations, bookmark/attempt persistence, mastery analytics, spaced-repetition scheduler or timed CBT. A first Hinglish draft pilot exists for Physics → Kinematics → Linear motion → Position/displacement/speed/velocity at `data/jee-main/learn/lessons/physics/physics-kinematics/physics-kinematics-linear-motion/`. It remains `draft`, has no independent academic reviewer, and is not loaded as published lesson content by the Learn renderer. The count of academically verified/published lesson records remains **zero**.
