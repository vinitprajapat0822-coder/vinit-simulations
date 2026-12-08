(function(){
"use strict";
if(document.body.dataset.vshVectorAdvanced==="ready")return;
document.body.dataset.vshVectorAdvanced="ready";
function initialize(){
 const Model=window.VSHVector2DModel,main=document.querySelector("main");
 if(!Model||!main||document.getElementById("v2-workspace"))return;
 const layout=main.querySelector(".layout"),host=document.createElement("section");
 host.id="v2-workspace";host.className="v2-workspace";host.setAttribute("aria-labelledby","v2-title");
 host.innerHTML=[
 '<div class="v2-head"><div><span class="v2-kicker">Vector operations · Component method</span><h2 id="v2-title">2D Vector Analysis Studio</h2><p>Use signed x/y components. Compare addition and subtraction, inspect dot/cross products, projections, and the geometric area encoded by two vectors.</p></div><span class="v2-tag">ANALYTICAL MODEL</span></div>',
 '<div class="v2-layout"><section class="v2-controls" aria-label="Vector component controls"><h3 class="v2-section-title">Input components</h3><div class="v2-vector-pair">',
 '<div class="v2-vector-card" style="--v2-vector-color:#63e6ff"><h3><i class="v2-dot"></i>Vector A</h3><div class="v2-field"><label for="v2-ax">Aₓ</label><output id="v2-ax-value" for="v2-ax">8.0</output><input id="v2-ax" type="range" min="-10" max="10" step=".5" value="8"></div><div class="v2-field"><label for="v2-ay">Aᵧ</label><output id="v2-ay-value" for="v2-ay">0.0</output><input id="v2-ay" type="range" min="-10" max="10" step=".5" value="0"></div></div>',
 '<div class="v2-vector-card" style="--v2-vector-color:#c09aff"><h3><i class="v2-dot"></i>Vector B</h3><div class="v2-field"><label for="v2-bx">Bₓ</label><output id="v2-bx-value" for="v2-bx">3.0</output><input id="v2-bx" type="range" min="-10" max="10" step=".5" value="3"></div><div class="v2-field"><label for="v2-by">Bᵧ</label><output id="v2-by-value" for="v2-by">4.0</output><input id="v2-by" type="range" min="-10" max="10" step=".5" value="4"></div></div></div>',
 '<div class="v2-select-row"><label for="v2-operation">Displayed operation<select id="v2-operation"><option value="sum">A + B · Resultant</option><option value="difference">A − B · Difference</option></select></label><label for="v2-preset">Vector preset<select id="v2-preset"><option value="classic">3–4–5 components</option><option value="orthogonal">Perpendicular vectors</option><option value="parallel">Parallel vectors</option><option value="opposite">Antiparallel vectors</option><option value="cancellation">Exact cancellation</option><option value="quadrant">Mixed-sign / quadrant check</option></select></label></div>',
 '<div class="v2-options"><label class="v2-check"><input id="v2-show-components" type="checkbox" checked>Show component projections</label><label class="v2-check"><input id="v2-show-construction" type="checkbox" checked>Show vector construction</label></div><div class="v2-actions"><button class="v2-button primary" id="v2-reset" type="button">Reset vectors</button><button class="v2-button" id="v2-clear-preset" type="button">Custom mode</button></div></section>',
 '<section class="v2-visual" aria-label="Vector diagram and live measurements"><div class="v2-canvas-wrap"><canvas id="v2-canvas" width="900" height="500" role="img" aria-label="Coordinate plane showing vectors A, B and the selected vector operation"></canvas></div>',
 '<div class="v2-legend"><span><i style="--v2-legend-color:#63e6ff"></i>A</span><span><i style="--v2-legend-color:#c09aff"></i>B</span><span><i style="--v2-legend-color:#7cf0bd"></i>Selected result</span><span><i style="--v2-legend-color:#fbbf24"></i>Component / construction</span></div>',
 '<div class="v2-reading" aria-live="polite" aria-atomic="true"><h3 class="v2-section-title">Live vector diagnostics</h3><div class="v2-results" id="v2-results"></div><p class="v2-summary" id="v2-summary"></p><div class="v2-formulas"><code>R = A + B</code><code>D = A − B</code><code>A·B = AₓBₓ + AᵧBᵧ</code><code>A×B = (AₓBᵧ − AᵧBₓ)k</code><code>projᵦ A = [(A·B)/|B|²]B</code></div></div></section></div>'
 ].join("");
 if(layout&&layout.parentNode)layout.insertAdjacentElement("afterend",host);else main.appendChild(host);
 const ids=["v2-ax","v2-ay","v2-bx","v2-by"];
 const input=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
 const output=Object.fromEntries(ids.map(id=>[id,document.getElementById(id+"-value")]));
 const operation=document.getElementById("v2-operation"),preset=document.getElementById("v2-preset");
 const showComponents=document.getElementById("v2-show-components"),showConstruction=document.getElementById("v2-show-construction");
 const results=document.getElementById("v2-results"),summary=document.getElementById("v2-summary"),canvas=document.getElementById("v2-canvas");
 const reset=document.getElementById("v2-reset"),custom=document.getElementById("v2-clear-preset");
 const presets={classic:[8,0,3,4],orthogonal:[6,0,0,8],parallel:[3,4,6,8],opposite:[6,0,-4,0],cancellation:[5,-3,-5,3],quadrant:[-4,3,2,-5]};
 function read(){return{ax:+input["v2-ax"].value,ay:+input["v2-ay"].value,bx:+input["v2-bx"].value,by:+input["v2-by"].value,operation:operation.value,showComponents:showComponents.checked,showConstruction:showConstruction.checked};}
 function fmt(v,d){return Number.isFinite(v)?(Object.is(v,-0)?0:v).toFixed(d===undefined?2:d):"—";}
 function putMetric(label,value){const card=document.createElement("div"),name=document.createElement("span"),val=document.createElement("strong");card.className="v2-result";name.textContent=label;val.textContent=value;card.append(name,val);results.appendChild(card);}
 function applyPreset(name){const data=presets[name];if(!data)return;ids.forEach((id,i)=>input[id].value=String(data[i]));preset.value=name;renderNow();}
 function colors(){const s=getComputedStyle(document.body);return{a:s.getPropertyValue("--cyan").trim()||"#63e6ff",b:s.getPropertyValue("--purple").trim()||"#c09aff",r:s.getPropertyValue("--green").trim()||"#7cf0bd",gold:"#fbbf24",axis:"rgba(190,210,235,.34)",grid:"rgba(160,185,220,.09)"};}
 let engine=null;
 const manager=new CanvasManager(canvas,{maxDpr:1.75,onResize:function(){if(engine)engine.renderNow();}});
 const ctx=manager.context;
 function arrow(x1,y1,x2,y2,color,label){const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);if(len<1)return;const angle=Math.atan2(dy,dx),head=Math.min(13,Math.max(7,len*.12));ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=3;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-head*Math.cos(angle-Math.PI/6),y2-head*Math.sin(angle-Math.PI/6));ctx.lineTo(x2-head*Math.cos(angle+Math.PI/6),y2-head*Math.sin(angle+Math.PI/6));ctx.closePath();ctx.fill();ctx.shadowColor=color;ctx.shadowBlur=9;ctx.font="700 12px system-ui";ctx.fillText(label,x2+(dx>=0?7:-25),y2+(dy<=0?-8:16));ctx.restore();}
 function draw(state){const w=manager.width,h=manager.height,r=Model.analyze(state),vectors=[r.A,r.B,r.selected],bound=Math.max(2,...vectors.flatMap(v=>[Math.abs(v.x),Math.abs(v.y)]))*1.18,scale=Math.max(5,Math.min(w*.42/bound,h*.37/bound)),ox=w*.5,oy=h*.53,c=colors();ctx.clearRect(0,0,w,h);ctx.fillStyle="#091321";ctx.fillRect(0,0,w,h);
  const gap=(bound>12?4:bound>6?2:1)*scale;ctx.strokeStyle=c.grid;ctx.lineWidth=1;if(gap>8){for(let x=ox%gap;x<w;x+=gap){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}for(let y=oy%gap;y<h;y+=gap){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}}
  ctx.strokeStyle=c.axis;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(18,oy);ctx.lineTo(w-18,oy);ctx.moveTo(ox,18);ctx.lineTo(ox,h-18);ctx.stroke();ctx.fillStyle="rgba(220,232,250,.58)";ctx.font="10px system-ui";ctx.fillText("+x",w-32,oy-8);ctx.fillText("+y",ox+8,18);ctx.fillText("O",ox+7,oy+14);
  const point=v=>({x:ox+v.x*scale,y:oy-v.y*scale}),origin={x:ox,y:oy},a=point(r.A),b=point(r.B),end=point(r.selected);
  if(state.showConstruction){ctx.save();ctx.strokeStyle=c.gold;ctx.globalAlpha=.58;ctx.setLineDash([5,5]);ctx.lineWidth=1.5;if(state.operation==="sum"){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(end.x,end.y);ctx.moveTo(b.x,b.y);ctx.lineTo(end.x,end.y);ctx.stroke();}else{const negB=point({x:-r.B.x,y:-r.B.y});ctx.beginPath();ctx.moveTo(origin.x,origin.y);ctx.lineTo(negB.x,negB.y);ctx.moveTo(negB.x,negB.y);ctx.lineTo(end.x,end.y);ctx.stroke();}ctx.restore();}
  if(state.showComponents){ctx.save();ctx.strokeStyle=c.gold;ctx.globalAlpha=.52;ctx.setLineDash([3,4]);ctx.lineWidth=1;[r.A,r.B,r.selected].forEach(v=>{const q=point(v);ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(q.x,oy);ctx.moveTo(q.x,q.y);ctx.lineTo(ox,q.y);ctx.stroke();});ctx.restore();}
  arrow(origin.x,origin.y,a.x,a.y,c.a,"A");arrow(origin.x,origin.y,b.x,b.y,c.b,"B");arrow(origin.x,origin.y,end.x,end.y,c.r,state.operation==="sum"?"R = A + B":"D = A − B");
 }
 function relation(r){if(r.relation==="zero-vector")return"At least one vector is zero; its direction and the angle between vectors are undefined.";if(r.relation==="parallel")return"A and B are parallel and point in the same direction. Their cross product is zero.";if(r.relation==="antiparallel")return"A and B are antiparallel; their dot product is negative and cross product is zero.";if(r.relation==="perpendicular")return"A and B are perpendicular. Their dot product is zero and |A × B| gives parallelogram area.";return"A and B are oblique; the dot product measures alignment and the signed cross product gives orientation and area.";}
 function readout(r,s){results.replaceChildren();putMetric("|A|",fmt(r.magnitudeA)+" u");putMetric("|B|",fmt(r.magnitudeB)+" u");putMetric("Angle between vectors",r.angleBetween===null?"Undefined":fmt(r.angleBetween,1)+"°");putMetric("A · B",fmt(r.dot)+" u²");putMetric("A × B (signed z)",fmt(r.cross)+" u²");putMetric("Parallelogram area",fmt(r.parallelogramArea)+" u²");putMetric("|A + B|",fmt(r.magnitudeSum)+" u");putMetric("|A − B|",fmt(r.magnitudeDifference)+" u");putMetric("Selected magnitude",fmt(r.selectedMagnitude)+" u");putMetric("Selected direction",r.selectedDirection===null?"Undefined":fmt(r.selectedDirection,1)+"°");putMetric("Scalar projection A on B",r.scalarProjectionAonB===null?"Undefined":fmt(r.scalarProjectionAonB)+" u");putMetric("|Vector projection A on B|",r.projectionAonB===null?"Undefined":fmt(Math.hypot(r.projectionAonB.x,r.projectionAonB.y))+" u");summary.textContent=relation(r)+" "+(s.operation==="sum"?"A + B":"A − B")+" = ("+fmt(r.selected.x)+", "+fmt(r.selected.y)+"); direction "+(r.selectedDirection===null?"is undefined for the zero vector.":fmt(r.selectedDirection,1)+"° anticlockwise from +x.");}
 function renderNow(){const s=read();ids.forEach(id=>output[id].textContent=fmt(+input[id].value,1));const r=Model.analyze(s);draw(s);readout(r,s);host.dataset.state="ready";}
 engine=new SimulationEngine({update:function(){return false;},render:function(){draw(read());},onReset:function(){},onStateChange:function(){}});
 ids.forEach(id=>input[id].addEventListener("input",function(){preset.value="";renderNow();}));
 [operation,showComponents,showConstruction].forEach(node=>{node.addEventListener("input",renderNow);node.addEventListener("change",renderNow);});
 preset.addEventListener("change",function(){if(preset.value)applyPreset(preset.value);});
 reset.addEventListener("click",function(){operation.value="sum";applyPreset("classic");});
 custom.addEventListener("click",function(){preset.value="";});
 engine.reset();renderNow();
 window.addEventListener("pagehide",function(event){if(event.persisted)return;engine.destroy();manager.destroy();});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initialize,{once:true});else initialize();
})();
