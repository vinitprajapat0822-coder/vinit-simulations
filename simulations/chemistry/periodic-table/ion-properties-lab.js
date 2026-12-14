(function(){
"use strict";
const DATA="/data/chemistry/periodic-table/";
const $=(id)=>document.getElementById(id);
const state={radii:[],ionization:[],conductivity:[],sources:[]};
function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
function setOptions(select,rows,label,value){
 select.replaceChildren();
 rows.forEach((row,index)=>{const o=node("option","",label(row));o.value=value(row,index);select.appendChild(o);});
}
function sourceUrl(id){const row=state.sources.find(s=>s.id===id);return row?.url||"#";}
function renderRadius(){
 const item=state.radii[$("radius-select").selectedIndex];if(!item)return;
 $("radius-value").textContent=String(item.effectiveIonicRadiusPm);
 const diameter=Math.max(22,Math.min(68,22+(item.effectiveIonicRadiusPm-50)*.23));
 $("radius-sphere").style.width=diameter+"px";$("radius-sphere").style.height=diameter+"px";
 const host=$("radius-context");host.replaceChildren();
 [["Ion",item.ion],["Charge",item.charge>0?"+"+item.charge:String(item.charge)],["Coordination",item.coordinationNumber+" · "+item.geometry],["Spin",item.spinState||"Not specified"]].forEach(([a,b])=>{const box=node("div","context-item");box.append(node("span","",a),node("b","",b));host.appendChild(box);});
 $("radius-note").textContent="Shannon effective ionic radius · source-table digitisation · "+item.validationStatus+". Values depend on oxidation state, coordination and (where relevant) spin.";
 $("radius-source").href=sourceUrl(item.sourceId);
}
function renderIonization(){
 const symbol=$("ie-element").value;const items=state.ionization.filter(r=>r.elementSymbol===symbol).sort((a,b)=>a.ionizationStage-b.ionizationStage);
 $("ie-selected").textContent=symbol||"—";$("ie-count").textContent=String(items.length);
 const chart=$("ie-chart");chart.replaceChildren();const max=Math.max(...items.map(x=>x.ionizationEnergyEv),1);
 items.forEach(item=>{
  const bar=node("div","ie-bar");bar.title="IE "+item.ionizationStage+": "+item.sourceReportedValue+" eV";
  const fill=node("div","ie-bar-fill");fill.style.height=Math.max(2,item.ionizationEnergyEv/max*100)+"%";
  bar.append(fill,node("small","",String(item.ionizationStage)));chart.appendChild(bar);
 });
 const body=$("ie-table");body.replaceChildren();
 items.forEach(item=>{
  const tr=node("tr");
  [String(item.ionizationStage),item.ionBeforeRemoval,item.sourceReportedValue,item.sourceNotation].forEach(v=>tr.appendChild(node("td","",v)));
  body.appendChild(tr);
 });
}
function renderConductivity(){
 const ion=$("conductivity-select").value;const item=state.conductivity.find(r=>r.ion===ion);if(!item)return;
 $("conductivity-value").textContent=item.limitingIonicMolarConductivitySPerM2Mol.toFixed(5);
 const host=$("conductivity-context");host.replaceChildren();
 [["Ion",item.ion],["Charge",item.charge>0?"+"+item.charge:String(item.charge)],["Solvent",item.solvent],["Temperature",item.temperatureK+" K"],["Concentration",item.concentrationLimit],["Source status",item.validationStatus]].forEach(([a,b])=>{const box=node("div","context-item");box.append(node("span","",a),node("b","",b));host.appendChild(box);});
 $("conductivity-note").textContent="Legacy equivalent unit: "+item.limitingIonicMolarConductivitySCm2PerMol.toFixed(2)+" S cm² mol⁻¹. Applies at infinite dilution in water at 298.15 K.";
}
async function load(){
 try{
  const [a,b,c,s]=await Promise.all(["ionic-radii.v1.json","successive-ionization-energies.v1.json","limiting-ionic-conductivities.v1.json","sources.v1.json"].map(name=>fetch(DATA+name).then(r=>{if(!r.ok)throw new Error(name+" · HTTP "+r.status);return r.json();})));
  state.radii=a.records;state.ionization=b.records;state.conductivity=c.records;state.sources=s.sources;
  setOptions($("radius-select"),state.radii,r=>r.ion+" · CN "+r.coordinationNumber+(r.spinState?" · "+r.spinState:""),r=>r.id);
  setOptions($("ie-element"),b.elements,r=>r.symbol+" · Z="+r.atomicNumber,r=>r.symbol);
  setOptions($("conductivity-select"),state.conductivity,r=>r.ion,r=>r.ion);
  renderRadius();renderIonization();renderConductivity();
 }catch(error){
  ["radius-value","ie-selected","conductivity-value"].forEach(id=>$(id).textContent="Unavailable");
  $("radius-note").textContent=error.message;
  $("ie-table").replaceChildren(node("tr").appendChild(node("td","","Could not load data: "+error.message)).parentElement);
 }
}
$("radius-select").addEventListener("change",renderRadius);
$("ie-element").addEventListener("change",renderIonization);
$("conductivity-select").addEventListener("change",renderConductivity);
load();
})();