import { useEffect, useState, type RefObject } from "react";
export interface ElementSize { width: number; height: number; }
const ZERO_SIZE: ElementSize = { width: 0, height: 0 };

export function useElementSize<T extends Element>(targetRef: RefObject<T | null>): ElementSize {
  const [size, setSize] = useState<ElementSize>(ZERO_SIZE);
  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;
    let active = true;
    const measure = (): void => {
      if (!active) return;
      const rect = target.getBoundingClientRect();
      const next = {
        width: Math.max(0, Math.round(rect.width)),
        height: Math.max(0, Math.round(rect.height)),
      };
      setSize((current) =>
        current.width === next.width && current.height === next.height ? current : next
      );
    };
    measure();
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(measure);
      observer.observe(target);
      return () => { active = false; observer.disconnect(); };
    }
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      active = false;
      window.removeEventListener("resize", measure);
    };
  }, [targetRef]);
  return size;
}
