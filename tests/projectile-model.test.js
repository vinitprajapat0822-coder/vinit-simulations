'use strict';
const assert=require('node:assert/strict');
const M=require('../core/ProjectileModel.js');
let passed=0;
function test(name,fn){
  try{fn();passed++;console.log('PASS:',name);}
  catch(error){console.error('FAIL:',name,'-',error.message);process.exitCode=1;}
}
function near(actual,expected,tol=1e-5){
  assert.ok(Number.isFinite(actual),'value is not finite: '+actual);
  assert.ok(Math.abs(actual-expected)<=tol,'expected '+expected+', got '+actual);
}
test('ideal 20 m/s at 45 degrees matches textbook range, height and time',()=>{
  const r=M.simulate({speed:20,angleDeg:45,azimuthDeg:0,height:0,gravity:10,airResistance:false,object:'soccer'});
  near(r.flightTime,2*Math.SQRT2);
  near(r.range,40);
  near(r.maxHeight,10);
  near(r.timeToPeak,Math.SQRT2);
});
test('horizontal launch from 20 m gives 20 m range at 10 m/s',()=>{
  const r=M.simulate({speed:10,angleDeg:0,height:20,gravity:10,airResistance:false,object:'soccer'});
  near(r.flightTime,2);
  near(r.range,20);
  near(M.sampleAt(r,1).y,15);
});
test('zero speed from a raised point is a vertical free fall',()=>{
  const r=M.simulate({speed:0,angleDeg:0,height:20,gravity:10,airResistance:false,object:'soccer'});
  near(r.flightTime,2);
  near(r.range,0);
  near(M.sampleAt(r,1).y,15);
});
test('zero speed at ground is a finite stationary state',()=>{
  const r=M.simulate({speed:0,angleDeg:35,height:0,gravity:9.81,airResistance:false,object:'soccer'});
  near(r.flightTime,0);
  near(r.range,0);
  assert.equal(r.samples.length,2);
});
test('vertical launch has zero range and correct maximum height',()=>{
  const r=M.simulate({speed:20,angleDeg:90,height:0,gravity:10,airResistance:false,object:'soccer'});
  near(r.range,0);
  near(r.maxHeight,20);
  near(r.flightTime,4);
});
test('azimuth rotates the trajectory into z without changing horizontal range',()=>{
  const a=M.simulate({speed:20,angleDeg:45,azimuthDeg:0,height:0,gravity:10,airResistance:false,object:'soccer'});
  const b=M.simulate({speed:20,angleDeg:45,azimuthDeg:90,height:0,gravity:10,airResistance:false,object:'soccer'});
  near(a.range,b.range);
  near(b.samples.at(-1).x,0,1e-8);
  near(b.samples.at(-1).z,40,1e-5);
});
test('quadratic air resistance reduces range for the same launch conditions',()=>{
  const base={speed:35,angleDeg:42,height:1.5,gravity:9.81,object:'soccer'};
  const ideal=M.simulate({...base,airResistance:false});
  const drag=M.simulate({...base,airResistance:true});
  assert.ok(drag.range<ideal.range,'drag range should be smaller than ideal range');
  assert.ok(drag.maxHeight<ideal.maxHeight,'drag maximum height should be smaller');
  assert.ok(drag.flightTime>0 && drag.samples.length>2);
});
test('RK4 trajectory ends on the ground and time remains monotonic',()=>{
  const r=M.simulate({speed:32,angleDeg:38,height:2,gravity:9.81,airResistance:true,object:'tennis'});
  near(r.samples.at(-1).y,0,1e-9);
  for(let i=1;i<r.samples.length;i++)assert.ok(r.samples[i].t>r.samples[i-1].t);
  near(M.sampleAt(r,r.flightTime).y,0,1e-9);
});
test('headwind and tailwind change the calculated path',()=>{
  const base={speed:38,angleDeg:40,height:0,gravity:9.81,airResistance:true,object:'soccer'};
  const calm=M.simulate({...base,wind:0});
  const head=M.simulate({...base,wind:-12});
  const tail=M.simulate({...base,wind:12});
  assert.ok(tail.range>calm.range);
  assert.ok(head.range<calm.range);
});
test('heavy and light objects use their own mass and diameter in drag',()=>{
  const common={speed:30,angleDeg:40,height:0,gravity:9.81,airResistance:true};
  const steel=M.simulate({...common,object:'steel'});
  const paper=M.simulate({...common,object:'paper'});
  assert.ok(steel.range>paper.range);
});
test('speed ceiling is enforced at 1000 m/s',()=>{
  assert.throws(()=>M.simulate({speed:1001,angleDeg:45,height:0,gravity:9.81,object:'soccer'}),RangeError);
  near(M.normalize({speed:1000,angleDeg:45,height:0,gravity:9.81,object:'soccer'}).speed,1000);
});
test('invalid angle, gravity, height and object are rejected',()=>{
  assert.throws(()=>M.simulate({speed:10,angleDeg:91,height:0,gravity:9.81,object:'soccer'}),RangeError);
  assert.throws(()=>M.simulate({speed:10,angleDeg:45,height:0,gravity:0,object:'soccer'}),RangeError);
  assert.throws(()=>M.simulate({speed:10,angleDeg:45,height:-1,gravity:9.81,object:'soccer'}),RangeError);
  assert.throws(()=>M.simulate({speed:10,angleDeg:45,height:0,gravity:9.81,object:'missing'}),RangeError);
});
test('second markers are exact interpolated timestamps',()=>{
  const r=M.simulate({speed:28,angleDeg:40,height:1,gravity:9.81,airResistance:false,object:'basketball'});
  const marks=M.sampleBySecond(r,1);
  assert.ok(marks.length>=1);
  marks.forEach((mark,index)=>near(mark.t,index+1,1e-9));
});

test('1000 m/s ideal run is accepted and generates a finite adaptive visual path',()=>{
  const r=M.simulate({speed:1000,angleDeg:45,height:0,gravity:9.81,airResistance:false,object:'steel'});
  assert.ok(r.range>0 && r.maxHeight>0 && r.flightTime>0);
  assert.ok(r.samples.length<=12001);
  near(r.samples.at(-1).y,0,1e-9);
});
test('high-speed, elevated steel sphere with drag reaches the ground within the solver bound',()=>{
  const r=M.simulate({speed:1000,angleDeg:89,height:2000,gravity:1.6,airResistance:true,object:'steel'});
  assert.ok(r.flightTime>0 && r.flightTime<=M.MAX_DRAG_DURATION);
  near(r.samples.at(-1).y,0,1e-8);
});
test('zero air density approaches the analytical no-drag trajectory',()=>{
  const p={speed:120,angleDeg:53,height:18,gravity:9.81,object:'basketball'};
  const ideal=M.simulate({...p,airResistance:false});
  const vacuum=M.simulate({...p,airResistance:true,airDensity:0});
  near(vacuum.range,ideal.range,0.002);
  near(vacuum.maxHeight,ideal.maxHeight,0.002);
  near(vacuum.flightTime,ideal.flightTime,0.002);
});
test('custom object mass, diameter and drag coefficient are validated and applied',()=>{
  const custom={id:'custom',label:'Custom sphere',mass:2,diameter:.35,cd:.8,color:0x73c8e5};
  const r=M.simulate({speed:42,angleDeg:37,height:0,gravity:9.81,airResistance:true,object:custom});
  assert.equal(r.parameters.mass,2);
  assert.equal(r.parameters.diameter,.35);
  assert.equal(r.parameters.cd,.8);
  assert.ok(r.range>0);
  assert.throws(()=>M.simulate({speed:20,angleDeg:45,height:0,gravity:9.81,airResistance:true,object:{...custom,mass:0}}),RangeError);
});
test('long flights use a finite bounded integration time rather than returning a partial trajectory',()=>{
  assert.throws(()=>M.simulate({speed:0,angleDeg:0,height:2000,gravity:.01,airResistance:true,object:'steel'}),RangeError);
});

console.log('\n'+passed+'/18 advanced projectile model tests passed.');
