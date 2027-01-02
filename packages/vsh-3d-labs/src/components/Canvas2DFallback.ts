import { createElement, useEffect, useRef } from "react";
import type { RefObject } from "react";

export interface Canvas2DFallbackFrame {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  pixelRatio: number;
  timeSeconds: number;
}
export type Canvas2DFallbackDraw = (frame: Canvas2DFallbackFrame) => void;
export interface Canvas2DFallbackOptions { animate?: boolean; dprCap?: number; }
export interface Canvas2DFallbackProps extends Canvas2DFallbackOptions {
  label: string;
  draw?: Canvas2DFallbackDraw;
  className?: string;
}

function drawUnavailableMessage({ context, width, height }: Canvas2DFallbackFrame): void {
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#071324";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#e8f2ff";
  context.font = "600 14px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("3D renderer unavailable", width / 2, height / 2 - 10);
  context.fillStyle = "#a9bdd5";
  context.font = "12px system-ui, sans-serif";
  context.fillText("Use the lab's accessible controls and calculated results.", width / 2, height / 2 + 14);
}

function startFallbackCanvas(
  canvas: HTMLCanvasElement,
  draw: Canvas2DFallbackDraw,
  animate: boolean,
  dprCap: number
): () => void {
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return () => undefined;
  let disposed = false;
  let frameId = 0;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;

  const render = (time: number): void => {
    if (disposed || document.hidden) return;
    const rect = canvas.getBoundingClientRect();
    const nextWidth = Math.max(1, Math.round(rect.width));
    const nextHeight = Math.max(1, Math.round(rect.height));
    const nextRatio = Math.min(window.devicePixelRatio || 1, dprCap);
    if (nextWidth !== width || nextHeight !== height || nextRatio !== pixelRatio) {
      width = nextWidth;
      height = nextHeight;
      pixelRatio = nextRatio;
      canvas.width = Math.max(1, Math.round(width * pixelRatio));
      canvas.height = Math.max(1, Math.round(height * pixelRatio));
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    }
    draw({ context, width, height, pixelRatio, timeSeconds: time / 1000 });
    if (animate) frameId = window.requestAnimationFrame(render);
  };

  const schedule = (): void => {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = window.requestAnimationFrame(render);
  };
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
  observer?.observe(canvas);
  if (!observer) window.addEventListener("resize", schedule, { passive: true });
  const handleVisibility = (): void => {
    if (document.hidden) {
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = 0;
    } else schedule();
  };
  document.addEventListener("visibilitychange", handleVisibility);
  schedule();

  return () => {
    if (disposed) return;
    disposed = true;
    if (frameId) window.cancelAnimationFrame(frameId);
    observer?.disconnect();
    if (!observer) window.removeEventListener("resize", schedule);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}

export function useCanvas2DFallback(
  draw: Canvas2DFallbackDraw = drawUnavailableMessage,
  options: Canvas2DFallbackOptions = {}
): RefObject<HTMLCanvasElement | null> {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animate = options.animate ?? false;
  const dprCap = options.dprCap ?? 1.25;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return startFallbackCanvas(canvas, draw, animate, dprCap);
  }, [draw, animate, dprCap]);
  return canvasRef;
}

export function Canvas2DFallback({
  label,
  draw = drawUnavailableMessage,
  animate = false,
  dprCap = 1.25,
  className,
}: Canvas2DFallbackProps) {
  const canvasRef = useCanvas2DFallback(draw, { animate, dprCap });
  return createElement("canvas", {
    ref: canvasRef,
    className: className ?? "vsh-3d-canvas-fallback",
    role: "img",
    "aria-label": label,
    style: { display: "block", width: "100%", height: "100%" },
  });
}
