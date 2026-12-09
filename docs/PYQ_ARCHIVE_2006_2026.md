# Historical PYQ Archive — 2006–2026

**Inventory version:** 1.0.0  
**Last reviewed:** 9 December 2026  
**Scope:** PCM, Paper I / Paper 1 (B.E./B.Tech).

## Exam identity is preserved

- **2006–2012:** AIEEE, conducted under CBSE. These records must stay tagged as `aieee`.
- **2013–2026:** JEE Main. These records must stay tagged as `jee-main`.
- This inventory covers the PCM engineering paper only. AIEEE Paper II and JEE Main Paper 2A/2B are not part of the Physics/Chemistry/Mathematics Learn bank.

NTA states it has conducted JEE Main since 2019; CBSE ran the exam before that. Do not relabel AIEEE as JEE Main or apply one year's marking pattern to another year.

## Source discovery status

| Years | Exam identity | Reviewed locator | Current evidence state |
|---|---|---|---|
| 2006–2011 | AIEEE | Resonance EduZone index | Year entries listed; paper variants/codes and completeness not audited |
| 2012 | AIEEE | CBSE Exam Portal index + CBSE 2012 admission notice | Paper I code/date variants are listed by a secondary index; notice confirms subject and mode context |
| 2013 | JEE Main | Resonance EduZone index | Year entry listed; variant completeness not audited |
| 2014–2017 | JEE Main | Resonance and ExamMaster archive index | Secondary indexes list papers; ExamMaster identifies some as archived copies of the former official site |
| 2018 | JEE Main | Resonance EduZone index | Paper and solution entries listed; variants not audited |
| 2019 | JEE Main | Resonance and ExamMaster archive index | Archived official-site copies are discoverable; complete date/shift reconciliation remains open |
| 2020–2025 | JEE Main | PrepWiser mirror index + NTA documents | Shift-wise discovery exists; mirror says 11,614 of 12,420 questions are represented across 2020–2026, so this is not complete |
| 2026 | JEE Main | NTA sitemap/documents + secondary mirror index | NTA lists selected official Session 2 PDFs and answer-key/response-sheet documents; all Session 1/2 question IDs still need reconciliation |

The machine-readable per-year inventory is `data/jee-main/pyq/archive-manifest-2006-2026.json`.

## Current data reality

The previously audited legacy bank contains **25 Physics records** from 2024–2026, Shift 1 only. It contains **0 Chemistry** and **0 Mathematics** records. Those 25 legacy records have not yet been migrated into the canonical question schema. This inventory adds source and year coverage metadata; it does **not** claim those papers or questions have been imported.

Every year currently has:
- question completeness: `not-verified`
- answer-key completeness: `not-verified`
- topic mapping completeness: `not-imported`
- rights: metadata/link-only until a licence or permission is documented.

## Required per-paper and per-question workflow

1. Enumerate every paper/set/date/session/shift/language version in that year.
2. Record the original source URL, immutable paper/document identifier, file hash, and question count.
3. Pair each question with its question number/ID and the corresponding official final answer-key entry.
4. Classify the question format: single-correct MCQ, multiple-correct, numerical/integer, matching, comprehension, assertion-reason, or another verified format.
5. Map it to the correct historical topic taxonomy. If a concept was removed from JEE Main 2027, keep it and mark it `historical-only` or `removed-from-current`.
6. Keep primary and secondary topic mappings for multi-concept questions.
7. Record question rights separately from source availability. A freely viewable PDF is not proof of republication permission.
8. Write VSH-original explanations; independently recalculate the answer and units.
9. Publish only after provenance, rights, answer and taxonomy checks pass.

## Why the inventory does not copy a whole third-party bank

The source register prohibits copying/scraping MARKS or ExamSIDE question text, images, explanations, UI or assets. Public availability alone does not grant redistribution rights. The source links are discovery references, not a licence. Until rights are documented, VSH stores metadata and an external link only.

## Verification gate

A year can be labelled complete only when:
- expected papers, shifts and question counts are enumerated;
- every source question is accounted for (including dropped/bonus questions);
- each answer matches the final key or is marked disputed/dropped;
- each question has a valid historical/current topic mapping;
- question text/images have documented reuse rights or remain external links;
- duplicates, missing IDs and wrong-year scoring have been tested.

**Current completion claim:** 21/21 annual year slots have a manifest record. This is inventory scaffolding only—not 21/21 imported years, not an all-question corpus, and not a complete PYQ bank.

## Source links

- NTA JEE Main documents: https://jeemain.nta.nic.in/documents/
- NTA 2026 question paper sitemap: https://jeemain.nta.nic.in/sitemap/
- CBSE AIEEE 2012 admission notice: https://www.cbse.gov.in/Admission%20Notice%20%28AIEEE%202012%29_new.pdf
- AIEEE 2012 paper index (independent archive): https://cbseportal.com/aieee/exam-papers-2012
- Resonance EduZone index: https://www.resonance.ac.in/eduzone/edu-products.aspx
- ExamMaster JEE Main archive index: https://exammaster.smartailabs.in/previous-year-papers/jee_main/
- PrepWiser 2020–2026 mirror index: https://prepwiser.in/pyq-pdfs/jee-main/question-papers/
