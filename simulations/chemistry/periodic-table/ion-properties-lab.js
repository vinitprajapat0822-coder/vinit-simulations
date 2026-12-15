(function(){
"use strict";
const DATA="/data/chemistry/periodic-table/";
const $=(id)=>document.getElementById(id);
const state={radii:[],visibleRadii:[],ionization:[],conductivity:[],abundance:[],abundanceMeta:{},sources:[]};
const ABUNDANCE_COLUMNS=[
 {id:"C1",group:"earthContinentalCrust",label:"Bulk crust · CRC Handbook",unit:"kg element / kg rock"},
 {id:"C2",group:"earthContinentalCrust",label:"Bulk crust · Kaye & Laby",unit:"kg element / kg rock"},
 {id:"C3",group:"earthContinentalCrust",label:"Bulk crust · Greenwood",unit:"kg element / kg rock"},
 {id:"C4",group:"earthContinentalCrust",label:"Bulk crust · Ahrens (Taylor)",unit:"kg element / kg rock"},
 {id:"C5",group:"earthContinentalCrust",label:"Bulk crust · Ahrens (Wänke)",unit:"kg element / kg rock"},
 {id:"C6",group:"earthContinentalCrust",label:"Bulk crust · Ahrens (Weaver)",unit:"kg element / kg rock"},
 {id:"U1",group:"earthUpperCrust",label:"Upper crust · Ahrens (Taylor)",unit:"kg element / kg rock"},
 {id:"U2",group:"earthUpperCrust",label:"Upper crust · Ahrens (Shaw)",unit:"kg element / kg rock"},
 {id:"W1",group:"seaWater",label:"Seawater · CRC Handbook",unit:"kg element / litre seawater"},
 {id:"W2",group:"seaWater",label:"Seawater · Kaye & Laby",unit:"kg element / litre seawater"},
 {id:"S1",group:"sunAndSolarSystem",label:"Sun · Kaye & Laby",unit:"atom count relative to Si = 1"},
 {id:"Y1",group:"sunAndSolarSystem",label:"Solar System · Kaye & Laby",unit:"atom count relative to Si = 1"},
 {id:"Y2",group:"sunAndSolarSystem",label:"Solar System · Ahrens",unit:"atom count relative to Si = 1"}
];
function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=String(text);return el;}
function setOptions(select,rows,label,value){
 select.replaceChildren();
 rows.forEach((row,index)=>{const o=node("option","",label(row,index));o.value=value(row,index);select.appendChild(o);});
}
function sourceUrl(id){return state.sources.find(s=>s.id===id)?.url||"#";}
function cleanCharge(value){
 if(value===null||value===undefined)return "Not reported";
 if(value===0)return "0";
 return value>0?"+"+value:String(value);
}
function radiusMatches(row,q){
 if(!q)return true;
 const terms=[row.ion,row.elementSymbol,row.atomicNumber,row.charge,row.coordinationLabel,row.coordinationNumber,
  row.coordinationGeometryCode,row.coordinationGeometry,row.geometry,row.spinState,row.spinStateSourceLabel,
  row.effectiveIonicRadiusPm,row.crystalRadiusPm];
 return terms.some(x=>String(x??"").toLowerCase().includes(q));
}
function filterRadii(){
 const select=$("radius-select");
 const previous=select.value;
 const query=$("radius-search").value.trim().toLowerCase();
 state.visibleRadii=state.radii.filter(row=>radiusMatches(row,query));
 setOptions(select,state.visibleRadii,
  row=>row.ion+" · CN "+(row.coordinationLabel||"not specified")+
   (row.spinState?" · "+row.spinState:"")+
   " · "+(Number.isFinite(row.effectiveIonicRadiusPm)?row.effectiveIonicRadiusPm:"—")+" pm",
  row=>row.id);
 if(!state.visibleRadii.some(row=>row.id===previous)&&state.visibleRadii.length)select.value=state.visibleRadii[0].id;
 if(!state.visibleRadii.length){
  const option=node("option","","No matching ion records");option.value="";select.appendChild(option);
 }
 renderRadius();
}
function renderRadius(){
 const item=state.visibleRadii.find(row=>row.id===$("radius-select").value);
 if(!item){
  $("radius-value").textContent="—";
  $("radius-context").replaceChildren(node("p","context-empty","No matching Shannon record. Clear the filter or change the search."));
  $("radius-note").textContent="No value is inferred for an ion/coordination combination absent from the source table.";
  $("radius-source").href=sourceUrl("shannon-ionic-radii-1976");
  return;
 }
 $("radius-value").textContent=Number.isFinite(item.effectiveIonicRadiusPm)?String(item.effectiveIonicRadiusPm):"Not reported";
 const radius=Number.isFinite(item.effectiveIonicRadiusPm)?Math.abs(item.effectiveIonicRadiusPm):0;
 const diameter=Math.max(22,Math.min(68,22+(radius-50)*.23));
 $("radius-sphere").style.width=diameter+"px";$("radius-sphere").style.height=diameter+"px";
 const host=$("radius-context");host.replaceChildren();
 [
  ["Ion",item.ion],["Charge",cleanCharge(item.charge)],
  ["Coordination",item.coordinationLabel||"Not specified"],
  ["Geometry",item.geometry||"Not specified"],
  ["Spin",item.spinState||"Not specified"],
  ["Crystal radius",Number.isFinite(item.crystalRadiusPm)?item.crystalRadiusPm+" pm":"Not reported"]
 ].forEach(([label,value])=>{const box=node("div","context-item");box.append(node("span","",label),node("b","",value));host.appendChild(box);});
 $("radius-note").textContent="Shannon Table 1 digitisation · "+item.validationStatus+
  ". Effective ionic radius and crystal radius are convention-dependent; compare only matching charge, coordination and spin. The sphere is schematic, not to scale.";
 $("radius-source").href=sourceUrl(item.sourceId);
}
function mergeIonization(nist,selected){
 const merged=new Map();
 (nist.records||[]).forEach(row=>{
  merged.set(row.elementSymbol+"-"+row.ionizationStage,{
   ...row,ionBeforeRemoval:row.ionBeforeElectronRemoval,
   sourceNotation:row.sourceNotation||"unbracketed",
   dataOrigin:"NIST ASD v5.12 · stages I–III"
  });
 });
 (selected.records||[]).forEach(row=>{
  if(row.ionizationStage<=3)return;
  merged.set(row.elementSymbol+"-"+row.ionizationStage,{
   ...row,dataOrigin:"NIST ASD v5.12 · selected longer sequence"
  });
 });
 return [...merged.values()].sort((a,b)=>a.atomicNumber-b.atomicNumber||a.ionizationStage-b.ionizationStage);
}
function renderIonization(){
 const symbol=$("ie-element").value;
 const items=state.ionization.filter(row=>row.elementSymbol===symbol).sort((a,b)=>a.ionizationStage-b.ionizationStage);
 $("ie-selected").textContent=symbol||"—";$("ie-count").textContent=String(items.length);
 const chart=$("ie-chart");chart.replaceChildren();
 if(!items.length){
  chart.appendChild(node("p","context-empty","NIST does not currently list an imported value for this element."));
  $("ie-table").replaceChildren();
  return;
 }
 const max=Math.max(...items.map(row=>row.ionizationEnergyEv),1);
 items.forEach(item=>{
  const bar=node("div","ie-bar");
  bar.title="IE "+item.ionizationStage+": "+item.sourceReportedValue+" eV · "+(item.sourceNotation||"source qualifier unavailable");
  const fill=node("div","ie-bar-fill");
  fill.style.height=Math.max(2,item.ionizationEnergyEv/max*100)+"%";
  bar.append(fill,node("small","",String(item.ionizationStage)));chart.appendChild(bar);
 });
 const body=$("ie-table");body.replaceChildren();
 items.forEach(item=>{
  const tr=node("tr");
  const uncertainty=Number.isFinite(item.uncertaintyEv)?item.uncertaintyEv.toExponential(2):"Not reported";
  [String(item.ionizationStage),item.ionBeforeRemoval||"—",item.sourceReportedValue||String(item.ionizationEnergyEv),
   uncertainty,item.sourceNotation||"Not reported",item.bibliographicCode||"—"].forEach(value=>tr.appendChild(node("td","",value)));
  tr.title=item.dataOrigin||"NIST ASD";
  body.appendChild(tr);
 });
}
function renderConductivity(){
 const ion=$("conductivity-select").value;
 const item=state.conductivity.find(row=>row.ion===ion);if(!item)return;
 $("conductivity-value").textContent=item.limitingIonicMolarConductivitySPerM2Mol.toFixed(5);
 const host=$("conductivity-context");host.replaceChildren();
 [
  ["Ion",item.ion],["Charge",cleanCharge(item.charge)],["Solvent",item.solvent],
  ["Temperature",item.temperatureK+" K"],["Concentration",item.concentrationLimit],
  ["Source status",item.validationStatus||"Selected reference value"]
 ].forEach(([label,value])=>{const box=node("div","context-item");box.append(node("span","",label),node("b","",value));host.appendChild(box);});
 $("conductivity-note").textContent="Legacy unit: "+item.limitingIonicMolarConductivitySCm2PerMol.toFixed(2)+
  " S cm² mol⁻¹. This selected ionic value applies at infinite dilution in water at 298.15 K; finite-concentration solution conductivity differs.";
}
function abundanceCell(row,config){
 return row&&row[config.group]&&row[config.group][config.id]||{rawValue:null,numericValue:null};
}
function renderAbundance(){
 const config=ABUNDANCE_COLUMNS.find(x=>x.id===$("abundance-column").value)||ABUNDANCE_COLUMNS[0];
 const available=state.abundance.map(row=>({row,cell:abundanceCell(row,config)}))
  .filter(entry=>Number.isFinite(entry.cell.numericValue));
 const missing=118-available.length;
 $("abundance-coverage").textContent=available.length+" / 118 source values · "+missing+" missing";
 $("abundance-unit").textContent=config.unit;
 const meta=state.abundanceMeta[config.id];
 $("abundance-note").textContent=(meta?.description||config.label)+
  ". Source-specific estimate; raw table token is preserved. Blank values remain missing and different columns are not averaged.";
 $("abundance-source").href=sourceUrl("wikipedia-element-abundance-data-page-2025");
 const query=$("abundance-search").value.trim().toLowerCase();
 const filtered=available.filter(({row})=>
  !query||row.symbol.toLowerCase().includes(query)||String(row.atomicNumber).includes(query)
 ).sort((a,b)=>b.cell.numericValue-a.cell.numericValue);
 const body=$("abundance-table");body.replaceChildren();
 if(!filtered.length){
  const tr=node("tr");const td=node("td","","No sourced value matches this search.");td.colSpan=4;tr.appendChild(td);body.appendChild(tr);return;
 }
 filtered.forEach(({row,cell})=>{
  const tr=node("tr");
  const numeric=cell.numericValue;
  const display=Number.isFinite(numeric)?numeric.toExponential(4):"—";
  [String(row.atomicNumber),row.symbol,display,cell.rawValue||"—"].forEach(value=>tr.appendChild(node("td","",value)));
  body.appendChild(tr);
 });
}
async function load(){
 try{
  const names=["ionic-radii.v1.json","successive-ionization-energies.v1.json","limiting-ionic-conductivities.v1.json",
   "sources.v1.json","nist-ionization-energies.v1.json","elemental-abundance.v1.json"];
  const payload=await Promise.all(names.map(name=>fetch(DATA+name).then(response=>{
   if(!response.ok)throw new Error(name+" · HTTP "+response.status);return response.json();
  })));
  const [radii,selectedIonization,conductivity,sources,nist,abundance]=payload;
  state.radii=radii.records;state.conductivity=conductivity.records;state.sources=sources.sources;
  state.ionization=mergeIonization(nist,selectedIonization);
  state.abundance=abundance.records;state.abundanceMeta=abundance.coverage.sourceColumns;
  filterRadii();
  const byElement=new Map();
  state.ionization.forEach(row=>{if(!byElement.has(row.elementSymbol))byElement.set(row.elementSymbol,{symbol:row.elementSymbol,name:row.elementName||row.elementSymbol,atomicNumber:row.atomicNumber});});
  const elements=[...byElement.values()].sort((a,b)=>a.atomicNumber-b.atomicNumber);
  setOptions($("ie-element"),elements,row=>row.symbol+" · "+row.name+" · Z="+row.atomicNumber,row=>row.symbol);
  setOptions($("conductivity-select"),state.conductivity,row=>row.ion,row=>row.ion);
  setOptions($("abundance-column"),ABUNDANCE_COLUMNS,row=>row.id+" · "+row.label,row=>row.id);
  renderIonization();renderConductivity();renderAbundance();
 }catch(error){
  ["radius-value","ie-selected","conductivity-value"].forEach(id=>$(id).textContent="Unavailable");
  $("radius-note").textContent=error.message;
  $("abundance-note").textContent="Could not load abundance data: "+error.message;
  $("ie-table").replaceChildren();
  const tr=node("tr"),td=node("td","","Could not load data: "+error.message);td.colSpan=6;tr.appendChild(td);$("ie-table").appendChild(tr);
 }
}
$("radius-select").addEventListener("change",renderRadius);
$("radius-search").addEventListener("input",filterRadii);
$("ie-element").addEventListener("change",renderIonization);
$("conductivity-select").addEventListener("change",renderConductivity);
$("abundance-column").addEventListener("change",renderAbundance);
$("abundance-search").addEventListener("input",renderAbundance);
load();
})();