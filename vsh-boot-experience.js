(function () {
  "use strict";

  var splash = document.getElementById("vsh-splash");
  if (!splash) return;

  var ring = document.getElementById("vsh-splash-progress");
  var count = document.getElementById("vsh-splash-count");
  var message = document.getElementById("vsh-splash-message");
  var percent = document.getElementById("vsh-splash-percent");
  var skip = document.getElementById("vsh-splash-skip");
  var progressBar = document.querySelector("#vsh-scroll-progress span");
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var startedAt = performance.now();
  var minDuration = reduceMotion ? 1600 : 4200;
  var maxDuration = reduceMotion ? 3200 : 7000;
  var messageInterval = reduceMotion ? 1200 : 850;
  var loaded = document.readyState === "complete";
  var finished = false;
  var frameId = 0;
  var lastPercent = -1;
  var lastMessageIndex = -1;

  var messages = [
    "Every concept starts with curiosity.",
    "Explore Physics through interactive visual models.",
    "Bring Chemistry topics to life with visual experiments.",
    "Adjust variables. Observe graphs. Understand the result.",
    "Your JEE learning workspace is almost ready."
  ];

  function updateMessage(index) {
    if (!message || index === lastMessageIndex) return;
    lastMessageIndex = index;
    if (!reduceMotion) message.classList.add("is-changing");
    window.setTimeout(function () {
      if (!message || finished) return;
      message.textContent = messages[index];
      message.classList.remove("is-changing");
    }, reduceMotion ? 0 : 140);
  }

  function setProgress(value, label) {
    var p = Math.max(0, Math.min(100, Math.round(value)));
    if (p !== lastPercent) {
      lastPercent = p;
      if (ring) {
        ring.style.setProperty("--vsh-boot-progress", p + "%");
        ring.setAttribute("aria-valuenow", String(p));
      }
      if (percent) percent.textContent = p + "%";
    }
    if (label && count) count.textContent = label;
  }

  function finish() {
    if (finished) return;
    finished = true;
    if (frameId) cancelAnimationFrame(frameId);
    if (message) {
      message.classList.remove("is-changing");
      message.textContent = "Your learning space is ready. Let's explore.";
    }
    setProgress(100, "Ready · Opening your workspace");
    window.setTimeout(function () {
      splash.classList.add("is-leaving");
      document.documentElement.classList.remove("vsh-booting");
      window.setTimeout(function () {
        if (splash.parentNode) splash.parentNode.removeChild(splash);
      }, reduceMotion ? 0 : 560);
    }, reduceMotion ? 0 : 520);
  }

  function tick(now) {
    if (finished) return;
    var elapsed = now - startedAt;
    var catalogReady = typeof CATALOG !== "undefined" && Array.isArray(CATALOG);
    var ready = loaded && catalogReady;
    var value = ready
      ? 12 + Math.min(88, (elapsed / minDuration) * 88)
      : Math.min(92, 12 + (elapsed / maxDuration) * 80);

    var stage = !loaded ? "Loading website resources…" :
      !catalogReady ? "Preparing the simulation catalog…" :
      elapsed < 1500 ? "Setting up the visual workspace…" :
      elapsed < 2900 ? "Organizing Physics and Chemistry labs…" :
      "Finishing your learning space…";

    updateMessage(Math.min(messages.length - 1, Math.floor(elapsed / messageInterval)));
    setProgress(value, ready ? "Synchronizing your learning space…" : stage);

    if ((ready && elapsed >= minDuration) || elapsed >= maxDuration) {
      finish();
      return;
    }
    frameId = requestAnimationFrame(tick);
  }

  document.documentElement.classList.add("vsh-booting");
  window.addEventListener("load", function () { loaded = true; }, { once: true });
  if (skip) skip.addEventListener("click", finish);
  frameId = requestAnimationFrame(tick);

  if (progressBar) {
    var scrollFrame = 0;
    function updateScrollProgress() {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(function () {
        scrollFrame = 0;
        var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        var ratio = Math.max(0, Math.min(1, window.scrollY / max));
        progressBar.style.transform = "scaleX(" + ratio + ")";
      });
    }
    window.addEventListener("scroll", updateScrollProgress, { passive: true });
    window.addEventListener("resize", updateScrollProgress, { passive: true });
    updateScrollProgress();
  }
})();