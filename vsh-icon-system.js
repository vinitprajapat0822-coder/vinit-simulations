(function () {
  "use strict";
  if (window.VSHIconSystem) return;
  var NS = "http://www.w3.org/2000/svg";
  var icons = {
    compass: [["circle",{cx:12,cy:12,r:9}],["path",{d:"m15.8 8.2-2.5 5.1-5.1 2.5 2.5-5.1 5.1-2.5Z"}]],
    grid: [["rect",{x:4,y:4,width:6,height:6,rx:1.4}],["rect",{x:14,y:4,width:6,height:6,rx:1.4}],["rect",{x:4,y:14,width:6,height:6,rx:1.4}],["rect",{x:14,y:14,width:6,height:6,rx:1.4}]],
    info: [["circle",{cx:12,cy:12,r:9}],["path",{d:"M12 11v5"}],["path",{d:"M12 7.6h.01",strokeWidth:2.5}]],
    mail: [["rect",{x:3.5,y:5.5,width:17,height:13,rx:2.5}],["path",{d:"m4.5 7 7.5 6 7.5-6"}]],
    sun: [["circle",{cx:12,cy:12,r:3.6}],["path",{d:"M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"}]],
    sunset: [["path",{d:"M3 17h18M5.5 20h13"}],["path",{d:"M7 14a5 5 0 0 1 10 0"}],["path",{d:"M12 3v3M4.9 7.1 7 9.2M19.1 7.1 17 9.2"}]],
    moon: [["path",{d:"M19.5 15.2A8.1 8.1 0 0 1 8.8 4.5 8.3 8.3 0 1 0 19.5 15.2Z"}]],
    sparkle: [["path",{d:"m12 3 1.45 5.55L19 10l-5.55 1.45L12 17l-1.45-5.55L5 10l5.55-1.45L12 3Z"}],["path",{d:"m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z"}]],
    menu: [["path",{d:"M4 6.5h16M4 12h16M4 17.5h16"}]],
    close: [["path",{d:"m6 6 12 12M18 6 6 18"}]],
    shuffle: [["path",{d:"M16 3h5v5M4 7h2.5c4.4 0 6.1 10 10.5 10H21M16 16h5v5M4 17h2.5c1.8 0 3-1.7 4-3.5M14 8.5c.9-1 2-1.5 3-1.5H21"}]],
    heart: [["path",{d:"M20.4 8.7c0 4.1-8.4 10-8.4 10s-8.4-5.9-8.4-10a4.3 4.3 0 0 1 7.7-2.6L12 7l.7-.9a4.3 4.3 0 0 1 7.7 2.6Z"}]],
    clock: [["circle",{cx:12,cy:12,r:9}],["path",{d:"M12 7v5l3.4 2"}]],
    star: [["path",{d:"m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"}]],
    play: [["path",{d:"M8 5.8v12.4L18 12 8 5.8Z",fill:"currentColor",stroke:"none"}]],
    pause: [["path",{d:"M8 5.5h2.8v13H8zM13.2 5.5H16v13h-2.8z",fill:"currentColor",stroke:"none"}]],
    reset: [["path",{d:"M4.5 11a7.5 7.5 0 1 1 1.8 5.8"}],["path",{d:"M4.5 5.5V11h5.5"}]],
    expand: [["path",{d:"M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4"}],["path",{d:"m4 4 6 6M20 4l-6 6M4 20l6-6M20 20l-6-6"}]],
    search: [["circle",{cx:10.8,cy:10.8,r:6.8}],["path",{d:"m16 16 4.5 4.5"}]],
    share: [["path",{d:"M14 4h6v6M20 4l-9 9"}],["path",{d:"M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"}]],
    bug: [["path",{d:"M9 8.5 7 6.5M15 8.5l2-2M5 12H3M21 12h-2M6 17l-2 2M18 17l2 2"}],["path",{d:"M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0V9Z"}],["path",{d:"M8 12h8M8 15h8"}]]
  };

  function createSvg(name) {
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("data-icon-name", name);
    icons[name].forEach(function (spec) {
      var node = document.createElementNS(NS, spec[0]);
      Object.keys(spec[1]).forEach(function (key) {
        node.setAttribute(key === "strokeWidth" ? "stroke-width" : key, String(spec[1][key]));
      });
      if (!node.hasAttribute("fill") && node.tagName !== "circle" && node.tagName !== "rect") node.setAttribute("fill", "none");
      node.setAttribute("stroke", node.getAttribute("stroke") || "currentColor");
      if (!node.hasAttribute("stroke-width")) node.setAttribute("stroke-width", "1.8");
      node.setAttribute("stroke-linecap", "round");
      node.setAttribute("stroke-linejoin", "round");
      svg.appendChild(node);
    });
    return svg;
  }

  function render(slot, name) {
    if (!slot) return;
    name = name || slot.getAttribute("data-vsh-icon");
    if (!icons[name]) return;
    slot.classList.add("vsh-icon-slot");
    if (slot.getAttribute("data-vsh-icon-rendered") === name && slot.firstElementChild) return;
    while (slot.firstChild) slot.removeChild(slot.firstChild);
    slot.appendChild(createSvg(name));
    slot.setAttribute("data-vsh-icon-rendered", name);
  }

  function renderMarked(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.nodeType === 1 && root.hasAttribute("data-vsh-icon")) render(root);
    root.querySelectorAll("[data-vsh-icon]").forEach(function (slot) { render(slot); });
  }

  function detectButtonIcon(button) {
    var id = String(button.id || "").toLowerCase();
    var text = String(button.getAttribute("aria-label") || "") + " " +
      String(button.title || "") + " " + String(button.textContent || "");
    text = text.replace(/s+/g, " ").trim().toLowerCase();
    if (id === "vsh-lab-fav" || button.classList.contains("fav-btn")) return "heart";
    if (/\bpause\b/.test(text)) return "pause";
    if (id === "playbtn" || id === "play" || /\bplay\b|start simulation|launch simulation/.test(text) || id === "startsimulationbtn") return "play";
    if (id === "resetbtn" || /\breset\b/.test(text)) return "reset";
    if (/fullscreen|full screen|expand view/.test(text) || /fullscreen/.test(id)) return "expand";
    if (/share/.test(text) || id === "vsh-share-trigger") return "share";
    if (/report bug|report an issue/.test(text) || id === "vsh-feedback-trigger") return "bug";
    return "";
  }

  function enhanceButton(button) {
    if (!button || button.tagName !== "BUTTON" || button.hasAttribute("data-vsh-icon")) return;
    if (button.querySelector(":scope > .vsh-icon-slot[data-vsh-icon]")) return;
    var name = detectButtonIcon(button);
    if (!name) return;
    var slot = button.querySelector(":scope > .vsh-icon-slot[data-vsh-auto='true']");
    if (!slot) {
      slot = document.createElement("span");
      slot.className = "vsh-icon-slot";
      slot.setAttribute("data-vsh-auto", "true");
      slot.setAttribute("aria-hidden", "true");
      button.insertBefore(slot, button.firstChild);
    }
    slot.setAttribute("data-vsh-icon", name);
    render(slot, name);
    button.classList.add("vsh-icon-button");
  }

  function enhanceAll(root) {
    root = root || document;
    renderMarked(root);
    if (root.querySelectorAll) {
      root.querySelectorAll("button").forEach(enhanceButton);
      if (root.nodeType === 1 && root.tagName === "BUTTON") enhanceButton(root);
    }
  }
  window.VSHIconSystem = { render: render, enhance: enhanceAll };

  function onMutation(mutations) {
    mutations.forEach(function (mutation) {
      if (mutation.type === "attributes") {
        if (mutation.target && mutation.target.matches && mutation.target.matches("[data-vsh-icon]")) render(mutation.target);
        return;
      }
      if (mutation.target && mutation.target.nodeType === 1) {
        var parentButton = mutation.target.closest && mutation.target.closest("button");
        if (parentButton) enhanceButton(parentButton);
      }
      mutation.addedNodes.forEach(function (node) {
        if (node.nodeType !== 1) return;
        enhanceAll(node);
        var containingButton = node.closest && node.closest("button");
        if (containingButton) enhanceButton(containingButton);
      });
    });
  }
  if (window.MutationObserver && document.documentElement) {
    var observer = new MutationObserver(onMutation);
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["data-vsh-icon"] });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { enhanceAll(document); }, { once: true });
  } else {
    enhanceAll(document);
  }
})();
