"use strict";
const assert=require("node:assert/strict");
const Model=require("../projects/moment-of-inertia-model.js");
let passed=0;
function test(name,fn){fn();passed+=1;console.log("PASS:",name);}
function near(actual,expected,tol=1e-9){assert.ok(Math.abs(actual-expected)<=tol*Math.max(1,Math.abs(expected)),"expected "+actual+" close to "+expected);}
function values(input){return Model.calculate(input).values;}

test("standard bodies use correct centre-of-mass moments",()=>{
  near(values({shape:"point",mass:2,offset:.8,axisMode:"parallel"}).inertia,1.28);
  near(values({shape:"ring",mass:2,dimension:.8,axisMode:"cm"}).inertia,1.28);
  near(values({shape:"disk",mass:2,dimension:.8,axisMode:"cm"}).inertia,.64);
  near(values({shape:"solidSphere",mass:2,dimension:.8,axisMode:"cm"}).inertia,.512);
  near(values({shape:"hollowSphere",mass:2,dimension:.8,axisMode:"cm"}).inertia,2/3*2*.8*.8);
  near(values({shape:"rod",mass:3,dimension:2,axisMode:"cm"}).inertia,1);
});
test("parallel-axis theorem adds Md squared without changing the CM value",()=>{
  const r=values({shape:"disk",mass:2,dimension:.8,axisMode:"parallel",offset:.6});
  near(r.iCM,.64);near(r.shiftAddition,.72);near(r.inertia,1.36);
});
test("uniform rod about one end gives ML squared over three",()=>{
  const r=values({shape:"rod",mass:3,dimension:2,axisMode:"end"});
  near(r.distanceToAxis,1);near(r.iCM,1);near(r.shiftAddition,3);near(r.inertia,4);
});
test("moment scales linearly with mass and quadratically with size",()=>{
  const base=values({shape:"ring",mass:2,dimension:.5,axisMode:"cm"}).inertia;
  near(values({shape:"ring",mass:4,dimension:.5,axisMode:"cm"}).inertia/base,2);
  near(values({shape:"ring",mass:2,dimension:1,axisMode:"cm"}).inertia/base,4);
});
test("torque, angular acceleration, rotational energy and angular momentum are consistent",()=>{
  const r=values({shape:"disk",mass:2,dimension:.8,axisMode:"cm",torque:-4,omega:6});
  near(r.inertia,.64);near(r.angularAcceleration,-6.25);near(r.rotationalKE,11.52);near(r.angularMomentum,3.84);
  near(r.period,2*Math.PI/6);near(r.rpm,6*60/(2*Math.PI));
});
test("zero angular speed reports no finite period and zero rotational energy",()=>{
  const r=values({shape:"ring",mass:2,dimension:1,axisMode:"cm",omega:0});
  assert.equal(r.period,null);near(r.rotationalKE,0);near(r.angularMomentum,0);
});
test("point mass on its own axis has zero inertia and undefined torque response",()=>{
  const r=Model.calculate({shape:"point",mass:2,axisMode:"cm",torque:4});
  near(r.values.inertia,0);assert.equal(r.values.angularAcceleration,null);assert.match(r.caution,/I = 0/);
});
test("six supported body profiles are unique",()=>{
  const shapes=Model.getShapes();assert.equal(shapes.length,6);assert.equal(new Set(shapes.map(x=>x.id)).size,6);
});
test("invalid shape, mass, geometry, offset and non-finite inputs fail fast",()=>{
  assert.throws(()=>Model.calculate({shape:"unknown"}),/Unknown mass distribution/);
  assert.throws(()=>Model.calculate({shape:"disk",mass:0}),/mass must be greater than zero/);
  assert.throws(()=>Model.calculate({shape:"disk",dimension:0}),/radius must be greater than zero/);
  assert.throws(()=>Model.calculate({shape:"disk",offset:-.1,axisMode:"parallel"}),/cannot be negative/);
  assert.throws(()=>Model.calculate({shape:"ring",torque:NaN}),/torque must be a finite number/);
  assert.throws(()=>Model.calculate({shape:"disk",axisMode:"end"}),/only for a uniform thin rod/);
});
console.log("\\n"+passed+" Moment of Inertia model tests passed.");