"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const json = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const manifest = json("data/jee-main/pyq/archive-manifest-2006-2026.json");
const schema = json("data/jee-main/schema/question.schema.json");
const syllabus = json("data/jee-main/analytics/syllabus-edition-2027.json");
const sourceRegister = fs.readFileSync(path.join(root, "docs/PYQ_SOURCE_REGISTER.md"), "utf8");
const archiveDoc = fs.readFileSync(path.join(root, "docs/PYQ_ARCHIVE_2006_2026.md"), "utf8");

assert.equal(manifest.schemaVersion, "2.0.0");
assert.equal(manifest.scope.fromYear, 2006);
assert.equal(manifest.scope.toYear, 2026);
assert.equal(manifest.scope.yearCount, 21);
assert.deepEqual(manifest.scope.coverageTracks, ["iit-jee", "aieee", "jee-main", "jee-advanced"]);
assert.deepEqual(manifest.scope.subjectIds, ["physics", "chemistry", "mathematics"]);

const tracks = new Map(manifest.examTracks.map((track) => [track.examId, track]));
assert.equal(tracks.size, 4, "All four historical engineering entrance tracks must exist");
for (const id of ["iit-jee", "aieee", "jee-main", "jee-advanced"]) assert.ok(tracks.has(id));
assert.equal(tracks.get("iit-jee").fromYear, 2006);
assert.equal(tracks.get("iit-jee").toYear, 2012);
assert.equal(tracks.get("aieee").fromYear, 2006);
assert.equal(tracks.get("aieee").toYear, 2012);
assert.equal(tracks.get("jee-main").fromYear, 2013);
assert.equal(tracks.get("jee-main").toYear, 2026);
assert.equal(tracks.get("jee-advanced").fromYear, 2013);
assert.equal(tracks.get("jee-advanced").toYear, 2026);
assert.equal(tracks.get("jee-main").organizerHistory[0].organizer, "CBSE");
assert.equal(tracks.get("jee-main").organizerHistory[1].organizer, "NTA");
assert.ok(tracks.get("jee-advanced").papers.includes("Paper 1"));
assert.ok(tracks.get("jee-advanced").papers.includes("Paper 2"));

const sourceIds = new Set(manifest.sourceRegistry.map((source) => source.id));
assert.equal(sourceIds.size, manifest.sourceRegistry.length, "Duplicate source IDs");
for (const source of manifest.sourceRegistry) {
  assert.ok(source.url.startsWith("https://"), "Source must use HTTPS: " + source.id);
  assert.ok(source.publisher && source.use, "Source provenance incomplete: " + source.id);
}
const expectedRows = 7 + 7 + 14 + 14;
assert.equal(manifest.yearCoverage.length, expectedRows, "Expected an inventory row for each exam/year combination");
const seen = new Set();
for (const row of manifest.yearCoverage) {
  const key = row.examId + ":" + row.year;
  assert.ok(!seen.has(key), "Duplicate coverage row: " + key);
  seen.add(key);
  assert.ok(tracks.has(row.examId), "Unknown exam track " + row.examId);
  const track = tracks.get(row.examId);
  assert.ok(row.year >= track.fromYear && row.year <= track.toYear);
  assert.ok(row.sourceIds.length > 0, "Year needs at least one discovery source: " + key);
  for (const sourceId of row.sourceIds) assert.ok(sourceIds.has(sourceId), "Unknown source " + sourceId + " for " + key);
  assert.equal(row.completeness, "not-verified", "Never falsely mark an exam/year complete");
  assert.equal(row.questionRecordsImported, 0, "Inventory must not claim unseen canonical records");
  assert.equal(row.officialFinalKeyCoverage, "not-verified");
  assert.equal(row.topicMappingCoverage, "not-imported");
  assert.equal(row.contentRights, "source-specific-review-required");
}
assert.equal(seen.size, expectedRows);
for (let y=2006;y<=2012;y++) {
  assert.ok(seen.has("iit-jee:"+y));
  assert.ok(seen.has("aieee:"+y));
}
for (let y=2013;y<=2026;y++) {
  assert.ok(seen.has("jee-main:"+y));
  assert.ok(seen.has("jee-advanced:"+y));
}
assert.equal(manifest.legacyBankSnapshot.totalLegacyRecords, 25);
assert.deepEqual(manifest.legacyBankSnapshot.subjectCounts,{physics:25,chemistry:0,mathematics:0});
assert.equal(manifest.legacyBankSnapshot.byYear[2024],3);
assert.equal(manifest.legacyBankSnapshot.byYear[2025],7);
assert.equal(manifest.legacyBankSnapshot.byYear[2026],15);

assert.ok(schema.properties.appearances, "Deduplicated questions need an appearances[] list");
assert.ok(schema.properties.appearances.items.required.includes("examId"));
assert.ok(schema.properties.appearances.items.required.includes("year"));
assert.ok(schema.properties.appearances.items.required.includes("questionNumber"));
assert.ok(schema.properties.exam.properties.examId.enum.includes("iit-jee"));
assert.ok(schema.properties.exam.properties.examId.enum.includes("jee-advanced"));
assert.ok(schema.properties.additionalTopicMappings);

assert.equal(syllabus.main2027.paper1Units.total,54);
assert.equal(syllabus.advanced2027.status,"official-syllabus-page-not-yet-published-as-checked");
assert.equal(syllabus.trendAnalytics.status,"insufficient-complete-question-data");
assert.equal(syllabus.prediction.status,"not-generated");

assert.match(sourceRegister,/AIEEE/);
assert.match(sourceRegister,/IIT-JEE/);
assert.match(sourceRegister,/JEE Advanced/);
assert.match(sourceRegister,/NTA's published copyright policy/i);
assert.match(archiveDoc,/Four distinct exam tracks/i);
console.log(JSON.stringify({
  result:"PASS",
  examTracks:tracks.size,
  inventoryRows:manifest.yearCoverage.length,
  yearRange:"2006–2026",
  yearsMarkedComplete:0,
  canonicalQuestionsImported:0,
  legacyStarterQuestions:25,
  advanced2027Syllabus:syllabus.advanced2027.status
},null,2));
