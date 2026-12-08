/* VSH — ideal vertical free-fall model, upward positive, ground at y = 0. */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.FreeFallModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const EPS = 1e-10;
  const LIMITS = Object.freeze({ minHeight: 0.1, maxHeight: 100000, maxSpeed: 10000, minGravity: 0.01, maxGravity: 10000 });

  function normalize(input) {
    if (!input || typeof input !== "object") {
      throw new TypeError("Free-fall parameters must be an object.");
    }
    const p = { h: Number(input.h), u: Number(input.u), g: Number(input.g) };
    for (const key of ["h", "u", "g"]) {
      if (!Number.isFinite(p[key])) throw new TypeError(key + " must be finite.");
    }
    if (p.h < LIMITS.minHeight || p.h > LIMITS.maxHeight) {
      throw new RangeError("Initial height is outside the supported range.");
    }
    if (Math.abs(p.u) > LIMITS.maxSpeed) {
      throw new RangeError("Initial speed is outside the supported range.");
    }
    if (p.g < LIMITS.minGravity || p.g > LIMITS.maxGravity) {
      throw new RangeError("Gravity must be positive and inside the supported range.");
    }
    return p;
  }

  function discriminantFor(p) {
    return p.u * p.u + 2 * p.g * p.h;
  }

  function timeToGround(input) {
    const p = normalize(input);
    const root = Math.sqrt(discriminantFor(p));
    // Rationalized form avoids cancellation for a large initial downward speed.
    return p.u >= 0 ? (p.u + root) / p.g : (2 * p.h) / (root - p.u);
  }

  function impactVelocity(input) {
    return -Math.sqrt(discriminantFor(normalize(input)));
  }

  function impactSpeed(input) {
    return Math.sqrt(discriminantFor(normalize(input)));
  }

  function apexTime(input) {
    const p = normalize(input);
    return p.u > 0 ? p.u / p.g : 0;
  }

  function maximumHeight(input) {
    const p = normalize(input);
    return p.h + (p.u > 0 ? (p.u * p.u) / (2 * p.g) : 0);
  }

  function checkedTime(p, time) {
    const t = Number(time);
    if (!Number.isFinite(t)) throw new TypeError("Time must be finite.");
    const total = timeToGround(p);
    if (t < -EPS || t > total + EPS) {
      throw new RangeError("Time must lie between launch and ground impact.");
    }
    return Math.max(0, Math.min(total, t));
  }

  function heightAt(input, time) {
    const p = normalize(input);
    const t = checkedTime(p, time);
    return Math.max(0, p.h + p.u * t - 0.5 * p.g * t * t);
  }

  function velocityAt(input, time) {
    const p = normalize(input);
    const t = checkedTime(p, time);
    return p.u - p.g * t;
  }

  function distanceTravelled(input, time) {
    const p = normalize(input);
    const t = checkedTime(p, time);
    const y = heightAt(p, t);
    if (p.u <= 0) return p.h - y;
    const rise = (p.u * p.u) / (2 * p.g);
    const turn = p.u / p.g;
    return t <= turn + EPS ? y - p.h : rise + maximumHeight(p) - y;
  }

  function stateAt(input, time) {
    const p = normalize(input);
    const t = checkedTime(p, time);
    const y = heightAt(p, t);
    const v = p.u - p.g * t;
    const displacement = y - p.h;
    const distance = distanceTravelled(p, t);
    const kineticSpecific = 0.5 * v * v;
    const potentialSpecific = p.g * y;
    return {
      time: t,
      height: y,
      velocity: v,
      speed: Math.abs(v),
      acceleration: -p.g,
      displacement,
      distance,
      averageVelocity: t > EPS ? displacement / t : null,
      averageSpeed: t > EPS ? distance / t : null,
      kineticSpecific,
      potentialSpecific,
      mechanicalSpecific: kineticSpecific + potentialSpecific
    };
  }

  function timesAtHeight(input, targetHeight) {
    const p = normalize(input);
    const y = Number(targetHeight);
    if (!Number.isFinite(y)) throw new TypeError("Target height must be finite.");
    if (y < 0 || y > LIMITS.maxHeight) {
      throw new RangeError("Target height is outside the supported range.");
    }
    if (y > maximumHeight(p) + EPS) {
      return { times: [], discriminant: null, reachable: false };
    }

    const discriminant = p.u * p.u + 2 * p.g * (p.h - y);
    const tolerance = EPS * Math.max(1, p.u * p.u, Math.abs(2 * p.g * (p.h - y)));
    if (discriminant < -tolerance) {
      return { times: [], discriminant, reachable: false };
    }
    const root = Math.sqrt(Math.max(0, discriminant));
    const roots = root <= EPS
      ? [p.u / p.g]
      : [(p.u - root) / p.g, (p.u + root) / p.g];
    const total = timeToGround(p);
    const times = roots
      .filter(t => Number.isFinite(t) && t >= -EPS && t <= total + EPS)
      .map(t => Math.max(0, Math.min(total, t)))
      .sort((a, b) => a - b)
      .filter((t, i, list) => i === 0 || Math.abs(t - list[i - 1]) > 1e-8);
    return { times, discriminant, reachable: times.length > 0 };
  }

  function sample(input, count) {
    const p = normalize(input);
    const steps = Number.isInteger(count) ? Math.max(1, Math.min(2000, count)) : 180;
    const total = timeToGround(p);
    const points = [];
    for (let i = 0; i <= steps; i += 1) {
      points.push(stateAt(p, total * i / steps));
    }
    return points;
  }

  function phaseAt(input, time) {
    const p = normalize(input);
    const t = checkedTime(p, time);
    const total = timeToGround(p);
    if (t >= total - EPS) return "impact";
    const v = p.u - p.g * t;
    if (Math.abs(v) <= 1e-8 && p.u > 0) return "turning";
    return v > 1e-8 ? "ascending" : "descending";
  }

  return Object.freeze({
    LIMITS,
    normalize,
    timeToGround,
    impactVelocity,
    impactSpeed,
    apexTime,
    maximumHeight,
    heightAt,
    velocityAt,
    distanceTravelled,
    stateAt,
    timesAtHeight,
    sample,
    phaseAt
  });
});
