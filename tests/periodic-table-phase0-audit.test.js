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
  assert.equal(row.atomicWeight.value, null, 'Phase 1 keeps abridged weights as source-preserving display strings');
  assert.ok(typeof row.atomicWeight.displayValue === 'string' && row.atomicWeight.displayValue,
    'missing source-preserving atomic mass display for Z=' + row.atomicNumber);
  assert.ok(['verified-abridged-standard-weight','radioactive-isotope-reference'].includes(row.atomicWeight.status),
    'atomic mass must use CIAAW/NUBASE source status for Z=' + row.atomicNumber);
  if (row.atomicWeight.status === 'radioactive-isotope-reference') {
    assert.ok(Array.isArray(row.radioactiveReferenceMassNumber.candidates));
    assert.ok(row.radioactiveReferenceMassNumber.candidates.length > 0);
    assert.equal(row.radioactiveReferenceMassNumber.status, 'verified-nubase-2026');
  } else {
    assert.equal(row.atomicWeight.sourceId, 'ciaaw-abridged-atomic-weights-2024');
  }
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
  assert.ok(typeof property.scope === 'string' && property.scope.trim(), 'missing scope for ' + property.id);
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
