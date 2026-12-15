const DATA_URL = "../../../data/chemistry/periodic-table/molecular-models.v1.json";
const THREE_URL = "three";
const ORBIT_URL = "three/addons/controls/OrbitControls.js";
const root = document.getElementById("scene-root");
const byId = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let dataset = null;
let molecule = null;
let mode = null;
let renderer = null;
let scene = null;
let camera = null;
let controls = null;
let THREE = null;
let moleculeGroup = null;
let atomMeshes = [];
let bondMeshes = [];
let starField = null;
let animationActive = false;
let animationPhase = 0;
let rafId = 0;
let lastFrame = 0;
let resizeObserver = null;
let resizeHandler = null;
let rendererPixelRatio = 1;
let fallback = false;
let fallbackCanvas = null;
let fallbackCtx = null;
let pointer = null;
let fallbackRotation = { x: -0.24, y: 0.55 };
let fallbackZoom = 1;
let audioContext = null;
let audioNodes = [];
let audioStopTimer = 0;
let qualityTools = null;
let rendererProfile = null;
let environmentHandle = null;
let studioLights = null;
let sonifier = null;

const ELEMENT_STYLE = {
  H: { color: 0xf2f6ff, radius: 0.22, roughness: 0.22, metalness: 0.03 },
  C: { color: 0x8b9aab, radius: 0.39, roughness: 0.3, metalness: 0.12 },
  N: { color: 0x4c8dff, radius: 0.38, roughness: 0.22, metalness: 0.06 },
  O: { color: 0xff565e, radius: 0.39, roughness: 0.2, metalness: 0.04 }
};

function setStatus(message, isFallback) {
  byId("renderer-status").textContent = message;
  byId("renderer-status").style.color = isFallback ? "#f0d19a" : "#9cebd2";
}

function loadModelData() {
  return fetch(DATA_URL, { cache: "no-store" }).then((response) => {
    if (!response.ok) throw new Error("Molecular model data could not be loaded (" + response.status + ").");
    return response.json();
  });
}

function populateMoleculeSelect() {
  const select = byId("molecule-select");
  select.textContent = "";
  dataset.molecules.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.name + " · " + item.formula;
    select.appendChild(option);
  });
}

function populateModeSelect() {
  const select = byId("mode-select");
  select.textContent = "";
  molecule.modes.forEach((item, index) => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.name + " · " + item.wavenumberCm + " cm⁻¹";
    if (index === 0) option.selected = true;
    select.appendChild(option);
  });
}

function selectMolecule(id) {
  stopSonification();
  byId("animate-button").textContent = "Animate mode";
  molecule = dataset.molecules.find((item) => item.id === id) || dataset.molecules[0];
  mode = molecule.modes[0];
  animationActive = false;
  animationPhase = 0;
  byId("molecule-name").textContent = molecule.name;
  byId("molecule-formula").textContent = molecule.formula;
  byId("molecule-description").textContent = molecule.description;
  byId("molecule-shape").textContent = molecule.shape;
  byId("bond-length").textContent = molecule.geometry.bondLengthAngstrom.toFixed(3) + " Å";
  byId("bond-angle").textContent = molecule.geometry.bondAngleDegrees.toFixed(2) + "°";
  byId("atom-bond-count").textContent = molecule.atoms.length + " / " + molecule.bonds.length;
  byId("molecule-source").href = molecule.source.url;
  byId("molecule-source").textContent = molecule.source.label + " ↗";
  byId("scene-formula").textContent = molecule.formula + " · " + molecule.shape.toUpperCase();
  populateModeSelect();
  renderSpectrumList();
  selectMode(mode.id);
  if (fallback) drawFallback();
  else buildMoleculeScene();
}

function selectMode(id) {
  stopSonification();
  byId("animate-button").textContent = "Animate mode";
  mode = molecule.modes.find((item) => item.id === id) || molecule.modes[0];
  animationActive = false;
  animationPhase = 0;
  byId("mode-select").value = mode.id;
  byId("scene-mode").textContent = mode.name.toUpperCase();
  byId("mode-info").replaceChildren();
  const title = document.createElement("strong");
  title.textContent = mode.name + " · " + mode.symmetry;
  const copy = document.createElement("p");
  copy.textContent = mode.note + " NIST selected wavenumber: " + mode.wavenumberCm + " cm⁻¹ (rating " + mode.rating + ").";
  byId("mode-info").append(title, copy);
  Array.from(byId("spectrum-list").querySelectorAll("button")).forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode.id));
  });
  if (fallback) drawFallback();
}

function renderSpectrumList() {
  const list = byId("spectrum-list");
  list.replaceChildren();
  molecule.modes.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "spectrum-row";
    button.dataset.mode = item.id;
    button.setAttribute("aria-pressed", String(item.id === mode.id));
    const label = document.createElement("span");
    label.textContent = item.name;
    const note = document.createElement("small");
    note.textContent = item.symmetry + " symmetry · NIST rating " + item.rating;
    label.appendChild(note);
    const value = document.createElement("b");
    value.textContent = item.wavenumberCm + " cm⁻¹";
    button.append(label, value);
    button.addEventListener("click", () => selectMode(item.id));
    list.appendChild(button);
  });
}

function initThree(THREEApi) {
  THREE = THREEApi;
  const width = Math.max(1, root.clientWidth);
  const height = Math.max(1, root.clientHeight);
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x071327, 0.035);
  camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
  camera.position.set(0, 0.5, 7.5);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  rendererProfile = qualityTools.resolveVisualProfile(byId("visual-quality")?.value || "auto");
  rendererPixelRatio = qualityTools.configureStudioRenderer(THREE, renderer, root, rendererProfile);
  root.replaceChildren(renderer.domElement);
  controls = new (window.THREEOrbitControls || window.OrbitControls)(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 3.5;
  controls.maxDistance = 12;
  controls.target.set(0, 0, 0);
  controls.addEventListener("change", requestRender);
  studioLights = qualityTools.addStudioLighting(THREE, scene, rendererProfile);
  environmentHandle = qualityTools.createStudioEnvironment(THREE, renderer, scene, rendererProfile);
  createStarField();
  createStage();
  moleculeGroup = new THREE.Group();
  scene.add(moleculeGroup);
  renderer.domElement.addEventListener("webglcontextlost", handleContextLost, false);
  resizeScene();
  buildMoleculeScene();
  startLoop();
  byId("quality-status").textContent = qualityTools.describeVisualProfile(rendererProfile);
  setStatus("WEBGL 3D · " + qualityTools.describeVisualProfile(rendererProfile), false);
}

function createStage() {
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.65, 112),
    new THREE.MeshPhysicalMaterial({
      color: 0x10233a, metalness: 0.18, roughness: 0.58,
      clearcoat: 0.35, clearcoatRoughness: 0.42,
      transparent: true, opacity: 0.56, envMapIntensity: 0.8
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.35;
  floor.receiveShadow = Boolean(rendererProfile?.shadows);
  scene.add(floor);
  [2.2, 2.75, 3.28].forEach((radius, index) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.008, 7, 144),
      new THREE.MeshBasicMaterial({
        color: index === 1 ? 0x56cce8 : 0x6685b5,
        transparent: true, opacity: index === 1 ? 0.22 : 0.11,
        depthWrite: false
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -2.32 + index * 0.001;
    scene.add(ring);
  });
}

function createStarField() {
  const count = rendererProfile?.highDetail ? 760 : 480;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const radius = 8 + Math.random() * 16;
    const u = Math.random() * 2 - 1;
    const angle = Math.random() * Math.PI * 2;
    const spread = Math.sqrt(1 - u * u);
    positions[i * 3] = radius * spread * Math.cos(angle);
    positions[i * 3 + 1] = radius * u;
    positions[i * 3 + 2] = radius * spread * Math.sin(angle);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0xb7dfff, size: 0.025, transparent: true, opacity: 0.72, depthWrite: false });
  starField = new THREE.Points(geometry, material);
  scene.add(starField);
}

function clearMoleculeGroup() {
  if (!moleculeGroup) return;
  while (moleculeGroup.children.length) {
    const child = moleculeGroup.children[moleculeGroup.children.length - 1];
    moleculeGroup.remove(child);
    child.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          if (material.map) material.map.dispose();
          material.dispose();
        });
      }
    });
  }
  atomMeshes = [];
  bondMeshes = [];
}

function buildMoleculeScene() {
  if (!THREE || !moleculeGroup) return;
  clearMoleculeGroup();
  const atomPositions = molecule.atoms.map((atom) => new THREE.Vector3(atom.position[0] * 1.22, atom.position[1] * 1.22, atom.position[2] * 1.22));
  molecule.atoms.forEach((atom, index) => {
    const style = ELEMENT_STYLE[atom.element];
    const material = qualityTools.makeAtomMaterial(THREE, style, rendererProfile);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(style.radius, rendererProfile.highDetail ? 64 : 48, rendererProfile.highDetail ? 48 : 32),
      material
    );
    mesh.position.copy(atomPositions[index]);
    mesh.userData.base = atomPositions[index].clone();
    mesh.userData.index = index;
    mesh.userData.label = atom.label;
    mesh.castShadow = Boolean(rendererProfile.shadows);
    mesh.receiveShadow = Boolean(rendererProfile.shadows);
    moleculeGroup.add(mesh);
    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 192;
    labelCanvas.height = 96;
    const labelContext = labelCanvas.getContext("2d");
    labelContext.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
    labelContext.font = "700 34px Inter, sans-serif";
    labelContext.textAlign = "center";
    labelContext.textBaseline = "middle";
    labelContext.shadowColor = "#07101e";
    labelContext.shadowBlur = 12;
    labelContext.fillStyle = "#f2f8ff";
    labelContext.fillText(atom.label, 96, 48);
    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    const labelSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture, transparent: true, depthWrite: false }));
    labelSprite.scale.set(0.54, 0.27, 1);
    labelSprite.position.set(0, style.radius + 0.23, 0);
    mesh.add(labelSprite);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(style.radius * 1.28, 24, 16),
      new THREE.MeshBasicMaterial({ color: style.color, transparent: true, opacity: 0.055, side: THREE.BackSide, depthWrite: false })
    );
    halo.position.set(0, 0, 0);
    mesh.add(halo);
    atomMeshes.push(mesh);
  });
  molecule.bonds.forEach((bond) => {
    const start = atomPositions[bond[0]];
    const end = atomPositions[bond[1]];
    const geometry = new THREE.CylinderGeometry(0.065, 0.065, 1, 20, 1, false);
    const material = qualityTools.makeBondMaterial(THREE, rendererProfile);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.startIndex = bond[0];
    mesh.userData.endIndex = bond[1];
    moleculeGroup.add(mesh);
    bondMeshes.push(mesh);
    updateBond(mesh, start, end);
  });
  updateModePositions();
  requestRender();
}

function updateBond(mesh, start, end) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const length = direction.length();
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.scale.set(1, length, 1);
}

function updateModePositions() {
  if (!THREE || !atomMeshes.length) return;
  const wave = animationActive ? Math.sin(animationPhase) : 0;
  atomMeshes.forEach((mesh, index) => {
    const base = mesh.userData.base;
    const delta = mode.displacements[index] || [0, 0, 0];
    mesh.position.set(
      base.x + delta[0] * wave * 1.55,
      base.y + delta[1] * wave * 1.55,
      base.z + delta[2] * wave * 1.55
    );
  });
  bondMeshes.forEach((mesh) => updateBond(mesh, atomMeshes[mesh.userData.startIndex].position, atomMeshes[mesh.userData.endIndex].position));
}

function requestRender() {
  if (!renderer || !scene || !camera) return;
  renderer.render(scene, camera);
}

function startLoop() {
  if (rafId || document.hidden) return;
  const frame = (time) => {
    rafId = requestAnimationFrame(frame);
    if (time - lastFrame < 33) return;
    const delta = Math.min((time - (lastFrame || time)) / 1000, 0.05);
    lastFrame = time;
    if (controls) controls.update();
    if (animationActive) {
      animationPhase += delta * (reducedMotion ? 1.0 : 2.8);
      updateModePositions();
    }
    if (starField && !reducedMotion) starField.rotation.y += delta * 0.008;
    requestRender();
  };
  rafId = requestAnimationFrame(frame);
}

function stopLoop() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  lastFrame = 0;
}

function resizeScene() {
  if (!renderer || !camera) return;
  const width = Math.max(1, root.clientWidth);
  const height = Math.max(1, root.clientHeight);
  const nextProfile = qualityTools.resolveVisualProfile(byId("visual-quality")?.value || "auto");
  const profileChanged = !rendererProfile ||
    rendererProfile.highDetail !== nextProfile.highDetail ||
    rendererProfile.shadows !== nextProfile.shadows ||
    rendererProfile.maxPixelRatio !== nextProfile.maxPixelRatio ||
    rendererProfile.particleBudget !== nextProfile.particleBudget ||
    rendererProfile.particleSize !== nextProfile.particleSize ||
    rendererProfile.environmentIntensity !== nextProfile.environmentIntensity ||
    rendererProfile.exposure !== nextProfile.exposure;
  rendererProfile = nextProfile;
  if (profileChanged) {
    rendererPixelRatio = qualityTools.configureStudioRenderer(THREE, renderer, root, rendererProfile);
    qualityTools.applyStudioSceneProfile(scene, studioLights, rendererProfile);
    buildMoleculeScene();
    byId("quality-status").textContent = qualityTools.describeVisualProfile(rendererProfile);
  } else {
    const nextPixelRatio = Math.min(window.devicePixelRatio || 1, rendererProfile.maxPixelRatio);
    if (Math.abs(nextPixelRatio - rendererPixelRatio) > 0.03) {
      rendererPixelRatio = nextPixelRatio;
      renderer.setPixelRatio(rendererPixelRatio);
    }
    renderer.setSize(width, height, false);
  }
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  requestRender();
}

function handleContextLost(event) {
  event.preventDefault();
  stopLoop();
  if (controls) { controls.dispose(); controls = null; }
  if (renderer) { renderer.dispose(); renderer = null; }
  fallback = true;
  startCanvasFallback("WebGL context was lost. Canvas 2D fallback is active.");
  setStatus("CANVAS FALLBACK", true);
}

function startCanvasFallback(message) {
  fallback = true;
  fallbackCanvas = document.createElement("canvas");
  fallbackCanvas.setAttribute("role", "img");
  fallbackCanvas.setAttribute("aria-label", "Interactive 2D projection of the selected molecular geometry");
  root.replaceChildren(fallbackCanvas);
  fallbackCtx = fallbackCanvas.getContext("2d");
  byId("fallback-note").textContent = message || "WebGL is unavailable. Canvas 2D fallback is active; molecular data and controls remain available.";
  byId("fallback-note").style.display = "block";
  resizeFallback();
  fallbackCanvas.addEventListener("pointerdown", (event) => {
    pointer = { x: event.clientX, y: event.clientY, id: event.pointerId };
    fallbackCanvas.setPointerCapture(event.pointerId);
  });
  fallbackCanvas.addEventListener("pointermove", (event) => {
    if (!pointer) return;
    fallbackRotation.y += (event.clientX - pointer.x) * 0.009;
    fallbackRotation.x += (event.clientY - pointer.y) * 0.009;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    drawFallback();
  });
  fallbackCanvas.addEventListener("pointerup", () => { pointer = null; });
  fallbackCanvas.addEventListener("pointercancel", () => { pointer = null; });
  fallbackCanvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    fallbackZoom = Math.max(0.65, Math.min(1.8, fallbackZoom - event.deltaY * 0.001));
    drawFallback();
  }, { passive: false });
  setStatus("CANVAS 2D · FALLBACK", true);
}

function resizeFallback() {
  if (!fallbackCanvas) return;
  const ratio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.25 : 1.5);
  const width = Math.max(1, root.clientWidth);
  const height = Math.max(1, root.clientHeight);
  fallbackCanvas.width = Math.round(width * ratio);
  fallbackCanvas.height = Math.round(height * ratio);
  fallbackCanvas.style.width = width + "px";
  fallbackCanvas.style.height = height + "px";
  fallbackCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  drawFallback();
}

function rotatePoint(point) {
  const x = point[0] * 1.22;
  const y = point[1] * 1.22;
  const z = point[2] * 1.22;
  const cy = Math.cos(fallbackRotation.y);
  const sy = Math.sin(fallbackRotation.y);
  const cx = Math.cos(fallbackRotation.x);
  const sx = Math.sin(fallbackRotation.x);
  const rx = x * cy - z * sy;
  const rz = x * sy + z * cy;
  const ry = y * cx - rz * sx;
  const rz2 = y * sx + rz * cx;
  return { x: rx, y: ry, z: rz2 };
}

function drawFallback() {
  if (!fallbackCtx || !molecule) return;
  const width = root.clientWidth;
  const height = root.clientHeight;
  fallbackCtx.clearRect(0, 0, width, height);
  const glow = fallbackCtx.createRadialGradient(width * 0.5, height * 0.46, 4, width * 0.5, height * 0.46, Math.max(width, height) * 0.65);
  glow.addColorStop(0, "#173553");
  glow.addColorStop(1, "#050b18");
  fallbackCtx.fillStyle = glow;
  fallbackCtx.fillRect(0, 0, width, height);
  const phase = animationActive ? Math.sin(animationPhase) : 0;
  const points = molecule.atoms.map((atom, index) => {
    const d = mode.displacements[index] || [0, 0, 0];
    const position = atom.position.map((value, axis) => value + d[axis] * phase * 1.55);
    const rotated = rotatePoint(position);
    const scale = Math.min(width, height) * 0.25 * fallbackZoom;
    return { x: width * 0.5 + rotated.x * scale, y: height * 0.5 - rotated.y * scale, z: rotated.z, element: atom.element, label: atom.label };
  });
  molecule.bonds.forEach((bond) => {
    const a = points[bond[0]];
    const b = points[bond[1]];
    fallbackCtx.beginPath();
    fallbackCtx.moveTo(a.x, a.y);
    fallbackCtx.lineTo(b.x, b.y);
    fallbackCtx.lineWidth = 9;
    fallbackCtx.strokeStyle = "rgba(164,194,222,.75)";
    fallbackCtx.lineCap = "round";
    fallbackCtx.stroke();
    fallbackCtx.lineWidth = 3;
    fallbackCtx.strokeStyle = "rgba(236,248,255,.9)";
    fallbackCtx.stroke();
  });
  points.sort((a, b) => a.z - b.z).forEach((point) => {
    const style = ELEMENT_STYLE[point.element];
    const radius = style.radius * Math.min(width, height) * 0.22 * fallbackZoom;
    const color = "#" + style.color.toString(16).padStart(6, "0");
    const atomGlow = fallbackCtx.createRadialGradient(point.x - radius * 0.35, point.y - radius * 0.4, 1, point.x, point.y, radius * 1.5);
    atomGlow.addColorStop(0, "#ffffff");
    atomGlow.addColorStop(0.22, color);
    atomGlow.addColorStop(1, "#07101e");
    fallbackCtx.beginPath();
    fallbackCtx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    fallbackCtx.fillStyle = atomGlow;
    fallbackCtx.shadowColor = color;
    fallbackCtx.shadowBlur = 24;
    fallbackCtx.fill();
    fallbackCtx.shadowBlur = 0;
    fallbackCtx.fillStyle = "#f1f8ff";
    fallbackCtx.font = "600 11px Inter, sans-serif";
    fallbackCtx.textAlign = "center";
    fallbackCtx.fillText(point.label, point.x, point.y + radius + 15);
  });
}

function audioFrequencyFromWavenumber(wavenumber) {
  return qualityTools.mapWavenumberToAudiblePitch(wavenumber);
}

async function playSonification() {
  stopSonification();
  if (!sonifier) {
    byId("audio-status").textContent = "Scientific audio engine is unavailable in this browser.";
    return;
  }
  try {
    sonifier.setVolume(Number(byId("audio-volume").value));
    sonifier.setSpatial(byId("audio-spatial").checked);
    const frequency = audioFrequencyFromWavenumber(mode.wavenumberCm);
    await sonifier.playTone({ frequency, duration: 2.1, intensity: 0.72, pan: 0 });
    byId("audio-button").disabled = true;
    byId("audio-stop").style.display = "block";
    byId("audio-status").textContent =
      "Sonifying " + mode.wavenumberCm + " cm⁻¹ → " + frequency.toFixed(0) +
      " Hz · multi-partial synthetic tone" +
      (sonifier.spatial ? " · HRTF spatialisation" : "") +
      " · not an acoustic recording.";
    audioStopTimer = window.setTimeout(() => stopSonification("Sonification complete · mapped from the source wavenumber, not a recording."), 2150);
  } catch (error) {
    byId("audio-status").textContent = "Audio could not start: " + error.message;
  }
}

function stopSonification(message, suspendContext) {
  window.clearTimeout(audioStopTimer);
  audioStopTimer = 0;
  if (sonifier) {
    sonifier.stop();
    if (suspendContext && sonifier.context && sonifier.context.state === "running") {
      sonifier.context.suspend().catch(() => {});
    }
  }
  audioNodes = [];
  byId("audio-button").disabled = false;
  byId("audio-stop").style.display = "none";
  if (message) byId("audio-status").textContent = message;
}

function applyVisualQuality() {
  if (!renderer || !qualityTools) return;
  rendererProfile = qualityTools.resolveVisualProfile(byId("visual-quality").value);
  rendererPixelRatio = qualityTools.configureStudioRenderer(THREE, renderer, root, rendererProfile);
  qualityTools.applyStudioSceneProfile(scene, studioLights, rendererProfile);
  buildMoleculeScene();
  byId("quality-status").textContent = qualityTools.describeVisualProfile(rendererProfile);
  setStatus("WEBGL2 · " + qualityTools.describeVisualProfile(rendererProfile), false);
}

function resetView() {
  animationActive = false;
  animationPhase = 0;
  fallbackRotation = { x: -0.24, y: 0.55 };
  fallbackZoom = 1;
  if (controls && camera) {
    camera.position.set(0, 0.5, 7.5);
    controls.target.set(0, 0, 0);
    controls.reset();
  }
  updateModePositions();
  if (fallback) drawFallback();
  else requestRender();
}

function bindControls() {
  byId("molecule-select").addEventListener("change", (event) => selectMolecule(event.target.value));
  byId("mode-select").addEventListener("change", (event) => selectMode(event.target.value));
  byId("animate-button").addEventListener("click", () => {
    animationActive = !animationActive;
    byId("animate-button").textContent = animationActive ? "Pause mode" : "Animate mode";
    if (!animationActive) animationPhase = 0;
    if (fallback) drawFallback();
    else updateModePositions();
  });
  byId("reset-button").addEventListener("click", resetView);
  byId("audio-button").addEventListener("click", playSonification);
  byId("audio-stop").addEventListener("click", () => stopSonification("Sonification stopped by the user."));
  byId("audio-volume").addEventListener("input", (event) => {
    if (sonifier) sonifier.setVolume(Number(event.target.value));
  });
  byId("audio-spatial").addEventListener("change", (event) => {
    if (sonifier) sonifier.setSpatial(event.target.checked);
  });
  byId("visual-quality").addEventListener("change", applyVisualQuality);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { stopLoop(); stopSonification("Audio stopped because the page was hidden. Press play to start again.", true); }
    else if (!fallback) startLoop();
  });
  resizeHandler = () => { if (fallback) resizeFallback(); else resizeScene(); };
  if (typeof ResizeObserver === "function") { resizeObserver = new ResizeObserver(resizeHandler); resizeObserver.observe(root); }
  else window.addEventListener("resize", resizeHandler, { passive: true });
  window.addEventListener("pagehide", () => {
    stopLoop(); stopSonification(); if (sonifier) sonifier.close(); if (environmentHandle) environmentHandle.dispose(); if (resizeObserver) resizeObserver.disconnect(); if (resizeHandler) window.removeEventListener("resize", resizeHandler);
    if (renderer) { renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); }
    if (controls) controls.dispose(); if (audioContext && audioContext.state !== "closed") { audioContext.close().catch(() => {}); audioContext = null; }
  }, { once: true });
}

async function boot() {
  try {
    dataset = await loadModelData();
    populateMoleculeSelect();
    bindControls();
    selectMolecule(dataset.molecules[0].id);
    try {
      const [THREEApi, controlsModule, qualityModule, audioModule] = await Promise.all([
        import(THREE_URL), import(ORBIT_URL),
        import("./scientific-scene-quality.js?v=1"),
        import("./scientific-audio-engine.js?v=1")
      ]);
      qualityTools = { ...qualityModule, mapWavenumberToAudiblePitch: audioModule.mapWavenumberToAudiblePitch };
      sonifier = new audioModule.ScientificSonifier();
      window.THREEOrbitControls = controlsModule.OrbitControls;
      // The actual Three.js renderer creation is the WebGL capability check.
      // A failure is caught below and activates the Canvas 2D fallback.
      initThree(THREEApi);
      byId("fallback-note").style.display = "none";
    } catch (error) {
      startCanvasFallback("3D renderer unavailable (" + error.message + "). Canvas 2D fallback is active; all molecule data and controls remain available.");
    }
  } catch (error) {
    setStatus("DATA LOAD ERROR", true);
    root.textContent = "Molecular data could not be loaded. " + error.message;
  }
}

boot();