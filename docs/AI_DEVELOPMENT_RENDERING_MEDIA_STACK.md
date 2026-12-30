# AI Development, 3D Rendering & Media Automation Stack

**Version:** 1.0.0  
**Research snapshot:** 30 December 2026  
**Repository:** Vinit Simulation Hub  
**Status:** Reusable engineering reference; no runtime packages installed by this document.

## 0. Scope and precedence

This catalog is a reusable default for **new standalone web/3D projects and explicitly approved media-automation projects**. It is not permission to migrate Vinit Simulation Hub (VSH) to React, TypeScript, a bundler, a new renderer, or a new dependency.

VSH's root AGENTS.md remains authoritative: preserve its current vanilla HTML/CSS/JavaScript architecture; protect catalog.js, simulation engines, scientific calculations, PYQ records, Supabase, V-AI and student state. Existing VSH work must use its current Canvas/SVG/Three.js integration points and only add dependencies with explicit task-specific approval. The TypeScript + R3F standard below applies to new projects, not a retroactive rewrite of VSH.

Obscura is documented separately in [the Obscura reference](../.agents/skills/obscura-agent-browser/REFERENCE.md). It is an agent-browser/runtime concern, not part of the visual-rendering stack.

## 1. Core language and project standards

| Area | Default | Constraints |
|---|---|---|
| New multi-file web/3D projects | TypeScript, strict mode | tsconfig strict=true; no implicit any; typed API boundaries; avoid untyped JS. |
| Existing VSH runtime | Vanilla HTML/CSS/JavaScript | Preserve current code architecture and module boundaries. |
| Browser 3D | TypeScript + Three.js | Prefer WebGLRenderer for broad current browser support unless WebGPU is a deliberate requirement. |
| React-based 3D | TypeScript + React + React Three Fiber + Drei | Match R3F major to React major; lock tested versions. |
| WebGL shader code | GLSL | Keep shader sources modular; use glslify only where the build system supports it, or Custom Shader Material where preserving Three material behavior matters. |
| WebGPU shader code | WGSL / Three.js TSL | Use a WebGPU-compatible renderer and APIs. Do not assume GLSL WebGL materials are drop-in compatible with WebGPU. |
| Media automation / mathematical animation | Python | Manim, Librosa and Whisper belong in isolated Python environments; FFmpeg is an external executable. |
| Programmatic video composition | TypeScript / React or HTML/CSS | Remotion for React/TS compositions; HyperFrames for deterministic HTML-to-video scenes. |

### TypeScript gate

For a new TypeScript project, require:

- tsconfig compilerOptions.strict = true.
- Explicit types for scene data, component props, animation state, worker messages and API responses.
- No use of any as a convenient escape hatch; use unknown and validate.
- Typecheck, lint, build and focused tests before accepting a pass.
- Package/lockfile consistency and tested Node/package-manager versions.

Do not introduce TypeScript into an existing vanilla VSH file just to satisfy this cross-project default.

## 2. Mandatory web 3D stack for new projects

### Primary renderer

- Three.js: scene graph, cameras, geometries, materials, lighting and renderer.
- React Three Fiber: React renderer for Three.js; build reusable scene components.
- @react-three/drei: reusable cameras, controls, loaders, environment helpers, instancing and scene utilities.
- React: use the React major required by the chosen Fiber major.
- Babylon.js is an exception, not a parallel default. Choose it only when a task explicitly requires its native WebXR, built-in Havok integration, or engine/editor workflow.

### Verified compatibility snapshot

Observed package metadata on 30 December 2026:

| Package | Observed stable / current version | Compatibility or caveat | Official reference |
|---|---:|---|---|
| @react-three/fiber | 9.8.2 | Fiber 9 pairs with React 19; Fiber 8 pairs with React 18. | https://r3f.docs.pmnd.rs/getting-started/installation |
| @react-three/drei | 10.7.9 latest tag | 11.0.0-alpha.8 is a pre-release; do not select alpha as production default. | https://www.npmjs.com/package/@react-three/drei |
| @react-three/rapier | 2.2.0 | v2 supports Fiber 9 + React 19; React 18 projects should check the v1/Fiber 8 pairing. | https://pmndrs.github.io/react-three-rapier/ |
| three-mesh-bvh | 0.10.1 | BVH acceleration for raycasting/spatial queries; does not implement full path-traced lighting. | https://www.npmjs.com/package/three-mesh-bvh |
| three-custom-shader-material | 6.4.0 | Extends standard Three.js materials with custom shader code; check current Three.js compatibility. | https://www.npmjs.com/package/three-custom-shader-material |
| gsap | 3.15.1 stable tag | 4.0.0-beta.6 was visible as beta; stay on stable unless a task explicitly chooses beta. | https://www.npmjs.com/package/gsap |
| three.quarks | 0.18.0 | Published vanilla Three.js particle library; package README metadata was sparse, so evaluate docs/examples before adoption. | https://www.npmjs.com/package/three.quarks |
| @react-three/a11y | 3.0.1 in inspected package metadata | R3F accessibility helpers; keep semantic DOM controls as the primary accessible interface. | https://github.com/pmndrs/react-three-a11y |

Versions are a research snapshot, not a promise that these remain latest. Before every installation, resolve npm dist-tags, peerDependencies, engines, release activity, security advisories, license and the exact target framework versions. Commit a lockfile. Never install a package only because a short video named it.

### Physics and spatial queries

- Use @react-three/rapier for rigid bodies, colliders, contacts and collision-driven game interactions.
- Use three-mesh-bvh to accelerate mesh raycasting, nearest-point and spatial intersection queries on dense geometry.
- Keep scientific equations and authoritative simulation state in deterministic application code. A visual physics engine is not automatically an authority for scientific calculations.
- Rapier rigid-body support does not automatically provide a complete deformable cloth, soft-body or buoyancy system. Implement those separately and validate them.

## 3. Geometry, asset preparation and world construction

| Technique | Implementation guidance | Constraint / test |
|---|---|---|
| Procedural instancing | Use Three.js InstancedMesh or Drei Instances for repeated trees, buildings, rocks, lights and props. | Reduce draw calls; verify per-instance transforms, culling and memory. |
| Subdivision surfaces | Prefer authoring/retopology and subdivision in Blender; export a clean GLB. Use runtime subdivision only for bounded meshes. | Polygon count and mobile GPU cost can grow rapidly. Test silhouette and normal continuity. |
| gltfjsx | Convert GLTF/GLB into declarative R3F JSX components. | Regenerate after asset changes; inspect generated node/material names and asset loading. https://github.com/pmndrs/gltfjsx |
| glTF-Transform / gltfpack | Optimize GLB assets: prune unused nodes, deduplicate, compress geometry/textures, and inspect output. | Keep source assets; compare visual fidelity, load time and decoded GPU memory. https://github.com/donmccurdy/glTF-Transform and https://github.com/zeux/meshoptimizer |
| Procedural geometry | Create typed BufferGeometry attributes and deterministic seeded generation. | Validate bounds, indices, normals, UVs, topology and disposal. |
| Terrain noise | Perlin/Simplex-style seeded noise for height fields and biome masks. | Avoid seams between chunks; validate collision height and deterministic seeds. |
| Spline roads / paths | Spline curves for roads, tracks, camera rails and water channels. | Validate tangent continuity, banking, vehicle alignment and junctions. |
| Splat mapping | Blend terrain materials using weight maps (e.g., grass, dirt, rock, snow). | Weights must be normalized; texture sampling and shader cost must be profiled. |
| Poisson-disk scattering | Distribute trees, foliage and props with minimum spacing. | Use deterministic seeds, biome masks, slope checks and density limits. |
| Chunk streaming | Load/unload world tiles with LOD, frustum culling and bounded asset caches. | Test seams, memory pressure, teleport/fast traversal and stale async loads. |
| Foliage / wind | Instanced foliage plus vertex-shader wind displacement with per-instance phase/height variation. | Avoid whole-object uniform waving; preserve roots and collision proxies. |

## 4. Materials and the PBR realism pass

Use actual material parameters and texture semantics—not unmeasurable terms like “make it realistic”.

### PBR material rules

- Base colour/albedo: authored in sRGB; verify color-space conversion.
- Normal, roughness, metalness, AO and masks: linear data textures, not sRGB colour.
- Use MeshStandardMaterial for standard metallic-roughness materials.
- Use MeshPhysicalMaterial when a physical extension is needed, such as clearcoat or transmission.
- Use roughness variation and normal detail to make asphalt, brick, snow, ice, painted metal and foliage read differently.
- Keep texture resolution, anisotropy, mipmaps and compression proportional to viewing distance and device budget.

### Named effects and when to use them

| Name | Concrete use | Technical limitation |
|---|---|---|
| PBR | Base colour + metalness + roughness + normal maps; optionally AO and emissive maps. | Texture authoring and colour space must be correct. |
| Clear coat | MeshPhysicalMaterial clearcoat / clearcoatRoughness for automotive lacquer or wet coatings. | Not a substitute for correct base roughness/lighting. |
| Asphalt | Albedo, tiling normal and roughness maps; cracks, aggregate and wetness masks. | Avoid obvious repeating texture; use macro variation and decals carefully. |
| Foliage | Alpha-tested/cutout leaf cards or instanced geometry, double-sided material where needed, wind vertex deformation. | Overdraw and transparent sorting can dominate mobile cost. |
| Emissive | Emissive map/material for LEDs, signs, windows, lamps and lava. | Emission does not illuminate other objects by itself; use lights or GI approximation. |
| Subsurface scattering (SSS) | Use for backlit snow/wax/skin-like materials where physically relevant. | Expensive approximation; tune scale and thickness, do not apply globally. |
| Roughness / normal maps | Separate polished ice, packed snow, wet asphalt and tyres. | Wrong channel/color-space interpretation ruins the material response. |
| Ambient occlusion | N8AO / SSAO or a baked AO map to add contact depth. | Screen-space AO can halo, flicker and cost GPU time; use a quality toggle. |

Useful package names:
- N8AO package: n8ao — https://github.com/N8python/n8ao
- Three.js custom material extension: three-custom-shader-material — https://github.com/FarazzShaikh/THREE-CustomShaderMaterial

## 5. Lighting, reflections and atmosphere

### Lighting order

1. Establish exposure and a coherent environment before adding effects.
2. Use an HDRI environment map for image-based lighting/reflections; in R3F, Drei Environment is a common helper.
3. Add key/fill/rim lights with plausible direction, intensity and falloff.
4. Enable soft shadows selectively; prefer baked/static shadows for static world details.
5. Use emissive maps for light sources and actual light objects where spill illumination matters.
6. Re-check exposure, tone mapping and material response after each lighting change.

### Planar reflections

- Planar reflection is a render-to-texture reflection of a plane (e.g., wet road, ice, mirror-like water).
- Use only where the surface contributes materially to the shot.
- Bound reflection resolution, update frequency, clipping plane and visible distance.
- Use probes/cubemaps or screen-space approximations for other surfaces when cheaper.
- Test reflection recursion, artifacts and cost on mobile GPUs.

### Volumetric fog and god rays

- Use distance/height fog for cheap atmospheric depth.
- Use screen-space raymarching/godrays only for visible shafts of light that justify their cost.
- Verified package candidate: three-good-godrays — https://github.com/Ameobea/three-good-godrays
- Do not claim this package is a general volumetric fog engine; its README describes screen-space raymarched godrays using pmndrs postprocessing.
- Add density, height, scattering, anisotropy and depth-fade parameters only where the chosen implementation actually exposes them.

## 6. Post-processing and particle effects

### Post-processing

- @react-three/postprocessing wraps the pmndrs postprocessing library for R3F.
- Use a single deliberate effect chain: tone mapping / exposure, restrained bloom, vignette only when composition needs it, and an authored colour grade.
- Optional N8AO for AO; compare enabled/disabled screenshots.
- Motion blur is optional and should be restricted to camera/object motion where it improves temporal readability.
- Avoid stacking expensive full-screen passes without profiling. Check alpha, tone mapping and color space after every pass.

Official references:
- https://github.com/pmndrs/react-postprocessing
- https://github.com/pmndrs/postprocessing
- https://github.com/N8python/n8ao

### Particles

- three.quarks: Three.js particle system (vanilla Three.js).
- wawa-vfx: React Three Fiber visual-effects package; npm package name is wawa-vfx. https://github.com/wass08/wawa-vfx
- Do not write “quarks.r3f” as an install name unless the registry proves that exact package exists. The verified package name is three.quarks; wawa-vfx is separate.
- Use particles for sparks, rain, snow spray, dust, leaves, foam and exhaust; bound particle count, lifetime, overdraw and spawn rate.
- Prefer GPU-friendly instancing/batching and use pooled particles for CPU-driven effects.

## 7. Animation, controls, accessibility and profiling

| Tool | Role | Rule |
|---|---|---|
| Leva / leva | Developer-only live parameter controls | Keep debug controls out of production UI unless explicitly designed as user controls. |
| r3f-perf | R3F performance overlay | Verify peer compatibility with the selected Fiber/React version; inspected repo metadata included older Fiber 8 dev dependencies. |
| @react-three/a11y | Focus, keyboard and screen-reader support for canvas objects | Still provide semantic DOM alternatives and keyboard-operable controls. |
| GSAP / gsap | Sequenced motion, timelines and kinetic UI | Use stable release by default; observe license terms for the project. |
| Motion / motion | React/DOM motion | Choose Motion or GSAP for a particular interaction; do not add overlapping animation frameworks by habit. |
| Theatre.js / @theatre/r3f | Art-directed 3D camera/object keyframes | @theatre/r3f is marked pre-release in the inspected npm metadata; isolate and verify before production. |

Accessibility requirements:
- Keep essential controls in semantic HTML with labels, focus state and keyboard interaction.
- Give canvas content a descriptive label and an accessible non-canvas explanation or equivalent.
- Never make hover, motion, colour or a shader the only way to understand or operate a feature.
- Respect prefers-reduced-motion, focus visibility and contrast.
- Support narrow mobile widths, touch targets and safe-area insets.

Performance gate:
- 60 FPS target implies a 16.67 ms frame budget; this is a target, not a guarantee.
- Measure CPU and GPU frame time separately where tooling allows; inspect draw calls, triangles, texture memory, shader cost and overdraw.
- Provide mobile/desktop adaptive quality profiles, LOD, compressed assets, capped shadow maps and reduced post-processing on constrained devices.
- Test representative low/mid-range mobile hardware and desktop hardware; do not certify performance from a desktop screenshot.
- Handle WebGL context loss, unsupported features, loading failures and reduced-motion mode.
- Provide a usable 2D/HTML fallback when 3D is not required to complete the task.

## 8. Terrain, ocean, vehicle, snow and cinematic prompt vocabulary

These are implementation specifications, not magic keywords. Ask for one subsystem at a time, then run and inspect the result.

### Terrain / open world
Perlin or Simplex noise height field; biome/splat weights; spline roads; Poisson-disk tree placement; vertex wind shader; seeded generation; chunk streaming; LOD; collision proxy; horizon/sky scattering; streaming memory budget.

### Ocean
Gerstner wave displacement with a defined wave set (direction, amplitude, wavelength, speed); foam mask from crest/slope or shore intersection; buoyancy by sampling the same wave-height function at body points; water reflection/refraction chosen by camera and platform; particles for spray. A shader-only wave does not create physical buoyancy: the physics layer must sample the surface model.

### Cloth
Use a defined rig or a constraint-based cloth solver (e.g., Verlet/PBD) with pinned vertices, structural/shear/bend constraints, collision constraints and bounded solver steps. Do not assume Rapier rigid bodies alone provide a complete cloth system. Prefer baked cloth animation for distant/background assets.

### Vehicle showcase
Use clean body topology and silhouette; MeshPhysicalMaterial clearcoat; separate glass/rubber/paint materials; asphalt PBR maps; instanced foliage; HDRI plus warm directional key; grounded shadows; planar puddle reflection only where visible; emissive lamps; controlled camera and grade.

### Snow / winter
Use noise-driven snow albedo/normal/roughness variation; tyre-track displacement or decals; roughness-separated packed snow/ice/rubber; HDRI dusk lighting; soft long shadows; contact AO; backlit SSS only if supported; wheel snow particles; restrained bloom and volumetric headlight shafts. Every effect gets its own pass.

### Cities / night scenes
Use instanced modular assets; PBR concrete/brick/metal/asphalt; emissive window/sign textures; targeted local lights; planar wet-road reflection where useful; distance fog; motion blur only for moving camera/vehicles; final grade after exposure is stable.

## 9. Three reusable incremental prompt rules

### Rule A — one change per pass + test

1. State current baseline and target symptom.
2. Make exactly one coherent rendering change.
3. Keep source changes isolated and typed.
4. Run build/typecheck/tests and launch the scene.
5. Compare a fixed camera, fixed lighting and fixed viewport screenshot.
6. Inspect console, errors, materials, geometry, frame time and draw calls.
7. Keep or revert the pass; record the measured difference.
8. Only then start the next pass.

Do not ask an agent to add geometry, PBR, HDRI, fog, particles, post-processing and camera shake in one unverified prompt.

### Rule B — media pipeline in independent stages

1. Ingest only media the user is authorized to use; record source, duration, frame rate and sample rate.
2. Build the script/storyboard/shot list. Treat reference style as inspiration; do not reproduce proprietary assets or an entire creator's work.
3. Generate or capture voice/audio; transcribe with Whisper and correct names, terminology and timings manually.
4. Detect candidate beats with Librosa; manually align the edit to the actual audible rhythm.
5. Create scene timing and graphics with Remotion or HyperFrames.
6. Render or transcode with FFmpeg; validate duration, frame rate, resolution, codec, subtitle timing and audio sync.
7. Check loudness/true peak; FFmpeg loudnorm implements EBU R128 normalization, but choose targets for the actual delivery platform.
8. Watch and listen from beginning to end on phone speakers and headphones; verify no clipping, dropped frames, missing captions or black frames.

### Rule C — device safety

1. Never use mass-uninstall lists copied from social media.
2. Identify the exact package ID and device/OS variant before any package change.
3. Prefer disabling or hiding a nonessential package over uninstalling it.
4. Do not remove phone, launcher, permission controller, System UI, Settings, setup wizard, package installer, input method, connectivity, accessibility, security or update components.
5. Create a recovery plan and understand how to restore a package before any operation.
6. Shizuku/Canta use is package- and Android-version-dependent. The common wireless-debugging Shizuku startup flow requires Android 11+; older Android versions can require a computer-assisted startup. Verify the current official Shizuku/Canta docs and the exact device version first.
7. Stop if a package is not confidently classified. No command is “safe” solely because a video shows it.

## 10. Package verification and installation policy

Before adding any JS/TS package:

- Verify exact package name and scope on npm and the upstream repository.
- Check latest stable dist-tag separately from alpha/beta/canary.
- Check peerDependencies against React, Fiber and Three.js already in the project.
- Check Node engine, browser/WebGL requirements, license, release history, known issues and security advisories.
- Check package README/API docs and a minimal isolated example.
- Install only with user/project authorization; do not install tools when the task asks only to document them.
- Commit the lockfile; run typecheck, lint, build, tests and a small runtime scene.
- Remove a dependency if it is inactive, incompatible, duplicate or unnecessary.

For Python packages, use an isolated environment (uv/venv/conda), pin the environment after testing, and check native-library/FFmpeg requirements. FFmpeg itself is a native executable, not a pip package.

## 11. Verified useful package / repository inventory

| Name | Exact package / canonical project | Use | Status / constraint |
|---|---|---|---|
| Three.js | three / https://github.com/mrdoob/three.js | WebGL/WebGPU 3D engine | Primary engine. |
| React Three Fiber | @react-three/fiber / https://github.com/pmndrs/react-three-fiber | React renderer | React/Fiber major pairing mandatory. |
| Drei | @react-three/drei / https://github.com/pmndrs/drei | R3F helpers | Use stable tag; alpha is opt-in. |
| Rapier | @react-three/rapier / https://github.com/pmndrs/react-three-rapier | Rigid-body physics | Not a complete soft-body/cloth implementation. |
| BVH | three-mesh-bvh / https://github.com/gkjohnson/three-mesh-bvh | Ray query acceleration | Not path tracing or real-time ray-tracing renderer. |
| Postprocessing | @react-three/postprocessing / https://github.com/pmndrs/react-postprocessing | R3F effects | Profile every fullscreen pass. |
| N8AO | n8ao / https://github.com/N8python/n8ao | Screen-space ambient occlusion | WebGL2; visual artifacts and GPU cost need testing. |
| God rays | three-good-godrays / https://github.com/Ameobea/three-good-godrays | Screen-space raymarched godrays | Not general-purpose fog engine. |
| CSM | three-custom-shader-material / https://github.com/FarazzShaikh/THREE-CustomShaderMaterial | Extend Three materials with custom shader | Verify Three version compatibility. |
| GLSL modules | glslify / https://github.com/glslify/glslify | Modular GLSL imports | Latest observed package version 7.1.1 was published years ago; confirm build integration/maintenance. |
| Asset JSX | gltfjsx / https://github.com/pmndrs/gltfjsx | GLTF to R3F JSX | Inspect generated component and optimize asset. |
| Asset optimization | glTF-Transform / https://github.com/donmccurdy/glTF-Transform | GLTF pipeline / compression | Keep original source asset. |
| Mesh optimization | gltfpack / https://github.com/zeux/meshoptimizer | Mesh/GLTF compression/optimization | Validate output fidelity. |
| R3F accessibility | @react-three/a11y / https://github.com/pmndrs/react-three-a11y | Keyboard/focus/screen-reader helpers | Keep DOM alternatives. |
| Performance overlay | r3f-perf / https://github.com/utsuboco/r3f-perf | R3F profiling UI | Validate Fiber 9 peer support before use. |
| Debug controls | leva / https://github.com/pmndrs/leva | Developer tweak panels | Development-only by default. |
| Particles, vanilla | three.quarks / https://github.com/Alchemist0823/three.quarks | Three.js particle systems | npm package name verified; inspect README/examples. |
| Particles, R3F | wawa-vfx / https://github.com/wass08/wawa-vfx | R3F visual effects | Separate package from three.quarks. |
| Animation | gsap / https://github.com/greensock/GSAP | Timelines and motion | License terms apply; stable branch default. |
| Motion | motion / https://motion.dev | React/DOM motion | Use when appropriate; avoid redundant animation systems. |
| Cinematic keyframes | @theatre/core, @theatre/studio, @theatre/r3f / https://www.theatrejs.com | Art-directed object/camera animation | @theatre/r3f inspected as pre-release. |
| Remotion | https://www.remotion.dev | React/TS programmatic video | Check current license, Node and render-host requirements. |
| HyperFrames | https://github.com/heygen-com/hyperframes | HTML-to-video | Confirm exact current CLI/docs before installation. |
| Manim Community | Python package manim / https://docs.manim.community | Mathematical/explanatory animation | Different Manim distributions exist; choose Community Edition deliberately. |
| Librosa | Python package librosa / https://librosa.org/doc/latest | Audio features and beat tracking | Beat tracker returns estimates; manually audit sync. |
| Whisper | Python package openai-whisper / https://github.com/openai/whisper | Speech transcription and timestamps | Requires FFmpeg executable; review transcription. |
| FFmpeg | https://ffmpeg.org | Video/audio mux, filters, transcode, subtitles | Native binary; use explicit codecs/pixel formats and validate output. |

## 12. Quarantine / resolve before use

The following strings are not accepted as package names without correction:

- “Zero One”: UNKNOWN; possibly a phrase misheard from the source, not a verified library.
- “Increment 3D”: interpret as an incremental 3D implementation process, not a dependency.
- “Instant”: likely “instancing”; confirm in context.
- “Precipitable”: likely “particles” / particle systems; confirm before writing install commands.
- “Minimum Libc”: likely ASR corruption of “Manim, Librosa”; store Manim and Librosa under their verified names, but do not preserve “Minimum Libc” as a package.
- “G”: likely GSAP in the motion context; verify before selecting an animation library.
- “quarks.r3f”: not the verified npm package spelling; use three.quarks for the vanilla Three.js package or wawa-vfx for the documented R3F package.
- “Ray tracing”: clarify whether the requirement is a raycast query (three-mesh-bvh), screen-space reflection/godrays, path tracing or hardware ray tracing. They are not interchangeable.
- “Cloth”: requires a cloth solver or baked asset; Rapier rigid bodies alone are not a cloth engine.
- “Buoyancy”: requires coupling the wave surface to physics sampling; Gerstner visuals alone do not float a boat.

Do not convert ASR-garbled names into npm installs.

## 13. Source provenance

### Source videos supplied for the first extraction

1. https://youtu.be/-ubxRRcQzMQ — Shizuku/Canta; Android package safety.
2. https://youtu.be/TqRlWa6uEmc — Windows troubleshooting commands.
3. https://youtu.be/7W2ajvkPz6A — AI-tool roundup; individual tool names require verification.
4. https://youtu.be/5YAW3WWLFLg — Obscura browser concept; exact project match not proven.
5. https://youtu.be/DVoYm2IlYEs — subdivision, ray tracing, procedural terrain, IK, particles, HDR.
6. https://youtu.be/ao4su4kXfjI — instancing, PBR, planar reflections, emissive, fog, grade.
7. https://youtu.be/M2Je8aulTe4 — face-search claim; quarantined.
8. https://youtu.be/cE1iP6DVKTY — jet/world concepts; transcript not retrieved.
9. https://youtu.be/WR46vWP2rec — faceless-video pipeline; detailed execution not verified from transcript.
10. https://youtu.be/q4gBKXLisKI — snow material and lighting vocabulary.
11. https://youtu.be/R4dtgUqZXtQ — open-world terrain and streaming vocabulary.
12. https://youtu.be/LKm4vubSP2M — ocean and wave vocabulary.
13. https://youtu.be/c0HyO6ui07M — cloth, procedural geometry, PBR, fog and particles.
14. https://youtu.be/9tQZ-ieOiGo — vehicle materials and scene polish.
15. https://youtu.be/Y70Ua9HI6Fk — Blender MCP, Manim, Librosa, Rapier and unverified repo names.
16. https://youtu.be/lbmi8MTkTTA — rendering recap.

Evidence limitation: the first extraction retrieved video metadata and descriptions, not complete transcripts. Descriptions were used as leads only. Tool/package identities in this catalog are cross-checked against linked upstream repositories, package metadata or official documentation. No transcript, external resource download, MCP server installation, package installation or 3D render execution is claimed.

### Primary technical references

- React Three Fiber installation and React/Fiber pairing: https://r3f.docs.pmnd.rs/getting-started/installation
- React Three Fiber introduction / v10 pre-release note: https://r3f.docs.pmnd.rs/getting-started/introduction
- React Three Rapier: https://pmndrs.github.io/react-three-rapier/
- Three.js WebGPU renderer and TSL: https://threejs.org/manual/pages/webgpurenderer
- Three.js WebGL2 renderer: https://threejs.org/docs/pages/WebGLRenderer
- N8AO: https://github.com/N8python/n8ao
- Three good godrays: https://github.com/Ameobea/three-good-godrays
- Three custom shader material: https://github.com/FarazzShaikh/THREE-CustomShaderMaterial
- React Three accessibility: https://github.com/pmndrs/react-three-a11y
- Remotion: https://www.remotion.dev/docs
- HyperFrames: https://github.com/heygen-com/hyperframes
- Manim Community: https://docs.manim.community/en/stable/installation.html
- Librosa beat tracking: https://librosa.org/doc/latest/api/generated/librosa.beat.beat_track.html
- OpenAI Whisper: https://github.com/openai/whisper
- FFmpeg filters / EBU R128 loudnorm: https://ffmpeg.org/ffmpeg-filters.html
- Blender MCP security boundary: https://www.blender.org/lab/mcp-server/
