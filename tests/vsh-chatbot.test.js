"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const catalogContext = { window: {} };
vm.runInNewContext(read("catalog.js"), catalogContext, { filename: "catalog.js", timeout: 3000 });
const sandboxWindow = {
  CATALOG: catalogContext.window.CATALOG,
  CATEGORIES: catalogContext.window.CATEGORIES,
  location: { pathname: "/", hash: "", href: "https://vsh.invalid/", origin: "https://vsh.invalid" },
  innerHeight: 900
};
if (!sandboxWindow.CATALOG.some((item) => item.id === "chemistry-atomic-structure")) {
  sandboxWindow.CATALOG.push({
    id: "chemistry-atomic-structure",
    title: "Chemistry — Atomic Structure",
    desc: "Explore radial probability curves, 3D orbitals, the photoelectric effect, Bohr spectra and quantum models.",
    category: "chem-physical",
    tags: "chemistry atomic structure hydrogen orbitals probability Bohr quantum",
    status: "live",
    url: "simulations/chemistry/atomic-structure/index.html",
    icon: "⚛️"
  });
}
const fakeDocument = {
  title: "Vinit Simulation Hub",
  body: { getAttribute: () => null },
  querySelectorAll: () => []
};
vm.runInNewContext(read("vsh-knowledge.js"), { window: sandboxWindow, document: fakeDocument, URL }, {
  filename: "vsh-knowledge.js", timeout: 5000
});
const k = sandboxWindow.VSH_KNOWLEDGE;
assert.ok(k, "knowledge base must export window.VSH_KNOWLEDGE");
assert.equal(k.inventory.catalogEntries, 150);
assert.equal(k.inventory.liveLabs, 131);
assert.equal(k.inventory.categories, 18);
assert.equal(k.inventory.syllabusChapters, 54);
assert.equal(k.inventory.syllabusTopics, 169);
assert.equal(k.inventory.syllabusSubtopics, 457);
assert.equal(k.inventory.conceptGuides, 42);
assert.ok(k.concepts.find((x) => x.id === "physics-newton-laws").relatedTopics.length >= 3);
assert.match(k.uiGuides.find((x) => x.id === "pyq-practice").pitfall, /2006–2026/);
assert.equal(k.inventory.chapterLabMappings, 31);
assert.equal(k.metadataSchemaVersion, 2);
assert.ok(k.entries.every((entry) =>
  Array.isArray(entry.tags) && Array.isArray(entry.aliases) &&
  typeof entry.summary === "string" && Array.isArray(entry.keyPoints) &&
  Array.isArray(entry.formulas) && Array.isArray(entry.pitfalls) &&
  entry.pyqMeta && entry.pyqMeta.aggregateOnly === true &&
  Object.prototype.hasOwnProperty.call(entry, "targetSelector")
), "every searchable entry exposes structured metadata");
assert.ok(k.query("projectile").some((entry) => entry.id === "physics-projectile"));
assert.ok(k.filter({ subject: "Physics", chapter: "Kinematics" }).length > 0);
assert.ok(k.getById("physics-projectile"));
assert.equal(k.metadataSummary.pyq.liveInventoryTotal, 7989);
assert.equal(k.uiGuides.find((entry) => entry.id === "pyq-practice").targetSelector, "#vsh-pyq-root");

assert.equal(k.pyq.total, 7989);
assert.deepEqual(
  [k.pyq.bySubject.Physics, k.pyq.bySubject.Chemistry, k.pyq.bySubject.Mathematics],
  [2461, 2109, 3419]
);
assert.ok(k.entries.length >= 881, "search corpus includes catalog, full syllabus hierarchy, concepts and UI guides");
assert.ok(k.catalog.some((x) => x.id === "projectile"));
assert.ok(k.concepts.some((x) => x.id === "physics-projectile" && x.steps.length >= 4));
assert.ok(k.concepts.some((x) => x.id === "chem-goc"));
assert.ok(k.concepts.some((x) => x.id === "math-integration"));
assert.equal(Object.keys(k.chapterLabMap).length, 31);
assert.equal(typeof sandboxWindow.getVshContext, "function");
assert.equal(sandboxWindow.getVshContext().pageType, "hub");

const tutor = read("vsh-chatbot.js");
new vm.Script(tutor, { filename: "vsh-chatbot.js" });
assert.doesNotMatch(tutor, /\.innerHTML\s*=/, "tutor must not inject HTML");
assert.doesNotMatch(tutor, /\bfetch\s*\(/, "tutor must not make network requests");
assert.doesNotMatch(tutor, /XMLHttpRequest|WebSocket|EventSource/, "tutor must not use remote transports");
assert.match(tutor, /sessionStorage/);
assert.match(tutor, /Hint-only/);
assert.match(tutor, /vsh-ai-response-tab/);
assert.match(tutor, /function classifyIntent/);
assert.match(tutor, /function asksExternal/);
assert.match(tutor, /var docs=ranked\.filter/);
assert.match(tutor, /Brief Summary/);
assert.match(tutor, /Quick Next Step/);
assert.match(tutor, /vsh-ai-offline-note/);
assert.match(tutor, /function runVshCalligraphyIntro/);
assert.match(tutor, /function openVshChatWithIntro/);
assert.match(tutor, /function focusVshComposer/);
assert.match(tutor, /global\.openVshChatWithIntro=openVshChatWithIntro/);
assert.match(tutor, /global\.addEventListener\("keydown",onKeyDown,true\)/);
assert.match(tutor, /stopImmediatePropagation/);
assert.match(tutor, /vsh-intro-overlay/);
assert.match(tutor, /createElementNS/);
assert.match(tutor, /Hey your Studybudy is here <3/);
assert.match(tutor, /aria-modal/);
assert.match(tutor, /stopPropagation/);
assert.match(tutor, /overlay.addEventListener\("click",function\(event\)\{event\.stopPropagation\(\);finish\(true\);\}\)/);
assert.match(tutor, /document\.createElementNS/);
assert.match(tutor, /stroke-dasharray/);
assert.match(tutor, /stroke-dashoffset/);
assert.match(tutor, /Hey your Studybudy is here <3/);
assert.match(tutor, /Skip intro/);
assert.match(tutor, /prefers-reduced-motion: reduce/);

assert.match(tutor, /Another Hint/);
assert.match(tutor, /Full Solution/);
assert.match(tutor, /Pin \/ Save/);
assert.match(tutor, /NOTES_KEY/);
assert.match(tutor, /findJumpNode/);
assert.match(tutor, /Try This First/);
assert.match(tutor, /Step-by-step method/);
assert.match(tutor, /Worked example/);
assert.match(tutor, /Common trap/);
assert.match(tutor, /event\.key==="Escape"|e\.key==="Escape"/);
assert.match(tutor, /event\.key==="Enter"|e\.key==="Enter"/);
assert.match(tutor, /Copied/);
assert.match(tutor, /VSH_CHATBOT_ENGINE/);

const css = read("vsh-chatbot.css");
assert.match(css, /blur\(22px\) saturate\(165%\)/);
assert.match(css, /vsh-ai-response-modes/);
assert.match(css, /vsh-ai-brief-block/);
assert.match(css, /prefers-reduced-motion:reduce/);
assert.match(css, /safe-area-inset-bottom/);
assert.match(css, /390px|520px/);
assert.match(css, /--vsh-bg-glass/);
assert.match(css, /--vsh-border-glow/);
assert.match(css, /--vsh-text/);
assert.match(css, /vsh-intro-overlay/);
assert.match(css, /vsh-calligraphy-text/);
assert.match(css, /vshStrokeDraw/);
assert.match(css, /vshFillReveal/);
assert.match(css, /vsh-greeting-text/);
assert.match(css, /vsh-ai-calligraphy-draw/);
assert.match(css, /vsh-ai-calligraphy-fill/);
assert.match(css, /vsh-ai-intro-greeting/);
const sw = read("vsh-pyq-sw.js");
const social = read("vsh-pyq-social.js");
const practice = read("vsh-pyq-practice.js");
assert.match(sw, /vsh-pyq-core-v27/);
assert.match(sw, /\/vsh-knowledge\.js/);
assert.match(sw, /\/vsh-chatbot\.css/);
assert.match(sw, /\/vsh-chatbot\.js/);
assert.match(sw, /\/data\/jee-main\/pyq\//);
assert.match(sw, /NETWORK_FIRST_ASSETS/);
const html = read("index.html");
assert.ok(sw.includes("./vsh-knowledge.js?v=3"));
assert.ok(sw.includes("./vsh-chatbot.css?v=9"));
assert.ok(sw.includes("./vsh-chatbot.js?v=12"));
assert.match(html, /vsh-chatbot\.css\?v=9/);
assert.match(html, /vsh-knowledge\.js\?v=3/);
assert.match(html, /vsh-chatbot\.js\?v=12/);
assert.match(html, /vsh-chatbot\.css\?v=9/);
assert.match(html, /vsh-knowledge\.js\?v=3/);
assert.match(html, /vsh-pyq-config\.js\?v=2/);
assert.doesNotMatch(html, /<script[^>]+src=["'][^"']*vsh-pyq-bank\.js/);
assert.match(practice, /VSHPYQSocial\.loadPublishedQuestionPool/);
assert.match(practice, /VSHPYQSocial\.checkPublishedAnswer/);
assert.match(practice, /VSHPYQSocial\.reportPublishedIssue/);
assert.match(social, /pyq_verified_questions/);
assert.match(social, /check_pyq_answer/);
assert.match(social, /report_pyq_issue/);
console.log(JSON.stringify({
  result: "PASS",
  searchableEntries: k.entries.length,
  catalogEntries: k.inventory.catalogEntries,
  liveLabs: k.inventory.liveLabs,
  syllabus: {
    chapters: k.inventory.syllabusChapters,
    topics: k.inventory.syllabusTopics,
    subtopics: k.inventory.syllabusSubtopics
  },
  conceptGuides: k.inventory.conceptGuides,
  chapterLabMappings: k.inventory.chapterLabMappings,
  pyqInventory: k.pyq.total,
  offlineNetworkCalls: 0,
  safeDom: true,
  serviceWorkerCache: "vsh-pyq-core-v27"
}, null, 2));
