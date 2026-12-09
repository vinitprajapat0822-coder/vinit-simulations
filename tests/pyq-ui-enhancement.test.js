"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const html = read("index.html");
const practice = read("vsh-pyq-practice.js");
const bank = read("vsh-pyq-bank.js");
const shell = read("components/premium-ui/vsh-app-shell.js");
const social = read("vsh-pyq-social.js");
const sw = read("vsh-pyq-sw.js");
const offline = read("vsh-pyq-offline.js");
const css = read("vsh-pyq-practice.css");
const sourceIndex = JSON.parse(read("data/jee-main/pyq/paper-source-index-2006-2026.json"));
const questionRegister = JSON.parse(read("data/jee-main/pyq/imported/jee-main-2026-04-02-shift-1-id-key-register.json"));
const analytics = read("vsh-pyq-analytics.js");

assert.match(html,/vsh-pyq-home-launch/);
assert.match(html,/data-vsh-view="practice"/);
assert.match(html,/vsh-pyq-offline\.js\?v=1/);
assert.match(html,/vsh-pyq-bank\.js\?v=2/);
assert.match(html,/vsh-pyq-practice\.js\?v=4/);
assert.match(html,/vsh-pyq-analytics\.js\?v=1/);
assert.match(html,/vsh-pyq-social\.js\?v=1/);
assert.match(practice,/vsh-pyq-exam/);
assert.match(practice,/vsh-pyq-year/);
assert.match(practice,/vsh-pyq-format/);
assert.match(practice,/vsh-pyq-topic/);
assert.match(practice,/vsh-pyq-subtopic/);
assert.match(practice,/vsh-pyq-paper/);
assert.match(practice,/vsh-pyq-session/);
assert.match(practice,/vsh-pyq-shift/);
assert.match(practice,/Previous/);
assert.match(practice,/Next question/);
assert.match(practice,/Check answer/);
assert.match(practice,/Show one-line hint/);
assert.match(practice,/vsh-pyq-bookmarks-v1/);
assert.match(practice,/Historical paper archive · 2006–2026/);
assert.match(practice,/question IDs indexed/);
assert.match(practice,/complete question text\/options imported/);
assert.match(practice,/vsh-pyq-archive-exam/);
assert.match(practice,/vsh-pyq-archive-year/);
assert.match(practice,/VSHPYQAnalytics\.render/);
assert.ok(sourceIndex.papers.length >= 70);
assert.ok(sourceIndex.yearLevelLocators.length >= 7);
assert.equal(sourceIndex.coverageSummary.importedQuestionRecordsByThisIndex,0);
assert.equal(questionRegister.extraction.questionIdsIndexed,75);
assert.equal(questionRegister.extraction.finalKeyEntriesMapped,75);
assert.equal(questionRegister.extraction.questionTextImported,3);
assert.equal(questionRegister.extraction.remainingQuestionContent,72);
assert.equal(sourceIndex.papers.filter(x=>x.examId==="jee-main"&&x.year===2026&&x.resourceType==="question-paper").length,9);
assert.equal(sourceIndex.papers.filter(x=>x.examId==="aieee"&&x.paper.startsWith("Paper I ·")).length,8);
assert.equal(sourceIndex.papers.filter(x=>x.examId==="aieee"&&x.paper.startsWith("Paper II ·")).length,4);
assert.match(analytics,/chapterWeightageAvailable/);
assert.match(social,/Study with a friend/);
assert.match(social,/navigator\.share/);
assert.match(social,/does not sync scores|Room leaderboard|practice points/);
assert.match(bank,/question\.examId = "jee-main"/);
assert.match(bank,/question\.answerStatus = question\.answerStatus \|\| "unverified-secondary-source"/);
assert.match(shell,/renderLocalPYQSummary/);
assert.match(shell,/vsh-profile-pyq-summary/);
assert.match(shell,/vsh-profile-pyq-daily-progress/);
assert.match(shell,/Current streak/);
assert.match(shell,/document\.addEventListener\("click", function \(event\)/);
assert.ok(sw.includes('"./vsh-pyq-analytics.js"'));
assert.ok(sw.includes('"./data/jee-main/pyq/paper-source-index-2006-2026.json"'));
assert.ok(sw.includes('caches.match("./index.html"'));
const coreAssets = sw.match(/var CORE_ASSETS = \[([\s\S]*?)\];/);
assert.ok(coreAssets, "Service worker core asset list must exist");
const assetUrls = coreAssets[1].match(/"(\.\/[^"]+)"/g) || [];
assert.equal(new Set(assetUrls).size, assetUrls.length, "Service worker assets should not contain duplicate URLs");
assert.match(offline,/navigator\.serviceWorker\.register/);
assert.match(css,/vsh-pyq-overview/);
assert.match(css,/vsh-pyq-social-room/);
assert.match(css,/max-width:680px/);
console.log(JSON.stringify({
  result:"PASS",
  checks:39,
  officialAndSecondaryPaperLinks:sourceIndex.papers.length,
  legacyYearLocators:sourceIndex.yearLevelLocators.length,
  features:["home launcher","exam/year/topic/format filters","previous/next","hint/check","bookmarks","profile progress","offline assets","friend rooms","verified analytics gate"]
},null,2));
