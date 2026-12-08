"use strict";
const assert=require("node:assert/strict"),Vector=require("../core/Vector2DModel.js");let passed=0;
function test(name,fn){fn();passed++;console.log("PASS:",name);}
function near(a,b,t=1e-9){assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),"expected "+a+" close to "+b);}
test("addition and subtraction preserve signed components",()=>{const r=Vector.analyze({ax:3,ay:4,bx:-4,by:3});assert.deepEqual(r.sum,{x:-1,y:7});assert.deepEqual(r.difference,{x:7,y:1});near(r.magnitudeSum,Math.sqrt(50));near(r.magnitudeDifference,Math.sqrt(50));});
test("perpendicular vectors yield zero dot product and oriented area",()=>{const r=Vector.analyze({ax:3,ay:4,bx:-4,by:3});near(r.dot,0);near(r.cross,25);near(r.angleBetween,90);near(r.parallelogramArea,25);near(r.triangleArea,12.5);assert.equal(r.relation,"perpendicular");assert.equal(r.orientation,"counter-clockwise");});
test("parallel and antiparallel vectors are distinguished",()=>{assert.equal(Vector.analyze({ax:3,ay:4,bx:6,by:8}).relation,"parallel");const r=Vector.analyze({ax:3,ay:4,bx:-6,by:-8});assert.equal(r.relation,"antiparallel");near(r.angleBetween,180);near(r.cross,0);});
test("projection and perpendicular components reconstruct the original vector",()=>{const r=Vector.analyze({ax:3,ay:4,bx:4,by:0});assert.deepEqual(r.projectionAonB,{x:3,y:0});assert.deepEqual(r.perpendicularAtoB,{x:0,y:4});near(r.scalarProjectionAonB,3);assert.deepEqual(Vector.add(r.projectionAonB,r.perpendicularAtoB),r.A);});
test("zero vectors avoid undefined angles and projection division",()=>{const r=Vector.analyze({ax:0,ay:0,bx:2,by:1});assert.equal(r.angleBetween,null);assert.equal(r.directionA,null);assert.equal(r.projectionBonA,null);assert.equal(r.relation,"zero-vector");});
test("mixed quadrants return normalized selected direction",()=>{const r=Vector.analyze({ax:-4,ay:3,bx:2,by:-5,operation:"difference"});assert.deepEqual(r.selected,{x:-6,y:8});near(r.selectedDirection,126.86989764584402);});
test("invalid components are rejected",()=>{assert.throws(()=>Vector.analyze({ax:"bad",ay:0,bx:1,by:1}),/finite number/);});
console.log("\n"+passed+" Vector2D model tests passed.");
