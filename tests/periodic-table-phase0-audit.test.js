'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const base = path.join(root, 'data', 'chemistry', 'periodic-table');
const elements = JSON.parse(fs.readFileSync(path.join(base, 'elements.v1.json'), 'utf8'));
const properties = JSON.parse(fs.readFileSync(path.join(base, 'property-registry.v1.json'), 'utf8'));
const sources = JSON.parse(fs.readFileSync(path.join(base, 'sources.v1.json'), 'utf8'));

assert.equal(elements.schemaVersion, '1.0.0');
assert.equal(elements.recordCount, 118);
assert.equal(elements.records.length, 118);
assert.deepEqual(elements.records.map(row => row.atomicNumber), Array.from({ length: 118 }, (_, i) => i + 1));
assert.equal(new Set(elements.records.map(row => row.symbol)).size, 118);
assert.equal(new Set(elements.records.map(row => row.name)).size, 118);

const periodCounts = [1,2,3,4,5,6,7].map(period =>
  elements.records.filter(row => row.period === period).length
);
assert.deepEqual(periodCounts, [2,8,8,18,18,32,32]);

for (const row of elements.records) {
  assert.ok(row.symbol && /^[A-Z][a-z]?$/.test(row.symbol), 'invalid symbol at Z=' + row.atomicNumber);
  assert.ok(row.name && row.name.trim(), 'missing name at Z=' + row.atomicNumber);
  assert.ok(row.period >= 1 && row.period <= 7, 'invalid period at Z=' + row.atomicNumber);
  assert.ok(['s','p','d','f'].includes(row.block), 'invalid block at Z=' + row.atomicNumber);
  assert.ok(row.family && row.familyClassificationStatus);
  assert.ok(row.sourceIds.includes('iupac-periodic-table-2022'));
  assert.deepEqual(row.propertyValues, {}, 'Phase 0 must not invent scientific values');
  assert.equal(row.atomicWeight.value, null, 'atomic weight must remain pending until CIAAW import');
  assert.equal(row.atomicWeight.status, 'pending-ciaaw-import');
  assert.equal(row.radioactiveReferenceMassNumber.value, null);
  assert.equal(row.radioactiveReferenceMassNumber.status, 'pending-nubase-import');
  if (row.tableRegion === 'main-table') assert.ok(row.group >= 1 && row.group <= 18);
  else assert.ok(row.group === null && row.block === 'f');
}

assert.equal(elements.records.filter(row => row.block === 'f').length, 28);
assert.equal(elements.records.filter(row => row.tableRegion === 'lanthanoid-row').length, 14);
assert.equal(elements.records.filter(row => row.tableRegion === 'actinoid-row').length, 14);
assert.equal(elements.records.find(row => row.symbol === 'La').group, 3);
assert.equal(elements.records.find(row => row.symbol === 'Ac').group, 3);
assert.equal(elements.records.find(row => row.symbol === 'He').block, 's');
assert.equal(elements.records.find(row => row.symbol === 'Og').familyClassificationStatus, 'predicted');

assert.equal(properties.recordCount, properties.properties.length);
assert.ok(properties.properties.length >= 35);
assert.equal(new Set(properties.properties.map(row => row.id)).size, properties.properties.length);
const sourceIds = new Set(sources.sources.map(source => source.id));
assert.equal(sourceIds.size, sources.sources.length);

for (const property of properties.properties) {
  assert.ok(property.id && property.label);
  assert.ok(['element','atom','atom_or_ion','ion','element_in_bonding_context','element_or_bonding_context','species_or_redox_couple','atom_or_molecule','atom_or_ion_model','electron_in_atom_or_ion','element_in_compound','compound','compound_or_acid_species','ion_in_solution','electrolyte_or_ion_in_solution','bond_in_molecule_or_solid','bond_type_in_species','bond_in_species','molecule_or_complex','molecule_or_interaction','ionic_solid','ion_or_complex_or_crystal','ionic_compound','unresolved','element_in_reservoir','element_or_material','hydride_or_molecule'].includes(property.scope),
    'unrecognised scope for ' + property.id);
  assert.ok(Array.isArray(property.acceptedUnits));
  assert.ok(Array.isArray(property.requiredContextFields));
  assert.equal(property.valuesInPhase0, false);
  for (const sourceId of property.primarySourceIds) {
    assert.ok(sourceIds.has(sourceId), 'unknown source ' + sourceId + ' for ' + property.id);
  }
}
assert.ok(properties.properties.some(p => p.id === 'dissociation_potential_unresolved' && p.status === 'awaiting-term-confirmation'));
assert.ok(properties.properties.some(p => p.id === 'jahnteller_effect' && p.status === 'probable-term-needs-final-confirmation'));
assert.ok(sources.sources.some(s => s.id === 'ciaaw-atomic-weights-2024'));
assert.ok(sources.sources.some(s => s.id === 'ciaaw-radioactive-nubase-2026'));
assert.ok(sources.sources.some(s => s.id === 'nist-asd-srd78-v5-12'));
assert.ok(sources.sources.some(s => s.id === 'cod-cc0'));
assert.ok(sources.sources.some(s => s.id === 'mdn-web-audio'));

console.log(JSON.stringify({
  result: 'PASS',
  elementRecords: elements.records.length,
  periodCounts,
  fBlockRecords: 28,
  propertyDefinitions: properties.properties.length,
  sourceRecords: sources.sources.length,
  valueSafety: 'no numeric scientific values fabricated in Phase 0'
}, null, 2));
