import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { TARGET_FRAME_BUDGET_MS, QualityGovernor } from "./qualityGovernor.js";
import type { LabFrameTelemetry, LabQualityProfile } from "../runtime/types.js";

export interface FrameTelemetryOptions {
  governor: QualityGovernor;
  onTelemetry?: (telemetry: LabFrameTelemetry) => void;
  onQualityChange?: (profile: LabQualityProfile) => void;
}
export function useFrameTelemetry({
  governor, onTelemetry, onQualityChange,
}: FrameTelemetryOptions): void {
  const { gl } = useThree();
  const elapsedMs = useRef(0);
  const frameCount = useRef(0);
  const accumulatedFrameMs = useRef(0);

  useFrame((_state, deltaSeconds) => {
    const frameTimeMs = Math.max(0, deltaSeconds * 1000);
    const changedProfile = governor.observeFrame(frameTimeMs);
    if (changedProfile) onQualityChange?.(changedProfile);

    elapsedMs.current += frameTimeMs;
    accumulatedFrameMs.current += frameTimeMs;
    frameCount.current += 1;
    if (elapsedMs.current < 500) return;

    const averageFrameTimeMs = accumulatedFrameMs.current / Math.max(1, frameCount.current);
    const fps = (frameCount.current * 1000) / elapsedMs.current;
    onTelemetry?.({
      fps,
      frameTimeMs: averageFrameTimeMs,
      frameBudgetMs: TARGET_FRAME_BUDGET_MS,
      budgetUtilization: averageFrameTimeMs / TARGET_FRAME_BUDGET_MS,
      drawCalls: gl.info.render.calls,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      qualityTier: governor.getProfile().tier,
    });
    elapsedMs.current = 0;
    frameCount.current = 0;
    accumulatedFrameMs.current = 0;
  });
}
