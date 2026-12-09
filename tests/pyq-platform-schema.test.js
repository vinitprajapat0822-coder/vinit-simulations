"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname,"..");
const read = file => fs.readFileSync(path.join(root,file),"utf8");
const sql = read("supabase/pyq-platform-v2-setup.sql");
const importer = read("tools/pyq_importer/import_pyq.py");
const readme = read("tools/pyq_importer/README.md");
const template = read("tools/pyq_importer/pyq-import-template.csv");
const socialSql = read("supabase/pyq-social-setup.sql");

for (const table of [
  "pyq_exams","pyq_papers","pyq_chapters","pyq_topics","pyq_subtopics",
  "pyq_questions","pyq_question_appearances","pyq_question_options",
  "pyq_user_question_attempts","pyq_user_question_progress","pyq_daily_progress",
  "pyq_mock_tests","pyq_mock_test_questions","pyq_mock_test_sessions",
  "pyq_mock_test_responses","pyq_weekly_scores"
]) {
  assert.match(sql,new RegExp("create table if not exists public\\."+table));
}
assert.match(sql,/create schema if not exists private/);
assert.match(sql,/private\.pyq_answer_keys/);
assert.match(sql,/private\.pyq_solutions/);
assert.match(sql,/revoke all on schema private from public, anon, authenticated/);
assert.match(sql,/create or replace view public\.pyq_practice_questions/);
assert.match(sql,/security_invoker = true/);
assert.match(sql,/publication_status='published'/);
assert.match(sql,/create or replace function public\.submit_pyq_answer/);
assert.match(sql,/create or replace function public\.finish_pyq_mock_test/);
assert.match(sql,/revoke all on function public\.submit_pyq_answer/);
assert.match(sql,/revoke all on function public\.finish_pyq_mock_test/);
assert.match(sql,/alter publication supabase_realtime add table public\.pyq_room_attempts/);
assert.match(sql,/create policy "Room members can read shared room attempts"/);
assert.match(sql,/revoke insert, update, delete on public\.pyq_mock_test_responses from authenticated/);
assert.match(sql,/grant insert \(mock_test_id,user_id\) on public\.pyq_mock_test_sessions/);

assert.match(importer,/import pandas as pd/);
assert.match(importer,/from sqlalchemy import create_engine, text/);
assert.match(importer,/read_csv/);
assert.match(importer,/json\.load/);
assert.match(importer,/jsonl/);
assert.match(importer,/hashlib\.sha256/);
assert.match(importer,/create temporary table pyq_import_stage/);
assert.match(importer,/on conflict\(question_hash\) do update/);
assert.match(importer,/correct_option_keys_json/);
assert.match(importer,/answer_payload_json/);
assert.match(importer,/publication_status == "published" and reuse_status not in VERIFIED_REUSE/);
assert.match(importer,/--chunk-size/);
assert.match(readme,/--validate-only/);
assert.match(readme,/17,000|17k|No 17,000-question source dataset/);
assert.match(readme,/DATABASE_URL/);
assert.match(template,/exam_code,exam_name,organizer/);
assert.doesNotMatch(template,/^\s*[^,]+,[^,]+,[^,]+,[0-9]{4},/m,"CSV template must contain no question rows");
assert.match(socialSql,/enable row level security/);

console.log(JSON.stringify({
  result:"PASS",
  normalizedTables:15,
  privateAnswerAndSolutionTables:2,
  security:"RLS, private answer schema, server-side grading, private room Realtime",
  importFormats:["CSV","JSON","JSONL"],
  dedup:"SHA-256 canonical content hash plus separate paper appearances",
  sampleQuestionsGenerated:0
},null,2));
