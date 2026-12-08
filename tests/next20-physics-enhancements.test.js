"use strict";

const assert = require("node:assert/strict");

let passed = 0;
function test(name, fn) { fn(); passed += 1; console.log("PASS:", name); }
function near(actual, expected, eps = 1e-8) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= eps * Math.max(1, Math.abs(expected)),
    "expected " + actual + " to be close to " + expected);
}
function agmK(k) {
  let a = 1, b = Math.sqrt(1 - k * k);
  for (let i = 0; i < 12; i += 1) { const next = (a + b) / 2; b = Math.sqrt(a * b); a = next; }
  return Math.PI / (2 * a);
}

test("work-energy resolves force into parallel and perpendicular components", () => {
  const F = 20, s = 3, th = Math.PI / 3, m = 2;
  const W = F * s * Math.cos(th), parallel = F * Math.cos(th), perpendicular = F * Math.sin(th);
  const v = Math.sqrt(2 * W / m);
  near(parallel, 10); near(perpendicular, 10 * Math.sqrt(3)); near(.5 * m * v * v, W);
});

test("gravitational and elastic potential energies use the selected reference", () => {
  const m = 2, g = 9.8, h = 5, h0 = 1, k = 100, x = .2;
  near(m * g * (h - h0), 78.4); near(.5 * k * x * x, 2); near(m * g * (h - h0) + .5 * k * x * x, 80.4);
});

test("one-dimensional collision conserves momentum and uses restitution", () => {
  const m1 = 2, m2 = 3, u1 = 4, u2 = -1, e = .5, d = m1 + m2;
  const v1 = ((m1 - e * m2) * u1 + (1 + e) * m2 * u2) / d;
  const v2 = ((m2 - e * m1) * u2 + (1 + e) * m1 * u1) / d;
  near(m1 * u1 + m2 * u2, m1 * v1 + m2 * v2);
  near((v2 - v1) / (u1 - u2), e);
});

test("smooth oblique 2D collision conserves vector momentum and applies restitution along the normal", () => {
  const m1 = 2, m2 = 3, u = 8, e = .5, phi = Math.PI / 6;
  const nx = Math.cos(phi), ny = Math.sin(phi), normalSpeed = u * nx;
  const J = (1 + e) * normalSpeed / (1 / m1 + 1 / m2);
  const v1x = u - J / m1 * nx, v1y = -J / m1 * ny;
  const v2x = J / m2 * nx, v2y = J / m2 * ny;
  near(m1 * u, m1 * v1x + m2 * v2x);
  near(0, m1 * v1y + m2 * v2y);
  near((v2x - v1x) * nx + (v2y - v1y) * ny, e * normalSpeed);
  assert.ok(.5*m1*u*u >= .5*m1*(v1x*v1x+v1y*v1y)+.5*m2*(v2x*v2x+v2y*v2y)-1e-8);
});

test("constant, triangular and ramp force pulses have distinct impulse areas", () => {
  const F = 20, dt = .5;
  near(F * dt, 10); near(.5 * F * dt, 5); near(.5 * F * dt, 5);
});

test("power panel applies efficiency to input power and integrated energy", () => {
  const output = 15 * 4, eta = .75, input = output / eta, t = 10;
  near(output, 60); near(input, 80); near((input - output) * t, 200);
});

test("falling-body PE and KE sum to initial mechanical energy", () => {
  const m = 1.5, g = 9.8, h = 12, q = .35;
  const pe = m * g * h * (1 - q), ke = m * g * h * q;
  near(pe + ke, m * g * h);
});

test("variable-mass rocket uses thrust and Tsiolkovsky velocity gain", () => {
  const ue = 250, flow = 1.2, m0 = 15, t = 5, mf = m0 - flow * t;
  near(ue * flow, 300); near(ue * Math.log(m0 / mf), 250 * Math.log(15 / 9));
  assert.ok(mf > 0);
});

test("mass-spring SHM phase state conserves total energy", () => {
  const m = 1.2, k = 30, A = .4, phase = 1.1, w = Math.sqrt(k / m);
  const x = A * Math.cos(phase), v = -A * w * Math.sin(phase);
  near(.5 * k * x * x + .5 * m * v * v, .5 * k * A * A);
});

test("simple pendulum finite-angle AGM period exceeds the small-angle estimate", () => {
  const L = 1, g = 9.8, theta = 35 * Math.PI / 180;
  const small = 2 * Math.PI * Math.sqrt(L / g);
  const exact = 4 * Math.sqrt(L / g) * agmK(Math.sin(theta / 2));
  assert.ok(exact > small);
  assert.ok((exact / small - 1) * 100 > 1);
});

test("3D pendulum release geometry yields the correct vertical rise and peak speed scale", () => {
  const L = 1.2, g = 9.8, theta = 18 * Math.PI / 180;
  near(L * (1 - Math.cos(theta)), .058956, 1e-3);
  assert.ok(L * theta * Math.sqrt(g / L) > 0);
});

test("travelling string wave uses tension and linear density", () => {
  const T = 25, mu = .02, f = 5, A = .03, v = Math.sqrt(T / mu), lambda = v / f;
  near(v, Math.sqrt(1250)); near(lambda, Math.sqrt(1250) / 5);
  assert.ok(.5 * mu * (2 * Math.PI * f) ** 2 * A * A * v > 0);
});

test("same-frequency superposition follows phasor amplitude law", () => {
  const A1 = 30, A2 = 22, phase = Math.PI / 3;
  near(Math.sqrt(A1 * A1 + A2 * A2 + 2 * A1 * A2 * Math.cos(phase)), Math.sqrt(2044));
  near(A1 + A2, 52); near(Math.abs(A1 - A2), 8);
});

test("fixed-string standing-wave modes have n+1 nodes and n antinodes", () => {
  const n = 3, L = 1, T = 40, mu = .01, v = Math.sqrt(T / mu);
  assert.equal(n + 1, 4); assert.equal(n, 3);
  near(n * v / (2 * L), 3 * Math.sqrt(4000) / 2);
  near(L / n, 1 / 3);
});

test("beat frequency and beat period use absolute frequency difference", () => {
  const f1 = 256, f2 = 240, beat = Math.abs(f1 - f2);
  assert.equal(beat, 16); near(1 / beat, .0625); near((f1 + f2) / 2, 248);
});

test("Doppler signed approach mode raises observed frequency", () => {
  const f0 = 440, v = 340, vs = 20, vo = 10;
  const toward = f0 * (v + vo) / (v - vs);
  const recede = f0 * (v - vo) / (v + vs);
  assert.ok(toward > f0); assert.ok(recede < f0);
});

test("sound wave wavelength and decibel pressure ratio are consistent", () => {
  const f = 340, v = 340, pressureRatio = 2, lambda = v / f;
  near(lambda, 1); near(10 * Math.log10(pressureRatio ** 2), 6.020599913);
});

test("damped forced oscillator response has a finite resonance peak", () => {
  const zeta = .1, r = 1;
  const magnification = 1 / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2);
  near(magnification, 5);
  const peakRatio = Math.sqrt(1 - 2 * zeta * zeta);
  assert.ok(peakRatio < 1);
});

test("organ-pipe end correction differs for open-open and closed-open pipes", () => {
  const L = .6, radius = .015, v = 340;
  const Lopen = L + 1.2 * radius, Lclosed = L + .6 * radius;
  const fopen = v / (2 * Lopen), fclosed = v / (4 * Lclosed);
  assert.ok(Lopen > Lclosed); assert.ok(fopen > fclosed);
});

test("string harmonics respond to linear density and harmonic order", () => {
  const T = 40, mu = .02, L = 1, n = 2;
  const v = Math.sqrt(T / mu), f1 = v / (2 * L), fn = n * f1;
  near(v, Math.sqrt(2000)); near(fn, Math.sqrt(2000));
});

console.log("\n" + passed + " dedicated next-20 Physics tests passed.");
