'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const base=path.join(root,'data/chemistry/periodic-table');
const read=(name)=>JSON.parse(fs.readFileSync(path.join(base,name),'utf8'));
const radii=read('ionic-radii.v1.json'),ionization=read('successive-ionization-energies.v1.json'),conductivity=read('limiting-ionic-conductivities.v1.json');
const sources=read('sources.v1.json'),registry=read('property-registry.v1.json');
const html=fs.readFileSync(path.join(root,'simulations/chemistry/periodic-table/ion-properties-lab.html'),'utf8');
const js=fs.readFileSync(path.join(root,'simulations/chemistry/periodic-table/ion-properties-lab.js'),'utf8');
const sw=fs.readFileSync(path.join(root,'vsh-pyq-sw.js'),'utf8');
const sourceIds=new Set(sources.sources.map(x=>x.id));
for(const dataset of [radii,ionization,conductivity]){
 assert.ok(dataset.sourceIds.every(id=>sourceIds.has(id)),'dataset source ID must resolve');
 assert.ok(dataset.records.every(row=>sourceIds.has(row.sourceId)),'record source ID must resolve');
}
assert.equal(radii.recordCount,23);
assert.ok(radii.records.every(x=>x.coordinationNumber===6&&x.effectiveIonicRadiusPm>0));
assert.equal(radii.records.find(x=>x.ion==='Mg2+').effectiveIonicRadiusPm,72);
assert.equal(radii.records.find(x=>x.ion==='Fe3+'&&x.spinState==='high-spin').effectiveIonicRadiusPm,64.5);
assert.equal(ionization.elements.length,5);
assert.equal(ionization.recordCount,45);
for(const element of ionization.elements){
 const rows=ionization.records.filter(x=>x.elementSymbol===element.symbol).sort((a,b)=>a.ionizationStage-b.ionizationStage);
 assert.equal(rows.length,element.availableStages);
 assert.deepEqual(rows.map(x=>x.ionizationStage),Array.from({length:rows.length},(_,i)=>i+1));
 assert.ok(rows.every(x=>Number.isFinite(x.ionizationEnergyEv)&&x.ionizationEnergyEv>0&&x.sourceReportedValue));
}
assert.equal(ionization.records.find(x=>x.id==='na-ie1').ionizationEnergyEv,5.13907696);
assert.equal(ionization.records.find(x=>x.id==='na-ie2').ionizationEnergyEv,47.28636);
assert.equal(conductivity.recordCount,13);
assert.ok(conductivity.records.every(x=>x.solvent==='water'&&x.temperatureK===298.15&&x.concentrationLimit==='infinite dilution'&&x.limitingIonicMolarConductivitySPerM2Mol>0));
assert.ok(Math.abs(conductivity.records.find(x=>x.ion==='Na+').limitingIonicMolarConductivitySPerM2Mol-0.00501)<1e-9);
const prop=(id)=>registry.properties.find(x=>x.id===id);
assert.ok(prop('ionic_radius').supplementalSourceIds.includes('shannon-ionic-radii-1976'));
assert.ok(prop('successive_ionization_energies').supplementalSourceIds.includes('nist-asd-successive-ionization-selected'));
assert.ok(prop('molar_conductivity').supplementalSourceIds.includes('atkins-limiting-ionic-conductivities-2023'));
for(const id of ['radius-select','ie-element','ie-chart','ie-table','conductivity-select','conductivity-value'])assert.ok(html.includes('id="'+id+'"'));
assert.match(js,/createElement/);
assert.doesNotMatch(js,/\.innerHTML\s*=/);
assert.match(sw,/vsh-pyq-core-v39/);
for(const asset of ['ionic-radii.v1.json','successive-ionization-energies.v1.json','limiting-ionic-conductivities.v1.json','ion-properties-lab.html','ion-properties-lab.js'])assert.ok(sw.includes(asset),'missing offline asset '+asset);
console.log(JSON.stringify({result:'PASS',ionicRadiusRecords:radii.recordCount,NISTIonizationRecords:ionization.recordCount,NISTElements:ionization.elements.length,limitingConductivityRecords:conductivity.recordCount,sourceRefs:'all resolved'},null,2));
