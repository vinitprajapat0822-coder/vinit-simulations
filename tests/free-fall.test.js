"use strict";

const assert = require("node:assert/strict");
const Fall = require("../core/FreeFallModel.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log("PASS:", name);
}
function near(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    "expected " + actual + " to be close to " + expected);
}

test("free fall from rest matches textbook time and impact speed", () => {
  const p = { h: 20, u: 0, g: 10 };
  near(Fall.timeToGround(p), 2);
  near(Fall.impactSpeed(p), 20);
  near(Fall.impactVelocity(p), -20);
  near(Fall.maximumHeight(p), 20);
});

test("upward launch uses the physically correct positive ground-impact root", () => {
  const p = { h: 20, u: 10, g: 10 };
  near(Fall.timeToGround(p), (10 + Math.sqrt(500)) / 10);
  near(Fall.impactVelocity(p), -Math.sqrt(500));
  near(Fall.apexTime(p), 1);
  near(Fall.maximumHeight(p), 25);
});

test("upward launch reaches its apex with zero velocity and non-zero downward acceleration", () => {
  const p = { h: 20, u: 10, g: 10 };
  const state = Fall.stateAt(p, 1);
  near(state.height, 25);
  near(state.velocity, 0);
  near(state.acceleration, -10);
  assert.equal(Fall.phaseAt(p, 1), "turning");
});

test("downward launch uses a cancellation-safe impact-time solution", () => {
  const p = { h: 20, u: -10, g: 10 };
  near(Fall.timeToGround(p), (Math.sqrt(500) - 10) / 10);
  near(Fall.heightAt(p, 0.5), 13.75);
  near(Fall.velocityAt(p, 0.5), -15);
  near(Fall.distanceTravelled(p, 0.5), 6.25);
});

test("distance travelled includes ascent and subsequent descent", () => {
  const p = { h: 20, u: 10, g: 10 };
  near(Fall.distanceTravelled(p, 1), 5);
  near(Fall.distanceTravelled(p, Fall.timeToGround(p)), 30);
});

test("displacement stays signed while path distance is non-negative", () => {
  const p = { h: 20, u: 10, g: 10 };
  const state = Fall.stateAt(p, Fall.timeToGround(p));
  near(state.displacement, -20);
  near(state.distance, 30);
  near(state.averageVelocity, -20 / Fall.timeToGround(p));
  near(state.averageSpeed, 30 / Fall.timeToGround(p));
});

test("mechanical energy per unit mass is conserved at every instant", () => {
  const p = { h: 20, u: 10, g: 10 };
  const initial = Fall.stateAt(p, 0).mechanicalSpecific;
  for (const t of [0.25, 0.75, 1, 1.5, 2.5, Fall.timeToGround(p)]) {
    near(Fall.stateAt(p, t).mechanicalSpecific, initial, 1e-8);
  }
});

test("height solver finds ascending and descending crossings", () => {
  const result = Fall.timesAtHeight({ h: 20, u: 10, g: 10 }, 24);
  assert.equal(result.times.length, 2);
  near(Fall.heightAt({ h: 20, u: 10, g: 10 }, result.times[0]), 24);
  near(Fall.heightAt({ h: 20, u: 10, g: 10 }, result.times[1]), 24);
});

test("height solver returns one physical descending crossing for a lower level", () => {
  const result = Fall.timesAtHeight({ h: 20, u: 10, g: 10 }, 15);
  assert.equal(result.times.length, 1);
  near(Fall.heightAt({ h: 20, u: 10, g: 10 }, result.times[0]), 15);
});

test("height solver returns one repeated solution at the apex", () => {
  const result = Fall.timesAtHeight({ h: 20, u: 10, g: 10 }, 25);
  assert.equal(result.times.length, 1);
  near(result.times[0], 1);
});

test("height solver treats initial height and ground impact as physical times", () => {
  const p = { h: 20, u: 10, g: 10 };
  const initial = Fall.timesAtHeight(p, 20);
  assert.equal(initial.times.length, 2);
  near(initial.times[0], 0);
  near(initial.times[1], 2);
  const ground = Fall.timesAtHeight(p, 0);
  assert.equal(ground.times.length, 1);
  near(ground.times[0], Fall.timeToGround(p));
});

test("unreachable heights return no time solutions", () => {
  assert.deepEqual(Fall.timesAtHeight({ h: 20, u: 0, g: 10 }, 21).times, []);
  assert.deepEqual(Fall.timesAtHeight({ h: 20, u: 0, g: 10 }, 30).times, []);
});

test("Moon gravity changes flight time and impact speed correctly", () => {
  const earth = Fall.stateAt({ h: 20, u: 0, g: 9.8 }, 0);
  const moon = { h: 20, u: 0, g: 1.62 };
  assert.ok(Fall.timeToGround(moon) > Fall.timeToGround({ h: 20, u: 0, g: 9.8 }));
  assert.ok(Fall.impactSpeed(moon) < Fall.impactSpeed({ h: 20, u: 0, g: 9.8 }));
  assert.equal(earth.height, 20);
});

test("trajectory samples include exact launch and ground endpoints", () => {
  const p = { h: 20, u: 5, g: 9.8 };
  const points = Fall.sample(p, 20);
  assert.equal(points.length, 21);
  near(points[0].time, 0);
  near(points[0].height, 20);
  near(points[20].time, Fall.timeToGround(p));
  near(points[20].height, 0);
});

test("phase classification distinguishes ascent, descent and impact", () => {
  const p = { h: 20, u: 10, g: 10 };
  assert.equal(Fall.phaseAt(p, 0.5), "ascending");
  assert.equal(Fall.phaseAt(p, 1.5), "descending");
  assert.equal(Fall.phaseAt(p, Fall.timeToGround(p)), "impact");
});

test("invalid physical parameters and simulation times are rejected", () => {
  assert.throws(() => Fall.normalize({ h: 0, u: 0, g: 9.8 }), /height/);
  assert.throws(() => Fall.normalize({ h: 20, u: 0, g: 0 }), /Gravity/);
  assert.throws(() => Fall.normalize({ h: 20, u: NaN, g: 9.8 }), /finite/);
  assert.throws(() => Fall.heightAt({ h: 20, u: 0, g: 9.8 }, -1), /between launch and ground impact/);
  assert.throws(() => Fall.velocityAt({ h: 20, u: 0, g: 9.8 }, 99), /between launch and ground impact/);
  assert.throws(() => Fall.timesAtHeight({ h: 20, u: 0, g: 9.8 }, NaN), /finite/);
});

console.log("\n" + passed + " free-fall model tests passed.");
