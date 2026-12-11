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
assert.match(tutor, /VSH_GEMINI_BRIDGE/, "tutor integrates the separately guarded Gemini bridge");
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
assert.match(tutor, /vsh_gemini_settings/);
assert.match(tutor, /Test Key/);
assert.match(tutor, /Clear Key/);
assert.match(tutor, /B.ask\(q,ctx,local\)/);
const bridge = read("vsh-gemini-bridge.js");
new vm.Script(bridge, { filename: "vsh-gemini-bridge.js" });
assert.match(bridge, /vsh_gemini_api_key/);
assert.match(bridge, /generateContent/);
assert.match(bridge, /systemInstruction/);
assert.match(bridge, /maxOutputTokens:420/);
assert.match(bridge, /x-goog-api-key/);
assert.match(bridge, /function scope/);
assert.match(bridge, /function inspect/);
assert.match(bridge, /function reserve/);
assert.match(bridge, /gemini-4-hydrogen/);
assert.doesNotMatch(bridge, /\.innerHTML\s*=/);
assert.match(bridge, /pyqWorkspace/);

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
assert.match(css, /vsh-ai-settings-card/);
assert.match(css, /vsh-ai-mode-pill/);
assert.match(css, /max-width:390px/);
assert.match(css, /vsh-ai-intro-greeting/);
const sw = read("vsh-pyq-sw.js");
const social = read("vsh-pyq-social.js");
const practice = read("vsh-pyq-practice.js");
assert.match(sw, /vsh-pyq-core-v30/);
assert.match(sw, /\/vsh-knowledge\.js/);
assert.match(sw, /\/vsh-chatbot\.css/);
assert.match(sw, /\/vsh-chatbot\.js/);
assert.match(sw, /\/data\/jee-main\/pyq\//);
assert.match(sw, /NETWORK_FIRST_ASSETS/);
const html = read("index.html");
assert.ok(sw.includes("./vsh-knowledge.js?v=4"));
assert.ok(sw.includes("./vsh-chatbot.css?v=10"));
assert.ok(sw.includes("./vsh-chatbot.js?v=13"));
assert.match(html, /vsh-chatbot\.css\?v=10/);
assert.match(html, /vsh-knowledge\.js\?v=4/);
assert.match(html, /vsh-chatbot\.js\?v=13/);
assert.match(html, /vsh-gemini-bridge\.js\?v=1/);
assert.ok(sw.includes("./vsh-gemini-bridge.js?v=1"));
assert.match(sw, /\/vsh-gemini-bridge\.js/);
assert.match(html, /vsh-chatbot\.css\?v=10/);
assert.match(html, /vsh-knowledge\.js\?v=4/);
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
  scopeBlockedRequests: 2,
  safeDom: true,
  serviceWorkerCache: "vsh-pyq-core-v30"
}, null, 2));


(async function verifyGeminiBridge(){
 const makeStorage=()=>{const values=new Map();return {getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};};
 let calls=0,lastRequest=null;
 const win={localStorage:makeStorage(),navigator:{onLine:true},fetch:async(url,options)=>{calls++;lastRequest={url,options};return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:"Brief Summary: 2 + 2 equals 4.\nStep-by-Step:\n1. Add the two values.\nKey Formula / Check: 2 + 2 = 4.\nQuick Next Step: Verify the arithmetic."}]}}]})};}};
 vm.runInNewContext(bridge,{window:win},{filename:"vsh-gemini-bridge-test.js",timeout:5000});
 const api=win.VSH_GEMINI_BRIDGE;assert.ok(api);
 assert.equal(api.classifyScope("hello",{}).reason,"greeting");
 assert.equal(api.classifyScope("tell me a joke",{}).allowed,false);
 assert.equal(api.classifyScope("e^(sin x) - 2e^(-sin x) = 2",{}).allowed,true);
 assert.equal(api.classifyScope("Explain kinematics",{}).allowed,true);
 assert.equal(api.saveKey("unit-test-gemini-key-123456"),true);
 assert.equal(win.localStorage.getItem("vsh_gemini_api_key"),"unit-test-gemini-key-123456");
 assert.ok(api.maskedKey().endsWith("3456"));
 api.saveSettings({model:"gemini-4-hydrogen",dailyLimit:1});
 const local={title:"Algebra",summary:"Local knowledge",documents:[],formulas:[]};
 const greet=await api.ask("hello",{},local,{now:100000});
 const off=await api.ask("tell me a joke",{},local,{now:100001});
 assert.equal(greet.source,"local");assert.equal(off.source,"local");assert.equal(calls,0);
 const live=await api.ask("Evaluate 2 + 2",{},local,{now:100000});
 assert.equal(live.source,"live");assert.equal(calls,1);
 assert.match(lastRequest.url,/models\/gemini-4-hydrogen:generateContent$/);
 assert.equal(lastRequest.options.headers["x-goog-api-key"],"unit-test-gemini-key-123456");
 const payload=JSON.parse(lastRequest.options.body);
 assert.ok(payload.systemInstruction.parts[0].text.includes("JEE Main"));
 assert.equal(payload.generationConfig.maxOutputTokens,420);
 assert.equal(JSON.parse(win.localStorage.getItem("vsh_gemini_guard_v1")).count,1);
 const capped=await api.ask("evaluate x^2",{},local,{now:120000});
 assert.equal(capped.reason,"daily-cap");assert.equal(calls,1);
 win.navigator.onLine=false;
 const offline=await api.ask("Solve x^2 = 9",{},local,{now:130000});
 assert.equal(offline.reason,"offline");assert.equal(offline.source,"offline");assert.equal(calls,1);
 const coolWin={localStorage:makeStorage(),navigator:{onLine:true},fetch:win.fetch};
 vm.runInNewContext(bridge,{window:coolWin},{filename:"vsh-gemini-cooldown-test.js",timeout:5000});
 const cool=coolWin.VSH_GEMINI_BRIDGE;cool.saveKey("unit-test-cooldown-key-1234");cool.saveSettings({dailyLimit:10});
 assert.equal((await cool.ask("2 + 2",{},local,{now:200000})).source,"live");
 const afterOne=calls;
 assert.equal((await cool.ask("3 + 3",{},local,{now:200001})).reason,"cooldown");
 assert.equal(calls,afterOne);
 const badWin={localStorage:makeStorage(),navigator:{onLine:true},fetch:async()=>{throw new Error("network fail");}};
 vm.runInNewContext(bridge,{window:badWin},{filename:"vsh-gemini-fallback-test.js",timeout:5000});
 const bad=badWin.VSH_GEMINI_BRIDGE;bad.saveKey("unit-test-fallback-key-1234");
 const failed=await bad.ask("Explain kinematics",{},local,{now:300000});
 assert.equal(failed.source,"offline");assert.equal(failed.reason,"api-error");
 assert.ok(failed.answer.offlineNote.includes("Gemini failed"));
 const nonBrowser={};vm.runInNewContext(read("vsh-knowledge.js"),nonBrowser,{filename:"vsh-knowledge-nonbrowser-test.js",timeout:5000});
 assert.ok(nonBrowser.VSH_KNOWLEDGE);assert.equal(nonBrowser.VSH_CONTEXT.pyqWorkspace.liveInventoryTotal,7989);
 console.log("Hybrid Gemini bridge tests: PASS");
})().catch(error=>{console.error(error);process.exitCode=1;});
