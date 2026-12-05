(function (global, document) {
  "use strict";
  var reducedMotion = !!(global.matchMedia &&
    global.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  function bindSurfacePulse(element) {
    if (!element || element.__vshLiquidPulse) return;
    element.__vshLiquidPulse = true;
    element.setAttribute("data-liquid-physics", "mass-spring-damper");
    var displacement = 0, velocity = 0, pointerX = 50, pointerY = 50;
    var frame = 0, previousTime = 0, stiffness = 176, damping = 22;
    function pulse(event) {
      if (reducedMotion) return;
      var rect = element.getBoundingClientRect();
      if (event && rect.width && rect.height) {
        pointerX = clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100);
        pointerY = clamp(((event.clientY - rect.top) / rect.height) * 100, 0, 100);
      } else { pointerX = 50; pointerY = 50; }
      displacement = 1;
      velocity = 2.4;
      element.style.setProperty("--vsh-liquid-x", pointerX.toFixed(2) + "%");
      element.style.setProperty("--vsh-liquid-y", pointerY.toFixed(2) + "%");
      element.style.setProperty("--vsh-liquid-energy", "1");
      if (!frame) { previousTime = 0; frame = global.requestAnimationFrame(step); }
    }
    function step(now) {
      var dt = previousTime ? clamp((now - previousTime) / 1000, 0.001, 0.032) : 1 / 60;
      previousTime = now;
      var acceleration = (-stiffness * displacement) - (damping * velocity);
      velocity += acceleration * dt;
      displacement += velocity * dt;
      element.style.setProperty("--vsh-liquid-energy", clamp(Math.abs(displacement), 0, 1).toFixed(3));
      if (Math.abs(displacement) < 0.004 && Math.abs(velocity) < 0.025) {
        element.style.setProperty("--vsh-liquid-energy", "0");
        frame = 0; previousTime = 0; return;
      }
      frame = global.requestAnimationFrame(step);
    }
    element.addEventListener("pointerdown", pulse, { passive: true });
    element.addEventListener("focusin", function () { pulse(null); });
    element.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") pulse(null);
    });
  }

  function bindSubjectPill() {
    var segment = document.getElementById("subject-seg");
    if (!segment) return;
    var pill = segment.querySelector(".subject-pill");
    if (!pill || pill.__vshLiquidSpring) return;
    pill.__vshLiquidSpring = true;
    pill.setAttribute("data-liquid-physics", "mass-spring-damper");
    pill.style.transition = "none";
    var position = 0, velocity = 0, target = 0, scale = 1, scaleVelocity = 0;
    var frame = 0, previousTime = 0, positionStiffness = 260, positionDamping = 26;
    var scaleStiffness = 245, scaleDamping = 25;
    function activeSubject() {
      var active = segment.querySelector('button[data-subject][aria-pressed="true"]');
      return active ? active.getAttribute("data-subject") : "physics";
    }
    function measureTarget(subject) { return (subject === "chemistry" ? 1 : 0) * pill.offsetWidth; }
    function writePosition() {
      pill.style.transform = "translate3d(" + position.toFixed(2) + "px,0,0) scaleX(" + scale.toFixed(3) + ")";
      pill.style.setProperty("--vsh-liquid-energy", clamp(Math.abs(scale - 1) * 2.5, 0, 1).toFixed(3));
    }
    function animate(now) {
      var dt = previousTime ? clamp((now - previousTime) / 1000, 0.001, 0.032) : 1 / 60;
      previousTime = now;
      var positionAcceleration = (target - position) * positionStiffness - positionDamping * velocity;
      velocity += positionAcceleration * dt;
      position += velocity * dt;
      var scaleAcceleration = (1 - scale) * scaleStiffness - scaleDamping * scaleVelocity;
      scaleVelocity += scaleAcceleration * dt;
      scale = clamp(scale + scaleVelocity * dt, 0.86, 1.16);
      writePosition();
      if (Math.abs(target - position) < 0.25 && Math.abs(velocity) < 1 &&
          Math.abs(scale - 1) < 0.003 && Math.abs(scaleVelocity) < 0.02) {
        position = target; velocity = 0; scale = 1; scaleVelocity = 0;
        writePosition(); frame = 0; previousTime = 0; return;
      }
      frame = global.requestAnimationFrame(animate);
    }
    function startSpring() {
      if (reducedMotion) {
        position = target; velocity = 0; scale = 1; scaleVelocity = 0; writePosition(); return;
      }
      if (!frame) { previousTime = 0; frame = global.requestAnimationFrame(animate); }
    }
    function setSubject(subject, pressed) {
      target = measureTarget(subject);
      if (reducedMotion) { startSpring(); return; }
      var delta = target - position;
      if (Math.abs(delta) > 0.5) velocity += Math.sign(delta) * Math.min(130, Math.abs(delta) * 0.42);
      if (pressed) scaleVelocity -= 3.4;
      startSpring();
    }
    segment.addEventListener("pointerdown", function (event) {
      var rect = pill.getBoundingClientRect();
      var localX = rect.width ? clamp((event.clientX - rect.left) / rect.width, 0, 1) : 0.5;
      pill.style.setProperty("--vsh-liquid-x", (localX * 100).toFixed(2) + "%");
      pill.style.setProperty("--vsh-liquid-y", "50%");
      if (!reducedMotion) { scaleVelocity -= 4.5; setSubject(activeSubject(), true); }
    }, { passive: true });
    document.addEventListener("vsh-subject-change", function (event) {
      var subject = event && event.detail && event.detail.subject ? event.detail.subject : activeSubject();
      setSubject(subject, false);
    });
    function refreshTarget() {
      var measured = measureTarget(activeSubject());
      if (Math.abs(measured - target) <= 0.5) return;
      target = measured;
      startSpring();
    }
    global.addEventListener("resize", refreshTarget, { passive: true });
    // Layout can change without a window resize (scroll locking, workspace views,
    // font loading or responsive container changes). Keep the spring target aligned.
    if (typeof global.ResizeObserver === "function") {
      var targetObserver = new global.ResizeObserver(refreshTarget);
      targetObserver.observe(segment);
    }
    target = measureTarget(activeSubject());
    position = target;
    writePosition();
  }
  function initialize() {
    bindSubjectPill();
    bindSurfacePulse(document.querySelector(".catalog-search-control"));
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else { initialize(); }
})(window, document);
