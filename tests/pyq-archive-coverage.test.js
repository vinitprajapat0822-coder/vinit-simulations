"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const manifest = readJson("data/jee-main/pyq/archive-manifest-2006-2026.json");
const questionSchema = readJson("data/jee-main/schema/question.schema.json");
const sourceRegister = fs.readFileSync(path.join(root, "docs/PYQ_SOURCE_REGISTER.md"), "utf8");
const archiveDoc = fs.readFileSync(path.join(root, "docs/PYQ_ARCHIVE_2006_2026.md"), "utf8");

assert.equal(manifest.schemaVersion, "1.0.0");
assert.equal(manifest.scope.fromYear, 2006);
assert.equal(manifest.scope.toYear, 2026);
assert.equal(manifest.scope.yearCount, 21);
assert.deepEqual(manifest.scope.subjectIds, ["physics", "chemistry", "mathematics"]);

const sourceIds = new Set(manifest.sourceRegistry.map((source) => source.id));
assert.equal(sourceIds.size, manifest.sourceRegistry.length, "Duplicate source IDs");
for (const source of manifest.sourceRegistry) {
  assert.ok(source.url.startsWith("https://"), "Source must use HTTPS: " + source.id);
  assert.ok(source.publisher && source.use, "Source provenance incomplete: " + source.id);
}
assert.ok(sourceIds.has("nta-documents-index"));
assert.ok(sourceIds.has("nta-2026-question-papers"));
assert.ok(sourceIds.has("aieee-2012-archive-index"));

const byYear = new Map();
for (const entry of manifest.yearCoverage) {
  assert.ok(!byYear.has(entry.year), "Duplicate year inventory: " + entry.year);
  byYear.set(entry.year, entry);
  assert.deepEqual(entry.expectedSubjectIds, ["physics", "chemistry", "mathematics"]);
  assert.ok(entry.sourceIds.length > 0, "Year needs at least one discovery source: " + entry.year);
  for (const sourceId of entry.sourceIds) assert.ok(sourceIds.has(sourceId), "Unknown source " + sourceId + " for " + entry.year);
  assert.equal(entry.questionCompleteness, "not-verified", "Do not falsely mark year complete");
  assert.equal(entry.answerKeyCompleteness, "not-verified");
  assert.equal(entry.topicMappingCompleteness, "not-imported");
  assert.equal(entry.rightsStatus, "metadata-link-only-until-rights-verified");
  assert.equal(entry.canonicalQuestionRecordsImported, 0, "Inventory must not claim unseen records");
}
assert.equal(byYear.size, 21);
for (let year = 2006; year <= 2026; year++) assert.ok(byYear.has(year), "Missing year: " + year);
for (let year = 2006; year <= 2012; year++) assert.equal(byYear.get(year).examId, "aieee", "Historical AIEEE identity lost: " + year);
for (let year = 2013; year <= 2026; year++) assert.equal(byYear.get(year).examId, "jee-main", "JEE Main identity mismatch: " + year);
assert.equal(byYear.get(2026).locatorStatus, "official-paper-index-found");
assert.equal(manifest.legacyBankSnapshot.legacyRecords, 25);
assert.equal(manifest.legacyBankSnapshot.chemistryRecords, 0);
assert.equal(manifest.legacyBankSnapshot.mathematicsRecords, 0);
assert.ok(manifest.publicationRules.some((rule) => /historical-only/.test(rule)));

assert.ok(questionSchema.properties.additionalTopicMappings, "Multi-topic questions need secondary topic mappings");
assert.ok(questionSchema.properties.additionalTopicMappings.items.required.includes("subtopicId"));
assert.match(sourceRegister, /2006–2012/);
assert.match(sourceRegister, /2006–2026/);
assert.match(archiveDoc, /not an all-question corpus/i);
console.log(JSON.stringify({
  result: "PASS",
  yearsInventoried: byYear.size,
  yearRange: "2006–2026",
  identity: { aieee: "2006–2012", jeeMain: "2013–2026" },
  yearsMarkedComplete: 0,
  canonicalQuestionsImportedByThisInventory: 0,
  legacyBank: manifest.legacyBankSnapshot.legacyRecords
}, null, 2));
