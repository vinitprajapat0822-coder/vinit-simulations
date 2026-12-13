'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const route = path.join(root, 'simulations/chemistry/periodic-table');
const html = fs.readFileSync(path.join(route, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(route, 'periodic-table.css'), 'utf8');
const js = fs.readFileSync(path.join(route, 'periodic-table.js'), 'utf8');
const elements = JSON.parse(fs.readFileSync(path.join(root, 'data/chemistry/periodic-table/elements.v1.json'), 'utf8'));
const sources = JSON.parse(fs.readFileSync(path.join(root, 'data/chemistry/periodic-table/sources.v1.json'), 'utf8'));
const catalog = fs.readFileSync(path.join(root, 'catalog.js'), 'utf8');
const serviceWorker = fs.readFileSync(path.join(root, 'vsh-pyq-sw.js'), 'utf8');

assert.equal(elements.records.length, 118);
assert.equal(elements.records.filter(row => row.atomicWeight.status === 'verified-abridged-standard-weight').length, 84);
assert.equal(elements.records.filter(row => row.atomicWeight.status === 'radioactive-isotope-reference').length, 34);
assert.equal(elements.records.filter(row => row.atomicWeight.displayValue && row.atomicWeight.displayValue !== '—').length, 118);
assert.ok(elements.records.every(row => row.sourceIds.every(id => sources.sources.some(source => source.id === id))));

for (const row of elements.records) {
  assert.equal(typeof row.atomicWeight.displayValue, 'string');
  assert.ok(row.atomicWeight.sourceId);
  assert.ok(row.atomicWeight.status);
  if (row.atomicWeight.status === 'radioactive-isotope-reference') {
    assert.ok(Array.isArray(row.radioactiveReferenceMassNumber.candidates));
    assert.ok(row.radioactiveReferenceMassNumber.candidates.length > 0);
  }
}

const context = { window: {} };
vm.runInNewContext(js, context, { filename: 'periodic-table.js', timeout: 3000 });
const core = context.window.VSHPeriodicTableCore;
assert.ok(core);
assert.equal(core.atomicMassDisplay(elements.records[12]), '26.982 ± 0.001');
assert.equal(core.atomicMassDisplay(elements.records[42]), '[97, 98]');
assert.equal(core.familyLabel(elements.records[2]), 'Alkali metal');
assert.equal(core.colorKey(elements.records[0]), 'nonmetal');
assert.equal(core.isPredicted(elements.records.find(row => row.symbol === 'Og')), true);
assert.equal(core.matchesElement(elements.records[25], {query:'iron'}), true);
assert.equal(core.matchesElement(elements.records[25], {query:'26'}), true);
assert.equal(core.matchesElement(elements.records[25], {family:'alkali-metal'}), false);
assert.equal(core.matchesElement(elements.records[2], {family:'predicted'}), false);
assert.equal(core.matchesElement(elements.records[117], {family:'predicted'}), true);
assert.equal(core.matchesElement(elements.records[57], {block:'f'}), true);

assert.match(html, /main-periodic-grid/);
assert.match(html, /lanthanoid-grid/);
assert.match(html, /actinoid-grid/);
assert.match(html, /element-search/);
assert.match(html, /family-filter/);
assert.match(html, /block-filter/);
assert.match(html, /element-detail/);
assert.match(html, /periodic-table\\.css\\?v=2/);
assert.match(html, /periodic-table\\.js\\?v=2/);
assert.match(css, /backdrop-filter: blur\(var\(--obs-blur\)\)/);
assert.match(css, /max-width: 560px/);
assert.match(css, /--obs-blur: 23px/);
assert.match(css, /prefers-reduced-motion: reduce/);
assert.match(css, /minmax\(48px,1fr\)/);
assert.match(js, /textContent/);
assert.match(js, /createElement/);
assert.doesNotMatch(js, /\.innerHTML\s*=/);
assert.doesNotMatch(js, /\.innerHTML\s*\+=/);
assert.match(catalog, /id: "chem-inorganic-periodic"[\s\S]*?status: "live"[\s\S]*?simulations\/chemistry\/periodic-table\/index\.html/);
assert.match(serviceWorker, /vsh-pyq-core-v34/);
assert.ok(serviceWorker.includes('./simulations/chemistry/periodic-table/periodic-table.js?v=2'));
assert.ok(serviceWorker.includes('./data/chemistry/periodic-table/elements.v1.json'));
assert.ok(serviceWorker.includes('/simulations/chemistry/periodic-table/periodic-table.js'));
assert.match(serviceWorker, /NETWORK_FIRST_ASSETS/);

console.log(JSON.stringify({
  result: 'PASS',
  elements: 118,
  ciaawAbridgedWeights: 84,
  nubaseRadioactiveMassReferences: 34,
  familyAndBlockFilters: true,
  mobileBlurAndReducedMotion: true,
  xssSafety: 'DOM APIs only; no dynamic innerHTML'
}, null, 2));
