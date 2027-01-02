import { useEffect, useMemo } from "react";
import type { Material, Object3D, Texture, WebGLRenderer, WebGLRenderTarget } from "three";

function isTexture(value: unknown): value is Texture {
  return typeof value === "object" && value !== null && "isTexture" in value && value.isTexture === true;
}
function collectTextures(value: unknown, textures: Set<Texture>, visited: Set<object>, depth = 0): void {
  if (isTexture(value)) { textures.add(value); return; }
  if (depth > 4 || typeof value !== "object" || value === null || visited.has(value)) return;
  visited.add(value);
  if (Array.isArray(value)) {
    value.forEach((entry) => collectTextures(entry, textures, visited, depth + 1));
    return;
  }
  Object.values(value).forEach((entry) => collectTextures(entry, textures, visited, depth + 1));
}
function materialList(material: Material | Material[] | undefined): Material[] {
  if (!material) return [];
  return Array.isArray(material) ? material : [material];
}

/** Explicit cleanup for resources created outside R3F's declarative ownership. */
export function disposeObject3D(root: Object3D): void {
  const geometries = new Set<{ dispose: () => void }>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  const visited = new Set<object>();
  root.traverse((object) => {
    const renderable = object as Object3D & {
      geometry?: { dispose: () => void };
      material?: Material | Material[];
    };
    if (renderable.geometry) geometries.add(renderable.geometry);
    materialList(renderable.material).forEach((material) => {
      materials.add(material);
      collectTextures(material, textures, visited);
    });
  });
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
}

export function disposeRenderTarget(target: WebGLRenderTarget | null | undefined): void {
  target?.dispose();
}
export function disposeRenderer(
  renderer: WebGLRenderer | null | undefined,
  options: { forceContextLoss?: boolean } = {}
): void {
  if (!renderer) return;
  renderer.renderLists.dispose();
  renderer.dispose();
  if (options.forceContextLoss === true) renderer.forceContextLoss();
}

export interface DisposalScope {
  add(disposer: () => void): () => void;
  dispose(): void;
  readonly disposed: boolean;
}
export function createDisposalScope(): DisposalScope {
  const disposers: Array<() => void> = [];
  let disposed = false;
  return {
    get disposed() { return disposed; },
    add(disposer) {
      if (disposed) { disposer(); return () => undefined; }
      disposers.push(disposer);
      return () => {
        const index = disposers.indexOf(disposer);
        if (index >= 0) disposers.splice(index, 1);
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const disposer of disposers.splice(0).reverse()) {
        try { disposer(); }
        catch (error) { console.error("[VSH 3D] Resource disposal failed:", error); }
      }
    },
  };
}
export function useDisposalScope(): DisposalScope {
  const scope = useMemo(() => createDisposalScope(), []);
  useEffect(() => () => scope.dispose(), [scope]);
  return scope;
}
