"use strict";
const assert=require("node:assert/strict");
const Model=require("../projects/rolling-motion-model.js");
let passed=0;
function test(name,fn){fn();passed+=1;console.log("PASS:",name);}
function near(actual,expected,tolerance=1e-9){assert.ok(Math.abs(actual-expected)<=tolerance*Math.max(1,Math.abs(expected)),"expected "+actual+" close to "+expected);}
function values(input){return Model.calculate(input).values;}

test("standard rolling bodies use their correct inertia coefficients",()=>{
  near(Model.calculate({shape:"hoop"}).beta,1);
  near(Model.calculate({shape:"cylinder"}).beta,.5);
  near(Model.calculate({shape:"solidSphere"}).beta,.4);
  near(Model.calculate({shape:"hollowSphere"}).beta,2/3);
  near(values({shape:"cylinder",mass:2,radius:.35}).inertia,.1225);
});
test("pure rolling condition gives zero contact-point speed and correct top speed",()=>{
  const r=values({shape:"cylinder",mass:2,radius:.5,speed:3,omega:6});
  near(r.contactSlip,0);near(r.topSpeed,6);
});
test("independent translation and spin correctly detect forward and backward slip",()=>{
  near(values({radius:.5,speed:3,omega:4}).contactSlip,1);
  near(values({radius:.5,speed:3,omega:8}).contactSlip,-1);
  assert.equal(Model.calculate({radius:.5,speed:3,omega:4}).pureRolling,false);
});
test("translational and rotational kinetic energy sum to total kinetic energy",()=>{
  const r=values({shape:"cylinder",mass:2,radius:.5,speed:3,omega:6});
  near(r.translationalKE,9);near(r.rotationalKE,4.5);near(r.totalKE,13.5);
  near(r.translationalShare+r.rotationalShare,1);
  near(r.rotationalShare,1/3);
});
test("rolling down incline derives acceleration and angular acceleration",()=>{
  const r=values({shape:"cylinder",mass:2,radius:.5,theta:30,muStatic:1});
  near(r.inclineAcceleration,9.81*.5/1.5);
  near(r.angularAcceleration,r.inclineAcceleration/.5);
});
test("minimum static friction threshold distinguishes possible and impossible pure rolling",()=>{
  const sufficient=Model.calculate({shape:"cylinder",theta:30,muStatic:.5});
  const insufficient=Model.calculate({shape:"cylinder",theta:30,muStatic:.1});
  near(sufficient.values.muRequired,Math.tan(Math.PI/6)/3);
  assert.equal(sufficient.noSlipPossible,true);
  assert.equal(insufficient.noSlipPossible,false);
  assert.ok(insufficient.values.frictionMargin<0);
});
test("minimum friction coefficient is independent of total mass and radius",()=>{
  const a=values({shape:"solidSphere",mass:1,radius:.2,theta:40,muStatic:1});
  const b=values({shape:"solidSphere",mass:9,radius:.9,theta:40,muStatic:1});
  near(a.muRequired,b.muRequired);
});
test("energy from height conserves mgh into translational plus rotational kinetic energy",()=>{
  const r=values({shape:"cylinder",mass:2,radius:.5,height:2,gravity:9.81});
  near(r.dropTotalKE,2*9.81*2);
  near(r.dropSpeed,Math.sqrt(2*9.81*2/1.5));
  near(r.dropOmega,r.dropSpeed/.5);
  near(r.dropTransKE+r.dropRotKE,r.dropTotalKE);
});
test("zero incline and zero drop are finite and physically consistent",()=>{
  const r=values({shape:"hoop",theta:0,height:0});
  near(r.inclineAcceleration,0);near(r.staticFrictionRequired,0);near(r.dropSpeed,0);
});
test("supported body profiles are unique",()=>{
  const bodies=Model.getBodies();
  assert.equal(bodies.length,4);
  assert.equal(new Set(bodies.map(x=>x.id)).size,4);
});
test("invalid body, mass, radius, speed, spin, incline and friction inputs fail fast",()=>{
  assert.throws(()=>Model.calculate({shape:"unknown"}),/Unknown rolling body/);
  assert.throws(()=>Model.calculate({mass:0}),/mass must be greater than zero/);
  assert.throws(()=>Model.calculate({radius:0}),/radius must be greater than zero/);
  assert.throws(()=>Model.calculate({speed:-1}),/centre speed cannot be negative/);
  assert.throws(()=>Model.calculate({omega:-1}),/angular speed cannot be negative/);
  assert.throws(()=>Model.calculate({theta:90}),/between 0 and 90/);
  assert.throws(()=>Model.calculate({muStatic:-.1}),/cannot be negative/);
  assert.throws(()=>Model.calculate({height:-1}),/cannot be negative/);
  assert.throws(()=>Model.calculate({gravity:NaN}),/gravity must be finite/);
});
console.log("\n"+passed+" Rolling Motion model tests passed.");