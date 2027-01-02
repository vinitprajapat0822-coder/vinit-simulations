export interface WebGLContextLifecycle {
  onLost?: (event: WebGLContextEvent) => void;
  onRestored?: (event: WebGLContextEvent) => void;
}

/** Keep the renderer canvas mounted while lost so the browser can restore it. */
export function observeWebGLContext(
  canvas: HTMLCanvasElement,
  lifecycle: WebGLContextLifecycle
): () => void {
  const handleLost = (event: Event): void => {
    const contextEvent = event as WebGLContextEvent;
    contextEvent.preventDefault();
    lifecycle.onLost?.(contextEvent);
  };
  const handleRestored = (event: Event): void =>
    lifecycle.onRestored?.(event as WebGLContextEvent);

  canvas.addEventListener("webglcontextlost", handleLost, false);
  canvas.addEventListener("webglcontextrestored", handleRestored, false);
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener("webglcontextlost", handleLost, false);
    canvas.removeEventListener("webglcontextrestored", handleRestored, false);
  };
}
