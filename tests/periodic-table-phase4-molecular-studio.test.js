'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dataPath = path.join(root, 'data/chemistry/periodic-table/molecular-models.v1.json');
const route = path.join(root, 'simulations/chemistry/periodic-table');
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const html = fs.readFileSync(path.join(route, 'molecular-studio.html'), 'utf8');
const js = fs.readFileSync(path.join(route, 'molecular-studio.js'), 'utf8');
const audioEngine = fs.readFileSync(path.join(route, 'scientific-audio-engine.js'), 'utf8');
const sceneQuality = fs.readFileSync(path.join(route, 'scientific-scene-quality.js'), 'utf8');
const index = fs.readFileSync(path.join(route, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'vsh-pyq-sw.js'), 'utf8');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/quality-gate.yml'), 'utf8');

assert.equal(data.schemaVersion, 1);
assert.equal(data.molecules.length, 3);
const ids = new Set();
for (const molecule of data.molecules) {
  assert.ok(molecule.id && molecule.name && molecule.formula && molecule.shape);
  assert.ok(molecule.source.url.startsWith('https://webbook.nist.gov/'));
  assert.ok(molecule.geometry.bondLengthAngstrom > 0);
  assert.ok(molecule.geometry.bondAngleDegrees > 0 && molecule.geometry.bondAngleDegrees < 180);
  assert.ok(molecule.atoms.length >= 2);
  assert.ok(molecule.bonds.length >= 1);
  assert.ok(molecule.modes.length >= 3);
  molecule.atoms.forEach((atom) => {
    assert.ok(['H', 'C', 'N', 'O'].includes(atom.element));
    assert.equal(atom.position.length, 3);
    assert.ok(atom.position.every(Number.isFinite));
  });
  molecule.bonds.forEach((bond) => {
    assert.equal(bond.length, 2);
    assert.ok(bond.every((index) => Number.isInteger(index) && index >= 0 && index < molecule.atoms.length));
  });
  molecule.modes.forEach((mode) => {
    assert.ok(mode.id && mode.name && mode.symmetry && mode.note);
    assert.ok(mode.wavenumberCm >= 500 && mode.wavenumberCm <= 5000);
    assert.ok(['A', 'C'].includes(mode.rating));
    assert.equal(mode.displacements.length, molecule.atoms.length);
    mode.displacements.forEach((vector) => {
      assert.equal(vector.length, 3);
      assert.ok(vector.every(Number.isFinite));
    });
  });
  assert.ok(!ids.has(molecule.id));
  ids.add(molecule.id);
}
const water = data.molecules.find((m) => m.id === 'water');
const ammonia = data.molecules.find((m) => m.id === 'ammonia');
const methane = data.molecules.find((m) => m.id === 'methane');
assert.deepEqual(water.modes.map((m) => m.wavenumberCm), [3657, 1595, 3756]);
assert.deepEqual(ammonia.modes.map((m) => m.wavenumberCm), [3337, 950, 3444, 1627]);
assert.deepEqual(methane.modes.map((m) => m.wavenumberCm), [2917, 1534, 3019, 1306]);

assert.match(html, /three@0\.187\.0/);
assert.match(html, /molecular-studio\.js\?v=2/);
assert.match(html, /Canvas 2D fallback/i);
assert.match(html, /not an actual acoustic recording/i);
assert.match(js, /WebGL context was lost/i);
assert.match(js, /startCanvasFallback/);
assert.match(js, /audioFrequencyFromWavenumber/);
assert.match(js, /ScientificSonifier/);
assert.match(js, /scientific-audio-engine\\.js\\?v=1/);
assert.match(audioEngine, /AudioContext/);
assert.match(audioEngine, /createDynamicsCompressor/);
assert.match(audioEngine, /createPanner/);
assert.match(audioEngine, /HRTF/);
assert.match(sceneQuality, /MeshPhysicalMaterial/);
assert.match(sceneQuality, /RoomEnvironment/);
assert.match(sceneQuality, /resolveVisualProfile/);
assert.match(js, /prefers-reduced-motion/);
assert.match(js, /renderer\.dispose/);
assert.match(js, /controls\.dispose/);
assert.match(js, /setPixelRatio/);
assert.match(js, /textContent/);
assert.doesNotMatch(js, /\.innerHTML\s*=/);
assert.match(index, /molecular-studio\.html/);
assert.match(sw, /vsh-pyq-core-v40/);
for (const asset of [
  './simulations/chemistry/periodic-table/molecular-studio.html',
  './simulations/chemistry/periodic-table/molecular-studio.js?v=2',
  './data/chemistry/periodic-table/molecular-models.v1.json',
  './simulations/chemistry/periodic-table/scientific-scene-quality.js?v=1',
  './simulations/chemistry/periodic-table/scientific-audio-engine.js?v=1',
  '/simulations/chemistry/periodic-table/molecular-studio.html',
  '/simulations/chemistry/periodic-table/molecular-studio.js',
  '/data/chemistry/periodic-table/molecular-models.v1.json',
  '/simulations/chemistry/periodic-table/scientific-scene-quality.js',
  '/simulations/chemistry/periodic-table/scientific-audio-engine.js'
]) assert.ok(sw.includes(asset), 'missing service-worker asset: ' + asset);
assert.match(workflow, /node tests\/periodic-table-phase4-molecular-studio\.test\.js/);

execFileSync(process.execPath, ['--check', path.join(route, 'molecular-studio.js')], { stdio: 'pipe' });
console.log(JSON.stringify({
  result: 'PASS',
  molecules: data.molecules.length,
  spectralModes: data.molecules.reduce((sum, item) => sum + item.modes.length, 0),
  sourceLinkedModes: true,
  geometryAndDisplacementVectorsValidated: true,
  rendererFallbackAndAudioGuards: true
}, null, 2));