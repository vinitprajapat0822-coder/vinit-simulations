import {
  createElement,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Canvas,
  type CanvasProps,
  type RootState,
} from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { AdaptiveQualityProbe } from "../performance/AdaptiveQualityProbe.js";
import {
  chooseInitialQualityTier,
  QUALITY_PROFILES,
  QualityGovernor,
} from "../performance/qualityGovernor.js";
import { LabQualityContext } from "../performance/qualityContext.js";
import { LabErrorBoundary } from "../runtime/LabErrorBoundary.js";
import { useElementSize } from "../runtime/resize.js";
import {
  useDocumentVisible,
  usePrefersReducedMotion,
} from "../runtime/visibility.js";
import { observeWebGLContext } from "../runtime/webgl.js";
import { Canvas2DFallback, type Canvas2DFallbackDraw } from "./Canvas2DFallback.js";
import type {
  LabFrameTelemetry,
  LabQualityProfile,
  QualityTier,
} from "../runtime/types.js";

export interface LabCanvasProps {
  children: ReactNode;
  ariaLabel: string;
  className?: string;
  style?: CSSProperties;
  camera?: CanvasProps["camera"];
  controls?: boolean;
  initialQuality?: QualityTier;
  fallbackDraw?: Canvas2DFallbackDraw;
  onTelemetry?: (telemetry: LabFrameTelemetry) => void;
  onQualityChange?: (profile: LabQualityProfile) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onError?: (error: Error) => void;
}

function contextFallback(label: string, draw?: Canvas2DFallbackDraw): ReactNode {
  return createElement(
    "div",
    {
      className: "vsh-3d-context-fallback",
      role: "status",
      "aria-live": "polite",
      style: {
        position: "absolute",
        inset: 0,
        zIndex: 3,
        display: "grid",
        gridTemplateRows: "1fr auto",
        background: "#071324",
      },
    },
    createElement(Canvas2DFallback, {
      label,
      ...(draw ? { draw } : {}),
      dprCap: 1,
      className: "vsh-3d-canvas-fallback",
    }),
    createElement("p", {
      style: { margin: 0, padding: "8px 12px", color: "#d4e4f7" },
    }, "WebGL context unavailable. The 2D fallback is active.")
  );
}

export function LabCanvas({
  children,
  ariaLabel,
  className,
  style,
  camera,
  controls = true,
  initialQuality,
  fallbackDraw,
  onTelemetry,
  onQualityChange,
  onContextLost,
  onContextRestored,
  onError,
}: LabCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const contextCleanupRef = useRef<(() => void) | null>(null);
  const visible = useDocumentVisible();
  const reducedMotion = usePrefersReducedMotion();
  const hostSize = useElementSize(hostRef);
  const [contextLost, setContextLost] = useState(false);
  const [contextGeneration, setContextGeneration] = useState(0);
  const [quality, setQuality] = useState<LabQualityProfile>(() => {
    const tier = initialQuality ?? chooseInitialQualityTier();
    return QUALITY_PROFILES[tier];
  });

  const governorRef = useRef<QualityGovernor | null>(null);
  if (governorRef.current === null) {
    governorRef.current = new QualityGovernor(initialQuality ?? chooseInitialQualityTier());
  }

  useEffect(() => () => {
    contextCleanupRef.current?.();
    contextCleanupRef.current = null;
  }, []);

  const handleCreated = useCallback((state: RootState): void => {
    const canvas = state.gl.domElement;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", ariaLabel);
    canvas.setAttribute("tabindex", "0");

    contextCleanupRef.current?.();
    contextCleanupRef.current = observeWebGLContext(canvas, {
      onLost: () => {
        setContextLost(true);
        onContextLost?.();
      },
      onRestored: () => {
        onContextRestored?.();
        setContextLost(false);
        setContextGeneration((current) => current + 1);
      },
    });
  }, [ariaLabel, onContextLost, onContextRestored]);

  const handleQualityChange = useCallback((profile: LabQualityProfile): void => {
    setQuality(profile);
    onQualityChange?.(profile);
  }, [onQualityChange]);

  const fallback = contextFallback(ariaLabel, fallbackDraw);
  const canvasProps: CanvasProps = {
    camera,
    dpr: [1, quality.dprCap],
    shadows: quality.shadowsEnabled,
    frameloop: !visible ? "never" : reducedMotion ? "demand" : "always",
    gl: {
      alpha: false,
      antialias: quality.tier !== "low",
      powerPreference: quality.tier === "low" ? "low-power" : "high-performance",
      preserveDrawingBuffer: false,
    },
    onCreated: handleCreated,
    style: {
      width: "100%",
      height: "100%",
      visibility: contextLost ? "hidden" : "visible",
    },
  };

  const sceneChildren = createElement(Suspense, { fallback: null }, children);

  return createElement(
    "div",
    {
      ref: hostRef,
      className: className ?? "vsh-lab-canvas-host",
      role: "region",
      "aria-label": ariaLabel,
      "data-renderer-state": contextLost ? "context-lost" : "active",
      "data-quality-tier": quality.tier,
      style: {
        position: "relative",
        width: "100%",
        minWidth: 0,
        minHeight: 280,
        height: "100%",
        overflow: "hidden",
        ...style,
      },
    },
    createElement(
      LabQualityContext.Provider,
      { value: quality },
      createElement(
        LabErrorBoundary,
        {
          resetKey: contextGeneration,
          onError,
          fallback: (error, retry) => createElement(
            "div",
            {
              role: "alert",
              className: "vsh-3d-renderer-error",
              style: {
                position: "absolute",
                inset: 0,
                display: "grid",
                gridTemplateRows: "1fr auto",
                background: "#071324",
              },
            },
            createElement(Canvas2DFallback, {
              label: ariaLabel + ". 2D fallback.",
              ...(fallbackDraw ? { draw: fallbackDraw } : {}),
              dprCap: 1,
            }),
            createElement(
              "div",
              { style: { padding: 12, color: "#e8f2ff" } },
              createElement("p", null, "3D renderer failed: " + error.message),
              createElement("button", { type: "button", onClick: retry }, "Retry 3D")
            )
          ),
        },
        createElement(
          Canvas,
          { key: contextGeneration, ...canvasProps },
          createElement(AdaptiveQualityProbe, {
            governor: governorRef.current as QualityGovernor,
            onTelemetry,
            onQualityChange: handleQualityChange,
          }),
          controls
            ? createElement(OrbitControls, {
                makeDefault: true,
                enableDamping: !reducedMotion,
                enablePan: true,
                enableZoom: true,
              })
            : null,
          sceneChildren
        )
      )
    ),
    contextLost ? fallback : null,
    hostSize.width > 0 && hostSize.height > 0
      ? null
      : createElement(
          "span",
          {
            className: "vsh-3d-size-pending",
            "aria-hidden": "true",
            style: { position: "absolute", width: 1, height: 1, overflow: "hidden" },
          },
          "Waiting for scene size"
        )
  );
}
