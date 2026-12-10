# PYQ Owner / Private Practice Mode

The PYQ Practice screen includes a separate owner-only review panel for records in `public.pyq_candidate_staging`.

## Access model

- Direct `anon` and `authenticated` SELECT on the staging table remains revoked by the existing RLS and grants.
- The browser calls the `vsh-owner-pyq` Supabase Edge Function with the owner key in a custom request header. The Edge Function checks the SHA-256 hash in a private, non-exposed table, then calls service-role-only invoker RPCs.
- The server stores only the SHA-256 digest of a high-entropy key. The plaintext key is issued separately and is not committed or placed in `vsh-pyq-config.js`.
- The browser sends the key only in an HTTPS Edge Function request header and retains it in the current tab's `sessionStorage`. Use **Lock** to clear it.
- Every request is capped at 20 rows and includes subject, year, chapter-text, and status filters. Unknown-year questions are kept with a null year and visibly labelled `Year unconfirmed`.
- The answer-structure helper is in the non-exposed `private` schema. A structurally valid answer is still not proof of academic correctness or reuse permission.

## Filters and labels

Statuses: All staged, Text-only complete, Image-dependent, Missing / invalid answer.

Every staged record is labelled `Draft / Unverified`. Stored answer keys and imported solutions are not trusted grading data. Image-dependent rows identify their figure requirement; referenced images are loaded only from the pinned question-image host and unavailable images are shown as pending.

The owner review feed does not update staging rows or change answer/reuse verification metadata. The public `pyq_verified_questions` view remains separate and unchanged. The anon and authenticated roles cannot read staging, use the private schema, or execute either private RPC.


## Public release gate

The existing `pyq_verified_questions` view definition remains unchanged. Its underlying `pyq_public_questions` RLS policy permits anonymous/authenticated reads only when the ID exists in private `pyq_public_release_registry`. Existing community-catalogue rows copied from unreviewed staging have no registry entry and remain invisible to browser roles.

The public answer-check RPC returns only `available` and `correct` for released IDs; it does not return answer text. Unreleased IDs return `available: false`, and issue reports are rejected for unreleased records.

Apply `supabase/pyq-public-release-registry.sql` before the promotion transaction. The safe promotion script creates registry entries only for the same batch that passes official-source, reuse-rights, and answer-verification checks. Do not add registry entries manually.
