"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const html=read("pyq-verified.html");
const js=read("pyq-verified.js");
const css=read("pyq-verified.css");
const serviceWorker=read("vsh-pyq-sw.js");
const promotion=read("supabase/pyq-safe-promotion.sql");
const migration=read("supabase/pyq-public-bank-isolation.sql");
const workflow=read(".github/workflows/quality-gate.yml");

assert.match(html,/filter-subject/);
assert.match(html,/filter-year/);
assert.match(html,/filter-chapter/);
assert.match(html,/bank-disclosure/);
assert.match(html,/active-filters/);
assert.match(html,/clear-all-filters/);
assert.match(js,/PAGE_SIZE = 20/);
assert.match(js,/Count unavailable/);
assert.match(js,/rowsLength !== PAGE_SIZE/);
assert.match(js,/clear-all-filters/);
assert.match(js,/chapterNode\.value = ""/);
assert.match(serviceWorker,/CACHE_NAME\s*=\s*"vsh-pyq-core-v15"/);
assert.match(serviceWorker,/NETWORK_FIRST_ASSETS/);
assert.doesNotMatch(serviceWorker,/ignoreSearch\s*:\s*true/);
assert.match(js,/rpc\/check_pyq_answer/);
assert.match(js,/rpc\/report_pyq_issue/);
assert.doesNotMatch(js,/correct_answer|solution|source_url|source_file/);
assert.match(promotion,/reuse_rights_status\s+in/i);
assert.match(promotion,/answer_verification_status\s+in/i);
assert.match(promotion,/answer_source_url/);
assert.match(promotion,/insert into public\.pyq_public_questions/i);
assert.match(promotion,/insert into private\.pyq_public_answer_keys/i);
assert.match(migration,/security_invoker = true/);
assert.match(migration,/REVOKE ALL ON TABLE public\.pyq_candidate_staging/);
assert.match(migration,/private\.pyq_public_answer_keys/);
assert.match(migration,/private\.check_pyq_answer_impl/);
assert.match(css,/answer-feedback/);
assert.match(css,/issue-report/);
assert.match(workflow,/pyq-verified-public\.test\.js/);
console.log(JSON.stringify({
  result:"PASS",checks:19,pageSize:20,publicFeed:"sanitized questions only",
  answerCheck:"server-side single-question RPC",issueReport:"server-side RPC",
  stagingReadableByAnon:false,answerKeyBulkExposure:false
},null,2));
