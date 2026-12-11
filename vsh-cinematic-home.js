/* VSH Cinematic Homepage — one lightweight, scroll-directed Three.js scene.
   The module loads only near the story section and renders only while it is visible. */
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
  var renderer = null;
  var scene = null;
  var camera = null;
  var model = null;
  var core = null;
  var orbitGroup = null;
  var satellites = [];
  var stars = null;
  var grid = null;
  var material = null;
  var wireMaterial = null;
  var THREE = null;
  var resizeObserver = null;
  var lastFrameTime = 0;
  var frameInterval = mobile ? 1000 / 24 : 1000 / 30;
  var paletteA = null;
  var paletteB = null;
  var phaseA = null;
  var phaseB = null;
  var phaseC = null;
  var cameraPoints = [
    { x: .18, y: .08, z: 6.35 },
    { x: .35, y: -.12, z: 6.0 },
    { x: .02, y: .1, z: 6.65 }
  ];

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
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
    var phase = targetProgress * 2;
    var activeIndex = Math.min(2, Math.round(phase));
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

  function makeLine(THREE, color, opacity, points, parent) {
    var geometry = new THREE.BufferGeometry().setFromPoints(points);
    var line = new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({
      color: color,
      transparent: true,
      opacity: opacity,
      depthWrite: false
    }));
    parent.add(line);
    return line;
  }

  function makeStars(THREE) {
    var count = mobile ? 125 : 260;
    var values = new Float32Array(count * 3);
    for (var i = 0; i < count; i += 1) {
      var seed = i + 1;
      values[i * 3] = Math.sin(seed * 12.9898) * 5.9;
      values[i * 3 + 1] = Math.cos(seed * 7.233) * 3.7;
      values[i * 3 + 2] = -1.6 - ((seed * 17) % 80) / 10;
    }
    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(values, 3));
    var points = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: 0x9bcbe6,
      size: mobile ? .018 : .022,
      transparent: true,
      opacity: .42,
      sizeAttenuation: true,
      depthWrite: false
    }));
    scene.add(points);
    return points;
  }

  function makeFieldGrid(THREE, color) {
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
    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    var lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
      color: color,
      transparent: true,
      opacity: .075,
      depthWrite: false
    }));
    scene.add(lines);
    return lines;
  }

  function readThemeColors(THREE) {
    var style = window.getComputedStyle(document.body);
    var a = style.getPropertyValue("--lg-accent").trim() || style.getPropertyValue("--cyan").trim() || "#62e7ff";
    var b = style.getPropertyValue("--lg-accent-2").trim() || style.getPropertyValue("--purple").trim() || "#a78bfa";
    try {
      paletteA = new THREE.Color(a);
      paletteB = new THREE.Color(b);
    } catch (error) {
      paletteA = new THREE.Color("#62e7ff");
      paletteB = new THREE.Color("#a78bfa");
    }
    phaseA = [paletteA.clone(), paletteB.clone()];
    phaseB = [paletteA.clone().lerp(new THREE.Color("#65d7cb"), .34), paletteB.clone().lerp(new THREE.Color("#6fa8ee"), .38)];
    phaseC = [paletteA.clone().lerp(new THREE.Color("#dfbd79"), .42), paletteB.clone().lerp(new THREE.Color("#86d7dc"), .46)];
    if (material && material.uniforms) {
      material.uniforms.uColorA.value.copy(paletteA);
      material.uniforms.uColorB.value.copy(paletteB);
    }
    if (grid && grid.material) grid.material.color.copy(paletteA);
  }

  function createScene(THREE) {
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

    renderer = new THREE.WebGLRenderer({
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
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.info.autoReset = true;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, 1, .1, 45);
    camera.position.set(cameraPoints[0].x, cameraPoints[0].y, cameraPoints[0].z);

    model = new THREE.Group();
    model.position.set(mobile ? 0 : .82, mobile ? .65 : .02, 0);
    model.scale.setScalar(mobile ? .78 : 1);
    scene.add(model);

    var vertexShader = [
      "uniform float uTime;",
      "uniform float uMorph;",
      "varying vec3 vWorldPosition;",
      "varying vec3 vNormal;",
      "varying vec3 vLocal;",
      "void main() {",
      "  vec3 p = position;",
      "  float waveA = sin(p.x * 5.8 + uTime * 0.34) * cos(p.y * 6.4 - uTime * 0.22);",
      "  float waveB = sin(p.z * 8.0 + p.y * 3.4 + uTime * 0.18);",
      "  float displacement = mix(waveA * 0.012, waveA * 0.055 + waveB * 0.025, uMorph);",
      "  vec3 displaced = p + normal * displacement;",
      "  vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);",
      "  vWorldPosition = worldPosition.xyz;",
      "  vNormal = normalize(mat3(modelMatrix) * normal);",
      "  vLocal = displaced;",
      "  gl_Position = projectionMatrix * viewMatrix * worldPosition;",
      "}"
    ].join("\n");

    var fragmentShader = [
      "uniform float uTime;",
      "uniform float uMorph;",
      "uniform vec3 uColorA;",
      "uniform vec3 uColorB;",
      "varying vec3 vWorldPosition;",
      "varying vec3 vNormal;",
      "varying vec3 vLocal;",
      "void main() {",
      "  vec3 normal = normalize(vNormal);",
      "  vec3 viewDirection = normalize(cameraPosition - vWorldPosition);",
      "  float facing = max(dot(normal, viewDirection), 0.0);",
      "  float fresnel = pow(1.0 - facing, 2.45);",
      "  float bands = 0.5 + 0.5 * sin(vLocal.y * 5.6 + vLocal.x * 2.7 + uTime * 0.12);",
      "  float blend = clamp(0.19 + bands * 0.34 + uMorph * 0.3 + normal.y * 0.12, 0.0, 1.0);",
      "  vec3 base = mix(uColorA, uColorB, blend);",
      "  float rim = pow(max(dot(reflect(-viewDirection, normal), normalize(vec3(-0.45, 0.6, 0.7))), 0.0), 18.0);",
      "  vec3 color = base * (0.42 + 0.42 * max(normal.y, 0.0)) + fresnel * vec3(0.32, 0.55, 0.8) + rim * vec3(0.55, 0.82, 1.0);",
      "  color += uMorph * bands * vec3(0.035, 0.05, 0.085);",
      "  gl_FragColor = vec4(color, 0.94);",
      "}"
    ].join("\n");

    material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: .12 },
        uColorA: { value: new THREE.Color("#62e7ff") },
        uColorB: { value: new THREE.Color("#a78bfa") }
      },
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      transparent: true,
      depthWrite: true
    });

    var sphereGeometry = new THREE.SphereGeometry(1.02, mobile ? 26 : 42, mobile ? 18 : 28);
    core = new THREE.Mesh(sphereGeometry, material);
    model.add(core);

    var wireGeometry = new THREE.WireframeGeometry(new THREE.SphereGeometry(1.045, mobile ? 18 : 28, mobile ? 12 : 18));
    wireMaterial = new THREE.LineBasicMaterial({
      color: 0xb9eaff,
      transparent: true,
      opacity: .22,
      depthWrite: false
    });
    var wire = new THREE.LineSegments(wireGeometry, wireMaterial);
    model.add(wire);

    orbitGroup = new THREE.Group();
    model.add(orbitGroup);
    var orbitSpecs = [
      { x: 1.72, y: .72, tilt: .34, color: 0x8edfff, opacity: .48 },
      { x: 1.95, y: .94, tilt: -.62, color: 0xa7a6ff, opacity: .28 },
      { x: 1.36, y: 1.48, tilt: 1.08, color: 0x89e6d5, opacity: .2 }
    ];
    var orbitGeometry = new THREE.SphereGeometry(.052, 8, 6);
    orbitSpecs.forEach(function (spec, index) {
      var points = [];
      for (var step = 0; step < 96; step += 1) {
        var angle = (step / 96) * Math.PI * 2;
        points.push(new THREE.Vector3(Math.cos(angle) * spec.x, Math.sin(angle) * spec.y, 0));
      }
      var line = makeLine(THREE, spec.color, spec.opacity, points, orbitGroup);
      line.rotation.x = spec.tilt;
      line.rotation.y = index === 1 ? .28 : -.12;
      var satellite = new THREE.Mesh(orbitGeometry, new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: .92
      }));
      orbitGroup.add(satellite);
      satellites.push({ mesh: satellite, radiusX: spec.x, radiusY: spec.y, tilt: spec.tilt, speed: .22 + index * .08, phase: index * 2.1 });
    });

    var halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.58, .006, 4, mobile ? 72 : 120),
      new THREE.MeshBasicMaterial({ color: 0x9bcfff, transparent: true, opacity: .19, depthWrite: false })
    );
    halo.rotation.set(1.1, .22, -.28);
    model.add(halo);

    stars = makeStars(THREE);
    grid = makeFieldGrid(THREE, 0x75c8ec);
    readThemeColors(THREE);

    window.addEventListener("resize", resizeScene, { passive: true });
    document.addEventListener("vsh-theme-change", function () { readThemeColors(THREE); });
    document.addEventListener("vsh-subject-change", function () { readThemeColors(THREE); });
    document.addEventListener("vsh-cinematic-visibility", function (event) {
      if (event.detail && event.detail.active) startLoop();
      else stopLoop();
    });

    canvas.addEventListener("webglcontextlost", onContextLost, false);
    resizeScene();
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
  }

  function onContextLost(event) {
    if (event && event.preventDefault) event.preventDefault();
    destroyed = true;
    stopLoop();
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
    lastFrameTime = timestamp;

    currentProgress += (targetProgress - currentProgress) * (mobile ? .075 : .09);
    var phase = currentProgress * 2;
    var segment = Math.min(1, Math.floor(phase));
    var segmentMix = clamp(phase - segment, 0, 1);
    var cameraA = cameraPoints[segment];
    var cameraB = cameraPoints[Math.min(2, segment + 1)];
    var smoothMix = segmentMix * segmentMix * (3 - 2 * segmentMix);

    camera.position.x += ((cameraA.x + (cameraB.x - cameraA.x) * smoothMix) - camera.position.x) * .045;
    camera.position.y += ((cameraA.y + (cameraB.y - cameraA.y) * smoothMix) - camera.position.y) * .045;
    camera.position.z += ((cameraA.z + (cameraB.z - cameraA.z) * smoothMix) - camera.position.z) * .045;
    camera.lookAt(model.position.x * .2, model.position.y * .2, 0);

    var time = timestamp * .001;
    var morph = .12 + .78 * Math.sin(currentProgress * Math.PI);
    material.uniforms.uTime.value = time;
    material.uniforms.uMorph.value = morph;
    if (wireMaterial) wireMaterial.opacity = .23 - morph * .15;
    model.rotation.y += .0017;
    model.rotation.x = Math.sin(time * .18) * .055 + currentProgress * .08;
    model.position.y = (mobile ? .65 : .02) + Math.sin(time * .42) * .045;
    model.scale.setScalar((mobile ? .78 : 1) * (1 + morph * .025));
    orbitGroup.rotation.y = time * .065 + currentProgress * .35;
    orbitGroup.rotation.z = Math.sin(time * .12) * .035;
    satellites.forEach(function (satellite) {
      var angle = time * satellite.speed + satellite.phase + currentProgress * .8;
      satellite.mesh.position.set(
        Math.cos(angle) * satellite.radiusX,
        Math.sin(angle) * satellite.radiusY,
        Math.sin(angle * .7) * .18
      );
      satellite.mesh.position.applyAxisAngle(new THREE.Vector3(1, 0, 0), satellite.tilt);
    });
    if (stars) stars.rotation.z = Math.sin(time * .04) * .015;
    if (grid && grid.material) grid.material.opacity = .055 + morph * .04;

    var colorMix = clamp(currentProgress, 0, 1);
    if (phaseA && phaseB && phaseC) {
      if (colorMix < .5) {
        material.uniforms.uColorA.value.lerpColors(phaseA[0], phaseB[0], colorMix * 2);
        material.uniforms.uColorB.value.lerpColors(phaseA[1], phaseB[1], colorMix * 2);
      } else {
        material.uniforms.uColorA.value.lerpColors(phaseB[0], phaseC[0], (colorMix - .5) * 2);
        material.uniforms.uColorB.value.lerpColors(phaseB[1], phaseC[1], (colorMix - .5) * 2);
      }
    }
    renderer.render(scene, camera);
    frameId = window.requestAnimationFrame(renderFrame);
  }

  function disposeScene() {
    destroyed = true;
    stopLoop();
    if (resizeObserver) resizeObserver.disconnect();
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss();
      renderer = null;
    }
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
        stopLoop();
        if (renderer) disposeScene();
        stage.classList.remove("is-ready");
        stage.classList.add("is-static");
        dispatchCinematicVisibility(false);
      }
    });
  }

  window.addEventListener("pagehide", disposeScene, { once: true });
})();