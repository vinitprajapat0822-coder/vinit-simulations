"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Model = require("../core/LabIntelligenceModel.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log("PASS:", name);
}
function near(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    "expected " + actual + " to be close to " + expected);
}
function run(id, input) {
  const result = Model.calculate(id, input);
  assert.equal(result.id, id);
  assert.ok(result.metrics.length >= 4, id + " should expose four live metrics");
  assert.ok(result.formulas.length >= 2, id + " should expose model equations");
  return result;
}
function metric(result, label) {
  const found = result.metrics.find(([name]) => name === label);
  assert.ok(found, "missing metric " + label);
  return found[1];
}

test("relative velocity retains signed direction and relative speed", () => {
  const r = run("relative", { va: 6, vb: 2 });
  assert.equal(metric(r, "Relative velocity A/B"), "4.00 m/s");
  assert.equal(metric(r, "Relative speed magnitude"), "4.00 m/s");
  assert.equal(metric(r, "Direction relation"), "Same direction");
  const opposite = run("relative", { va: 6, vb: -2 });
  assert.equal(metric(opposite, "Direction relation"), "Opposite directions");
});

test("relative-motion JEE profile derives 2D vector encounter and finite-radius contact", () => {
  const r = run("relative", {
    mode: "2d", ax: -6, ay: 0, vax: 2, vay: 0,
    bx: 0, by: -6, vbx: 0, vby: 2, radius: .2
  });
  assert.equal(metric(r, "Relative velocity x"), "2.00 m/s");
  assert.equal(metric(r, "Relative velocity y"), "-2.00 m/s");
  assert.equal(metric(r, "Time to closest approach"), "3.00 s");
  assert.equal(metric(r, "Minimum separation"), "0.00 m");
  assert.equal(metric(r, "Time to contact"), "2.93 s");
});

test("2D vector resultant resolves components and direction", () => {
  const r = run("vectors", { A: 8, B: 6, ang: 50 });
  near(Number(metric(r, "Resultant Rx")), 11.86, .001);
  near(Number(metric(r, "Resultant Ry")), 4.60, .001);
  near(Number(metric(r, "Resultant magnitude")), 12.72, .001);
});

test("component-based 2D vector profile reports dot, cross, projection and area", () => {
  const r = run("vectors", { ax: 3, ay: 4, bx: -4, by: 3 });
  assert.equal(metric(r, "Resultant Rx"), "-1.00");
  assert.equal(metric(r, "Resultant Ry"), "7.00");
  assert.equal(metric(r, "Dot product A·B"), "0.00");
  assert.equal(metric(r, "Cross product A×B"), "25.00");
  assert.equal(metric(r, "Angle between vectors"), "90.00 °");
  assert.equal(metric(r, "Parallelogram area"), "25.00 u²");
});

test("uniform acceleration calculates terminal velocity, displacement and turning interval", () => {
  const r = run("uniform", { u: 5, a: 2, T: 6 });
  assert.equal(metric(r, "Final velocity"), "17.00 m/s");
  assert.equal(metric(r, "Displacement"), "66.00 m");
  const reversal = run("uniform", { u: 10, a: -5, T: 4 });
  assert.equal(metric(reversal, "Displacement"), "0.00 m");
  assert.equal(metric(reversal, "Distance travelled"), "20.00 m");
});

test("ideal projectile derives range, peak and flight time", () => {
  const r = run("projectile3d", { u: 22, ang: 40 });
  const th = 40 * Math.PI / 180;
  near(parseFloat(metric(r, "Flight time")), 2 * 22 * Math.sin(th) / 9.8, .005);
  near(parseFloat(metric(r, "Horizontal range")), 22 * 22 * Math.sin(2 * th) / 9.8, .005);
});

test("rough incline identifies sliding versus static hold", () => {
  const moving = run("incline", { m: 3, th: 30, mu: .3 });
  assert.ok(moving.summary.includes("slides down"));
  assert.ok(parseFloat(metric(moving, "Predicted acceleration")) > 0);
  const held = run("incline", { m: 3, th: 20, mu: .5 });
  assert.ok(held.summary.includes("hold"));
  assert.equal(metric(held, "Predicted acceleration"), "0.00 m/s²");
});

test("3D incline analytical reference uses its Rapier gravity constant", () => {
  const r = run("incline3d", { mass: 3, angle: 30, mu: .18 });
  near(parseFloat(metric(r, "Normal force (reference)")), 3 * 9.81 * Math.cos(Math.PI / 6), .005);
  assert.ok(r.concept.includes("Rapier"));
});

test("uniform circular motion calculates centripetal quantities and scaling", () => {
  const base = run("circular", { v: 6, r: 2, m: 2 });
  assert.equal(metric(base, "Centripetal acceleration"), "18.00 m/s²");
  assert.equal(metric(base, "Centripetal force"), "36.00 N");

  const doubledSpeed = run("circular", { v: 12, r: 2, m: 2 });
  assert.equal(metric(doubledSpeed, "Centripetal acceleration"), "72.00 m/s²");
  assert.equal(metric(doubledSpeed, "Centripetal force"), "144.00 N");

  const doubledRadius = run("circular", { v: 6, r: 4, m: 2 });
  assert.equal(metric(doubledRadius, "Centripetal acceleration"), "9.00 m/s²");
  assert.equal(metric(doubledRadius, "Centripetal force"), "18.00 N");

  const doubledMass = run("circular", { v: 6, r: 2, m: 4 });
  assert.equal(metric(doubledMass, "Centripetal acceleration"), "18.00 m/s²");
  assert.equal(metric(doubledMass, "Centripetal force"), "72.00 N");
});

test("Uniform Circular Motion page wires mass, radius and speed to the live JEE panel", () => {
  const page = fs.readFileSync(path.join(__dirname, "../projects/circular-motion.html"), "utf8");
  assert.match(page, /<body data-vsh-jee-lab="circular">/);
  for (const id of ["r", "v", "m"]) {
    assert.ok(page.includes('id="' + id + '"'), "missing circular-motion input " + id);
  }
  assert.ok(page.includes('../core/lab-intelligence.css?v=1'));
  assert.ok(page.includes('../core/LabIntelligenceModel.js?v=1'));
  assert.ok(page.includes('../core/LabIntelligence.js?v=1'));
  assert.ok(page.includes('aria-label="Particle on a circular path.'));
  assert.ok(page.includes("Centripetal force is the inward resultant of real forces"));
  assert.ok(page.includes("refreshAnalysis();"), "reset must notify the independent live JEE panel");
});

test("position-time analysis reads end position and local slope", () => {
  const r = run("position", { u: 2, a: 1, T: 5 });
  assert.equal(metric(r, "Position at T"), "22.50 m");
  assert.equal(metric(r, "Instantaneous slope at T"), "7.00 m/s");
  const reversal = run("position", { u: 4, a: -2, T: 4 });
  assert.equal(metric(reversal, "Position at T"), "0.00 m");
  assert.equal(metric(reversal, "Distance travelled"), "8.00 m");
});

test("velocity-time graph uses signed area for displacement", () => {
  const r = run("velocity", { u: 2, a: 1.5, T: 5 });
  assert.equal(metric(r, "Velocity at T"), "9.50 m/s");
  assert.equal(metric(r, "Signed area / displacement"), "28.75 m");
  const crossing = run("velocity", { u: 2, a: -1, T: 4 });
  assert.equal(metric(crossing, "Signed area / displacement"), "0.00 m");
  assert.equal(metric(crossing, "Total absolute area / distance"), "4.00 m");
});

test("river-boat across mode cancels current and drift mode calculates downstream drift", () => {
  const across = run("river", { vb: 5, vr: 2, w: 100, mode: "across" });
  assert.equal(metric(across, "Downstream drift"), "0.00 m");
  near(parseFloat(metric(across, "Crossing time")), 100 / Math.sqrt(21), .005);
  near(parseFloat(metric(across, "Resultant ground speed")), Math.sqrt(21), .005);
  const drift = run("river", { vb: 5, vr: 2, w: 100, mode: "drift" });
  assert.equal(metric(drift, "Downstream drift"), "40.00 m");
  near(parseFloat(metric(drift, "Resultant ground speed")), Math.sqrt(29), .005);
});

test("river-boat rejects impossible straight-across course when current dominates", () => {
  const r = run("river", { vb: 2, vr: 3, w: 100, mode: "across" });
  assert.ok(r.summary.includes("Cannot maintain"));
  assert.equal(metric(r, "Crossing time"), "No finite solution");
});

test("linear drag trajectory estimate follows the lab's fixed-step integration", () => {
  const ideal = run("air", { u: 28, ang: 45, k: 0 });
  const drag = run("air", { u: 28, ang: 45, k: .08 });
  assert.equal(metric(ideal, "Range reduction"), "0.0 %");
  assert.ok(parseFloat(metric(drag, "Linear-drag range (lab step)")) < parseFloat(metric(drag, "Ideal range")));
  assert.ok(drag.caution.includes("linear"));
});

test("two-stage motion carries terminal velocity across the stage boundary", () => {
  const r = run("multi", { a1: 2, t1: 3, a2: -1, t2: 3 });
  assert.equal(metric(r, "Stage 1 displacement"), "9.00 m");
  assert.equal(metric(r, "Stage 2 displacement"), "13.50 m");
  assert.equal(metric(r, "Final velocity"), "3.00 m/s");
  const reversal = run("multi", { a1: 2, t1: 3, a2: -3, t2: 3 });
  assert.equal(metric(reversal, "Total displacement"), "13.50 m");
  assert.equal(metric(reversal, "Total distance travelled"), "16.50 m");
});

test("Newton second law preserves signed net force", () => {
  const r = run("newton", { F: -10, m: 2 });
  assert.equal(metric(r, "Acceleration"), "-5.00 m/s²");
  assert.ok(r.summary.includes("negative force"));
});

test("friction lab distinguishes applied force below and above the configured limit", () => {
  const held = run("friction", { mu: .3, m: 3, F: 5 });
  assert.equal(metric(held, "Acceleration"), "0.00 m/s²");
  const moving = run("friction", { mu: .3, m: 3, F: 15 });
  assert.ok(parseFloat(metric(moving, "Acceleration")) > 0);
});

test("forces on incline report force components and signed acceleration", () => {
  const r = run("inclineforce", { m: 3, th: 30, mu: .2 });
  near(parseFloat(metric(r, "Weight component down slope")), 14.7, .005);
  near(parseFloat(metric(r, "Signed model acceleration")), 9.8 * (.5 - .2 * Math.cos(Math.PI / 6)), .005);
});

test("Atwood model calculates acceleration and string tension", () => {
  const r = run("atwood", { m1: 4, m2: 2 });
  near(parseFloat(metric(r, "Acceleration magnitude")), 9.8 / 3, .005);
  near(parseFloat(metric(r, "String tension")), 2 * 4 * 2 * 9.8 / 6, .005);
});

test("Hooke's law panel reports natural frequency, period and stored energy", () => {
  const r = run("spring", { k: 20, m: 1, A: .25 });
  near(parseFloat(metric(r, "Angular frequency")), Math.sqrt(20), .005);
  assert.equal(metric(r, "Total energy"), "0.63 J");
});

test("elevator tension uses signed acceleration and apparent weight", () => {
  const r = run("tension", { m: 3, a: 2 });
  assert.equal(metric(r, "Tension"), "35.40 N");
  assert.equal(metric(r, "Actual weight mg"), "29.40 N");
});

test("pseudo force has direction opposite the frame acceleration", () => {
  const r = run("pseudo", { m: 2, A: 3 });
  assert.equal(metric(r, "Pseudo-force magnitude"), "6.00 N");
  assert.ok(r.formulas[0].includes("−m"));
});

test("force resultant and equilibrant use opposite directions", () => {
  const r = run("equilibrium", { f1: 10, f2: 8, ang: 60 });
  near(parseFloat(metric(r, "Resultant magnitude")), Math.sqrt(244), .005);
  assert.equal(metric(r, "Equilibrant magnitude"), metric(r, "Resultant magnitude"));
  near(parseFloat(metric(r, "Equilibrant direction")) - parseFloat(metric(r, "Resultant direction")), 180, .02);
});

test("all 20 profiles are registered exactly once", () => {
  const ids = Model.getProfiles();
  assert.equal(ids.length, 20);
  assert.equal(new Set(ids).size, 20);
});

test("invalid or missing physical inputs fail fast", () => {
  assert.throws(() => Model.calculate("uniform", { u: 5, a: 2, T: 0 }), /positive/);
  assert.throws(() => Model.calculate("circular", { v: 6, r: 0, m: 2 }), /positive/);
  assert.throws(() => Model.calculate("relative", { va: NaN, vb: 2 }), /finite/);
  assert.throws(() => Model.calculate("unknown", {}), /Unknown lab/);
});

console.log("\n" + passed + " lab intelligence tests passed.");
