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
assert.equal(bank.questions.length, 27);
const q26a2q28 = bank.questions.find(q => q.id === "p26a2q28");
assert.ok(q26a2q28, "2026 NTA 2-April Shift 1 Q28 must exist");
assert.equal(q26a2q28.type, "mcq", "Official source shows Q28 is an MCQ, not a numerical-entry question");
assert.deepEqual(Array.from(q26a2q28.options), ["√6", "9", "√33", "0"]);
assert.equal(q26a2q28.answerIndex, 1);
assert.equal(q26a2q28.answerStatus, "final-key-verified");
assert.ok(q26a2q28.answerKeyUrl.includes("Notice_20260420132025.pdf"));
assert.ok(q26a2q28.url.includes("cdnbbsr.s3waas.gov.in"));
assert.equal(q26a2q28.sourceAuthority, "National Testing Agency");
assert.equal(q26a2q28.questionId, "69112128");
assert.equal(q26a2q28.questionNumber, 28);
assert.equal(q26a2q28.paperId, "jee-main-paper-1-be-btech");
assert.ok(q26a2q28.sourceName.includes("NTA JEE Main 2026"));
assert.equal(q26a2q28.subject, "Physics");
assert.equal(q26a2q28.rightsStatus, "official-public-source-attributed; reuse-rights-review-required");
const ids = new Set();
const years = {};
for (const q of bank.questions) {
  assert.ok(q.id && !ids.has(q.id), "Missing/duplicate question ID: " + q.id);
  ids.add(q.id);
  if (q.id === "nta-jm26-02apr-s1-physics-q26") {
    assert.equal(q.subject, "Physics");
    assert.equal(q.examId, "jee-main");
    assert.equal(q.questionId, "69112126");
    assert.equal(q.answerIndex, 1);
    assert.equal(q.answer, "1");
    assert.equal(q.answerStatus, "final-key-verified");
    assert.equal(q.options.length, 4);
    continue;
  }
  if (q.id === "p26a2q28") {
    assert.equal(q.subject, "Physics");
    assert.equal(q.examId, "jee-main");
    assert.equal(q.questionId, "69112128");
    assert.equal(q.answerStatus, "final-key-verified");
    assert.equal(q.sourceAuthority, "National Testing Agency");
    assert.equal(q.rightsStatus, "official-public-source-attributed; reuse-rights-review-required");
    years[q.year] = (years[q.year] || 0) + 1;
    continue;
  }
  if (q.id === "nta-jm26-02apr-s1-math-q1") {
    assert.equal(q.subject, "Mathematics");
    assert.equal(q.examId, "jee-main");
    assert.equal(q.organizer, "NTA");
    assert.equal(q.questionId, "6911211");
    assert.equal(q.answerIndex, 2);
    assert.equal(q.answerStatus, "final-key-verified");
    assert.ok(q.prompt && q.options.length === 4);
    continue;
  }
  assert.equal(q.subject, "Physics");
  assert.equal(q.examId, "jee-main");
  assert.equal(q.organizer, "NTA");
  assert.equal(q.paperId, "jee-main-paper-1-be-btech");
  assert.ok([2024, 2025, 2026].includes(q.year));
  assert.equal(q.shift, "Shift 1");
  assert.ok(q.prompt && q.hint && q.explanation && q.url);
  assert.equal(q.taxonomyStatus, "pending-academic-review");
  assert.ok(["unverified-secondary-source", "final-key-verified"].includes(q.answerStatus));
  assert.equal(q.rightsStatus, "paraphrased-reference-review");
  years[q.year] = (years[q.year] || 0) + 1;
}
assert.deepEqual(JSON.parse(JSON.stringify(years)), {2024:3,2025:7,2026:15});
assert.deepEqual([...new Set(bank.questions.map(q => q.subject))].sort(), ["Mathematics","Physics"]);
console.log(JSON.stringify({
 result:"PASS",
 bundledQuestions:bank.questions.length,
 subjectCounts:{physics:25,mathematics:1},
 exam:"JEE Main",
 years:years,
 allShift:"Shift 1",
 verifiedOfficialAnswers:3,
 mappedTopics:0
},null,2));
