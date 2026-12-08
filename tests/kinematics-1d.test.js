"use strict";

const assert = require("node:assert/strict");
const Motion = require("../core/Kinematics1DModel.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log("PASS:", name);
}

const base = { x0: 0, u: 8, a: -2, tMax: 8 };

test("initial state and constant-acceleration equations", () => {
  const state = Motion.stateAt(base, 0);
  assert.equal(state.position, 0);
  assert.equal(state.velocity, 8);
  assert.equal(state.acceleration, -2);
  assert.equal(state.displacement, 0);
  assert.equal(state.distance, 0);
  assert.equal(state.averageVelocity, null);
});

test("position and velocity match SUVAT at arbitrary time", () => {
  assert.equal(Motion.positionAt(base, 2), 12);
  assert.equal(Motion.velocityAt(base, 2), 4);
  assert.equal(Motion.positionAt(base, 4), 16);
  assert.equal(Motion.velocityAt(base, 4), 0);
});

test("position and velocity after the turning point", () => {
  assert.equal(Motion.positionAt(base, 8), 0);
  assert.equal(Motion.velocityAt(base, 8), -8);
});

test("turning time is reported only inside the open time interval", () => {
  assert.equal(Motion.turningTime(base), 4);
  assert.equal(Motion.turningTime({ x0: 0, u: 8, a: 0, tMax: 8 }), null);
  assert.equal(Motion.turningTime({ x0: 0, u: 8, a: -2, tMax: 4 }), null);
});

test("distance travelled includes the reversal segment", () => {
  assert.equal(Motion.distanceTravelled(base, 8), 32);
  assert.equal(Motion.distanceTravelled(base, 4), 16);
});

test("average velocity and average speed use signed and path quantities", () => {
  const state = Motion.stateAt(base, 8);
  assert.equal(state.averageVelocity, 0);
  assert.equal(state.averageSpeed, 4);
});

test("negative initial velocity with positive acceleration reverses correctly", () => {
  const p = { x0: 3, u: -6, a: 2, tMax: 6 };
  assert.equal(Motion.turningTime(p), 3);
  assert.equal(Motion.positionAt(p, 3), -6);
  assert.equal(Motion.distanceTravelled(p, 6), 18);
});

test("uniform motion has constant velocity and no reversal", () => {
  const p = { x0: -4, u: 3, a: 0, tMax: 5 };
  assert.equal(Motion.positionAt(p, 5), 11);
  assert.equal(Motion.velocityAt(p, 5), 3);
  assert.equal(Motion.distanceTravelled(p, 5), 15);
  assert.equal(Motion.phaseAt(p, 2), "constant");
});

test("rest remains stationary", () => {
  const p = { x0: 6, u: 0, a: 0, tMax: 9 };
  const state = Motion.stateAt(p, 9);
  assert.equal(state.position, 6);
  assert.equal(state.distance, 0);
  assert.equal(Motion.phaseAt(p, 4), "rest");
});

test("position extrema include an interior turning point", () => {
  const bounds = Motion.positionExtrema(base);
  assert.equal(bounds.min, 0);
  assert.equal(bounds.max, 16);
  assert.equal(bounds.points.length, 3);
});

test("time-at-position solver returns both physical roots", () => {
  const result = Motion.timesAtPosition(base, 12);
  assert.equal(result.times.length, 2);
  assert.ok(Math.abs(result.times[0] - 2) < 1e-10);
  assert.ok(Math.abs(result.times[1] - 6) < 1e-10);
});

test("time-at-position solver handles a repeated tangent root", () => {
  const result = Motion.timesAtPosition(base, 16);
  assert.deepEqual(result.times, [4]);
});

test("time-at-position solver handles unreachable and uniform-motion cases", () => {
  assert.deepEqual(Motion.timesAtPosition(base, 20).times, []);
  assert.deepEqual(
    Motion.timesAtPosition({ x0: 0, u: 2, a: 0, tMax: 5 }, 6).times,
    []
  );
  assert.deepEqual(
    Motion.timesAtPosition({ x0: 0, u: 2, a: 0, tMax: 5 }, 6).times,
    []
  );
  assert.deepEqual(
    Motion.timesAtPosition({ x0: 3, u: 0, a: 0, tMax: 5 }, 3),
    { times: [], allTimes: true, discriminant: null }
  );
});

test("sample produces ordered points including exact endpoints", () => {
  const points = Motion.sample(base, 10);
  assert.equal(points.length, 11);
  assert.equal(points[0].time, 0);
  assert.equal(points[10].time, 8);
  assert.equal(points[10].position, 0);
});

test("input and time bounds reject invalid values", () => {
  assert.throws(() => Motion.normalize({ x0: NaN, u: 1, a: 0, tMax: 1 }), /finite/);
  assert.throws(() => Motion.normalize({ x0: 0, u: 1, a: 0, tMax: 0 }), /greater than zero/);
  assert.throws(() => Motion.positionAt(base, 9), /inside the configured time window/);
  assert.throws(() => Motion.timesAtPosition(base, Infinity), /finite/);
});

test("phase classification distinguishes speeding up, slowing down and turning", () => {
  assert.equal(Motion.phaseAt(base, 1), "slowing-down");
  assert.equal(Motion.phaseAt(base, 6), "speeding-up");
  assert.equal(Motion.phaseAt(base, 4), "turning");
});

console.log("\n" + passed + " kinematics 1D model tests passed.");
