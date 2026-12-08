/* VSH Target Motion Model
 * Ideal projectile targeting with numerically stable minimum-speed and angle solutions.
 * The target coordinates are measured relative to the launch point. No air resistance.
 */
(function (root) {
  "use strict";

  const HALF_PI = Math.PI / 2;
  const EPS = Number.EPSILON;

  function validateTarget(x, y, g) {
    if (![x, y, g].every(Number.isFinite)) {
      throw new TypeError("Target x, target y and gravity must be finite numbers.");
    }
    if (x <= 0 || x > 1000000) {
      throw new RangeError("Target x must be greater than 0 and no more than 1,000,000 m.");
    }
    if (Math.abs(y) > 1000000) {
      throw new RangeError("Target y must be between -1,000,000 m and +1,000,000 m.");
    }
    if (g <= 0 || g > 1000000) {
      throw new RangeError("Gravity must be greater than 0 and no more than 1,000,000 m/s².");
    }
  }

  function validateSpeed(speed) {
    if (!Number.isFinite(speed) || speed <= 0 || speed > 1000000) {
      throw new RangeError("Launch speed must be greater than 0 and no more than 1,000,000 m/s.");
    }
  }

  function distanceToTarget(x, y) {
    return Math.hypot(x, y);
  }

  function minimumSpeed(x, y, g) {
    validateTarget(x, y, g);

    const distance = distanceToTarget(x, y);
    // r + y loses precision when y is large and negative.
    // Use the algebraically equivalent x² / (r - y) in that region.
    const heightTerm = y >= 0
      ? distance + y
      : (x * x) / (distance - y);
    const speed = Math.sqrt(g * heightTerm);
    const angle = Math.atan2(heightTerm, x);
    const flightTime = Math.sqrt((2 * distance) / g);
    const vx = speed * Math.cos(angle);
    const vy = speed * Math.sin(angle);
    const apexTime = vy / g;
    const apexHeight = (vy * vy) / (2 * g);
    const targetSpeed = Math.sqrt(g * (distance - y));

    return {
      x, y, g, distance,
      speed,
      angle,
      angleDeg: angle * 180 / Math.PI,
      flightTime,
      apexTime,
      apexHeight,
      targetVelocity: {
        x: vx,
        y: vy - g * flightTime,
        speed: targetSpeed
      }
    };
  }

  function makeSolution(x, y, g, speed, tangent, kind) {
    const angle = Math.atan(tangent);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const flightTime = x / (speed * cos);
    const targetVx = speed * cos;
    const targetVy = speed * sin - g * flightTime;

    return {
      x, y, g, speed,
      tangent,
      angle,
      angleDeg: angle * 180 / Math.PI,
      kind,
      flightTime,
      apexTime: speed * sin / g,
      apexHeight: (speed * sin) ** 2 / (2 * g),
      targetVelocity: {
        x: targetVx,
        y: targetVy,
        speed: Math.hypot(targetVx, targetVy)
      }
    };
  }

  function solve(x, y, speed, g) {
    validateTarget(x, y, g);
    validateSpeed(speed);

    const minimum = minimumSpeed(x, y, g);
    const speedTolerance = 1e-10 * Math.max(1, minimum.speed);

    if (speed < minimum.speed - speedTolerance) {
      return {
        reachable: false,
        status: "below-minimum",
        x, y, g, speed,
        minimum,
        angles: [],
        solutionCount: 0,
        discriminant: null
      };
    }

    // A tan²(theta) - x tan(theta) + (A + y) = 0,
    // where A = g x² / (2 u²).
    const A = (g * x * x) / (2 * speed * speed);
    const C = A + y;
    const xSquared = x * x;
    const fourAC = 4 * A * C;
    let discriminant = xSquared - fourAC;
    const discTolerance = 64 * EPS * Math.max(1, xSquared, Math.abs(fourAC));

    if (discriminant < -discTolerance) {
      return {
        reachable: false,
        status: "below-minimum",
        x, y, g, speed,
        minimum,
        angles: [],
        solutionCount: 0,
        discriminant
      };
    }

    if (Math.abs(discriminant) <= discTolerance ||
        Math.abs(speed - minimum.speed) <= speedTolerance) {
      discriminant = 0;
    }
    const root = Math.sqrt(Math.max(0, discriminant));

    // Stable quadratic solution: q/A is the large root, C/q is the
    // small root. This avoids subtracting nearly equal values at high speeds.
    const q = (x + root) / 2;
    const tangentCandidates = [
      { tangent: C / q, kind: "low" },
      { tangent: q / A, kind: "high" }
    ];
    const angleCandidates = [];

    tangentCandidates.forEach(candidate => {
      if (!Number.isFinite(candidate.tangent) || candidate.tangent < -1e-12) return;
      const tangent = Math.max(0, candidate.tangent);
      const angle = Math.atan(tangent);
      if (!(angle >= 0 && angle < HALF_PI)) return;
      if (angleCandidates.some(item => Math.abs(item.angle - angle) < 1e-9)) return;
      angleCandidates.push({ angle, tangent });
    });

    angleCandidates.sort((a, b) => a.angle - b.angle);
    const angles = angleCandidates.map((candidate, index) =>
      makeSolution(
        x, y, g, speed, candidate.tangent,
        angleCandidates.length === 1
          ? (discriminant === 0 ? "minimum" : "single")
          : (index === 0 ? "low" : "high")
      )
    );

    return {
      reachable: angles.length > 0,
      status: angles.length === 1
        ? (discriminant === 0 ? "minimum" : "single-angle")
        : "two-angles",
      x, y, g, speed,
      minimum,
      angles,
      solutionCount: angles.length,
      discriminant
    };
  }

  function sampleAt(solution, time) {
    if (!solution || ![solution.x, solution.y, solution.g, solution.speed,
      solution.angle, solution.flightTime].every(Number.isFinite)) {
      throw new TypeError("A valid target solution is required.");
    }
    if (!Number.isFinite(time)) throw new TypeError("Sample time must be finite.");
    const t = Math.max(0, Math.min(solution.flightTime, time));
    if (t >= solution.flightTime - 1e-12) {
      return {
        t: solution.flightTime,
        x: solution.x,
        y: solution.y,
        vx: solution.speed * Math.cos(solution.angle),
        vy: solution.speed * Math.sin(solution.angle) - solution.g * solution.flightTime,
        speed: solution.targetVelocity.speed
      };
    }
    const vx = solution.speed * Math.cos(solution.angle);
    const vy = solution.speed * Math.sin(solution.angle) - solution.g * t;
    return {
      t,
      x: vx * t,
      y: solution.speed * Math.sin(solution.angle) * t - 0.5 * solution.g * t * t,
      vx,
      vy,
      speed: Math.hypot(vx, vy)
    };
  }

  function trajectory(solution, sampleCount) {
    if (!solution || !Number.isFinite(solution.flightTime) || solution.flightTime <= 0) {
      throw new TypeError("A valid positive-time solution is required.");
    }
    const count = Number.isInteger(sampleCount)
      ? Math.max(2, Math.min(2400, sampleCount))
      : 180;
    const points = [];
    for (let i = 0; i <= count; i++) {
      points.push(sampleAt(solution, solution.flightTime * i / count));
    }
    // Ensure the final point exactly matches the requested target.
    points[points.length - 1].x = solution.x;
    points[points.length - 1].y = solution.y;
    return points;
  }

  const api = { minimumSpeed, solve, sampleAt, trajectory, validateTarget };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TargetMotionModel = api;
})(typeof window !== "undefined" ? window : globalThis);
