/**
 * Shared visual-only realism tokens.
 * Keep numeric quality budgets in parity with src/performance/qualityGovernor.ts.
 * These tokens never alter simulation state or scientific formulas.
 */
export const REALISM_TOKENS = Object.freeze({
  colorSpace: Object.freeze({
    baseColor: "srgb",
    emissive: "srgb",
    roughness: "linear",
    metalness: "linear",
    normal: "linear",
    ambientOcclusion: "linear",
    metalnessMap: "linear",
    roughnessMap: "linear",
    emissiveMap: "srgb",
    normalMap: "linear",
    aoMap: "linear",
  }),
  pbr: Object.freeze({
    roughness: 0.7,
    metalness: 0.05,
    emissive: 0x071321,
    emissiveIntensity: 0.18,
    clearcoat: 0,
    clearcoatRoughness: 0.2,
    envMapIntensity: 0.8,
  }),
  shadows: Object.freeze({
    mapSize: Object.freeze({ high: 2048, balanced: 1024, low: 512 }),
    camera: Object.freeze({
      near: 0.5,
      far: 60,
      left: -30,
      right: 30,
      top: 30,
      bottom: -30,
    }),
    bias: -0.00015,
    normalBias: 0.02,
    radius: 4,
  }),
  lighting: Object.freeze({
    hdri: Object.freeze({
      enabled: false,
      source: null,
      background: false,
      environmentIntensity: 0.65,
    }),
    hemisphere: Object.freeze({
      skyColor: 0xc4dcff,
      groundColor: 0x152237,
      intensity: 1.35,
    }),
    key: Object.freeze({
      color: 0xffffff,
      intensity: 2.2,
      position: Object.freeze([-5, 12, 8]),
    }),
    toneMapping: "ACESFilmicToneMapping",
    toneMappingExposure: 1.08,
  }),
  featureGates: Object.freeze({
    fog: false,
    planarReflections: false,
    volumetricFog: false,
  }),
  particleCaps: Object.freeze({
    high: 1600,
    balanced: 600,
    low: 150,
  }),
});

export const REALISM_QUALITY_PROFILES = Object.freeze({
  high: Object.freeze({ shadowMapSize: 2048, particleBudget: 1600 }),
  balanced: Object.freeze({ shadowMapSize: 1024, particleBudget: 600 }),
  low: Object.freeze({ shadowMapSize: 512, particleBudget: 150 }),
});

export function getRealismQualityProfile(tier = "balanced") {
  const profile = REALISM_QUALITY_PROFILES[tier];
  if (!profile) throw new RangeError("Unknown realism quality tier: " + tier);
  return profile;
}
