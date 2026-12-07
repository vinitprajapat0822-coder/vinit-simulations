import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const THREE_VERSION = "0.187.0";
const AU_TO_SCENE = 14;
const PLANETS = [
  { id: "mercury", name: "Mercury", color: 0xa8a39d, radius: 0.72, orbitAU: 0.3871, inclination: 7.005, spin: 0.22 },
  { id: "venus", name: "Venus", color: 0xd8b17b, radius: 1.12, orbitAU: 0.7233, inclination: 3.3946, spin: 0.12 },
  { id: "earth", name: "Earth", color: 0x347fca, radius: 1.2, orbitAU: 1.0, inclination: 0, spin: 1.0 },
  { id: "mars", name: "Mars", color: 0xc86f52, radius: 0.9, orbitAU: 1.5237, inclination: 1.85, spin: 0.97 },
  { id: "jupiter", name: "Jupiter", color: 0xd5b08b, radius: 4.0, orbitAU: 5.2028, inclination: 1.303, spin: 2.4 },
  { id: "saturn", name: "Saturn", color: 0xd4c49b, radius: 3.3, orbitAU: 9.5388, inclination: 2.485, spin: 2.1 }
];

const canvasHost = document.getElementById("scene-root");
const statusNode = document.getElementById("engine-status");
const daysNode = document.getElementById("sim-days");
const forceNode = document.getElementById("earth-force");
const velocityNode = document.getElementById("earth-velocity");
const scaleInput = document.getElementById("time-scale");
const scaleValue = document.getElementById("time-scale-value");
const orbitToggle = document.getElementById("toggle-orbits");
const pauseButton = document.getElementById("pause-simulation");
const resetButton = document.getElementById("reset-simulation");
const workerStatus = document.getElementById("worker-status");
const webglDiagnostic = document.getElementById("diagnostic-webgl");
const rendererDiagnostic = document.getElementById("diagnostic-renderer");
const fpsDiagnostic = document.getElementById("diagnostic-fps");
const drawCallsDiagnostic = document.getElementById("diagnostic-draw-calls");

let renderer;
let scene;
let camera;
let controls;
let animationFrame = 0;
let fallbackAnimationFrame = 0;
let diagnosticFrameCount = 0;
let diagnosticWindowStart = 0;
let resizeObserver = null;
let worker = null;
let fallbackCanvas = null;
let fallbackContext = null;
let fallbackWidth = 0;
let fallbackHeight = 0;
let fallbackStars = [];
let webglCanvas = null;
let renderMode = "initializing";
let usingWindowResize = false;
let isPaused = false;
let disposed = false;
let lastState = null;
const planetMeshes = new Map();
const planetLabels = new Map();
const orbitLines = [];
const spinMaterials = [];

function setStatus(text, state) {
  statusNode.textContent = text;
  statusNode.dataset.state = state || "neutral";
}

function updateRendererDiagnostics() {
  if (webglDiagnostic) {
    webglDiagnostic.textContent = renderMode === "webgl"
      ? "Active (WebGL 2)"
      : renderMode === "2d"
        ? "Fallback (2D Canvas)"
        : "Detecting…";
  }
  if (rendererDiagnostic) {
    rendererDiagnostic.textContent = renderer
      ? "Three.js v" + THREE_VERSION
      : "N/A";
  }
  if (drawCallsDiagnostic) {
    drawCallsDiagnostic.textContent = renderer && renderer.info
      ? String(renderer.info.render.calls)
      : renderMode === "2d"
        ? "N/A (2D)"
        : "—";
  }
}

function recordDiagnosticFrame(timestamp) {
  if (!diagnosticWindowStart) diagnosticWindowStart = timestamp;
  diagnosticFrameCount += 1;
  const elapsed = timestamp - diagnosticWindowStart;
  if (elapsed >= 500) {
    const fps = Math.round((diagnosticFrameCount * 1000) / Math.max(1, elapsed));
    if (fpsDiagnostic) fpsDiagnostic.textContent = String(fps);
    diagnosticFrameCount = 0;
    diagnosticWindowStart = timestamp;
  }
  if (drawCallsDiagnostic) {
    drawCallsDiagnostic.textContent = renderer && renderer.info
      ? String(renderer.info.render.calls)
      : renderMode === "2d"
        ? "N/A (2D)"
        : "—";
  }
}

function formatForce(value) {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return value.toExponential(3) + " N";
}

function makeGlowTexture() {
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const context = glowCanvas.getContext("2d");
  const gradient = context.createRadialGradient(128, 128, 4, 128, 128, 126);
  gradient.addColorStop(0, "rgba(255,250,220,0.9)");
  gradient.addColorStop(0.13, "rgba(255,181,89,0.55)");
  gradient.addColorStop(0.38, "rgba(255,125,50,0.2)");
  gradient.addColorStop(1, "rgba(255,93,24,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(glowCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeLabelTexture(name) {
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const context = labelCanvas.getContext("2d");
  context.clearRect(0, 0, 256, 64);
  context.font = "600 26px Inter, system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.shadowColor = "rgba(70,160,255,.65)";
  context.shadowBlur = 10;
  context.fillStyle = "#eaf4ff";
  context.fillText(name, 128, 32);
  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createStarfield() {
  const count = 4200;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const radius = 220 + Math.random() * 580;
    const theta = Math.random() * Math.PI * 2;
    const vertical = Math.random() * 2 - 1;
    const horizontal = Math.sqrt(1 - vertical * vertical);
    positions[i * 3] = Math.cos(theta) * horizontal * radius;
    positions[i * 3 + 1] = vertical * radius;
    positions[i * 3 + 2] = Math.sin(theta) * horizontal * radius;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xd9e9ff,
    size: 0.8,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.84,
    depthWrite: false
  });
  const stars = new THREE.Points(geometry, material);
  stars.name = "Deep-space starfield";
  scene.add(stars);
}

function createSun() {
  const sunGroup = new THREE.Group();
  sunGroup.name = "Sun";

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(5.4, 64, 48),
    new THREE.MeshBasicMaterial({ color: 0xffb34d, toneMapped: false })
  );
  core.name = "Solar photosphere";
  sunGroup.add(core);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(),
    color: 0xffbb72,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  }));
  glow.scale.set(34, 34, 1);
  glow.name = "Solar corona glow";
  sunGroup.add(glow);

  const corona = new THREE.Mesh(
    new THREE.SphereGeometry(5.65, 48, 36),
    new THREE.MeshBasicMaterial({
      color: 0xffd18a,
      transparent: true,
      opacity: 0.12,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sunGroup.add(corona);

  scene.add(sunGroup);
  scene.add(new THREE.PointLight(0xffd29b, 2500, 0, 1.35));
}

function makeOrbitLine(planet) {
  const points = [];
  const inclination = planet.inclination * Math.PI / 180;
  const radius = planet.orbitAU * AU_TO_SCENE;
  const steps = 384;

  for (let i = 0; i < steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    points.push(new THREE.Vector3(
      Math.cos(angle) * radius,
      Math.sin(angle) * Math.sin(inclination) * radius,
      Math.sin(angle) * Math.cos(inclination) * radius
    ));
  }

  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color: 0x4777a8,
    transparent: true,
    opacity: 0.37,
    depthWrite: false
  });
  const line = new THREE.LineLoop(geometry, material);
  line.name = planet.name + " orbital path";
  orbitLines.push(line);
  scene.add(line);
}

function createPlanet(planet) {
  const geometry = new THREE.SphereGeometry(planet.radius, 48, 32);
  const material = new THREE.MeshStandardMaterial({
    color: planet.color,
    roughness: 0.78,
    metalness: 0.02
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = planet.name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  planetMeshes.set(planet.id, mesh);
  spinMaterials.push({ mesh: mesh, speed: planet.spin });
  scene.add(mesh);

  const labelMaterial = new THREE.SpriteMaterial({
    map: makeLabelTexture(planet.name),
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true
  });
  const label = new THREE.Sprite(labelMaterial);
  label.scale.set(10, 2.5, 1);
  label.position.set(0, planet.radius + 1.5, 0);
  planetLabels.set(planet.id, label);
  mesh.add(label);

  if (planet.id === "saturn") {
    const ringGeometry = new THREE.RingGeometry(planet.radius * 1.42, planet.radius * 2.18, 96);
    const ringMaterial = new THREE.MeshStandardMaterial({
      color: 0xb9a782,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.76,
      roughness: 0.9
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.rotation.z = 0.12;
    ring.name = "Saturn rings";
    mesh.add(ring);
  }
}

function applyPhysicsState(message) {
  if (!message.positions || message.positions.length !== PLANETS.length * 3) return;
  lastState = message;
  PLANETS.forEach(function (planet, index) {
    const offset = index * 3;
    const mesh = planetMeshes.get(planet.id);
    if (!mesh) return;

    mesh.position.set(
      message.positions[offset] * AU_TO_SCENE,
      message.positions[offset + 1] * AU_TO_SCENE,
      message.positions[offset + 2] * AU_TO_SCENE
    );
  });

  daysNode.textContent = Number(message.simulationDays).toFixed(2);
  forceNode.textContent = formatForce(message.solarForceNewtons);
  velocityNode.textContent = Number.isFinite(message.earthVelocityKmS)
    ? message.earthVelocityKmS.toFixed(2) + " km/s"
    : "—";

}

function createWorker() {
  worker = new Worker(new URL("./physics-worker.js", import.meta.url), {
    type: "module",
    name: "vsh-rapier-solar-physics"
  });

  worker.addEventListener("message", function (event) {
    const message = event.data || {};

    if (message.type === "ready") {
      workerStatus.textContent = "RAPIER3D READY · " + message.planets.length + " BODIES";
      workerStatus.dataset.state = "ready";
      if (renderMode === "webgl") setStatus("Rapier physics online", "ready");
      else if (renderMode === "2d") setStatus("Rapier physics online · 2D Canvas fallback", "warning");
      else setStatus("Rapier physics online · renderer unavailable", "warning");
      return;
    }

    if (message.type === "state") {
      applyPhysicsState(message);
      return;
    }

    if (message.type === "paused") {
      setStatus("Simulation paused", "paused");
      return;
    }

    if (message.type === "resumed") {
      setStatus("Physics simulation running", "ready");
      return;
    }

    if (message.type === "error") {
      workerStatus.textContent = "PHYSICS WORKER ERROR";
      workerStatus.dataset.state = "error";
      setStatus(message.message || "Physics worker failed", "error");
      console.error("[VSH Solar System] Physics worker:", message.message);
    }
  });

  worker.addEventListener("error", function (event) {
    workerStatus.textContent = "WORKER FAILED";
    workerStatus.dataset.state = "error";
    setStatus(event.message || "Unable to load the Rapier worker", "error");
  });

  worker.postMessage({ type: "init", timeScale: Number(scaleInput.value) || 1 });
}

function resizeRenderer() {
  if (!canvasHost) return;
  const width = Math.max(1, canvasHost.clientWidth);
  const height = Math.max(1, canvasHost.clientHeight);

  if (renderer && camera) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  if (fallbackCanvas && fallbackContext) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    fallbackWidth = width;
    fallbackHeight = height;
    fallbackCanvas.width = Math.max(1, Math.round(width * ratio));
    fallbackCanvas.height = Math.max(1, Math.round(height * ratio));
    fallbackContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawFallback(lastState);
  }
}

function watchCanvasHost() {
  if (!canvasHost || resizeObserver || usingWindowResize) return;
  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(resizeRenderer);
    resizeObserver.observe(canvasHost);
  } else {
    usingWindowResize = true;
    window.addEventListener("resize", resizeRenderer, { passive: true });
  }
}

function animate() {
  if (disposed || !renderer || !controls || !scene || !camera) return;
  animationFrame = requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);
  spinMaterials.forEach(function (entry) {
    entry.mesh.rotation.y += entry.speed * delta * 0.12;
  });
  controls.update();
  renderer.render(scene, camera);
  recordDiagnosticFrame(performance.now());
}

function animateFallback(timestamp) {
  if (disposed || renderMode !== "2d") return;
  fallbackAnimationFrame = requestAnimationFrame(animateFallback);
  drawFallback(lastState);
  recordDiagnosticFrame(timestamp);
}

const clock = new THREE.Clock();

function detectWebGLSupport() {
  const canvas = document.createElement("canvas");
  const attributes = { alpha: false, antialias: true, powerPreference: "high-performance" };

  try {
    const context = canvas.getContext("webgl2", attributes);
    if (context) return { canvas: canvas, context: context, version: 2 };
  } catch (error) {
    console.warn("[VSH Solar System] WebGL 2 probe failed:", error);
  }

  try {
    const context = canvas.getContext("webgl", attributes) ||
      canvas.getContext("experimental-webgl", attributes);
    if (context) return { canvas: canvas, context: context, version: 1 };
  } catch (error) {
    console.warn("[VSH Solar System] WebGL 1 probe failed:", error);
  }

  return { canvas: null, context: null, version: 0 };
}

function drawFallback(message) {
  if (!fallbackContext || !fallbackWidth || !fallbackHeight) return;

  const context = fallbackContext;
  const width = fallbackWidth;
  const height = fallbackHeight;
  const centerX = width / 2;
  const centerY = height / 2;
  const maxOrbit = Math.max.apply(null, PLANETS.map(function (planet) { return planet.orbitAU; }));
  const scale = Math.max(2, Math.min(width, height) * 0.45 / maxOrbit);

  const background = context.createRadialGradient(
    centerX, centerY, 12, centerX, centerY, Math.max(width, height) * 0.72
  );
  background.addColorStop(0, "#0c1a34");
  background.addColorStop(0.58, "#071022");
  background.addColorStop(1, "#020611");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  context.save();
  fallbackStars.forEach(function (star) {
    context.globalAlpha = star.alpha;
    context.fillStyle = "#d5eaff";
    context.beginPath();
    context.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
    context.fill();
  });
  context.restore();

  const showOrbits = !orbitToggle || orbitToggle.checked;
  if (showOrbits) {
    context.save();
    context.setLineDash([3, 6]);
    context.lineWidth = 1;
    PLANETS.forEach(function (planet, index) {
      const orbitRadius = planet.orbitAU * scale;
      const inclination = planet.inclination * Math.PI / 180;
      context.strokeStyle = index % 2 === 0 ? "rgba(125,190,238,.34)" : "rgba(154,177,216,.22)";
      context.beginPath();
      context.ellipse(
        centerX, centerY, orbitRadius,
        Math.max(2, orbitRadius * Math.max(0.35, Math.cos(inclination))),
        0, 0, Math.PI * 2
      );
      context.stroke();
    });
    context.restore();
  }

  const sunRadius = Math.max(8, Math.min(14, Math.min(width, height) * 0.022));
  const sunGlow = context.createRadialGradient(centerX, centerY, sunRadius * 0.25, centerX, centerY, sunRadius * 4.4);
  sunGlow.addColorStop(0, "rgba(255,228,164,.72)");
  sunGlow.addColorStop(0.28, "rgba(255,176,83,.3)");
  sunGlow.addColorStop(1, "rgba(255,133,54,0)");
  context.fillStyle = sunGlow;
  context.beginPath();
  context.arc(centerX, centerY, sunRadius * 4.4, 0, Math.PI * 2);
  context.fill();

  const sun = context.createRadialGradient(
    centerX - sunRadius * 0.35, centerY - sunRadius * 0.4, 1,
    centerX, centerY, sunRadius
  );
  sun.addColorStop(0, "#fff8d6");
  sun.addColorStop(0.42, "#ffd17a");
  sun.addColorStop(1, "#e87926");
  context.fillStyle = sun;
  context.beginPath();
  context.arc(centerX, centerY, sunRadius, 0, Math.PI * 2);
  context.fill();

  const positions = message && message.positions ? message.positions : null;
  PLANETS.forEach(function (planet, index) {
    const offset = index * 3;
    const fallbackAngle = index * 0.86;
    const rawX = positions ? Number(positions[offset]) : NaN;
    const rawZ = positions ? Number(positions[offset + 2]) : NaN;
    const xAU = Number.isFinite(rawX) ? rawX : planet.orbitAU * Math.cos(fallbackAngle);
    const zAU = Number.isFinite(rawZ) ? rawZ : planet.orbitAU * Math.sin(fallbackAngle);
    const x = centerX + xAU * scale;
    const y = centerY + zAU * scale;
    const radius = Math.max(3, Math.min(7.5, 2.7 + Math.log2(planet.radius + 1) * 1.4));

    context.save();
    context.shadowColor = "#" + planet.color.toString(16).padStart(6, "0");
    context.shadowBlur = 11;
    context.fillStyle = context.shadowColor;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.restore();

    if (planet.id === "saturn") {
      context.save();
      context.strokeStyle = "rgba(224,204,158,.82)";
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(x, y, radius * 1.9, radius * 0.62, -0.18, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }

    if (width >= 430) {
      context.save();
      context.font = "10px Inter,system-ui,sans-serif";
      context.textAlign = "left";
      context.textBaseline = "middle";
      context.fillStyle = "rgba(220,237,255,.88)";
      context.fillText(planet.name, x + radius + 4, y - radius - 2);
      context.restore();
    }
  });

  context.save();
  context.textAlign = "center";
  context.textBaseline = "bottom";
  context.font = "600 9px ui-monospace,monospace";
  context.fillStyle = "rgba(156,193,228,.7)";
  context.fillText("RAPIER PHYSICS · 2D CANVAS FALLBACK", centerX, height - 14);
  context.restore();
}

function activateCanvasFallback(reason) {
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  if (fallbackAnimationFrame) cancelAnimationFrame(fallbackAnimationFrame);
  fallbackAnimationFrame = 0;

  if (controls) controls.dispose();
  controls = null;
  if (renderer) {
    try {
      renderer.renderLists.dispose();
      renderer.dispose();
    } catch (error) {
      console.warn("[VSH Solar System] Renderer cleanup:", error);
    }
    if (renderer.domElement && renderer.domElement.parentNode) {
      renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
  }
  renderer = null;
  scene = null;
  camera = null;
  planetMeshes.clear();
  planetLabels.clear();
  orbitLines.length = 0;
  spinMaterials.length = 0;

  if (fallbackCanvas && fallbackCanvas.parentNode) {
    fallbackCanvas.parentNode.removeChild(fallbackCanvas);
  }
  fallbackCanvas = document.createElement("canvas");
  fallbackCanvas.id = "solar-system-fallback-canvas";
  fallbackCanvas.setAttribute("role", "img");
  fallbackCanvas.setAttribute("aria-label", "Two-dimensional solar system fallback showing planets moving on orbital ellipses");
  fallbackCanvas.style.display = "block";
  fallbackCanvas.style.width = "100%";
  fallbackCanvas.style.height = "100%";
  fallbackCanvas.style.position = "absolute";
  fallbackCanvas.style.inset = "0";
  fallbackCanvas.style.zIndex = "1";
  canvasHost.appendChild(fallbackCanvas);

  fallbackContext = fallbackCanvas.getContext("2d", { alpha: false });
  if (!fallbackContext) {
    renderMode = "unavailable";
    setStatus("2D Canvas fallback is unavailable", "error");
    return;
  }

  renderMode = "2d";
  fallbackStars = Array.from({ length: 150 }, function () {
    return {
      x: Math.random(),
      y: Math.random(),
      radius: 0.35 + Math.random() * 0.9,
      alpha: 0.18 + Math.random() * 0.5
    };
  });

  watchCanvasHost();
  resizeRenderer();
  updateRendererDiagnostics();
  setStatus("2D Canvas fallback · " + reason, "warning");
  fallbackAnimationFrame = requestAnimationFrame(animateFallback);
}

function initializeScene() {
  const support = detectWebGLSupport();
  if (!support.context) {
    activateCanvasFallback("WebGL 2 and WebGL 1 are unavailable");
    return;
  }

  webglCanvas = support.canvas;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: webglCanvas,
      context: support.context,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
  } catch (error) {
    const reason = support.version === 1
      ? "WebGL 1 detected; this Three.js build requires WebGL 2"
      : "WebGL renderer initialization failed";
    console.warn("[VSH Solar System] Switching to 2D fallback:", error);
    activateCanvasFallback(reason);
    return;
  }

  webglCanvas.id = "solar-system-canvas";
  webglCanvas.setAttribute("aria-label", "Interactive 3D solar system");
  canvasHost.appendChild(renderer.domElement);
  renderMode = "webgl";
  updateRendererDiagnostics();

  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020611);
    scene.fog = new THREE.FogExp2(0x020611, 0.00032);

    camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1600);
    camera.position.set(0, 88, 205);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.minDistance = 18;
    controls.maxDistance = 560;
    controls.target.set(0, 0, 0);
    controls.update();

    scene.add(new THREE.AmbientLight(0x9db8db, 0.32));
    createStarfield();
    createSun();

    PLANETS.forEach(function (planet) {
      makeOrbitLine(planet);
      createPlanet(planet);
    });

    watchCanvasHost();
    resizeRenderer();

    renderer.domElement.addEventListener("webglcontextlost", function (event) {
      event.preventDefault();
      activateCanvasFallback("WebGL context was lost");
    });

    renderer.domElement.addEventListener("webglcontextrestored", function () {
      if (renderMode === "webgl") setStatus("WebGL context restored", "ready");
    });

    updateRendererDiagnostics();
    animate();
  } catch (error) {
    console.error("[VSH Solar System] 3D scene setup failed; using 2D fallback:", error);
    activateCanvasFallback("3D scene setup failed");
  }
}

function bindControls() {
  scaleInput.addEventListener("input", function () {
    const value = Math.max(1, Math.min(1000, Number(scaleInput.value) || 1));
    scaleValue.textContent = value.toLocaleString("en-US") + "×";
    if (worker) worker.postMessage({ type: "time-scale", value: value });
  });

  orbitToggle.addEventListener("change", function () {
    orbitLines.forEach(function (line) {
      line.visible = orbitToggle.checked;
    });
    if (fallbackCanvas) drawFallback(lastState);
  });

  pauseButton.addEventListener("click", function () {
    isPaused = !isPaused;
    pauseButton.textContent = isPaused ? "Resume" : "Pause";
    pauseButton.setAttribute("aria-pressed", isPaused ? "true" : "false");
    if (worker) worker.postMessage({ type: isPaused ? "pause" : "resume" });
  });

  resetButton.addEventListener("click", function () {
    if (worker) worker.postMessage({ type: "reset" });
    setStatus("Resetting orbital state…", "neutral");
  });
}

function dispose() {
  if (disposed) return;
  disposed = true;
  if (animationFrame) cancelAnimationFrame(animationFrame);
  if (fallbackAnimationFrame) cancelAnimationFrame(fallbackAnimationFrame);
  if (resizeObserver) resizeObserver.disconnect();
  if (usingWindowResize) window.removeEventListener("resize", resizeRenderer);
  if (worker) {
    worker.postMessage({ type: "dispose" });
    worker.terminate();
    worker = null;
  }
  if (controls) controls.dispose();
  if (fallbackCanvas && fallbackCanvas.parentNode) fallbackCanvas.parentNode.removeChild(fallbackCanvas);
  fallbackCanvas = null;
  fallbackContext = null;
  if (renderer) {
    renderer.renderLists.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  }
  scene = null;
  camera = null;
  controls = null;
  renderer = null;
}

/* Start the UI controls, WebGL renderer and physics worker independently.
 * A browser without WebGL can still initialize and test the Rapier worker. */
try {
  bindControls();
} catch (error) {
  console.error("[VSH Solar System] Control binding failed:", error);
}

try {
  initializeScene();
} catch (error) {
  console.error("[VSH Solar System] 3D renderer initialization failed:", error);
  setStatus("3D renderer unavailable: " + error.message, "error");
}

try {
  createWorker();
  if (renderer) setStatus("Loading Rapier3D physics engine…", "loading");
} catch (error) {
  console.error("[VSH Solar System] Physics worker startup failed:", error);
  workerStatus.textContent = "PHYSICS WORKER FAILED";
  workerStatus.dataset.state = "error";
  setStatus("Physics worker startup failed: " + error.message, "error");
}

window.addEventListener("pagehide", dispose, { once: true });
