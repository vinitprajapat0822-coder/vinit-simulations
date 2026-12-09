"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "vsh-pyq-analytics.js"), "utf8");
const context = { window: {}, document: { createElement: () => ({}) }, Set, Number, Math, Array, String };
vm.runInNewContext(source, context, { timeout: 1000 });
const analytics = context.window.VSHPYQAnalytics;
assert.ok(analytics && typeof analytics.calculate === "function");

const base = {
  id:"q-unique-1",subjectId:"physics",chapterId:"mechanics",topicId:"kinematics",
  subtopicId:"relative-motion",format:"single-correct-mcq",
  answerStatus:"final-key-verified",taxonomyStatus:"verified",
  appearances:[
    {examId:"jee-main",year:2024,paperId:"main-2024-shift-1",questionNumber:1,maxMarks:4},
    {examId:"jee-main",year:2025,paperId:"main-2025-shift-1",questionNumber:9,maxMarks:4}
  ]
};
const incomplete = Object.assign({},base,{id:"q-unverified",answerStatus:"unverified-secondary-source"});
const duplicateOccurrence = Object.assign({},base,{id:"q-duplicate-body"});
const report = analytics.calculate([base,incomplete,duplicateOccurrence],[]);
assert.equal(report.canonicalQuestionRecords,3);
assert.equal(report.verifiedQuestionRecords,2);
assert.equal(report.verifiedAppearances,2,"Same exam/year/paper/question number must be counted once even with duplicate bodies");
assert.equal(report.counts.byYear[2024],1);
assert.equal(report.counts.byYear[2025],1);
assert.equal(report.completeness.chapterWeightageAvailable,false);
assert.equal(report.chapterWeightage.length,0);

const paperCoverage=[{examId:"jee-main",year:2024,paperId:"main-2024-shift-1",status:"complete",expectedQuestionCount:1}];
const complete = analytics.calculate([base],paperCoverage);
assert.equal(complete.completeness.chapterWeightageAvailable,true);
assert.equal(complete.chapterWeightage.length,1);
assert.equal(complete.chapterWeightage[0].percentage,100);

const falseComplete=analytics.calculate([base],[{examId:"jee-main",year:2024,paperId:"main-2024-shift-1",status:"complete",expectedQuestionCount:2}]);
assert.equal(falseComplete.completeness.chapterWeightageAvailable,false,"Partial paper must not produce weightage");
console.log(JSON.stringify({
 result:"PASS",
 checks:12,
 uniqueAppearanceDeduplication:true,
 incompletePaperWeightageBlocked:true,
 completePaperWeightageComputed:true
},null,2));
