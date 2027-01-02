import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";
import { REALISM_TOKENS, getRealismQualityProfile, resolveRealismFeatureGates } from "./RealismTokens.js";

/**
 * VSH Realism Engine
 * Shared visual adapter for Rapier physics data.
 *
 * Three.js r187 WebGLRenderer requires WebGL 2. WebGL 1 is detected for
 * diagnostics, but falls back to the 2D renderer rather than attempting an
 * unsupported WebGL 1 initialization.
 */
export const REALISM_ENGINE_VERSION = "1.0.0";
export const THREE_VERSION = "0.187.0";

export default class RealismEngine {
  constructor(options = {}) {
    const qualityTier = ["high", "balanced", "low"].includes(options.qualityTier)
      ? options.qualityTier
      : REALISM_TOKENS.defaultQualityTier;
    const qualityProfile = getRealismQualityProfile(qualityTier);

    this.options = {
      background: options.background ?? 0x07101e,
      unitsToPixels: Number.isFinite(options.unitsToPixels) ? options.unitsToPixels : 58,
      pixelRatioLimit: Number.isFinite(options.pixelRatioLimit) ? options.pixelRatioLimit : qualityProfile.dprCap,
      cameraPosition: options.cameraPosition ?? { x: 10, y: 8, z: 15 },
      cameraTarget: options.cameraTarget ?? { x: 0, y: 2, z: 0 },
      onDiagnostics: typeof options.onDiagnostics === "function" ? options.onDiagnostics : null,
      qualityTier,
      features: resolveRealismFeatureGates(options),
      fogDensity: Number.isFinite(options.fogDensity) && options.fogDensity >= 0
        ? options.fogDensity
        : REALISM_TOKENS.fog.density
    };

    this.mode = "uninitialized";
    this.webglVersion = 0;
    this.host = null;
    this.originalCanvas = null;
    this.originalCanvasDisplay = null;
    this.canvas = null;
    this.fallbackCanvas = null;
    this.context2d = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.bodies = new Map();
    this.raf = 0;
    this.resizeObserver = null;
    this.disposed = false;
    this.lastFrameAt = 0;
    this.fpsWindowStarted = 0;
    this.fpsFrames = 0;
    this.fps = 0;
    this.drawCalls = 0;
    this._loopBound = this._loop.bind(this);
    this._resizeBound = this.resize.bind(this);
    this._webglLostBound = this._onWebGLContextLost.bind(this);
    this._windowResizeBound = this.resize.bind(this);
  }

  async init(canvasId) {
    if (this.disposed) throw new Error("RealismEngine has been disposed.");
    if (this.mode !== "uninitialized") return this.getStatus();

    const target = typeof canvasId === "string"
      ? document.getElementById(canvasId)
      : canvasId;

    if (!target || !(target instanceof Element)) {
      throw new Error("RealismEngine.init requires an existing canvas/container element.");
    }

    this.originalCanvas = target.tagName === "CANVAS" ? target : null;
    this.originalCanvasDisplay = this.originalCanvas ? this.originalCanvas.style.display : null;
    this.host = target.tagName === "CANVAS" ? target.parentElement : target;
    if (!this.host) throw new Error("The canvas needs a parent container.");

    const hostStyle = window.getComputedStyle(this.host);
    if (hostStyle.position === "static") this.host.style.position = "relative";
    if (hostStyle.overflow === "visible") this.host.style.overflow = "hidden";

    const candidate = target.tagName === "CANVAS" ? target : document.createElement("canvas");
    candidate.classList.add("vsh-realism-canvas");
    candidate.setAttribute("aria-label", "Interactive physics visualisation");

    let webgl2 = null;
    let webgl1 = null;
    try {
      webgl2 = candidate.getContext("webgl2", {
        alpha: false,
        antialias: true,
        powerPreference: "high-performance"
      });
    } catch (error) {
      console.warn("[RealismEngine] WebGL 2 context probe failed:", error);
    }

    if (!webgl2) {
      try {
        webgl1 = candidate.getContext("webgl", { alpha: false, antialias: true }) ||
          candidate.getContext("experimental-webgl", { alpha: false, antialias: true });
      } catch (error) {
        console.warn("[RealismEngine] WebGL 1 context probe failed:", error);
      }
    }

    if (webgl2) {
      try {
        this.renderer = new THREE.WebGLRenderer({
          canvas: candidate,
          context: webgl2,
          antialias: true,
          alpha: false,
          powerPreference: "high-performance"
        });
        this.canvas = candidate;
        if (target.tagName !== "CANVAS") this.host.appendChild(candidate);
        this.webglVersion = 2;
        this.mode = "webgl2";
        this._initializeThreeScene();
        this.canvas.addEventListener("webglcontextlost", this._webglLostBound, false);
      } catch (error) {
        console.warn("[RealismEngine] Three.js initialization failed; using 2D fallback:", error);
        this._releaseRenderer();
        this.mode = "fallback";
        this.webglVersion = 0;
        this._initializeFallback();
      }
    } else {
      this.webglVersion = webgl1 ? 1 : 0;
      this.mode = "fallback";
      this._initializeFallback();
    }

    if (target.tagName === "CANVAS" && this.mode === "fallback") {
      target.style.display = "none";
    }

    this.resize();
    if (typeof ResizeObserver === "function") {
      this.resizeObserver = new ResizeObserver(this._resizeBound);
      this.resizeObserver.observe(this.host);
    } else {
      window.addEventListener("resize", this._windowResizeBound, { passive: true });
    }

    this.raf = requestAnimationFrame(this._loopBound);
    this._notifyDiagnostics();
    return this.getStatus();
  }

  _initializeThreeScene() {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.options.pixelRatioLimit));
    this.renderer.setClearColor(this.options.background, 1);
    this.renderer.outputColorSpace = THREE[REALISM_TOKENS.colorSpace.output];
    this.renderer.toneMapping = THREE[REALISM_TOKENS.lighting.toneMapping];
    this.renderer.toneMappingExposure = REALISM_TOKENS.lighting.toneMappingExposure;
    const shadowProfile = getRealismQualityProfile(this.options.qualityTier);
    this.renderer.shadowMap.enabled = shadowProfile.shadowsEnabled;
    this.renderer.shadowMap.type = THREE[REALISM_TOKENS.shadows.mapType];

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.options.background);
    this.scene.fog = this.options.features.fog
      ? new THREE.FogExp2(this.options.background, this.options.fogDensity)
      : null;

    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 1200);
    this.camera.position.set(
      this.options.cameraPosition.x,
      this.options.cameraPosition.y,
      this.options.cameraPosition.z
    );
    this.camera.lookAt(
      this.options.cameraTarget.x,
      this.options.cameraTarget.y,
      this.options.cameraTarget.z
    );

    const hemisphere = REALISM_TOKENS.lighting.hemisphere;
    this.scene.add(new THREE.HemisphereLight(hemisphere.skyColor, hemisphere.groundColor, hemisphere.intensity));

    const key = REALISM_TOKENS.lighting.key;
    const keyLight = new THREE.DirectionalLight(key.color, key.intensity);
    keyLight.position.set(...key.position);
    keyLight.castShadow = shadowProfile.shadowsEnabled;
    keyLight.shadow.mapSize.set(shadowProfile.shadowMapSize, shadowProfile.shadowMapSize);
    const shadowCamera = REALISM_TOKENS.shadows.camera;
    Object.assign(keyLight.shadow.camera, shadowCamera);
    keyLight.shadow.camera.updateProjectionMatrix();
    keyLight.shadow.bias = REALISM_TOKENS.shadows.bias;
    keyLight.shadow.normalBias = REALISM_TOKENS.shadows.normalBias;
    keyLight.shadow.radius = REALISM_TOKENS.shadows.radius;
    this.scene.add(keyLight);
  }

  _initializeFallback() {
    if (this.canvas && this.canvas.parentNode && this.canvas !== this.host) {
      this.canvas.remove();
    }

    this.fallbackCanvas = document.createElement("canvas");
    this.fallbackCanvas.className = "vsh-realism-canvas vsh-realism-canvas--fallback";
    this.fallbackCanvas.setAttribute("role", "img");
    this.fallbackCanvas.setAttribute("aria-label", "Two-dimensional fallback for the interactive physics visualisation");
    Object.assign(this.fallbackCanvas.style, {
      display: "block",
      width: "100%",
      height: "100%",
      position: "absolute",
      inset: "0",
      zIndex: "1"
    });
    this.host.appendChild(this.fallbackCanvas);
    this.context2d = this.fallbackCanvas.getContext("2d", { alpha: false });
    if (!this.context2d) {
      this.mode = "unavailable";
      throw new Error("Neither WebGL nor a 2D Canvas context is available.");
    }
  }

  addBody(options = {}) {
    if (this.disposed) throw new Error("Cannot add a body to a disposed engine.");
    if (this.mode === "uninitialized") throw new Error("Call and await init() before addBody().");

    const id = String(options.id || "body-" + (this.bodies.size + 1));
    if (this.bodies.has(id)) throw new Error("A visual body with id '" + id + "' already exists.");

    const shape = options.shape === "plane" || options.shape === "box"
      ? options.shape
      : "sphere";
    const radius = Math.max(0.01, Number(options.radius) || 0.5);
    const position = this._readVector(options.position || options.translation || { x: 0, y: 0, z: 0 });
    const record = {
      id,
      shape,
      radius,
      width: Math.max(0.1, Number(options.width) || 20),
      depth: Math.max(0.1, Number(options.depth) || 12),
      color: options.color ?? 0x67d9ff,
      roughness: Number.isFinite(options.roughness) ? options.roughness : REALISM_TOKENS.pbr.presets[shape].roughness,
      metalness: Number.isFinite(options.metalness) ? options.metalness : REALISM_TOKENS.pbr.presets[shape].metalness,
      position,
      velocity: { x: 0, y: 0, z: 0 },
      mesh: null
    };

    if (this.mode === "webgl2") {
      let geometry;
      let material;

      if (shape === "plane") {
        geometry = new THREE.PlaneGeometry(record.width, record.depth);
        material = new THREE.MeshStandardMaterial({
          color: record.color,
          roughness: record.roughness,
          metalness: record.metalness,
          envMapIntensity: REALISM_TOKENS.pbr.envMapIntensity,
          side: THREE.DoubleSide
        });
      } else if (shape === "box") {
        geometry = new THREE.BoxGeometry(record.width, radius * 2, record.depth);
        material = new THREE.MeshStandardMaterial({
          color: record.color,
          roughness: record.roughness,
          metalness: record.metalness,
          envMapIntensity: REALISM_TOKENS.pbr.envMapIntensity
        });
      } else {
        geometry = new THREE.SphereGeometry(radius, 48, 32);
        material = new THREE.MeshStandardMaterial({
          color: record.color,
          roughness: record.roughness,
          metalness: record.metalness,
          envMapIntensity: REALISM_TOKENS.pbr.envMapIntensity,
          emissive: options.emissive ?? REALISM_TOKENS.pbr.emissive,
          emissiveIntensity: Number.isFinite(options.emissiveIntensity) ? options.emissiveIntensity : REALISM_TOKENS.pbr.emissiveIntensity
        });
      }

      record.mesh = new THREE.Mesh(geometry, material);
      record.mesh.name = id;
      record.mesh.position.set(position.x, position.y, position.z);
      record.mesh.castShadow = shape !== "plane";
      record.mesh.receiveShadow = shape === "plane";
      if (shape === "plane") record.mesh.rotation.x = -Math.PI / 2;
      this.scene.add(record.mesh);
    }

    this.bodies.set(id, record);
    this.renderNow();
    return record;
  }

  updateFromPhysics(data) {
    if (this.disposed || !data) return;

    let entries = [];
    if (Array.isArray(data)) {
      entries = data;
    } else if (Array.isArray(data.bodies)) {
      entries = data.bodies;
    } else if (data.positions && ArrayBuffer.isView(data.positions)) {
      const ids = Array.isArray(data.ids) ? data.ids : Array.from(this.bodies.keys());
      entries = ids.map((id, index) => ({
        id,
        position: {
          x: data.positions[index * 3],
          y: data.positions[index * 3 + 1],
          z: data.positions[index * 3 + 2]
        },
        velocity: data.velocities && {
          x: data.velocities[index * 3],
          y: data.velocities[index * 3 + 1],
          z: data.velocities[index * 3 + 2]
        }
      }));
    } else if (typeof data === "object") {
      entries = Object.entries(data).map(([id, value]) => ({ id, ...value }));
    }

    entries.forEach((entry, index) => {
      if (!entry) return;
      const id = String(entry.id ?? Array.from(this.bodies.keys())[index] ?? "");
      const record = this.bodies.get(id);
      if (!record) return;

      const rawPosition = typeof entry.translation === "function"
        ? entry.translation()
        : entry.position || entry.translation || entry;
      const position = this._readVector(rawPosition);
      const rawVelocity = typeof entry.linvel === "function"
        ? entry.linvel()
        : typeof entry.velocity === "function"
          ? entry.velocity()
          : entry.velocity;

      record.position = position;
      if (rawVelocity) record.velocity = this._readVector(rawVelocity);

      if (record.mesh) {
        record.mesh.position.set(position.x, position.y, position.z);
      }
    });
  }

  _readVector(value) {
    if (Array.isArray(value) || ArrayBuffer.isView(value)) {
      return {
        x: Number(value[0]) || 0,
        y: Number(value[1]) || 0,
        z: Number(value[2]) || 0
      };
    }
    return {
      x: Number(value && value.x) || 0,
      y: Number(value && value.y) || 0,
      z: Number(value && value.z) || 0
    };
  }

  resize() {
    if (!this.host) return;
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);

    if (this.renderer && this.camera) {
      this.renderer.setSize(width, height, false);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    }

    if (this.fallbackCanvas && this.context2d) {
      const ratio = Math.min(window.devicePixelRatio || 1, this.options.pixelRatioLimit);
      this.fallbackCanvas.width = Math.round(width * ratio);
      this.fallbackCanvas.height = Math.round(height * ratio);
      this.context2d.setTransform(ratio, 0, 0, ratio, 0, 0);
      this.renderNow();
    }
  }

  _drawFallback() {
    if (!this.context2d || !this.fallbackCanvas) return;
    const context = this.context2d;
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, this.options.pixelRatioLimit);
    const scale = this.options.unitsToPixels;
    const centerX = width * 0.5;
    const groundY = height * 0.82;

    context.clearRect(0, 0, width, height);
    const background = context.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#091528");
    background.addColorStop(1, "#030813");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 97.13) % width);
      const y = ((i * 53.71) % Math.max(1, height * 0.75));
      context.fillStyle = "rgba(205,229,255," + (0.12 + (i % 5) * 0.055) + ")";
      context.fillRect(x, y, 1.2, 1.2);
    }

    this.bodies.forEach((body) => {
      if (body.shape === "plane" || body.shape === "box") {
        const y = groundY - body.position.y * scale;
        context.fillStyle = "#" + Number(body.color).toString(16).padStart(6, "0");
        context.fillRect(0, y, width, Math.max(8, body.radius * 2 * scale));
        context.strokeStyle = "rgba(170,215,255,.55)";
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(width, y);
        context.stroke();
        return;
      }

      const x = centerX + body.position.x * scale;
      const y = groundY - body.position.y * scale;
      const radius = Math.max(3, body.radius * scale);
      const glow = context.createRadialGradient(x, y, radius * 0.15, x, y, radius * 2.6);
      glow.addColorStop(0, "rgba(111,220,255,.38)");
      glow.addColorStop(1, "rgba(111,220,255,0)");
      context.fillStyle = glow;
      context.beginPath();
      context.arc(x, y, radius * 2.6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#" + Number(body.color).toString(16).padStart(6, "0");
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    });
  }

  _loop(time) {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this._loopBound);

    if (this.mode === "webgl2" && this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
      this.drawCalls = this.renderer.info.render.calls;
    } else if (this.mode === "fallback") {
      this._drawFallback();
      this.drawCalls = 0;
    }

    this._recordFrame(time);
  }

  _recordFrame(time) {
    if (!this.fpsWindowStarted) this.fpsWindowStarted = time;
    this.fpsFrames += 1;
    const elapsed = time - this.fpsWindowStarted;
    if (elapsed >= 500) {
      this.fps = Math.round((this.fpsFrames * 1000) / Math.max(1, elapsed));
      this.fpsFrames = 0;
      this.fpsWindowStarted = time;
      this._notifyDiagnostics();
    }
  }

  renderNow() {
    if (this.disposed) return;
    if (this.mode === "webgl2" && this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
      this.drawCalls = this.renderer.info.render.calls;
    } else if (this.mode === "fallback") {
      this._drawFallback();
    }
    this._notifyDiagnostics();
  }

  getStatus() {
    return {
      mode: this.mode,
      webglVersion: this.webglVersion,
      renderer: this.mode === "webgl2" ? "Three.js v" + THREE_VERSION : "N/A",
      fps: this.fps,
      drawCalls: this.mode === "webgl2" ? this.drawCalls : null
    };
  }

  _notifyDiagnostics() {
    if (!this.options.onDiagnostics) return;
    const status = this.getStatus();
    try {
      this.options.onDiagnostics(status);
    } catch (error) {
      console.warn("[RealismEngine] Diagnostics callback failed:", error);
    }
  }

  _onWebGLContextLost(event) {
    event.preventDefault();
    console.warn("[RealismEngine] WebGL context lost; switching visual output to 2D.");
    this._releaseRenderer();
    this.mode = "fallback";
    this.webglVersion = 0;
    this._initializeFallback();
    this.resize();
    this._notifyDiagnostics();
  }

  _releaseRenderer() {
    if (!this.renderer) return;
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    if (this.canvas && this.canvas.parentNode) this.canvas.remove();
    this.renderer = null;
    this.canvas = null;
    this.scene = null;
    this.camera = null;
    this.bodies.forEach((body) => { body.mesh = null; });
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.resizeObserver) this.resizeObserver.disconnect();
    else window.removeEventListener("resize", this._windowResizeBound);

    if (this.canvas) this.canvas.removeEventListener("webglcontextlost", this._webglLostBound, false);

    if (this.scene) {
      const geometries = new Set();
      const materials = new Set();
      const textures = new Set();

      this.scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        const objectMaterials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
        objectMaterials.forEach((material) => {
          materials.add(material);
          Object.values(material).forEach((value) => {
            if (value && value.isTexture) textures.add(value);
          });
        });
      });

      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      textures.forEach((texture) => texture.dispose());
    }

    this._releaseRenderer();
    if (this.fallbackCanvas && this.fallbackCanvas.parentNode) this.fallbackCanvas.remove();
    if (this.originalCanvas && this.originalCanvasDisplay !== null) {
      this.originalCanvas.style.display = this.originalCanvasDisplay;
    }
    this.originalCanvas = null;
    this.originalCanvasDisplay = null;
    this.fallbackCanvas = null;
    this.context2d = null;
    this.bodies.clear();
    this.host = null;
    this.mode = "disposed";
  }
}
