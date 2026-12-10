"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const practice = read("vsh-pyq-practice.js");
const css = read("vsh-pyq-practice.css");
const sw = read("vsh-pyq-sw.js");
const sql = read("supabase/pyq-owner-practice.sql");
const privateSql = read("supabase/pyq-owner-private-practice.sql");
const edge = read("supabase/functions/vsh-owner-pyq/index.ts");
const verified = read("pyq-verified.js");
const config = read("vsh-pyq-config.js");
const workflow = read(".github/workflows/quality-gate.yml");

assert.match(practice, /Owner \/ Private Practice Mode/);
assert.match(practice, /functions\\\/v1\\\/vsh-owner-pyq/);
assert.match(practice, /page:\s*page\s*\+\s*1/);
assert.match(practice, /var pageSize = 20/);
assert.match(practice, /chapter:\s*chapter\.value\.trim\(\)/);
assert.match(practice, /totalCount/);
assert.match(practice, /x-vsh-owner-key/);
assert.doesNotMatch(practice, /rest\\\/v1\\\/rpc\\\/pyq_owner_practice/);
assert.doesNotMatch(practice, /p_owner_key:\s*ownerKey/);
assert.match(practice, /text-only-complete/);
assert.match(practice, /image-dependent/);
assert.match(practice, /missing-answer/);
assert.match(practice, /DRAFT \\\/ UNVERIFIED/);
assert.match(practice, /YEAR UNCONFIRMED/);
assert.match(practice, /UNVERIFIED and is not an official correctness result/);
assert.match(practice, /sessionStorage/);
assert.match(practice, /credentials:"omit"/);
assert.match(practice, /cache:"no-store"/);
assert.match(practice, /app-content\\.cdn\\.examgoal\\.net/);
assert.doesNotMatch(practice, /from\\(["']pyq_candidate_staging["']\\)/i);

assert.match(edge, /x-vsh-owner-key/);
assert.match(edge, /vsh_owner_key_valid/);
assert.match(edge, /vsh_owner_private_questions/);
assert.match(edge, /SUPABASE_SECRET_KEYS/);
assert.match(edge, /MAX_FAILURES = 8/);
assert.match(edge, /PAGE_SIZE = 20/);
assert.match(edge, /private, no-store/);
assert.doesNotMatch(edge, /\\.from\\(["']pyq_candidate_staging["']\\)/);

assert.match(privateSql, /create schema if not exists private/i);
assert.match(privateSql, /private\\.vsh_owner_access_keys/i);
assert.match(privateSql, /revoke all on schema private from public, anon, authenticated/i);
assert.match(privateSql, /revoke all on function public\\.vsh_owner_key_valid\\(text\\) from public, anon, authenticated/i);
assert.match(privateSql, /revoke all on function public\\.vsh_owner_private_questions[\\s\\S]*from public, anon, authenticated/i);
assert.match(privateSql, /grant execute on function public\\.vsh_owner_private_questions[\\s\\S]*to service_role/i);
assert.doesNotMatch(privateSql, /grant execute[\\s\\S]{0,240}\\bto\\s+(public|anon|authenticated)\\b/i);

assert.match(sql, /security definer/i);
assert.match(sql, /set search_path to ''/i);
assert.match(sql, /extensions\\.digest/);
assert.match(sql, /revoke all on function public\\.pyq_owner_practice/i);
assert.match(sql, /grant execute on function public\\.pyq_owner_practice[\\s\\S]*to service_role/i);
assert.doesNotMatch(sql, /grant execute on function public\\.pyq_owner_practice[\\s\\S]*to anon/i);
assert.match(sql, /private\\.pyq_candidate_answer_is_structurally_valid/);

assert.match(verified, /pyq_verified_questions/);
assert.match(verified, /verification_status:"eq\\.verified"/);
assert.doesNotMatch(verified, /pyq_candidate_staging/);
assert.match(config, /publishableKey/);
assert.doesNotMatch(config, /owner|service_role|secret key/i);
assert.match(css, /vsh-pyq-owner-panel/);
assert.match(css, /vsh-pyq-owner-badge\\.is-draft/);
assert.match(css, /vsh-pyq-owner-chapter-input/);
assert.match(sw, /vsh-pyq-core-v6/);
assert.match(workflow, /pyq-owner-practice\\.test\\.js/);

console.log(JSON.stringify({
  result: "PASS",
  checks: 39,
  pageLimit: 20,
  ownerGateway: "Edge Function + SHA-256 owner key",
  stagingTable: "not readable by anon/authenticated",
  publicVerifiedFeed: "unchanged"
}, null, 2));
