/* VSH homepage integration for explicitly opted-in PremiumUI components. */
(function (global, document) {
  "use strict";

  if (!global.PremiumUI || typeof global.PremiumUI.StatusBadge !== "function") return;

  var instances = [];
  document.querySelectorAll("[data-pui-status-badge]").forEach(function (element) {
    if (element.__vshStatusBadge) return;

    var initialState = element.getAttribute("data-state") || "ready";
    var initialLabel = element.textContent.trim();
    var badge = new global.PremiumUI.StatusBadge(element, initialState);

    if (initialLabel) badge.setState(initialState, initialLabel);
    element.__vshStatusBadge = badge;
    instances.push(badge);
  });

  global.VSHPremiumUI = global.VSHPremiumUI || {};
  global.VSHPremiumUI.statusBadges = instances;

  function destroy() {
    instances.forEach(function (instance) {
      if (instance && typeof instance.destroy === "function") instance.destroy();
    });
    instances = [];
    global.VSHPremiumUI.statusBadges = instances;
  }

  global.addEventListener("pagehide", destroy, { once: true });
})(window, document);
