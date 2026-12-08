"use strict";
const assert=require("node:assert/strict");
const Relative=require("../projects/relative-motion-engine.js");
let passed=0;
function test(name,fn){fn();passed+=1;console.log("PASS:",name);}
function near(actual,expected,tol=1e-8){assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tol*Math.max(1,Math.abs(expected)),actual+" not close to "+expected);}

test("head-on motion solves closing speed, closest approach and finite-radius contact",()=>{
  const r=Relative.analyze({ax:-6,ay:0,avx:3,avy:0,bx:6,by:0,bvx:-1,bvy:0,radius:.5});
  near(r.relativeSpeed,4);near(r.radialSpeed,-4);near(r.closingSpeed,4);
  near(r.timeToCPA,3);near(r.closestApproach.distance,0);near(r.contactTime,2.875);
  assert.equal(r.classification,"future-contact");
});

test("overtaking motion finds the catch-up time from signed relative velocity",()=>{
  const r=Relative.analyze({ax:-8,bx:-4,avx:4,bvx:2,radius:.3});
  near(r.timeToCPA,2);near(r.contactTime,1.85);near(r.closestApproach.distance,0);
});

test("two-dimensional crossing solves an exact meeting without assuming collinearity",()=>{
  const r=Relative.analyze({ax:-6,ay:0,avx:2,avy:0,bx:0,by:-6,bvx:0,bvy:2,radius:.2});
  near(r.timeToCPA,3);near(r.closestApproach.distance,0);near(r.contactTime,3-Math.sqrt(.2*.2/8));
  assert.equal(r.willContact,true);
});

test("near-miss geometry computes nonzero closest separation and no collision",()=>{
  const r=Relative.analyze({ax:-6,ay:0,avx:2,avy:0,bx:0,by:-6,bvx:0,bvy:1.5,radius:.55});
  near(r.timeToCPA,3.36);near(r.closestApproach.distance,1.2);
  assert.equal(r.willContact,false);assert.equal(r.classification,"near-miss");
});

test("separating objects have zero future CPA time and no false closing speed",()=>{
  const r=Relative.analyze({ax:0,bx:5,avx:-2,bvx:0,radius:.5});
  assert.equal(r.isApproaching,false);near(r.closingSpeed,0);near(r.timeToCPA,0);
  near(r.closestApproach.distance,5);assert.equal(r.willContact,false);
});

test("equal velocities preserve separation and have no finite encounter time",()=>{
  const r=Relative.analyze({ax:0,ay:0,avx:3,avy:2,bx:4,by:3,bvx:3,bvy:2});
  near(r.relativeSpeed,0);near(r.distance,5);assert.equal(r.timeToCPA,null);
  assert.equal(r.classification,"constant-separation");
});

test("already-overlapping bodies are reported as contact at t=0",()=>{
  const r=Relative.analyze({ax:0,bx:.2,radius:.5});
  assert.equal(r.contactTime,0);assert.equal(r.contactKind,"already-in-contact");
});

test("stateAt returns each body's independently propagated vector position",()=>{
  const s=Relative.stateAt({ax:1,ay:2,avx:3,avy:-1,bx:-2,by:4,bvx:1,bvy:2},2);
  near(s.A.x,7);near(s.A.y,0);near(s.B.x,0);near(s.B.y,8);
  near(s.relative.x,7);near(s.relative.y,-8);
});

test("invalid physical inputs are rejected instead of silently poisoning the solver",()=>{
  assert.throws(()=>Relative.analyze({avx:Infinity}),/finite number/);
  assert.throws(()=>Relative.stateAt({},NaN),/finite number/);
});

console.log("\n"+passed+" Relative Velocity model tests passed.");
