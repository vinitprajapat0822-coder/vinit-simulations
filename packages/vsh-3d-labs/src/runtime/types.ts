import type { ComponentType, ReactNode } from "react";
export type QualityTier = "high" | "balanced" | "low";
export interface LabQualityProfile {
  tier: QualityTier;
  dprCap: number;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  particleBudget: number;
  postProcessingScale: number;
}
export interface LabFrameTelemetry {
  fps: number;
  frameTimeMs: number;
  frameBudgetMs: number;
  budgetUtilization: number;
  drawCalls: number;
  geometries: number;
  textures: number;
  qualityTier: QualityTier;
}
export interface LabSceneProps {
  onReady?: () => void;
  reducedMotion?: boolean;
}
export type LabSceneModule = { default: ComponentType<LabSceneProps> };
export type LabSceneLoader = () => Promise<LabSceneModule>;
export type LabErrorFallback = (error: Error, retry: () => void) => ReactNode;
