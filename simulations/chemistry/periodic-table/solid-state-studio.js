import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  resolveVisualProfile, configureStudioRenderer, createStudioEnvironment,
  addStudioLighting, applyStudioSceneProfile, makeAtomMaterial, makeBondMaterial, makeDensityMaterial,
  describeVisualProfile
} from "./scientific-scene-quality.js?v=1";
import { ScientificSonifier, mapWavelengthToAudiblePitch } from "./scientific-audio-engine.js?v=1";
const sonifier = new ScientificSonifier();
(function(){
"use strict";
const root=document.getElementById("scene-root");if(!root)return;const $=(id)=>document.getElementById(id);
const ui={fallback:$("fallback-canvas"),status:$("render-status"),caption:$("scene-caption"),title:$("info-title"),text:$("info-text"),source:$("source-link"),structure:$("structure-select"),orbital:$("orbital-select"),spectrum:$("spectrum-select"),lineList:$("line-list"),play:$("audio-play"),pause:$("audio-pause"),stop:$("audio-stop"),mute:$("audio-mute"),volume:$("audio-volume"),audioStatus:$("audio-status"),quality:$("visual-quality"),qualityStatus:$("quality-status"),spatial:$("audio-spatial")};
const state={data:null,spectra:null,mode:"crystal",selectedOrbital:"2p-z",scene:null,camera:null,renderer:null,controls:null,content:null,resizeObserver:null,raf:0,lastFrame:0,samples:[],pixelRatio:1,fallback:false,reduced:matchMedia("(prefers-reduced-motion: reduce)").matches,audio:null,master:null,audioNodes:[],audioTimer:0,audioIndex:0,playing:false,muted:false,envTarget:null,environmentHandle:null,profile:null,lights:null};
const MATERIALS={C:{color:0x9aaec4,radius:.23,metalness:.2,roughness:.24},Na:{color:0xf0c57b,radius:.30,metalness:.62,roughness:.24},Cl:{color:0x80dfad,radius:.30,metalness:.06,roughness:.26},Zn:{color:0x83d7ee,radius:.30,metalness:.75,roughness:.22},S:{color:0xf2ca68,radius:.30,metalness:.1,roughness:.28}};
const ORBITAL_COLORS={"1s":0x6eddf4,"2p-z":0x82aaff,"3d-xy":0xb59cff,"3d-z2":0xf0c77a};
function status(text,kind){ui.status.textContent=text;ui.status.dataset.state=kind||"ready";}
function option(select,value,label){const el=document.createElement("option");el.value=value;el.textContent=label;select.appendChild(el);}
function currentStructure(){return state.data.structures.find(x=>x.id===ui.structure.value)||state.data.structures[0];}
function currentSpectrum(){return state.spectra.species.find(x=>x.id===ui.spectrum.value)||state.spectra.species[0];}
function validate(crystals,spectra){
 if(!crystals||crystals.schemaVersion!=="1.0.0"||!Array.isArray(crystals.structures)||crystals.structures.length!==4)throw Error("Four source-linked crystal records are required.");
 if(!spectra||spectra.schemaVersion!=="1.0.0"||!Array.isArray(spectra.species)||spectra.species.length!==2)throw Error("NIST line register is incomplete.");
 crystals.structures.forEach(s=>{const c=s.unitCell;if(!s.codId||!s.sourceId||!s.cifUrl||!s.spaceGroup||!c)throw Error("A crystal is missing provenance.");if(![c.a,c.b,c.c,c.alpha,c.beta,c.gamma].every(Number.isFinite))throw Error("Invalid unit cell.");if(s.atoms.reduce((n,a)=>n+a.fractional.length,0)!==s.sitesPerConventionalCell)throw Error("Conventional-cell site count mismatch.");s.atoms.forEach(a=>a.fractional.forEach(p=>{if(!Array.isArray(p)||p.length!==3||p.some(v=>!Number.isFinite(v)||v<0||v>=1))throw Error("Fractional site outside unit cell.");}));});
 spectra.species.forEach(s=>{if(!s.sourceId||!s.sourceUrl||!s.lines.length)throw Error("Spectrum has no provenance.");s.lines.forEach(l=>{if(!(l.wavelengthNm>0)||!(l.relativeIntensity>0)||l.wavelengthMedium!=="air")throw Error("Invalid spectral line.");});});
}
function metadata(title,copy,url,note){ui.title.textContent=title;ui.text.textContent=copy;$("visual-note").textContent=note;ui.source.href=url||"#";ui.source.hidden=!url;}
function cellVectors(c){const rad=Math.PI/180,a=new THREE.Vector3(c.a,0,0),g=c.gamma*rad,al=c.alpha*rad,be=c.beta*rad,b=new THREE.Vector3(c.b*Math.cos(g),c.b*Math.sin(g),0),cx=c.c*Math.cos(be),cy=c.c*(Math.cos(al)-Math.cos(be)*Math.cos(g))/Math.sin(g),cz=Math.sqrt(Math.max(0,c.c*c.c-cx*cx-cy*cy));return {a,b,c:new THREE.Vector3(cx,cy,cz)};}
function cart(f,v){return v.a.clone().multiplyScalar(f[0]).add(v.b.clone().multiplyScalar(f[1])).add(v.c.clone().multiplyScalar(f[2]));}
function disposeObject(o){o.traverse(c=>{if(c.geometry)c.geometry.dispose();if(c.material)(Array.isArray(c.material)?c.material:[c.material]).forEach(m=>m.dispose());});}
function clearContent(){if(!state.content)return;while(state.content.children.length){const child=state.content.children[0];state.content.remove(child);disposeObject(child);}}
function crystalSites(s,v){const centre=cart([1,1,1],v),out=[];s.atoms.forEach(group=>group.fractional.forEach(base=>{for(let x=0;x<2;x++)for(let y=0;y<2;y++)for(let z=0;z<2;z++)out.push({element:group.element,position:cart([base[0]+x,base[1]+y,base[2]+z],v).sub(centre)});}));return out;}
function addCellFrame(v){
 const p=(x,y,z)=>cart([x,y,z],v).sub(cart([1,1,1],v));
 const points=[];
 for(let y=0;y<=2;y++)for(let z=0;z<=2;z++)points.push(p(0,y,z),p(2,y,z));
 for(let x=0;x<=2;x++)for(let z=0;z<=2;z++)points.push(p(x,0,z),p(x,2,z));
 for(let x=0;x<=2;x++)for(let y=0;y<=2;y++)points.push(p(x,y,0),p(x,y,2));
 const frame=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0x75d8f5,transparent:true,opacity:state.profile?.highDetail?.42:.3}));
 state.content.add(frame);
 const faces=[
  [[0,0,0],[2,0,0],[2,2,0],[0,2,0]],[[0,0,2],[2,0,2],[2,2,2],[0,2,2]],
  [[0,0,0],[0,2,0],[0,2,2],[0,0,2]],[[2,0,0],[2,2,0],[2,2,2],[2,0,2]],
  [[0,0,0],[2,0,0],[2,0,2],[0,0,2]],[[0,2,0],[2,2,0],[2,2,2],[0,2,2]]
 ];
 const vertices=[],indices=[];
 faces.forEach(face=>{const base=vertices.length/3;face.forEach(vtx=>vertices.push(...p(vtx[0],vtx[1],vtx[2]).toArray()));indices.push(base,base+1,base+2,base,base+2,base+3);});
 const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();
 const glass=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0x3e8eb8,transparent:true,opacity:state.profile?.highDetail?.055:.032,side:THREE.DoubleSide,depthWrite:false}));
 state.content.add(glass);
}
function renderCrystal(s){
 if(!s)return;const v=cellVectors(s.unitCell),sites=crystalSites(s,v);
 if(state.content){clearContent();const groups=new Map();sites.forEach(a=>{if(!groups.has(a.element))groups.set(a.element,[]);groups.get(a.element).push(a);});const dummy=new THREE.Object3D();
 groups.forEach((atoms,e)=>{const style=MATERIALS[e],mesh=new THREE.InstancedMesh(new THREE.SphereGeometry(style.radius,state.profile?.highDetail?52:36,state.profile?.highDetail?40:28),makeAtomMaterial(THREE,style,state.profile),atoms.length);atoms.forEach((a,i)=>{dummy.position.copy(a.position);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=Boolean(state.profile?.shadows);mesh.receiveShadow=Boolean(state.profile?.shadows);state.content.add(mesh);});
 const links=[],cut=s.bondCutoffAngstrom;for(let i=0;i<sites.length;i++)for(let j=i+1;j<sites.length;j++){const d=sites[i].position.distanceTo(sites[j].position);if(d>.05&&d<=cut)links.push({a:sites[i].position,b:sites[j].position,d});}
 if(links.length){const bonds=new THREE.InstancedMesh(new THREE.CylinderGeometry(.035,.035,1,12),makeBondMaterial(THREE,state.profile),links.length),up=new THREE.Vector3(0,1,0);links.forEach((p,i)=>{dummy.position.copy(p.a).add(p.b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(up,p.b.clone().sub(p.a).normalize());dummy.scale.set(1,p.d,1);dummy.updateMatrix();bonds.setMatrixAt(i,dummy.matrix);});bonds.instanceMatrix.needsUpdate=true;state.content.add(bonds);}
 addCellFrame(v);const max=Math.max(s.unitCell.a,s.unitCell.b,s.unitCell.c)*2;state.camera.position.set(max*1.75,max*1.2,max*1.85);state.controls.target.set(0,0,0);state.controls.minDistance=max*.7;state.controls.maxDistance=max*4;state.controls.update();}
 metadata(s.name+" · "+s.formula,s.spaceGroup.symbol+" (No. "+s.spaceGroup.number+") · "+s.unitCell.a.toFixed(3)+" × "+s.unitCell.b.toFixed(3)+" × "+s.unitCell.c.toFixed(3)+" Å · "+s.sitesPerConventionalCell+" sites/cell",s.cifUrl,s.coordinateMethod+" "+s.conditionsNote+" Atom sizes and connectors are visual encodings, not measured radii or bond orders.");
 ui.caption.textContent="COD "+s.codId+" · 2 × 2 × 2 supercell · "+sites.length+" displayed sites";status(state.fallback?"CANVAS 2D · CRYSTAL DATA":"THREE.JS · CRYSTAL LATTICE ACTIVE",state.fallback?"fallback":"ready");
}
function randomSeed(seed){let x=seed>>>0;return ()=>{x=(x*1664525+1013904223)>>>0;return x/4294967296;};}
function density(type,x,y,z){const r=Math.sqrt(x*x+y*y+z*z);if(r<.0001||r>4.6)return 0;if(type==="1s")return Math.exp(-2*r/1.25);if(type==="2p-z"){const p=r*Math.exp(-r/2.2)*(z/r);return p*p/.52;}if(type==="3d-xy"){const p=Math.exp(-r/3)*x*y;return p*p/5.5;}const p=Math.exp(-r/3)*(3*z*z-r*r);return p*p/72;}
function renderOrbital(){
 const type=state.selectedOrbital,rand=randomSeed(type==="1s"?100:type==="2p-z"?200:type==="3d-xy"?300:400),coords=[],colors=[],target=state.profile?.particleBudget||6400;let tries=0;const baseColor=new THREE.Color(ORBITAL_COLORS[type]);
 while(coords.length/3<target&&tries<target*95){tries++;const x=(rand()-.5)*9,y=(rand()-.5)*9,z=(rand()-.5)*9,probability=density(type,x,y,z);if(rand()<=Math.min(1,probability)){coords.push(x,y,z);const shade=Math.min(1,.42+probability*1.8),color=baseColor.clone().lerp(new THREE.Color(0xffffff),.28*shade).multiplyScalar(shade);colors.push(color.r,color.g,color.b);}}
 if(state.content){clearContent();const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(coords,3));geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));const cloud= new THREE.Points(geo,makeDensityMaterial(THREE,state.profile,.38));state.content.add(cloud);const glowGeo=geo.clone();state.content.add(new THREE.Points(glowGeo,new THREE.PointsMaterial({color:ORBITAL_COLORS[type],size:(state.profile?.particleSize||.06)*2.25,transparent:true,opacity:.10,depthWrite:false,blending:THREE.AdditiveBlending})));state.content.add(new THREE.Mesh(new THREE.SphereGeometry(.15,32,24),new THREE.MeshPhysicalMaterial({color:0xe8f7ff,emissive:0x286b93,emissiveIntensity:1.05,metalness:.22,roughness:.16,clearcoat:1,envMapIntensity:1.3})));const axes=new THREE.AxesHelper(2.4);axes.material.transparent=true;axes.material.opacity=.32;state.content.add(axes);state.camera.position.set(6.2,4.6,7.2);state.controls.target.set(0,0,0);state.controls.minDistance=3.1;state.controls.maxDistance=17;state.controls.update();}
 const names={"1s":"1s · spherical hydrogen-like probability density","2p-z":"2pᶻ · two-lobed hydrogen-like probability density","3d-xy":"3dₓᵧ · four-lobed hydrogen-like probability density","3d-z2":"3dᶻ² · axial hydrogen-like probability density"};
 metadata(names[type],"Analytical hydrogen-like teaching model with schematic radial scale; not a multi-electron wavefunction for a selected element.","https://chem.libretexts.org/Bookshelves/Physical_and_Theoretical_Chemistry_Textbook_Maps/Supplemental_Modules_(Physical_and_Theoretical_Chemistry)/Quantum_Mechanics/09._The_Hydrogen_Atom/Atomic_Orbitals","Probability density is not an electron path, planetary orbit or measured element-specific electron-density map.");
 ui.caption.textContent=coords.length/3+" deterministic density samples · touch/drag to inspect";status(state.fallback?"CANVAS 2D · ORBITAL DATA":"THREE.JS · ORBITAL DENSITY ACTIVE",state.fallback?"fallback":"ready");
}
function colour(w){let r=0,g=0,b=0;if(w<440){r=-(w-440)/60;b=1;}else if(w<490){g=(w-440)/50;b=1;}else if(w<510){g=1;b=-(w-510)/20;}else if(w<580){r=(w-510)/70;g=1;}else if(w<645){r=1;g=-(w-645)/65;}else r=1;return new THREE.Color(Math.max(0,r),Math.max(0,g),Math.max(0,b));}
function renderSpectrum(){
 const s=currentSpectrum(),lines=s.lines.slice().sort((a,b)=>a.wavelengthNm-b.wavelengthNm),low=Math.min(...lines.map(x=>x.wavelengthNm)),high=Math.max(...lines.map(x=>x.wavelengthNm)),max=Math.max(...lines.map(x=>x.relativeIntensity));
 if(state.content){clearContent();const base=new THREE.Mesh(new THREE.BoxGeometry(12,.025,.08),new THREE.MeshStandardMaterial({color:0x597995,metalness:.5,roughness:.35}));base.position.y=-2.15;state.content.add(base);
 lines.forEach(line=>{const x=-5.4+(line.wavelengthNm-low)/Math.max(.001,high-low)*10.8,intensity=Math.sqrt(line.relativeIntensity/max),h=.85+2.6*intensity,c=colour(line.wavelengthNm),bar=new THREE.Mesh(new THREE.CylinderGeometry(.048,.048,h,18),new THREE.MeshPhysicalMaterial({color:c,emissive:c,emissiveIntensity:1.2,roughness:.22,metalness:.08}));bar.position.set(x,-2.15+h/2,0);state.content.add(bar);const glow=new THREE.Mesh(new THREE.SphereGeometry(.12+intensity*.05,18,14),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.75}));glow.position.set(x,-2.15+h,0);state.content.add(glow);});
 state.camera.position.set(0,2.6,10.5);state.controls.target.set(0,-.4,0);state.controls.minDistance=6;state.controls.maxDistance=18;state.controls.update();}
 ui.lineList.replaceChildren();lines.forEach(line=>{const li=document.createElement("li"),label=document.createElement("span"),val=document.createElement("strong");label.textContent=line.label+" · "+line.transition;val.textContent=line.wavelengthNm.toFixed(4)+" nm";li.append(label,val);ui.lineList.appendChild(li);});
 metadata(s.label+" · NIST line positions",s.citation+" "+s.intensityNote,s.sourceUrl,"Air wavelengths are source-reported. Bar heights use NIST table-relative intensity, not universal sample intensity.");
 ui.caption.textContent=lines.length+" NIST lines · "+low.toFixed(3)+"–"+high.toFixed(3)+" nm · air";status(state.fallback?"CANVAS 2D · SPECTRAL DATA":"THREE.JS · SPECTRAL VIEW ACTIVE",state.fallback?"fallback":"ready");
}
function renderCurrent(){if(state.mode==="crystal")renderCrystal(currentStructure());else if(state.mode==="orbital")renderOrbital();else renderSpectrum();if(state.fallback)drawFallback();else renderOnce();}
function randomStars(){const a=[],rand=randomSeed(9371);for(let i=0;i<420;i++){const r=28+rand()*40,p=Math.acos(2*rand()-1),t=rand()*Math.PI*2;a.push(r*Math.sin(p)*Math.cos(t),r*Math.cos(p),r*Math.sin(p)*Math.sin(t));}return a;}
function drawFallback(){
 const c=ui.fallback;if(!c||c.hidden)return;const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight),ratio=Math.min(devicePixelRatio||1,1.4);c.width=w*ratio;c.height=h*ratio;const x=c.getContext("2d");if(!x)return;x.setTransform(ratio,0,0,ratio,0,0);
 const bg=x.createRadialGradient(w*.5,h*.42,4,w*.5,h*.5,w*.8);bg.addColorStop(0,"#142e4b");bg.addColorStop(1,"#020814");x.fillStyle=bg;x.fillRect(0,0,w,h);x.strokeStyle="rgba(120,170,210,.12)";
 for(let p=0;p<w;p+=34){x.beginPath();x.moveTo(p,0);x.lineTo(p,h);x.stroke();}for(let p=0;p<h;p+=34){x.beginPath();x.moveTo(0,p);x.lineTo(w,p);x.stroke();}
 x.fillStyle="#d9eafa";x.font="12px monospace";
 if(state.mode==="crystal"){const s=currentStructure(),v=cellVectors(s.unitCell),sites=crystalSites(s,v),scale=Math.min(w,h)/(Math.max(s.unitCell.a,s.unitCell.b,s.unitCell.c)*3.7);sites.forEach(a=>{const p=a.position,px=w*.5+(p.x-p.z)*scale,py=h*.52+(p.x+p.z-2*p.y)*scale*.48;x.beginPath();x.fillStyle="#"+MATERIALS[a.element].color.toString(16).padStart(6,"0");x.shadowColor=x.fillStyle;x.shadowBlur=10;x.arc(px,py,Math.max(3,scale*.16),0,Math.PI*2);x.fill();x.shadowBlur=0;});x.fillStyle="#d9eafa";x.fillText(s.name+" · COD "+s.codId,16,24);}
 else if(state.mode==="orbital"){const cx=w/2,cy=h/2,r=Math.min(w,h)*.22;x.save();x.translate(cx,cy);x.fillStyle="rgba(109,205,255,.22)";x.shadowColor="#6dcfff";x.shadowBlur=23;if(state.selectedOrbital==="1s"){x.beginPath();x.arc(0,0,r,0,Math.PI*2);x.fill();}else{x.beginPath();x.ellipse(0,-r*.62,r*.42,r*.9,0,0,Math.PI*2);x.ellipse(0,r*.62,r*.42,r*.9,0,0,Math.PI*2);x.fill();if(state.selectedOrbital.startsWith("3d")){x.rotate(Math.PI/4);x.beginPath();x.ellipse(-r*.68,0,r*.62,r*.28,0,0,Math.PI*2);x.ellipse(r*.68,0,r*.62,r*.28,0,0,Math.PI*2);x.fill();}}x.restore();x.fillStyle="#d9eafa";x.fillText(state.selectedOrbital+" · schematic density",16,24);}
 else{const s=currentSpectrum(),lines=s.lines,lo=Math.min(...lines.map(a=>a.wavelengthNm)),hi=Math.max(...lines.map(a=>a.wavelengthNm)),max=Math.max(...lines.map(a=>a.relativeIntensity));lines.forEach(line=>{const px=24+(line.wavelengthNm-lo)/Math.max(1,hi-lo)*(w-48),bar=48+Math.sqrt(line.relativeIntensity/max)*120;x.strokeStyle="#8dcdf2";x.lineWidth=3;x.shadowColor=x.strokeStyle;x.shadowBlur=12;x.beginPath();x.moveTo(px,h*.75);x.lineTo(px,h*.75-bar);x.stroke();x.shadowBlur=0;x.fillStyle="#d9eafa";x.font="9px monospace";x.fillText(line.wavelengthNm.toFixed(2)+" nm",Math.min(w-65,px-25),h*.75+15);});x.fillStyle="#d9eafa";x.font="12px monospace";x.fillText(s.label,16,24);}
}
function fallback(reason){stopLoop();if(state.playing)stopAudio(false,"Audio stopped because the 3D renderer fell back.",true);state.fallback=true;if(state.controls)state.controls.dispose();if(state.renderer){state.renderer.dispose();state.renderer=null;}root.querySelectorAll("canvas").forEach(c=>c.remove());ui.fallback.hidden=false;$("fallback-note").hidden=false;$("fallback-note").textContent="Canvas 2D scientific fallback active. "+reason;status("CANVAS 2D · FALLBACK ACTIVE","fallback");drawFallback();}
function createRenderer(){
 try{state.profile=resolveVisualProfile(ui.quality.value);ui.qualityStatus.textContent=describeVisualProfile(state.profile);state.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance",stencil:false,depth:true});state.pixelRatio=configureStudioRenderer(THREE,state.renderer,root,state.profile);state.renderer.setSize(root.clientWidth||1,root.clientHeight||1,false);root.appendChild(state.renderer.domElement);
 state.renderer.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();fallback("The WebGL context was lost.");});
 state.scene=new THREE.Scene();state.scene.background=new THREE.Color(0x030a17);state.scene.fog=new THREE.FogExp2(0x030a17,.012);state.camera=new THREE.PerspectiveCamera(40,1,.1,250);state.camera.position.set(13,10,15);
 state.controls=new OrbitControls(state.camera,state.renderer.domElement);state.controls.enableDamping=true;state.controls.dampingFactor=.055;state.controls.rotateSpeed=.58;state.controls.zoomSpeed=.78;state.controls.panSpeed=.55;state.controls.autoRotate=false;state.controls.addEventListener("change",renderOnce);
 state.lights=addStudioLighting(THREE,state.scene,state.profile);
 state.environmentHandle=createStudioEnvironment(THREE,state.renderer,state.scene,state.profile);state.envTarget=state.environmentHandle.target;ui.qualityStatus.textContent=describeVisualProfile(state.profile);
 state.content=new THREE.Group();state.scene.add(state.content);const pts=randomStars(),geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(pts,3));state.scene.add(new THREE.Points(geo,new THREE.PointsMaterial({color:0x9acaf2,size:.055,transparent:true,opacity:.48,depthWrite:false})));resize();status("WEBGL2 · "+describeVisualProfile(state.profile));return true;
 }catch(e){fallback(e&&e.message?e.message:"WebGL2 renderer could not be created.");return false;}
}
function resize(){
 if(state.fallback){drawFallback();return;}
 if(!state.renderer)return;
 const nextProfile=resolveVisualProfile(ui.quality.value);
 const profileChanged=!state.profile||
  state.profile.highDetail!==nextProfile.highDetail||
  state.profile.shadows!==nextProfile.shadows||
  state.profile.maxPixelRatio!==nextProfile.maxPixelRatio||
  state.profile.particleBudget!==nextProfile.particleBudget||
  state.profile.particleSize!==nextProfile.particleSize||
  state.profile.environmentIntensity!==nextProfile.environmentIntensity||
  state.profile.exposure!==nextProfile.exposure;
 state.profile=nextProfile;
 if(profileChanged){
  state.pixelRatio=configureStudioRenderer(THREE,state.renderer,root,state.profile);
  applyStudioSceneProfile(state.scene,state.lights,state.profile);
  ui.qualityStatus.textContent=describeVisualProfile(state.profile);
 }else{
  const nextRatio=Math.min(devicePixelRatio||1,state.profile.maxPixelRatio);
  if(Math.abs(nextRatio-state.pixelRatio)>.03){state.pixelRatio=nextRatio;state.renderer.setPixelRatio(nextRatio);}
 }
 const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight);
 state.renderer.setSize(w,h,false);state.camera.aspect=w/h;state.camera.updateProjectionMatrix();
 if(profileChanged)renderCurrent();else renderOnce();
}
function renderOnce(){if(state.renderer&&!state.fallback)state.renderer.render(state.scene,state.camera);}
function frame(now){state.raf=0;if(document.hidden||state.fallback)return;if(state.controls)state.controls.update();if(state.content&&!state.reduced&&state.lastFrame)state.content.rotation.y+=Math.min(.05,(now-state.lastFrame)/1000)*.10;renderOnce();if(state.lastFrame){state.samples.push(now-state.lastFrame);if(state.samples.length>60)state.samples.shift();if(state.samples.length===60)adaptQuality();}state.lastFrame=now;state.raf=requestAnimationFrame(frame);}
function adaptQuality(){if(!state.renderer||state.fallback||!state.profile)return;const avg=state.samples.reduce((a,b)=>a+b,0)/state.samples.length,min=state.profile.mobile?.82:.88,max=state.profile.maxPixelRatio;let next=state.pixelRatio;if(avg>25)next=Math.max(min,next-.10);else if(avg<16)next=Math.min(max,next+.025);if(Math.abs(next-state.pixelRatio)>.015){state.pixelRatio=next;state.renderer.setPixelRatio(next);resize();}}
function startLoop(){if(state.reduced||state.fallback||document.hidden||state.raf){renderOnce();return;}state.raf=requestAnimationFrame(frame);}
function stopLoop(){if(state.raf)cancelAnimationFrame(state.raf);state.raf=0;state.lastFrame=0;}
function stopAudio(reset,message,suspendContext){
 clearTimeout(state.audioTimer);state.audioTimer=0;state.playing=false;sonifier.stop();
 if(reset!==false)state.audioIndex=0;
 ui.audioStatus.textContent=message||(reset===false?"Sonification paused.":"Synthetic sonification stopped; no recording is used.");
 if(suspendContext&&sonifier.context&&sonifier.context.state==="running")sonifier.context.suspend().catch(()=>{});
}
async function playAudio(){
 if(state.playing)return;
 const spectrum=currentSpectrum(),lines=spectrum.lines;
 try{
  await sonifier.unlock();
  sonifier.setVolume(state.muted?0:Number(ui.volume.value));
  sonifier.setSpatial(ui.spatial.checked);
  if(state.audioIndex>=lines.length)state.audioIndex=0;
  state.playing=true;
  const step=async()=>{
   if(!state.playing)return;
   if(state.audioIndex>=lines.length){stopAudio(true,"Sequence complete · source-mapped synthetic sonification, not photon audio or a recording.");return;}
   const index=state.audioIndex,line=lines[index],max=Math.max(...lines.map(x=>x.relativeIntensity));
   const frequency=mapWavelengthToAudiblePitch(line.wavelengthNm,Math.min(...lines.map(x=>x.wavelengthNm)),Math.max(...lines.map(x=>x.wavelengthNm)));
   try{
    await sonifier.playTone({frequency,duration:.23,intensity:.28+.72*Math.sqrt(line.relativeIntensity/max),pan:-.7+1.4*(index/Math.max(1,lines.length-1))});
   }catch(error){
    state.playing=false;
    ui.audioStatus.textContent="Audio could not start: "+(error&&error.message?error.message:"unsupported browser audio feature.");
    return;
   }
   if(!state.playing)return;
   ui.audioStatus.textContent="Line "+(index+1)+"/"+lines.length+" · "+line.label+" · "+line.wavelengthNm.toFixed(4)+" nm → "+frequency.toFixed(0)+" Hz · synthetic mapping"+(sonifier.spatial?" · HRTF":"");
   state.audioIndex++;
   state.audioTimer=setTimeout(()=>{step().catch(error=>{state.playing=false;ui.audioStatus.textContent="Audio could not start: "+(error&&error.message?error.message:"unsupported browser audio feature.");});},265);
  };
  await step();
 }catch(e){
  state.playing=false;
  ui.audioStatus.textContent=e&&e.message?"Audio could not start: "+e.message:"Audio could not start.";
 }
}

function applyVisualQuality(){
 state.profile=resolveVisualProfile(ui.quality.value);
 ui.qualityStatus.textContent=describeVisualProfile(state.profile);
 if(state.fallback||!state.renderer){
  status("CANVAS 2D · "+describeVisualProfile(state.profile),"fallback");
  drawFallback();
  return;
 }
 state.pixelRatio=configureStudioRenderer(THREE,state.renderer,root,state.profile);
 applyStudioSceneProfile(state.scene,state.lights,state.profile);
 state.renderer.setSize(root.clientWidth||1,root.clientHeight||1,false);
 renderCurrent();
 status("WEBGL2 · "+describeVisualProfile(state.profile));
}

function bind(){document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{if(state.playing)stopAudio(true);state.mode=b.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>{const active=x===b;x.classList.toggle("active",active);x.setAttribute("aria-pressed",String(active));});$("structure-block").hidden=state.mode!=="crystal";$("orbital-block").hidden=state.mode!=="orbital";$("spectrum-block").hidden=state.mode!=="spectrum";$("spectrum-list").hidden=state.mode!=="spectrum";$("audio-box").hidden=state.mode!=="spectrum";renderCurrent();}));
 ui.structure.addEventListener("change",renderCurrent);ui.orbital.addEventListener("change",()=>{state.selectedOrbital=ui.orbital.value;renderCurrent();});ui.spectrum.addEventListener("change",()=>{stopAudio(true);renderCurrent();});
 ui.play.addEventListener("click",playAudio);ui.pause.addEventListener("click",()=>stopAudio(false,"Sonification paused.",true));ui.stop.addEventListener("click",()=>stopAudio(true,"Sonification stopped by the user."));
 ui.mute.addEventListener("change",()=>{state.muted=ui.mute.checked;sonifier.setVolume(state.muted?0:Number(ui.volume.value));});
 ui.volume.addEventListener("input",()=>{if(!state.muted)sonifier.setVolume(Number(ui.volume.value));});
 ui.spatial.addEventListener("change",()=>sonifier.setSpatial(ui.spatial.checked));
 ui.quality.addEventListener("change",applyVisualQuality);}
function visibility(){if(document.hidden){stopLoop();if(state.playing)stopAudio(false,"Sonification paused because the page was hidden. Press Play to continue.",true);}else if(state.fallback)drawFallback();else startLoop();}
function cleanup(){stopLoop();stopAudio(true);if(state.resizeObserver)state.resizeObserver.disconnect();if(state.controls)state.controls.dispose();if(state.renderer){state.renderer.dispose();state.renderer.forceContextLoss();}if(state.envTarget)state.envTarget.dispose();if(state.environmentHandle)state.environmentHandle.dispose();sonifier.close();}
async function init(){try{const urls=["/data/chemistry/periodic-table/crystal-structures.v1.json","/data/chemistry/periodic-table/atomic-spectral-lines.v1.json"],responses=await Promise.all(urls.map(u=>fetch(u,{cache:"no-cache"})));responses.forEach(r=>{if(!r.ok)throw Error("Scientific data request failed ("+r.status+").");});const payload=await Promise.all(responses.map(r=>r.json()));validate(payload[0],payload[1]);state.data=payload[0];state.spectra=payload[1];state.data.structures.forEach(s=>option(ui.structure,s.id,s.name));state.spectra.species.forEach(s=>option(ui.spectrum,s.id,s.label));ui.structure.value=state.data.structures[0].id;ui.spectrum.value=state.spectra.species[0].id;state.selectedOrbital=ui.orbital.value;bind();createRenderer();
 if(typeof ResizeObserver==="function"){state.resizeObserver=new ResizeObserver(resize);state.resizeObserver.observe(root);}
 else addEventListener("resize",resize,{passive:true});
 renderCurrent();startLoop();document.addEventListener("visibilitychange",visibility);addEventListener("pagehide",cleanup,{once:true});}catch(e){status("DATA OR RENDERER ERROR","error");ui.text.textContent=e&&e.message?e.message:"Scientific data could not be loaded.";}}
init();
})();