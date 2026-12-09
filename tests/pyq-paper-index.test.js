"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const file = path.join(root, "data/jee-main/pyq/paper-source-index-2006-2026.json");
const index = JSON.parse(fs.readFileSync(file, "utf8"));
assert.equal(index.scope.fromYear,2006);
assert.equal(index.scope.toYear,2026);
assert.ok(index.papers.length >= 70);

const ids = new Set(index.papers.map((p,i) => {
  assert.ok(p.sourceUrl.startsWith("https://"), "Paper source URL must be HTTPS");
  assert.ok(Number.isInteger(p.year) && p.year >= 2006 && p.year <= 2026);
  assert.equal(p.questionRecordsImported,0,"Source links must not claim question import");
  assert.equal(p.completeness,"source-link-only-not-question-imported");
  return p.examId+"|"+p.year+"|"+p.paper+"|"+p.language+"|"+i;
}));
assert.equal(ids.size,index.papers.length);
for(let y=2007;y<=2012;y++){
  const rows=index.papers.filter(p=>p.examId==="iit-jee"&&p.year===y&&p.resourceType==="question-paper");
  assert.equal(rows.length,2,"IIT-JEE must list Paper 1 and Paper 2: "+y);
}
for(let y=2013;y<=2018;y++){
  const rows=index.papers.filter(p=>p.examId==="jee-advanced"&&p.year===y&&p.resourceType==="question-paper");
  assert.equal(rows.length,2,"JEE Advanced must be distinct from IIT-JEE: "+y);
}
for(let y=2019;y<=2025;y++){
  const rows=index.papers.filter(p=>p.examId==="jee-advanced"&&p.year===y&&p.resourceType==="question-paper");
  assert.equal(rows.length,4,"JEE Advanced should list English/Hindi variants for both papers: "+y);
}
assert.equal(index.papers.filter(p=>p.examId==="jee-main"&&p.year===2026&&p.resourceType==="question-paper").length,9);
assert.equal(index.papers.filter(p=>p.examId==="aieee"&&p.year===2012&&p.paper.startsWith("Paper I ·")).length,8);
assert.equal(index.papers.filter(p=>p.examId==="aieee"&&p.year===2012&&p.paper.startsWith("Paper II ·")).length,4);
assert.ok(index.yearLevelLocators.some(p=>p.examId==="iit-jee"&&p.year===2006&&p.status==="not-an-official-full-question-paper"));
assert.equal(index.coverageSummary.directIitJeeLegacyPaperLinks,12);
assert.equal(index.coverageSummary.directJeeAdvancedPaperLinks,41);
assert.equal(index.coverageSummary.importedQuestionRecordsByThisIndex,0);
assert.equal(index.coverageSummary.completeQuestionBankClaim,false);
console.log(JSON.stringify({
 result:"PASS",
 paperSourceRecords:index.papers.length,
 yearLevelLocators:index.yearLevelLocators.length,
 iitJee2007to2012:"Paper 1 + 2 source links",
 jeeAdvanced2013to2018:"Paper 1 + 2 source links",
 jeeAdvanced2019to2025:"Paper 1 + 2 English/Hindi links",
 jeeMain2026Session2Papers:9,
 aieee2012Paper1Codes:8,
 aieee2012Paper2Codes:4,
 importedQuestionRecords:0
},null,2));
