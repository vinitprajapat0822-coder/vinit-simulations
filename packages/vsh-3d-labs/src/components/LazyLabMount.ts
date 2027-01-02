import {
  StrictMode, Suspense, createElement, lazy, useMemo, type ReactNode,
} from "react";
import { createRoot, type Root } from "react-dom/client";
import { LabErrorBoundary } from "../runtime/LabErrorBoundary.js";
import type { LabSceneLoader, LabSceneProps } from "../runtime/types.js";

export interface LazyLabMountProps {
  loadScene: LabSceneLoader;
  sceneProps?: LabSceneProps;
  fallback?: ReactNode;
  className?: string;
  onError?: (error: Error) => void;
  resetKey?: string | number;
}
function defaultLoadingFallback(): ReactNode {
  return createElement(
    "div",
    { className: "vsh-3d-loading", role: "status", "aria-live": "polite" },
    "Loading interactive 3D lab…"
  );
}

/** The scene module is fetched only after its owning static route invokes this mount. */
export function LazyLabMount({
  loadScene, sceneProps, fallback, className, onError, resetKey,
}: LazyLabMountProps) {
  const LazyScene = useMemo(() => lazy(loadScene), [loadScene]);
  return createElement(
    LabErrorBoundary,
    { resetKey, onError: (error) => onError?.(error) },
    createElement(
      "div",
      { className: className ?? "vsh-lazy-lab-mount", "aria-busy": true },
      createElement(
        Suspense,
        { fallback: fallback ?? defaultLoadingFallback() },
        createElement(LazyScene, sceneProps ?? {})
      )
    )
  );
}

export interface MountLazyLabOptions extends Omit<LazyLabMountProps, "loadScene"> {
  autoDisposeOnPageHide?: boolean;
}
export function mountLazyLabRoute(
  target: HTMLElement | string,
  loadScene: LabSceneLoader,
  options: MountLazyLabOptions = {}
): () => void {
  const host = typeof target === "string"
    ? document.querySelector<HTMLElement>(target)
    : target;
  if (!(host instanceof HTMLElement)) {
    throw new Error("mountLazyLabRoute requires an existing HTMLElement host.");
  }

  const root: Root = createRoot(host);
  let disposed = false;
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.unmount();
    if (options.autoDisposeOnPageHide !== false) window.removeEventListener("pagehide", dispose);
  };

  root.render(createElement(
    StrictMode,
    null,
    createElement(LazyLabMount, {
      loadScene,
      ...(options.sceneProps ? { sceneProps: options.sceneProps } : {}),
      ...(options.fallback ? { fallback: options.fallback } : {}),
      ...(options.className ? { className: options.className } : {}),
      ...(options.onError ? { onError: options.onError } : {}),
      ...(options.resetKey !== undefined ? { resetKey: options.resetKey } : {}),
    })
  ));

  if (options.autoDisposeOnPageHide !== false) {
    window.addEventListener("pagehide", dispose, { once: true });
  }
  return dispose;
}
