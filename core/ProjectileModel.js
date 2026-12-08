/* VSH Projectile Model
 * Closed-form ideal projectile motion + bounded RK4 quadratic-drag integration.
 * Rendering is intentionally kept separate from this model.
 */
(function (root) {
  "use strict";

  const MAX_SPEED = 1000;
  const MAX_STEPS = 24000;
  const MAX_DRAG_DURATION = 180;
  const DEFAULT_AIR_DENSITY = 1.225;

  const OBJECTS = Object.freeze({
    soccer: Object.freeze({ id:"soccer", label:"Football / soccer ball", mass:0.43, diameter:0.22, cd:0.25, color:0xe9edf0, roughness:0.48, metalness:0.02, texture:"soccer" }),
    basketball: Object.freeze({ id:"basketball", label:"Basketball", mass:0.62, diameter:0.24, cd:0.47, color:0xc66d2e, roughness:0.66, metalness:0.01, texture:"basketball" }),
    cricket: Object.freeze({ id:"cricket", label:"Cricket ball", mass:0.156, diameter:0.072, cd:0.42, color:0x9b2028, roughness:0.36, metalness:0.08, texture:"cricket" }),
    tennis: Object.freeze({ id:"tennis", label:"Tennis ball", mass:0.058, diameter:0.067, cd:0.55, color:0xc8d84e, roughness:0.92, metalness:0, texture:"tennis" }),
    golf: Object.freeze({ id:"golf", label:"Golf ball", mass:0.0459, diameter:0.0427, cd:0.25, color:0xf2f3ef, roughness:0.38, metalness:0.02, texture:"golf" }),
    baseball: Object.freeze({ id:"baseball", label:"Baseball", mass:0.145, diameter:0.073, cd:0.36, color:0xe8e7dc, roughness:0.48, metalness:0, texture:"baseball" }),
    steel: Object.freeze({ id:"steel", label:"Steel sphere", mass:1.0, diameter:0.1, cd:0.47, color:0x9ca7b1, roughness:0.18, metalness:0.88, texture:"steel" }),
    paper: Object.freeze({ id:"paper", label:"Paper ball", mass:0.006, diameter:0.09, cd:0.82, color:0xd8d1bd, roughness:1, metalness:0, texture:"paper" }),
    wood: Object.freeze({ id:"wood", label:"Wooden ball", mass:0.12, diameter:0.1, cd:0.47, color:0x9b6b3c, roughness:0.82, metalness:0, texture:"wood" }),
    custom: Object.freeze({ id:"custom", label:"Custom sphere", mass:1, diameter:0.2, cd:0.47, color:0x73c8e5, roughness:0.32, metalness:0.18, texture:"custom" })
  });

  function finite(value, name) {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new TypeError(name + " must be a finite number.");
    return number;
  }

  function normalize(input) {
    const speed = finite(input.speed, "speed");
    const angleDeg = finite(input.angleDeg, "angle");
    const azimuthDeg = finite(input.azimuthDeg == null ? 0 : input.azimuthDeg, "azimuth");
    const height = finite(input.height == null ? 0 : input.height, "height");
    const gravity = finite(input.gravity, "gravity");
    const wind = finite(input.wind == null ? 0 : input.wind, "wind");
    const airDensity = finite(input.airDensity == null ? DEFAULT_AIR_DENSITY : input.airDensity, "air density");
    const airResistance = input.airResistance === true;
    const profile = typeof input.object === "string"
      ? OBJECTS[input.object]
      : input.object && typeof input.object === "object"
        ? input.object
        : OBJECTS.soccer;

    if (!profile) throw new RangeError("Unknown projectile object profile.");
    const mass = finite(profile.mass, "object mass");
    const diameter = finite(profile.diameter, "object diameter");
    const cd = finite(profile.cd, "drag coefficient");

    if (speed < 0 || speed > MAX_SPEED) throw new RangeError("Launch speed must be between 0 and " + MAX_SPEED + " m/s.");
    if (angleDeg < 0 || angleDeg > 90) throw new RangeError("Launch angle must be between 0° and 90°.");
    if (height < 0 || height > 2000) throw new RangeError("Launch height must be between 0 and 2000 m.");
    if (gravity <= 0 || gravity > 100) throw new RangeError("Gravity must be greater than 0 and no more than 100 m/s².");
    if (Math.abs(wind) > 100) throw new RangeError("Wind must be between -100 and +100 m/s.");
    if (airDensity < 0 || airDensity > 2) throw new RangeError("Air density must be between 0 and 2 kg/m³.");
    if (mass < 0.001 || mass > 10000 || diameter < 0.001 || diameter > 10 || cd < 0 || cd > 5) {
      throw new RangeError("Object properties are outside the supported lab bounds.");
    }

    const theta = angleDeg * Math.PI / 180;
    const phi = azimuthDeg * Math.PI / 180;
    const horizontal = speed * Math.cos(theta);
    const initial = {
      x:0,y:height,z:0,
      vx:horizontal*Math.cos(phi),
      vy:speed*Math.sin(theta),
      vz:horizontal*Math.sin(phi)
    };

    return {
      speed,angleDeg,azimuthDeg,height,gravity,wind,airDensity,airResistance,
      object:profile,mass,diameter,cd,area:Math.PI*Math.pow(diameter/2,2),
      initial
    };
  }

  function acceleration(state, p, dragEnabled) {
    if (!dragEnabled || p.airDensity === 0 || p.cd === 0) {
      return { ax:0, ay:-p.gravity, az:0 };
    }
    const rx = state.vx - p.wind;
    const ry = state.vy;
    const rz = state.vz;
    const relativeSpeed = Math.hypot(rx,ry,rz);
    const k = 0.5*p.airDensity*p.cd*p.area/p.mass;
    return {
      ax:-k*relativeSpeed*rx,
      ay:-p.gravity-k*relativeSpeed*ry,
      az:-k*relativeSpeed*rz
    };
  }

  function derivative(state, p, dragEnabled) {
    const a=acceleration(state,p,dragEnabled);
    return [state.vx,state.vy,state.vz,a.ax,a.ay,a.az];
  }

  function offset(state, slope, amount) {
    return {
      x:state.x+slope[0]*amount,
      y:state.y+slope[1]*amount,
      z:state.z+slope[2]*amount,
      vx:state.vx+slope[3]*amount,
      vy:state.vy+slope[4]*amount,
      vz:state.vz+slope[5]*amount
    };
  }

  function rk4(state, p, dt) {
    const k1=derivative(state,p,true);
    const k2=derivative(offset(state,k1,dt/2),p,true);
    const k3=derivative(offset(state,k2,dt/2),p,true);
    const k4=derivative(offset(state,k3,dt),p,true);
    const next={};
    const keys=["x","y","z","vx","vy","vz"];
    keys.forEach((key,index)=>{
      next[key]=state[key]+dt*(k1[index]+2*k2[index]+2*k3[index]+k4[index])/6;
    });
    return next;
  }

  function makeSample(state, time, p, dragEnabled) {
    const a=acceleration(state,p,dragEnabled);
    return {
      t:time,x:state.x,y:state.y,z:state.z,
      vx:state.vx,vy:state.vy,vz:state.vz,
      ax:a.ax,ay:a.ay,az:a.az,
      speed:Math.hypot(state.vx,state.vy,state.vz)
    };
  }

  function ideal(input, normalized) {
    const p=normalized || normalize(input);
    const s=p.initial;
    const discriminant=s.vy*s.vy+2*p.gravity*p.height;
    const flightTime=discriminant>0?(s.vy+Math.sqrt(discriminant))/p.gravity:0;
    const timeToPeak=s.vy>0?Math.min(flightTime,s.vy/p.gravity):0;
    const maxHeight=p.height+(s.vy>0?s.vy*s.vy/(2*p.gravity):0);
    const range=Math.hypot(s.vx*flightTime,s.vz*flightTime);
    const count=Math.max(1,Math.min(12000,Math.ceil(flightTime*30)));
    const samples=[];
    for(let i=0;i<=count;i++){
      const t=flightTime*i/count;
      const point={
        x:s.vx*t,y:p.height+s.vy*t-.5*p.gravity*t*t,z:s.vz*t,
        vx:s.vx,vy:s.vy-p.gravity*t,vz:s.vz
      };
      if(i===count)point.y=0;
      samples.push(makeSample(point,t,p,false));
    }
    const impact=samples[samples.length-1];
    return {
      model:"ideal",airResistance:false,flightTime,range,maxHeight,timeToPeak,
      initialVelocity:{x:s.vx,y:s.vy,z:s.vz},
      impactVelocity:{x:impact.vx,y:impact.vy,z:impact.vz,speed:impact.speed},
      maxSpeed:p.speed,maxAcceleration:p.gravity,
      samples,parameters:p,stepSize:flightTime/count
    };
  }

  function dragSimulation(input, normalized) {
    const p=normalized || normalize(input);
    const idealResult=ideal(input,p);
    const estimate=Math.max(idealResult.flightTime,0.02);
    const timeLimit=Math.min(MAX_DRAG_DURATION,Math.max(estimate*3+10,10));
    const baseDt=Math.min(1/120,timeLimit/MAX_STEPS);
    let state=Object.assign({},p.initial);
    let time=0;
    const samples=[makeSample(state,0,p,true)];
    let maxHeight=state.y;
    let timeToPeak=0;
    let hasPeaked=state.vy<=0;
    let impact=null;
    let maxSpeed=state.speed||p.speed;
    let maxAcceleration=0;

    if(p.height===0 && state.vy<=0){
      return {
        model:"quadratic-drag",airResistance:true,flightTime:0,range:0,
        maxHeight:0,timeToPeak:0,
        initialVelocity:{x:state.vx,y:state.vy,z:state.vz},
        impactVelocity:{x:state.vx,y:state.vy,z:state.vz,speed:p.speed},
        maxSpeed:p.speed,maxAcceleration:p.gravity,samples,parameters:p,
        stepSize:baseDt,idealComparison:idealResult
      };
    }

    for(let i=0;i<MAX_STEPS && time<timeLimit-1e-10;i++){
      const previous=state;
      const previousTime=time;
      const relativeSpeed=Math.hypot(state.vx-p.wind,state.vy,state.vz);
      const dragK=.5*p.airDensity*p.cd*p.area/p.mass;
      const stableDt=dragK*relativeSpeed>0 ? .18/(dragK*relativeSpeed) : baseDt;
      const dt=Math.max(1e-6,Math.min(baseDt,stableDt,timeLimit-time));
      let next=rk4(previous,p,dt);
      if(![next.x,next.y,next.z,next.vx,next.vy,next.vz].every(Number.isFinite)){
        throw new RangeError("Air-resistance integration became numerically unstable for these settings.");
      }
      time=previousTime+dt;
      maxSpeed=Math.max(maxSpeed,Math.hypot(next.vx,next.vy,next.vz));
      const accel=acceleration(next,p,true);
      maxAcceleration=Math.max(maxAcceleration,Math.hypot(accel.ax,accel.ay,accel.az));

      if(!hasPeaked && next.vy<=0){
        const ratio=previous.vy/(previous.vy-next.vy);
        timeToPeak=previousTime+dt*ratio;
        hasPeaked=true;
      }
      maxHeight=Math.max(maxHeight,next.y);

      if(next.y<=0 && previous.y>=0 && time>0.000001){
        const ratio=previous.y/(previous.y-next.y);
        const impactState={};
        ["x","y","z","vx","vy","vz"].forEach(key=>{
          impactState[key]=previous[key]+(next[key]-previous[key])*ratio;
        });
        impactState.y=0;
        const impactTime=previousTime+dt*ratio;
        impact=makeSample(impactState,impactTime,p,true);
        samples.push(impact);
        time=impactTime;
        state=impactState;
        break;
      }

      state=next;
      samples.push(makeSample(state,time,p,true));
    }

    if(!impact){
      throw new RangeError("This drag trajectory exceeded the 180 s calculation window. Reduce launch height or gravity settings.");
    }
    const range=Math.hypot(impact.x,impact.z);
    return {
      model:"quadratic-drag",airResistance:true,flightTime:impact.t,range,
      maxHeight,timeToPeak,
      initialVelocity:{x:p.initial.vx,y:p.initial.vy,z:p.initial.vz},
      impactVelocity:{x:impact.vx,y:impact.vy,z:impact.vz,speed:impact.speed},
      maxSpeed,maxAcceleration,samples,parameters:p,stepSize:dt,
      idealComparison:idealResult
    };
  }

  function simulate(input) {
    const p=normalize(input);
    return p.airResistance?dragSimulation(input,p):ideal(input,p);
  }

  function sampleAt(result, time) {
    if(!result || !Array.isArray(result.samples) || !result.samples.length) {
      throw new TypeError("A calculated trajectory is required.");
    }
    const t=Math.max(0,Math.min(finite(time,"time"),result.flightTime));
    const p=result.parameters;
    if(!result.airResistance){
      const s=p.initial;
      const point={
        x:s.vx*t,y:p.height+s.vy*t-.5*p.gravity*t*t,z:s.vz*t,
        vx:s.vx,vy:s.vy-p.gravity*t,vz:s.vz
      };
      if(t>=result.flightTime)point.y=0;
      return makeSample(point,t,p,false);
    }
    const samples=result.samples;
    let low=0,high=samples.length-1;
    while(low<high){
      const mid=(low+high)>>1;
      if(samples[mid].t<t)low=mid+1;else high=mid;
    }
    const b=samples[low],a=samples[Math.max(0,low-1)];
    if(b.t<=a.t+1e-12)return Object.assign({},b);
    const k=(t-a.t)/(b.t-a.t);
    const out={t};
    ["x","y","z","vx","vy","vz","ax","ay","az","speed"].forEach(key=>{
      out[key]=a[key]+(b[key]-a[key])*k;
    });
    if(t>=result.flightTime)out.y=0;
    return out;
  }

  function sampleBySecond(result, maximum) {
    const interval=Math.max(1,Number(maximum)||1);
    const out=[];
    for(let time=interval;time<result.flightTime-1e-9;time+=interval){
      out.push(sampleAt(result,time));
      if(out.length>=200)break;
    }
    return out;
  }

  const api=Object.freeze({
    MAX_SPEED,MAX_STEPS,MAX_DRAG_DURATION,DEFAULT_AIR_DENSITY,OBJECTS,
    normalize,simulate,ideal,dragSimulation,sampleAt,sampleBySecond
  });

  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  root.VSHProjectileModel=api;
})(typeof globalThis!=="undefined"?globalThis:this);
