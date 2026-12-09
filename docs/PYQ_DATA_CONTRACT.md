# Canonical Historical PYQ Data Contract

## Exam identity hierarchy

`exam family → organiser → year → session/date → paper → shift/set/code → question → subject → chapter → topic → subtopic`

Exam identity is preserved as:
- IIT-JEE (2006–2012)
- AIEEE (2006–2012)
- JEE Main (2013–2026): CBSE 2013–2018; NTA 2019–2026
- JEE Advanced (2013–2026), Paper 1 and Paper 2

AIEEE and IIT-JEE are separate exams in the same period. AIEEE is not the old name of JEE Advanced. CBSE Class 12 papers are not automatically part of a JEE entrance archive.

## One canonical question, many appearances

The canonical question record contains one question statement, one answer and its reviewed taxonomy mapping. When a genuine repeat is verified, the record's `appearances[]` lists every occurrence. Appearance metadata includes exam, organiser, year, paper, date, shift/set, language, question number, source PDF and answer-key URL. Never collapse merely similar questions.

## Question formats

Support all verified source formats: single-correct MCQ, multiple-correct, numerical/integer, matching, comprehension/paragraph, assertion-reason, matrix/multiple-select and other year-specific formats. Scoring must be versioned by exam + year + paper. Never apply JEE Main 2027 marks to older JEE Main, AIEEE, IIT-JEE or JEE Advanced.

## Topic mapping

- Every canonical question gets one primary subject/chapter/topic/subtopic mapping.
- Multi-concept questions may use `additionalTopicMappings[]` with mapping role.
- Keep historical-only and removed-from-current syllabus topics; do not delete them because they are absent from JEE Main 2027.
- Pin the syllabus edition used for each mapping. JEE Main 2027 taxonomy and JEE Advanced historical syllabus taxonomies remain separate.
- If a mapping cannot be supported, use an explicit pending-review state rather than guessing.

## Duplicate detection

Use a normalized content fingerprint only as a candidate detector. A match is not automatically a duplicate: options, values, diagrams, required reasoning and final answer may differ. Confirmed repeats share a duplicate group and list every appearance; variants remain separate canonical records.

## Publication gate

Require source provenance, question number, paper/date/shift, verified answer key or independent double-check, historical taxonomy, rights status, diagram/asset rights, duplicate review, schema validation and original VSH explanation. A missing key or uncertain source must be shown as unverified.

## Offline-first data

- Bundle only the small shell, taxonomy and starter question shard.
- Shard papers/questions by exam/year/subject/chapter and lazy-load on demand.
- Cache visited shards and the core Practice screen using a service worker.
- Save attempts, bookmarks and notes locally first; sync only when an authenticated backend exists.
- Never require a network request just to move between already-cached questions.
- No question text, selected answers, notes or scores go to analytics by default.

## Trend analytics

Chapter weightage, question-format graphs, marks trend and repeated-question counts are computed from verified question appearances—not an archive list or a publisher's estimated total. Local starter-bank counts may be shown only with the label "currently loaded records", never as total yearly exam question counts.

## JEE 2027 syllabus and prediction

- JEE Main 2027 official Paper 1 taxonomy is pinned to its published NTA syllabus.
- JEE Advanced 2027 syllabus page still displayed "Coming soon" on 9 Dec 2026; do not present a previous-year syllabus as the official 2027 edition.
- Prediction remains disabled until topic mapping and question/appearance coverage are sufficiently complete. Any future prediction must display uncertainty and evidence, not certainty.
