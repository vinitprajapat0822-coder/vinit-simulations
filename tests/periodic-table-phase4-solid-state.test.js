'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),data=path.join(root,'data/chemistry/periodic-table'),route=path.join(root,'simulations/chemistry/periodic-table');
const crystals=JSON.parse(fs.readFileSync(path.join(data,'crystal-structures.v1.json'),'utf8'));
const spectra=JSON.parse(fs.readFileSync(path.join(data,'atomic-spectral-lines.v1.json'),'utf8'));
const sources=JSON.parse(fs.readFileSync(path.join(data,'sources.v1.json'),'utf8'));
const html=fs.readFileSync(path.join(route,'solid-state-studio.html'),'utf8'),js=fs.readFileSync(path.join(route,'solid-state-studio.js'),'utf8');
const audioEngine=fs.readFileSync(path.join(route,'scientific-audio-engine.js'),'utf8');
const sceneQuality=fs.readFileSync(path.join(route,'scientific-scene-quality.js'),'utf8');
const index=fs.readFileSync(path.join(route,'index.html'),'utf8'),molecular=fs.readFileSync(path.join(route,'molecular-studio.html'),'utf8');
const sw=fs.readFileSync(path.join(root,'vsh-pyq-sw.js'),'utf8'),workflow=fs.readFileSync(path.join(root,'.github/workflows/quality-gate.yml'),'utf8');
assert.equal(crystals.schemaVersion,'1.0.0');assert.deepEqual(crystals.structures.map(x=>x.codId),['1000041','9008564','9008569','9000107']);
const sourceIds=new Set(sources.sources.map(x=>x.id));
for(const s of crystals.structures){assert.equal(s.cifUrl,'https://www.crystallography.net/cod/'+s.codId+'.cif');assert.ok(sourceIds.has(s.sourceId));assert.ok(s.spaceGroup.number>0);assert.ok([s.unitCell.a,s.unitCell.b,s.unitCell.c].every(Number.isFinite));assert.equal(s.atoms.reduce((n,a)=>n+a.fractional.length,0),s.sitesPerConventionalCell);s.atoms.forEach(a=>a.fractional.forEach(p=>assert.ok(p.length===3&&p.every(v=>Number.isFinite(v)&&v>=0&&v<1))));}
assert.deepEqual(crystals.structures.map(x=>x.spaceGroup.number),[225,227,186,216]);assert.equal(crystals.structures[2].unitCell.gamma,120);assert.match(crystals.dataPolicy,/not measured atomic radii, bond orders/i);
assert.deepEqual(spectra.species.map(x=>x.lines.length),[5,2]);for(const s of spectra.species){assert.ok(sourceIds.has(s.sourceId));assert.ok(s.sourceUrl.startsWith('https://physics.nist.gov/'));s.lines.forEach(l=>assert.ok(l.wavelengthNm>380&&l.wavelengthNm<700&&l.wavelengthMedium==='air'&&l.relativeIntensity>0));}
assert.equal(spectra.species[0].lines[0].wavelengthNm,388.9049);assert.equal(spectra.species[1].lines[0].relativeIntensity,1000);assert.match(spectra.sonification.note,/not physical photon frequency/i);
for(const id of ['scene-root','fallback-canvas','render-status','structure-select','orbital-select','spectrum-select','info-title','source-link','line-list','audio-play','audio-pause','audio-stop','audio-mute','audio-volume','audio-status'])assert.ok(html.includes('id="'+id+'"'));
assert.match(html,/three@0\.187\.0/);assert.match(html,/solid-state-studio\.js\?v=2/);assert.match(html,/Canvas 2D scientific fallback/i);assert.match(js,/WebGL2/);assert.match(js,/InstancedMesh/);assert.match(js,/OrbitControls/);assert.match(sceneQuality,/RoomEnvironment/);
assert.match(js,/createStudioEnvironment/);
assert.match(js,/makeAtomMaterial/);
assert.match(js,/makeDensityMaterial/);assert.match(js,/webglcontextlost/);assert.match(js,/adaptQuality/);assert.match(js,/ScientificSonifier/);assert.match(audioEngine,/AudioContext/);assert.match(audioEngine,/\.resume\(\)/);assert.match(audioEngine,/HRTF/);assert.match(js,/document\.hidden/);assert.match(audioEngine,/mapWavelengthToAudiblePitch/);assert.doesNotMatch(js,/\.innerHTML\s*=/);assert.doesNotMatch(js,/\.innerHTML\s*\+=/);
assert.match(index,/solid-state-studio\.html/);assert.match(molecular,/solid-state-studio\.html/);assert.match(sw,/vsh-pyq-core-v40/);
for(const asset of ['./simulations/chemistry/periodic-table/solid-state-studio.html','./simulations/chemistry/periodic-table/solid-state-studio.js?v=2',
'./simulations/chemistry/periodic-table/scientific-scene-quality.js?v=1',
'./simulations/chemistry/periodic-table/scientific-audio-engine.js?v=1','./data/chemistry/periodic-table/crystal-structures.v1.json','./data/chemistry/periodic-table/atomic-spectral-lines.v1.json','/simulations/chemistry/periodic-table/solid-state-studio.html','/simulations/chemistry/periodic-table/solid-state-studio.js',
'/simulations/chemistry/periodic-table/scientific-scene-quality.js',
'/simulations/chemistry/periodic-table/scientific-audio-engine.js','/data/chemistry/periodic-table/crystal-structures.v1.json','/data/chemistry/periodic-table/atomic-spectral-lines.v1.json'])assert.ok(sw.includes(asset),'missing cache asset '+asset);
assert.match(workflow,/node tests\/periodic-table-phase4-solid-state\.test\.js/);
execFileSync(process.execPath,['--check',path.join(route,'solid-state-studio.js')],{stdio:'pipe'});
console.log(JSON.stringify({result:'PASS',structures:4,conventionalCellSites:24,nistLines:7,renderer:'Three.js WebGL2 + Canvas 2D fallback',audio:'shared synthetic multi-partial sonification with optional HRTF spatialisation'},null,2));