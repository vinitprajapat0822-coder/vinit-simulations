/**
 * Pure shared visual tokens for VSH's optional realism renderer.
 *
 * Keep REALISM_QUALITY_PROFILES in exact parity with QUALITY_PROFILES in
 * packages/vsh-3d-labs/src/performance/qualityGovernor.ts. These values only
 * affect presentation; they must never feed simulation calculations.
 *
 * Texture color maps (base color / emissive) are sRGB. Scalar/vector data maps
 * (roughness, metalness, normal, AO) are linear data and use Three.js
 * NoColorSpace rather than an sRGB transfer function.
 */
function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

export const REALISM_QUALITY_PROFILES = deepFreeze({
  high: {
    tier: "high",
    dprCap: 2,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    particleBudget: 1600,
    postProcessingScale: 1
  },
  balanced: {
    tier: "balanced",
    dprCap: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    particleBudget: 600,
    postProcessingScale: 0.75
  },
  low: {
    tier: "low",
    dprCap: 1,
    shadowsEnabled: false,
    shadowMapSize: 512,
    particleBudget: 150,
    postProcessingScale: 0.5
  }
});

const profileValues = (field) => Object.fromEntries(
  Object.entries(REALISM_QUALITY_PROFILES).map(([tier, profile]) => [tier, profile[field]])
);

export const REALISM_TOKENS = deepFreeze({
  defaultQualityTier: "balanced",
  qualityProfiles: REALISM_QUALITY_PROFILES,
  colorSpace: {
    output: "SRGBColorSpace",
    baseColor: "srgb",
    emissive: "srgb",
    roughness: "linear",
    metalness: "linear",
    normal: "linear",
    ambientOcclusion: "linear",
    threeTextureColorSpace: {
      baseColor: "SRGBColorSpace",
      emissive: "SRGBColorSpace",
      roughness: "NoColorSpace",
      metalness: "NoColorSpace",
      normal: "NoColorSpace",
      ambientOcclusion: "NoColorSpace"
    }
  },
  pbr: {
    roughness: 0.7,
    metalness: 0.05,
    emissive: 0x071321,
    emissiveIntensity: 0.18,
    normalScale: 1,
    aoMapIntensity: 1,
    envMapIntensity: 0.8,
    presets: {
      plane: { roughness: 0.88, metalness: 0.02 },
      box: { roughness: 0.68, metalness: 0.04 },
      sphere: { roughness: 0.42, metalness: 0.12 }
    }
  },
  shadows: {
    mapSize: profileValues("shadowMapSize"),
    mapType: "PCFSoftShadowMap",
    camera: {
      near: 0.5,
      far: 60,
      left: -30,
      right: 30,
      top: 30,
      bottom: -30
    },
    bias: -0.00015,
    normalBias: 0.02,
    radius: 4
  },
  lighting: {
    hdri: {
      enabled: false,
      source: null,
      mapping: "EquirectangularReflectionMapping",
      background: false,
      environmentIntensity: 0.65,
      rotationY: 0
    },
    hemisphere: {
      skyColor: 0xc4dcff,
      groundColor: 0x152237,
      intensity: 1.35
    },
    key: {
      color: 0xffffff,
      intensity: 2.2,
      position: [-5, 12, 8]
    },
    toneMapping: "ACESFilmicToneMapping",
    toneMappingExposure: 1.08
  },
  fog: {
    density: 0.018
  },
  featureGates: {
    fog: false,
    planarReflections: false,
    volumetricFog: false
  },
  particleCaps: profileValues("particleBudget")
});

export function getRealismQualityProfile(tier = REALISM_TOKENS.defaultQualityTier) {
  const profile = REALISM_QUALITY_PROFILES[tier];
  if (!profile) throw new RangeError("Unknown realism quality tier: " + tier);
  return profile;
}

/**
 * Scene-level flags are opt-in. Both { features: { fog: true } } and
 * { fog: true } are accepted; omitted flags inherit the default-off tokens.
 */
export function resolveRealismFeatureGates(sceneConfig = {}) {
  const config = sceneConfig && typeof sceneConfig === "object" ? sceneConfig : {};
  const configuredFeatures = config.features && typeof config.features === "object"
    ? config.features
    : {};

  return deepFreeze({
    fog: (configuredFeatures.fog ?? config.fog ?? REALISM_TOKENS.featureGates.fog) === true,
    planarReflections: (configuredFeatures.planarReflections ?? config.planarReflections ?? REALISM_TOKENS.featureGates.planarReflections) === true,
    volumetricFog: (configuredFeatures.volumetricFog ?? config.volumetricFog ?? REALISM_TOKENS.featureGates.volumetricFog) === true
  });
}
