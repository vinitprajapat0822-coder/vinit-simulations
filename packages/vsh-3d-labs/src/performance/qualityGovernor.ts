import type { LabQualityProfile, QualityTier } from "../runtime/types.js";

export const TARGET_FRAME_BUDGET_MS = 1000 / 60;
const PROFILE_ORDER: QualityTier[] = ["low", "balanced", "high"];
export const QUALITY_PROFILES: Record<QualityTier, LabQualityProfile> = {
  high: { tier: "high", dprCap: 2, shadowsEnabled: true, shadowMapSize: 2048, particleBudget: 1600, postProcessingScale: 1 },
  balanced: { tier: "balanced", dprCap: 1.5, shadowsEnabled: true, shadowMapSize: 1024, particleBudget: 600, postProcessingScale: 0.75 },
  low: { tier: "low", dprCap: 1, shadowsEnabled: false, shadowMapSize: 512, particleBudget: 150, postProcessingScale: 0.5 },
};
export interface DeviceHints {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  saveData?: boolean;
}
export function readDeviceHints(): DeviceHints {
  if (typeof navigator === "undefined") return {};
  const extendedNavigator = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return {
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: extendedNavigator.deviceMemory,
    saveData: extendedNavigator.connection?.saveData === true,
  };
}
export function chooseInitialQualityTier(hints: DeviceHints = readDeviceHints()): QualityTier {
  if (
    hints.saveData === true ||
    (hints.hardwareConcurrency !== undefined && hints.hardwareConcurrency <= 4) ||
    (hints.deviceMemory !== undefined && hints.deviceMemory <= 4)
  ) return "low";
  if (
    (hints.hardwareConcurrency !== undefined && hints.hardwareConcurrency <= 8) ||
    (hints.deviceMemory !== undefined && hints.deviceMemory <= 8)
  ) return "balanced";
  return "high";
}

/** Two unhealthy windows downgrade; four healthy windows permit one step up. */
export class QualityGovernor {
  private tier: QualityTier;
  private frameWindow: number[] = [];
  private unhealthyWindows = 0;
  private healthyWindows = 0;

  public constructor(initialTier: QualityTier = chooseInitialQualityTier()) {
    this.tier = initialTier;
  }
  public getProfile(): LabQualityProfile {
    return QUALITY_PROFILES[this.tier];
  }
  public observeFrame(frameTimeMs: number): LabQualityProfile | null {
    if (!Number.isFinite(frameTimeMs) || frameTimeMs < 0) return null;
    this.frameWindow.push(frameTimeMs);
    if (this.frameWindow.length < 30) return null;
    const average = this.frameWindow.reduce((total, value) => total + value, 0) / this.frameWindow.length;
    this.frameWindow = [];

    if (average > TARGET_FRAME_BUDGET_MS * 1.15) {
      this.unhealthyWindows += 1;
      this.healthyWindows = 0;
    } else if (average < TARGET_FRAME_BUDGET_MS * 0.8) {
      this.healthyWindows += 1;
      this.unhealthyWindows = 0;
    } else {
      this.unhealthyWindows = 0;
      this.healthyWindows = 0;
    }

    let nextTier = this.tier;
    if (this.unhealthyWindows >= 2) {
      nextTier = this.stepDown();
      this.unhealthyWindows = 0;
    } else if (this.healthyWindows >= 4) {
      nextTier = this.stepUp();
      this.healthyWindows = 0;
    }
    if (nextTier === this.tier) return null;
    this.tier = nextTier;
    return this.getProfile();
  }
  private stepDown(): QualityTier {
    const index = PROFILE_ORDER.indexOf(this.tier);
    return PROFILE_ORDER[Math.max(0, index - 1)] ?? "low";
  }
  private stepUp(): QualityTier {
    const index = PROFILE_ORDER.indexOf(this.tier);
    return PROFILE_ORDER[Math.min(PROFILE_ORDER.length - 1, index + 1)] ?? "high";
  }
}
