import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  REALISM_TOKENS,
  REALISM_QUALITY_PROFILES,
  resolveRealismFeatureGates
} from "../../../core/RealismTokens.js";
import { QUALITY_PROFILES } from "../src/performance/qualityGovernor.ts";

const TIERS = ["high", "balanced", "low"];

test("realism quality profiles exactly match the 3D labs qualityGovernor", () => {
  for (const tier of TIERS) {
    assert.deepEqual(REALISM_QUALITY_PROFILES[tier], QUALITY_PROFILES[tier]);
    assert.deepEqual(REALISM_TOKENS.qualityProfiles[tier], QUALITY_PROFILES[tier]);
    assert.equal(REALISM_TOKENS.shadows.mapSize[tier], QUALITY_PROFILES[tier].shadowMapSize);
    assert.equal(REALISM_TOKENS.particleCaps[tier], QUALITY_PROFILES[tier].particleBudget);
  }
});

test("PBR color-space, environment and ACES defaults are explicit", () => {
  assert.equal(REALISM_TOKENS.colorSpace.output, "SRGBColorSpace");
  assert.equal(REALISM_TOKENS.colorSpace.baseColor, "srgb");
  assert.equal(REALISM_TOKENS.colorSpace.emissive, "srgb");
  for (const channel of ["roughness", "metalness", "normal", "ambientOcclusion"]) {
    assert.equal(REALISM_TOKENS.colorSpace[channel], "linear");
    assert.equal(REALISM_TOKENS.colorSpace.threeTextureColorSpace[channel], "NoColorSpace");
  }
  assert.equal(REALISM_TOKENS.colorSpace.threeTextureColorSpace.baseColor, "SRGBColorSpace");
  assert.equal(REALISM_TOKENS.colorSpace.threeTextureColorSpace.emissive, "SRGBColorSpace");
  assert.equal(REALISM_TOKENS.lighting.hdri.enabled, false);
  assert.equal(REALISM_TOKENS.lighting.hdri.source, null);
  assert.equal(REALISM_TOKENS.pbr.normalScale, 1);
  assert.equal(REALISM_TOKENS.pbr.aoMapIntensity, 1);
  assert.equal(REALISM_TOKENS.lighting.toneMapping, "ACESFilmicToneMapping");
});

test("fog, planar reflections and volumetric fog are opt-in and default off", async () => {
  const defaults = {
    fog: false,
    planarReflections: false,
    volumetricFog: false
  };
  assert.deepEqual(REALISM_TOKENS.featureGates, defaults);
  assert.deepEqual(resolveRealismFeatureGates(), defaults);
  assert.deepEqual(resolveRealismFeatureGates({ features: { fog: true } }), {
    ...defaults,
    fog: true
  });
  assert.deepEqual(resolveRealismFeatureGates({ planarReflections: true, volumetricFog: true }), {
    ...defaults,
    planarReflections: true,
    volumetricFog: true
  });

  const engineSource = await readFile(new URL("../../../core/RealismEngine.js", import.meta.url), "utf8");
  assert.match(engineSource, /outputColorSpace\s*=\s*THREE\[REALISM_TOKENS\.colorSpace\.output\]/);
  assert.match(engineSource, /features:\s*resolveRealismFeatureGates\(options\)/);
  assert.match(engineSource, /this\.scene\.fog\s*=\s*this\.options\.features\.fog\s*\?\s*new THREE\.FogExp2/);
  assert.match(engineSource, /:\s*null;/);
});
