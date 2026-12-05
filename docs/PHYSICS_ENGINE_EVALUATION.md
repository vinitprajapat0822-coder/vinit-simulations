# VSH Physics Engine Evaluation and Integration Plan

**Research snapshot:** 5 December 2026  
**Target:** vanilla HTML/CSS/JavaScript, Canvas/SVG renderer, mobile-first JEE Main simulations.  
**Decision:** keep analytical physics authoritative; use an engine only as the visual/dynamic layer.

## Executive recommendation

- **2D default: Planck.js 1.5.1.** Active JavaScript/TypeScript Box2D rewrite, metre–kilogram–second defaults, contact/joint support (including pulley joints), and explicit web/mobile optimization.
- **2D alternative: Matter.js 0.20.0.** Easier browser-facing API for quick visuals; fixed-timestep runner and sub-stepping are available.
- **3D default: Rapier 0.21.0.** Maintained official Rust-to-WASM bindings, fixed-step integration, rigid bodies, contacts, joints, soft bodies, snapshots and deterministic build options.
- **3D alternative: Jolt 1.1.2.** High-performance option for complex scenes, but validate WASM startup, memory and frame time on target phones first.
- **3D fallback: cannon-es 0.20.0.** Simple pure-JS API, but its current published release is old relative to Rapier/Jolt.
- **3D legacy option: Ammo.js.** Bullet-derived API, but generated Emscripten bindings and a Bullet 2.82 base make it a poor first choice for a new mobile-first site.

No dependency is being loaded globally. No engine has been integrated into a live lab by this evaluation change.

## 2D comparison

| Criterion | Planck.js 1.5.1 | Matter.js 0.20.0 |
|---|---|---|
| Runtime / startup | Pure JS; no WASM bootstrap | Pure JS; no WASM bootstrap |
| Mobile | Project explicitly targets browser/mobile; Box2D-style solver | Mature browser API; fixed-step runner and sub-stepping |
| Dynamics | Contacts, fixtures, joints: pulley, revolute, wheel, rope | Rigid/compound bodies, contacts, constraints, friction, restitution |
| Units | Tuned for metres, kilograms and seconds by default | App defines the scale; dimensional consistency is on the app |
| JEE accuracy | Better mechanics-oriented joint vocabulary; still a discrete game solver | Convenient visual approximation; still a discrete game solver |
| Verdict | **Rank 1 for VSH physics labs** | **Rank 2 for quick visual demonstrations** |

Matter 0.20.0 added fixed-timestep defaults, high-refresh support, sub-stepping, and reported frame-pacing/memory improvements. Its npm package still lists 0.20.0 as latest, published two years before this snapshot. Planck 1.5.1 was the current npm release and was published two months before this snapshot.

## 3D comparison

| Rank | Engine / package | Strengths | Trade-offs |
|---:|---|---|---|
| 1 | **Rapier 0.21.0** | Rust-to-WASM; 2D/3D packages; rigid bodies, contacts, joints, soft bodies, snapshots; optional deterministic/SIMD builds | Async WASM init; embedded-WASM compatibility package is larger than separate-WASM build |
| 2 | **Jolt 1.1.2** | Performance-oriented rigid-body/collision engine; WASM, asm.js, embedded and multithread builds | More API complexity; multithreading adds browser-isolation constraints; profile memory/startup |
| 3 | **cannon-es 0.20.0** | Pure JavaScript, simple loading/debugging, approachable rigid bodies and constraints | Lower ceiling for complex contact scenes; latest package publication is around four years old |
| 4 | **Ammo.js** | Bullet-derived capabilities; sample projects include vehicles and soft-body rope/cloth/volume | Generated low-level bindings, exposed API limited by IDL, object-lifecycle discipline, old Bullet 2.82 base |

Do not quote one universal bundle-size number: actual transfer depends on build flavour, minification, compression, tree-shaking, WASM embedding and CDN. For VSH, pure-JS Planck/Matter have no WASM startup; Rapier/Jolt add WASM fetch/init but provide a higher 3D ceiling. Prefer a separate WASM asset when the build supports it; use compat only when bundler-free deployment outweighs payload size.

## Ready code: Planck.js 2D

Uses SI-like units, fixed 60 Hz stepping and a capped accumulator. Map body metres to pixels in the existing Canvas renderer.

~~~html
<script type="module">
  import { World, Edge, Circle } from "https://cdn.jsdelivr.net/npm/planck@1.5.1/+esm";

  const STEP = 1 / 60;
  const world = new World({ gravity: { x: 0, y: -9.81 } });

  const floor = world.createBody();
  floor.createFixture(new Edge({ x: -12, y: 0 }, { x: 12, y: 0 }));

  const ball = world.createBody({
    type: "dynamic",
    position: { x: -2, y: 3 }
  });
  ball.createFixture({
    shape: new Circle(0.28),
    density: 2,
    friction: 0.45,
    restitution: 0.25
  });

  let accumulator = 0;
  let previous = performance.now();

  function frame(now) {
    const elapsed = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    accumulator = Math.min(accumulator + elapsed, STEP * 4);
    while (accumulator >= STEP) {
      world.step(STEP);
      accumulator -= STEP;
    }
    const p = ball.getPosition();
    const angle = ball.getAngle();
    drawWithExistingCanvas(p.x, p.y, angle, 0.28);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function drawWithExistingCanvas(xMetres, yMetres, angleRadians, radiusMetres) {
    // Convert metres to screen pixels; do not change the lab's formula model.
  }
</script>
~~~

## Ready code: Rapier 3D

The compat entrypoint embeds WASM and is the easiest bundler-free experiment, but is larger than the regular package. Pin the version and self-host assets in production.

~~~html
<script type="module">
  import RAPIER from "https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/+esm";

  await RAPIER.init();

  const STEP = 1 / 60;
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;

  const groundBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.25, 0)
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(8, 0.25, 8).setFriction(0.8),
    groundBody
  );

  const ball = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3, 0)
  );
  world.createCollider(
    RAPIER.ColliderDesc.ball(0.35)
      .setDensity(1)
      .setRestitution(0.35)
      .setFriction(0.6),
    ball
  );

  let accumulator = 0;
  let previous = performance.now();

  function frame(now) {
    const elapsed = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    accumulator = Math.min(accumulator + elapsed, STEP * 4);
    while (accumulator >= STEP) {
      world.step();
      accumulator -= STEP;
    }
    drawWithExistingRenderer(ball.translation(), ball.rotation());
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function drawWithExistingRenderer(position, rotation) {
    // Feed the transform into the lab's Canvas/SVG/WebGL renderer.
  }
</script>
~~~

## Matter.js quick alternative

~~~js
import Matter from "https://cdn.jsdelivr.net/npm/matter-js@0.20.0/+esm";

const { Engine, Bodies, Composite } = Matter;
const engine = Engine.create({ gravity: { x: 0, y: 1, scale: 0.001 } });
const floor = Bodies.rectangle(400, 580, 760, 30, { isStatic: true });
const ball = Bodies.circle(250, 120, 24, { restitution: 0.55, friction: 0.35 });
Composite.add(engine.world, [floor, ball]);

// Matter.Engine.update uses milliseconds.
const STEP_MS = 1000 / 60;
let previous = performance.now();
let accumulator = 0;
function frame(now) {
  accumulator = Math.min(accumulator + Math.min(now - previous, 50), STEP_MS * 4);
  previous = now;
  while (accumulator >= STEP_MS) {
    Engine.update(engine, STEP_MS);
    accumulator -= STEP_MS;
  }
  drawMatterBodies(engine.world.bodies);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
~~~

## Integration order and contract

1. Define a narrow adapter: init(canvas, config), setParameters(values), step(dt), readState(), dispose(). The rest of each lab must not know which engine is behind it.
2. Keep the analytical model authoritative for formula outputs, graphs, hints and answer checks. Engine supplies visual/dynamic state only.
3. Use fixed 1/60 s stepping and a capped four-step accumulator. Pause while hidden; reset elapsed time on resume.
4. Lazy-load each adapter only when its lab opens. Do not load engines on the homepage or unrelated labs.
5. Draw returned transforms through the existing Canvas/SVG layer. No framework conversion and no replacement of existing lab UI.
6. Display analytic and engine values side by side, including absolute error; never silently grade an answer using the game solver.
7. Test low-end Android performance, slow motion, extreme values, contacts, pause/resume, resize and touch before increasing body counts.

Sequence: (A) adapter contract and isolated harness; (B) Planck in Collision Gallery; (C) reuse Planck for Rolling Motion and Atwood; (D) add Rapier only for a concrete 3D lab; (E) benchmark Jolt only if Rapier demonstrably misses a requirement.

## First three existing labs to upgrade

| Order | Lab | Visual improvement | Exact JEE layer retained |
|---:|---|---|---|
| 1 | projects/collision-gallery.html | Better contacts, restitution and friction; clear elastic/inelastic sequence | 1D momentum and restitution equations; show before/after momentum and kinetic-energy change |
| 2 | projects/rolling.html | Contact-point motion, angular response, friction transition and slipping-to-rolling visuals | v = ωr; K = ½mv² + ½Iω²; distinguish slipping from pure rolling |
| 3 | projects/atwood.html | Two masses with visible pulley/rope constraint, acceleration and tension response | a = (m₁−m₂)g/(m₁+m₂), T = 2m₁m₂g/(m₁+m₂), ideal assumptions explicit |

Pendulum is next, not top three: retain small-angle T = 2π√(L/g) as authoritative; use an engine only for a separate large-angle/constraint visual mode.

## Version/source register

All package versions are pinned to this 5 Dec 2026 snapshot. Do not use floating latest URLs in production.

- Planck.js 1.5.1: https://www.npmjs.com/package/planck
- Planck documentation: https://piqnt.com/planck.js/docs/
- Matter.js 0.20 release notes: https://github.com/liabru/matter-js/blob/master/RELEASE.md
- Matter.js API: https://brm.io/matter-js/docs/
- Rapier JavaScript and WASM setup: https://rapier.rs/docs/user_guides/javascript/getting_started_js/
- Rapier capabilities/licence: https://www.rapier.rs/docs/
- Rapier timestep parameters: https://rapier.rs/docs/user_guides/javascript/integration_parameters/
- Rapier build flavours: https://www.npmjs.com/package/@dimforge/rapier3d-compat
- Jolt JavaScript/WASM variants: https://github.com/jrouwe/JoltPhysics.js/
- Jolt package: https://www.npmjs.com/package/jolt-physics
- cannon-es release history: https://github.com/pmndrs/cannon-es/releases
- Ammo.js upstream/API: https://github.com/kripken/ammo.js/

**Not claimed:** no VSH browser/device benchmark, no exact compressed bundle-size measurement, and no existing lab engine migration have been performed by this commit.
