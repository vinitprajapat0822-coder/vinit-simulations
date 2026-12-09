"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "vsh-pyq-bank.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context, { timeout: 1000 });
const bank = context.window.VSH_PYQ_BANK;
assert.ok(bank && Array.isArray(bank.questions));
assert.equal(bank.questions.length, 25);
const ids = new Set();
const years = {};
for (const q of bank.questions) {
  assert.ok(q.id && !ids.has(q.id), "Missing/duplicate question ID: " + q.id);
  ids.add(q.id);
  assert.equal(q.subject, "Physics");
  assert.equal(q.examId, "jee-main");
  assert.equal(q.organizer, "NTA");
  assert.equal(q.paperId, "jee-main-paper-1-be-btech");
  assert.ok([2024, 2025, 2026].includes(q.year));
  assert.equal(q.shift, "Shift 1");
  assert.ok(q.prompt && q.hint && q.explanation && q.url);
  assert.equal(q.taxonomyStatus, "pending-academic-review");
  assert.equal(q.answerStatus, "unverified-secondary-source");
  assert.equal(q.rightsStatus, "paraphrased-reference-review");
  years[q.year] = (years[q.year] || 0) + 1;
}
assert.deepEqual(JSON.parse(JSON.stringify(years)), {2024:3,2025:7,2026:15});
assert.equal(new Set(bank.questions.map(q => q.subject)).size,1);
console.log(JSON.stringify({
 result:"PASS",
 bundledQuestions:bank.questions.length,
 subject:"Physics",
 exam:"JEE Main",
 years:years,
 allShift:"Shift 1",
 verifiedOfficialAnswers:0,
 mappedTopics:0
},null,2));
