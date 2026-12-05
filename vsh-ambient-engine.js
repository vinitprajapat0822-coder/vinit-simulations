(function () {
  "use strict";

  var STORAGE_KEY = "vsh-ambient-settings-v1";
  var defaults = {
    strength: 22,
    smoothing: 280,
    blur: 28,
    keepReadable: true,
    dimOnScroll: true,
    dimDuration: 500,
    performance: "auto"
  };
  var settings = Object.assign({}, defaults);
  var root = document.documentElement;
  var body = document.body;
  var fields = {
    strength: document.getElementById("ambient-strength"),
    smoothing: document.getElementById("ambient-smoothing"),
    blur: document.getElementById("ambient-blur"),
    keepReadable: document.getElementById("ambient-keep-readable"),
    dimOnScroll: document.getElementById("ambient-dim-scroll"),
    dimDuration: document.getElementById("ambient-dim-duration"),
    performance: document.getElementById("ambient-performance")
  };
  var outputs = {
    strength: document.getElementById("ambient-strength-value"),
    smoothing: document.getElementById("ambient-smoothing-value"),
    blur: document.getElementById("ambient-blur-value"),
    dimDuration: document.getElementById("ambient-dim-duration-value")
  };
  var motionStatus = document.getElementById("ambient-motion-status");
  var performanceStatus = document.getElementById("ambient-performance-status");
  var resetButton = document.getElementById("ambient-reset-defaults");
  var panel = document.querySelector(".ambient-settings");
  var scrollTimer = 0;
  var recentLongTasks = [];
  var adaptiveReason = "";
  var longTaskObserver = null;
  var motionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  function clampNumber(value, min, max, fallback) {
    var n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }

  function readSaved() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;
      settings.strength = clampNumber(saved.strength, 0, 50, defaults.strength);
      settings.smoothing = clampNumber(saved.smoothing, 100, 800, defaults.smoothing);
      settings.blur = clampNumber(saved.blur, 0, 60, defaults.blur);
      settings.keepReadable = typeof saved.keepReadable === "boolean" ? saved.keepReadable : defaults.keepReadable;
      settings.dimOnScroll = typeof saved.dimOnScroll === "boolean" ? saved.dimOnScroll : defaults.dimOnScroll;
      settings.dimDuration = clampNumber(saved.dimDuration, 100, 1200, defaults.dimDuration);
      settings.performance = ["auto", "full", "low"].indexOf(saved.performance) >= 0 ? saved.performance : defaults.performance;
    } catch (error) {}
  }

  function save() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch (error) {}
  }

  function renderControls() {
    Object.keys(fields).forEach(function (key) {
      var field = fields[key];
      if (!field) return;
      if (field.type === "checkbox") field.checked = !!settings[key];
      else field.value = String(settings[key]);
    });
    if (outputs.strength) outputs.strength.textContent = settings.strength + "%";
    if (outputs.smoothing) outputs.smoothing.textContent = settings.smoothing + " ms";
    if (outputs.blur) outputs.blur.textContent = settings.blur + " px";
    if (outputs.dimDuration) outputs.dimDuration.textContent = settings.dimDuration + " ms";
  }

  function applySettings(shouldSave) {
    root.style.setProperty("--vsh-ambient-strength", String(settings.strength));
    root.style.setProperty("--vsh-ambient-smoothing", settings.smoothing + "ms");
    root.style.setProperty("--vsh-ambient-blur", settings.blur + "px");
    root.style.setProperty("--vsh-ambient-dim-duration", settings.dimDuration + "ms");
    root.style.setProperty("--vsh-ambient-css-opacity", String(Math.min(1, settings.strength / 22 * .82)));
    body.setAttribute("data-ambient-readable", settings.keepReadable ? "on" : "off");
    body.setAttribute("data-ambient-dim-scroll", settings.dimOnScroll ? "on" : "off");
    renderControls();
    if (shouldSave) save();
    document.dispatchEvent(new CustomEvent("vsh-ambient-settings-change", {
      detail: {
        strength: settings.strength,
        smoothing: settings.smoothing,
        blur: settings.blur,
        keepReadable: settings.keepReadable,
        dimOnScroll: settings.dimOnScroll,
        dimDuration: settings.dimDuration
      }
    }));
    if (!settings.dimOnScroll) {
      window.clearTimeout(scrollTimer);
      body.removeAttribute("data-ambient-scrolling");
    }
  }

  function hasLowPowerHints() {
    var memory = Number(navigator.deviceMemory || 0);
    var cores = Number(navigator.hardwareConcurrency || 0);
    var connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    var saveData = !!(connection && connection.saveData);
    var smallScreen = window.matchMedia && window.matchMedia("(max-width: 700px)").matches;
    return saveData || (memory > 0 && memory <= 4) || (cores > 0 && cores <= 4) || (smallScreen && (!memory || memory <= 4));
  }

  function applyPerformance() {
    var mode = settings.performance === "low" ? "low" :
      settings.performance === "full" ? "full" :
      ((hasLowPowerHints() || adaptiveReason) ? "low" : "full");
    body.setAttribute("data-performance", mode);
    if (performanceStatus) {
      var label = mode === "low" ? "Low-power" : "Full effects";
      var reason = settings.performance !== "auto" ? "manual setting" :
        adaptiveReason ? "reduced automatically after main-thread load" :
        hasLowPowerHints() ? "device capability hints" : "device checks";
      performanceStatus.textContent = "Performance: " + label + " (" + reason + ").";
    }
    document.dispatchEvent(new CustomEvent("vsh-performance-change", {
      detail: { mode: mode, preference: settings.performance, adaptive: !!adaptiveReason }
    }));
  }

  function observeRuntimeLoad() {
    if (!("PerformanceObserver" in window) || !window.PerformanceObserver.supportedEntryTypes ||
        window.PerformanceObserver.supportedEntryTypes.indexOf("longtask") < 0) return;
    try {
      longTaskObserver = new window.PerformanceObserver(function (list) {
        if (settings.performance !== "auto" || adaptiveReason) return;
        var now = Date.now();
        recentLongTasks = recentLongTasks.filter(function (stamp) { return now - stamp < 12000; });
        list.getEntries().forEach(function (entry) {
          if (entry.duration >= 80) recentLongTasks.push(now);
        });
        if (recentLongTasks.length >= 3) {
          adaptiveReason = "main-thread load";
          applyPerformance();
        }
      });
      longTaskObserver.observe({ entryTypes: ["longtask"] });
    } catch (error) {
      longTaskObserver = null;
    }
  }

  function updateMotionPreference() {
    var reduced = !!(motionQuery && motionQuery.matches);
    body.setAttribute("data-motion", reduced ? "reduced" : "full");
    if (motionStatus) {
      motionStatus.textContent = reduced
        ? "Your device requests reduced motion. Ambient movement is limited; background tabs are always paused."
        : "System motion preference is respected. Animations pause when this tab is hidden.";
    }
    document.dispatchEvent(new CustomEvent("vsh-reduced-motion-change", {
      detail: { enabled: reduced }
    }));
  }

  function onControlInput(key, field) {
    if (field.type === "checkbox") settings[key] = field.checked;
    else if (key === "performance") settings[key] = ["auto", "full", "low"].indexOf(field.value) >= 0 ? field.value : "auto";
    else {
      var ranges = {
        strength: [0, 50],
        smoothing: [100, 800],
        blur: [0, 60],
        dimDuration: [100, 1200]
      };
      settings[key] = clampNumber(field.value, ranges[key][0], ranges[key][1], defaults[key]);
    }
    applySettings(true);
    if (key === "performance") applyPerformance();
  }

  Object.keys(fields).forEach(function (key) {
    var field = fields[key];
    if (!field) return;
    field.addEventListener("input", function () { onControlInput(key, field); });
    field.addEventListener("change", function () { onControlInput(key, field); });
  });

  if (resetButton) {
    resetButton.addEventListener("holdconfirm", function () {
      settings = Object.assign({}, defaults);
      adaptiveReason = "";
      recentLongTasks = [];
      applySettings(true);
      applyPerformance();
      updateMotionPreference();
    });
  }

  document.addEventListener("pointerdown", function (event) {
    // The unified Appearance & Ambient workspace keeps this details panel expanded
    // while users interact with theme cards or display controls on the same screen.
    var inUnifiedWorkspace = panel && panel.closest("#vsh-view-content");
    if (panel && panel.open && !inUnifiedWorkspace && !panel.contains(event.target)) {
      panel.open = false;
    }
  });

  window.addEventListener("scroll", function () {
    if (!settings.dimOnScroll || body.getAttribute("data-ambient") === "off") return;
    body.setAttribute("data-ambient-scrolling", "on");
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(function () {
      body.removeAttribute("data-ambient-scrolling");
    }, 180);
  }, { passive: true });

  document.addEventListener("vsh-ambient-change", function (event) {
    if (!event.detail || !event.detail.enabled) body.removeAttribute("data-ambient-scrolling");
  });

  if (motionQuery) {
    if (typeof motionQuery.addEventListener === "function") motionQuery.addEventListener("change", updateMotionPreference);
    else if (typeof motionQuery.addListener === "function") motionQuery.addListener(updateMotionPreference);
  }

  window.addEventListener("resize", function () {
    if (settings.performance === "auto") applyPerformance();
  }, { passive: true });

  function updateTabVisibility() {
    body.setAttribute("data-tab-hidden", document.hidden ? "true" : "false");
  }
  document.addEventListener("visibilitychange", updateTabVisibility);
  updateTabVisibility();

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && panel && panel.open) {
      panel.open = false;
      panel.querySelector("summary").focus();
    }
  });

  readSaved();
  applySettings(false);
  applyPerformance();
  updateMotionPreference();
  observeRuntimeLoad();
})();