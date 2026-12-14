'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const base = path.join(root, 'data/chemistry/periodic-table');
const route = path.join(root, 'simulations/chemistry/periodic-table');
const configs = JSON.parse(fs.readFileSync(path.join(base, 'electron-configurations.v1.json'), 'utf8'));
const compounds = JSON.parse(fs.readFileSync(path.join(base, 'compound-trends.v1.json'), 'utf8'));
const sources = JSON.parse(fs.readFileSync(path.join(base, 'sources.v1.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(base, 'property-registry.v1.json'), 'utf8'));
const html = fs.readFileSync(path.join(route, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(route, 'periodic-table.css'), 'utf8');
const js = fs.readFileSync(path.join(route, 'periodic-table.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'vsh-pyq-sw.js'), 'utf8');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/quality-gate.yml'), 'utf8');

assert.equal(configs.recordCount, 118);
assert.equal(configs.records.length, 118);
assert.deepEqual(configs.records.map(row => row.atomicNumber), Array.from({ length: 118 }, (_, i) => i + 1));
assert.ok(configs.records.every(row =>
  row.electronCountValidated === true &&
  row.parsedElectronCount === row.atomicNumber &&
  row.sourceId === configs.sourceId
));
assert.equal(configs.records.filter(row => row.status === 'predicted').length, 9);
assert.equal(configs.records.filter(row => row.status === 'calculated').length, 1);
assert.equal(configs.records.filter(row => row.status === 'source-listed').length, 108);
assert.ok(sources.sources.some(source => source.id === configs.sourceId));

const context = { window: {}, document: null };
vm.runInNewContext(js, context, { filename: 'periodic-table.js', timeout: 5000 });
const core = context.window.VSHPeriodicTableCore;
assert.ok(core);
assert.equal(typeof core.calculateSlater, 'function');
assert.equal(typeof core.getOccupiedSubshells, 'function');

function assertSlater(symbol, orbital, shielding, zeff) {
  const row = configs.records.find(item => item.symbol === symbol);
  assert.ok(row, 'missing electron configuration for ' + symbol);
  const result = core.calculateSlater(row, orbital);
  assert.equal(result.valid, true, symbol + ' ' + orbital);
  assert.equal(result.symbol, symbol);
  assert.equal(result.orbital, orbital);
  assert.ok(Math.abs(result.shieldingConstant - shielding) < 1e-9,
    symbol + ' shielding: ' + result.shieldingConstant);
  assert.ok(Math.abs(result.effectiveNuclearCharge - zeff) < 1e-9,
    symbol + ' Zeff: ' + result.effectiveNuclearCharge);
  assert.ok(result.contributions.length > 0);
  assert.equal(result.model, "Slater's semi-empirical shielding rules");
  assert.match(result.caveat, /approximate/i);
}
assertSlater('B', '2p', 2.40, 2.60);
assertSlater('N', '2p', 3.10, 3.90);
assertSlater('Cu', '3d', 21.15, 7.85);
assertSlater('Br', '4p', 28.90, 6.10);
assert.equal(core.calculateSlater(configs.records.find(row => row.symbol === 'B'), '3s').valid, false);
assert.equal(core.getOccupiedSubshells(configs.records.find(row => row.symbol === 'Cu')).some(row => row.value === '3d'), true);

assert.equal(compounds.moduleCount, 12);
assert.equal(compounds.modules.length, 12);
const moduleMap = new Map(compounds.modules.map(module => [module.id, module]));
for (const id of [
  'group15-hydrides','group16-hydrides','period3-oxides','group15-oxides',
  'fajans-halides','group2-carbonates-nitrates','group2-sulfates-hydroxides',
  'halogen-redox','oxoacid-strength','hydration-enthalpy','carbocation-stability',
  'metallic-character-group15'
]) assert.ok(moduleMap.has(id), 'missing compound module: ' + id);

for (const module of compounds.modules) {
  assert.ok(module.title && module.summary && module.mechanism && module.examTrap, module.id + ' required explanation');
  assert.ok(Array.isArray(module.sourceIds) && module.sourceIds.length > 0, module.id + ' source attribution');
  for (const id of module.sourceIds) {
    assert.ok(sources.sources.some(source => source.id === id), module.id + ' references unknown source ' + id);
  }
  if (module.numericTable) {
    assert.ok(module.numericTable.conditions, module.id + ' numeric table conditions');
    assert.ok(Array.isArray(module.numericTable.columns) && module.numericTable.columns.length > 0);
    assert.ok(Array.isArray(module.numericTable.rows) && module.numericTable.rows.length > 0);
  }
  assert.ok(Array.isArray(module.exceptions), module.id + ' explicit exceptions array');
}

assert.match(moduleMap.get('group15-hydrides').rankings[0].order, /NH₃.*PH₃.*AsH₃.*SbH₃.*BiH₃/);
const group16 = moduleMap.get('group16-hydrides');
assert.equal(group16.numericTable.rows.length, 4);
assert.equal(group16.numericTable.rows[0].firstDissociationConstant, 1.8e-16);
assert.match(group16.numericTable.conditions, /aqueous.*298 K/i);
assert.match(moduleMap.get('period3-oxides').examples.find(row => row.formula === 'Al₂O₃').character, /amphoteric/i);
assert.match(moduleMap.get('fajans-halides').exceptions.join(' '), /does not output an invented numerical covalent percentage/i);
assert.equal(moduleMap.get('halogen-redox').numericTable.rows[0].potentialV, 2.866);
assert.equal(moduleMap.get('halogen-redox').numericTable.rows[3].potentialV, 0.5355);
assert.equal(moduleMap.get('hydration-enthalpy').numericTable.rows.find(row => row.species === 'Li⁺').hydrationEnthalpyKJMol, -520);
assert.match(moduleMap.get('hydration-enthalpy').numericTable.conditions, /298 K/);
assert.match(moduleMap.get('carbocation-stability').conditions, /not periodic trend data/i);

const expectedRegistryIds = [
  'hydride_stability','hydride_acidic_character','hydride_basic_character',
  'oxide_basic_character','oxide_acidic_character','oxide_amphoteric_character',
  'halide_covalent_character','carbonate_thermal_stability','nitrate_thermal_stability',
  'sulfate_thermal_stability','hydroxide_thermal_stability','hydration_enthalpy',
  'oxidizing_nature','reducing_nature','metallic_character','effective_nuclear_charge',
  'screening_effect','oxoacid_strength'
];
for (const id of expectedRegistryIds) {
  const property = registry.properties.find(row => row.id === id);
  assert.ok(property, 'missing registry property: ' + id);
  assert.equal(property.valuesInPhase3, true, id + ' Phase 3 registry status');
}

for (const id of [
  'compound-module','compound-panel','compound-chart-card','compound-chart',
  'fajans-charge','fajans-cation-size','fajans-anion-size','fajans-svg',
  'fajans-level','fajans-caption','slater-element','slater-orbital',
  'slater-summary','slater-breakdown','slater-status'
]) assert.ok(html.includes('id="' + id + '"'), 'missing Phase 3 HTML component ' + id);

assert.match(html, /periodic-table\.css\?v=3/);
assert.match(html, /periodic-table\.js\?v=3/);
assert.match(html, /not a measured electron-density surface/i);
assert.match(css, /\.compound-observatory/);
assert.match(css, /\.compound-ranking-card/);
assert.match(css, /\.phase3-tools-grid/);
assert.match(css, /#fajans-svg/);
assert.match(css, /\.slater-breakdown-table/);
assert.match(css, /@media \(max-width: 560px\)/);
assert.match(css, /prefers-reduced-motion: reduce/);
assert.match(js, /createElementNS/);
assert.match(js, /textContent/);
assert.doesNotMatch(js, /\.innerHTML\s*=/);
assert.doesNotMatch(js, /\.innerHTML\s*\+=/);
assert.ok(js.includes('compound-trends.v1.json'));
assert.ok(js.includes('electron-configurations.v1.json'));
assert.ok(js.includes('electronCountValidated'));
assert.ok(js.includes('renderSlaterElementOptions'));

assert.match(sw, /vsh-pyq-core-v39/);
for (const asset of [
  './simulations/chemistry/periodic-table/periodic-table.js?v=3',
  './simulations/chemistry/periodic-table/periodic-table.css?v=3',
  './data/chemistry/periodic-table/compound-trends.v1.json',
  './data/chemistry/periodic-table/electron-configurations.v1.json'
]) assert.ok(sw.includes(asset), 'missing offline precache asset: ' + asset);
for (const asset of [
  '/data/chemistry/periodic-table/compound-trends.v1.json',
  '/data/chemistry/periodic-table/electron-configurations.v1.json'
]) assert.ok(sw.includes(asset), 'missing network-first asset: ' + asset);
assert.match(sw, /NETWORK_FIRST_ASSETS/);
assert.match(workflow, /node tests\/periodic-table-phase3-context\.test\.js/);

console.log(JSON.stringify({
  result: 'PASS',
  compoundModules: compounds.modules.length,
  elementConfigurations: configs.records.length,
  countValidatedConfigurations: configs.records.filter(row => row.electronCountValidated).length,
  calculatedOrPredictedConfigurations: 10,
  slaterRegressionCases: ['B 2p', 'N 2p', 'Cu 3d', 'Br 4p'],
  safeDom: true,
  cache: 'vsh-pyq-core-v39'
}, null, 2));
