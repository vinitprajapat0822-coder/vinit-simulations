"use strict";

const fs = require("node:fs");
const assert = require("node:assert/strict");

const read = (path) => fs.readFileSync(path, "utf8");
const ui = read("vsh-pyq-owner.js");
const css = read("vsh-pyq-owner.css");
const edge = read("supabase/functions/vsh-owner-pyq/index.ts");
const sql = read("supabase/pyq-owner-private-practice.sql");
const index = read("index.html");
const publicVerified = read("pyq-verified.js");

assert.match(index, /vsh-pyq-owner\.css\?v=1/);
assert.match(index, /vsh-pyq-owner\.js\?v=1/);
assert.match(index, /vsh-pyq-config\.js[\s\S]*vsh-pyq-owner\.js[\s\S]*vsh-pyq-social\.js/);

assert.match(ui, /Private \/ Owner Practice Mode/);
assert.match(ui, /x-vsh-owner-key/);
assert.match(ui, /PAGE_SIZE = 20/);
assert.match(ui, /all-staged/);
assert.match(ui, /text-only-complete/);
assert.match(ui, /image-dependent/);
assert.match(ui, /missing-answer/);
assert.match(ui, /Year unconfirmed/);
assert.match(ui, /DRAFT \/ UNVERIFIED/);
assert.match(ui, /Image \/ diagram required — pending/);
assert.doesNotMatch(ui, /localStorage|sessionStorage/);
assert.doesNotMatch(ui, /pyq_candidate_staging/);
assert.doesNotMatch(ui, /innerHTML\s*=/);
assert.match(css, /\.vsh-pyq-owner-panel/);

assert.match(edge, /x-vsh-owner-key/);
assert.match(edge, /vsh_owner_key_valid/);
assert.match(edge, /vsh_owner_private_questions/);
assert.match(edge, /SUPABASE_SECRET_KEYS/);
assert.match(edge, /MAX_FAILURES = 8/);
assert.match(edge, /PAGE_SIZE = 20/);
assert.match(edge, /Cache-Control[\s\S]*private, no-store/);
assert.doesNotMatch(edge, /\.from\(["']pyq_candidate_staging["']\)/);
assert.doesNotMatch(edge, /console\.(log|info|debug)\([^)]*ownerKey/i);

assert.match(sql, /create schema if not exists private/i);
assert.match(sql, /private\.vsh_owner_access_keys/i);
assert.match(sql, /revoke all on schema private from public, anon, authenticated/i);
assert.match(sql, /revoke all on function public\.vsh_owner_key_valid\(text\) from public, anon, authenticated/i);
assert.match(sql, /revoke all on function public\.vsh_owner_private_questions[\s\S]*from public, anon, authenticated/i);
assert.match(sql, /grant execute on function public\.vsh_owner_private_questions[\s\S]*to service_role/i);
assert.match(sql, /'text-only-complete', 'image-dependent', 'missing-answer'/i);
assert.doesNotMatch(sql, /grant\s+execute[\s\S]{0,200}\bto\s+(public|anon|authenticated)\b/i);

assert.match(publicVerified, /pyq_verified_questions/);
assert.doesNotMatch(publicVerified, /correct_answer/);
assert.doesNotMatch(index, /SUPABASE_SERVICE_ROLE_KEY|sb_secret_/);

console.log("Private staged PYQ integration checks: PASS");
console.log("Public verified-question client remains answer-key-free: PASS");
console.log("Owner-key-only access path and 20-row pagination: PASS");
