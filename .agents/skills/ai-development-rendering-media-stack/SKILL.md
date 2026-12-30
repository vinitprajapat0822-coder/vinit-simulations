---
name: ai-development-rendering-media-stack
description: >
  Reusable technical stack and implementation rules for new TypeScript web/3D projects,
  Three.js and React Three Fiber scenes, GLSL/WGSL shaders, PBR rendering, physics,
  incremental shader prompting, programmatic motion graphics, audio/video automation,
  and safe tool/package selection. Do not use this skill to migrate or override an existing
  repository's architecture; repository-specific AGENTS.md rules always win.
version: "1.0.0"
author: "VSH project"
tags:
  - typescript
  - threejs
  - react-three-fiber
  - shaders
  - pbr
  - physics
  - video
  - media-automation
  - ffmpeg
  - whisper
  - librosa
---

# AI Development, Rendering and Media Automation

Read the repository catalog at docs/AI_DEVELOPMENT_RENDERING_MEDIA_STACK.md for verified packages, links, compatibility notes and technique constraints.

## Precedence

1. Read the target repository's AGENTS.md and local architecture rules first.
2. Existing architecture wins. This skill is the default only for new projects or explicitly approved new subsystems.
3. VSH must remain vanilla HTML/CSS/JavaScript with existing Canvas/SVG/Three.js integration. This skill does not authorize React migration, dependencies, bundlers or runtime changes in VSH.
4. Never claim a package, MCP server, skill, browser, render, test or deployment was installed/executed without observed tool evidence.

## Core standards

- New multi-file web/3D projects use TypeScript with tsconfig strict=true.
- Use Three.js + @react-three/fiber + @react-three/drei for the default React web 3D stack.
- Pair R3F major with the React major: stable R3F 9 + React 19; R3F 8 + React 18. Treat R3F 10 as pre-release unless status is rechecked.
- Use @react-three/rapier for rigid bodies/collisions and three-mesh-bvh for accelerated mesh ray queries.
- Do not call BVH raycasting “ray tracing.” Choose and identify the actual rendering/query method.
- Use GLSL for WebGL and WGSL/TSL for WebGPU. Keep shaders modular. Check glslify's bundler integration/maintenance or use three-custom-shader-material when extending Three materials.
- Babylon.js is opt-in only for explicit native WebXR, Havok or engine/editor requirements.
- Verify package name, stable tag, peers, engines, release activity, license and security before each install. Commit lockfiles.

## Incremental 3D and shader workflow

Do one subsystem per pass, with an executable or browser-based check after each:

1. Geometry: silhouette, topology, instancing, subdivision/GLB pipeline.
2. Materials: PBR maps, correct color-space and channel semantics, roughness/normal detail, clearcoat.
3. Lighting: HDRI, soft shadows, emissive sources.
4. Atmosphere: fog, planar reflections and bounded godrays.
5. Post/FX: restrained bloom, grade, motion blur and particles.
6. Camera/animation: IK, keyframes and motion only after geometry/materials hold up.

For every pass: record baseline, change one coherent concern, typecheck/build, launch, compare a fixed view, inspect logs, measure draw calls/frame time, retain or revert, then proceed.

## Mandatory realism vocabulary with concrete implementation

- PBR: MeshStandardMaterial / MeshPhysicalMaterial and correctly authored maps.
- Soft shadows: bounded shadow map size, light frustum and bias; measure shadow cost.
- HDRI: environment map for image-based lighting; balance exposure with key/fill lights.
- Planar reflection: bounded reflection render target for wet asphalt/ice/water.
- Volumetric fog/godrays: distinguish cheap scene fog from screen-space raymarching.
- Particles: pooled/instanced effects with capped count/lifetime/spawn/overdraw.
- Color grading: apply only after exposure/material/lighting are balanced.
- Clearcoat: use MeshPhysicalMaterial clearcoat and clearcoatRoughness for automotive finish.
- Asphalt/foliage: use differentiated PBR layers, instancing and optional vertex wind deformation.
- Cloth: use a real cloth solver/constraints or baked animation; Rapier rigid-body integration is not equivalent.
- IK: specify the skeleton, joints, target, limits and solve method; test foot/hand contacts.
- Terrain: seeded noise + splat weights + spline roads + deterministic scatter + LOD/chunk streaming.
- Ocean: Gerstner displacement plus foam and a physics-sampled height field for buoyancy.

## Mandatory QA

- 60 FPS implies 16.67 ms per frame; treat this as a measured target, not an unverified guarantee.
- Check CPU/GPU frame time, draw calls, triangles, shader cost, overdraw, texture memory and thermal behavior.
- Test mobile and desktop with adaptive quality; add 2D/HTML fallback and WebGL-context-loss handling.
- Test keyboard focus, screen-reader path, touch target sizing, reduced motion, responsive layout and contrast.
- Leva is dev-tuning UI. r3f-perf is a performance overlay. @react-three/a11y is supplemental; semantic DOM controls remain required.

## Media automation

Use Python for Manim, Librosa and Whisper; use FFmpeg as an external native binary. Use Remotion (React/TS) or HyperFrames (HTML-to-video) for deterministic compositions.

Pipeline: authorized media ingest → storyboard/shot plan → narration/audio → Whisper transcript correction → Librosa beat candidates → hand-audited sync map → Remotion/HyperFrames composition → FFmpeg encode/mux/subtitles → full playback and audio QA.

Do not treat machine transcription or beat detection as ground truth. Correct names, terms and timecodes by listening. Check codec, pixel format, frame rate, duration, subtitle alignment, black frames, clipping and A/V sync.

## Device safety

- Never mass-remove packages from a viral list.
- Verify exact package ID and OS/device compatibility first.
- Prefer disable/hide over uninstall; protect system UI, launcher, Settings, package installer, permission controller, telephony, connectivity, accessibility, security and update components.
- Have a tested recovery route before making changes. Stop on uncertain classifications.
- Shizuku wireless-debugging startup normally requires Android 11+; older Android versions may require computer-assisted startup. Recheck official docs per OS version.

## Separate reference: Obscura

Obscura is not a rendering package. Consult .agents/skills/obscura-agent-browser/REFERENCE.md only when the task explicitly concerns browser automation/MCP. Match the clip to the exact repository first; isolate the browser agent, keep credentials and sensitive accounts out of its environment, and require approval before external side effects.

## Source of truth

Use docs/AI_DEVELOPMENT_RENDERING_MEDIA_STACK.md for package inventory, current verification snapshot, source videos, quarantine aliases and official links. Update this catalog only after checking upstream sources. Never turn ASR-garbled phrases into installable package names.
