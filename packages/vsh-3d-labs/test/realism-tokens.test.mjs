import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { REALISM_TOKENS, REALISM_QUALITY_PROFILES } from "../../../core/RealismTokens.js";
import { QUALITY_PROFILES } from "../src/performance/qualityGovernor.ts";

test("realism shadow and particle budgets match qualityGovernor profiles", () => {
  for (const tier of ["high", "balanced", "low"]) {
    assert.equal(REALISM_QUALITY_PROFILES[tier].shadowMapSize, QUALITY_PROFILES[tier].shadowMapSize);
    assert.equal(REALISM_QUALITY_PROFILES[tier].particleBudget, QUALITY_PROFILES[tier].particleBudget);
    assert.equal(REALISM_TOKENS.shadows.mapSize[tier], QUALITY_PROFILES[tier].shadowMapSize);
    assert.equal(REALISM_TOKENS.particleCaps[tier], QUALITY_PROFILES[tier].particleBudget);
  }
});

test("fog, planar reflections and volumetric fog are disabled by default", async () => {
  assert.deepEqual(REALISM_TOKENS.featureGates, {
    fog: false,
    planarReflections: false,
    volumetricFog: false,
  });
  const engineSource = await readFile(new URL("../../../core/RealismEngine.js", import.meta.url), "utf8");
  assert.match(engineSource, /fog: options\.features\?\.fog === true \|\| options\.fog === true/);
  assert.match(engineSource, /this\.scene\.fog = this\.options\.features\.fog\s*\?/);
});
