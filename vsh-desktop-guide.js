(function () {
  "use strict";

  var desktop = window.matchMedia &&
    window.matchMedia("(min-width: 761px) and (any-pointer: fine)");
  if (!desktop || !desktop.matches || !document.body) return;
  if (document.querySelector(".vsh-desktop-hints, .vsh-shortcuts-dialog")) return;

  var trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "vsh-desktop-hints";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", "vsh-shortcuts-dialog");
  trigger.setAttribute("aria-label", "Show desktop keyboard shortcuts");
  trigger.innerHTML = '<kbd>?</kbd><span>Shortcuts</span><span aria-hidden="true">·</span><kbd>/</kbd><span>Search</span>';

  var dialog = document.createElement("dialog");
  dialog.id = "vsh-shortcuts-dialog";
  dialog.className = "vsh-shortcuts-dialog";
  dialog.setAttribute("aria-labelledby", "vsh-shortcuts-title");
  dialog.innerHTML =
    '<div class="vsh-shortcuts-head">' +
      '<h2 id="vsh-shortcuts-title">Desktop shortcuts</h2>' +
      '<button class="vsh-shortcuts-close" type="button" aria-label="Close shortcuts">✕</button>' +
    '</div>' +
    '<dl class="vsh-shortcuts-list">' +
      '<div class="vsh-shortcuts-row"><dt>Open shortcuts guide</dt><dd><kbd>?</kbd></dd></div>' +
      '<div class="vsh-shortcuts-row"><dt>Focus the lab search</dt><dd><kbd>/</kbd></dd></div>' +
      '<div class="vsh-shortcuts-row"><dt>Focus search (Windows / Linux)</dt><dd><kbd>Ctrl</kbd><kbd>K</kbd></dd></div>' +
      '<div class="vsh-shortcuts-row"><dt>Focus search (macOS)</dt><dd><kbd>⌘</kbd><kbd>K</kbd></dd></div>' +
      '<div class="vsh-shortcuts-row"><dt>Close an open panel</dt><dd><kbd>Esc</kbd></dd></div>' +
    '</dl>' +
    '<p class="vsh-shortcuts-note">Tip: use the mouse wheel or trackpad to move through the workspace. Use the navigation menu to switch between Physics, Chemistry, Mathematics and practice.</p>';

  document.body.appendChild(trigger);
  document.body.appendChild(dialog);

  function openGuide() {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }
  function closeGuide() {
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
  }

  trigger.addEventListener("click", openGuide);
  dialog.querySelector(".vsh-shortcuts-close").addEventListener("click", closeGuide);
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) closeGuide();
  });
  document.addEventListener("keydown", function (event) {
    var target = event.target;
    var typing = target && (
      target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
    );
    if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "?" && !dialog.open) {
      event.preventDefault();
      openGuide();
    }
  });
})();