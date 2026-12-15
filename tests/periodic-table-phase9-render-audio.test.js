'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const studio=path.join(root,'simulations/chemistry/periodic-table');
const read=(name)=>fs.readFileSync(path.join(studio,name),'utf8');
const quality=read('scientific-scene-quality.js');
const audio=read('scientific-audio-engine.js');
const molecular=read('molecular-studio.js');
const solid=read('solid-state-studio.js');
const molecularHtml=read('molecular-studio.html');
const solidHtml=read('solid-state-studio.html');
const sw=fs.readFileSync(path.join(root,'vsh-pyq-sw.js'),'utf8');
const browserSmoke=fs.readFileSync(path.join(root,'tests/periodic-table-phase6-browser-smoke.test.js'),'utf8');
const workflow=fs.readFileSync(path.join(root,'.github/workflows/quality-gate.yml'),'utf8');

// Adaptive physically based rendering profiles: desktop detail, mobile DPR and battery limits.
assert.match(quality,/resolveVisualProfile/);
assert.match(quality,/pointer:\s*coarse/);
assert.match(quality,/applyStudioSceneProfile/);
assert.match(quality,/updateStudioLighting/);
assert.match(quality,/maxPixelRatio/);
assert.match(quality,/particleBudget/);
assert.match(quality,/MeshPhysicalMaterial/);
assert.match(quality,/clearcoat/);
assert.match(quality,/RoomEnvironment/);
assert.match(quality,/PMREMGenerator/);
assert.match(quality,/AgXToneMapping/);
assert.match(quality,/PCFSoftShadowMap/);
assert.match(quality,/createStudioEnvironment/);
assert.match(quality,/addStudioLighting/);

// A shared Web Audio graph supplies multiple harmonics, filtering, dynamics and optional HRTF.
assert.match(audio,/class ScientificSonifier/);
assert.match(audio,/AudioContext/);
assert.match(audio,/createDynamicsCompressor/);
assert.match(audio,/createBiquadFilter/);
assert.match(audio,/createPanner/);
assert.match(audio,/panningModel = this\.spatial \? "HRTF"/);
assert.match(audio,/createOscillator/);
assert.match(audio,/mapWavenumberToAudiblePitch/);
assert.match(audio,/mapWavelengthToAudiblePitch/);
assert.match(audio,/not an acoustic recording|synthetic/i);

// Both studios use the same rendering/audio modules and expose accessible controls.
for(const [name,js,html] of [
 ['Molecular',molecular,molecularHtml],['Solid-State',solid,solidHtml]
]){
 assert.match(js,/scientific-scene-quality\.js\?v=1/);
 assert.match(js,/scientific-audio-engine\.js\?v=1/);
 assert.match(js,/resolveVisualProfile/);
 assert.match(js,/configureStudioRenderer/);
 assert.match(js,/createStudioEnvironment|environmentHandle/);
 assert.match(js,/applyStudioSceneProfile/);
 assert.match(js,/ScientificSonifier/);
 assert.match(js,/setSpatial|setSpatial\(/);
 assert.match(html,/id="visual-quality"/);
 assert.match(html,/id="quality-status"/);
 assert.match(html,/id="audio-spatial"/);
 assert.match(html,/id="audio-volume"/);
 assert.match(html,/value="high"/);
 assert.match(html,/value="battery"/);
 assert.match(html,/synthetic|not a recording/i);
}
assert.match(molecular,/makeAtomMaterial/);
assert.match(molecular,/makeBondMaterial/);
assert.match(molecular,/createStage/);
assert.match(solid,/makeDensityMaterial/);
assert.match(solid,/InstancedMesh/);
assert.match(solid,/HRTF spatialisation|HRTF/);
assert.match(solid,/addStudioLighting, applyStudioSceneProfile/);
assert.match(solid,/new ResizeObserver\(resize\)/);

// The original Canvas fallback, visibility cleanup and reduced-motion controls remain present.
assert.match(molecular,/startCanvasFallback/);
assert.match(molecular,/prefers-reduced-motion/);
assert.match(molecular,/pagehide/);
assert.match(solid,/CANVAS 2D/);
assert.match(solid,/function fallback/);
assert.match(solid,/prefers-reduced-motion/);
assert.match(solid,/visibilitychange/);
assert.match(solid,/function cleanup/);

// New render/audio assets are versioned and available to the offline cache.
assert.match(sw,/CACHE_NAME = "vsh-pyq-core-v40"/);
for(const asset of [
 'molecular-studio.js?v=2','solid-state-studio.js?v=2',
 'scientific-scene-quality.js?v=1','scientific-audio-engine.js?v=1'
])assert.ok(sw.includes(asset),'missing offline Phase 9 asset '+asset);
assert.match(browserSmoke,/HIGH FIDELITY/);
assert.match(browserSmoke,/audio-spatial/);
assert.match(browserSmoke,/phase9/);
assert.match(workflow,/Validate Periodic Table Phase 9 rendering and audio contracts/);

// No external rendering framework has been introduced; these remain Three.js ES modules.
assert.match(molecularHtml,/three@0\.187\.0/);
assert.match(solidHtml,/three@0\.187\.0/);
assert.match(quality,/import \{ RoomEnvironment \} from "three\/addons\/environments\/RoomEnvironment\.js"/);
assert.doesNotMatch(molecular,/innerHTML\s*=/);
assert.doesNotMatch(solid,/innerHTML\s*=/);

console.log(JSON.stringify({
 result:'PASS',
 adaptiveProfiles:['auto','high','battery'],
 rendering:'Three.js 0.187.0 · PBR · PMREM environment · adaptive DPR',
 audio:'shared Web Audio · multi-partial synthesis · optional HRTF',
 realRecording:false,
 noWebGLFallback:'preserved',
 serviceWorkerCache:'vsh-pyq-core-v40'
},null,2));
