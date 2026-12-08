(function(root,factory){
  "use strict";
  const api=factory();
  if(typeof module==="object"&&module.exports) module.exports=api;
  if(root) root.VSHRelativeMotion=api;
})(typeof window!=="undefined"?window:globalThis,function(){
  "use strict";
  const EPS=1e-10;
  function finite(value,name){
    const n=Number(value);
    if(!Number.isFinite(n)) throw new TypeError(name+" must be a finite number");
    return n;
  }
  function normalize(input){
    const p=input||{};
    return {
      ax:finite(p.ax??-6,"ax"), ay:finite(p.ay??0,"ay"),
      avx:finite(p.avx??3,"avx"), avy:finite(p.avy??0,"avy"),
      bx:finite(p.bx??6,"bx"), by:finite(p.by??0,"by"),
      bvx:finite(p.bvx??-1,"bvx"), bvy:finite(p.bvy??0,"bvy"),
      radius:Math.max(0,finite(p.radius??0.55,"radius"))
    };
  }
  function analyze(input){
    const p=normalize(input);
    const rx=p.ax-p.bx, ry=p.ay-p.by;
    const vx=p.avx-p.bvx, vy=p.avy-p.bvy;
    const distance=Math.hypot(rx,ry), relativeSpeed=Math.hypot(vx,vy);
    const speedSquared=vx*vx+vy*vy, dot=rx*vx+ry*vy;
    const radialSpeed=distance>EPS?dot/distance:0;
    const closingSpeed=Math.max(0,-radialSpeed);
    const moving=speedSquared>EPS;
    const timeToCPA=moving?Math.max(0,-dot/speedSquared):null;
    const cpaX=rx+(timeToCPA||0)*vx, cpaY=ry+(timeToCPA||0)*vy;
    const cpaDistance=Math.hypot(cpaX,cpaY);
    const c=distance*distance-p.radius*p.radius;
    const discriminant=dot*dot-speedSquared*c;
    let contactTime=null,contactKind="none";
    if(distance<=p.radius+EPS){
      contactTime=0;
      contactKind="already-in-contact";
    }else if(moving&&discriminant>=-EPS){
      const root=Math.sqrt(Math.max(0,discriminant));
      const candidate=(-dot-root)/speedSquared;
      if(candidate>=-EPS){
        contactTime=Math.max(0,candidate);
        contactKind="future-contact";
      }
    }
    const willContact=contactTime!==null;
    let classification;
    if(contactKind==="already-in-contact") classification="already-in-contact";
    else if(willContact) classification="future-contact";
    else if(!moving) classification="constant-separation";
    else if(radialSpeed>=-EPS) classification="separating";
    else classification="near-miss";
    return {
      input:p,
      relativePosition:{x:rx,y:ry},
      relativeVelocity:{x:vx,y:vy},
      relativeSpeed,
      distance,
      radialSpeed,
      closingSpeed,
      isApproaching:radialSpeed < -EPS,
      timeToCPA,
      closestApproach:{time:timeToCPA,distance:cpaDistance,relativePosition:{x:cpaX,y:cpaY}},
      contactTime,
      contactKind,
      willContact,
      classification,
      discriminant
    };
  }
  function stateAt(input,time){
    const p=normalize(input),t=Math.max(0,finite(time,"time"));
    return {
      time:t,
      A:{x:p.ax+p.avx*t,y:p.ay+p.avy*t},
      B:{x:p.bx+p.bvx*t,y:p.by+p.bvy*t},
      relative:{x:(p.ax-p.bx)+(p.avx-p.bvx)*t,y:(p.ay-p.by)+(p.avy-p.bvy)*t}
    };
  }
  function solve(input){
    const p=normalize(input),result=analyze(p);
    return Object.assign({},result,{
      stateAt:function(time){return stateAt(p,time);}
    });
  }
  return Object.freeze({analyze,normalize,stateAt,solve});
});
