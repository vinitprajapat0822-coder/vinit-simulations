(function(){
  "use strict";
  var Model=window.VSHRollingMotionModel,$=function(id){return document.getElementById(id);};
  var canvas=$("roll-canvas");
  if(!Model||!canvas||!window.CanvasManager||!window.SimulationEngine){
    console.error("[Rolling Motion] Required model or shared canvas engines are unavailable.");return;
  }
  var shape=$("roll-shape"),mass=$("roll-mass"),radius=$("roll-radius"),speed=$("roll-speed"),omega=$("roll-omega");
  var theta=$("roll-angle"),muStatic=$("roll-mus"),height=$("roll-height");
  var started=false,previewWanted=false,angle=0,centreX=100;
  var reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canvasManager,engine;
  function num(node){return Number(node.value);}
  function fmt(value,digits){return Number(value).toFixed(digits==null?2:digits);}
  function readInput(){return{shape:shape.value,mass:num(mass),radius:num(radius),speed:num(speed),omega:num(omega),theta:num(theta),muStatic:num(muStatic),height:num(height)};}
  function setText(id,value){var node=$(id);if(node)node.textContent=value;}
  function refresh(){
    try{
      var result=Model.calculate(readInput()),v=result.values;
      setText("roll-mass-value",fmt(v.mass,1)+" kg");setText("roll-radius-value",fmt(v.radius,2)+" m");
      setText("roll-speed-value",fmt(v.speed,1)+" m/s");setText("roll-omega-value",fmt(v.omega,2)+" rad/s");
      setText("roll-angle-value",fmt(v.theta,0)+"°");setText("roll-mus-value",fmt(v.muStatic,2));
      setText("roll-height-value",fmt(v.height,1)+" m");
      setText("roll-beta-tag","β = "+fmt(result.beta,3));
      setText("roll-condition",result.pureRolling?"PURE ROLLING":"SLIPPING");
      $("roll-condition").classList.toggle("is-warning",!result.pureRolling);
      setText("roll-slip-status",result.pureRolling?"NO SLIP":"SLIP AT CONTACT");
      $("roll-slip-status").classList.toggle("is-warning",!result.pureRolling);
      setText("roll-inertia",fmt(v.inertia,4)+" kg·m²");
      setText("roll-omega-required",fmt(v.requiredOmega,2)+" rad/s");
      setText("roll-slip-speed",fmt(v.contactSlip,3)+" m/s");
      setText("roll-top-speed",fmt(v.topSpeed,2)+" m/s");
      setText("roll-kinematic-summary",result.kinematicSummary);
      setText("roll-ktrans",fmt(v.translationalKE,2)+" J");
      setText("roll-krot",fmt(v.rotationalKE,2)+" J");
      setText("roll-ktotal",fmt(v.totalKE,2)+" J");
      setText("roll-krot-share",fmt(v.rotationalShare*100,1)+"%");
      setText("roll-trans-share",fmt(v.translationalShare*100,1)+"%");
      setText("roll-rot-share",fmt(v.rotationalShare*100,1)+"%");
      $("roll-energy-trans").style.width=fmt(v.translationalShare*100,3)+"%";
      $("roll-energy-rot").style.width=fmt(v.rotationalShare*100,3)+"%";
      setText("roll-friction-status",result.noSlipPossible?"NO-SLIP POSSIBLE":"FRICTION INSUFFICIENT");
      $("roll-friction-status").classList.toggle("is-warning",!result.noSlipPossible);
      setText("roll-incline-a",fmt(v.inclineAcceleration,3)+" m/s²");
      setText("roll-incline-alpha",fmt(v.angularAcceleration,3)+" rad/s²");
      setText("roll-mu-required",fmt(v.muRequired,3));
      setText("roll-mu-margin",(v.frictionMargin>=0?"+":"")+fmt(v.frictionMargin,3));
      setText("roll-friction-summary",result.frictionSummary);
      setText("roll-friction-detail",result.frictionDetail);
      setText("roll-drop-status",result.noSlipPossible?"IDEAL ROLLING":"ROLLING ASSUMPTION FAILS");
      $("roll-drop-status").classList.toggle("is-warning",!result.noSlipPossible);
      setText("roll-drop-speed",fmt(v.dropSpeed,3)+" m/s");
      setText("roll-drop-omega",fmt(v.dropOmega,3)+" rad/s");
      setText("roll-drop-ktrans",fmt(v.dropTransKE,2)+" J");
      setText("roll-drop-krot",fmt(v.dropRotKE,2)+" J");
      if(engine&&!engine.isRunning)engine.renderNow();
      return result;
    }catch(error){
      setText("roll-condition","INPUT ERROR");
      setText("roll-kinematic-summary",error.message);
      return null;
    }
  }
  function drawArrow(ctx,x1,y1,x2,y2,color,label){
    var dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);if(len<2)return;
    var ux=dx/len,uy=dy/len,size=8;
    ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2.5;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-size*ux+size*.55*uy,y2-size*uy-size*.55*ux);ctx.lineTo(x2-size*ux-size*.55*uy,y2-size*uy+size*.55*ux);ctx.closePath();ctx.fill();
    ctx.font="700 12px system-ui,sans-serif";ctx.fillText(label,x2+7,y2-7);
  }
  function draw(){
    var ctx=canvasManager.context,W=canvasManager.width,H=canvasManager.height,p=readInput();
    var result=Model.calculate(p),v=result.values;
    ctx.clearRect(0,0,W,H);
    var bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,"#0b1830");bg.addColorStop(1,"#07101f");
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    var ground=H*.78,R=Math.max(17,Math.min(62,v.radius*72)),cy=ground-R;
    ctx.fillStyle="#17263a";ctx.fillRect(0,ground,W,H-ground);
    ctx.strokeStyle="#64748b";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,ground);ctx.lineTo(W,ground);ctx.stroke();
    ctx.strokeStyle="rgba(148,163,184,.13)";ctx.lineWidth=1;
    for(var gx=0;gx<W;gx+=36){ctx.beginPath();ctx.moveTo(gx,ground);ctx.lineTo(gx,H);ctx.stroke();}
    var x=centreX;
    if(!Number.isFinite(x))x=W*.25;
    x=Math.max(R+8,Math.min(W-R-8,x));
    ctx.save();ctx.translate(x,cy);ctx.rotate(angle);
    var shapeId=p.shape;
    if(shapeId==="hoop"){
      ctx.strokeStyle="#63e6ff";ctx.lineWidth=Math.max(7,R*.16);ctx.beginPath();ctx.arc(0,0,R*.82,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle="rgba(235,250,255,.72)";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,R*.82,0,Math.PI*2);ctx.stroke();
    }else if(shapeId==="hollowSphere"){
      ctx.strokeStyle="#8b9bff";ctx.lineWidth=Math.max(7,R*.16);ctx.beginPath();ctx.arc(0,0,R*.82,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle="rgba(235,250,255,.76)";ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(0,0,R*.34,R*.82,0,0,Math.PI*2);ctx.stroke();
    }else{
      var grad=ctx.createRadialGradient(-R*.3,-R*.36,3,0,0,R*1.15);
      grad.addColorStop(0,"#e0fbff");grad.addColorStop(.3,shapeId==="cylinder"?"#44c9e4":"#9aa9ff");grad.addColorStop(1,shapeId==="cylinder"?"#14516e":"#403b82");
      ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,0,R*.82,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle="rgba(235,250,255,.75)";ctx.lineWidth=1.6;ctx.stroke();
      if(shapeId==="solidSphere"){
        ctx.strokeStyle="rgba(235,250,255,.68)";ctx.lineWidth=1.4;ctx.beginPath();ctx.ellipse(0,0,R*.31,R*.82,0,0,Math.PI*2);ctx.stroke();
      }else{
        ctx.strokeStyle="rgba(235,250,255,.72)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(R*.76,0);ctx.stroke();
      }
    }
    ctx.fillStyle="#f0fbff";ctx.beginPath();ctx.arc(0,0,4,0,Math.PI*2);ctx.fill();
    ctx.restore();
    // Centre and instantaneous contact markers.
    ctx.fillStyle="#e7f1ff";ctx.font="600 11px system-ui,sans-serif";ctx.fillText("CM",x+8,cy-9);
    ctx.fillStyle="#fbbf24";ctx.beginPath();ctx.arc(x,ground,4.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#b4c4dc";ctx.font="10px system-ui,sans-serif";ctx.fillText("ground contact",Math.max(6,x-44),ground+20);
    drawArrow(ctx,x,cy-R*.25,x+Math.min(100,Math.max(20,v.speed*11)),cy-R*.25,"#63e6ff","v");
    var slip=v.contactSlip;
    if(Math.abs(slip)>Model.PURE_ROLL_TOLERANCE){
      var sign=slip>0?1:-1;
      drawArrow(ctx,x,ground+34,x+sign*Math.min(90,Math.max(18,Math.abs(slip)*12)),ground+34,"#fbbf24","slip");
    }
    ctx.fillStyle="#c3d2e7";ctx.font="600 11px system-ui,sans-serif";
    ctx.fillText(result.label+" · "+(result.pureRolling?"pure rolling":"slipping"),14,20);
    ctx.fillStyle="#9aaec9";ctx.font="10px system-ui,sans-serif";
    ctx.fillText("ω = "+fmt(v.omega,2)+" rad/s  ·  Rω = "+fmt(v.radius*v.omega,2)+" m/s",14,38);
    ctx.fillStyle="#a78bfa";ctx.beginPath();ctx.arc(x,cy,3,0,Math.PI*2);ctx.fill();
  }
  function startPreview(){
    if(!started){started=true;$("roll-start-overlay").classList.add("is-dismissed");$("roll-start-overlay").setAttribute("aria-hidden","true");$("roll-start").setAttribute("tabindex","-1");}
    if(reducedMotion){previewWanted=false;setText("roll-preview-status","Static preview: reduced-motion preference is enabled.");engine.renderNow();return;}
    previewWanted=true;engine.resume();
  }
  function reset(){
    previewWanted=false;
    if(started)engine.reset();
    else{setDefaults();engine.renderNow();setText("roll-preview-status","Inputs restored to the default solid-cylinder setup.");}
  }
  function setDefaults(){
    shape.value="cylinder";mass.value="2";radius.value=".35";speed.value="4";omega.value="11.43";
    theta.value="25";muStatic.value=".8";height.value="1.5";angle=0;centreX=canvasManager?canvasManager.width*.22:100;
    refresh();
  }
  canvasManager=new CanvasManager(canvas,{maxDpr:1.75,onResize:function(){if(engine&&!engine.isRunning)engine.renderNow();}});
  engine=new SimulationEngine({
    maxDelta:.04,
    update:function(dt){
      var v=readInput(),pxPerMetre=55;
      if(Math.abs(v.speed)<=Model.EPS&&Math.abs(v.omega)<=Model.EPS)return false;
      centreX+=v.speed*dt*pxPerMetre;
      angle=(angle+v.omega*dt)%(Math.PI*2);
      var R=Math.max(17,Math.min(62,v.radius*72));
      if(centreX>canvasManager.width+R)centreX=-R;
      if(centreX<-R)centreX=canvasManager.width+R;
      return true;
    },
    render:draw,
    onReset:function(){setDefaults();},
    onStateChange:function(state){
      $("roll-play").textContent=state.running?"Pause preview":"Play preview";
      $("roll-play").setAttribute("aria-pressed",state.running?"true":"false");
      if(state.running)setText("roll-preview-status","Preview running. Translation follows v and rotation follows ω independently.");
    }
  });
  [mass,radius,speed,omega,theta,muStatic,height].forEach(function(node){
    node.addEventListener("input",function(){refresh();},{passive:true});
    node.addEventListener("change",refresh,{passive:true});
  });
  shape.addEventListener("change",refresh);
  $("roll-play").addEventListener("click",function(){
    if(!started){startPreview();return;}
    if(engine.isRunning){previewWanted=false;engine.pause();}
    else startPreview();
  });
  $("roll-start").addEventListener("click",startPreview);
  $("roll-reset").addEventListener("click",reset);
  window.addEventListener("pagehide",function(){engine.destroy();canvasManager.destroy();},{once:true});
  refresh();centreX=canvasManager.width*.22;engine.renderNow();
})();