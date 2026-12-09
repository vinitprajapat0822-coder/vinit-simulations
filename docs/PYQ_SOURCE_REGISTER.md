# PYQ Source Register — AIEEE / JEE Main

Version 1.1.0 · Last reviewed 9 December 2026

## Exam identity and target range

- **2006–2012:** AIEEE, under CBSE. Keep the exam ID as `aieee`.
- **2013–2026:** JEE Main. Keep the exam ID as `jee-main`.
- **Target range:** 2006–2026 inclusive (21 annual year slots), Paper I / Paper 1 B.E./B.Tech only, for Physics, Chemistry and Mathematics.
- This PCM inventory does not include AIEEE Paper II or JEE Main Paper 2A/2B.

NTA states that it has conducted JEE Main since 2019; CBSE conducted the exam until 2018. The 2013 change from AIEEE to JEE Main remains explicit in all metadata.

## Tier A — official academic authority

| Source | Use | VSH policy |
| --- | --- | --- |
| NTA JEE Main 2027 syllabus page and PDF | Current Paper 1 units and prescribed topics | Canonical 2027 taxonomy only; historical topics must be preserved separately |
| NTA JEE Main 2027 Information Bulletin | 2027 paper structure, timing and scoring | 2027 ruleset only; never retro-apply to older years |
| NTA documents and 2026 archive | Official notices, final keys, response sheets and paper discovery | Primary source; pair each paper with its own final key |
| CBSE AIEEE 2012 admission notice | Confirms AIEEE Paper I subjects and offline/CBT examination context | Official context only; it is not a question-paper PDF |
| NTA final answer keys and response-sheet notices | Correct-answer resolution and question identity | Highest-priority answer verification |

Official URLs:
- NTA JEE Main 2027 syllabus: https://jeemain.nta.nic.in/document/syllabus-2027/
- NTA syllabus PDF: https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf
- NTA documents: https://jeemain.nta.nic.in/documents/
- NTA 2026 site map / question-paper links: https://jeemain.nta.nic.in/sitemap/
- NTA 2026 archive: https://jeemain.nta.nic.in/2026-archive/
- CBSE AIEEE 2012 admission notice: https://www.cbse.gov.in/Admission%20Notice%20%28AIEEE%202012%29_new.pdf
- 2027 Information Bulletin: https://www.nta.gov.in/uploads/202610241890224107_99f99f3e0d.pdf

## Tier B — secondary archive discovery only

| Source | Years discovered | Use | Restriction |
| --- | --- | --- | --- |
| Resonance EduZone product index | AIEEE 2006–2011; JEE Main 2013–2019 | Historical paper/solution index | Discovery only; index listing does not prove every set/shift or redistribution rights |
| CBSE Exam Portal AIEEE 2012 index | AIEEE 2012 | Lists Paper I variants/codes and Paper II | Independent archive; it explicitly says it is not CBSE |
| ExamMaster JEE Main archive | 2014–2017, 2019, selected 2026 links | Identifies several archived former official-site papers and 2026 official PDFs | Discovery only; reconcile paper-by-paper |
| PrepWiser 2020–2026 archive | 2020–2026 | Shift-wise paper discovery | Incomplete mirror: it reports 11,614 of 12,420 questions across 147 shifts (about 94%); cannot be treated as a complete corpus |

URLs:
- Resonance EduZone: https://www.resonance.ac.in/eduzone/edu-products.aspx
- CBSE Exam Portal AIEEE 2012: https://cbseportal.com/aieee/exam-papers-2012
- ExamMaster JEE Main archive: https://exammaster.smartailabs.in/previous-year-papers/jee_main/
- PrepWiser 2020–2026 archive: https://prepwiser.in/pyq-pdfs/jee-main/question-papers/

The canonical year-by-year locator state, source IDs, and completeness flags live in:
`data/jee-main/pyq/archive-manifest-2006-2026.json`.
The manifest is a source inventory, not a question bank.

## Tier C — UX benchmarking only

| Reference | Use | VSH policy |
| --- | --- | --- |
| ExamSIDE / ExamGOAL | Discover historical year/chapter taxonomy and practice UX patterns | Do not copy/scrape question text, question images, solutions, PDFs, UI or assets |
| MARKS | Benchmark filters, tests, saved questions and revision workflow | Do not reuse proprietary content, explanations, graphics, data or branding |

- ExamSIDE: https://questions.examside.com/
- ExamSIDE JEE Main archive: https://questions.examside.com/past-years/jee/jee-main
- MARKS: https://www.getmarks.app/

## Record-level evidence required

1. Exam identity, paper, year, session, date, shift/set, language and question number/code.
2. Original paper URL plus immutable document identifier or file hash.
3. Official final answer-key URL and question/option mapping, where available.
4. Content rights: verified licence/permission, VSH-authored, official-link-only, unknown or pending review.
5. Primary subject/chapter/topic/subtopic IDs and optional secondary topic mappings; preserve historical-only/out-of-syllabus topics.
6. Question format, source language and difficulty rationale.
7. Answer verification status, date and reviewer.
8. Original VSH explanation, independently checked.

## Rights and safe-publishing rule

Public visibility does not by itself establish permission to republish. The Indian Copyright Act, 1957 describes exclusive rights including reproduction and communication to the public. Retain metadata and link to a legitimate source when redistribution rights are not established. Do not mirror PDFs/question images or copy third-party explanations. Publish verbatim or image-based content only after explicit documented rights review. Prefer original VSH questions and explanations where rights are uncertain. Ambiguous cases require qualified legal review; this register is an engineering control, not legal advice.

## Current ingestion snapshot

| Dataset | Current state | Control |
| --- | --- | --- |
| VSH starter bank | 25 Physics records, 2024–2026, Shift 1 only | Legacy migration, provenance, answer-key and rights audit |
| Chemistry | 0 live question records | Do not display a populated count |
| Mathematics | 0 live question records | Do not display a populated count |
| AIEEE/JEE Main 2006–2026 | 21 annual year slots inventoried; no complete historical year imported by the new manifest | Build and reconcile every paper/set/shift/question before completeness claims |
| 2020–2026 mirror archive | 147 shifts reported; 11,614/12,420 questions printed by the source | Not complete; discovery only, independently verify each paper |
| 2026 NTA index | Selected Session 2 Paper 1 PDFs and official answer-key/response-sheet documents found | Verify all Session 1 and Session 2 question IDs against official records |

**Current claim boundary:** 21/21 year slots exist in the inventory. That is not 21/21 years of question content, and not an all-question corpus.
