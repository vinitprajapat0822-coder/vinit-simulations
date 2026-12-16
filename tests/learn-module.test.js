"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const taxonomy = readJson("data/jee-main/taxonomy/jee-main-2027-paper1.json");
const blueprint = readJson("data/jee-main/learn/learn-blueprint.json");
const lessonSchema = readJson("data/jee-main/learn/lesson.schema.json");
const labMap = readJson("data/jee-main/learn/chapter-lab-map.json");
const catalog = fs.readFileSync(path.join(root, "catalog.js"), "utf8");
const shell = fs.readFileSync(path.join(root, "components/premium-ui/vsh-app-shell.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const learnJs = fs.readFileSync(path.join(root, "vsh-learn.js"), "utf8");
const learnCss = fs.readFileSync(path.join(root, "vsh-learn.css"), "utf8");
function findCatalogObject(source, id) {
  const matchAt = source.indexOf('id: "' + id + '"');
  if (matchAt < 0) return null;
  const start = source.lastIndexOf("{", matchAt);
  if (start < 0) return null;
  let depth = 0, quote = null, escaped = false;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === String.fromCharCode(92)) { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === String.fromCharCode(34) || ch === String.fromCharCode(39)) { quote = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return source.slice(start, i + 1); }
  }
  return null;
}
assert.equal(blueprint.syllabusVersion, "JEE Main 2027");
assert.equal(blueprint.delivery.architecture, "static-first");
assert.equal(blueprint.lessonRecordSchema, "data/jee-main/learn/lesson.schema.json");
assert.equal(lessonSchema.$schema, "https://json-schema.org/draft/2020-12/schema");
for (const key of ["schemaVersion","id","syllabusVersion","taxonomyRef","title","language","status","learningObjectives","prerequisites","sections","review"]) assert.ok(lessonSchema.required.includes(key), "Missing lesson record field: " + key);
assert.equal(lessonSchema.properties.sections.items.properties.sectionId.enum.length, 12);
assert.equal(blueprint.contentGovernance.publicationGate.length, 8);
assert.equal(blueprint.learnerFlow.length, 10, "Learning path must have ten ordered stages");
assert.equal(blueprint.lessonSections.length, 12, "Lesson template section count mismatch");
const requiredSections = ["learning-outcomes","prerequisites","intuition","definitions-assumptions","formula-bank","worked-examples","pyq-practice","common-mistakes","quick-revision","mastery-check"];
for (const id of requiredSections) assert.ok(blueprint.lessonSections.some(section => section.id === id && section.required), "Missing required lesson section: " + id);
const sectionOrders = blueprint.lessonSections.map(section => section.order);
assert.equal(new Set(sectionOrders).size, sectionOrders.length, "Lesson section order values must be unique");
assert.deepEqual(taxonomy.subjects.map(subject => subject.id), ["physics","chemistry","mathematics"]);
const expectedUnits = {physics:20,chemistry:20,mathematics:14};
const chapterIds = new Set();
for (const subject of taxonomy.subjects) {
  assert.equal(subject.chapters.length, expectedUnits[subject.id]);
  for (const chapter of subject.chapters) {
    assert.ok(chapter.topics.length > 0, "Chapter has no topics: " + chapter.id);
    assert.ok(!chapterIds.has(chapter.id), "Duplicate chapter ID: " + chapter.id);
    chapterIds.add(chapter.id);
    for (const topic of chapter.topics) {
      assert.ok(topic.subtopics.length > 0, "Topic has no subtopics: " + topic.id);
      for (const subtopic of topic.subtopics) assert.ok(subtopic.id.startsWith(topic.id + "-"));
    }
  }
}
for (const chapterId of Object.keys(labMap.chapters)) {
  assert.ok(chapterIds.has(chapterId), "Lab mapping references an unknown chapter: " + chapterId);
  for (const labId of labMap.chapters[chapterId]) {
    const record = findCatalogObject(catalog, labId);
    assert.ok(record, "Mapped simulation ID does not exist in catalog: " + labId);
    assert.match(record, /status:\s*"live"/, "Mapped simulation must be live: " + labId);
    assert.match(record, /url:\s*"[^"#][^"]*"/, "Mapped simulation must have a real URL: " + labId);
  }
}
assert.ok(learnJs.includes("global.VSHLearn = { render: render"), "Learn renderer must expose its public entry point");
assert.ok(learnJs.includes("Promise.all("), "Learning JSON assets must be loaded together");
assert.ok(learnJs.includes("renderError"), "Learning data load needs a visible error and retry path");
assert.ok(!learnJs.includes(".innerHTML"), "Learning data must be rendered through safe DOM text APIs");
assert.ok(shell.includes('window.VSHLearn.render(viewContent, { subject: key })'), "Physics/Chemistry workspaces must mount Learn");
assert.ok(shell.includes('window.VSHLearn.render(viewContent, { subject: "mathematics" })'), "Math workspace must mount Learn");
assert.ok(html.includes('href="vsh-learn.css?v=1"'), "Learn CSS must be loaded");
assert.ok(html.includes('src="vsh-learn.js?v=1"'), "Learn runtime must load before app shell");
assert.match(learnCss, /@media\(max-width:760px\)/, "Learn layout requires a mobile breakpoint");
assert.match(learnCss, /prefers-reduced-motion:reduce/, "Learn layout must respect reduced motion");

const pilotLessonPath = "data/jee-main/learn/lessons/physics/physics-kinematics/physics-kinematics-linear-motion/physics-kinematics-linear-motion-position-displacement-speed-velocity.json";
const pilotLesson = readJson(pilotLessonPath);
const pilotPhysics = taxonomy.subjects.find(subject => subject.id === "physics");
const pilotChapter = pilotPhysics.chapters.find(chapter => chapter.id === pilotLesson.taxonomyRef.chapterId);
const pilotTopic = pilotChapter.topics.find(topic => topic.id === pilotLesson.taxonomyRef.topicId);
assert.ok(pilotTopic.subtopics.some(subtopic => subtopic.id === pilotLesson.taxonomyRef.subtopicId), "Draft lesson must map to a real taxonomy subtopic");
assert.equal(pilotLesson.status, "draft", "Pilot lesson must not be auto-published");
assert.equal(blueprint.limits.currentAuthoredLessons, 1);
assert.equal(blueprint.limits.currentDraftLessons, 1);
assert.equal(blueprint.limits.currentPublishedLessons, 0);
assert.deepEqual(pilotLesson.sections.map(section => section.sectionId), blueprint.lessonSections.map(section => section.id));
assert.ok(pilotLesson.sections.every(section => section.status === "draft" && section.blocks.length > 0), "Every pilot section must contain draft content");
assert.equal(pilotLesson.review.syllabusChecked, false);
assert.equal(pilotLesson.review.calculationChecked, false);
assert.equal(pilotLesson.review.answerKeyChecked, false);
assert.equal(pilotLesson.review.reviewer, null, "Do not invent an academic reviewer");
assert.ok(pilotLesson.sections.every(section => lessonSchema.properties.sections.items.properties.sectionId.enum.includes(section.sectionId)));
const requiredPilotSections = blueprint.lessonSections.filter(section => section.required).map(section => section.id);
for (const sectionId of requiredPilotSections) assert.ok(pilotLesson.sections.some(section => section.sectionId === sectionId && section.blocks.length > 0), "Required pilot section missing: " + sectionId);
const pilotFormulaBlocks = pilotLesson.sections.find(section => section.sectionId === "formula-bank").blocks;
assert.ok(pilotFormulaBlocks.length >= 4, "Pilot needs the core kinematics formula set");
for (const block of pilotFormulaBlocks) {
  assert.ok(block.content.latex && block.content.plainText, "Formula needs symbolic and plain-text forms");
  assert.ok(block.content.validityConditions.length > 0 && block.content.assumptions.length > 0 && block.content.units, "Formula needs conditions, assumptions and units");
}
const pilotExamples = pilotLesson.sections.find(section => section.sectionId === "worked-examples").blocks;
assert.ok(pilotExamples.length >= 2, "Pilot needs more than one worked example");
for (const block of pilotExamples) assert.ok(block.content.problem && block.content.stepwiseSolution.length > 0 && block.content.finalAnswer && block.content.unitCheck, "Worked example must include method steps, final answer and unit check");
const pilotVisualRefs = pilotLesson.sections.find(section => section.sectionId === "visual-learning").blocks;
for (const block of pilotVisualRefs) {
  assert.ok(labMap.chapters[pilotLesson.taxonomyRef.chapterId].includes(block.content.catalogId), "Pilot simulation must be in the official chapter crosswalk");
  assert.ok(findCatalogObject(catalog, block.content.catalogId), "Pilot simulation ID must exist in CATALOG");
}
const pilotPyqSection = pilotLesson.sections.find(section => section.sectionId === "pyq-practice");
const pilotPyqState = pilotPyqSection.blocks[0].content;
assert.equal(pilotPyqState.recordState, "no-verified-canonical-questions");
assert.deepEqual(pilotPyqState.verifiedQuestionIds, [], "Do not fabricate or imply unverified PYQ IDs");
assert.match(pilotPyqState.note, /verified canonical PYQ IDs.*not linked|PYQ label nahi kiya/i);
assert.match(learnJs, /Verified content pending/, "Learn screen must not imply draft material is published");

console.log(JSON.stringify({result:"PASS",subjectUnits:expectedUnits,totalChapters:chapterIds.size,learnerFlowSteps:blueprint.learnerFlow.length,lessonSections:blueprint.lessonSections.length,mappedChapters:Object.keys(labMap.chapters).length,mappedLiveLabs:Object.values(labMap.chapters).reduce((n,ids)=>n+ids.length,0)},null,2));
