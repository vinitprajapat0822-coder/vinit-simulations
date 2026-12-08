"use strict";

(function () {
  const Motion = window.Kinematics1DModel;
  const $ = id => document.getElementById(id);

  if (!Motion || typeof window.CanvasManager !== "function" ||
      typeof window.SimulationEngine !== "function") {
    throw new Error("The 1D kinematics model or shared canvas engine did not load.");
  }

  const controls = {
    x0: $("x0"), x0Number: $("x0Number"),
    u: $("u"), uNumber: $("uNumber"),
    a: $("a"), aNumber: $("aNumber"),
    tmax: $("tmax"), tmaxNumber: $("tmaxNumber")
  };
  const nodes = {
    preset: $("presetSelect"),
    play: $("playBtn"),
    reset: $("resetBtn"),
    stepBack: $("stepBack"),
    stepForward: $("stepForward"),
    scrubber: $("timeScrubber"),
    rate: $("playback-rate"),
    tangents: $("showTangents"),
    trackTime: $("trackTime"),
    timelineValue: $("timelineValue"),
    direction: $("directionLabel"),
    stateBadge: $("stateBadge"),
    insight: $("motionInsight"),
    insightTitle: $("motionInsightTitle"),
    insightText: $("motionInsightText"),
    rX: $("rX"), rV: $("rV"), rA: $("rA"),
    rS: $("rS"), rDistance: $("rDistance"), rAverage: $("rAverage"),
    slopeVelocity: $("slopeVelocity"),
    slopeAcceleration: $("slopeAcceleration"),
    areaDisplacement: $("areaDisplacement"),
    areaVelocity: $("areaVelocity"),
    solverTarget: $("solver-target-position"),
    solveButton: $("solve-position-btn"),
    solverResults: $("solver-results")
  };

  const presets = {
    braking: { x0: 0, u: 12, a: -3, tMax: 8 },
    rest: { x0: 5, u: 0, a: 0, tMax: 8 },
    uniform: { x0: -10, u: 4, a: 0, tMax: 8 },
    speeding: { x0: 0, u: 3, a: 2, tMax: 8 },
    negative: { x0: 10, u: -8, a: -1, tMax: 8 }
  };

  let time = 0;
  let engine = null;
  let ready = false;
  let managers = {};
  let lastState = null;
  let destroyed = false;

  function params() {
    return Motion.normalize({
      x0: Number(controls.x0.value),
      u: Number(controls.u.value),
      a: Number(controls.a.value),
      tMax: Number(controls.tmax.value)
    });
  }

  function minus(value) {
    return String(value).replace(/-/g, "−");
  }

  function fixed(value, digits) {
    return minus(Number(value).toFixed(digits));
  }

  function displayValue(value, digits, unit) {
    return fixed(value, digits) + (unit ? " " + unit : "");
  }

  function labelValues() {
    $("x0Value").textContent = displayValue(controls.x0.value, 1, "m");
    $("uValue").textContent = displayValue(controls.u.value, 1, "m/s");
    $("aValue").textContent = displayValue(controls.a.value, 2, "m/s²");
    $("tmaxValue").textContent = displayValue(controls.tmax.value, 1, "s");
  }

  function currentState() {
    return Motion.stateAt(params(), time);
  }

  function canvasContext(manager) {
    return manager && manager.context ? manager.context : null;
  }

  function drawTrack(manager) {
    const ctx = canvasContext(manager);
    if (!ctx || !manager.width || !manager.height) return;
    const p = params();
    const state = Motion.stateAt(p, time);
    const bounds = Motion.positionExtrema(p);
    const w = manager.width, h = manager.height;
    const left = 65, right = w - 30, y = h * 0.54;
    const span = Math.max(1, bounds.max - bounds.min);
    const min = bounds.min - span * 0.18 - 0.5;
    const max = bounds.max + span * 0.18 + 0.5;
    const xAt = value => left + (value - min) / (max - min) * (right - left);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#081225";
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createLinearGradient(0, 0, w, h);
    glow.addColorStop(0, "rgba(99,230,255,.07)");
    glow.addColorStop(1, "rgba(180,155,255,.045)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.font = "10px system-ui,sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#a4b7d4";
    ctx.fillText("NEGATIVE DIRECTION  ←", left + 72, 26);
    ctx.fillText("POSITIVE DIRECTION  →", right - 72, 26);

    ctx.strokeStyle = "rgba(164,187,222,.26)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();

    const ticks = 6;
    ctx.font = "10px system-ui,sans-serif";
    for (let i = 0; i <= ticks; i += 1) {
      const fraction = i / ticks;
      const x = left + fraction * (right - left);
      const value = min + fraction * (max - min);
      ctx.strokeStyle = "rgba(164,187,222,.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y - 11);
      ctx.lineTo(x, y + 11);
      ctx.stroke();
      ctx.fillStyle = "#879bb9";
      ctx.fillText(fixed(value, 1), x, y + 31);
    }

    const initialX = xAt(p.x0);
    const particleX = xAt(state.position);
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = "rgba(180,155,255,.72)";
    ctx.beginPath();
    ctx.moveTo(initialX, y - 31);
    ctx.lineTo(initialX, y + 15);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#b49bff";
    ctx.font = "700 10px system-ui,sans-serif";
    ctx.fillText("x₀ " + fixed(p.x0, 2) + " m", initialX, y - 40);

    if (Math.abs(state.velocity) > 1e-7) {
      const direction = Math.sign(state.velocity);
      const arrowEnd = particleX + direction * Math.min(52, 15 + Math.abs(state.velocity) * 2.4);
      ctx.strokeStyle = "#7cf0bd";
      ctx.fillStyle = "#7cf0bd";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(particleX, y - 24);
      ctx.lineTo(arrowEnd, y - 24);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(arrowEnd, y - 24);
      ctx.lineTo(arrowEnd - direction * 9, y - 30);
      ctx.lineTo(arrowEnd - direction * 9, y - 18);
      ctx.closePath();
      ctx.fill();
      ctx.font = "700 10px system-ui,sans-serif";
      ctx.textAlign = direction > 0 ? "left" : "right";
      ctx.fillText("v", arrowEnd + direction * 5, y - 33);
    }

    const particleGradient = ctx.createRadialGradient(particleX - 4, y - 4, 1, particleX, y, 13);
    particleGradient.addColorStop(0, "#ffffff");
    particleGradient.addColorStop(0.25, "#8cf3ff");
    particleGradient.addColorStop(1, "#36a9dc");
    ctx.save();
    ctx.shadowColor = "#63e6ff";
    ctx.shadowBlur = 18;
    ctx.fillStyle = particleGradient;
    ctx.beginPath();
    ctx.arc(particleX, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#e8f7ff";
    ctx.font = "700 11px system-ui,sans-serif";
    ctx.textAlign = "center";
    const positionLabelY = y + (particleX > right - 85 ? -45 : 54);
    ctx.fillText("x = " + fixed(state.position, 2) + " m", particleX, positionLabelY);
    ctx.fillStyle = "#90a8c7";
    ctx.font = "10px system-ui,sans-serif";
    ctx.fillText("Position x (m)", w / 2, h - 8);
  }

  function graphBounds(p, kind) {
    let values;
    if (kind === "position") {
      const result = Motion.positionExtrema(p);
      values = [result.min, result.max];
    } else if (kind === "velocity") {
      values = [p.u, p.u + p.a * p.tMax];
    } else {
      values = [p.a];
    }
    let min = Math.min(0, ...values);
    let max = Math.max(0, ...values);
    let span = max - min;
    if (span < 1e-8) {
      const scale = Math.max(1, Math.abs(max), Math.abs(min));
      min -= scale * 0.5;
      max += scale * 0.5;
      span = max - min;
    } else {
      min -= span * 0.16;
      max += span * 0.16;
    }
    return { min, max };
  }

  function graphValue(p, kind, t) {
    if (kind === "position") return Motion.positionAt(p, t);
    if (kind === "velocity") return Motion.velocityAt(p, t);
    return p.a;
  }

  function drawGraph(manager, kind) {
    const ctx = canvasContext(manager);
    if (!ctx || !manager.width || !manager.height) return;
    const p = params();
    const state = Motion.stateAt(p, time);
    const w = manager.width, h = manager.height;
    const left = 58, right = w - 17, top = 15, bottom = h - 31;
    const plotW = right - left, plotH = bottom - top;
    const bounds = graphBounds(p, kind);
    const xAt = t => left + (t / p.tMax) * plotW;
    const yAt = value => bottom - ((value - bounds.min) / (bounds.max - bounds.min)) * plotH;
    const yZero = yAt(0);
    const colour = kind === "position" ? "#63e6ff" : kind === "velocity" ? "#7cf0bd" : "#b49bff";

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#081225";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.025)";
    ctx.fillRect(left, top, plotW, plotH);

    for (let i = 0; i <= 4; i += 1) {
      const yy = top + (i / 4) * plotH;
      const value = bounds.max - (i / 4) * (bounds.max - bounds.min);
      ctx.strokeStyle = Math.abs(value) < 1e-9 ? "rgba(220,236,255,.4)" : "rgba(153,180,220,.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, yy);
      ctx.lineTo(right, yy);
      ctx.stroke();
      ctx.fillStyle = "#8195b4";
      ctx.font = "9px system-ui,sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(fixed(value, Math.abs(value) >= 10 ? 0 : 1), left - 7, yy + 3);
    }

    for (let i = 0; i <= 4; i += 1) {
      const t = p.tMax * i / 4;
      const xx = xAt(t);
      ctx.strokeStyle = "rgba(153,180,220,.12)";
      ctx.beginPath();
      ctx.moveTo(xx, top);
      ctx.lineTo(xx, bottom);
      ctx.stroke();
      ctx.fillStyle = "#8195b4";
      ctx.font = "9px system-ui,sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(fixed(t, 1), xx, h - 15);
    }

    if (nodes.tangents.checked && kind !== "position") {
      ctx.save();
      ctx.fillStyle = kind === "velocity" ? "rgba(124,240,189,.13)" : "rgba(180,155,255,.13)";
      ctx.beginPath();
      ctx.moveTo(xAt(0), yZero);
      const segments = 60;
      for (let i = 0; i <= segments; i += 1) {
        const sampleTime = time * i / segments;
        ctx.lineTo(xAt(sampleTime), yAt(graphValue(p, kind, sampleTime)));
      }
      ctx.lineTo(xAt(time), yZero);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, plotW, plotH);
    ctx.clip();

    if (nodes.tangents.checked) {
      const halfWindow = Math.max(0.18, Math.min(1.0, p.tMax * 0.08));
      const t1 = Math.max(0, time - halfWindow);
      const t2 = Math.min(p.tMax, time + halfWindow);
      const tangent = kind === "position"
        ? (t => state.position + state.velocity * (t - time))
        : kind === "velocity"
          ? (t => state.velocity + p.a * (t - time))
          : (() => p.a);
      ctx.strokeStyle = "rgba(255,210,125,.85)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(xAt(t1), yAt(tangent(t1)));
      ctx.lineTo(xAt(t2), yAt(tangent(t2)));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = colour;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.shadowColor = colour;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    const steps = 160;
    for (let i = 0; i <= steps; i += 1) {
      const sampleTime = p.tMax * i / steps;
      const px = xAt(sampleTime);
      const py = yAt(graphValue(p, kind, sampleTime));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    const cursorX = xAt(time);
    const cursorY = yAt(graphValue(p, kind, time));
    ctx.strokeStyle = "rgba(238,246,255,.38)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cursorX, top);
    ctx.lineTo(cursorX, bottom);
    ctx.stroke();

    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(cursorX, cursorY, 5.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f2f8ff";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#a9bad4";
    ctx.font = "9px system-ui,sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("t (s)", right, h - 3);
  }

  function updateInsight(state, p) {
    const phase = Motion.phaseAt(p, time);
    let title, message;
    if (phase === "rest") {
      title = "Object remains at rest";
      message = "Both velocity and acceleration are zero. Position does not change, so the x–t graph is horizontal.";
    } else if (phase === "turning") {
      title = "Turning point · instantaneous rest";
      message = "Velocity is zero at this instant, but acceleration is not. The object reverses direction immediately after the turning point.";
    } else if (phase === "constant") {
      title = "Uniform velocity";
      message = "Acceleration is zero. The v–t graph is horizontal and the x–t graph has a constant slope.";
    } else if (phase === "speeding-up") {
      title = "Speed increasing";
      message = "Velocity and acceleration have the same sign, so the magnitude of velocity increases.";
    } else {
      title = "Slowing down";
      message = "Velocity and acceleration have opposite signs, so the magnitude of velocity decreases.";
    }
    nodes.insight.dataset.phase = phase;
    nodes.insightTitle.textContent = title;
    nodes.insightText.textContent = message;
    nodes.direction.textContent = Math.abs(state.velocity) < 1e-7
      ? "Instantaneously at rest"
      : state.velocity > 0 ? "Moving in positive direction →" : "Moving in negative direction ←";
    nodes.stateBadge.textContent = time <= 1e-8
      ? "Initial state"
      : phase === "turning" ? "Turning point"
      : phase === "speeding-up" ? "Speed increasing"
      : phase === "slowing-down" ? "Slowing down"
      : phase === "rest" ? "At rest" : "Uniform velocity";
  }

  function renderAll() {
    if (!ready || destroyed) return;
    const p = params();
    time = Math.max(0, Math.min(p.tMax, time));
    const state = Motion.stateAt(p, time);
    lastState = state;

    nodes.scrubber.max = String(p.tMax);
    nodes.scrubber.value = String(time);
    nodes.timelineValue.textContent = displayValue(time, 2, "s");
    nodes.trackTime.textContent = "t = " + fixed(time, 2) + " s";
    nodes.rX.textContent = displayValue(state.position, 2, "m");
    nodes.rV.textContent = displayValue(state.velocity, 2, "m/s");
    nodes.rA.textContent = displayValue(state.acceleration, 2, "m/s²");
    nodes.rS.textContent = displayValue(state.displacement, 2, "m");
    nodes.rDistance.textContent = displayValue(state.distance, 2, "m");
    nodes.rAverage.textContent = state.averageVelocity === null
      ? "—" : displayValue(state.averageVelocity, 2, "m/s");
    nodes.slopeVelocity.textContent = "v = " + fixed(state.velocity, 2) + " m/s";
    nodes.slopeAcceleration.textContent = "a = " + fixed(p.a, 2) + " m/s²";
    nodes.areaDisplacement.textContent = "Δx = " + fixed(state.displacement, 2) + " m";
    nodes.areaVelocity.textContent = "Δv = " + fixed(p.a * time, 2) + " m/s";
    updateInsight(state, p);

    drawTrack(managers.track);
    drawGraph(managers.position, "position");
    drawGraph(managers.velocity, "velocity");
    drawGraph(managers.acceleration, "acceleration");
  }

  function setTime(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return;
    if (engine && engine.isRunning) engine.pause();
    time = Math.max(0, Math.min(params().tMax, numeric));
    renderAll();
  }

  function updateModel() {
    labelValues();
    if (engine) engine.reset();
    else {
      time = 0;
      renderAll();
    }
  }

  function bindPair(key, range, number, digits) {
    const label = $(key + "Value");
    const suffix = key === "x0" ? "m" : key === "u" ? "m/s" : key === "a" ? "m/s²" : "s";
    const format = value => displayValue(value, digits, suffix);

    range.addEventListener("input", () => {
      number.value = range.value;
      label.textContent = format(range.value);
      nodes.preset.value = "custom";
      updateModel();
    });

    number.addEventListener("input", () => {
      if (number.value.trim() === "") return;
      let value = Number(number.value);
      if (!Number.isFinite(value)) return;
      value = Math.max(Number(range.min), Math.min(Number(range.max), value));
      range.value = String(value);
      label.textContent = format(value);
      nodes.preset.value = "custom";
      updateModel();
    });

    number.addEventListener("change", () => {
      let value = Number(number.value);
      if (!Number.isFinite(value)) value = Number(range.value);
      value = Math.max(Number(range.min), Math.min(Number(range.max), value));
      number.value = String(value);
      range.value = String(value);
      label.textContent = format(value);
      nodes.preset.value = "custom";
      updateModel();
    });
  }

  function applyPreset(name) {
    const preset = presets[name];
    if (!preset) return;
    for (const [key, value] of Object.entries(preset)) {
      const range = key === "tMax" ? controls.tmax : controls[key];
      const number = key === "tMax" ? controls.tmaxNumber : controls[key + "Number"];
      range.value = String(value);
      number.value = String(value);
    }
    labelValues();
    nodes.scrubber.max = String(preset.tMax);
    if (engine) engine.reset();
    else {
      time = 0;
      renderAll();
    }
  }

  function solvePosition() {
    const target = Number(nodes.solverTarget.value);
    if (nodes.solverTarget.value.trim() === "" || !Number.isFinite(target)) {
      nodes.solverResults.textContent = "Enter a finite target position.";
      return;
    }

    let result;
    try {
      result = Motion.timesAtPosition(params(), target);
    } catch (error) {
      nodes.solverResults.textContent = error.message;
      return;
    }

    nodes.solverResults.replaceChildren();
    if (result.allTimes) {
      nodes.solverResults.textContent = "The particle remains at this position for the entire configured time window.";
      return;
    }
    if (!result.times.length) {
      nodes.solverResults.textContent = "No solution in the current time window. The particle does not reach this position.";
      return;
    }

    const heading = document.createElement("strong");
    heading.textContent = result.times.length === 1
      ? "One valid time found:"
      : result.times.length + " valid times found:";
    nodes.solverResults.appendChild(heading);

    const buttons = document.createElement("div");
    buttons.className = "solver-times";
    result.times.forEach((value, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.time = String(value);
      button.textContent = "t" + (index + 1) + " = " + fixed(value, 4) + " s · View";
      button.addEventListener("click", () => setTime(value));
      buttons.appendChild(button);
    });
    nodes.solverResults.appendChild(buttons);
    const note = document.createElement("p");
    note.textContent = "Select a time to move the shared graph cursor to that instant.";
    nodes.solverResults.appendChild(note);
  }

  managers.track = new CanvasManager($("motionTrack"), {
    maxDpr: 2,
    onResize: () => { if (ready) drawTrack(managers.track); }
  });
  managers.position = new CanvasManager($("graphPosition"), {
    maxDpr: 2,
    onResize: () => { if (ready) drawGraph(managers.position, "position"); }
  });
  managers.velocity = new CanvasManager($("graphVelocity"), {
    maxDpr: 2,
    onResize: () => { if (ready) drawGraph(managers.velocity, "velocity"); }
  });
  managers.acceleration = new CanvasManager($("graphAcceleration"), {
    maxDpr: 2,
    onResize: () => { if (ready) drawGraph(managers.acceleration, "acceleration"); }
  });

  engine = new SimulationEngine({
    maxDelta: 0.05,
    update: deltaTime => {
      time = Math.min(params().tMax, time + deltaTime * Number(nodes.rate.value));
      return time < params().tMax;
    },
    render: renderAll,
    onReset: () => {
      time = 0;
    },
    onStateChange: state => {
      nodes.play.textContent = state.running ? "Ⅱ Pause" : "▶ Play";
      nodes.play.setAttribute("aria-pressed", state.running ? "true" : "false");
    },
    onError: error => {
      nodes.play.textContent = "▶ Play";
      nodes.stateBadge.textContent = "Simulation error";
      console.error("1D kinematics runtime error:", error);
    }
  });

  bindPair("x0", controls.x0, controls.x0Number, 1);
  bindPair("u", controls.u, controls.uNumber, 1);
  bindPair("a", controls.a, controls.aNumber, 2);
  bindPair("tmax", controls.tmax, controls.tmaxNumber, 1);

  nodes.preset.addEventListener("change", () => applyPreset(nodes.preset.value));
  nodes.play.addEventListener("click", () => {
    if (engine.isRunning) {
      engine.pause();
      return;
    }
    if (time >= params().tMax - 1e-8) engine.reset();
    engine.resume();
  });
  nodes.reset.addEventListener("click", () => engine.reset());
  nodes.stepBack.addEventListener("click", () => setTime(time - 0.1));
  nodes.stepForward.addEventListener("click", () => setTime(time + 0.1));
  nodes.scrubber.addEventListener("input", () => setTime(nodes.scrubber.value));
  nodes.tangents.addEventListener("change", renderAll);
  nodes.solveButton.addEventListener("click", solvePosition);
  nodes.solverTarget.addEventListener("keydown", event => {
    if (event.key === "Enter") solvePosition();
  });

  labelValues();
  nodes.scrubber.max = controls.tmax.value;
  ready = true;
  engine.reset();
  renderAll();

  window.VSHKinematics1D = Object.freeze({
    ready: true,
    getState: () => Object.assign({
      params: params(),
      time,
      turningTime: Motion.turningTime(params())
    }, currentState()),
    setTime,
    setParams: (next) => {
      if (!next || typeof next !== "object") throw new TypeError("Parameters must be an object.");
      const normalized = Motion.normalize({
        x0: next.x0 === undefined ? params().x0 : next.x0,
        u: next.u === undefined ? params().u : next.u,
        a: next.a === undefined ? params().a : next.a,
        tMax: next.tMax === undefined ? params().tMax : next.tMax
      });
      Object.entries({ x0: normalized.x0, u: normalized.u, a: normalized.a, tMax: normalized.tMax })
        .forEach(([key, value]) => {
          const range = key === "tMax" ? controls.tmax : controls[key];
          const number = key === "tMax" ? controls.tmaxNumber : controls[key + "Number"];
          const clamped = Math.max(Number(range.min), Math.min(Number(range.max), value));
          range.value = String(clamped);
          number.value = String(clamped);
        });
      labelValues();
      nodes.preset.value = "custom";
      engine.reset();
    },
    solve: (target) => Motion.timesAtPosition(params(), target),
    render: renderAll
  });

  window.addEventListener("pagehide", event => {
    if (event.persisted || destroyed) return;
    destroyed = true;
    ready = false;
    if (engine) engine.destroy();
    Object.values(managers).forEach(manager => manager && manager.destroy());
  });
})();
