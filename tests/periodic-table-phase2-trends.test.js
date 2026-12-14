'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const base = path.join(root, 'data/chemistry/periodic-table');
const route = path.join(root, 'simulations/chemistry/periodic-table');
const trends = JSON.parse(fs.readFileSync(path.join(base, 'trend-values.v1.json'), 'utf8'));
const elements = JSON.parse(fs.readFileSync(path.join(base, 'elements.v1.json'), 'utf8'));
const sources = JSON.parse(fs.readFileSync(path.join(base, 'sources.v1.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(base, 'property-registry.v1.json'), 'utf8'));
const html = fs.readFileSync(path.join(route, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(route, 'periodic-table.css'), 'utf8');
const js = fs.readFileSync(path.join(route, 'periodic-table.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'vsh-pyq-sw.js'), 'utf8');

assert.equal(trends.snapshotDate, '2026-09-04');
assert.equal(trends.recordCount, 118);
assert.equal(trends.records.length, 118);
assert.deepEqual(trends.records.map(r => r.atomicNumber), Array.from({ length: 118 }, (_, i) => i + 1));
assert.equal(new Set(trends.records.map(r => r.symbol)).size, 118);
assert.equal(elements.records.length, 118);
assert.ok(trends.records.every((r, i) => r.symbol === elements.records[i].symbol));

const expectedCoverage = {
  electronegativityPauling: [95, 23],
  pubchemAtomicRadiusPm: [99, 19],
  ionizationEnergyEv: [102, 16],
  electronAffinityEv: [57, 61],
  densityGPerCm3: [96, 22],
  meltingPointK: [103, 15],
  boilingPointK: [93, 25]
};
for (const [key, [available, missing]] of Object.entries(expectedCoverage)) {
  const values = trends.records.map(r => r[key]);
  assert.equal(values.filter(v => typeof v === 'number' && Number.isFinite(v)).length, available, key + ' available count');
  assert.equal(values.filter(v => v === null).length, missing, key + ' missing count');
  assert.equal(trends.coverage[key].available, available);
  assert.equal(trends.coverage[key].missing, missing);
}
assert.equal(trends.records[1].electronAffinityEv, null, 'blank He electron affinity must remain missing, not zero');
assert.equal(trends.records[0].electronegativityPauling, 2.2);
assert.equal(trends.records[0].pubchemAtomicRadiusPm, 120);
assert.equal(trends.records[0].ionizationEnergyEv, 13.598);
assert.equal(trends.records[0].electronAffinityEv, 0.754);
assert.ok(trends.records.every(r => r.oxidationStates === null || typeof r.oxidationStates === 'string'));

const trendSource = sources.sources.find(s => s.id === trends.sourceId);
assert.ok(trendSource, 'trend data source must be registered');
assert.match(trendSource.url, /assets\.evanzhou\.org/);
assert.match(trendSource.referencePage, /folio\.evanzhou\.org/);
assert.match(trendSource.limitations, /missing/i);
assert.ok(trendSource.limitations.includes('Atomic-radius definition'));
assert.ok(registry.properties.find(p => p.id === 'electronegativity').supplementalSourceIds.includes(trends.sourceId));
assert.ok(registry.properties.find(p => p.id === 'first_ionization_energy').valuesInPhase2);
assert.ok(registry.properties.find(p => p.id === 'electron_affinity').valuesInPhase2);
assert.ok(registry.properties.find(p => p.id === 'melting_point'));
assert.ok(registry.properties.find(p => p.id === 'boiling_point'));
assert.ok(registry.properties.find(p => p.id === 'oxidation_states'));
assert.equal(trends.accessedDate, '2026-12-14');
assert.equal(trends.coverage.nistFirstIonizationEnergyEv.available, 108);
assert.equal(trends.coverage.nistFirstIonizationEnergyEv.missing, 10);
assert.equal(trends.records.filter(row => typeof row.nistFirstIonizationEnergyEv === 'number').length, 108);
assert.equal(trends.records.find(row => row.symbol === 'H').nistFirstIonizationEnergyEv, 13.598434599702);
assert.equal(trends.records.find(row => row.symbol === 'Hs').nistFirstIonizationNotation, 'square-bracket');
assert.equal(trends.records.find(row => row.symbol === 'H').nistFirstIonizationNotation, 'parentheses');
assert.ok(sources.sources.some(source => source.id === 'nist-asd-ionization-stages-h-ds'));
assert.ok(registry.properties.find(p => p.id === 'first_ionization_energy').valuesInPhase8);

const context = { window: {} };
vm.runInNewContext(js, context, { filename: 'periodic-table.js', timeout: 5000 });
const core = context.window.VSHPeriodicTableCore;
assert.ok(core);
const en = core.trendMeta('electronegativityPauling');
const radius = core.trendMeta('pubchemAtomicRadiusPm');
const affinity = core.trendMeta('electronAffinityEv');
const nistFirst = core.trendMeta('nistFirstIonizationEnergyEv');
assert.equal(nistFirst.unit, 'eV');
assert.equal(core.numericValue(trends.records.find(row => row.symbol === 'H'), 'nistFirstIonizationEnergyEv'), 13.598434599702);
assert.equal(core.numericValue(trends.records.find(row => row.symbol === 'Mt'), 'nistFirstIonizationEnergyEv'), null);
assert.equal(core.getTrendStats(trends.records, 'nistFirstIonizationEnergyEv').available, 108);
assert.equal(en.unit, 'Pauling');
assert.equal(radius.unit, 'pm');
assert.match(radius.note || radius.caveat || trends.propertyDefinitions.pubchemAtomicRadiusPm.caveat, /definition/i);
assert.equal(core.numericValue(trends.records[0], 'electronAffinityEv'), 0.754);
assert.equal(core.numericValue(trends.records[1], 'electronAffinityEv'), null);
assert.equal(core.formatTrendValue(0.754, affinity), '0.754 eV');

const stats = core.getTrendStats(trends.records, 'electronegativityPauling');
assert.equal(stats.available, 95);
assert.equal(stats.missing, 23);
assert.equal(stats.total, 118);
assert.equal(core.normalizeTrendValue(stats.min, stats), 0);
assert.equal(core.normalizeTrendValue(stats.max, stats), 1);
assert.equal(core.normalizeTrendValue(null, stats), null);

for (const id of [
  'trend-property', 'trend-title', 'trend-note', 'trend-coverage', 'trend-stats',
  'trend-legend', 'trend-chart', 'trend-chart-caption', 'trend-audio-button',
  'trend-audio-status', 'trend-family-colors'
]) assert.ok(html.includes('id="' + id + '"'), 'missing Phase 2 UI node: ' + id);
assert.match(html, /value="nistFirstIonizationEnergyEv"/);

assert.match(html, /periodic-table\.css\?v=3/);
assert.match(html, /periodic-table\.js\?v=3/);
assert.match(html, /generated trend sonification/i);
assert.match(html, /not a recording/i);
assert.match(css, /body\.trend-mode \.element-tile/);
assert.match(css, /\.trend-chart-wrap/);
assert.match(css, /@media \(max-width: 560px\)/);
assert.match(css, /prefers-reduced-motion: reduce/);
assert.match(js, /new ResizeObserver|window\.ResizeObserver/);
assert.match(js, /AudioContext/);
assert.match(js, /Generated trend sonification · not a recording/);
assert.match(js, /No source values available/);
assert.match(js, /textContent/);
assert.doesNotMatch(js, /\.innerHTML\s*=/);
assert.doesNotMatch(js, /\.innerHTML\s*\+=/);

assert.match(sw, /vsh-pyq-core-v39/);
assert.ok(sw.includes('./simulations/chemistry/periodic-table/periodic-table.js?v=3'));
assert.ok(sw.includes('./simulations/chemistry/periodic-table/periodic-table.css?v=3'));
assert.ok(sw.includes('./data/chemistry/periodic-table/trend-values.v1.json'));
assert.ok(sw.includes('./data/chemistry/periodic-table/nist-ionization-energies.v1.json'));
assert.ok(sw.includes('/data/chemistry/periodic-table/trend-values.v1.json'));
assert.match(sw, /NETWORK_FIRST_ASSETS/);

console.log(JSON.stringify({
  result: 'PASS',
  elements: 118,
  trendMetrics: Object.keys(expectedCoverage).length,
  coverage: expectedCoverage,
  sonification: 'user-activated and labelled as generated, not a recording',
  cache: 'vsh-pyq-core-v39'
}, null, 2));
