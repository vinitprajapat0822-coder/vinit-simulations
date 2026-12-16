"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const roadmap = fs.readFileSync(path.join(root, "docs/VSH_EXECUTION_ROADMAP_2027.md"), "utf8");
const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");

const requiredMilestones = [
  "M0 — Stabilise and protect the release",
  "M1 — Independently review the Kinematics pilot",
  "M2 — Complete the Kinematics pilot slice",
  "M3 — Expand Learn across the JEE Main 2027 taxonomy",
  "M4 — Build the verified historical PYQ archive",
  "M5 — Create the dedicated Mathematics simulation catalogue",
  "M6 — Complete planned Chemistry catalogue entries",
  "M7 — Physical-device and accessibility qualification",
  "M8 — Licensing and public release declaration"
];

for (const heading of requiredMilestones) {
  assert.ok(roadmap.includes(heading), "Missing roadmap milestone: " + heading);
}

for (const evidence of [
  "54 units",
  "169 topics",
  "457 subtopics",
  "130 live entries",
  "18 chemistry entries marked coming soon",
  "42 inventory rows",
  "has six subtopics",
  "zero published/verified lesson records",
  "Production Smoke #587",
  "Quality Gate #941",
  "Pages deployment #1592",
  "issue #20",
  "#21 — Learn M1",
  "LEARN_MODULE_ARCHITECTURE.md",
  "PYQ_ARCHIVE_2006_2026.md",
  "PYQ_DATA_CONTRACT.md",
  "JEE Main 2027 Syllabus — official PDF"
]) {
  assert.ok(roadmap.includes(evidence), "Missing required fact or evidence reference: " + evidence);
}

assert.ok(roadmap.includes("```mermaid"), "Roadmap must include a dependency chart");
assert.ok(roadmap.includes("## 4. Standard implementation workflow"), "Standard PR workflow is missing");
assert.ok(roadmap.includes("## 5. Standard short status report"), "Short status report template is missing");
assert.ok(roadmap.includes("currently unassigned"), "Unassigned owners must remain explicit");
assert.ok(roadmap.includes("No target completion date"), "Do not invent a delivery date");
assert.ok(roadmap.includes("**Current next action:**"), "Roadmap must name its next action");

assert.ok(readme.includes("[VSH 2027 gated delivery plan](docs/VSH_EXECUTION_ROADMAP_2027.md)"),
  "README must link to the execution roadmap");

console.log(JSON.stringify({
  result: "PASS",
  milestones: requiredMilestones.length,
  dependencyChart: true,
  shortReportTemplate: true,
  roadmapLinkedFromReadme: true
}, null, 2));
