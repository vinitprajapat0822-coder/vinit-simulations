"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const registry = JSON.parse(fs.readFileSync(path.join(root,"data/jee-main/pyq/imported/jee-main-2026-04-02-shift-1-id-key-register.json"),"utf8"));
const bankSource = fs.readFileSync(path.join(root,"vsh-pyq-bank.js"),"utf8");
const context = { window: {} };
vm.runInNewContext(bankSource,context,{timeout:1000});
const bank = context.window.VSH_PYQ_BANK;

assert.equal(registry.exam.examId,"jee-main");
assert.equal(registry.exam.year,2026);
assert.equal(registry.exam.date,"2026-04-02");
assert.equal(registry.exam.shift,"Shift 1");
assert.equal(registry.questions.length,75);
assert.equal(registry.extraction.questionIdsIndexed,75);
assert.equal(registry.extraction.finalKeyEntriesMapped,75);
assert.equal(registry.extraction.questionTextImported,3);
assert.equal(registry.extraction.remainingQuestionContent,72);

const ids = new Set();
const bySubject = {mathematics:0,physics:0,chemistry:0};
const byFormat = {"single-correct-mcq":0,"numerical-value":0};
for (const q of registry.questions) {
  assert.ok(!ids.has(q.questionId),"Duplicate question ID: "+q.questionId);
  assert.equal(q.questionId,"691121"+String(q.questionNumber),"Question ID sequence must match the NTA PDF: Q"+q.questionNumber);
  ids.add(q.questionId);
  assert.equal(q.answerStatus,"final-key-verified");
  assert.ok(q.questionSourceUrl.includes("cdnbbsr.s3waas.gov.in"));
  assert.ok(q.finalAnswerKeyUrl.includes("Notice_20260420132025.pdf"));
  bySubject[q.subjectId]++;
  byFormat[q.questionFormat]++;
  if (q.questionNumber >= 1 && q.questionNumber <= 20 ||
      q.questionNumber >= 26 && q.questionNumber <= 45 ||
      q.questionNumber >= 51 && q.questionNumber <= 70) {
    assert.equal(q.answerKind,"correct-option-id");
    assert.ok(q.correctOptionId);
  } else {
    assert.equal(q.answerKind,"numeric");
    assert.ok(q.officialNumericAnswer);
  }
}
assert.deepEqual(bySubject,{mathematics:25,physics:25,chemistry:25});
assert.deepEqual(byFormat,{"single-correct-mcq":60,"numerical-value":15});
const q28 = registry.questions.find(q=>q.questionNumber===28);
assert.equal(q28.questionId,"69112128");
assert.equal(q28.correctOptionId,"69112195");
assert.equal(q28.questionContentStatus,"question-and-options-in-starter-bank");
const bankQ1 = bank.questions.find(q=>q.id==="nta-jm26-02apr-s1-math-q1");
assert.ok(bankQ1);
assert.equal(bankQ1.answerIndex,2);
assert.equal(bankQ1.questionId,"6911211");
assert.equal(bankQ1.subject,"Mathematics");
assert.equal(bankQ1.answerStatus,"final-key-verified");
const bankQ26 = bank.questions.find(q=>q.id==="nta-jm26-02apr-s1-physics-q26");
assert.ok(bankQ26);
assert.equal(bankQ26.answerIndex,1);
assert.equal(bankQ26.questionId,"69112126");
assert.equal(bankQ26.subject,"Physics");
const bankQ28 = bank.questions.find(q=>q.id==="p26a2q28");
assert.ok(bankQ28);
assert.equal(bankQ28.answerStatus,"final-key-verified");
assert.equal(bankQ28.answerIndex,1);
assert.equal(bankQ28.questionId,"69112128");
assert.equal(bankQ28.questionNumber,28);
assert.equal(bankQ28.subject,"Physics");
console.log(JSON.stringify({
 result:"PASS",
 questionIds:ids.size,
 officialFinalKeyMappings:75,
 subjectCounts:bySubject,
 formats:byFormat,
 fullQuestionTextAndOptionsImported:2,
 sourcePdfOnlyQuestions:73
},null,2));
