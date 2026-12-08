/* VSH Lab Intelligence — independent JEE calculations for the next 20 Physics labs. */
(function (root, factory) {
  "use strict";
  const vectorModel = typeof module === "object" && module.exports ? require("./Vector2DModel.js") : root.VSHVector2DModel;
  const api = factory(vectorModel);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.VSHLabIntelligenceModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Vector2DModel) {
  "use strict";

  const G = 9.8;
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const EPS = 1e-10;

  const definitions = {
    relative: {
      title: "Relative velocity & encounter geometry",
      formulas: [
        "vAB = vA − vB",
        "tCPA = max(0, −rAB·vAB / |vAB|²)",
        "dCPA = |rAB + vAB tCPA|",
        "|rAB + vAB t| ≤ Rcombined  ⇒  contact"
      ],
      concept: "Relative motion is governed by the relative-position and relative-velocity vectors. The radial component of relative velocity controls whether separation is closing or increasing; the tangential component determines the miss distance.",
      caution: "Do not add speed magnitudes in a 2D encounter. Resolve both velocities into components first. The contact prediction assumes constant velocities and a circular combined contact radius.",
      calculate: p => {
        const vax = Number(p.vax ?? p.va ?? 0);
        const vay = Number(p.vay ?? 0);
        const vbx = Number(p.vbx ?? p.vb ?? 0);
        const vby = Number(p.vby ?? 0);
        const rx = Number(p.ax ?? 0) - Number(p.bx ?? 0);
        const ry = Number(p.ay ?? 0) - Number(p.by ?? 0);
        const vx = vax - vbx, vy = vay - vby;
        const speedSquared = vx * vx + vy * vy;
        const relativeSpeed = Math.hypot(vx, vy);
        const separation = Math.hypot(rx, ry);
        const dot = rx * vx + ry * vy;
        const radial = separation > EPS ? dot / separation : 0;
        const radius = Math.max(0, Number(p.radius ?? 0));
        const speedA = Math.hypot(vax, vay), speedB = Math.hypot(vbx, vby);
        const velocityCross = vax * vby - vay * vbx;
        const velocityDot = vax * vbx + vay * vby;
        const directionRelation = speedA < EPS && speedB < EPS ? "Both at rest" :
          speedA < EPS || speedB < EPS ? "One object at rest" :
          Math.abs(velocityCross) > EPS ? "Non-collinear directions" :
          velocityDot < 0 ? "Opposite directions" : "Same direction";
        const timeCPA = speedSquared > EPS ? Math.max(0, -dot / speedSquared) : null;
        const cpaX = rx + (timeCPA || 0) * vx;
        const cpaY = ry + (timeCPA || 0) * vy;
        const cpaDistance = Math.hypot(cpaX, cpaY);
        const constant = separation * separation - radius * radius;
        const discriminant = dot * dot - speedSquared * constant;
        let contactTime = null;
        if (separation <= radius + EPS) contactTime = 0;
        else if (speedSquared > EPS && discriminant >= -EPS) {
          const candidate = (-dot - Math.sqrt(Math.max(0, discriminant))) / speedSquared;
          if (candidate >= -EPS) contactTime = Math.max(0, candidate);
        }
        const status = contactTime === 0 ? "Already within contact radius" :
          contactTime !== null ? "Future contact predicted" :
          speedSquared <= EPS ? "Constant separation" :
          radial >= -EPS ? "Objects are separating" : "Approaching near miss";
        return {
          summary: status + ". Relative speed is " + fmt(relativeSpeed, 2, "m/s") +
            " and the predicted minimum separation is " + fmt(cpaDistance, 2, "m") + ".",
          metrics: [
            ["Relative velocity A/B", fmt(vx, 2, "m/s")],
            ["Relative velocity x", fmt(vx, 2, "m/s")],
            ["Relative velocity y", fmt(vy, 2, "m/s")],
            ["Relative speed magnitude", fmt(relativeSpeed, 2, "m/s")],
            ["Direction relation", directionRelation],
            ["Current separation", fmt(separation, 2, "m")],
            ["Radial separation rate", fmt(radial, 2, "m/s")],
            ["Closing speed", fmt(Math.max(0, -radial), 2, "m/s")],
            ["Time to closest approach", timeCPA === null ? "No finite CPA" : fmt(timeCPA, 2, "s")],
            ["Minimum separation", fmt(cpaDistance, 2, "m")],
            ["Time to contact", contactTime === null ? "No contact" : fmt(contactTime, 2, "s")],
            ["Encounter result", status]
          ]
        };
      }
    },
    vectors: {
      title: "2D vector algebra and geometry",
      formulas: ["A + B = (Ax + Bx)i + (Ay + By)j", "A − B = (Ax − Bx)i + (Ay − By)j", "A·B = AxBx + AyBy = |A||B|cosθ", "A×B = (AxBy − AyBx)k", "proj_B A = [(A·B)/|B|²]B"],
      concept: "Signed Cartesian components define each vector. The dot product measures alignment, the 2D cross-product z-component gives oriented area, and projection resolves a vector parallel/perpendicular to another.",
      caution: "The angle is undefined when either vector is zero. Projection onto a zero vector is undefined; never divide by |B|² = 0. The sign of AxBy − AyBx identifies orientation.",
      calculate: p => {
        if (!Vector2DModel) throw new Error("The dedicated 2D vector model did not load.");
        const r = Vector2DModel.analyze(p), sum = r.sum, direction = r.selectedDirection;
        const relation = r.relation === "zero-vector" ? "At least one vector is zero." :
          r.relation === "parallel" ? "The vectors are parallel and point in the same direction." :
          r.relation === "antiparallel" ? "The vectors are antiparallel." :
          r.relation === "perpendicular" ? "The vectors are perpendicular; their dot product is zero." :
          "The vectors are oblique; both dot and cross products contain directional information.";
        return {
          summary: relation + " Resultant R = (" + fmt(sum.x, 2) + ", " + fmt(sum.y, 2) + ").",
          metrics: [
            ["Resultant Rx", fmt(sum.x, 2)], ["Resultant Ry", fmt(sum.y, 2)],
            ["Resultant magnitude", fmt(r.magnitudeSum, 2)],
            ["Resultant direction from +x", direction === null ? "Undefined" : fmt(direction, 2, "°")],
            ["Direction from A", direction === null ? "Undefined" : fmt(direction, 2, "°")],
            ["Angle between vectors", r.angleBetween === null ? "Undefined" : fmt(r.angleBetween, 2, "°")],
            ["Dot product A·B", fmt(r.dot, 2)], ["Cross product A×B", fmt(r.cross, 2)],
            ["Parallelogram area", fmt(r.parallelogramArea, 2, "u²")],
            ["Triangle area", fmt(r.triangleArea, 2, "u²")],
            ["Scalar projection of A on B", r.scalarProjectionAonB === null ? "Undefined" : fmt(r.scalarProjectionAonB, 2, "u")],
            ["Vector projection magnitude", r.projectionAonB === null ? "Undefined" : fmt(Math.hypot(r.projectionAonB.x, r.projectionAonB.y), 2, "u")]
          ]
        };
      }
    },
    uniform: {
      title: "Uniform acceleration",
      formulas: ["v = u + at", "s = ut + ½at²", "v² = u² + 2as", "a = constant"],
      concept: "The selected T is the observation interval, not a time that changes the acceleration.",
      caution: "Displacement is signed. If the object reverses direction, distance travelled is greater than the magnitude of displacement.",
      calculate: p => {
        const v = p.u + p.a * p.T;
        const s = p.u * p.T + .5 * p.a * p.T * p.T;
        const turn = Math.abs(p.a) > EPS ? -p.u / p.a : NaN;
        const hasTurn = Number.isFinite(turn) && turn > 0 && turn < p.T;
        const turnPosition = hasTurn ? p.u * turn + .5 * p.a * turn * turn : 0;
        const distance = hasTurn
          ? Math.abs(turnPosition) + Math.abs(s - turnPosition)
          : Math.abs(s);
        return {
          summary: Math.abs(p.a) < EPS ? "Zero acceleration: velocity remains constant." :
            p.u * p.a > 0 ? "Initially speeding up." : p.u * p.a < 0 ? "Initially slowing down." : "Acceleration changes velocity from the initial state.",
          metrics: [["Final velocity", fmt(v, 2, "m/s")],
            ["Displacement", fmt(s, 2, "m")],
            ["Distance travelled", fmt(distance, 2, "m")],
            ["Average velocity", fmt(s / p.T, 2, "m/s")],
            ["Turning time", hasTurn ? fmt(turn, 2, "s") : "Outside interval"]]
        };
      }
    },
    projectile3d: {
      title: "Projectile range and height",
      formulas: ["T = 2u sinθ / g", "R = u² sin(2θ) / g", "Hmax = u² sin²θ / (2g)", "v(apex) = u cosθ"],
      concept: "The 3D scene uses ideal projectile motion with equal launch and landing heights and constant gravitational acceleration.",
      caution: "The 45° maximum-range result holds only for level ground, no air resistance and fixed launch speed.",
      calculate: p => {
        const th = p.ang * DEG;
        const T = 2 * p.u * Math.sin(th) / G;
        const R = p.u * p.u * Math.sin(2 * th) / G;
        const H = p.u * p.u * Math.sin(th) ** 2 / (2 * G);
        return {
          summary: Math.abs(p.ang - 45) < .5 ? "At 45°, ideal level-ground range is maximum for this launch speed." :
            p.ang < 45 ? "Below 45°: lower arc and shorter flight time." : "Above 45°: higher arc and longer flight time.",
          metrics: [["Flight time", fmt(T, 2, "s")],
            ["Horizontal range", fmt(R, 2, "m")],
            ["Maximum height", fmt(H, 2, "m")],
            ["Horizontal speed at apex", fmt(p.u * Math.cos(th), 2, "m/s")]]
        };
      }
    },
    incline: {
      title: "Block on a rough incline",
      formulas: ["N = mg cosθ", "mg∥ = mg sinθ", "f(max) = μN", "a = max[0, g(sinθ − μ cosθ)] for a block released from rest"],
      concept: "The weight component down the plane is compared against the maximum available static friction.",
      caution: "At rest, friction is not automatically μN. It adjusts up to its limiting value; motion starts only when mg sinθ exceeds that limit.",
      calculate: p => {
        const th = p.th * DEG;
        const N = p.m * G * Math.cos(th);
        const down = p.m * G * Math.sin(th);
        const frictionLimit = p.mu * N;
        const slides = down > frictionLimit + 1e-9;
        const a = slides ? (down - frictionLimit) / p.m : 0;
        return {
          summary: slides ? "The block slides down the plane from rest." : "Static friction can hold the block at rest.",
          metrics: [["Normal reaction", fmt(N, 2, "N")],
            ["Weight down slope", fmt(down, 2, "N")],
            ["Maximum friction", fmt(frictionLimit, 2, "N")],
            ["Predicted acceleration", fmt(a, 2, "m/s²")]]
        };
      }
    },
    incline3d: {
      title: "3D incline: analytical reference",
      formulas: ["N = mg cosθ", "mg∥ = mg sinθ", "f = μN (limiting estimate)", "a(reference) = max[0, g(sinθ − μ cosθ)]"],
      concept: "These values are an ideal analytical reference for the 3D Rapier contact simulation; the engine reports measured motion from contacts.",
      caution: "Do not expect the measured acceleration to exactly match the ideal estimate at every frame: contact settling, collider geometry and numerical stepping can produce small differences.",
      calculate: p => {
        const th = p.angle * DEG;
        const N = p.mass * 9.81 * Math.cos(th);
        const downhill = p.mass * 9.81 * Math.sin(th);
        const friction = p.mu * N;
        const a = Math.max(0, (downhill - friction) / p.mass);
        return {
          summary: downhill > friction ? "Analytical reference predicts sliding down the ramp; compare it with measured Rapier acceleration." : "Analytical reference predicts the block can remain at rest.",
          metrics: [["Normal force (reference)", fmt(N, 2, "N")],
            ["Weight component", fmt(downhill, 2, "N")],
            ["Friction limit", fmt(friction, 2, "N")],
            ["Ideal acceleration", fmt(a, 2, "m/s²")]]
        };
      }
    },
    circular: {
      title: "Uniform circular motion",
      formulas: ["ac = v²/r", "ω = v/r", "T = 2πr/v", "Fc = mv²/r"],
      concept: "Speed may be constant while velocity changes continuously because its direction changes.",
      caution: "Centripetal acceleration points towards the centre; it is not an additional force separate from the real inward net force.",
      calculate: p => {
        const omega = p.v / p.r;
        const ac = p.v * omega;
        return {
          summary: "The acceleration and net radial force point towards the centre of the circular path.",
          metrics: [["Centripetal acceleration", fmt(ac, 2, "m/s²")],
            ["Angular speed", fmt(omega, 2, "rad/s")],
            ["Time period", fmt(2 * Math.PI / omega, 2, "s")],
            ["Centripetal force", fmt(p.m * ac, 2, "N")]]
        };
      }
    },
    position: {
      title: "Position–time graph builder",
      formulas: ["x(t) = x₀ + ut + ½at²", "Slope of x–t = velocity", "Curvature of x–t indicates acceleration"],
      concept: "With the lab's x₀ = 0 reference, the current end position is the signed displacement from the origin.",
      caution: "A negative slope means negative velocity; a curve's slope, not its height, gives velocity.",
      calculate: p => {
        const x = p.u * p.T + .5 * p.a * p.T * p.T;
        const v = p.u + p.a * p.T;
        const turn = Math.abs(p.a) > EPS ? -p.u / p.a : NaN;
        const hasTurn = Number.isFinite(turn) && turn > 0 && turn < p.T;
        const turnPosition = hasTurn ? p.u * turn + .5 * p.a * turn * turn : 0;
        const distance = hasTurn
          ? Math.abs(turnPosition) + Math.abs(x - turnPosition)
          : Math.abs(x);
        return {
          summary: Math.abs(p.a) < EPS ? "The position-time graph is a straight line." : p.a > 0 ? "The position-time curve is concave upward." : "The position-time curve is concave downward.",
          metrics: [["Position at T", fmt(x, 2, "m")],
            ["Instantaneous slope at T", fmt(v, 2, "m/s")],
            ["Average velocity", fmt(x / p.T, 2, "m/s")],
            ["Distance travelled", fmt(distance, 2, "m")],
            ["Turning time", hasTurn ? fmt(turn, 2, "s") : "Outside interval"]]
        };
      }
    },
    velocity: {
      title: "Velocity–time graph lab",
      formulas: ["v(t) = u + at", "Slope of v–t = acceleration", "Signed area under v–t = displacement"],
      concept: "The line's gradient is constant because acceleration is uniform.",
      caution: "Area below the time axis is negative. Use signed area for displacement and the sum of absolute areas for distance.",
      calculate: p => {
        const v = p.u + p.a * p.T;
        const s = p.u * p.T + .5 * p.a * p.T * p.T;
        const turn = Math.abs(p.a) > EPS ? -p.u / p.a : NaN;
        const hasTurn = Number.isFinite(turn) && turn > 0 && turn < p.T;
        const turnPosition = hasTurn ? p.u * turn + .5 * p.a * turn * turn : 0;
        const distance = hasTurn
          ? Math.abs(turnPosition) + Math.abs(s - turnPosition)
          : Math.abs(s);
        return {
          summary: Math.abs(p.a) < EPS ? "Horizontal v–t line: zero acceleration." : p.a > 0 ? "The v–t graph rises with time." : "The v–t graph falls with time.",
          metrics: [["Velocity at T", fmt(v, 2, "m/s")],
            ["v–t gradient", fmt(p.a, 2, "m/s²")],
            ["Signed area / displacement", fmt(s, 2, "m")],
            ["Total absolute area / distance", fmt(distance, 2, "m")],
            ["Average velocity", fmt(s / p.T, 2, "m/s")]]
        };
      }
    },
    river: {
      title: "River–boat relative velocity",
      formulas: ["Across mode: v(across) = √(vb² − vr²)", "t(cross) = width / v(across)", "Drift mode: drift = vr × width/vb"],
      concept: "The selected mode changes the boat's heading: straight-across mode aims upstream to cancel current drift; drift mode points directly across.",
      caution: "A straight-across path is impossible in this model when the boat speed is not greater than the river current speed.",
      calculate: p => {
        const straight = p.mode === "across";
        if (straight && p.vb <= p.vr) {
          return { summary: "Cannot maintain a straight-across path: boat speed must exceed the river current speed.",
            metrics: [["Boat speed", fmt(p.vb, 2, "m/s")], ["River speed", fmt(p.vr, 2, "m/s")],
              ["Crossing time", "No finite solution"], ["Downstream drift", "Not cancelled"]] };
        }
        const across = straight ? Math.sqrt(p.vb * p.vb - p.vr * p.vr) : p.vb;
        const t = p.w / across;
        const drift = straight ? 0 : p.vr * t;
        return {
          summary: straight ? "The upstream heading cancels the current component; the boat crosses without downstream drift." : "The boat points directly across; the river carries it downstream during the crossing.",
          metrics: [["Across-river speed", fmt(across, 2, "m/s")],
            ["Crossing time", fmt(t, 2, "s")],
            ["Downstream drift", fmt(drift, 2, "m")],
            ["Resultant ground speed", fmt(straight ? across : Math.hypot(p.vb, p.vr), 2, "m/s")]]
        };
      }
    },
    air: {
      title: "Projectile with linear air drag",
      formulas: ["Model: ax = −kvx", "Model: ay = −g − kvy", "Numerical step: Δt = 0.04 s", "k = 0 recovers the ideal trajectory"],
      concept: "The lab approximates linear drag with a fixed-step numerical update. The panel repeats that same 0.04 s update so its range and flight-time estimate tracks the plotted cyan trajectory.",
      caution: "This is a teaching linear-drag model, not a universal real-air model. The drag coefficient and omitted aerodynamic effects are simplifications.",
      calculate: p => {
        const th = p.ang * DEG;
        const idealT = 2 * p.u * Math.sin(th) / G;
        const idealR = p.u * Math.cos(th) * idealT;
        let x = 0, y = 0, vx = p.u * Math.cos(th), vy = p.u * Math.sin(th), steps = 0;
        while (steps < 250 && y >= -.5) {
          vx += -p.k * vx * .04;
          vy += (-G - p.k * vy) * .04;
          x += vx * .04;
          y += vy * .04;
          steps++;
        }
        return {
          summary: p.k < EPS ? "k = 0: the numerical path matches the ideal no-drag projectile model." :
            "Linear drag reduces horizontal range and makes the ascent/descent asymmetric.",
          metrics: [["Ideal range", fmt(idealR, 2, "m")],
            ["Linear-drag range (lab step)", fmt(x, 2, "m")],
            ["Drag flight-time estimate", fmt(steps * .04, 2, "s")],
            ["Range reduction", fmt(Math.max(0, (idealR - x) / idealR * 100), 1, "%")]]
        };
      }
    },
    multi: {
      title: "Two-stage motion",
      formulas: ["Stage 1: v₁ = a₁t₁, s₁ = ½a₁t₁²", "Stage 2: v₂ = v₁ + a₂t₂", "s₂ = v₁t₂ + ½a₂t₂²", "s(total) = s₁ + s₂"],
      concept: "The second stage begins with the velocity carried over from the end of stage 1; the lab assumes the object starts from rest.",
      caution: "Do not reset the velocity to zero at a stage boundary. Acceleration changes, velocity stays continuous unless an impulse is applied.",
      calculate: p => {
        const v1 = p.a1 * p.t1;
        const s1 = .5 * p.a1 * p.t1 * p.t1;
        const v2 = v1 + p.a2 * p.t2;
        const s2 = v1 * p.t2 + .5 * p.a2 * p.t2 * p.t2;
        const stage2Turn = Math.abs(p.a2) > EPS ? -v1 / p.a2 : NaN;
        const stage1Distance = Math.abs(s1);
        const hasStage2Turn = Number.isFinite(stage2Turn) && stage2Turn > 0 && stage2Turn < p.t2;
        const stage2TurnDisplacement = hasStage2Turn ? v1 * stage2Turn + .5 * p.a2 * stage2Turn * stage2Turn : 0;
        const stage2Distance = hasStage2Turn
          ? Math.abs(stage2TurnDisplacement) + Math.abs(s2 - stage2TurnDisplacement)
          : Math.abs(s2);
        return {
          summary: "Stage 2 starts with the Stage 1 terminal velocity, v₁ = " + fmt(v1, 2, "m/s") + ".",
          metrics: [["Stage 1 displacement", fmt(s1, 2, "m")],
            ["Stage 2 displacement", fmt(s2, 2, "m")],
            ["Total displacement", fmt(s1 + s2, 2, "m")],
            ["Total distance travelled", fmt(stage1Distance + stage2Distance, 2, "m")],
            ["Final velocity", fmt(v2, 2, "m/s")]]
        };
      }
    },
    newton: {
      title: "Newton’s second law",
      formulas: ["ΣF = ma", "a = ΣF/m", "Impulse = change in momentum"],
      concept: "The force slider is the signed net force along the displayed one-dimensional axis.",
      caution: "Use the net force, not one selected force in isolation. Acceleration changes sign when net force changes sign.",
      calculate: p => ({
        summary: Math.abs(p.F) < EPS ? "Zero net force: acceleration is zero; velocity remains unchanged." :
          p.F > 0 ? "Acceleration is in the positive force direction." : "Acceleration is in the negative force direction.",
        metrics: [["Net force", fmt(p.F, 2, "N")],
          ["Mass", fmt(p.m, 2, "kg")],
          ["Acceleration", fmt(p.F / p.m, 2, "m/s²")],
          ["Force doubled, same mass", fmt(2 * p.F / p.m, 2, "m/s²")]]
      })
    },
    friction: {
      title: "Friction threshold",
      formulas: ["N = mg (horizontal surface)", "f(limit) = μN", "Motion starts when F(applied) > f(limit)", "a = (F − f(limit))/m after sliding in this model"],
      concept: "This lab uses one friction coefficient as its limiting friction value and compares the applied horizontal force against μmg.",
      caution: "Real static friction adjusts from zero up to μsN; kinetic friction generally uses a separate coefficient. This screen's single-μ model is simplified.",
      calculate: p => {
        const N = p.m * G, limit = p.mu * N, moves = p.F > limit + EPS;
        return {
          summary: moves ? "Applied force exceeds the model's friction limit: the block accelerates." : "Applied force does not exceed the friction limit: the block remains at rest in this model.",
          metrics: [["Normal reaction", fmt(N, 2, "N")],
            ["Friction limit", fmt(limit, 2, "N")],
            ["Applied force", fmt(p.F, 2, "N")],
            ["Acceleration", fmt(moves ? (p.F - limit) / p.m : 0, 2, "m/s²")]]
        };
      }
    },
    inclineforce: {
      title: "Forces on an inclined plane",
      formulas: ["Weight along plane = mg sinθ", "Normal reaction = mg cosθ", "Friction limit = μmg cosθ", "Model: a = g(sinθ − μ cosθ)"],
      concept: "The positive direction in the lab's formula is down the incline; the sign of the computed acceleration follows that convention.",
      caution: "The displayed formula is the lab's simplified sliding equation. A block released from rest can remain held by static friction when the downhill component does not exceed its limit.",
      calculate: p => {
        const th = p.th * DEG;
        const normal = p.m * G * Math.cos(th);
        const down = p.m * G * Math.sin(th);
        const friction = p.mu * normal;
        const rawA = G * (Math.sin(th) - p.mu * Math.cos(th));
        return {
          summary: rawA > EPS ? "Net acceleration is down the plane." :
            rawA < -EPS ? "The signed formula gives an uphill tendency; for a released block, check the static-friction condition." :
            "The along-plane force balance is at the threshold in this simplified model.",
          metrics: [["Normal reaction", fmt(normal, 2, "N")],
            ["Weight component down slope", fmt(down, 2, "N")],
            ["Friction limit", fmt(friction, 2, "N")],
            ["Signed model acceleration", fmt(rawA, 2, "m/s²")]]
        };
      }
    },
    atwood: {
      title: "Atwood machine",
      formulas: ["a = (m₁ − m₂)g/(m₁ + m₂)", "T = 2m₁m₂g/(m₁ + m₂)", "Ideal string and pulley: same |a| on both sides"],
      concept: "Positive acceleration in the lab's expression corresponds to m₁ descending when m₁ > m₂.",
      caution: "The standard Atwood formula assumes a light inextensible string, frictionless massless pulley and no axle friction.",
      calculate: p => {
        const a = (p.m1 - p.m2) * G / (p.m1 + p.m2);
        const T = 2 * p.m1 * p.m2 * G / (p.m1 + p.m2);
        return {
          summary: Math.abs(p.m1 - p.m2) < EPS ? "Equal masses: the system has zero acceleration in the ideal model." :
            p.m1 > p.m2 ? "m₁ is heavier and accelerates downward." : "m₂ is heavier and accelerates downward.",
          metrics: [["Acceleration magnitude", fmt(Math.abs(a), 2, "m/s²")],
            ["Signed acceleration", fmt(a, 2, "m/s²")],
            ["String tension", fmt(T, 2, "N")],
            ["Mass difference", fmt(Math.abs(p.m1 - p.m2), 2, "kg")]]
        };
      }
    },
    spring: {
      title: "Hooke’s law and mass–spring motion",
      formulas: ["F = −kx", "ω = √(k/m)", "T = 2π√(m/k)", "v(max) = Aω; a(max) = Aω²"],
      concept: "For an ideal undamped spring, energy continuously exchanges between spring potential energy and kinetic energy.",
      caution: "The period is independent of amplitude only for an ideal linear Hooke's-law spring.",
      calculate: p => {
        const omega = Math.sqrt(p.k / p.m);
        const period = 2 * Math.PI / omega;
        return {
          summary: "Ideal undamped SHM: the mass oscillates about equilibrium with constant angular frequency.",
          metrics: [["Angular frequency", fmt(omega, 2, "rad/s")],
            ["Time period", fmt(period, 2, "s")],
            ["Maximum speed", fmt(p.A * omega, 2, "m/s")],
            ["Total energy", fmt(.5 * p.k * p.A * p.A, 2, "J")]]
        };
      }
    },
    tension: {
      title: "Tension in an accelerating elevator",
      formulas: ["Upward positive: T − mg = ma", "T = m(g + a)", "Apparent weight = T"],
      concept: "The input acceleration is signed. Positive a means elevator acceleration upward; negative a means downward.",
      caution: "Tension is not always equal to weight. It equals mg only when the elevator acceleration is zero.",
      calculate: p => {
        const T = p.m * (G + p.a);
        return {
          summary: Math.abs(p.a) < EPS ? "Zero elevator acceleration: tension equals the weight." :
            p.a > 0 ? "Upward acceleration: apparent weight is greater than mg." : "Downward acceleration: apparent weight is less than mg.",
          metrics: [["Tension", fmt(T, 2, "N")],
            ["Actual weight mg", fmt(p.m * G, 2, "N")],
            ["Apparent-weight change", fmt(p.m * p.a, 2, "N")],
            ["Tension / weight", fmt(T / (p.m * G), 3)]]
        };
      }
    },
    pseudo: {
      title: "Pseudo force in a non-inertial frame",
      formulas: ["F(pseudo) = −m a(frame)", "a(pseudo direction) is opposite a(frame)", "Inertial frame: F(pseudo) = 0"],
      concept: "The pseudo force is introduced only when analysing motion from an accelerating reference frame.",
      caution: "Pseudo force is not an extra real interaction. Do not add it when solving from an inertial frame.",
      calculate: p => ({
        summary: "The pseudo force points opposite the frame acceleration. The inertial-frame description does not include this force.",
        metrics: [["Frame acceleration", fmt(p.A, 2, "m/s²")],
          ["Mass", fmt(p.m, 2, "kg")],
          ["Pseudo-force magnitude", fmt(p.m * p.A, 2, "N")],
          ["Pseudo-force direction", p.A > EPS ? "Opposite frame acceleration" : "Zero"]]
      })
    },
    equilibrium: {
      title: "Resultant and force equilibrium",
      formulas: ["Rx = F₁ + F₂ cosθ", "Ry = F₂ sinθ", "R = √(F₁² + F₂² + 2F₁F₂ cosθ)", "Equilibrant = −R"],
      concept: "The equilibrant has the same magnitude as the resultant but acts in exactly the opposite direction.",
      caution: "Two forces alone are in equilibrium only when their magnitudes are equal and their directions are opposite (θ = 180°).",
      calculate: p => {
        const th = p.ang * DEG;
        const rx = p.f1 + p.f2 * Math.cos(th);
        const ry = p.f2 * Math.sin(th);
        const R = Math.hypot(rx, ry);
        const phi = Math.atan2(ry, rx) * RAD;
        return {
          summary: R < EPS ? "The two-force resultant is zero." : "A third equilibrant force of equal magnitude opposite to the resultant would balance the system.",
          metrics: [["Resultant magnitude", fmt(R, 2, "N")],
            ["Resultant direction", fmt(phi, 2, "°")],
            ["Equilibrant magnitude", fmt(R, 2, "N")],
            ["Equilibrant direction", fmt(((phi + 180) % 360 + 360) % 360, 2, "°")]]
        };
      }
    }
  };

  function fmt(value, digits, unit) {
    if (!Number.isFinite(value)) return "—";
    return (Object.is(value, -0) ? 0 : value).toFixed(digits === undefined ? 2 : digits) + (unit ? " " + unit : "");
  }

  function finiteInput(input, keys) {
    if (!input || typeof input !== "object") throw new TypeError("Lab inputs must be an object.");
    const p = Object.assign({}, input);
    for (const key of keys) {
      const value = Number(p[key]);
      if (!Number.isFinite(value)) throw new TypeError(key + " must be finite.");
      p[key] = value;
    }
    return p;
  }

  const required = {
    relative: ["va", "vb"], vectors: ["ax", "ay", "bx", "by"], uniform: ["u", "a", "T"],
    projectile3d: ["u", "ang"], incline: ["m", "th", "mu"], incline3d: ["mass", "angle", "mu"],
    circular: ["v", "r", "m"], position: ["u", "a", "T"], velocity: ["u", "a", "T"],
    river: ["vb", "vr", "w"], air: ["u", "ang", "k"], multi: ["a1", "t1", "a2", "t2"],
    newton: ["F", "m"], friction: ["mu", "m", "F"], inclineforce: ["m", "th", "mu"],
    atwood: ["m1", "m2"], spring: ["k", "m", "A"], tension: ["m", "a"],
    pseudo: ["m", "A"], equilibrium: ["f1", "f2", "ang"]
  };

  function calculate(id, raw) {
    const definition = definitions[id];
    if (!definition) throw new RangeError("Unknown lab intelligence profile: " + id);
    let source = raw;
    if (id === "relative") {
      source = Object.assign({}, raw || {});
      if (source.va === undefined) source.va = source.vax ?? 0;
      if (source.vb === undefined) source.vb = source.vbx ?? 0;
      ["vax", "vay", "vbx", "vby", "ax", "ay", "bx", "by", "radius"].forEach(key => {
        if (source[key] !== undefined && !Number.isFinite(Number(source[key]))) {
          throw new TypeError(key + " must be finite.");
        }
      });
    }
    if (id === "vectors") {
      source = Object.assign({}, raw || {});
      if (source.ax === undefined && source.ay === undefined && source.bx === undefined && source.by === undefined) {
        const a = Number(source.A), b = Number(source.B), theta = Number(source.ang) * DEG;
        source.ax = a; source.ay = 0; source.bx = b * Math.cos(theta); source.by = b * Math.sin(theta);
      }
    }
    const p = finiteInput(source, required[id]);
    if (p.T !== undefined && p.T <= 0) throw new RangeError("T must be positive.");
    if (p.r !== undefined && p.r <= 0) throw new RangeError("r must be positive.");
    if (p.m !== undefined && p.m <= 0) throw new RangeError("m must be positive.");
    if (p.mass !== undefined && p.mass <= 0) throw new RangeError("mass must be positive.");
    if (p.k !== undefined && p.k < 0) throw new RangeError("k cannot be negative.");

    if (id === "river" && (p.vb <= 0 || p.vr < 0 || p.w <= 0)) throw new RangeError("Boat speed and width must be positive; current speed cannot be negative.");
    if (p.t1 !== undefined && (p.t1 <= 0 || p.t2 <= 0)) throw new RangeError("Stage times must be positive.");
    const result = definition.calculate(p);
    return Object.freeze({
      id, title: definition.title, formulas: definition.formulas,
      concept: definition.concept, caution: definition.caution,
      summary: result.summary, metrics: result.metrics
    });
  }

  function getProfiles() {
    return Object.keys(definitions);
  }

  return Object.freeze({ calculate, getProfiles, fmt });
});
