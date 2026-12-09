# Canonical PYQ Data Contract

## Identity hierarchy

`exam → paper → year → session → date → shift/set → question → subject → chapter → topic → subtopic`

- IDs are stable, lowercase and URL-safe. Each question references the controlled taxonomy.
- AIEEE and JEE Main are distinct exam IDs; preserve AIEEE 2006–2012 and JEE Main 2013 onward.
- Historical-only or outside-current-syllabus tags never erase original exam identity.
- Store each shift, date, set/code and language variant as a distinct paper record.
- Do not infer date, shift, question number, format or marking rules from a third-party filename alone.

## Canonical record

See `data/jee-main/schema/question.schema.json`.
- Identity: schema version, question ID, exam metadata, subject and primary chapter/topic/subtopic IDs.
- Question format and statement/options/figures, or an external question link.
- **Additional topic mappings:** optional `additionalTopicMappings[]` supports multi-concept questions that genuinely test more than one topic/subtopic. Keep one primary mapping and use secondary mappings for related concepts; do not duplicate the question record.
- Answer variants: choice, numeric or matching. This replaces mixed legacy `answerIndex` and `answer` fields.
- Difficulty, current-syllabus status and controlled taxonomy identifiers.
- Content mode: VSH-authored, licensed reproduction or metadata-only link.
- Provenance: paper/question/answer-key URLs, publisher, rights state and retrieval date.
- Verification: NTA final/provisional key, independently double-checked, unverified, disputed or dropped.
- Publication status: draft, review-needed, verified, published or retired.

## Historical coverage policy

- Inventory years 2006–2026 inclusive (21 year slots).
- AIEEE 2006–2012 must remain AIEEE; JEE Main begins in 2013.
- Keep historical topic taxonomy separate from the pinned JEE Main 2027 syllabus. A topic absent from 2027 may still be tagged `historical-only` or `removed-from-current`.
- Preserve all actual formats found in the year: single/multiple-correct MCQ, numerical/integer, matching, comprehension, assertion-reason and other verified formats.
- Never assume all papers in a year used the same question count, marking scheme, session model or CBT structure.

## Publication gate

Publish only after source resolution, valid primary/secondary taxonomy mapping, verified answer, documented content rights, review of wording/options/units/signs/tolerance, schema validation and duplicate-ID checks. Unknown rights means metadata-link only.

## Legacy bank migration — required later

- Map subject labels to subject IDs and free-text chapter names to taxonomy IDs.
- Add topic/subtopic IDs only after human review.
- Convert MCQ answer indexes to stable option IDs; convert numeric answers/tolerance to numeric answer variant.
- Split paper, question and answer-key links into separate provenance fields.
- Keep rights and verification unknown/unverified until evidence is recorded.
- Preserve old IDs in a migration crosswalk so past attempts are not misattributed.

## Later storage/performance contract

- Keep the homepage payload small; do not inline the PYQ corpus in `index.html`.
- Shard immutable question data by exam/year/subject/chapter and lazy-load the selected shard.
- Use IndexedDB for bookmarks, attempts and revision state; localStorage only for small preferences.
- Give every attempt a unique ID and one final lifecycle state to prevent double-counting.
- Do not send question text, selected answers, notes or scores to analytics by default.
