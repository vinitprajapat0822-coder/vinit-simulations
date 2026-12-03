(function (global, document) {
  "use strict";

  var UI = global.PremiumUI;
  if (!UI) return;

  var statusInstances = new WeakMap();
  var focusInstances = new WeakMap();
  var glassInstances = new WeakMap();
  var magneticInstances = new WeakMap();
  var successInstances = new WeakMap();
  var thinkingInstance = null;
  var holdInstance = null;

  function initStatusBadges(root) {
    (root || document).querySelectorAll("[data-pui-status-badge]").forEach(function (element) {
      if (statusInstances.has(element)) return;
      var state = element.getAttribute("data-state") || "ready";
      var label = element.textContent.trim();
      var instance = new UI.StatusBadge(element, state);
      if (label) instance.setState(state, label);
      statusInstances.set(element, instance);
    });
  }

  function initFocusInputs() {
    var search = document.getElementById("search");
    if (search && !focusInstances.has(search)) {
      focusInstances.set(search, new UI.FocusGlowInput(search));
    }
  }

  function initGlassCards() {
    document.querySelectorAll("#learning-dashboard .dashboard-card").forEach(function (element) {
      if (!glassInstances.has(element)) glassInstances.set(element, new UI.GlassSimulationCard(element));
    });
  }

  function initMagneticButtons(root) {
    var scope = root && root.querySelectorAll ? root : document;
    if (root && root.nodeType === 1 && root.matches(".filter, .view-more-btn")) {
      if (!magneticInstances.has(root)) magneticInstances.set(root, new UI.MagneticGlowButton(root, { strength: 2.4 }));
    }
    scope.querySelectorAll(".filter, .view-more-btn").forEach(function (element) {
      if (!magneticInstances.has(element)) {
        magneticInstances.set(element, new UI.MagneticGlowButton(element, { strength: 2.4 }));
      }
    });
  }

  function initQuizButtons() {
    var root = document.getElementById("daily-quiz-options");
    if (!root || root.__puiSuccessListener) return;

    root.querySelectorAll(".quiz-option").forEach(function (button) {
      if (!successInstances.has(button)) {
        successInstances.set(button, new UI.SuccessStateButton(button, {
          resetAfter: 1700,
          disableOnSuccess: false
        }));
      }
    });

    root.addEventListener("click", function (event) {
      var button = event.target && event.target.closest
        ? event.target.closest(".quiz-option")
        : null;
      if (!button || !root.contains(button) || !button.classList.contains("is-correct")) return;
      var instance = successInstances.get(button);
      if (instance) instance.showSuccess("Correct!", 1700);
    });
    root.__puiSuccessListener = true;
  }

  function initThinkingState() {
    var element = document.getElementById("experience-loading-state");
    if (!element || thinkingInstance) return;
    thinkingInstance = new UI.ThinkingState(element, { mode: "overlay", visible: false });
    var hideQueued = false;

    document.addEventListener("vsh-experience-render-start", function () {
      hideQueued = false;
      thinkingInstance.show("Updating interactive experience…");
    });
    document.addEventListener("vsh-experience-render-end", function () {
      if (hideQueued) return;
      hideQueued = true;
      global.requestAnimationFrame(function () {
        if (thinkingInstance) thinkingInstance.hide();
        hideQueued = false;
      });
    });
  }

  function initHoldConfirmation() {
    var button = document.getElementById("ambient-reset-defaults");
    if (!button || holdInstance) return;
    holdInstance = new UI.HoldToConfirmButton(button, { duration: 1100 });
  }

  function initialize() {
    initStatusBadges();
    initFocusInputs();
    initGlassCards();
    initMagneticButtons();
    initQuizButtons();
    initThinkingState();
    initHoldConfirmation();
  }

  initialize();

  var filters = document.getElementById("filters");
  var projectGrid = document.getElementById("project-grid");
  if (global.MutationObserver) {
    [filters, projectGrid].filter(Boolean).forEach(function (root) {
      var observer = new global.MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
          mutation.addedNodes.forEach(function (node) {
            if (node.nodeType === 1) initMagneticButtons(node);
          });
        });
      });
      observer.observe(root, { childList: true, subtree: true });
    });
  }

  global.VSHPremiumUI = {
    get statusBadges() { return statusInstances; },
    get focusInputs() { return focusInstances; },
    get glassCards() { return glassInstances; },
    get magneticButtons() { return magneticInstances; },
    get successButtons() { return successInstances; },
    get thinkingState() { return thinkingInstance; },
    get holdToConfirm() { return holdInstance; }
  };

  global.addEventListener("pagehide", function () {
    [statusInstances, focusInstances, glassInstances, magneticInstances, successInstances].forEach(function (registry) {
      // WeakMaps are intentionally non-enumerable; page teardown releases their DOM owners.
      void registry;
    });
    if (thinkingInstance) thinkingInstance.destroy();
    if (holdInstance) holdInstance.destroy();
  }, { once: true });
})(window, document);
