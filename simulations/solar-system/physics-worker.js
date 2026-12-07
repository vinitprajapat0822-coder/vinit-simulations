/*
 * VSH Solar System — Rapier3D physics worker
 *
 * Simulation units:
 *   distance = astronomical units (AU)
 *   mass     = solar masses
 *   time     = days
 *
 * Therefore G = 4*pi^2 / (365.256363004^2) AU^3 / (solar mass * day^2).
 * The Sun is a fixed point mass at the origin. Each planet is a Rapier dynamic
 * rigid body and receives a Newtonian force from the Sun on every fixed step.
 *
 * This is a Sun-dominated model; mutual planet-to-planet perturbations are
 * intentionally not included in this first six-planet scene.
 */

import RAPIER from "https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/+esm";

const G_AU = 0.0002959122082855911;
const G_SI = 6.67430e-11;
const SUN_MASS_KG = 1.98847e30;
const AU_METERS = 149597870700;
const AU_KM = 149597870.7;
const SECONDS_PER_DAY = 86400;
const SUN_MASS_SOLAR = 1;
const FIXED_DT_DAYS = 1 / 360;
const MAX_SUBSTEPS_PER_TICK = 1200;
const OUTPUT_INTERVAL_MS = 1000 / 60;

const PLANET_DEFINITIONS = [
  { id: "mercury", name: "Mercury", orbitAU: 0.387098, massSolar: 1.6601e-7, radiusKm: 2439.7, inclinationDeg: 7.005 },
  { id: "venus", name: "Venus", orbitAU: 0.723332, massSolar: 2.4478e-6, radiusKm: 6051.8, inclinationDeg: 3.3946 },
  { id: "earth", name: "Earth", orbitAU: 1.000000, massSolar: 3.0035e-6, radiusKm: 6371.0, inclinationDeg: 0.0000 },
  { id: "mars", name: "Mars", orbitAU: 1.523679, massSolar: 3.2272e-7, radiusKm: 3389.5, inclinationDeg: 1.850 },
  { id: "jupiter", name: "Jupiter", orbitAU: 5.2044, massSolar: 9.5458e-4, radiusKm: 69911, inclinationDeg: 1.303 },
  { id: "saturn", name: "Saturn", orbitAU: 9.5826, massSolar: 2.8581e-4, radiusKm: 58232, inclinationDeg: 2.485 }
];

let rapierReady = false;
let rapierInitPromise = null;
let world = null;
let planets = [];
let simulationDays = 0;
let timeScale = 1;
let paused = false;
let lastWallClock = 0;
let pendingSimulationDays = 0;
let timerId = 0;
let totalPhysicsSteps = 0;

function postError(error) {
  self.postMessage({
    type: "error",
    message: error && error.message ? error.message : String(error)
  });
}

function initialState(definition) {
  const inclination = definition.inclinationDeg * Math.PI / 180;
  const radius = definition.orbitAU;
  const circularVelocity = Math.sqrt((G_AU * SUN_MASS_SOLAR) / radius);

  return {
    x: radius,
    y: 0,
    z: 0,
    vx: 0,
    vy: circularVelocity * Math.sin(inclination),
    vz: circularVelocity * Math.cos(inclination),
    speed: circularVelocity
  };
}

function disposeWorld() {
  if (world && typeof world.free === "function") {
    try { world.free(); } catch (error) { /* A disposed WASM world needs no recovery. */ }
  }
  world = null;
  planets = [];
}

function createWorld() {
  disposeWorld();

  world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  world.timestep = FIXED_DT_DAYS;

  planets = PLANET_DEFINITIONS.map(function (definition) {
    const initial = initialState(definition);
    const bodyDescription = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(initial.x, initial.y, initial.z)
      .setLinvel(initial.vx, initial.vy, initial.vz)
      .setAdditionalMass(definition.massSolar)
      .setGravityScale(0)
      .setCanSleep(false)
      .setCcdEnabled(false);

    const body = world.createRigidBody(bodyDescription);
    return {
      definition: definition,
      body: body,
      initial: initial,
      minimumRadius: Infinity,
      maximumRadius: 0
    };
  });

  simulationDays = 0;
  pendingSimulationDays = 0;
  totalPhysicsSteps = 0;
}

function applySolarGravityAndStep() {
  planets.forEach(function (planet) {
    const position = planet.body.translation();
    const distanceSquared = position.x * position.x +
      position.y * position.y + position.z * position.z;
    const distance = Math.sqrt(Math.max(distanceSquared, 1e-18));
    const forceMagnitude = G_AU * SUN_MASS_SOLAR *
      planet.definition.massSolar / distanceSquared;
    const inverseDistance = 1 / distance;

    /* F = -G * M_sun * m * r_vector / |r|^3 */
    planet.body.resetForces(true);
    planet.body.addForce({
      x: -position.x * inverseDistance * forceMagnitude,
      y: -position.y * inverseDistance * forceMagnitude,
      z: -position.z * inverseDistance * forceMagnitude
    }, true);
  });

  world.step();

  planets.forEach(function (planet) {
    planet.body.resetForces(true);
  });

  simulationDays += FIXED_DT_DAYS;
  totalPhysicsSteps += 1;
}

function earthTelemetry() {
  const earth = planets.find(function (planet) {
    return planet.definition.id === "earth";
  });
  if (!earth) return { solarForceNewtons: 0, orbitalVelocityKmS: 0 };

  const p = earth.body.translation();
  const v = earth.body.linvel();
  const distanceAU = Math.max(1e-9, Math.hypot(p.x, p.y, p.z));
  const distanceMeters = distanceAU * AU_METERS;
  const earthMassKg = earth.definition.massSolar * SUN_MASS_KG;
  const forceNewtons = G_SI * SUN_MASS_KG * earthMassKg /
    (distanceMeters * distanceMeters);
  const speedAUPerDay = Math.hypot(v.x, v.y, v.z);
  const speedKmS = speedAUPerDay * AU_KM / SECONDS_PER_DAY;

  return {
    solarForceNewtons: forceNewtons,
    orbitalVelocityKmS: speedKmS
  };
}

function publishState() {
  if (!world || !planets.length) return;

  const positions = new Float64Array(planets.length * 3);
  const velocities = new Float64Array(planets.length * 3);

  planets.forEach(function (planet, index) {
    const p = planet.body.translation();
    const v = planet.body.linvel();
    const offset = index * 3;

    positions[offset] = p.x;
    positions[offset + 1] = p.y;
    positions[offset + 2] = p.z;

    velocities[offset] = v.x;
    velocities[offset + 1] = v.y;
    velocities[offset + 2] = v.z;
  });

  const telemetry = earthTelemetry();

  self.postMessage({
    type: "state",
    positions: positions,
    velocities: velocities,
    simulationDays: simulationDays,
    timeScale: timeScale,
    paused: paused,
    physicsSteps: totalPhysicsSteps,
    solarForceNewtons: telemetry.solarForceNewtons,
    earthVelocityKmS: telemetry.orbitalVelocityKmS
  }, [positions.buffer, velocities.buffer]);
}

function scheduleFrame() {
  if (timerId || paused || !rapierReady) return;
  timerId = self.setTimeout(runFrame, OUTPUT_INTERVAL_MS);
}

function runFrame() {
  timerId = 0;
  if (!rapierReady || !world) return;

  const now = performance.now();
  const elapsedSeconds = lastWallClock ? Math.min((now - lastWallClock) / 1000, 0.05) : 0;
  lastWallClock = now;

  if (!paused) {
    /*
     * 1x = one simulated day per wall-clock minute.
     * A fixed physics timestep is preserved at every slider setting.
     */
    pendingSimulationDays += elapsedSeconds * (timeScale / 60);
    let substeps = Math.min(
      Math.floor(pendingSimulationDays / FIXED_DT_DAYS),
      MAX_SUBSTEPS_PER_TICK
    );

    while (substeps > 0) {
      applySolarGravityAndStep();
      pendingSimulationDays -= FIXED_DT_DAYS;
      substeps -= 1;
    }
  }

  publishState();
  scheduleFrame();
}

function startLoop() {
  lastWallClock = performance.now();
  scheduleFrame();
}

function resetSystem() {
  createWorld();
  publishState();
}

function runSelfTest() {
  createWorld();

  const initialRadii = planets.map(function (planet) {
    return planet.definition.orbitAU;
  });
  const startEarthVelocity = initialState(
    PLANET_DEFINITIONS.find(function (planet) { return planet.id === "earth"; })
  ).speed;

  const testSteps = 43200; /* 120 simulated days at 360 fixed steps/day. */
  for (let step = 0; step < testSteps; step += 1) {
    applySolarGravityAndStep();
    planets.forEach(function (planet) {
      const p = planet.body.translation();
      const radius = Math.hypot(p.x, p.y, p.z);
      planet.minimumRadius = Math.min(planet.minimumRadius, radius);
      planet.maximumRadius = Math.max(planet.maximumRadius, radius);
    });
  }

  const bodyResults = planets.map(function (planet, index) {
    const p = planet.body.translation();
    const v = planet.body.linvel();
    const radius = Math.hypot(p.x, p.y, p.z);
    const drift = Math.max(
      Math.abs(planet.minimumRadius - initialRadii[index]),
      Math.abs(planet.maximumRadius - initialRadii[index])
    ) / initialRadii[index];

    return {
      id: planet.definition.id,
      radiusAU: radius,
      maxFractionalRadiusDrift: drift,
      velocityFinite: Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z),
      positionFinite: Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)
    };
  });

  const earth = planets.find(function (planet) { return planet.definition.id === "earth"; });
  const earthVelocity = earth.body.linvel();
  const earthSpeedKmS = Math.hypot(
    earthVelocity.x, earthVelocity.y, earthVelocity.z
  ) * AU_KM / SECONDS_PER_DAY;
  const expectedEarthSpeedKmS = startEarthVelocity * AU_KM / SECONDS_PER_DAY;
  const allFinite = bodyResults.every(function (result) {
    return result.positionFinite && result.velocityFinite;
  });
  const maxDrift = Math.max.apply(null, bodyResults.map(function (result) {
    return result.maxFractionalRadiusDrift;
  }));

  self.postMessage({
    type: "self-test-result",
    passed: allFinite && maxDrift < 0.02,
    rapierWorldCreated: !!world,
    integrationEngine: "Rapier3D rigid-body force integration",
    forceModel: "Newtonian Sun-only gravity",
    fixedStepDays: FIXED_DT_DAYS,
    steps: testSteps,
    simulatedDays: simulationDays,
    expectedInitialEarthVelocityKmS: expectedEarthSpeedKmS,
    finalEarthVelocityKmS: earthSpeedKmS,
    maximumFractionalRadiusDrift: maxDrift,
    bodies: bodyResults
  });

  disposeWorld();
}

async function ensureRapier() {
  if (rapierReady) return;
  if (!rapierInitPromise) {
    rapierInitPromise = RAPIER.init().then(function () {
      rapierReady = true;
    });
  }
  await rapierInitPromise;
}

self.addEventListener("message", async function (event) {
  const message = event.data || {};

  try {
    if (message.type === "self-test") {
      await ensureRapier();
      runSelfTest();
      return;
    }

    if (message.type === "init") {
      await ensureRapier();
      timeScale = Math.max(1, Math.min(1000, Number(message.timeScale) || 1));
      paused = false;
      createWorld();
      self.postMessage({
        type: "ready",
        engine: "Rapier3D",
        fixedStepDays: FIXED_DT_DAYS,
        planets: PLANET_DEFINITIONS.map(function (planet) {
          return {
            id: planet.id,
            name: planet.name,
            orbitAU: planet.orbitAU,
            massSolar: planet.massSolar
          };
        })
      });
      startLoop();
      publishState();
      return;
    }

    if (message.type === "time-scale") {
      timeScale = Math.max(1, Math.min(1000, Number(message.value) || 1));
      self.postMessage({ type: "time-scale-applied", value: timeScale });
      return;
    }

    if (message.type === "pause") {
      paused = true;
      if (timerId) self.clearTimeout(timerId);
      timerId = 0;
      self.postMessage({ type: "paused" });
      publishState();
      return;
    }

    if (message.type === "resume") {
      paused = false;
      lastWallClock = performance.now();
      self.postMessage({ type: "resumed" });
      scheduleFrame();
      return;
    }

    if (message.type === "reset") {
      if (!rapierReady) await ensureRapier();
      resetSystem();
      return;
    }

    if (message.type === "dispose") {
      if (timerId) self.clearTimeout(timerId);
      timerId = 0;
      disposeWorld();
      paused = true;
    }
  } catch (error) {
    postError(error);
  }
});
