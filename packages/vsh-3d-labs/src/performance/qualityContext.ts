import { createContext, useContext } from "react";
import type { LabQualityProfile } from "../runtime/types.js";
import { QUALITY_PROFILES } from "./qualityGovernor.js";

/** Read the current quality budgets from a component inside LabCanvas. */
export const LabQualityContext = createContext<LabQualityProfile>(
  QUALITY_PROFILES.balanced
);

export function useLabQualityProfile(): LabQualityProfile {
  return useContext(LabQualityContext);
}
