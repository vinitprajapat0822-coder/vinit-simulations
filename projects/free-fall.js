"use strict";

(function () {
  const Fall = window.FreeFallModel;
  const $ = id => document.getElementById(id);

  if (!Fall || typeof window.CanvasManager !== "function" ||
      typeof window.SimulationEngine !== "function") {
    throw new Error("Free-fall model or shared simulation engines failed to load.");
  }

  const controls = {
    h: $("ff-height"), hNumber: $("ff-height-number"),
    u: $("ff-velocity"), uNumber: $("ff-velocity-number"),
    g: $("ff-gravity"), gNumber: $("ff-gravity-number")
  };

  const nodes = {
    preset: $("ff-preset"),
    gravityPreset: $("ff-gravity-preset"),
    play: $("ff-play"),
    reset: $("ff-reset"),
    start: $("ff-start"),
    overlay: $("ff-start-overlay"),
    stepBack: $("ff-step-back"),
    stepForward: $("ff-step-forward"),
    scrubber: $("ff-scrubber"),
    rate: $("ff-rate"),
    showArea: $("ff-show-area"),
    sceneTime: $("ff-scene-time"),
    timeValue: $("ff-time-value"),
    direction: $("ff-direction"),
    phase: $("ff-phase"),
    flightTime: $("ff-flight-time"),
    maxHeight: $("ff-max-height"),
    impactSpeed: $("ff-impact-speed"),
    impactVelocity: $("ff-impact-velocity"),
    currentHeight: $("ff-current-height"),
    currentVelocity: $("ff-current-velocity"),
    displacement: $("ff-displacement"),
    distance: $("ff-distance"),
    insight: $("ff-insight"),
    insightTitle: $("ff-insight-title"),
    insightText: $("ff-insight-text"),
    kinetic: $("ff-kinetic"),
    potential: $("ff-potential"),
    totalEnergy: $("ff-total-energy"),
    targetHeight: $("ff-target-height"),
    solve: $("ff-solve"),
    solverResults: $("ff-solver-results")
  };

  const gravityPresets = {
    earth: 9.8,
    moon: 1.62,
    mars: 3.71,
    jupiter: 24.79
  };

  const scenarios = {
    drop: { h: 20, u: 0, g: 9.8 },
    up: { h: 20, u: 10, g: 9.8 },
    down: { h: 20, u: -10, g: 9.8 },
    moon: { h: 20, u: 0, g: 1.62 }
  };

  let engine = null;
  let ready = false;
  let started = false;
  let destroyed = false;
  let time = 0;
  let trail = [];
  let managers = {};

  function params() {
    return Fall.normalize({
      h: Number(controls.h.value),
      u: Number(controls.u.value),
      g: Number(controls.g.value)
    });
  }

  function minus(value) {
    return String(value).replace(/-/g, "−");
  }

  function fixed(value, digits) {
    return minus(Number(value).toFixed(digits));
  }

  function valueWithUnit(value, digits, unit) {
    return fixed(value, digits) + (unit ? " " + unit : "");
  }

  function syncLabels() {
    $("ff-height-value").textContent = valueWithUnit(controls.h.value, 1, "m");
    $("ff-velocity-value").textContent = valueWithUnit(controls.u.value, 1, "m/s");
    $("ff-gravity-value").textContent = valueWithUnit(controls.g.value, 2, "m/s²");
  }

  function currentState() {
    return Fall.stateAt(params(), time);
  }

  function drawArrow(ctx, x, y, upward, magnitude, colour, w, h) {
    if (!Number.isFinite(magnitude) || magnitude < 1e-7) return;
    const length = Math.min(74, Math.max(19, 16 + magnitude * 2.1));
    const direction = upward ? -1 : 1;
    const endY = Math.max(15, Math.min(h - 35, y + direction * length));
    const dx = 0;
    const dy = endY - y;
    if (Math.abs(dy) < 12) return;
    ctx.save();
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.shadowColor = colour;
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, endY);
    ctx.stroke();
    const sign = Math.sign(dy);
    ctx.beginPath();
    ctx.moveTo(x, endY);
    ctx.lineTo(x - 6, endY - sign * 9);
    ctx.lineTo(x + 6, endY - sign * 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawScene() {
    const manager = managers.scene;
    if (!manager || !manager.context || !manager.width || !manager.height) return;
    const ctx = manager.context;
    const p = params();
    const state = Fall.stateAt(p, time);
    const maxH = Fall.maximumHeight(p);
    const w = manager.width;
    const h = manager.height;
    const ground = h - 39;
    const top = 34;
    const plotTop = top + 12;
    const plotBottom = ground - 16;
    const scale = (plotBottom - plotTop) / Math.max(1, maxH * 1.15);
    const x = w * 0.56;
    const towerX = w * 0.28;
    const towerWidth = Math.max(34, Math.min(86, w * 0.11));
    const yAt = height => ground - height * scale;
    const launchY = yAt(p.h);
    const ballY = yAt(state.height);
    const peakY = yAt(maxH);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#081225";
    ctx.fillRect(0, 0, w, h);

    const background = ctx.createLinearGradient(0, 0, w, h);
    background.addColorStop(0, "rgba(99,230,255,.055)");
    background.addColorStop(1, "rgba(180,155,255,.06)");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(255,255,255,.035)";
    ctx.fillRect(towerX - 18, plotTop, towerWidth + 36, ground - plotTop);
    ctx.fillStyle = "#14243a";
    ctx.fillRect(towerX, peakY, towerWidth, ground - peakY);
    ctx.strokeStyle = "rgba(147,178,221,.25)";
    ctx.strokeRect(towerX, peakY, towerWidth, ground - peakY);

    const floors = 6;
    ctx.font = "10px system-ui,sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= floors; i += 1) {
      const fraction = i / floors;
      const height = maxH * fraction;
      const yy = yAt(height);
      ctx.strokeStyle = "rgba(151,179,216,.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(towerX - 7, yy);
      ctx.lineTo(towerX + towerWidth + 7, yy);
      ctx.stroke();
      ctx.fillStyle = "#8fa5c3";
      ctx.fillText(fixed(height, 1) + " m", towerX - 12, yy + 3);
    }

    ctx.fillStyle = "#1b2b40";
    ctx.fillRect(0, ground, w, h - ground);
    ctx.strokeStyle = "rgba(147,178,221,.34)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, ground);
    ctx.lineTo(w, ground);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = "rgba(180,155,255,.75)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(towerX + towerWidth + 10, launchY);
    ctx.lineTo(x + 12, launchY);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "rgba(99,230,255,.54)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (trail.length) {
      trail.forEach((point, index) => {
        const py = yAt(point.height);
        if (index === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      });
    } else {
      ctx.moveTo(x, launchY);
      ctx.lineTo(x, launchY);
    }
    ctx.stroke();

    if (p.u > 0) {
      ctx.save();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = "rgba(255,203,123,.55)";
      ctx.beginPath();
      ctx.moveTo(x + 24, peakY);
      ctx.lineTo(w - 25, peakY);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#ffcb7b";
      ctx.textAlign = "left";
      ctx.font = "700 10px system-ui,sans-serif";
      ctx.fillText("APEX · " + fixed(maxH, 2) + " m", Math.min(w - 150, x + 30), peakY - 8);
    }

    const radius = Math.max(7, Math.min(11, w * 0.012));
    const ball = ctx.createRadialGradient(x - radius * .35, ballY - radius * .4, 1, x, ballY, radius * 1.25);
    ball.addColorStop(0, "#ffffff");
    ball.addColorStop(.28, "#9bf4ff");
    ball.addColorStop(1, "#278dc7");
    ctx.save();
    ctx.shadowColor = "#63e6ff";
    ctx.shadowBlur = 18;
    ctx.fillStyle = ball;
    ctx.beginPath();
    ctx.arc(x, ballY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawArrow(ctx, x + radius + 12, ballY, state.velocity > 0, state.speed, "#ffcb7b", w, h);
    ctx.fillStyle = "#edf7ff";
    ctx.textAlign = x > w - 150 ? "right" : "left";
    const labelX = x > w - 150 ? x - 22 : x + 24;
    ctx.font = "700 10px system-ui,sans-serif";
    ctx.fillText("y = " + fixed(state.height, 2) + " m", labelX, Math.max(18, ballY - 14));
    ctx.fillStyle = "#8ea4c1";
    ctx.textAlign = "center";
    ctx.font = "9px system-ui,sans-serif";
    ctx.fillText("GROUND · y = 0", w * .5, h - 10);
    ctx.fillText("UPWARD  +", 54, 18);
    ctx.fillText("DOWNWARD  −", w - 60, 18);
  }

  function graphBounds(p, kind) {
    let min, max;
    if (kind === "height") {
      min = 0;
      max = Math.max(1, Fall.maximumHeight(p) * 1.12);
    } else if (kind === "velocity") {
      min = Math.min(0, p.u, Fall.impactVelocity(p));
      max = Math.max(0, p.u, Fall.impactVelocity(p));
    } else {
      min = -p.g;
      max = 0;
    }
    if (max - min < 1e-8) {
      min -= 1;
      max += 1;
    } else {
      const pad = (max - min) * .13;
      min -= pad;
      max += pad;
    }
    return { min, max };
  }

  function graphValue(p, kind, t) {
    if (kind === "height") return Math.max(0, p.h + p.u * t - .5 * p.g * t * t);
    if (kind === "velocity") return p.u - p.g * t;
    return -p.g;
  }

  function drawGraph(manager, kind) {
    if (!manager || !manager.context || !manager.width || !manager.height) return;
    const ctx = manager.context;
    const p = params();
    const state = Fall.stateAt(p, time);
    const total = Fall.timeToGround(p);
    const w = manager.width;
    const h = manager.height;
    const left = 55, right = w - 16, top = 14, bottom = h - 29;
    const width = right - left, height = bottom - top;
    const bounds = graphBounds(p, kind);
    const xAt = t => left + t / total * width;
    const yAt = value => bottom - (value - bounds.min) / (bounds.max - bounds.min) * height;
    const colour = kind === "height" ? "#63e6ff" : kind === "velocity" ? "#7cf0bd" : "#b49bff";
    const zeroY = yAt(0);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#081225";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.025)";
    ctx.fillRect(left, top, width, height);

    for (let i = 0; i <= 4; i += 1) {
      const fraction = i / 4;
      const value = bounds.max - fraction * (bounds.max - bounds.min);
      const yy = top + fraction * height;
      ctx.strokeStyle = Math.abs(value) < 1e-8 ? "rgba(225,239,255,.38)" : "rgba(153,180,220,.13)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, yy);
      ctx.lineTo(right, yy);
      ctx.stroke();
      ctx.fillStyle = "#8096b4";
      ctx.font = "9px system-ui,sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(fixed(value, Math.abs(value) >= 10 ? 0 : 1), left - 7, yy + 3);
    }

    for (let i = 0; i <= 4; i += 1) {
      const t = total * i / 4;
      const xx = xAt(t);
      ctx.strokeStyle = "rgba(153,180,220,.11)";
      ctx.beginPath();
      ctx.moveTo(xx, top);
      ctx.lineTo(xx, bottom);
      ctx.stroke();
      ctx.fillStyle = "#8096b4";
      ctx.font = "9px system-ui,sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(fixed(t, 2), xx, h - 13);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, width, height);
    ctx.clip();

    if (nodes.showArea.checked && kind === "velocity" && time > 0) {
      ctx.fillStyle = "rgba(124,240,189,.14)";
      ctx.beginPath();
      ctx.moveTo(xAt(0), zeroY);
      for (let i = 0; i <= 50; i += 1) {
        const sampleTime = time * i / 50;
        ctx.lineTo(xAt(sampleTime), yAt(graphValue(p, kind, sampleTime)));
      }
      ctx.lineTo(xAt(time), zeroY);
      ctx.closePath();
      ctx.fill();
    }

    if (time > 0 && kind !== "acceleration") {
      const half = Math.max(.12, Math.min(.7, total * .08));
      const t1 = Math.max(0, time - half);
      const t2 = Math.min(total, time + half);
      const tangent = kind === "height"
        ? t => state.height + state.velocity * (t - time)
        : t => state.velocity - p.g * (t - time);
      ctx.strokeStyle = "rgba(255,203,123,.86)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(xAt(t1), yAt(tangent(t1)));
      ctx.lineTo(xAt(t2), yAt(tangent(t2)));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = colour;
    ctx.lineWidth = 2.7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = colour;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    const steps = 150;
    for (let i = 0; i <= steps; i += 1) {
      const sampleTime = total * i / steps;
      const xx = xAt(sampleTime);
      const yy = yAt(graphValue(p, kind, sampleTime));
      if (i === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    const cursorX = xAt(time);
    const cursorY = yAt(graphValue(p, kind, time));
    ctx.strokeStyle = "rgba(238,246,255,.36)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cursorX, top);
    ctx.lineTo(cursorX, bottom);
    ctx.stroke();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(cursorX, cursorY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f2f8ff";
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#a7bad5";
    ctx.font = "9px system-ui,sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("t (s)", right, h - 2);
  }

  function updateInsight(state, p) {
    const phase = Fall.phaseAt(p, time);
    let title, message;
    if (phase === "ascending") {
      title = "Ascending · moving upward";
      message = "Velocity is upward while acceleration remains downward. The speed decreases as the ball approaches its highest point.";
    } else if (phase === "turning") {
      title = "Highest point · instantaneous rest";
      message = "Velocity is zero for an instant, but acceleration is still −g. The ball begins descending immediately after this point.";
    } else if (phase === "impact") {
      title = "Ground impact";
      message = "The ball has reached y = 0. Its signed velocity is downward; impact speed is the magnitude of that velocity.";
    } else if (p.u < 0) {
      title = "Descending from launch";
      message = "The initial velocity and gravitational acceleration both point downward, so the speed increases from the start.";
    } else {
      title = "Free fall from rest";
      message = "The object starts from rest. Gravity increases its downward speed linearly with time.";
    }

    nodes.insight.dataset.phase = phase;
    nodes.insightTitle.textContent = title;
    nodes.insightText.textContent = message;
    nodes.direction.textContent = phase === "impact"
      ? "At ground level"
      : Math.abs(state.velocity) < 1e-7
        ? "Instantaneously at rest"
        : state.velocity > 0 ? "Moving upward ↑" : "Moving downward ↓";
    nodes.phase.textContent = phase === "impact"
      ? "Impact"
      : phase === "turning"
        ? "Highest point"
        : phase === "ascending" ? "Ascending" : "Descending";
  }

  function renderAll() {
    if (!ready || destroyed) return;
    const p = params();
    const total = Fall.timeToGround(p);
    time = Math.max(0, Math.min(total, time));
    const state = Fall.stateAt(p, time);
    nodes.scrubber.max = String(total);
    nodes.scrubber.value = String(time);
    nodes.timeValue.textContent = valueWithUnit(time, 2, "s");
    nodes.sceneTime.textContent = "t = " + fixed(time, 2) + " s";

    nodes.flightTime.textContent = valueWithUnit(total, 2, "s");
    nodes.maxHeight.textContent = valueWithUnit(Fall.maximumHeight(p), 2, "m");
    nodes.impactSpeed.textContent = valueWithUnit(Fall.impactSpeed(p), 2, "m/s");
    nodes.impactVelocity.textContent = valueWithUnit(Fall.impactVelocity(p), 2, "m/s");
    nodes.currentHeight.textContent = valueWithUnit(state.height, 2, "m");
    nodes.currentVelocity.textContent = valueWithUnit(state.velocity, 2, "m/s");
    nodes.displacement.textContent = valueWithUnit(state.displacement, 2, "m");
    nodes.distance.textContent = valueWithUnit(state.distance, 2, "m");
    nodes.kinetic.textContent = valueWithUnit(state.kineticSpecific, 2, "J/kg");
    nodes.potential.textContent = valueWithUnit(state.potentialSpecific, 2, "J/kg");
    nodes.totalEnergy.textContent = valueWithUnit(state.mechanicalSpecific, 2, "J/kg");

    updateInsight(state, p);
    drawScene();
    drawGraph(managers.height, "height");
    drawGraph(managers.velocity, "velocity");
    drawGraph(managers.acceleration, "acceleration");
  }

  function setTime(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return;
    if (engine && engine.isRunning) engine.pause();
    time = Math.max(0, Math.min(Fall.timeToGround(params()), numeric));
    renderAll();
  }

  function updateModel() {
    syncLabels();
    if (engine) engine.reset();
    else {
      time = 0;
      trail = [];
      renderAll();
    }
  }

  function bindPair(key, range, number, digits, suffix) {
    const label = $(key + "-value");
    const format = value => valueWithUnit(value, digits, suffix);

    range.addEventListener("input", () => {
      number.value = range.value;
      label.textContent = format(range.value);
      updateModel();
      if (range === controls.g) nodes.gravityPreset.value = "custom";
      else nodes.preset.value = "custom";
    });

    number.addEventListener("input", () => {
      if (number.value.trim() === "") return;
      const parsed = Number(number.value);
      if (!Number.isFinite(parsed)) return;
      const value = Math.max(Number(range.min), Math.min(Number(range.max), parsed));
      range.value = String(value);
      label.textContent = format(value);
      updateModel();
      if (range === controls.g) nodes.gravityPreset.value = "custom";
      else nodes.preset.value = "custom";
    });

    number.addEventListener("change", () => {
      let value = Number(number.value);
      if (!Number.isFinite(value)) value = Number(range.value);
      value = Math.max(Number(range.min), Math.min(Number(range.max), value));
      range.value = String(value);
      number.value = String(value);
      label.textContent = format(value);
      updateModel();
      if (range === controls.g) nodes.gravityPreset.value = "custom";
      else nodes.preset.value = "custom";
    });
  }

  function applyScenario(name) {
    const scenario = scenarios[name];
    if (!scenario) return;
    controls.h.value = String(scenario.h);
    controls.hNumber.value = String(scenario.h);
    controls.u.value = String(scenario.u);
    controls.uNumber.value = String(scenario.u);
    controls.g.value = String(scenario.g);
    controls.gNumber.value = String(scenario.g);
    nodes.gravityPreset.value = Object.keys(gravityPresets).find(key =>
      Math.abs(gravityPresets[key] - scenario.g) < .005
    ) || "custom";
    syncLabels();
    if (engine) engine.reset();
    else {
      time = 0;
      trail = [];
      renderAll();
    }
  }

  function applyGravityPreset(name) {
    const value = gravityPresets[name];
    if (!Number.isFinite(value)) return;
    controls.g.value = String(value);
    controls.gNumber.value = String(value);
    nodes.gravityPreset.value = name;
    syncLabels();
    updateModel();
  }

  function solveHeight() {
    if (nodes.targetHeight.value.trim() === "") {
      nodes.solverResults.textContent = "Enter a finite target height.";
      return;
    }
    const target = Number(nodes.targetHeight.value);
    if (!Number.isFinite(target)) {
      nodes.solverResults.textContent = "Enter a finite target height.";
      return;
    }
    const p = params();
    const result = Fall.timesAtHeight(p, target);
    nodes.solverResults.replaceChildren();
    if (!result.times.length) {
      nodes.solverResults.textContent = "No physical crossing occurs at this height during the flight.";
      return;
    }
    const heading = document.createElement("strong");
    heading.textContent = result.times.length === 1
      ? "One physical crossing:"
      : result.times.length + " physical crossings:";
    nodes.solverResults.appendChild(heading);
    const buttons = document.createElement("div");
    buttons.className = "ff-solver-times";
    result.times.forEach((crossing, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.time = String(crossing);
      button.textContent = "t" + (index + 1) + " = " + fixed(crossing, 4) + " s · View";
      button.addEventListener("click", () => setTime(crossing));
      buttons.appendChild(button);
    });
    nodes.solverResults.appendChild(buttons);
    const note = document.createElement("p");
    note.textContent = "Select a time to move the scene and all three graph cursors to that instant.";
    nodes.solverResults.appendChild(note);
  }

  managers.scene = new CanvasManager($("ff-scene"), {
    maxDpr: 2,
    onResize: () => { if (ready) drawScene(); }
  });
  managers.height = new CanvasManager($("ff-height-graph"), {
    maxDpr: 2,
    onResize: () => { if (ready) drawGraph(managers.height, "height"); }
  });
  managers.velocity = new CanvasManager($("ff-velocity-graph"), {
    maxDpr: 2,
    onResize: () => { if (ready) drawGraph(managers.velocity, "velocity"); }
  });
  managers.acceleration = new CanvasManager($("ff-acceleration-graph"), {
    maxDpr: 2,
    onResize: () => { if (ready) drawGraph(managers.acceleration, "acceleration"); }
  });

  engine = new SimulationEngine({
    maxDelta: .04,
    update: deltaTime => {
      const p = params();
      time = Math.min(Fall.timeToGround(p), time + deltaTime * Number(nodes.rate.value));
      if (!trail.length || time - trail[trail.length - 1].time >= .025) {
        const state = Fall.stateAt(p, time);
        trail.push({ time, height: state.height });
        if (trail.length > 320) trail.shift();
      }
      return time < Fall.timeToGround(p);
    },
    render: renderAll,
    onReset: () => {
      time = 0;
      trail = [];
    },
    onStateChange: state => {
      nodes.play.textContent = state.running ? "Ⅱ Pause" : "▶ Play";
      nodes.play.setAttribute("aria-pressed", state.running ? "true" : "false");
    },
    onError: error => {
      nodes.play.textContent = "▶ Play";
      nodes.phase.textContent = "Simulation error";
      console.error("Free-fall simulation error:", error);
    }
  });

  bindPair("ff-height", controls.h, controls.hNumber, 1, "m");
  bindPair("ff-velocity", controls.u, controls.uNumber, 1, "m/s");
  bindPair("ff-gravity", controls.g, controls.gNumber, 2, "m/s²");

  nodes.preset.addEventListener("change", () => {
    if (nodes.preset.value !== "custom") applyScenario(nodes.preset.value);
  });
  nodes.gravityPreset.addEventListener("change", () => {
    if (nodes.gravityPreset.value !== "custom") applyGravityPreset(nodes.gravityPreset.value);
  });
  nodes.play.addEventListener("click", () => {
    if (!started) return;
    if (engine.isRunning) {
      engine.pause();
      return;
    }
    if (time >= Fall.timeToGround(params()) - 1e-8) engine.reset();
    engine.resume();
  });
  nodes.reset.addEventListener("click", () => engine.reset());
  nodes.stepBack.addEventListener("click", () => setTime(time - .1));
  nodes.stepForward.addEventListener("click", () => setTime(time + .1));
  nodes.scrubber.addEventListener("input", () => setTime(nodes.scrubber.value));
  nodes.showArea.addEventListener("change", renderAll);
  nodes.solve.addEventListener("click", solveHeight);
  nodes.targetHeight.addEventListener("keydown", event => {
    if (event.key === "Enter") solveHeight();
  });

  nodes.start.addEventListener("click", () => {
    if (started) return;
    started = true;
    nodes.play.disabled = false;
    nodes.overlay.hidden = true;
    engine.start();
  });

  syncLabels();
  nodes.scrubber.max = String(Fall.timeToGround(params()));
  ready = true;
  engine.reset();
  renderAll();

  window.VSHFreeFall = Object.freeze({
    ready: true,
    getState: () => {
      const p = params();
      return Object.assign({
        params: p,
        flightTime: Fall.timeToGround(p),
        apexTime: Fall.apexTime(p),
        maximumHeight: Fall.maximumHeight(p),
        impactSpeed: Fall.impactSpeed(p),
        impactVelocity: Fall.impactVelocity(p),
        time
      }, currentState());
    },
    setTime,
    setParams: next => {
      if (!next || typeof next !== "object") throw new TypeError("Parameters must be an object.");
      const current = params();
      const normalized = Fall.normalize({
        h: next.h === undefined ? current.h : next.h,
        u: next.u === undefined ? current.u : next.u,
        g: next.g === undefined ? current.g : next.g
      });
      Object.entries(normalized).forEach(([key, value]) => {
        const range = controls[key];
        const number = controls[key + "Number"];
        const clamped = Math.max(Number(range.min), Math.min(Number(range.max), value));
        range.value = String(clamped);
        number.value = String(clamped);
      });
      syncLabels();
      nodes.preset.value = "custom";
      nodes.gravityPreset.value = "custom";
      engine.reset();
    },
    solve: height => Fall.timesAtHeight(params(), height),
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
