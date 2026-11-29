(function () {
  "use strict";

  var splash = document.getElementById("vsh-splash");
  var fill = document.getElementById("vsh-splash-fill");
  var count = document.getElementById("vsh-splash-count");
  var percent = document.getElementById("vsh-splash-percent");
  var progress = splash && splash.querySelector('[role="progressbar"]');
  var skip = document.getElementById("vsh-splash-skip");
  var progressBar = document.querySelector("#vsh-scroll-progress span");
  if (!splash) return;

  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var startedAt = performance.now();
  var minDuration = reduceMotion ? 280 : 850;
  var maxDuration = reduceMotion ? 1300 : 3000;
  var loaded = document.readyState === "complete";
  var finished = false;
  var frameId = 0;

  function setProgress(value, label) {
    var p = Math.max(0, Math.min(100, Math.round(value)));
    if (fill) fill.style.width = p + "%";
    if (percent) percent.textContent = p + "%";
    if (progress) progress.setAttribute("aria-valuenow", String(p));
    if (label && count) count.textContent = label;
  }

  function finish() {
    if (finished) return;
    finished = true;
    if (frameId) cancelAnimationFrame(frameId);
    setProgress(100, "Ready · Opening your workspace");
    window.setTimeout(function () {
      splash.classList.add("is-leaving");
      document.documentElement.classList.remove("vsh-booting");
      window.setTimeout(function () {
        if (splash.parentNode) splash.parentNode.removeChild(splash);
      }, reduceMotion ? 0 : 560);
    }, reduceMotion ? 0 : 180);
  }

  function tick(now) {
    if (finished) return;
    var elapsed = now - startedAt;
    var catalogReady = typeof CATALOG !== "undefined" && Array.isArray(CATALOG);
    var ready = loaded && catalogReady;
    var value = ready
      ? 12 + Math.min(88, (elapsed / minDuration) * 88)
      : Math.min(92, 12 + (elapsed / maxDuration) * 80);

    var labels = elapsed < 420 ? "Initializing interface…" :
      elapsed < 1050 ? "Loading visual modules…" :
      elapsed < 1850 ? "Preparing simulation catalog…" :
      "Finalizing workspace…";
    setProgress(value, ready ? (elapsed < minDuration * 0.72 ? "Syncing your workspace…" : "Workspace ready…") : labels);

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
