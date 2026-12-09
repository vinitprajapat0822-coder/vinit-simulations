# HostServer001 v007 PYQ source-intake audit

**Audit date:** 9 December 2026  
**Source:** [HostServer001/jee_mains_pyqs_data_base release v007](https://github.com/HostServer001/jee_mains_pyqs_data_base/releases/tag/v007)  
**Cache asset:** \`1762787474-DataBaseChapters-v007.pkl\` (24,161,992 bytes; release published 14 November 2025)

## Extraction result

The restricted cache adapter extracted **11,899 text-only question records** from the cache. Every extracted row passed the VSH CSV/JSONL data-contract validation in GitHub Actions.

| Metric | Result |
|---|---:|
| Extracted records | 11,899 |
| Exact normalized question-content hashes | 11,899 |
| Exact duplicate appearances detected | 0 |
| Inferred paper identity combinations | 169 |
| Physics | 3,668 |
| Chemistry | 3,713 |
| Mathematics | 4,518 |
| Image-dependent question/option records held back | 2,214 |
| Unknown/out-of-range year records held back | 860 |
| Records passing VSH contract validation | 11,899 |
| Records published | 0 |

### Records by year

| Year | Records | Year | Records |
|---:|---:|---:|---:|
| 2006 | 126 | 2016 | 230 |
| 2007 | 108 | 2017 | 215 |
| 2008 | 86 | 2018 | 291 |
| 2009 | 75 | 2019 | 1,137 |
| 2010 | 75 | 2020 | 964 |
| 2011 | 90 | 2021 | 1,922 |
| 2012 | 77 | 2022 | 1,777 |
| 2013 | 75 | 2023 | 1,824 |
| 2014 | 86 | 2024 | 1,506 |
| 2015 | 75 | 2025 | 1,160 |
| **2026** | **0** | | |

### Exam identity

| Exam identity in source metadata | Records |
|---|---:|
| AIEEE | 637 |
| JEE Main | 11,262 |
| JEE Advanced / IIT-JEE | 0 |

The 637 AIEEE records correspond to 2006–2012 in this source cache. JEE Main records cover 2013–2025. The source does **not** provide JEE Advanced papers, and its v007 release predates the 2026 examination cycle. It therefore cannot, by itself, satisfy a complete 2006–2026 Main + Advanced + AIEEE archive.

## Deduplication and data quality

The reported zero duplicates means no repeated records shared the same canonical hash over subject, question type, normalized prompt text, and normalized option text. This is exact-content deduplication only. It does not prove that paraphrased, reformatted, translated, or image-equivalent questions are unique. Semantic similarity must be reviewed before merging near-duplicate questions.

Records with figure-dependent question statements or options were skipped instead of stripping the required diagram and presenting an incomplete problem. Records with missing/out-of-range year metadata were also held back rather than assigned a guessed exam year.

## Publication and rights status

All 11,899 extracted rows were marked:

- \`publication_status=draft\`
- \`reuse_rights_status=not-reviewed\`
- \`verification_status=unverified\`

The source repository contains an MIT license, but its README describes the dataset as cached after reverse-engineering API endpoints of a subscription platform. The repository-level software license is not, by itself, documentary clearance for republishing the underlying question content or third-party images. No source question text was committed to this repository or uploaded as an Actions artifact. The workflow keeps the JSONL file in the temporary runner workspace and uploads only this aggregate audit report.

## What this audit does not mean

- The questions are **not yet imported into the live VSH website**.
- No Supabase database insert was performed.
- No question has been marked published or answer-verified.
- The 2,214 image-dependent questions still need figure/source review.
- 2026 JEE Main and JEE Advanced papers need separate sources and import passes.
- Exact hash deduplication does not establish semantic deduplication.

The intake workflow proves that the cache can be safely extracted and that 11,899 candidate records fit the current VSH data contract. It is a validated intake result, not a live production release.
