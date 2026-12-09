"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const json = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const schema = json("data/jee-main/schema/question.schema.json");
const taxonomy = json("data/jee-main/taxonomy/jee-main-2027-paper1.json");
const patterns = json("data/jee-main/exam-patterns.json");
assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
assert.equal(schema.type, "object");
assert.equal(schema.additionalProperties, false);
for (const key of ["schemaVersion","id","exam","subjectId","chapterId","topicId","subtopicId","question","answer","contentMode","source","verification","status"]) assert.ok(schema.required.includes(key), "Missing canonical field: " + key);
assert.equal(schema.properties.answer.oneOf.length, 3, "Choice, numeric and matching answers must be supported");
assert.equal(schema.allOf.length, 3, "Rights modes must have conditional schema rules");
assert.ok(schema.allOf.some(x => x.if?.properties?.contentMode?.const === "metadata-link"), "Metadata-link mode needs its external-link-only guard");
assert.ok(schema.allOf.some(x => x.if?.properties?.contentMode?.const === "licensed-reproduction"), "Licensed copies must be rights-gated");
assert.ok(schema.allOf.some(x => x.if?.properties?.contentMode?.const === "vsh-authored"), "VSH-authored records must be identified");
assert.deepEqual(taxonomy.subjects.map(x => x.id), ["physics","chemistry","mathematics"]);
const expected = {physics:20, chemistry:20, mathematics:14};
const ids = new Set(); let units = 0, topics = 0, subtopics = 0;
for (const subject of taxonomy.subjects) {
  assert.equal(subject.chapters.length, expected[subject.id], subject.id + " unit count mismatch");
  for (const chapter of subject.chapters) {
    units++; assert.ok(chapter.id.startsWith(subject.id + "-")); assert.ok(chapter.name.trim());
    assert.ok(chapter.topics.length > 0, "Empty topic list: " + chapter.id);
    assert.ok(!ids.has(chapter.id), "Duplicate chapter ID: " + chapter.id); ids.add(chapter.id);
    for (const topic of chapter.topics) {
      topics++; assert.ok(topic.id.startsWith(chapter.id + "-")); assert.ok(topic.name.trim());
      assert.ok(topic.subtopics.length > 0, "Empty subtopic list: " + topic.id);
      assert.ok(!ids.has(topic.id), "Duplicate topic ID: " + topic.id); ids.add(topic.id);
      for (const sub of topic.subtopics) {
        subtopics++; assert.ok(sub.id.startsWith(topic.id + "-")); assert.ok(sub.name.trim());
        assert.ok(!ids.has(sub.id), "Duplicate subtopic ID: " + sub.id); ids.add(sub.id);
      }
    }
  }
}
assert.equal(units, 54, "Paper 1 must have 54 official units");
const chemistry = taxonomy.subjects.find(x => x.id === "chemistry");
assert.equal(chemistry.chapters.filter(x => x.section === "Physical Chemistry").length, 8);
assert.equal(chemistry.chapters.filter(x => x.section === "Inorganic Chemistry").length, 4);
assert.equal(chemistry.chapters.filter(x => x.section === "Organic Chemistry").length, 8);
const paper = patterns.paper1;
assert.equal(paper.totalQuestions, 75); assert.equal(paper.totalMarks, 300); assert.equal(paper.durationMinutes, 180);
assert.equal(paper.subjects.reduce((n,s) => n + s.sectionA.questions + s.sectionB.questions, 0), 75);
assert.equal(paper.subjects.reduce((n,s) => n + s.totalMarks, 0), 300);
for (const subject of paper.subjects) {
  assert.equal(subject.sectionA.questions, 20); assert.equal(subject.sectionB.questions, 5);
  assert.equal(subject.sectionA.negativeMarks, -1); assert.equal(subject.sectionB.negativeMarks, -1);
}
assert.equal(paper.unansweredMarks, 0);
assert.match(paper.scoringRule, /only to JEE Main 2027 Paper 1/i);
assert.ok(patterns.historicalIdentity.some(x => x.label === "AIEEE" && x.fromYear === 2002 && x.toYear === 2012));
assert.ok(patterns.historicalIdentity.some(x => x.label === "JEE Main" && x.fromYear === 2013));
const sourceRegister = fs.readFileSync(path.join(root, "docs/PYQ_SOURCE_REGISTER.md"), "utf8");
assert.match(sourceRegister, /do not copy|do not scrape/i);
assert.match(sourceRegister, /AIEEE/); assert.match(sourceRegister, /rights/i);
console.log(JSON.stringify({result:"PASS", syllabus:taxonomy.syllabusVersion, units, topics, subtopics, subjectUnits:expected, paper1:{questions:paper.totalQuestions,marks:paper.totalMarks,durationMinutes:paper.durationMinutes}}, null, 2));
