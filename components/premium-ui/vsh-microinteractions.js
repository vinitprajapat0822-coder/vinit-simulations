(function (global, document) {
  "use strict";

  var UI = global.PremiumUI;
  var magneticInstances = new WeakMap();
  var liveMagneticInstances = new Set();
  var observer = null;
  var SAVE_SELECTOR = ".vsh-card-save, [data-vsh-remove-saved]";

  function addMagnetic(button) {
    if (!button || button.tagName !== "BUTTON" || magneticInstances.has(button)) return;
    if (!UI || typeof UI.MagneticGlowButton !== "function") return;

    var strength = button.classList.contains("vsh-card-save") ? 1.7 : 1.25;
    try {
      var instance = new UI.MagneticGlowButton(button, { strength: strength });
      magneticInstances.set(button, instance);
      liveMagneticInstances.add({ element: button, instance: instance });
      button.classList.add("vsh-microinteraction-target");
    } catch (error) {
      // A visual enhancement must never interrupt the underlying save/remove action.
      button.classList.remove("vsh-microinteraction-target");
    }
  }

  function initializeTree(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches(SAVE_SELECTOR)) addMagnetic(root);
    if (!root.querySelectorAll) return;
    root.querySelectorAll(SAVE_SELECTOR).forEach(addMagnetic);
  }

  function releaseTree(root) {
    if (!root || root.nodeType !== 1) return;
    var candidates = [];
    if (root.matches && root.matches(SAVE_SELECTOR)) candidates.push(root);
    if (root.querySelectorAll) root.querySelectorAll(SAVE_SELECTOR).forEach(function (node) {
      candidates.push(node);
    });
    candidates.forEach(function (button) {
      if (button.isConnected) return;
      var instance = magneticInstances.get(button);
      if (instance) instance.destroy();
      magneticInstances.delete(button);
      button.classList.remove("vsh-microinteraction-target");
      liveMagneticInstances.forEach(function (entry) {
        if (entry.element === button) liveMagneticInstances.delete(entry);
      });
    });
  }

  function openSplitConfirm(button) {
    if (button.dataset.vshSplitOpen === "true") return;
    var original = {
      text: button.textContent,
      label: button.getAttribute("aria-label"),
      title: button.getAttribute("title")
    };
    var wrapper = document.createElement("div");
    wrapper.className = "vsh-split-confirm";
    wrapper.setAttribute("role", "group");
    wrapper.setAttribute("aria-label", "Confirm Saved Labs removal");

    button.__vshSplitOriginal = original;
    button.__vshSplitWrapper = wrapper;
    button.dataset.vshSplitOpen = "true";
    button.textContent = "Remove";
    button.classList.add("vsh-split-remove-action");
    button.setAttribute("aria-label", "Confirm remove this lab from Saved Labs");
    button.title = "Confirm removal";

    var status = document.createElement("span");
    status.className = "vsh-split-confirm-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.textContent = "Choose Remove to confirm or Keep to cancel.";

    var cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "vsh-split-cancel";
    cancel.setAttribute("data-vsh-split-cancel", "");
    cancel.setAttribute("aria-label", "Keep this lab in Saved Labs");
    cancel.textContent = "Keep";

    button.parentNode.insertBefore(wrapper, button);
    wrapper.appendChild(button);
    wrapper.appendChild(cancel);
    wrapper.appendChild(status);

    // Start on the safe action so keyboard activation cannot accidentally confirm.
    try { cancel.focus({ preventScroll: true }); }
    catch (error) { cancel.focus(); }
  }

  function closeSplitConfirm(button, restoreFocus) {
    if (!button) return;
    var wrapper = button.__vshSplitWrapper ||
      (button.closest && button.closest(".vsh-split-confirm"));
    var original = button.__vshSplitOriginal;

    if (wrapper && wrapper.parentNode) {
      wrapper.parentNode.insertBefore(button, wrapper);
      wrapper.remove();
    }
    button.classList.remove("vsh-split-remove-action");
    button.textContent = original ? original.text : "★";
    if (original && original.label !== null) button.setAttribute("aria-label", original.label);
    else button.removeAttribute("aria-label");
    if (original && original.title !== null) button.setAttribute("title", original.title);
    else button.removeAttribute("title");

    delete button.dataset.vshSplitOpen;
    delete button.__vshSplitOriginal;
    delete button.__vshSplitWrapper;

    if (restoreFocus && button.isConnected) {
      try { button.focus({ preventScroll: true }); }
      catch (error) { button.focus(); }
    }
  }

  function onDocumentClick(event) {
    var target = event.target && event.target.nodeType === 1
      ? event.target
      : event.target && event.target.parentElement;
    if (!target || !target.closest) return;

    var cancel = target.closest("[data-vsh-split-cancel]");
    if (cancel) {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      var wrapper = cancel.closest(".vsh-split-confirm");
      var removeButton = wrapper && wrapper.querySelector("[data-vsh-remove-saved]");
      closeSplitConfirm(removeButton, true);
      return;
    }

    var button = target.closest("[data-vsh-remove-saved]");
    if (!button) return;

    // The marked synthetic click is the only route that reaches the existing shell handler.
    if (button.__vshSplitApproved === true) {
      button.__vshSplitApproved = false;
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    if (button.dataset.vshSplitOpen !== "true") {
      openSplitConfirm(button);
      return;
    }

    button.__vshSplitApproved = true;
    var confirmedClick;
    try {
      confirmedClick = new global.MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        view: global
      });
    } catch (error) {
      button.__vshSplitApproved = false;
      return;
    }
    button.dispatchEvent(confirmedClick);
  }

  function initialize() {
    if (!document.body) return;
    initializeTree(document.body);
    if (global.MutationObserver) {
      observer = new global.MutationObserver(function (records) {
        records.forEach(function (record) {
          record.addedNodes.forEach(initializeTree);
          record.removedNodes.forEach(releaseTree);
        });
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
    document.addEventListener("click", onDocumentClick, true);
  }

  function teardown() {
    if (observer) observer.disconnect();
    liveMagneticInstances.forEach(function (entry) {
      entry.instance.destroy();
      entry.element.classList.remove("vsh-microinteraction-target");
    });
    liveMagneticInstances.clear();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
  global.addEventListener("pagehide", teardown, { once: true });
})(window, document);
