(function (global) {
  "use strict";
  var ns = global.PremiumUI = global.PremiumUI || {};

  function SuccessStateButton(element, options) {
    if (!element || element.tagName !== "BUTTON") {
      throw new TypeError("SuccessStateButton requires a button element.");
    }
    this.element = element;
    this.options = options || {};
    this.timer = null;
    this.originalChildren = Array.prototype.slice.call(element.childNodes);
    this.originalDisabled = element.disabled;
    this.originalAriaLabel = element.getAttribute("aria-label");
    this.disableOnSuccess = this.options.disableOnSuccess !== false;
    this.disabledBeforeSuccess = element.disabled;

    this.label = global.document.createElement("span");
    this.label.className = "pui-success-state-button__label";
    this.originalChildren.forEach(function (node) { this.label.appendChild(node); }, this);

    this.mark = global.document.createElement("span");
    this.mark.className = "pui-success-state-button__mark";
    this.mark.setAttribute("aria-hidden", "true");
    this.mark.textContent = "✓";

    element.classList.add("pui-success-state-button");
    element.replaceChildren(this.label, this.mark);
  }

  SuccessStateButton.prototype.showSuccess = function (message, resetAfter) {
    var self = this;
    if (this.timer) global.clearTimeout(this.timer);
    this.label.replaceChildren(global.document.createTextNode(
      message ? String(message) : (this.options.successLabel || "Completed")
    ));
    this.element.classList.add("is-success");
    this.element.setAttribute("aria-label", this.label.textContent + " successfully");

    if (this.disableOnSuccess) {
      this.disabledBeforeSuccess = this.element.disabled;
      this.element.disabled = true;
    }

    var delay = resetAfter == null
      ? (this.options.resetAfter == null ? 2200 : this.options.resetAfter)
      : resetAfter;
    if (delay > 0) {
      this.timer = global.setTimeout(function () { self.reset(); }, delay);
    }
  };

  SuccessStateButton.prototype.reset = function () {
    if (this.timer) global.clearTimeout(this.timer);
    this.timer = null;
    this.element.classList.remove("is-success");
    this.label.replaceChildren.apply(this.label, this.originalChildren);
    if (this.originalAriaLabel === null) this.element.removeAttribute("aria-label");
    else this.element.setAttribute("aria-label", this.originalAriaLabel);
    if (this.disableOnSuccess) this.element.disabled = this.disabledBeforeSuccess;
  };

  SuccessStateButton.prototype.destroy = function () {
    this.reset();
    this.element.replaceChildren.apply(this.element, this.originalChildren);
    this.element.classList.remove("pui-success-state-button");
  };

  ns.SuccessStateButton = SuccessStateButton;
})(window);
