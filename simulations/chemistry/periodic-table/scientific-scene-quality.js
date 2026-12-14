import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function resolveVisualProfile(preset = "auto", viewport = window, device = navigator) {
  const mobile = viewport.matchMedia ? viewport.matchMedia("(max-width: 760px)").matches : viewport.innerWidth < 760;
  const memory = Number(device.deviceMemory) || 4;
  const constrained = mobile || memory <= 4;
  const mode = ["auto", "high", "battery"].includes(preset) ? preset : "auto";
  const high = mode === "high" && !mobile && memory >= 6;
  const battery = mode === "battery";
  const maxPixelRatio = battery ? 1 : constrained ? 1.2 : high ? 2 : 1.65;
  return {
    mode,
    label: battery ? "BATTERY SAVER" : high ? "HIGH FIDELITY" : "ADAPTIVE PBR",
    mobile,
    highDetail: high,
    shadows: !mobile && !battery && (high || memory >= 6),
    maxPixelRatio,
    particleBudget: battery ? 2400 : mobile ? 4200 : high ? 15000 : 9000,
    particleSize: mobile ? 0.052 : high ? 0.068 : 0.06,
    environmentIntensity: high ? 1.25 : battery ? 0.78 : 1,
    exposure: high ? 1.12 : 1.05
  };
}

export function configureStudioRenderer(THREE, renderer, host, profile) {
  const width = Math.max(1, host.clientWidth || 1);
  const height = Math.max(1, host.clientHeight || 1);
  const dpr = Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio);
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping || THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = profile.exposure;
  renderer.shadowMap.enabled = Boolean(profile.shadows);
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return dpr;
}

export function createStudioEnvironment(THREE, renderer, scene, profile) {
  try {
    const generator = new THREE.PMREMGenerator(renderer);
    generator.compileEquirectangularShader?.();
    const environment = new RoomEnvironment();
    const target = generator.fromScene(environment, 0.04);
    scene.environment = target.texture;
    if ("environmentIntensity" in scene) scene.environmentIntensity = profile.environmentIntensity;
    environment.dispose?.();
    generator.dispose();
    return {
      target,
      dispose() {
        scene.environment = null;
        target.dispose();
      }
    };
  } catch (error) {
    return { target: null, dispose() {} };
  }
}

export function addStudioLighting(THREE, scene, profile) {
  const hemi = new THREE.HemisphereLight(0xdaf0ff, 0x111a31, profile.highDetail ? 1.55 : 1.2);
  const key = new THREE.DirectionalLight(0xfff4e8, profile.highDetail ? 4.1 : 3.2);
  key.position.set(7, 9, 8);
  key.castShadow = Boolean(profile.shadows);
  if (key.castShadow) {
    key.shadow.mapSize.set(1536, 1536);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 48;
    key.shadow.bias = -0.00015;
    key.shadow.normalBias = 0.025;
  }
  const fill = new THREE.DirectionalLight(0x82bfff, 1.35);
  fill.position.set(-7, 2, 5);
  const rim = new THREE.PointLight(0x3dcaff, profile.highDetail ? 52 : 34, 30, 2);
  rim.position.set(-6, 1, -7);
  const warm = new THREE.PointLight(0x987dff, profile.highDetail ? 30 : 18, 26, 2);
  warm.position.set(6, -3, 4);
  [hemi, key, fill, rim, warm].forEach(light => scene.add(light));
  return { hemi, key, fill, rim, warm };
}

export function makeAtomMaterial(THREE, style, profile) {
  return new THREE.MeshPhysicalMaterial({
    color: style.color,
    metalness: style.metalness ?? 0.08,
    roughness: style.roughness ?? 0.28,
    clearcoat: profile.highDetail ? 0.92 : 0.78,
    clearcoatRoughness: 0.13,
    sheen: profile.highDetail ? 0.18 : 0.08,
    sheenColor: new THREE.Color(style.color),
    sheenRoughness: 0.42,
    envMapIntensity: profile.highDetail ? 1.35 : 1.05
  });
}

export function makeBondMaterial(THREE, profile) {
  return new THREE.MeshPhysicalMaterial({
    color: 0xa9c5dc,
    metalness: 0.28,
    roughness: 0.27,
    clearcoat: 0.68,
    clearcoatRoughness: 0.18,
    envMapIntensity: profile.highDetail ? 1.2 : 0.9
  });
}

export function makeDensityMaterial(THREE, profile, opacity = 0.31) {
  return new THREE.PointsMaterial({
    color: 0xffffff,
    size: profile.particleSize,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

export function describeVisualProfile(profile) {
  return profile.label + " · DPR ≤ " + profile.maxPixelRatio.toFixed(2) +
    " · " + profile.particleBudget.toLocaleString() + " density samples";
}
