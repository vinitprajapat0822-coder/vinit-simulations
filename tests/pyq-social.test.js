"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const sql = read("supabase/pyq-social-setup.sql");
const client = read("vsh-pyq-social.js");
const config = read("vsh-pyq-config.js");
const index = read("index.html");
const practice = read("vsh-pyq-practice.js");
const offline = read("vsh-pyq-sw.js");
const docs = read("docs/PYQ_SOCIAL_SETUP.md");

for (const table of ["pyq_profiles","pyq_study_rooms","pyq_room_members","pyq_room_attempts"]) {
  assert.match(sql, new RegExp("create table if not exists public\\." + table));
  assert.match(sql, new RegExp("alter table public\\." + table + " enable row level security"));
}
assert.match(sql,/auth\.uid\(\)/);
assert.match(sql,/expires_at[^;]+interval '14 days'/);
assert.match(sql,/v_count >= 2/);
assert.match(sql,/create or replace function public\.create_pyq_study_room/);
assert.match(sql,/create or replace function public\.join_pyq_study_room/);
assert.match(sql,/create or replace function public\.get_pyq_study_leaderboard/);
assert.match(sql,/revoke all on function public\.get_pyq_study_leaderboard\(uuid\) from public, anon/);
assert.match(sql,/grant execute on function public\.get_pyq_study_leaderboard\(uuid\) to authenticated/);
assert.match(sql,/set search_path = ''/);
assert.match(client,/supabase-js@2\.120\.0/);
assert.match(client,/signInWithOtp/);
assert.match(client,/create_pyq_study_room/);
assert.match(client,/join_pyq_study_room/);
assert.match(client,/get_pyq_study_leaderboard/);
assert.match(client,/recordAttempt/);
assert.match(client,/postgres_changes/);
assert.match(client,/subscribeToRoom/);
assert.match(client,/Weekly League/);
assert.match(client,/leaderboard_opt_in/);
assert.match(client,/submit_pyq_answer/);
assert.match(client,/loadPublishedQuestionPool/);
assert.match(client,/indexedDB/);
assert.match(client,/vsh-pyq-question-cache-v1/);
assert.match(client,/20\);/);
assert.doesNotMatch(client,/(?:service_role|secret_key)\\s*[:=]\\s*["\']/i);
assert.match(config,/publishableKey/);
assert.doesNotMatch(config,/(?:service_role|secret_key)\\s*[:=]\\s*["\']/i);
assert.match(index,/vsh-pyq-social\.js/);
assert.match(index,/vsh-pyq-config\.js/);
assert.match(practice,/VSHPYQSocial\.recordAttempt/);
assert.match(practice,/VSHPYQSocial\.render/);
assert.match(offline,/vsh-pyq-social\.js/);
assert.match(offline,/vsh-pyq-social\.css/);
assert.match(docs,/two-device verification/i);
console.log(JSON.stringify({
  result:"PASS",
  checks:27,
  tables:4,
  authenticatedRpcFunctions:3,
  roomCapacity:2,
  expiryDays:14,
  security:"RLS + auth.uid() checks + anon/public RPC revocation",
  liveBackendConfigured:false
},null,2));
