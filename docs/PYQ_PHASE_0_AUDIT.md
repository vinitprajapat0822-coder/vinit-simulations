# PYQ Platform — Phase 0 Repository & Risk Audit

**Audit date:** 9 December 2026  
**Repository:** `vinitprajapat0822-coder/vinit-simulations`  
**Base commit:** `7ceb7b87d62a6d7e63b43cc2b4d5aa7e2c48ec7c`  
**Scope:** Phase 0 and Phase 1 foundation only. Existing simulation physics, lab UI, catalogue behaviour and the legacy PYQ records were not modified.

## Result

Phase 0 established the real application baseline, PYQ integration points, source-of-truth hierarchy and content-rights risks. Phase 1 adds a JEE Main 2027 Paper 1 syllabus taxonomy, canonical question schema, year-specific marking profile, data contract and automated integrity test. This does not mean the complete historical archive has been imported.

## Repository architecture

- Static vanilla HTML/CSS/JavaScript application; main hub is `index.html`, simulation catalogue is `catalog.js`, labs are in `projects/`, shared models are in `core/`, components are in `components/premium-ui/`, tests in `tests/`, and CI workflows in `.github/workflows/`.
- Existing PYQ entry points: `vsh-pyq-bank.js`, `vsh-pyq-practice.js`, `vsh-pyq-practice.css`, plus the PYQ route in `components/premium-ui/vsh-app-shell.js`.
- Current practice state stores aggregate counters in localStorage. Bookmarks, question-level attempts and mistake notes need a versioned storage contract; IndexedDB is the preferred later store.
- Keep `catalog.js` as the simulation catalogue. PYQ taxonomy and question records must remain separate versioned data.

## Existing PYQ module — verified gaps

- The bank contains 25 Physics records: 2024 (3), 2025 (7), 2026 (15). All listed records are Shift 1. Chemistry and Mathematics have no live questions in the current bank.
- Legacy records have free-text chapter names but no stable topic/subtopic IDs. Answers use mixed legacy fields such as `answerIndex` and numeric `answer`.
- Existing source URLs point to five non-NTA domains. Per-question paper/key pairing, rights state and final-answer verification are not fully recorded.
- Current filters: subject, chapter and difficulty; modes: Practice and a simple shuffled Test queue. Not present: year/session/shift/type/topic filters, bookmarks, mistake notebook, timed CBT, question palette, mark-for-review, interruption recovery and question-level attempt history.
- Current legacy data cannot be silently converted to the new schema. A migration crosswalk plus human verification is required before a canonical loader is enabled.

## Existing quality baseline

- Quality Gate passed on the audited main commit: https://github.com/vinitprajapat0822-coder/vinit-simulations/actions/runs/48109169267
- Production Runtime Smoke failed on the same commit: https://github.com/vinitprajapat0822-coder/vinit-simulations/actions/runs/48109169120
- Windows smoke passed 10 checks and failed when Playwright tried to select a hidden `#rm-mode` element in the existing Relative Motion test. Linux was cancelled while installing Chromium. This failure predates this branch and is not a PYQ foundation regression.
- The same smoke log reports 131 live catalogue entries, 150 total entries and 128 unique production pages checked with zero broken links.
- README still states 12 live labs; this is stale against the current CI output. It was recorded, not changed.

## Risk register

| Risk | Evidence | Required control |
| --- | --- | --- |
| Starter bank mistaken for complete archive | Only 25 Physics records | Show real counts; no completeness claim before inventory and ingestion |
| Empty Chemistry/Math tabs overpromise | 0 records for both subjects | Keep empty states explicit until verified data exists |
| Missing subtopic structure | Legacy bank contains chapter only | Require controlled chapter/topic/subtopic IDs |
| Third-party provenance | Current URLs are non-NTA | Record paper, question and answer-key URLs separately |
| Copyright/reuse uncertainty | Repository has no declared licence; public access is not permission | VSH-authored or documented licensed content; otherwise metadata link only |
| Answer uncertainty | Per-record official final-key state is not established | Track answer-key version and independent verification |
| Historical pattern drift | AIEEE/JEE Main patterns vary over time | Marking profile keyed by exam, paper and year |
| Misleading attempt totals | Existing stats are aggregate only | Unique attempt IDs and explicit attempt lifecycle later |
| Archive payload growth | Multi-year multi-shift dataset may be large | Shard by exam/year/subject/chapter and lazy-load |
| Student privacy | Generic analytics helper observes page engagement/outbound links | Keep answer text, chosen options, notes and scores local by default |

## Source-of-truth and publishing policy

1. NTA syllabus, information bulletin, official question paper and final answer key are primary academic sources.
2. MARKS and ExamSIDE are UX/archive-discovery references only. Do not scrape or reuse their questions, solutions, screenshots, graphics, branding or UI.
3. Public availability does not itself establish permission to republish question text or images. Unknown rights means metadata-link mode.
4. VSH explanations must be original and independently reviewed.
5. Preserve historical exam identity: AIEEE remains AIEEE; JEE Main remains JEE Main. Preserve year, paper, date, session, shift and question code where available.
6. Do not publish records with unresolved provenance, taxonomy, answer verification or content rights.

## Phase 1 deliverables

- `data/jee-main/taxonomy/jee-main-2027-paper1.json`: 54 Paper 1 units (20 Physics, 20 Chemistry, 14 Mathematics) with stable chapter/topic/subtopic IDs.
- `data/jee-main/schema/question.schema.json`: canonical record contract with answer variants, provenance, rights mode, syllabus and verification status.
- `data/jee-main/exam-patterns.json`: 2027 Paper 1 marking profile and historical exam identity policy.
- `docs/PYQ_SOURCE_REGISTER.md` and `docs/PYQ_DATA_CONTRACT.md`.
- `tests/pyq-foundation.test.js`, wired into the existing Quality Gate.

## Completion boundary

Phase 0–1 is complete when the repository/source baseline, versioned taxonomy/schema and deterministic foundation test are in place. Importing all 2007–2026 papers, obtaining reuse permissions, verifying each answer and deploying a complete CBT system are later phases.
