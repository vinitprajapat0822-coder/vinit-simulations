(function(){
  "use strict";
  const Model=window.VSHRelativeMotion;
  const $=id=>document.getElementById(id);
  const canvas=$("rm-canvas");
  if(!Model||!canvas||!window.CanvasManager||!window.SimulationEngine){
    console.error("[Relative Motion] Required model or shared canvas engines are unavailable.");
    return;
  }
  const fieldIds=["ax","ay","avx","avy","bx","by","bvx","bvy","radius","timeScale"];
  const fields=Object.fromEntries(fieldIds.map(id=>[id,$("rm-"+id)]));
  const outputs=Object.fromEntries(fieldIds.map(id=>[id,$("rm-"+id+"-value")]));
  const mode=$("rm-mode"),preset=$("rm-preset"),results=$("rm-results");
  const play=$("rm-play"),reset=$("rm-reset"),step=$("rm-step");
  const startScreen=$("rm-start-screen"),startButton=$("rm-start-button");
  const status=$("rm-status"),insight=$("rm-insight");
  const graph=$("rm-separation-graph");
  const graphCtx=graph.getContext("2d");
  const state={time:0,started:false};
  const labels={
    relativeVelocity:"Relative velocity A/B",
    relativeSpeed:"Relative speed",
    distance:"Current separation",
    radialSpeed:"Radial separation rate",
    closingSpeed:"Closing speed",
    cpaTime:"Time to closest approach",
    cpaDistance:"Minimum separation",
    contactTime:"Time to contact",
    outcome:"Encounter prediction"
  };
  results.innerHTML=Object.entries(labels).map(([key,label])=>'<div class="rm-metric"><span>'+label+'</span><strong id="rm-result-'+key+'">—</strong></div>').join("");
  const metricIds=Object.keys(labels);
  let canvasManager=null,simulation=null;
  const scenarioData={
    headon:{mode:"1d",ax:-6,ay:0,avx:3,avy:0,bx:6,by:0,bvx:-1,bvy:0,radius:.55},
    overtake:{mode:"1d",ax:-8,ay:0,avx:4,avy:0,bx:-4,by:0,bvx:2,bvy:0,radius:.45},
    crossing:{mode:"2d",ax:-6,ay:0,avx:2,avy:0,bx:0,by:-6,bvx:0,bvy:2,radius:.45},
    nearmiss:{mode:"2d",ax:-6,ay:0,avx:2,avy:0,bx:0,by:-6,bvx:0,bvy:1.7,radius:.55},
    parallel:{mode:"1d",ax:-6,ay:0,avx:3,avy:0,bx:0,by:0,bvx:3,bvy:0,radius:.55}
  };
  const num=id=>Number(fields[id].value);
  function readInput(){
    const twoD=mode.value==="2d";
    return {
      ax:num("ax"),ay:twoD?num("ay"):0,avx:num("avx"),avy:twoD?num("avy"):0,
      bx:num("bx"),by:twoD?num("by"):0,bvx:num("bvx"),bvy:twoD?num("bvy"):0,
      radius:num("radius")
    };
  }
  function fmt(value,digits=2){return Number(value).toFixed(digits);}
  function signed(value,digits=1){return (value>0?"+":"")+fmt(value,digits);}
  function labelControls(){
    fieldIds.forEach(id=>{
      if(!outputs[id])return;
      const value=num(id);
      const suffix=id==="radius"?" m":id==="timeScale"?"×":id==="ax"||id==="ay"||id==="bx"||id==="by"?" m":" m/s";
      const decimals=id==="timeScale"?2:(Number.isInteger(value)?0:1);
      outputs[id].textContent=(["ax","ay","avx","avy","bx","by","bvx","bvy"].includes(id)?signed(value,decimals):fmt(value,decimals))+suffix;
    });
    document.querySelectorAll(".rm-2d-only").forEach(node=>{
      node.hidden=mode.value!=="2d";
    });
    document.querySelectorAll(".rm-2d-field").forEach(node=>{
      const input=node.querySelector("input");
      if(input)input.disabled=mode.value!=="2d";
    });
  }
  function setScenario(name){
    const data=scenarioData[name];if(!data)return;
    mode.value=data.mode;
    Object.keys(data).forEach(key=>{if(key!=="mode"&&fields[key])fields[key].value=String(data[key]);});
    labelControls();restartAtZero();
  }
  function worldPoint(x,y,view){return{x:view.left+(x-view.minX)*view.scale,y:view.top+(view.maxY-y)*view.scale};}
  function drawArrow(ctx,from,to,color,label){
    ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2.5;
    ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);ctx.stroke();
    const angle=Math.atan2(to.y-from.y,to.x-from.x),head=9;
    ctx.beginPath();ctx.moveTo(to.x,to.y);
    ctx.lineTo(to.x-head*Math.cos(angle-.48),to.y-head*Math.sin(angle-.48));
    ctx.lineTo(to.x-head*Math.cos(angle+.48),to.y-head*Math.sin(angle+.48));ctx.closePath();ctx.fill();
    ctx.font="12px system-ui";ctx.fillText(label,to.x+7,to.y-7);
  }
  function drawScene(input,current,analysis){
    const ctx=canvasManager.context,w=canvasManager.width,h=canvasManager.height;
    ctx.clearRect(0,0,w,h);ctx.fillStyle="#07101f";ctx.fillRect(0,0,w,h);
    const now=Model.stateAt(input,state.time);
    const future=Model.stateAt(input,state.time+5);
    const points=[now.A,now.B,future.A,future.B,input.ax===undefined?now.A:{x:input.ax,y:input.ay},input.bx===undefined?now.B:{x:input.bx,y:input.by}];
    const spanX=Math.max(10,...points.map(p=>Math.abs(p.x)))*1.25;
    const spanY=mode.value==="1d"?3:Math.max(7,...points.map(p=>Math.abs(p.y)))*1.25;
    const minX=Math.min(...points.map(p=>p.x),-spanX),maxX=Math.max(...points.map(p=>p.x),spanX);
    const minY=mode.value==="1d"?-2:Math.min(...points.map(p=>p.y),-spanY);
    const maxY=mode.value==="1d"?2:Math.max(...points.map(p=>p.y),spanY);
    const plotW=w-104,plotH=h-104,scale=Math.min(plotW/(maxX-minX),plotH/(maxY-minY));
    const view={left:(w-(maxX-minX)*scale)/2,top:(h-(maxY-minY)*scale)/2,minX,minY,maxY,scale};
    const stepSize=scale>36?1:2;
    ctx.strokeStyle="rgba(139,176,225,.12)";ctx.lineWidth=1;
    for(let x=Math.ceil(minX/stepSize)*stepSize;x<=maxX;x+=stepSize){
      const q=worldPoint(x,0,view);ctx.beginPath();ctx.moveTo(q.x,0);ctx.lineTo(q.x,h);ctx.stroke();
    }
    if(mode.value==="2d")for(let y=Math.ceil(minY/stepSize)*stepSize;y<=maxY;y+=stepSize){
      const q=worldPoint(0,y,view);ctx.beginPath();ctx.moveTo(0,q.y);ctx.lineTo(w,q.y);ctx.stroke();
    }
    const origin=worldPoint(0,0,view);ctx.strokeStyle="rgba(186,205,232,.42)";
    ctx.beginPath();ctx.moveTo(0,origin.y);ctx.lineTo(w,origin.y);if(mode.value==="2d"){ctx.moveTo(origin.x,0);ctx.lineTo(origin.x,h);}ctx.stroke();
    const startA=worldPoint(input.ax,input.ay,view),startB=worldPoint(input.bx,input.by,view);
    const a=worldPoint(now.A.x,now.A.y,view),b=worldPoint(now.B.x,now.B.y,view);
    const trail=(start,current,color)=>{ctx.strokeStyle=color;ctx.globalAlpha=.36;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(current.x,current.y);ctx.stroke();ctx.globalAlpha=1;};
    trail(startA,a,"#63e6ff");trail(startB,b,"#b59aff");
    const pa=worldPoint(now.A.x+input.avx*1.4,now.A.y+input.avy*1.4,view);
    const pb=worldPoint(now.B.x+input.bvx*1.4,now.B.y+input.bvy*1.4,view);
    drawArrow(ctx,a,pa,"#63e6ff","vA");drawArrow(ctx,b,pb,"#b59aff","vB");
    ctx.setLineDash([6,5]);ctx.strokeStyle="rgba(255,255,255,.65)";ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
    const radiusPx=Math.max(8,Math.min(22,input.radius*scale/2));
    [[a,"#63e6ff","A"],[b,"#b59aff","B"]].forEach(([p,color,name])=>{
      ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=18;ctx.beginPath();ctx.arc(p.x,p.y,radiusPx,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
      ctx.fillStyle="#07101f";ctx.font="bold 12px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(name,p.x,p.y);ctx.textAlign="start";ctx.textBaseline="alphabetic";
    });
    if(analysis.timeToCPA!==null){
      const closest=Model.stateAt(input,state.time+analysis.timeToCPA);
      const cp=worldPoint((closest.A.x+closest.B.x)/2,(closest.A.y+closest.B.y)/2,view);
      ctx.strokeStyle=analysis.willContact?"#ff8e9c":"#7cf0bd";ctx.setLineDash([4,4]);ctx.beginPath();ctx.arc(cp.x,cp.y,Math.max(7,input.radius*scale/2),0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle="#dbeafe";ctx.font="11px system-ui";ctx.fillText("CPA",cp.x+10,cp.y-10);
    }
    ctx.fillStyle="#9fb1cc";ctx.font="11px system-ui";ctx.fillText("Time: "+fmt(state.time,2)+" s",18,h-18);
    ctx.fillText(mode.value==="1d"?"1D signed motion":"2D vector motion",w-170,h-18);
  }
  function drawGraph(input){
    const ctx=graphCtx,w=graph.width,h=graph.height;
    ctx.clearRect(0,0,w,h);ctx.fillStyle="#081225";ctx.fillRect(0,0,w,h);
    const base=Model.analyze(input),horizon=Math.max(4,Math.min(15,(base.timeToCPA||0)+2));
    const samples=120,values=Array.from({length:samples+1},(_,i)=>{
      const s=Model.stateAt(input,horizon*i/samples);
      return {t:s.time,d:Math.hypot(s.relative.x,s.relative.y)};
    });
    const maxD=Math.max(input.radius*1.3,...values.map(v=>v.d),1);
    const left=46,right=w-16,top=14,bottom=h-32,px=t=>left+(t/horizon)*(right-left),py=d=>bottom-(d/maxD)*(bottom-top);
    ctx.strokeStyle="rgba(159,177,204,.2)";ctx.lineWidth=1;
    for(let i=0;i<=4;i++){const y=top+(bottom-top)*i/4;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();}
    ctx.strokeStyle="#ff8e9c";ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(left,py(input.radius));ctx.lineTo(right,py(input.radius));ctx.stroke();ctx.setLineDash([]);
    ctx.strokeStyle="#63e6ff";ctx.lineWidth=2.5;ctx.beginPath();
    values.forEach((v,i)=>{const x=px(v.t),y=py(v.d);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();
    if(state.time<=horizon){const now=Model.stateAt(input,state.time),x=px(state.time),y=py(Math.hypot(now.relative.x,now.relative.y));ctx.fillStyle="#fbbf24";ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle="#c8d6ea";ctx.font="11px system-ui";ctx.fillText("Separation (m)",left,11);ctx.fillText("Time (s)",right-40,h-8);ctx.fillText("Collision threshold",left+8,py(input.radius)-7);
  }
  function updateMetrics(input){
    const now=Model.stateAt(input,state.time);
    const currentInput=Object.assign({},input,{ax:now.A.x,ay:now.A.y,bx:now.B.x,by:now.B.y});
    const r=Model.analyze(currentInput);
    const relative=r.relativeVelocity;
    const values={
      relativeVelocity:signed(relative.x,2)+" î  "+signed(relative.y,2)+" ĵ m/s",
      relativeSpeed:fmt(r.relativeSpeed,2)+" m/s",
      distance:fmt(r.distance,2)+" m",
      radialSpeed:signed(r.radialSpeed,2)+" m/s",
      closingSpeed:fmt(r.closingSpeed,2)+" m/s",
      cpaTime:r.timeToCPA===null?"No finite CPA":fmt(r.timeToCPA,2)+" s",
      cpaDistance:fmt(r.closestApproach.distance,2)+" m",
      contactTime:r.contactKind==="already-in-contact"?"Now":r.contactTime===null?"No contact":fmt(r.contactTime,2)+" s",
      outcome:r.classification.replace(/-/g," ").toUpperCase()
    };
    metricIds.forEach(key=>{$("rm-result-"+key).textContent=values[key];});
    const isContact=r.willContact;
    status.textContent=isContact?(r.contactTime===0?"CONTACT RANGE NOW":"CONTACT PREDICTED"):r.classification.replace(/-/g," ").toUpperCase();
    status.dataset.state=isContact?"warning":r.classification==="near-miss"?"safe":"neutral";
    if(isContact){
      insight.textContent=r.contactTime===0?"The separation is already within the selected combined contact radius.": "At the current velocities, the bodies enter the selected contact radius in "+fmt(r.contactTime,2)+" s. The prediction assumes constant velocity.";
    }else if(r.classification==="near-miss"){
      insight.textContent="The objects are approaching, but their predicted minimum separation is "+fmt(r.closestApproach.distance,2)+" m, greater than the "+fmt(input.radius,2)+" m contact radius.";
    }else if(r.classification==="separating"){
      insight.textContent="The relative position vector is opening. The current radial separation rate is "+fmt(r.radialSpeed,2)+" m/s.";
    }else{
      insight.textContent="The relative velocity is zero, so the separation remains constant. Changing both velocities by the same vector does not change relative motion.";
    }
    drawGraph(input);drawScene(input,r,r);
  }
  function restartAtZero(){
    state.time=0;
    if(simulation){if(simulation.isRunning)simulation.pause();simulation.reset();}
  }
  function render(){
    const input=readInput();
    updateMetrics(input);
    $("rm-clock").textContent=fmt(state.time,2)+" s";
  }
  canvasManager=new CanvasManager(canvas,{maxDpr:2,onResize:function(){if(simulation)simulation.renderNow();}});
  simulation=new SimulationEngine({
    maxDelta:.04,
    update:function(dt){state.time=Math.min(60,state.time+dt*num("timeScale"));return state.time<60;},
    render:render,
    onReset:function(){state.time=0;},
    onStateChange:function(s){play.textContent=s.running?"Pause":"Play";$("rm-clock").textContent=fmt(state.time,2)+" s";}
  });
  function start(){
    if(!state.started){state.started=true;startScreen.classList.add("is-dismissed");startScreen.setAttribute("aria-hidden","true");startButton.tabIndex=-1;}
    simulation.resume();
  }
  startButton.addEventListener("click",start);
  play.addEventListener("click",function(){if(!state.started){start();return;}if(simulation.isRunning)simulation.pause();else simulation.resume();});
  reset.addEventListener("click",function(){simulation.reset();});
  step.addEventListener("click",function(){if(simulation.isRunning)simulation.pause();state.time=Math.min(60,state.time+.1);simulation.renderNow();});
  fieldIds.filter(id=>id!=="timeScale").forEach(id=>fields[id].addEventListener("input",function(){labelControls();restartAtZero();}));
  mode.addEventListener("change",function(){labelControls();restartAtZero();});
  $("rm-apply-preset").addEventListener("click",function(){setScenario(preset.value);});
  fields.timeScale.addEventListener("input",labelControls);
  window.addEventListener("pagehide",function(e){if(e.persisted)return;simulation.destroy();canvasManager.destroy();});
  labelControls();simulation.reset();
})();