(function (global, document) {
  "use strict";
  var UI = global.PremiumUI;
  if (!UI) return;

  var sliders = [];
  var formatters = {
    u: function (value) { return Number(value).toFixed(1) + " m/s"; },
    th: function (value) { return Number(value).toFixed(0) + "°"; },
    g: function (value) { return Number(value).toFixed(1) + " m/s²"; }
  };

  document.querySelectorAll("[data-pui-slider] input[type='range']").forEach(function (input) {
    sliders.push(new UI.AdvancedParameterSlider(input, {
      format: formatters[input.id] || function (value) { return String(value); }
    }));
  });

  var thinkingElement = document.getElementById("simulation-thinking-state");
  var thinking = thinkingElement
    ? new UI.ThinkingState(thinkingElement, { mode: "overlay", visible: false })
    : null;

  global.VSHProjectilePremiumUI = {
    showPreparing: function () {
      if (thinking) thinking.show("Preparing simulation…");
    },
    hidePreparing: function () {
      if (thinking) thinking.hide();
    }
  };

  document.addEventListener("vsh-simulation-ready", function () {
    global.requestAnimationFrame(function () {
      if (thinking) thinking.hide();
    });
  });

  global.addEventListener("pagehide", function () {
    sliders.forEach(function (slider) { slider.destroy(); });
    if (thinking) thinking.destroy();
  }, { once: true });
})(window, document);
