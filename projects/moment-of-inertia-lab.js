(function(){
  "use strict";
  var Model=window.VSHMomentOfInertiaModel,$=function(id){return document.getElementById(id);};
  var canvas=$("mi-canvas");
  if(!Model||!canvas||!window.CanvasManager||!window.SimulationEngine){console.error("[Moment of Inertia] Required model or shared canvas engines are unavailable.");return;}
  var shape=$("mi-shape"),mass=$("mi-mass"),dimension=$("mi-dimension"),axisMode=$("mi-axis-mode"),offset=$("mi-offset"),torque=$("mi-torque"),omega=$("mi-omega");
  var started=false,previewWanted=false,angle=0,reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canvasManager,engine;
  function num(node){return Number(node.value);}
  function fmt(value,digits){return Number(value).toFixed(digits==null?2:digits);}
  function readInput(){return{shape:shape.value,mass:num(mass),dimension:num(dimension),axisMode:axisMode.value,offset:num(offset),torque:num(torque),omega:num(omega)};}
  function setText(id,value){var node=$(id);if(node)node.textContent=value;}
  function updateControlState(){
    var isPoint=shape.value==="point",isRod=shape.value==="rod";
    $("mi-dimension-field").hidden=isPoint;
    $("mi-dimension-label").textContent=isRod?"Rod length L":"Radius R";
    $("mi-dimension-help").textContent=isRod?"Full end-to-end length of the uniform rod, in metres.":"Outer radius of the selected body, in metres.";
    if(isRod){dimension.min="0.5";dimension.max="4";dimension.step="0.1";if(num(dimension)<.5||num(dimension)>4)dimension.value="2";}
    else{dimension.min=".2";dimension.max="2";dimension.step=".05";if(num(dimension)<.2||num(dimension)>2)dimension.value=".8";}
    axisMode.querySelector('option[value="end"]').disabled=!isRod;
    if(axisMode.value==="end"&&!isRod)axisMode.value="cm";
    $("mi-offset-field").hidden=axisMode.value!=="parallel";
    $("mi-offset-label").textContent=isPoint?"Particle–axis distance d":"Axis offset d";
    $("mi-axis-tag").textContent=axisMode.value==="cm"?"CM AXIS":axisMode.value==="end"?"ROD END AXIS":"PARALLEL AXIS";
  }
  function renderMetrics(result){
    var v=result.values;
    setText("mi-value-inertia",fmt(v.inertia,4)+" kg·m²");
    setText("mi-value-icm",fmt(v.iCM,4)+" kg·m²");
    setText("mi-value-shift",fmt(v.shiftAddition,4)+" kg·m²");
    setText("mi-value-alpha",v.angularAcceleration===null?"Undefined (I = 0)":fmt(v.angularAcceleration,3)+" rad/s²");
    setText("mi-value-ke",fmt(v.rotationalKE,3)+" J");
    setText("mi-value-momentum",fmt(v.angularMomentum,3)+" kg·m²/s");
    setText("mi-value-period",v.period===null?"Not rotating":fmt(v.period,3)+" s");
    setText("mi-value-rpm",fmt(v.rpm,2)+" rpm");
    setText("mi-summary",result.summary);
    setText("mi-formula",result.formula);
    setText("mi-caution","JEE caution: "+result.caution);
    setText("mi-model-status",v.inertia>Model.EPS?"MODEL READY":"ZERO INERTIA");
  }
  function drawArrowHead(ctx,x,y,direction,color){
    var size=9;ctx.save();ctx.translate(x,y);ctx.rotate(direction);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-size,-size*.58);ctx.lineTo(-size,size*.58);ctx.closePath();ctx.fill();ctx.restore();
  }
  function drawBody(ctx,result,scale){
    var v=result.values,dPx=v.distanceToAxis*scale,sizePx=v.dimension*scale,id=result.shape;
    if(id==="point"){
      ctx.save();ctx.translate(dPx,0);ctx.fillStyle="rgba(99,230,255,.17)";ctx.beginPath();ctx.arc(0,0,18,0,Math.PI*2);ctx.fill();ctx.fillStyle="#63e6ff";ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.fill();ctx.restore();return;
    }
    ctx.save();ctx.translate(-dPx,0);
    if(id==="rod"){
      ctx.fillStyle="rgba(99,230,255,.20)";ctx.strokeStyle="#63e6ff";ctx.lineWidth=2;ctx.fillRect(-sizePx/2,-7,sizePx,14);ctx.strokeRect(-sizePx/2,-7,sizePx,14);
      ctx.fillStyle="#dffaff";ctx.beginPath();ctx.arc(-sizePx/2,0,4,0,Math.PI*2);ctx.arc(sizePx/2,0,4,0,Math.PI*2);ctx.fill();
    }else if(id==="ring"){
      ctx.strokeStyle="#63e6ff";ctx.lineWidth=9;ctx.beginPath();ctx.arc(0,0,sizePx,0,Math.PI*2);ctx.stroke();ctx.strokeStyle="rgba(225,250,255,.78)";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,sizePx,0,Math.PI*2);ctx.stroke();
    }else{
      var gradient=ctx.createRadialGradient(-sizePx*.35,-sizePx*.4,4,0,0,sizePx*1.2);
      gradient.addColorStop(0,"#d8fbff");gradient.addColorStop(.32,id==="disk"?"#62d9ed":"#8c9efb");gradient.addColorStop(1,id==="disk"?"#17617c":"#433d8b");
      ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(0,0,sizePx,0,Math.PI*2);ctx.fill();ctx.strokeStyle="rgba(225,245,255,.72)";ctx.lineWidth=1.5;ctx.stroke();
      if(id==="solidSphere"||id==="hollowSphere"){ctx.strokeStyle="rgba(235,248,255,.68)";ctx.lineWidth=1.4;ctx.beginPath();ctx.ellipse(0,0,sizePx*.38,sizePx,0,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.ellipse(0,0,sizePx,sizePx*.34,0,0,Math.PI*2);ctx.stroke();}
      else{ctx.strokeStyle="rgba(235,248,255,.68)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(sizePx*Math.cos(.35),sizePx*Math.sin(.35));ctx.stroke();}
    }
    ctx.fillStyle="#f1f8ff";ctx.beginPath();ctx.arc(0,0,4,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function draw(){
    var result=Model.calculate(readInput()),v=result.values,ctx=canvasManager.context,W=canvasManager.width,H=canvasManager.height;
    ctx.clearRect(0,0,W,H);ctx.fillStyle="#071120";ctx.fillRect(0,0,W,H);
    var extent=result.shape==="point"?Math.max(v.distanceToAxis,.45):result.shape==="rod"?v.dimension/2:v.dimension;
    var total=Math.max(.55,extent+v.distanceToAxis);
    var scale=Math.min(118/total,(W-116)/(2*total+.6),(H-92)/(2*total+.45));if(!Number.isFinite(scale)||scale<=0)scale=48;
    var cx=W*.5,cy=H*.52,dPx=v.distanceToAxis*scale;
    ctx.save();ctx.strokeStyle="rgba(151,174,207,.10)";ctx.lineWidth=1;
    for(var x=0;x<=W;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
    for(var y=0;y<=H;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}ctx.restore();
    ctx.save();ctx.strokeStyle="#a78bfa";ctx.lineWidth=2;ctx.setLineDash([7,6]);ctx.beginPath();ctx.moveTo(cx,cy-H*.38);ctx.lineTo(cx,cy+H*.38);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle="#c4b5fd";ctx.font="700 12px system-ui,sans-serif";ctx.fillText("ROTATION AXIS",cx+10,cy-H*.34);ctx.restore();
    ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);drawBody(ctx,result,scale);ctx.restore();
    if(dPx>1){var cmX=result.shape==="point"?cx+dPx:cx-dPx;ctx.save();ctx.strokeStyle="rgba(251,191,36,.78)";ctx.lineWidth=1.5;ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(cx,cy+22);ctx.lineTo(cmX,cy+22);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle="#fbbf24";ctx.font="700 12px system-ui,sans-serif";ctx.fillText("d = "+fmt(v.distanceToAxis,2)+" m",(cx+cmX)/2-25,cy+40);ctx.restore();}
    var dir=v.omega<0?-1:1,arc=Math.max(28,Math.min(44,H*.12));ctx.save();ctx.strokeStyle="#63e6ff";ctx.lineWidth=2.5;ctx.beginPath();if(dir>0)ctx.arc(cx,cy,arc,-2.35,-.6);else ctx.arc(cx,cy,arc,-.6,-2.35,true);ctx.stroke();var arrowAngle=dir>0?-.6:-2.35;drawArrowHead(ctx,cx+arc*Math.cos(arrowAngle),cy+arc*Math.sin(arrowAngle),arrowAngle+dir*Math.PI/2,"#63e6ff");ctx.fillStyle="#9defff";ctx.font="700 11px system-ui,sans-serif";ctx.fillText(v.omega<0?"CW":"CCW",cx+arc+8,cy-arc+3);ctx.restore();
    ctx.save();ctx.fillStyle="#d7e6fa";ctx.font="600 12px system-ui,sans-serif";ctx.fillText(result.label,18,24);ctx.fillStyle="#a6b5cc";ctx.font="11px system-ui,sans-serif";ctx.fillText(result.formula,18,43);ctx.restore();
  }
  function refresh(){
    try{
      updateControlState();
      setText("mi-mass-value",fmt(num(mass),1)+" kg");setText("mi-dimension-value",fmt(num(dimension),2)+" m");setText("mi-offset-value",fmt(num(offset),2)+" m");setText("mi-torque-value",fmt(num(torque),1)+" N·m");setText("mi-omega-value",fmt(num(omega),1)+" rad/s");
      renderMetrics(Model.calculate(readInput()));
      if(engine&&!engine.isRunning)engine.renderNow();
    }catch(error){setText("mi-model-status","INPUT ERROR");setText("mi-summary",error.message);}
  }
  function startPreview(){
    if(!started){started=true;$("mi-start-overlay").classList.add("is-dismissed");$("mi-start-overlay").setAttribute("aria-hidden","true");$("mi-start").setAttribute("tabindex","-1");}
    if(reducedMotion){previewWanted=false;setText("mi-preview-status","Static preview: reduced-motion preference is enabled.");engine.renderNow();return;}
    previewWanted=true;
    if(Math.abs(num(omega))>Model.EPS)engine.resume();else{engine.renderNow();setText("mi-preview-status","Set a non-zero angular velocity to animate the preview.");}
  }
  function reset(){previewWanted=false;if(started)engine.reset();else{setDefaults();engine.renderNow();setText("mi-preview-status","Inputs restored to the default disc setup.");}}
  function setDefaults(){shape.value="disk";mass.value="2";dimension.value=".8";axisMode.value="cm";offset.value=".6";torque.value="4";omega.value="6";angle=0;updateControlState();refresh();}
  canvasManager=new CanvasManager(canvas,{maxDpr:1.75,onResize:function(){if(engine&&!engine.isRunning)engine.renderNow();}});
  engine=new SimulationEngine({
    maxDelta:.04,
    update:function(dt){var speed=num(omega);if(Math.abs(speed)<=Model.EPS)return false;angle=(angle+speed*dt)%(Math.PI*2);return true;},
    render:draw,
    onReset:function(){setDefaults();angle=0;},
    onStateChange:function(state){$("mi-play").textContent=state.running?"Pause preview":"Play preview";$("mi-play").setAttribute("aria-pressed",state.running?"true":"false");if(state.running)setText("mi-preview-status","Rotation preview running. Change ω to adjust direction and speed.");else if(previewWanted&&started&&Math.abs(num(omega))<=Model.EPS)setText("mi-preview-status","Preview paused at ω = 0. Set a non-zero angular velocity to continue.");}
  });
  [mass,dimension,offset,torque,omega].forEach(function(node){
    node.addEventListener("input",function(){refresh();if(previewWanted&&!reducedMotion&&!engine.isRunning&&Math.abs(num(omega))>Model.EPS)engine.resume();},{passive:true});
    node.addEventListener("change",refresh,{passive:true});
  });
  shape.addEventListener("change",function(){
    if(shape.value==="point"){axisMode.value="parallel";offset.value=".8";}
    else if(shape.value==="rod"){dimension.value="2";}
    else{axisMode.value="cm";if(dimension.max==="4")dimension.value=".8";}
    updateControlState();refresh();
  });
  axisMode.addEventListener("change",refresh);
  $("mi-play").addEventListener("click",function(){if(!started){startPreview();return;}if(engine.isRunning){previewWanted=false;engine.pause();}else startPreview();});
  $("mi-start").addEventListener("click",startPreview);
  $("mi-reset").addEventListener("click",reset);
  window.addEventListener("pagehide",function(){engine.destroy();canvasManager.destroy();},{once:true});
  refresh();engine.renderNow();
})();