(function (global) {
  "use strict";
  var ns = global.PremiumUI = global.PremiumUI || {};

  function AdvancedParameterSlider(input, options) {
    if (!input || input.type !== "range") {
      throw new TypeError("AdvancedParameterSlider requires an input[type=range].");
    }
    this.input = input;
    this.options = options || {};
    this.container = input.closest("[data-pui-slider]") || input.parentElement;
    if (!this.container) throw new TypeError("Slider needs a mounted parent element.");

    this.container.classList.add("pui-slider");
    this.tooltip = this.container.querySelector("[data-slider-tooltip]");
    this.createdTooltip = !this.tooltip;
    if (!this.tooltip) {
      this.tooltip = global.document.createElement("output");
      this.tooltip.className = "pui-slider__tooltip";
      this.tooltip.setAttribute("data-slider-tooltip", "");
      this.tooltip.setAttribute("aria-hidden", "true");
      this.container.appendChild(this.tooltip);
    }

    this.originalAriaValueText = input.getAttribute("aria-valuetext");
    this._update = this.update.bind(this);
    input.addEventListener("input", this._update);
    input.addEventListener("change", this._update);
    global.addEventListener("resize", this._update, { passive: true });

    this.resizeObserver = null;
    if (typeof global.ResizeObserver === "function") {
      this.resizeObserver = new global.ResizeObserver(this._update);
      this.resizeObserver.observe(this.container);
      this.resizeObserver.observe(input);
    }
    this.update();
  }

  AdvancedParameterSlider.prototype.update = function () {
    var min = Number(this.input.min || 0);
    var max = Number(this.input.max || 100);
    var value = Number(this.input.value);
    var ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
    var format = this.options.format || function (number) { return String(number); };
    var formatted = String(format(value));

    this.tooltip.textContent = formatted;
    this.tooltip.value = formatted;
    this.input.style.setProperty("--pui-slider-fill", (ratio * 100).toFixed(2) + "%");
    var inputRect = this.input.getBoundingClientRect();
    var containerRect = this.container.getBoundingClientRect();
    var usableWidth = Math.max(0, inputRect.width - 18);
    var left = inputRect.left - containerRect.left + 9 + ratio * usableWidth;
    this.tooltip.style.left = left.toFixed(2) + "px";
    this.input.setAttribute("aria-valuetext", formatted);

    var outputSelector = this.input.getAttribute("data-value-output");
    if (outputSelector) {
      var output = global.document.querySelector(outputSelector);
      if (output) output.textContent = formatted;
    }
  };

  AdvancedParameterSlider.prototype.setValue = function (value) {
    var min = Number(this.input.min || 0);
    var max = Number(this.input.max || 100);
    var next = Number(value);
    if (!Number.isFinite(next)) return;
    this.input.value = String(Math.max(min, Math.min(max, next)));
    this.update();
    this.input.dispatchEvent(new global.Event("input", { bubbles: true }));
  };

  AdvancedParameterSlider.prototype.destroy = function () {
    this.input.removeEventListener("input", this._update);
    this.input.removeEventListener("change", this._update);
    global.removeEventListener("resize", this._update);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    this.input.style.removeProperty("--pui-slider-fill");
    if (this.originalAriaValueText === null) this.input.removeAttribute("aria-valuetext");
    else this.input.setAttribute("aria-valuetext", this.originalAriaValueText);
    this.container.classList.remove("pui-slider");
    if (this.createdTooltip && this.tooltip && this.tooltip.parentNode) this.tooltip.remove();
  };

  ns.AdvancedParameterSlider = AdvancedParameterSlider;
})(window);
