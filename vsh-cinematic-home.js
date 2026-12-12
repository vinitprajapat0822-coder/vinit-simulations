/* VSH Cinematic Homepage — scroll-directed Three.js physics sculpture.
   Single scene, same draw-call budget and geometry density as the previous build.
   The scene loads near the chapter section and renders only while it is visible. */
(function () {
  "use strict";

  var story = document.getElementById("vsh-cinematic-story");
  var stage = document.querySelector(".vsh-cinematic-stage");
  var canvas = document.getElementById("vsh-cinematic-canvas");
  if (!story || !stage || !canvas) return;

  var motionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reducedMotion = !!(motionQuery && motionQuery.matches);
  var connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
  var saveData = !!(connection && connection.saveData);
  var slowConnection = !!(connection && /(^|-)2g$/.test(connection.effectiveType || ""));
  var lowMemory = typeof navigator.deviceMemory === "number" && navigator.deviceMemory < 3;
  var lowPower = saveData || slowConnection || lowMemory;
  var mobile = window.matchMedia ? window.matchMedia("(max-width: 760px)").matches : window.innerWidth <= 760;

  var chapters = Array.prototype.slice.call(story.querySelectorAll("[data-vsh-chapter]"));
  var caption = document.getElementById("vsh-stage-caption");
  var progressBar = document.getElementById("vsh-stage-progress-fill");
  var labels = ["PROJECTILE MOTION", "FORCES & FIELDS", "CONSERVATION"];

  var targetProgress = 0;
  var currentProgress = 0;
  var scrollUpdateQueued = false;
  var active = false;
  var destroyed = false;
  var modulePromise = null;
  var frameId = 0;
  var lastFrameTime = 0;
  var frameInterval = mobile ? 1000 / 30 : 1000 / 45;

  var renderer = null;
  var scene = null;
  var camera = null;
  var model = null;
  var material = null;
  var wireMaterial = null;
  var orbitGroup = null;
  var orbitalLines = [];
  var satellites = [];
  var stars = null;
  var grid = null;
  var halo = null;
  var THREE = null;

  var paletteA = null;
  var paletteB = null;
  var phaseA = null;
  var phaseB = null;
  var phaseC = null;

  var cameraRail = null;
  var targetRail = null;
  var cameraDestination = null;
  var targetDestination = null;
  var targetCurrent = null;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function smootherstep(value) {
    var p = clamp(value, 0, 1);
    return p * p * p * (p * (p * 6 - 15) + 10);
  }

  function smooth01(value) {
    var p = clamp(value, 0, 1);
    return p * p * (3 - 2 * p);
  }

  function dispatchCinematicVisibility(isVisible) {
    document.dispatchEvent(new CustomEvent("vsh-cinematic-visibility", {
      detail: { active: !!isVisible }
    }));
  }

  function updateScrollState() {
    if (!story) return;

    var rect = story.getBoundingClientRect();
    var range = Math.max(1, story.offsetHeight - window.innerHeight);
    targetProgress = clamp(-rect.top / range, 0, 1);

    var activeIndex = Math.min(2, Math.round(targetProgress * 2));
    story.setAttribute("data-phase", String(activeIndex));

    for (var i = 0; i < chapters.length; i += 1) {
      var selected = i === activeIndex;
      chapters[i].setAttribute("data-active", selected ? "true" : "false");
      if (selected) chapters[i].setAttribute("aria-current", "step");
      else chapters[i].removeAttribute("aria-current");
    }

    if (caption) caption.textContent = labels[activeIndex];
    if (progressBar) progressBar.style.width = (targetProgress * 100).toFixed(1) + "%";
  }

  function scheduleScrollState() {
    if (scrollUpdateQueued) return;
    scrollUpdateQueued = true;
    window.requestAnimationFrame(function () {
      scrollUpdateQueued = false;
      updateScrollState();
    });
  }

  function setVisible(visible) {
    active = !!visible;
    dispatchCinematicVisibility(active);
    if (active) {
      updateScrollState();
      if (renderer && !destroyed) startLoop();
    } else {
      stopLoop();
    }
  }

  function stopLoop() {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrameTime = 0;
  }

  function startLoop() {
    if (!renderer || frameId || !active || document.hidden || destroyed || reducedMotion) return;
    frameId = window.requestAnimationFrame(renderFrame);
  }

  function makeLine(THREERef, color, opacity, points, parent) {
    var geometry = new THREERef.BufferGeometry().setFromPoints(points);
    var materialLine = new THREERef.LineBasicMaterial({
      color: color,
      transparent: true,
      opacity: opacity,
      depthWrite: false
    });
    var line = new THREERef.LineLoop(geometry, materialLine);
    parent.add(line);
    return line;
  }

  function makeStars(THREERef) {
    /* Same particle budget as before: 125 on phones, 260 elsewhere.
       Per-point size and alpha are attributes in one Points draw call. */
    var count = mobile ? 125 : 260;
    var positions = new Float32Array(count * 3);
    var sizes = new Float32Array(count);
    var alphas = new Float32Array(count);

    for (var i = 0; i < count; i += 1) {
      var seed = i + 1;
      var layer = (seed * 17) % 80;
      positions[i * 3] = Math.sin(seed * 12.9898) * 5.9;
      positions[i * 3 + 1] = Math.cos(seed * 7.233) * 3.7;
      positions[i * 3 + 2] = -1.6 - layer / 10;
      sizes[i] = .8 + ((seed * 13) % 18) / 10;
      alphas[i] = .22 + ((seed * 7) % 48) / 100;
    }

    var geometry = new THREERef.BufferGeometry();
    geometry.setAttribute("position", new THREERef.BufferAttribute(positions, 3));
    geometry.setAttribute("aSize", new THREERef.BufferAttribute(sizes, 1));
    geometry.setAttribute("aAlpha", new THREERef.BufferAttribute(alphas, 1));

    var pointsMaterial = new THREERef.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREERef.Color("#9bcbe6") },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, mobile ? 1.15 : 1.5) }
      },
      vertexShader: [
        "uniform float uTime;",
        "uniform float uPixelRatio;",
        "attribute float aSize;",
        "attribute float aAlpha;",
        "varying float vAlpha;",
        "void main() {",
        "  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);",
        "  float depth = max(1.0, -mvPosition.z);",
        "  float shimmer = 0.88 + 0.12 * sin(uTime * 0.38 + position.x * 2.1 + position.y);",
        "  vAlpha = aAlpha * shimmer;",
        "  gl_PointSize = clamp(aSize * uPixelRatio * (32.0 / depth), 1.0, 3.2);",
        "  gl_Position = projectionMatrix * mvPosition;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 uColor;",
        "varying float vAlpha;",
        "void main() {",
        "  vec2 point = gl_PointCoord - 0.5;",
        "  float radius = length(point);",
        "  float glow = 1.0 - smoothstep(0.08, 0.5, radius);",
        "  float core = 1.0 - smoothstep(0.0, 0.15, radius);",
        "  float alpha = (glow * 0.48 + core * 0.52) * vAlpha;",
        "  if (alpha < 0.012) discard;",
        "  gl_FragColor = vec4(uColor * (0.72 + core * 0.38), alpha);",
        "  #include <tonemapping_fragment>",
        "  #include <colorspace_fragment>",
        "}"
      ].join("\n")
    });

    var points = new THREERef.Points(geometry, pointsMaterial);
    scene.add(points);
    return points;
  }

  function makeFieldGrid(THREERef, color) {
    /* Geometry and line count deliberately unchanged. The grid becomes a
       chapter-two field reference instead of a permanent decorative layer. */
    var positions = [];
    var halfWidth = 5.8;
    var halfHeight = 3.1;
    var z = -1.9;

    for (var x = -5; x <= 5; x += 1) {
      var px = x * .78;
      positions.push(px, -halfHeight, z, px, halfHeight, z);
    }
    for (var y = -4; y <= 4; y += 1) {
      var py = y * .65;
      positions.push(-halfWidth, py, z, halfWidth, py, z);
    }

    var geometry = new THREERef.BufferGeometry();
    geometry.setAttribute("position", new THREERef.Float32BufferAttribute(positions, 3));

    var lines = new THREERef.LineSegments(geometry, new THREERef.LineBasicMaterial({
      color: color,
      transparent: true,
      opacity: .04,
      depthWrite: false
    }));
    scene.add(lines);
    return lines;
  }

  function readThemeColors(THREERef) {
    var style = window.getComputedStyle(document.body);
    var a = style.getPropertyValue("--lg-accent").trim() ||
      style.getPropertyValue("--cyan").trim() || "#62e7ff";
    var b = style.getPropertyValue("--lg-accent-2").trim() ||
      style.getPropertyValue("--purple").trim() || "#a78bfa";

    try {
      paletteA = new THREERef.Color(a);
      paletteB = new THREERef.Color(b);
    } catch (error) {
      paletteA = new THREERef.Color("#62e7ff");
      paletteB = new THREERef.Color("#a78bfa");
    }

    /* Keep the user's selected theme as the source palette. Each chapter
       borrows a restrained science-specific tint rather than replacing it. */
    phaseA = [paletteA.clone(), paletteB.clone()];
    phaseB = [
      paletteA.clone().lerp(new THREERef.Color("#65d7cb"), .34),
      paletteB.clone().lerp(new THREERef.Color("#6fa8ee"), .38)
    ];
    phaseC = [
      paletteA.clone().lerp(new THREERef.Color("#dfbd79"), .42),
      paletteB.clone().lerp(new THREERef.Color("#86d7dc"), .46)
    ];

    if (material && material.uniforms) {
      material.uniforms.uColorA.value.copy(paletteA);
      material.uniforms.uColorB.value.copy(paletteB);
    }
    if (grid && grid.material) grid.material.color.copy(paletteA);
    if (stars && stars.material && stars.material.uniforms) {
      stars.material.uniforms.uColor.value.copy(paletteB);
    }
  }

  function buildCameraRails(THREERef) {
    var cameraPoints;
    var targetPoints;

    if (mobile) {
      /* Keep the sculpture in the upper visual field so the chapter copy
         remains readable in the lower portion of the phone viewport. */
      cameraPoints = [
        [-.08, .62, 7.5],
        [-.28, .86, 6.85],
        [.28, .68, 6.48],
        [.18, .36, 6.9],
        [-.12, .53, 7.45]
      ];
      targetPoints = [
        [0, .39, 0],
        [0, .48, 0],
        [0, .40, 0],
        [0, .33, 0],
        [0, .39, 0]
      ];
    } else {
      /* A five-point dolly rail: approach, orbit, pass the field axis,
         then ease back to reveal the final energy state. */
      cameraPoints = [
        [.16, .12, 7.65],
        [.46, .40, 6.72],
        [1.04, .20, 6.28],
        [1.34, -.30, 6.7],
        [.40, .06, 7.48]
      ];
      targetPoints = [
        [.70, .02, 0],
        [.82, .09, 0],
        [.98, .01, 0],
        [.88, -.10, 0],
        [.70, .02, 0]
      ];
    }

    cameraRail = new THREERef.CatmullRomCurve3(cameraPoints.map(function (point) {
      return new THREERef.Vector3(point[0], point[1], point[2]);
    }), false, "catmullrom", .32);

    targetRail = new THREERef.CatmullRomCurve3(targetPoints.map(function (point) {
      return new THREERef.Vector3(point[0], point[1], point[2]);
    }), false, "catmullrom", .32);

    cameraDestination = new THREERef.Vector3();
    targetDestination = new THREERef.Vector3();
    targetCurrent = new THREERef.Vector3();
  }

  function createScene(THREERef) {
    var contextAttributes = {
      alpha: true,
      antialias: !mobile,
      depth: true,
      stencil: false,
      powerPreference: "low-power",
      premultipliedAlpha: true,
      preserveDrawingBuffer: false
    };

    var context = null;
    try {
      context = canvas.getContext("webgl2", contextAttributes) ||
        canvas.getContext("webgl", contextAttributes);
    } catch (error) {
      context = null;
    }
    if (!context) throw new Error("WebGL context unavailable");

    renderer = new THREERef.WebGLRenderer({
      canvas: canvas,
      context: context,
      alpha: true,
      antialias: !mobile,
      powerPreference: "low-power",
      stencil: false,
      depth: true,
      preserveDrawingBuffer: false
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.15 : 1.5));
    renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREERef.SRGBColorSpace;
    renderer.toneMapping = THREERef.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;

    scene = new THREERef.Scene();
    camera = new THREERef.PerspectiveCamera(34, 1, .1, 45);
    buildCameraRails(THREERef);
    cameraRail.getPointAt(0, camera.position);
    targetRail.getPointAt(0, targetCurrent);
    camera.lookAt(targetCurrent);

    model = new THREERef.Group();
    model.position.set(mobile ? 0 : .82, mobile ? .65 : .02, 0);
    model.scale.setScalar(mobile ? .78 : 1);
    scene.add(model);

    /*
     * Three chapter-specific silhouettes from one low-poly sphere:
     * 01 projectile = forward-biased kinetic capsule;
     * 02 force field = pinched dipole / twin-lobe form;
     * 03 conservation = flattened energy body with an equatorial ridge.
     *
     * Finite-difference normals follow the actual deformed surface. The
     * source geometry keeps the original segment counts on every device.
     */
    var vertexShader = [
      "uniform float uTime;",
      "uniform float uChapter;",
      "varying vec3 vWorldPosition;",
      "varying vec3 vNormal;",
      "varying vec3 vLocal;",
      "varying float vEnergy;",
      "vec3 deformSurface(vec3 n, float chapter, float time) {",
      "  float fieldMix = smoothstep(0.12, 0.90, chapter);",
      "  float conserveMix = smoothstep(1.12, 1.90, chapter);",
      "  float nose = 1.0 + 0.10 * n.x - 0.035 * n.z;",
      "  vec3 flight = vec3(n.x * 1.24, n.y * 0.83, n.z * 0.72) * nose;",
      "  flight.y += 0.13 * n.x;",
      "  float waist = exp(-n.y * n.y * 8.5);",
      "  float dipoleRadius = 1.06 - 0.34 * waist + 0.055 * abs(n.y);",
      "  vec3 dipole = vec3(n.x * dipoleRadius, n.y * 1.10, n.z * dipoleRadius);",
      "  float equator = exp(-n.y * n.y * 17.0);",
      "  vec3 conserved = vec3(n.x * 1.12, n.y * 0.70, n.z * 1.12);",
      "  conserved.xz *= 1.0 + equator * 0.075;",
      "  conserved.y += sign(n.y) * equator * 0.025;",
      "  vec3 p = mix(flight, dipole, fieldMix);",
      "  p = mix(p, conserved, conserveMix);",
      "  float longitude = atan(n.z, n.x);",
      "  float latitude = asin(clamp(n.y, -1.0, 1.0));",
      "  float waveA = sin(longitude * 10.0 + latitude * 4.0 - time * 0.19 + chapter * 2.2);",
      "  float waveB = sin(latitude * 18.0 - longitude * 3.0 + time * 0.13);",
      "  float ripple = (waveA * 0.55 + waveB * 0.45) * (0.009 + 0.009 * sin(chapter * 1.57));",
      "  p += n * ripple;",
      "  return p;",
      "}",
      "void main() {",
      "  vec3 n = normalize(position);",
      "  vec3 p = deformSurface(n, uChapter, uTime);",
      "  vec3 reference = abs(n.y) < 0.88 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);",
      "  vec3 tangent = normalize(cross(reference, n));",
      "  vec3 bitangent = normalize(cross(n, tangent));",
      "  vec3 pT = deformSurface(normalize(n + tangent * 0.012), uChapter, uTime);",
      "  vec3 pB = deformSurface(normalize(n + bitangent * 0.012), uChapter, uTime);",
      "  vec3 surfaceNormal = normalize(cross(pT - p, pB - p));",
      "  if (dot(surfaceNormal, n) < 0.0) surfaceNormal = -surfaceNormal;",
      "  vec4 worldPosition = modelMatrix * vec4(p * 1.02, 1.0);",
      "  vWorldPosition = worldPosition.xyz;",
      "  vNormal = normalize(normalMatrix * surfaceNormal);",
      "  vLocal = n;",
      "  vEnergy = 0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * 0.42 + chapter * 1.7));",
      "  gl_Position = projectionMatrix * viewMatrix * worldPosition;",
      "}"
    ].join("\n");

    var fragmentShader = [
      "uniform float uTime;",
      "uniform float uChapter;",
      "uniform float uEnergy;",
      "uniform vec3 uColorA;",
      "uniform vec3 uColorB;",
      "varying vec3 vWorldPosition;",
      "varying vec3 vNormal;",
      "varying vec3 vLocal;",
      "varying float vEnergy;",
      "void main() {",
      "  vec3 N = normalize(vNormal);",
      "  vec3 V = normalize(cameraPosition - vWorldPosition);",
      "  vec3 keyLight = normalize(vec3(-0.52, 0.72, 0.48));",
      "  vec3 fillLight = normalize(vec3(0.58, -0.18, 0.78));",
      "  float facing = clamp(dot(N, V), 0.0, 1.0);",
      "  float fresnel = pow(1.0 - facing, 3.0);",
      "  float diffuse = 0.22 + 0.68 * max(dot(N, keyLight), 0.0) + 0.16 * max(dot(N, fillLight), 0.0);",
      "  float specular = pow(max(dot(reflect(-V, N), keyLight), 0.0), 34.0);",
      "  float longitude = atan(vLocal.z, vLocal.x);",
      "  float latitude = asin(clamp(vLocal.y, -1.0, 1.0));",
      "  float flow = 0.5 + 0.5 * sin(longitude * 8.0 - latitude * 5.0 - uTime * 0.27 + uChapter * 2.4);",
      "  float contour = smoothstep(0.78, 0.98, flow);",
      "  float band = 0.5 + 0.5 * sin(latitude * 15.0 + longitude * 2.0 + uTime * 0.12);",
      "  vec3 base = mix(uColorA, uColorB, smoothstep(0.12, 0.88, band));",
      "  vec3 thinFilm = 0.5 + 0.5 * cos((1.0 - facing) * 5.1 + flow * 2.0 + vec3(0.0, 2.05, 4.1));",
      "  float iridescence = 0.12 + 0.055 * uChapter;",
      "  base = mix(base, base * 0.62 + thinFilm * 0.42, iridescence);",
      "  vec3 color = base * diffuse;",
      "  color += thinFilm * (0.035 + fresnel * 0.09);",
      "  color += fresnel * mix(vec3(0.11, 0.34, 0.48), vec3(0.38, 0.56, 0.76), clamp(uChapter * 0.5, 0.0, 1.0)) * 0.78;",
      "  color += specular * vec3(0.92, 0.98, 1.0) * 0.36;",
      "  color += contour * uEnergy * vec3(0.08, 0.28, 0.38) * (0.24 + vEnergy * 0.24);",
      "  color += pow(fresnel, 2.2) * vec3(0.10, 0.22, 0.34) * 0.28;",
      "  gl_FragColor = vec4(color, 0.965);",
      "  #include <tonemapping_fragment>",
      "  #include <colorspace_fragment>",
      "}"
    ].join("\n");

    material = new THREERef.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uChapter: { value: 0 },
        uEnergy: { value: .55 },
        uColorA: { value: new THREERef.Color("#62e7ff") },
        uColorB: { value: new THREERef.Color("#a78bfa") }
      },
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      transparent: true,
      depthWrite: true
    });

    var coreGeometry = new THREERef.SphereGeometry(1.02, mobile ? 26 : 42, mobile ? 18 : 28);
    var core = new THREERef.Mesh(coreGeometry, material);
    model.add(core);

    /* The wireframe is retained as a dim internal structural lattice. */
    var wireGeometry = new THREERef.WireframeGeometry(
      new THREERef.SphereGeometry(1.045, mobile ? 18 : 28, mobile ? 12 : 18)
    );
    wireMaterial = new THREERef.LineBasicMaterial({
      color: 0xc0e9f7,
      transparent: true,
      opacity: .085,
      depthWrite: false
    });
    var wire = new THREERef.LineSegments(wireGeometry, wireMaterial);
    wire.scale.setScalar(.76);
    wire.rotation.set(.28, -.18, .12);
    model.add(wire);

    orbitGroup = new THREERef.Group();
    model.add(orbitGroup);

    var orbitSpecs = [
      { x: 1.72, y: .72, tilt: .34, color: 0x8edfff, opacity: .44 },
      { x: 1.95, y: .94, tilt: -.62, color: 0xa7a6ff, opacity: .27 },
      { x: 1.36, y: 1.48, tilt: 1.08, color: 0x89e6d5, opacity: .19 }
    ];

    var satelliteGeometry = new THREERef.SphereGeometry(.052, 8, 6);
    orbitSpecs.forEach(function (spec, index) {
      var points = [];
      for (var step = 0; step < 96; step += 1) {
        var angle = (step / 96) * Math.PI * 2;
        points.push(new THREERef.Vector3(
          Math.cos(angle) * spec.x,
          Math.sin(angle) * spec.y,
          0
        ));
      }

      var line = makeLine(THREERef, spec.color, spec.opacity, points, orbitGroup);
      line.rotation.x = spec.tilt;
      line.rotation.y = index === 1 ? .28 : -.12;
      orbitalLines.push({ line: line, opacity: spec.opacity });

      var satellite = new THREERef.Mesh(
        satelliteGeometry,
        new THREERef.MeshBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: .9
        })
      );
      orbitGroup.add(satellite);
      satellites.push({
        mesh: satellite,
        radiusX: spec.x,
        radiusY: spec.y,
        tilt: spec.tilt,
        speed: .22 + index * .08,
        phase: index * 2.1
      });
    });

    halo = new THREERef.Mesh(
      new THREERef.TorusGeometry(1.58, .006, 4, mobile ? 72 : 120),
      new THREERef.MeshBasicMaterial({
        color: 0x9bcfff,
        transparent: true,
        opacity: .16,
        depthWrite: false
      })
    );
    halo.rotation.set(1.1, .22, -.28);
    model.add(halo);

    stars = makeStars(THREERef);
    grid = makeFieldGrid(THREERef, 0x75c8ec);
    readThemeColors(THREERef);

    window.addEventListener("resize", resizeScene, { passive: true });
    document.addEventListener("vsh-theme-change", function () { readThemeColors(THREERef); });
    document.addEventListener("vsh-subject-change", function () { readThemeColors(THREERef); });

    canvas.addEventListener("webglcontextlost", onContextLost, false);
    resizeScene();

    stage.classList.remove("is-static");
    stage.classList.add("is-ready");
    updateScrollState();
    if (active) startLoop();
  }

  function resizeScene() {
    if (!renderer || !camera) return;
    var width = Math.max(1, stage.clientWidth || window.innerWidth);
    var height = Math.max(1, stage.clientHeight || window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.15 : 1.5));
    renderer.setSize(width, height, false);
    if (stars && stars.material && stars.material.uniforms) {
      stars.material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, mobile ? 1.15 : 1.5);
    }
  }

  function disposeMaterial(materialToDispose) {
    if (!materialToDispose) return;
    if (Array.isArray(materialToDispose)) {
      materialToDispose.forEach(disposeMaterial);
      return;
    }
    materialToDispose.dispose();
  }

  function disposeScene(forceContextLoss) {
    if (destroyed && !renderer) return;
    destroyed = true;
    stopLoop();

    if (scene) {
      scene.traverse(function (object) {
        if (object.geometry && typeof object.geometry.dispose === "function") {
          object.geometry.dispose();
        }
        if (object.material) disposeMaterial(object.material);
      });
    }

    if (renderer) {
      renderer.dispose();
      if (forceContextLoss && typeof renderer.forceContextLoss === "function") {
        renderer.forceContextLoss();
      }
      renderer = null;
    }
    scene = null;
    camera = null;
    model = null;
  }

  function onContextLost(event) {
    if (event && event.preventDefault) event.preventDefault();
    disposeScene(false);
    stage.classList.remove("is-ready");
    stage.classList.add("is-static");
  }

  function renderFrame(timestamp) {
    frameId = 0;
    if (!renderer || !active || document.hidden || destroyed) return;

    if (lastFrameTime && timestamp - lastFrameTime < frameInterval) {
      frameId = window.requestAnimationFrame(renderFrame);
      return;
    }

    var delta = lastFrameTime ? clamp((timestamp - lastFrameTime) / 1000, 0, .04) : 1 / 60;
    lastFrameTime = timestamp;

    /* Inertial follow makes rapid scroll changes settle instead of snapping. */
    currentProgress += (targetProgress - currentProgress) * (mobile ? .085 : .105);
    var railProgress = smootherstep(currentProgress);
    var chapter = currentProgress * 2;
    var fieldFocus = 1 - clamp(Math.abs(chapter - 1), 0, 1);
    var time = timestamp * .001;

    cameraRail.getPointAt(railProgress, cameraDestination);
    targetRail.getPointAt(railProgress, targetDestination);
    cameraDestination.x += Math.sin(time * .11) * .012;
    cameraDestination.y += Math.cos(time * .13) * .009;
    camera.position.lerp(cameraDestination, mobile ? .075 : .085);
    targetCurrent.lerp(targetDestination, .09);
    camera.lookAt(targetCurrent);
    camera.rotateZ(Math.sin(time * .075 + currentProgress) * .0025);

    if (material && material.uniforms) {
      material.uniforms.uTime.value = time;
      material.uniforms.uChapter.value = chapter;
      material.uniforms.uEnergy.value = .46 + fieldFocus * .26 + .10 * Math.sin(time * .34);
    }

    if (wireMaterial) wireMaterial.opacity = .055 + fieldFocus * .035;

    model.rotation.y += delta * (.105 + fieldFocus * .075);
    model.rotation.x = Math.sin(time * .17) * .055 + (currentProgress - .5) * .085;
    model.rotation.z = Math.sin(time * .12) * .025;
    model.position.y = (mobile ? .65 : .02) + Math.sin(time * .38) * .035;
    model.scale.setScalar((mobile ? .78 : 1) * (1 + fieldFocus * .018));

    /* Orbital geometry stays constant; only its plane and intensity choreograph
       the scientific idea: trajectory, dipole field, then conserved ring. */
    orbitGroup.rotation.x = .24 + chapter * .10 + Math.sin(time * .09) * .025;
    orbitGroup.rotation.y = time * .045 + chapter * .24;
    orbitGroup.rotation.z = -.10 + chapter * .16;
    orbitalLines.forEach(function (entry, index) {
      var chapterGain = index === 0 ? (1 - fieldFocus * .18) : (.72 + fieldFocus * .28);
      entry.line.material.opacity = entry.opacity * chapterGain;
    });

    satellites.forEach(function (satellite) {
      var angle = time * satellite.speed + satellite.phase + currentProgress * .72;
      satellite.mesh.position.set(
        Math.cos(angle) * satellite.radiusX,
        Math.sin(angle) * satellite.radiusY,
        Math.sin(angle * .72) * .18
      );
      satellite.mesh.position.applyAxisAngle(new THREE.Vector3(1, 0, 0), satellite.tilt);
    });

    if (halo) {
      halo.rotation.x = 1.1 + chapter * .12;
      halo.rotation.y = .22 + time * .025;
      halo.rotation.z = -.28 + chapter * .16;
      halo.material.opacity = .10 + fieldFocus * .075;
    }

    if (stars && stars.material && stars.material.uniforms) {
      stars.rotation.z = Math.sin(time * .035) * .012;
      stars.material.uniforms.uTime.value = time;
    }

    if (grid && grid.material) {
      grid.material.opacity = .024 + fieldFocus * .062;
      grid.rotation.z = chapter * .035;
    }

    if (phaseA && phaseB && phaseC && material && material.uniforms) {
      var paletteProgress = clamp(currentProgress, 0, 1);
      if (paletteProgress < .5) {
        material.uniforms.uColorA.value.lerpColors(phaseA[0], phaseB[0], smooth01(paletteProgress * 2));
        material.uniforms.uColorB.value.lerpColors(phaseA[1], phaseB[1], smooth01(paletteProgress * 2));
      } else {
        material.uniforms.uColorA.value.lerpColors(phaseB[0], phaseC[0], smooth01((paletteProgress - .5) * 2));
        material.uniforms.uColorB.value.lerpColors(phaseB[1], phaseC[1], smooth01((paletteProgress - .5) * 2));
      }
    }

    renderer.render(scene, camera);
    frameId = window.requestAnimationFrame(renderFrame);
  }

  function loadThree() {
    if (modulePromise || reducedMotion || lowPower || destroyed) return modulePromise;

    modulePromise = import("https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js")
      .then(function (moduleTHREE) {
        if (destroyed || !document.body.contains(canvas)) return;
        THREE = moduleTHREE;
        createScene(THREE);
      })
      .catch(function () {
        stage.classList.remove("is-ready");
        stage.classList.add("is-static");
      });

    return modulePromise;
  }

  if (reducedMotion || lowPower) {
    stage.classList.add("is-static");
    updateScrollState();
  } else {
    var warmObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          loadThree();
          warmObserver.disconnect();
        }
      });
    }, { rootMargin: "520px 0px 520px 0px", threshold: 0 });
    warmObserver.observe(story);

    var visibilityObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        setVisible(entry.isIntersecting && entry.intersectionRatio > 0);
      });
    }, { threshold: 0, rootMargin: "0px" });
    visibilityObserver.observe(story);

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stopLoop();
      else if (active) startLoop();
    });
  }

  window.addEventListener("scroll", scheduleScrollState, { passive: true });
  window.addEventListener("resize", scheduleScrollState, { passive: true });
  updateScrollState();

  if (motionQuery && motionQuery.addEventListener) {
    motionQuery.addEventListener("change", function (event) {
      if (event.matches) {
        reducedMotion = true;
        disposeScene(true);
        stage.classList.remove("is-ready");
        stage.classList.add("is-static");
        dispatchCinematicVisibility(false);
      }
    });
  }

  window.addEventListener("pagehide", function () {
    disposeScene(true);
  }, { once: true });
})();