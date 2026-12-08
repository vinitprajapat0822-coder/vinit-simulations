/* VSH — analytically exact constant-acceleration motion model. */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.Kinematics1DModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const EPS = 1e-10;
  const MAX_MAGNITUDE = 1e7;

  function normalize(input) {
    if (!input || typeof input !== "object") {
      throw new TypeError("Motion parameters must be an object.");
    }
    const p = {
      x0: Number(input.x0),
      u: Number(input.u),
      a: Number(input.a),
      tMax: Number(input.tMax)
    };
    for (const key of ["x0", "u", "a", "tMax"]) {
      if (!Number.isFinite(p[key])) throw new TypeError(key + " must be finite.");
      if (Math.abs(p[key]) > MAX_MAGNITUDE) throw new RangeError(key + " is outside the supported range.");
    }
    if (p.tMax <= 0 || p.tMax > 1e4) {
      throw new RangeError("tMax must be greater than zero and no greater than 10000 s.");
    }
    return p;
  }

  function checkedTime(p, time) {
    const value = Number(time);
    if (!Number.isFinite(value)) throw new TypeError("Time must be finite.");
    if (value < -EPS || value > p.tMax + EPS) {
      throw new RangeError("Time must lie inside the configured time window.");
    }
    return Math.max(0, Math.min(p.tMax, value));
  }

  function positionAt(input, time) {
    const p = normalize(input);
    const t = checkedTime(p, time);
    return p.x0 + p.u * t + 0.5 * p.a * t * t;
  }

  function velocityAt(input, time) {
    const p = normalize(input);
    const t = checkedTime(p, time);
    return p.u + p.a * t;
  }

  function turningTimeFor(p) {
    if (Math.abs(p.a) <= EPS) return null;
    const time = -p.u / p.a;
    return time > EPS && time < p.tMax - EPS ? time : null;
  }

  function turningTime(input) {
    return turningTimeFor(normalize(input));
  }

  function distanceTravelled(input, time) {
    const p = normalize(input);
    const t = checkedTime(p, time);
    if (t <= EPS) return 0;

    const turn = turningTimeFor(p);
    const xStart = p.x0;
    const xEnd = p.x0 + p.u * t + 0.5 * p.a * t * t;

    if (turn !== null && turn < t - EPS) {
      const xTurn = p.x0 + p.u * turn + 0.5 * p.a * turn * turn;
      return Math.abs(xTurn - xStart) + Math.abs(xEnd - xTurn);
    }
    return Math.abs(xEnd - xStart);
  }

  function stateAt(input, time) {
    const p = normalize(input);
    const t = checkedTime(p, time);
    const x = p.x0 + p.u * t + 0.5 * p.a * t * t;
    const v = p.u + p.a * t;
    const displacement = x - p.x0;
    const distance = distanceTravelled(p, t);
    return {
      time: t,
      position: x,
      velocity: v,
      speed: Math.abs(v),
      acceleration: p.a,
      displacement,
      distance,
      averageVelocity: t > EPS ? displacement / t : null,
      averageSpeed: t > EPS ? distance / t : null
    };
  }

  function positionExtrema(input) {
    const p = normalize(input);
    const candidates = [
      { time: 0, position: p.x0 },
      { time: p.tMax, position: p.x0 + p.u * p.tMax + 0.5 * p.a * p.tMax * p.tMax }
    ];
    const turn = turningTimeFor(p);
    if (turn !== null) {
      candidates.push({
        time: turn,
        position: p.x0 + p.u * turn + 0.5 * p.a * turn * turn
      });
    }
    return {
      min: Math.min.apply(null, candidates.map(item => item.position)),
      max: Math.max.apply(null, candidates.map(item => item.position)),
      points: candidates
    };
  }

  function timesAtPosition(input, targetPosition) {
    const p = normalize(input);
    const target = Number(targetPosition);
    if (!Number.isFinite(target) || Math.abs(target) > MAX_MAGNITUDE) {
      throw new TypeError("Target position must be a finite supported number.");
    }

    const A = 0.5 * p.a;
    const B = p.u;
    const C = p.x0 - target;

    if (Math.abs(A) <= EPS) {
      if (Math.abs(B) <= EPS) {
        return {
          times: [],
          allTimes: Math.abs(C) <= EPS,
          discriminant: null
        };
      }
      const time = -C / B;
      const times = time >= -EPS && time <= p.tMax + EPS
        ? [Math.max(0, Math.min(p.tMax, time))]
        : [];
      return { times, allTimes: false, discriminant: null };
    }

    const discriminant = B * B - 4 * A * C;
    const tolerance = EPS * Math.max(1, B * B, Math.abs(4 * A * C));
    if (discriminant < -tolerance) {
      return { times: [], allTimes: false, discriminant };
    }

    const root = Math.sqrt(Math.max(0, discriminant));
    let roots;
    if (root <= EPS) {
      roots = [-B / (2 * A)];
    } else {
      const q = -0.5 * (B + (B >= 0 ? root : -root));
      roots = Math.abs(q) <= EPS
        ? [-B / (2 * A)]
        : [q / A, C / q];
    }

    const times = roots
      .filter(value => Number.isFinite(value) && value >= -EPS && value <= p.tMax + EPS)
      .map(value => Math.max(0, Math.min(p.tMax, value)))
      .sort((left, right) => left - right)
      .filter((value, index, values) =>
        index === 0 || Math.abs(value - values[index - 1]) > 1e-8
      );

    return { times, allTimes: false, discriminant };
  }

  function sample(input, count) {
    const p = normalize(input);
    const steps = Number.isInteger(count) ? Math.max(1, Math.min(2000, count)) : 160;
    const points = [];
    for (let index = 0; index <= steps; index += 1) {
      points.push(stateAt(p, p.tMax * index / steps));
    }
    return points;
  }

  function phaseAt(input, time) {
    const state = stateAt(input, time);
    const nearZero = Math.abs(state.velocity) <= 1e-8;
    if (nearZero && Math.abs(state.acceleration) <= 1e-8) return "rest";
    if (nearZero) return "turning";
    if (Math.abs(state.acceleration) <= 1e-8) return "constant";
    return state.velocity * state.acceleration > 0 ? "speeding-up" : "slowing-down";
  }

  return Object.freeze({
    normalize,
    positionAt,
    velocityAt,
    stateAt,
    turningTime,
    distanceTravelled,
    positionExtrema,
    timesAtPosition,
    sample,
    phaseAt
  });
});
