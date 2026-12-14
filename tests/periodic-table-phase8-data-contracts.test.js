'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const base=path.join(root,'data/chemistry/periodic-table');
const read=(name)=>JSON.parse(fs.readFileSync(path.join(base,name),'utf8'));
const radii=read('ionic-radii.v1.json');
const selectedIonization=read('successive-ionization-energies.v1.json');
const nist=read('nist-ionization-energies.v1.json');
const abundance=read('elemental-abundance.v1.json');
const conductivity=read('limiting-ionic-conductivities.v1.json');
const sources=read('sources.v1.json');
const registry=read('property-registry.v1.json');
const trend=read('trend-values.v1.json');
const audit=read('phase8-data-audit.v1.json');
const html=fs.readFileSync(path.join(root,'simulations/chemistry/periodic-table/ion-properties-lab.html'),'utf8');
const js=fs.readFileSync(path.join(root,'simulations/chemistry/periodic-table/ion-properties-lab.js'),'utf8');
const sw=fs.readFileSync(path.join(root,'vsh-pyq-sw.js'),'utf8');
const mainHtml=fs.readFileSync(path.join(root,'simulations/chemistry/periodic-table/index.html'),'utf8');
const mainJs=fs.readFileSync(path.join(root,'simulations/chemistry/periodic-table/periodic-table.js'),'utf8');
const sourceIds=new Set(sources.sources.map(x=>x.id));
for(const dataset of [radii,selectedIonization,conductivity]){
 assert.ok(dataset.sourceIds.every(id=>sourceIds.has(id)),'dataset source ID must resolve');
 assert.ok(dataset.records.every(row=>sourceIds.has(row.sourceId)),'record source ID must resolve');
}
assert.ok(sourceIds.has(nist.sourceId),'NIST dataset source ID must resolve');
assert.ok(nist.records.every(row=>sourceIds.has(row.sourceId)),'NIST record source ID must resolve');
assert.ok(sourceIds.has(abundance.sourceId),'abundance compilation source must resolve');
assert.equal(radii.recordCount,492);
assert.equal(radii.elementCount,94);
assert.equal(new Set(radii.records.map(x=>x.elementSymbol)).size,94);
assert.ok(radii.records.some(x=>x.effectiveIonicRadiusPm<0),'Shannon convention may include negative effective radii; preserve source values');
assert.equal(radii.records.find(x=>x.ion==='Mg2+'&&x.coordinationNumber===6).effectiveIonicRadiusPm,72);
assert.equal(radii.records.find(x=>x.ion==='Fe3+'&&x.coordinationNumber===6&&x.spinState==='High Spin').effectiveIonicRadiusPm,64.5);
assert.ok(radii.records.some(x=>x.ion==='Na+'&&x.coordinationNumber===4));
assert.equal(selectedIonization.elements.length,5);
assert.equal(selectedIonization.recordCount,45);
for(const element of selectedIonization.elements){
 const rows=selectedIonization.records.filter(x=>x.elementSymbol===element.symbol).sort((a,b)=>a.ionizationStage-b.ionizationStage);
 assert.equal(rows.length,element.availableStages);
 assert.deepEqual(rows.map(x=>x.ionizationStage),Array.from({length:rows.length},(_,i)=>i+1));
 assert.ok(rows.every(x=>Number.isFinite(x.ionizationEnergyEv)&&x.ionizationEnergyEv>0&&x.sourceReportedValue));
}
assert.equal(selectedIonization.records.find(x=>x.id==='na-ie1').ionizationEnergyEv,5.13907696);
assert.equal(selectedIonization.records.find(x=>x.id==='na-ie2').ionizationEnergyEv,47.28636);
assert.equal(nist.recordCount,321);
assert.deepEqual(nist.stages.map(x=>x.available),[108,107,106]);
assert.equal(nist.records.filter(x=>x.ionizationStage===1).length,108);
assert.equal(nist.records.filter(x=>x.ionizationStage===2).length,107);
assert.equal(nist.records.filter(x=>x.ionizationStage===3).length,106);
assert.equal(nist.records.find(x=>x.id==='H-IE1').sourceNotation,'parentheses');
assert.equal(nist.records.find(x=>x.id==='Hs-IE1').sourceNotation,'square-bracket');
assert.ok(nist.records.find(x=>x.id==='H-IE1').uncertaintyEv>0);
assert.ok(nist.records.every(x=>x.sourceReportedValue&&x.bibliographicCode!==undefined));
assert.equal(abundance.records.length,118);
assert.equal(abundance.coverage.sourceElements,94);
assert.equal(Object.keys(abundance.coverage.sourceColumns).length,13);
assert.equal(abundance.coverage.availableSourceValues,780);
assert.equal(abundance.coverage.sourceColumns.C1.available,88);
assert.equal(abundance.coverage.sourceColumns.C1.missing,30);
assert.equal(abundance.records.find(x=>x.symbol==='H').earthContinentalCrust.C1.numericValue,0.0014);
assert.ok(abundance.records.filter(x=>x.atomicNumber>=95).every(x=>
 Object.values(x.earthContinentalCrust).every(v=>v.numericValue===null)&&
 Object.values(x.earthUpperCrust).every(v=>v.numericValue===null)&&
 Object.values(x.seaWater).every(v=>v.numericValue===null)&&
 Object.values(x.sunAndSolarSystem).every(v=>v.numericValue===null)
));
assert.equal(abundance.license,'CC BY-SA 4.0; attribution and share-alike obligations apply.');
assert.equal(conductivity.recordCount,13);
assert.ok(conductivity.records.every(x=>x.solvent==='water'&&x.temperatureK===298.15&&x.concentrationLimit==='infinite dilution'&&x.limitingIonicMolarConductivitySPerM2Mol>0));
assert.ok(Math.abs(conductivity.records.find(x=>x.ion==='Na+').limitingIonicMolarConductivitySPerM2Mol-0.00501)<1e-9);
const prop=(id)=>registry.properties.find(x=>x.id===id);
assert.equal(prop('ionic_radius').valuesInPhase8,true);
assert.equal(prop('first_ionization_energy').valuesInPhase8,true);
assert.equal(prop('successive_ionization_energies').valuesInPhase8,true);
assert.equal(prop('elemental_abundance').valuesInPhase8,true);
assert.equal(prop('molar_conductivity').valuesInPhase8,true);
assert.ok(prop('ionic_radius').primarySourceIds.includes('shannon-ionic-radii-1976'));
assert.ok(prop('first_ionization_energy').primarySourceIds.includes('nist-asd-ionization-stages-h-ds'));
assert.ok(prop('successive_ionization_energies').supplementalSourceIds.includes('nist-asd-ionization-stages-h-ds'));
assert.ok(prop('elemental_abundance').supplementalSourceIds.includes('wikipedia-element-abundance-data-page-2025'));
assert.ok(prop('molar_conductivity').supplementalSourceIds.includes('atkins-limiting-ionic-conductivities-2023'));
assert.equal(trend.coverage.nistFirstIonizationEnergyEv.available,108);
assert.equal(trend.coverage.nistFirstIonizationEnergyEv.missing,10);
assert.equal(audit.summary.ShannonIonicRadiusRecords,492);
assert.equal(audit.summary.NISTIonizationRecords,321);
assert.equal(audit.summary.abundanceNumericValues,780);
assert.equal(audit.summary.limitingIonicConductivityRecords,13);
for(const id of ['radius-select','radius-search','ie-element','ie-chart','ie-table','conductivity-select','conductivity-value','abundance-column','abundance-search','abundance-coverage','abundance-table'])assert.ok(html.includes('id="'+id+'"'),'missing Phase 8 UI control '+id);
assert.match(html,/Source-separated columns now cover bulk\/upper crust, seawater, the Sun and Solar System/);
assert.match(js,/mergeIonization/);
assert.match(js,/nist-ionization-energies\.v1\.json/);
assert.match(js,/elemental-abundance\.v1\.json/);
assert.match(js,/abundance-source/);
assert.match(js,/createElement/);
assert.doesNotMatch(js,/\.innerHTML\s*=/);
assert.match(mainHtml,/value="nistFirstIonizationEnergyEv"/);
assert.match(mainJs,/label: "First ionization energy \(NIST ASD v5\.12\)"/);
assert.match(mainJs,/nistFirstIonizationEnergyEv/);
assert.match(sw,/vsh-pyq-core-v40/);
for(const asset of [
 'ionic-radii.v1.json','successive-ionization-energies.v1.json','nist-ionization-energies.v1.json',
 'elemental-abundance.v1.json','limiting-ionic-conductivities.v1.json',
 'ion-properties-lab.html','ion-properties-lab.js'
])assert.ok(sw.includes(asset),'missing offline asset '+asset);
console.log(JSON.stringify({result:'PASS',shannonIonicRadii:492,ionicElements:94,nistIonizationStages:[108,107,106],abundanceValues:780,abundanceElements:94,conductivity:13},null,2));
