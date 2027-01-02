import { useFrameTelemetry, type FrameTelemetryOptions } from "./FrameTelemetry.js";
export function AdaptiveQualityProbe(props: FrameTelemetryOptions) {
  useFrameTelemetry(props);
  return null;
}
