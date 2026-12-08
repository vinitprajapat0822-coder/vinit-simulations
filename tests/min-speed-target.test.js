'use strict';

const assert = require('node:assert/strict');
const Target = require('../core/TargetMotionModel.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (error) {
    console.error('FAIL:', name, '-', error.message);
    process.exitCode = 1;
  }
}
function near(actual, expected, tolerance = 1e-8) {
  assert.ok(Number.isFinite(actual), 'expected a finite number, got ' + actual);
  assert.ok(Math.abs(actual - expected) <= tolerance,
    'expected ' + expected + ', got ' + actual);
}

test('minimum speed and optimum angle for target (30,40), g=10', () => {
  const result = Target.minimumSpeed(30, 40, 10);
  near(result.distance, 50);
  near(result.speed, 30);
  near(result.angleDeg, 71.56505117707799);
  near(result.flightTime, Math.sqrt(10));
});

test('minimum-speed trajectory reaches the requested target exactly', () => {
  const minimum = Target.minimumSpeed(30, 40, 10);
  const solved = Target.solve(30, 40, minimum.speed, 10);
  assert.equal(solved.reachable, true);
  assert.equal(solved.solutionCount, 1);
  near(solved.angles[0].angle, minimum.angle);
  const end = Target.sampleAt(solved.angles[0], solved.angles[0].flightTime);
  near(end.x, 30);
  near(end.y, 40);
});

test('same-level target has square-root gR minimum and 45 degree optimum', () => {
  const result = Target.minimumSpeed(30, 0, 10);
  near(result.speed, Math.sqrt(300));
  near(result.angleDeg, 45);
  near(result.flightTime, Math.sqrt(6));
});

test('target below launch level is supported with stable geometry', () => {
  const result = Target.minimumSpeed(30, -30, 9.81);
  near(result.distance, Math.hypot(30, -30));
  near(result.speed, Math.sqrt(9.81 * (Math.hypot(30, 30) - 30)));
  assert.ok(result.angleDeg > 0 && result.angleDeg < 45);
});

test('reachable target above launch level can have two physical launch angles', () => {
  const result = Target.solve(30, 40, 40, 9.81);
  assert.equal(result.reachable, true);
  assert.equal(result.solutionCount, 2);
  assert.ok(result.angles[0].angle < result.angles[1].angle);
  assert.equal(result.angles[0].kind, 'low');
  assert.equal(result.angles[1].kind, 'high');
});

test('target below launch level can have two physical angles near minimum speed', () => {
  const result = Target.solve(30, -30, 11.5, 9.81);
  assert.equal(result.reachable, true);
  assert.equal(result.solutionCount, 2);
});

test('target below launch level can have only one physical angle at higher speed', () => {
  const result = Target.solve(30, -30, 15, 9.81);
  assert.equal(result.reachable, true);
  assert.equal(result.solutionCount, 1);
  assert.equal(result.status, 'single-angle');
});

test('speed below the analytical minimum is unreachable', () => {
  const result = Target.solve(30, 40, 10, 9.81);
  assert.equal(result.reachable, false);
  assert.equal(result.solutionCount, 0);
  assert.equal(result.status, 'below-minimum');
});

test('the discriminant tangent is returned as one unique minimum solution', () => {
  const minimum = Target.minimumSpeed(80, 60, 9.81);
  const result = Target.solve(80, 60, minimum.speed, 9.81);
  assert.equal(result.solutionCount, 1);
  assert.equal(result.status, 'minimum');
  near(result.angles[0].angle, minimum.angle, 1e-7);
});

test('maximum supported launch speed retains accurate low and high roots without cancellation', () => {
  const result = Target.solve(30, 40, 1000000, 9.81);
  assert.equal(result.solutionCount, 2);
  const low = result.angles[0];
  const high = result.angles[1];
  assert.ok(low.angle > 0 && low.angle < high.angle && high.angle < Math.PI / 2);
  const lowEnd = Target.sampleAt(low, low.flightTime);
  const highEnd = Target.sampleAt(high, high.flightTime);
  near(lowEnd.x, 30);
  near(lowEnd.y, 40);
  near(highEnd.x, 30);
  near(highEnd.y, 40);
});

test('trajectory samples are monotonic in time and terminate at the target', () => {
  const solved = Target.solve(25, 18, 35, 9.81);
  assert.equal(solved.reachable, true);
  const points = Target.trajectory(solved.angles[0], 120);
  assert.equal(points.length, 121);
  for (let i = 1; i < points.length; i++) {
    assert.ok(points[i].t > points[i - 1].t);
  }
  near(points.at(-1).x, 25);
  near(points.at(-1).y, 18);
});

test('target velocity and impact speed obey energy conservation', () => {
  const solved = Target.solve(30, 40, 40, 9.81);
  for (const angle of solved.angles) {
    near(
      angle.targetVelocity.speed ** 2,
      40 ** 2 - 2 * 9.81 * 40,
      1e-6
    );
  }
});

test('invalid target coordinates and gravity are rejected', () => {
  assert.throws(() => Target.minimumSpeed(0, 4, 9.81), RangeError);
  assert.throws(() => Target.minimumSpeed(4, 2, 0), RangeError);
  assert.throws(() => Target.minimumSpeed(NaN, 2, 9.81), TypeError);
  assert.throws(() => Target.solve(4, 2, 0, 9.81), RangeError);
});

test('sample times and sample solutions are validated', () => {
  const solved = Target.solve(30, 40, 40, 9.81);
  assert.throws(() => Target.sampleAt(null, 1), TypeError);
  assert.throws(() => Target.sampleAt(solved.angles[0], NaN), TypeError);
});

console.log('\n' + passed + '/14 minimum-speed target model tests passed.');
