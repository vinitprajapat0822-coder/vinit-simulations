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
const publicReleaseSql = read("supabase/pyq-public-release-registry.sql");
const promotionSql = read("supabase/pyq-safe-promotion.sql");

const edge = read("supabase/functions/vsh-owner-pyq/index.ts");
const verified = read("pyq-verified.js");
const config = read("vsh-pyq-config.js");
const workflow = read(".github/workflows/quality-gate.yml");

assert.ok(practice.includes("Owner / Private Practice Mode"));
assert.ok(practice.includes("/functions/v1/vsh-owner-pyq"));
assert.ok(practice.includes("page: page + 1"));
assert.ok(practice.includes("var pageSize = 20"));
assert.ok(practice.includes("chapter: chapter.value.trim()"));
assert.ok(practice.includes("payload.totalCount"));
assert.ok(practice.includes('"x-vsh-owner-key":ownerKey'));
assert.ok(!practice.includes("/rest/v1/rpc/pyq_owner_practice"));
assert.ok(!practice.includes("p_owner_key: ownerKey"));
assert.ok(practice.includes("text-only-complete"));
assert.ok(practice.includes("image-dependent"));
assert.ok(practice.includes("missing-answer"));
assert.ok(practice.includes("DRAFT / UNVERIFIED"));
assert.ok(practice.includes("YEAR UNCONFIRMED"));
assert.ok(practice.includes("UNVERIFIED and is not an official correctness result"));
assert.ok(practice.includes("sessionStorage"));
assert.ok(practice.includes('credentials:"omit"'));
assert.ok(practice.includes('cache:"no-store"'));
assert.ok(practice.includes("app-content.cdn.examgoal.net"));
assert.ok(!practice.includes('from("pyq_candidate_staging")'));

assert.ok(edge.includes("x-vsh-owner-key"));
assert.ok(edge.includes("vsh_owner_key_valid"));
assert.ok(edge.includes("vsh_owner_private_questions"));
assert.ok(edge.includes("SUPABASE_SECRET_KEYS"));
assert.ok(edge.includes('apiKey.startsWith("sb_secret_")'));
assert.ok(edge.includes("apikey: apiKey"));
assert.ok(!edge.includes("createClient("));
assert.ok(edge.includes("MAX_FAILURES = 8"));
assert.ok(edge.includes("PAGE_SIZE = 20"));
assert.ok(edge.includes("async function callAdminRpc("));
assert.ok(edge.includes("apikey: apiKey"));
assert.ok(edge.includes('if (!apiKey.startsWith("sb_secret_"))'));
assert.ok(edge.includes('headers.Authorization = "Bearer " + apiKey'));
assert.ok(edge.includes("private, no-store"));
assert.ok(!edge.includes('.from("pyq_candidate_staging")'));

assert.ok(privateSql.includes("create schema if not exists private"));
assert.ok(privateSql.includes("private.vsh_owner_access_keys"));
assert.ok(privateSql.includes("revoke all on schema private from public, anon, authenticated"));
assert.ok(privateSql.includes("revoke all on function public.vsh_owner_key_valid(text) from public, anon, authenticated"));
assert.ok(privateSql.includes("revoke all on function public.vsh_owner_private_questions"));
assert.ok(privateSql.includes("grant execute on function public.vsh_owner_private_questions"));
assert.ok(privateSql.includes("to service_role;"));
assert.ok(!privateSql.includes("to anon;"));
assert.ok(!privateSql.includes("to authenticated;"));
const releaseLower = publicReleaseSql.toLowerCase();
const promotionLower = promotionSql.toLowerCase();
assert.ok(releaseLower.includes("private.pyq_public_release_registry"));
assert.ok(releaseLower.includes("public.pyq_is_released(id)"));
assert.ok(releaseLower.includes("security definer"));
assert.ok(releaseLower.includes("set search_path = ''"));
assert.ok(releaseLower.includes("'available',false,'correct',false"));
assert.ok(releaseLower.includes("private.check_pyq_answer_text_impl"));
assert.ok(promotionLower.includes("insert into private.pyq_public_release_registry"));
assert.ok(promotionLower.includes("answer_source_url"));
assert.ok(promotionLower.includes("reuse_rights_status"));
assert.ok(verified.includes("result.available"));
assert.ok(verified.includes("result.correct"));
assert.ok(!verified.includes("result.correct_answer"));


const sqlLower = sql.toLowerCase();
assert.ok(sqlLower.includes("security definer"));
assert.ok(sqlLower.includes("set search_path to ''"));
assert.ok(sqlLower.includes("extensions.digest"));
assert.ok(sqlLower.includes("revoke all on function public.pyq_owner_practice"));
assert.ok(sqlLower.includes("grant execute on function public.pyq_owner_practice"));
assert.ok(sqlLower.includes("to service_role;"));
assert.ok(!sqlLower.includes("to anon, service_role;"));
assert.ok(sqlLower.includes("private.pyq_candidate_answer_is_structurally_valid"));

assert.ok(verified.includes("pyq_verified_questions"));
assert.match(verified,/select:\s*"id,exam_type,year,subject,chapter,question_type,question_text,options,session,paper_code,shift,created_at"/);
assert.ok(!verified.includes('verification_status:"eq.verified"'));
assert.ok(!verified.includes("pyq_candidate_staging"));
assert.ok(verified.includes("result.is_correct"));
assert.ok(verified.includes("result.available"));
assert.ok(verified.includes("result.correct"));
assert.ok(!/(?:correct_answer|solution|source_url|source_file)/.test(verified));
assert.ok(config.includes("publishableKey"));
assert.ok(!/(?:ownerKey|owner_key)\s*:|(?:service_role|secret)\s*:\s*["\']|sb_secret_/i.test(config));
assert.ok(css.includes(".vsh-pyq-owner-panel"));
assert.ok(css.includes(".vsh-pyq-owner-badge.is-draft"));
assert.ok(css.includes(".vsh-pyq-owner-chapter-input"));
assert.match(sw,/CACHE_NAME\s*=\s*"vsh-pyq-core-v16"/);
assert.ok(workflow.includes("pyq-owner-practice.test.js"));

console.log(JSON.stringify({
  result: "PASS",
  pageLimit: 20,
  ownerGateway: "Edge Function + SHA-256 owner key",
  stagingTable: "not readable by anon/authenticated",
  publicVerifiedFeed: "unchanged"
}, null, 2));
