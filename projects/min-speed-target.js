(function () {
  "use strict";

  const $ = function (id) { return document.getElementById(id); };
  const Model = window.TargetMotionModel;
  const canvas = $("target-canvas");
  const canvasManager = new CanvasManager(canvas, {
    maxDpr: 2,
    onResize: function () { if (engine) engine.renderNow(); }
  });
  const ctx = canvasManager.context;

  let engine = null;
  let state = null;
  let elapsedTime = 0;
  let playbackRate = 1;
  let selectedIndex = 0;
  let chartMode = "trajectory";

  const controls = {
    xRange: $("target-x-range"),
    xNumber: $("target-x-number"),
    yRange: $("target-y-range"),
    yNumber: $("target-y-number"),
    gravityRange: $("gravity-range"),
    gravityNumber: $("gravity-number"),
    gravityPreset: $("gravity-preset"),
    speedRange: $("launch-speed-range"),
    speedNumber: $("launch-speed-number"),
    angleChoice: $("angle-choice"),
    showBoth: $("show-both"),
    playbackRate: $("playback-rate"),
    timeRange: $("time-range")
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function number(value, digits) {
    if (!Number.isFinite(value)) return "—";
    return value.toFixed(digits);
  }

  function signed(value, digits) {
    if (!Number.isFinite(value)) return "—";
    return (value > 0 ? "+" : "") + value.toFixed(digits);
  }

  function formatTime(value) {
    return Number.isFinite(value) ? value.toFixed(2) + " s" : "—";
  }

  function formatSpeed(value) {
    return Number.isFinite(value) ? value.toFixed(3) + " m/s" : "—";
  }

  function bindRangeNumber(range, field, callback) {
    function commitFromRange() {
      field.value = range.value;
      callback();
    }
    function commitFromNumber() {
      if (field.value.trim() === "") return;
      const parsed = Number(field.value);
      if (!Number.isFinite(parsed)) return;
      range.value = String(clamp(parsed, Number(range.min), Number(range.max)));
      field.value = range.value;
      callback();
    }
    range.addEventListener("input", commitFromRange);
    field.addEventListener("input", commitFromNumber);
    field.addEventListener("change", function () {
      if (field.value.trim() === "" || !Number.isFinite(Number(field.value))) {
        field.value = range.value;
        return;
      }
      commitFromNumber();
    });
  }

  function readParameters() {
    return {
      x: Number(controls.xRange.value),
      y: Number(controls.yRange.value),
      g: Number(controls.gravityRange.value),
      speed: Number(controls.speedRange.value)
    };
  }

  function selectedSolution() {
    if (!state || !state.solved || !state.solved.angles.length) return null;
    return state.solved.angles[selectedIndex] || state.solved.angles[0];
  }

  function animationSolution() {
    return selectedSolution();
  }

  function setGravity(value, preset) {
    const clean = clamp(value, Number(controls.gravityRange.min), Number(controls.gravityRange.max));
    controls.gravityRange.value = String(clean);
    controls.gravityNumber.value = controls.gravityRange.value;
    controls.gravityPreset.value = preset || "custom";
    $("gravity-label").textContent = Number(controls.gravityRange.value).toFixed(2) + " m/s²";
    recompute();
  }

  function setSpeed(value) {
    const clean = clamp(value, Number(controls.speedRange.min), Number(controls.speedRange.max));
    controls.speedRange.value = String(clean);
    controls.speedNumber.value = controls.speedRange.value;
    $("launch-speed-label").textContent = Number(controls.speedRange.value).toFixed(3) + " m/s";
    recompute();
  }

  function updateControlLabels() {
    const x = Number(controls.xRange.value);
    const y = Number(controls.yRange.value);
    const g = Number(controls.gravityRange.value);
    const speed = Number(controls.speedRange.value);
    $("target-x-label").textContent = x.toFixed(1) + " m";
    $("target-y-label").textContent = signed(y, 1) + " m";
    $("gravity-label").textContent = g.toFixed(2) + " m/s²";
    $("launch-speed-label").textContent = speed.toFixed(3) + " m/s";
  }

  function updateGravityPresetFromManual() {
    if (controls.gravityPreset.value !== "custom") controls.gravityPreset.value = "custom";
  }

  function setStatus(kind, title, description, icon) {
    const banner = $("target-status");
    banner.classList.remove("status-neutral", "status-reachable", "status-minimum", "status-unreachable");
    banner.classList.add(kind);
    $("status-title").textContent = title;
    $("status-description").textContent = description;
    $("status-icon").textContent = icon;
    $("simulation-state").innerHTML = "<i></i> " +
      (kind === "status-unreachable" ? "Out of reach" :
        kind === "status-minimum" ? "Minimum solution" :
          kind === "status-reachable" ? "Reachable" : "Ready");
  }

  function updateAngleSelector() {
    const count = state.solved.solutionCount;
    const highOption = controls.angleChoice.querySelector('option[value="high"]');
    highOption.disabled = count < 2;
    controls.angleChoice.disabled = count < 2;
    if (count < 2) {
      selectedIndex = 0;
      controls.angleChoice.value = "low";
    } else {
      selectedIndex = controls.angleChoice.value === "high" ? 1 : 0;
    }
  }

  function updateStatus() {
    const p = state.parameters;
    const min = state.minimum;
    const solved = state.solved;
    const gap = min.speed - p.speed;

    if (!solved.reachable) {
      setStatus(
        "status-unreachable",
        "Current launch speed is too low",
        "Increase the launch speed by at least " + Math.max(0, gap).toFixed(3) +
          " m/s to reach this target. The green curve shows the minimum-speed path.",
        "!"
      );
    } else if (solved.status === "minimum") {
      setStatus(
        "status-minimum",
        "At the theoretical minimum speed",
        "The discriminant is zero: the two angle roots merge into one limiting trajectory.",
        "◎"
      );
    } else if (solved.solutionCount === 2) {
      setStatus(
        "status-reachable",
        "Target is reachable with two launch angles",
        "Both a shallow and a steep forward-launch trajectory pass through the same target point.",
        "✓"
      );
    } else {
      setStatus(
        "status-reachable",
        "Target is reachable with one physical launch angle",
        "Only one non-negative forward-launch angle remains valid for these target and speed settings.",
        "✓"
      );
    }
  }

  function updateAngleCards() {
    const solutions = state.solved.angles;
    const lowCard = $("low-angle-card");
    const highCard = $("high-angle-card");
    const low = solutions[0];
    const high = solutions[1];

    $("low-angle-value").textContent = low ? number(low.angleDeg, 2) + "°" : "—";
    $("low-angle-time").textContent = low ? "Target time · " + formatTime(low.flightTime) : "No physical solution";
    $("high-angle-value").textContent = high ? number(high.angleDeg, 2) + "°" : "—";
    $("high-angle-time").textContent = high ? "Target time · " + formatTime(high.flightTime) : "No second physical angle";
    lowCard.classList.toggle("is-unavailable", !low);
    highCard.classList.toggle("is-unavailable", !high);
    $("solution-count").textContent = state.solved.solutionCount +
      (state.solved.solutionCount === 1 ? " solution" : " solutions");

    if (state.solved.status === "minimum") {
      $("angle-explanation").textContent =
        "At u = uₘᵢₙ, the discriminant is zero. The low- and high-angle roots coincide at θₒₚₜ.";
    } else if (state.solved.solutionCount === 2) {
      $("angle-explanation").textContent =
        "Both positive roots are physical. Choose which path to animate, or keep comparison enabled to display both.";
    } else if (state.solved.solutionCount === 1) {
      $("angle-explanation").textContent =
        "One positive launch angle reaches the target. A second algebraic root is non-physical because it would require a negative launch angle.";
    } else {
      $("angle-explanation").textContent =
        "No real forward-launch angle reaches this target at the selected speed. Raise the speed to the analytical minimum.";
    }
  }

  function updateMetrics() {
    const p = state.parameters;
    const min = state.minimum;
    const solution = selectedSolution();
    $("minimum-speed-value").textContent = formatSpeed(min.speed);
    $("optimal-angle-value").textContent = number(min.angleDeg, 2) + "°";
    $("current-angle-value").textContent = solution ? number(solution.angleDeg, 2) + "°" : "—";
    $("target-time-value").textContent = solution ? formatTime(solution.flightTime) : "—";
    $("target-distance-value").textContent = number(min.distance, 2) + " m";
    $("target-speed-value").textContent = solution ? formatSpeed(solution.targetVelocity.speed) : "—";
    $("play-btn").disabled = !solution;
    controls.timeRange.disabled = !solution;
    $("step-back-btn").disabled = !solution;
    $("step-forward-btn").disabled = !solution;
    $("timeline-end").textContent = solution ? "Target · " + formatTime(solution.flightTime) : "Target · — s";
    updateAngleCards();
    updateDerivation();
    updateTimeline();
  }

  function updateDerivation() {
    const p = state.parameters;
    const min = state.minimum;
    const A = (p.g * p.x * p.x) / (2 * p.speed * p.speed);
    const discriminant = p.x * p.x - 4 * A * (A + p.y);
    $("step-distance").textContent = "r = " + number(min.distance, 3) + " m";
    $("step-minimum").textContent = "uₘᵢₙ = " + number(min.speed, 3) + " m/s";
    $("step-angle").textContent = "θₒₚₜ = " + number(min.angleDeg, 3) + "°";
    if (discriminant < -1e-9) {
      $("step-discriminant").textContent = "Δ = " + number(discriminant, 2) + " < 0";
    } else if (Math.abs(discriminant) < 1e-7) {
      $("step-discriminant").textContent = "Δ ≈ 0 · one repeated root";
    } else {
      $("step-discriminant").textContent = "Δ = " + number(discriminant, 2) + " · " +
        state.solved.solutionCount + " physical angle(s)";
    }
  }

  function updateTimeline() {
    const solution = selectedSolution();
    if (!solution) {
      controls.timeRange.value = "0";
      $("time-readout").textContent = "No current-speed trajectory";
      return;
    }
    const ratio = solution.flightTime > 0 ? elapsedTime / solution.flightTime : 0;
    controls.timeRange.value = String(Math.round(clamp(ratio, 0, 1) * 1000));
    $("time-readout").textContent = number(elapsedTime, 2) + " s / " + number(solution.flightTime, 2) + " s";
  }

  function updateCanvasLabels() {
    if (chartMode === "trajectory") {
      $("canvas-title").textContent = "Target trajectory";
      $("canvas-subtitle").textContent = "Equal spatial scale · x and y in metres";
      $("trajectory-legend").hidden = false;
    } else if (chartMode === "height-time") {
      $("canvas-title").textContent = "Vertical position vs time";
      $("canvas-subtitle").textContent = "Height is measured relative to the launch point";
      $("trajectory-legend").hidden = true;
    } else {
      $("canvas-title").textContent = "Velocity components vs time";
      $("canvas-subtitle").textContent = "Horizontal velocity is constant · vertical velocity changes by gravity";
      $("trajectory-legend").hidden = true;
    }
  }

  function recompute() {
    updateControlLabels();
    const p = readParameters();
    const minimum = Model.minimumSpeed(p.x, p.y, p.g);
    const solved = Model.solve(p.x, p.y, p.speed, p.g);
    const minimumSolved = Model.solve(p.x, p.y, minimum.speed, p.g);
    state = {
      parameters: p,
      minimum,
      solved,
      minimumSolution: minimumSolved.angles[0] || null
    };
    updateAngleSelector();
    updateStatus();
    if (engine) engine.reset();
    updateMetrics();
    draw();
  }

  function niceStep(span, targetCount) {
    const rough = span / Math.max(1, targetCount);
    const power = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1e-12))));
    const normalized = rough / power;
    const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return factor * power;
  }

  function tickValues(min, max, targetCount) {
    const step = niceStep(max - min, targetCount || 5);
    const first = Math.ceil(min / step) * step;
    const values = [];
    for (let value = first, guard = 0; value <= max + step * 1e-8 && guard < 100; value += step, guard++) {
      values.push(Math.abs(value) < step * 1e-9 ? 0 : value);
    }
    return { values, step };
  }

  function drawBase(width, height, margins) {
    ctx.clearRect(0, 0, width, height);
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#0b1729");
    gradient.addColorStop(1, "#080f1d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    const plot = {
      x: margins.left,
      y: margins.top,
      width: Math.max(1, width - margins.left - margins.right),
      height: Math.max(1, height - margins.top - margins.bottom)
    };
    ctx.fillStyle = "rgba(5, 11, 21, .32)";
    ctx.fillRect(plot.x, plot.y, plot.width, plot.height);
    return plot;
  }

  function drawGrid(plot, xMin, xMax, yMin, yMax, xLabel, yLabel, equalScale) {
    let mapX;
    let mapY;
    if (equalScale) {
      const unitsPerPixel = Math.min(plot.width / (xMax - xMin), plot.height / (yMax - yMin));
      const contentWidth = (xMax - xMin) * unitsPerPixel;
      const contentHeight = (yMax - yMin) * unitsPerPixel;
      const left = plot.x + (plot.width - contentWidth) / 2;
      const top = plot.y + (plot.height - contentHeight) / 2;
      mapX = function (x) { return left + (x - xMin) * unitsPerPixel; };
      mapY = function (y) { return top + (yMax - y) * unitsPerPixel; };
    } else {
      mapX = function (x) { return plot.x + (x - xMin) / (xMax - xMin) * plot.width; };
      mapY = function (y) { return plot.y + (yMax - y) / (yMax - yMin) * plot.height; };
    }

    const xTicks = tickValues(xMin, xMax, 6).values;
    const yTicks = tickValues(yMin, yMax, 5).values;
    ctx.save();
    ctx.font = "10px ui-sans-serif, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    xTicks.forEach(value => {
      const px = mapX(value);
      ctx.strokeStyle = "rgba(140, 168, 208, .12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, plot.y);
      ctx.lineTo(px, plot.y + plot.height);
      ctx.stroke();
      ctx.fillStyle = "#8095b4";
      ctx.textAlign = "center";
      ctx.fillText(number(value, Math.abs(value) < 10 ? 1 : 0), px, plot.y + plot.height + 17);
    });
    yTicks.forEach(value => {
      const py = mapY(value);
      ctx.strokeStyle = Math.abs(value) < 1e-9 ? "rgba(181, 204, 235, .45)" : "rgba(140, 168, 208, .12)";
      ctx.lineWidth = Math.abs(value) < 1e-9 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(plot.x, py);
      ctx.lineTo(plot.x + plot.width, py);
      ctx.stroke();
      ctx.fillStyle = "#8095b4";
      ctx.textAlign = "right";
      ctx.fillText(number(value, Math.abs(value) < 10 ? 1 : 0), plot.x - 9, py);
    });
    ctx.strokeStyle = "rgba(160, 190, 229, .35)";
    ctx.strokeRect(plot.x, plot.y, plot.width, plot.height);
    ctx.fillStyle = "#a6b9d5";
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(xLabel, plot.x + plot.width, plot.y + plot.height + 36);
    ctx.save();
    ctx.translate(14, plot.y + plot.height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();
    ctx.restore();
    return { mapX, mapY };
  }

  function drawPath(points, mapper, color, width, dashed) {
    if (!points || points.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(mapper.plot.x, mapper.plot.y, mapper.plot.width, mapper.plot.height);
    ctx.clip();
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = mapper.mapX(point.x);
      const y = mapper.mapY(point.y);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(dashed ? [7, 6] : []);
    ctx.shadowColor = color;
    ctx.shadowBlur = dashed ? 3 : 8;
    ctx.stroke();
    ctx.restore();
  }

  function drawTrajectoryView(width, height) {
    const p = state.parameters;
    const minimum = state.minimumSolution;
    const solutions = state.solved.angles;
    const current = selectedSolution();
    const displayed = controls.showBoth.checked && solutions.length > 1
      ? solutions
      : (current ? [current] : []);
    const apexValues = [state.minimum.apexHeight].concat(displayed.map(item => item.apexHeight));
    const yTop = Math.max(0, p.y, ...apexValues);
    const yBottom = Math.min(0, p.y);
    const yPad = Math.max(5, (yTop - yBottom) * 0.13);
    const xMax = Math.max(12, p.x * 1.13);
    const yMax = yTop + yPad;
    const yMin = yBottom - yPad;
    const margins = { left: width < 480 ? 46 : 58, right: 20, top: 24, bottom: 46 };
    const plot = drawBase(width, height, margins);
    const axes = drawGrid(plot, 0, xMax, yMin, yMax, "x (m)", "y (m)", true);
    const mapper = { mapX: axes.mapX, mapY: axes.mapY, plot };

    if (minimum) {
      drawPath(Model.trajectory(minimum, 150), mapper, "#77edb5", 2.2, true);
    }
    const pathColors = ["#64e7ff", "#b5a0ff"];
    displayed.forEach((solution, index) => {
      drawPath(Model.trajectory(solution, 180), mapper, pathColors[solutions.indexOf(solution)] || pathColors[index], 2.6, false);
    });

    // Target guide and launch/target markers.
    const targetX = axes.mapX(p.x);
    const targetY = axes.mapY(p.y);
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = "rgba(255,143,164,.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(targetX, plot.y);
    ctx.lineTo(targetX, plot.y + plot.height);
    ctx.moveTo(plot.x, targetY);
    ctx.lineTo(plot.x + plot.width, targetY);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#ff8fa4";
    ctx.beginPath();
    ctx.arc(targetX, targetY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,143,164,.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(targetX, targetY, 12, 0, Math.PI * 2);
    ctx.stroke();

    const originX = axes.mapX(0);
    const originY = axes.mapY(0);
    ctx.fillStyle = "#77edb5";
    ctx.beginPath();
    ctx.arc(originX, originY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#a9bbd4";
    ctx.font = "10px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Launch (0, 0)", originX + 8, originY - 10);
    ctx.fillStyle = "#ffb5c3";
    ctx.fillText("Target (" + number(p.x, 1) + ", " + number(p.y, 1) + ")", targetX + 10, targetY - 12);

    if (current) {
      const point = Model.sampleAt(current, elapsedTime);
      const ballX = axes.mapX(point.x);
      const ballY = axes.mapY(point.y);
      ctx.save();
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#f7fbff";
      ctx.beginPath();
      ctx.arc(ballX, ballY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "#64e7ff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ballX, ballY, 9.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!state.solved.reachable) {
      showCanvasMessage("Current speed is below minimum. Increase the speed or use the minimum-speed solution.");
    } else {
      hideCanvasMessage();
    }
    $("scaleLabel") && ($("scaleLabel").textContent = " ");
  }

  function drawGraphView(width, height, mode) {
    const p = state.parameters;
    const solution = selectedSolution() || state.minimumSolution;
    if (!solution) return;

    const margin = { left: width < 480 ? 52 : 64, right: 22, top: 24, bottom: 48 };
    let xMin = 0;
    let xMax = Math.max(solution.flightTime, 0.001);
    let yMin;
    let yMax;
    const series = [];
    const count = 160;

    if (mode === "height-time") {
      yMin = Math.min(0, p.y) - Math.max(3, Math.abs(p.y) * .12);
      yMax = Math.max(solution.apexHeight, p.y, 0) + Math.max(4, solution.apexHeight * .12);
      const points = [];
      for (let i = 0; i <= count; i++) {
        const sample = Model.sampleAt(solution, solution.flightTime * i / count);
        points.push({ x: sample.t, y: sample.y });
      }
      series.push({ name: "Height", color: "#64e7ff", points });
    } else {
      const vx = solution.speed * Math.cos(solution.angle);
      const vyAtStart = solution.speed * Math.sin(solution.angle);
      const vyAtTarget = solution.targetVelocity.y;
      yMin = Math.min(0, vyAtTarget) - Math.max(2, Math.abs(vyAtTarget) * .15);
      yMax = Math.max(vx, vyAtStart, 0) + Math.max(2, Math.max(vx, vyAtStart) * .12);
      series.push({
        name: "vₓ",
        color: "#64e7ff",
        points: [{ x: 0, y: vx }, { x: xMax, y: vx }]
      });
      const verticalPoints = [];
      for (let i = 0; i <= count; i++) {
        const time = solution.flightTime * i / count;
        verticalPoints.push({ x: time, y: vyAtStart - p.g * time });
      }
      series.push({ name: "vᵧ", color: "#b5a0ff", points: verticalPoints });
    }

    const plot = drawBase(width, height, margin);
    const axes = drawGrid(
      plot, xMin, xMax, yMin, yMax,
      "time (s)", mode === "height-time" ? "y (m)" : "velocity (m/s)", false
    );
    series.forEach(item => drawPath(item.points, { mapX: axes.mapX, mapY: axes.mapY, plot }, item.color, 2.5, false));

    const sample = Model.sampleAt(solution, elapsedTime);
    const markerValue = mode === "height-time" ? sample.y : sample.vy;
    const markerX = axes.mapX(elapsedTime);
    const markerY = axes.mapY(markerValue);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(markerX, markerY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#64e7ff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(markerX, markerY, 9, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.font = "10px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "right";
    let legendY = plot.y + 13;
    series.forEach(item => {
      ctx.fillStyle = item.color;
      ctx.fillRect(plot.x + plot.width - 100, legendY - 6, 9, 3);
      ctx.fillText(item.name, plot.x + plot.width - 85, legendY);
      legendY += 15;
    });
    ctx.restore();

    if (!state.solved.reachable) {
      showCanvasMessage("Showing the minimum-speed reference graph. The selected manual speed cannot reach the target.");
    } else {
      hideCanvasMessage();
    }
  }

  function draw() {
    if (!state || !canvasManager.width || !canvasManager.height) return;
    const width = canvasManager.width;
    const height = canvasManager.height;
    updateCanvasLabels();
    if (chartMode === "trajectory") drawTrajectoryView(width, height);
    else drawGraphView(width, height, chartMode);
    updateTimeline();
  }

  function showCanvasMessage(message) {
    const node = $("canvas-message");
    node.textContent = message;
    node.hidden = false;
  }

  function hideCanvasMessage() {
    $("canvas-message").hidden = true;
  }

  function setChartMode(mode) {
    chartMode = mode;
    document.querySelectorAll("[data-chart-mode]").forEach(button => {
      const active = button.dataset.chartMode === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    draw();
  }

  function stepTime(amount) {
    const solution = selectedSolution();
    if (!solution) return;
    engine.pause();
    elapsedTime = clamp(elapsedTime + amount, 0, solution.flightTime);
    engine.renderNow();
  }

  function playPause() {
    const solution = selectedSolution();
    if (!solution) return;
    if (engine.isRunning) {
      engine.pause();
      return;
    }
    if (elapsedTime >= solution.flightTime - 1e-8) elapsedTime = 0;
    engine.resume();
  }

  function useMinimumSpeed() {
    const minimum = state.minimum.speed;
    // Round upward to the slider precision so this action never lands just below u_min.
    const safeSpeed = Math.ceil((minimum - 1e-10) * 1000) / 1000;
    controls.angleChoice.value = "low";
    controls.showBoth.checked = true;
    setSpeed(safeSpeed);
  }

  function setupEvents() {
    bindRangeNumber(controls.xRange, controls.xNumber, recompute);
    bindRangeNumber(controls.yRange, controls.yNumber, recompute);
    bindRangeNumber(controls.gravityRange, controls.gravityNumber, function () {
      updateGravityPresetFromManual();
      recompute();
    });
    bindRangeNumber(controls.speedRange, controls.speedNumber, recompute);

    controls.gravityPreset.addEventListener("change", function () {
      const presets = { earth: 9.81, moon: 1.62, mars: 3.71, jupiter: 24.79 };
      const value = presets[controls.gravityPreset.value];
      if (Number.isFinite(value)) setGravity(value, controls.gravityPreset.value);
    });

    controls.angleChoice.addEventListener("change", function () {
      selectedIndex = controls.angleChoice.value === "high" ? 1 : 0;
      if (engine) engine.reset();
      updateMetrics();
      draw();
    });

    controls.showBoth.addEventListener("change", draw);
    controls.playbackRate.addEventListener("change", function () {
      playbackRate = Number(controls.playbackRate.value) || 1;
    });
    controls.timeRange.addEventListener("input", function () {
      const solution = selectedSolution();
      if (!solution) return;
      engine.pause();
      elapsedTime = solution.flightTime * Number(controls.timeRange.value) / 1000;
      engine.renderNow();
    });

    $("use-minimum-btn").addEventListener("click", useMinimumSpeed);
    $("play-btn").addEventListener("click", playPause);
    $("reset-btn").addEventListener("click", function () { engine.reset(); });
    $("step-back-btn").addEventListener("click", function () { stepTime(-0.1); });
    $("step-forward-btn").addEventListener("click", function () { stepTime(0.1); });
    document.querySelectorAll("[data-chart-mode]").forEach(button => {
      button.addEventListener("click", function () { setChartMode(button.dataset.chartMode); });
    });

    document.addEventListener("keydown", function (event) {
      const target = event.target;
      const isTyping = target && (
        target.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
      );
      if (isTyping || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === " " && target && target.tagName === "BUTTON") return;
      if (event.code === "Space") {
        event.preventDefault();
        playPause();
      } else if (event.key.toLowerCase() === "r") {
        engine.reset();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepTime(-0.1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepTime(0.1);
      }
    });
    window.addEventListener("pagehide", function () {
      engine.destroy();
      canvasManager.destroy();
    }, { once: true });
  }

  engine = new SimulationEngine({
    maxDelta: 0.05,
    update: function (dt) {
      const solution = animationSolution();
      if (!solution) return false;
      elapsedTime += dt * playbackRate;
      if (elapsedTime >= solution.flightTime) {
        elapsedTime = solution.flightTime;
        return false;
      }
      return true;
    },
    render: draw,
    onReset: function () { elapsedTime = 0; },
    onStateChange: function (value) {
      $("play-btn").textContent = value.running ? "Pause" : "Play";
      if (!value.running && selectedSolution() && elapsedTime >= selectedSolution().flightTime - 1e-8) {
        $("simulation-state").innerHTML = "<i></i> Target reached";
      }
    },
    onError: function (error) {
      setStatus("status-unreachable", "Simulation paused safely", error.message || "The simulation encountered an unexpected condition.", "!");
    }
  });

  function exposeTestState() {
    window.VSHMinSpeedTarget = {
      ready: true,
      getState: function () {
        const solution = selectedSolution();
        return {
          x: state.parameters.x,
          y: state.parameters.y,
          gravity: state.parameters.g,
          speed: state.parameters.speed,
          minimumSpeed: state.minimum.speed,
          reachable: state.solved.reachable,
          solutionCount: state.solved.solutionCount,
          anglesDeg: state.solved.angles.map(item => item.angleDeg),
          selectedAngleDeg: solution ? solution.angleDeg : null,
          elapsedTime: elapsedTime,
          chartMode: chartMode
        };
      }
    };
  }

  setupEvents();
  recompute();
  exposeTestState();
  $("play-btn").textContent = "Play";
})();
