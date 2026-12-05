/* VSH Main Interface V2.1 — one navigation shell, four visual skins, preserved catalog runtime. */
(function (window, document) {
  "use strict";

  if (window.VSHAppShell) return;

  var body = document.body;
  var nav = document.querySelector(".nav-wrap .nav");
  var main = document.querySelector("main");
  var searchRow = document.querySelector(".catalog-search-row");
  var searchInput = document.getElementById("search");
  var themePicker = document.querySelector(".theme-picker");
  var appearanceBar = document.querySelector(".appearance-bar");
  var appearanceSegment = document.getElementById("appearance-seg");
  var ambientToggle = document.querySelector(".appearance-bar .amb-toggle");
  var ambientDetails = document.querySelector(".ambient-settings");
  var ambientPanel = ambientDetails ? ambientDetails.querySelector(".ambient-settings-panel") : null;
  var catalogGrid = document.getElementById("project-grid");
  var menuButton = document.querySelector(".nav-toggle");
  var profileButton = null;
  var sidebar = null;
  var sidebarBackdrop = null;
  var viewRoot = null;
  var viewContent = null;
  var viewTitle = null;
  var menuSearch = null;
  var searchSuggestions = null;
  var searchClear = null;
  var movedNodes = [];
  var viewIsOpen = false;
  var sidebarIsOpen = false;
  var viewHistoryPending = false;
  var previousFocus = null;
  var previousScrollY = 0;
  var inertSnapshots = [];
  var lastViewKey = "";

  var SAVED_KEY = "vsh-favorites-v1";
  var PROFILE_KEY = "vsh-local-profile-v1";
  var PROFILE_AVATAR_KEY = "vsh-local-profile-avatar-v1";
  var RECENT_KEY = "vsh-recent-activity-v1";

  if (!nav || !main || !searchRow || !searchInput || !menuButton) return;

  function safeRead(key) {
    try { return window.localStorage.getItem(key); }
    catch (error) { return null; }
  }

  function safeWrite(key, value) {
    try { window.localStorage.setItem(key, value); return true; }
    catch (error) { return false; }
  }

  function readSavedIds() {
    var raw = safeRead(SAVED_KEY);
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(function (id) { return typeof id === "string"; }) : [];
    } catch (error) { return []; }
  }

  function writeSavedIds(ids) {
    var clean = Array.from(new Set(ids.filter(function (id) { return typeof id === "string" && id; })));
    safeWrite(SAVED_KEY, JSON.stringify(clean));
    return clean;
  }

  function catalogItems() {
    return Array.isArray(window.CATALOG) ? window.CATALOG : [];
  }

  function itemById(id) {
    return catalogItems().find(function (item) { return item && item.id === id; }) || null;
  }

  function normalizePath(value) {
    try {
      var url = new URL(value, window.location.href);
      if (url.origin !== window.location.origin) return "";
      return url.pathname.replace(/\/+$/, "") || "/";
    } catch (error) { return ""; }
  }

  function itemForCard(card) {
    if (!card) return null;
    var link = card.querySelector(".card-link[href]");
    if (!link) return null;
    var path = normalizePath(link.href);
    return catalogItems().find(function (item) {
      return item && item.status === "live" && normalizePath(item.url) === path;
    }) || null;
  }

  function updateSaveButton(button, saved) {
    if (!button) return;
    button.setAttribute("aria-pressed", saved ? "true" : "false");
    button.setAttribute("aria-label", saved ? "Remove from Saved Labs" : "Save this lab");
    button.title = saved ? "Saved to your library" : "Save lab";
    button.textContent = saved ? "★" : "☆";
  }

  function syncSaveButtons(root) {
    if (!root) return;
    var saved = readSavedIds();
    var cards = [];
    if (root.matches && root.matches("#project-grid .card")) cards.push(root);
    if (root.querySelectorAll) {
      Array.prototype.forEach.call(root.querySelectorAll("#project-grid .card, .card"), function (card) {
        if (cards.indexOf(card) < 0 && card.closest("#project-grid")) cards.push(card);
      });
    }
    cards.forEach(function (card) {
      var item = itemForCard(card);
      if (!item) return;
      card.setAttribute("data-vsh-lab-id", item.id);
      var top = card.querySelector(".card-top");
      if (!top) return;
      var button = top.querySelector("[data-vsh-save-lab]");
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "vsh-card-save";
        button.setAttribute("data-vsh-save-lab", item.id);
        top.appendChild(button);
      } else {
        button.setAttribute("data-vsh-save-lab", item.id);
      }
      updateSaveButton(button, saved.indexOf(item.id) >= 0);
    });
  }

  function toggleSaved(id) {
    var saved = readSavedIds();
    var index = saved.indexOf(id);
    if (index >= 0) saved.splice(index, 1);
    else saved.push(id);
    saved = writeSavedIds(saved);
    document.dispatchEvent(new CustomEvent("vsh-fav-change"));
    if (catalogGrid) syncSaveButtons(catalogGrid);
    if (viewIsOpen && lastViewKey === "saved") renderSavedLabs();
    return saved.indexOf(id) >= 0;
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function moveNode(node) {
    if (!node || !node.parentNode || !viewContent) return false;
    var placeholder = document.createComment("vsh-v2.1-location");
    node.parentNode.insertBefore(placeholder, node);
    movedNodes.push({ node: node, placeholder: placeholder });
    viewContent.appendChild(node);
    return true;
  }

  function restoreMovedNodes() {
    for (var i = movedNodes.length - 1; i >= 0; i--) {
      var entry = movedNodes[i];
      if (entry.placeholder.parentNode) {
        entry.placeholder.parentNode.insertBefore(entry.node, entry.placeholder);
        entry.placeholder.parentNode.removeChild(entry.placeholder);
      }
    }
    movedNodes = [];
  }

  function setModalBackgroundInert(inert, activeLayer) {
    var targets = [
      document.querySelector(".nav-wrap"),
      document.querySelector(".appearance-bar"),
      main,
      document.querySelector("footer"),
      document.querySelector(".footer"),
      document.getElementById("vsh-back-to-top"),
      sidebar,
      sidebarBackdrop,
      viewRoot
    ].filter(function (node) { return node && (Array.isArray(activeLayer) ? activeLayer.indexOf(node) < 0 : node !== activeLayer); });
    inertSnapshots.forEach(function (entry) {
      if (entry.node) entry.node.inert = entry.wasInert;
    });
    inertSnapshots = [];
    if (!inert) return;
    targets.forEach(function (node) {
      if (!node) return;
      inertSnapshots.push({ node: node, wasInert: !!node.inert });
      node.inert = true;
    });
  }

  function makeSidebar() {
    sidebarBackdrop = element("div");
    sidebarBackdrop.id = "vsh-sidebar-backdrop";
    sidebarBackdrop.setAttribute("aria-hidden", "true");

    sidebar = element("aside");
    sidebar.id = "vsh-sidebar";
    sidebar.setAttribute("role", "dialog");
    sidebar.setAttribute("aria-label", "Vinit Simulation Hub navigation");
    sidebar.setAttribute("aria-modal", "true");
    sidebar.tabIndex = -1;
    sidebar.innerHTML =
      '<div class="vsh-side-brand">' +
        '<img src="/assets/vsh-glass-mark.svg" alt="" width="42" height="42">' +
        '<div><strong>VINIT SIMULATION HUB</strong><small>SCIENCE · VISUALIZED</small></div>' +
      '</div>' +
      '<button class="vsh-sidebar-close" type="button" data-vsh-sidebar-close aria-label="Close navigation">×</button>' +
      '<label class="vsh-side-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Find a section…" aria-label="Find a navigation item"></label>' +
      '<div class="vsh-side-scroll">' +
        '<section class="vsh-side-group"><h2>Navigation</h2>' +
          '<button class="vsh-side-link" type="button" data-vsh-scroll="home"><span>⌂</span>Explore</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="physics"><span>◉</span>Physics</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="chemistry"><span>⚗</span>Chemistry</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="math"><span>∑</span>Math</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="practice"><span>✎</span>PYQ Practice</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-classic-view><span>▦</span>Classic View · Full Catalog</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="dashboard"><span>◉</span>Learning Dashboard</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="quickstart"><span>↗</span>Quick Start</button>' +
        '</section>' +
        '<section class="vsh-side-group"><h2>My Learning</h2>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="recent"><span>◷</span>Recent Activity</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="saved"><span>☆</span>Saved Labs</button>' +
        '</section>' +
        '<section class="vsh-side-group"><h2>Customization</h2>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="settings"><span>⚙</span>Settings</button>' +
        '</section>' +
        '<section class="vsh-side-group"><h2>Information</h2>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="about"><span>ⓘ</span>About VSH</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="help"><span>?</span>Help &amp; Documentation</button>' +
        '</section>' +
      '</div>' +
      '<div class="vsh-side-footer">' +
        '<button class="vsh-side-link" type="button" data-vsh-new-exploration><span>＋</span>New Exploration</button>' +
        '<div class="vsh-side-profile-row">' +
          '<button class="vsh-side-profile" type="button" data-vsh-view="profile">' +
            '<span class="vsh-side-avatar" data-vsh-avatar>LP</span>' +
            '<span><strong data-vsh-profile-name>Local Profile</strong><small>This device only · Not signed in</small></span>' +
          '</button>' +
          '<button class="vsh-side-settings" type="button" data-vsh-settings aria-label="Open Settings" title="Settings">⚙</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(sidebarBackdrop);
    document.body.appendChild(sidebar);
    menuSearch = sidebar.querySelector(".vsh-side-search input");
  }

  function makeViewRoot() {
    viewRoot = element("section");
    viewRoot.id = "vsh-view-root";
    viewRoot.hidden = true;
    viewRoot.setAttribute("role", "dialog");
    viewRoot.setAttribute("aria-modal", "true");
    viewRoot.setAttribute("aria-labelledby", "vsh-view-title");
    viewRoot.innerHTML =
      '<header class="vsh-view-header">' +
        '<button class="vsh-view-back" type="button" data-vsh-view-back aria-label="Back to previous screen">←</button>' +
        '<div class="vsh-view-heading"><small>VSH WORKSPACE</small><h1 id="vsh-view-title">Workspace</h1></div>' +
      '</header>' +
      '<div class="vsh-view-content" id="vsh-view-content"></div>';
    document.body.appendChild(viewRoot);
    viewContent = viewRoot.querySelector("#vsh-view-content");
    viewTitle = viewRoot.querySelector("#vsh-view-title");
  }

  function isPinnedDesktop() {
    return body.classList.contains("vsh-shell-pinned") &&
      !!(window.matchMedia && window.matchMedia("(min-width: 761px)").matches);
  }

  function setWorkspaceBackgroundInert() {
    viewRoot.setAttribute("aria-modal", "false");
    var activeLayers = [nav.closest(".nav-wrap"), viewRoot];
    if (isPinnedDesktop()) activeLayers.push(sidebar);
    setModalBackgroundInert(true, activeLayers);
  }

  function openSidebar() {
    if (sidebarIsOpen) return;
    sidebarIsOpen = true;
    body.classList.add("vsh-sidebar-open");
    menuButton.setAttribute("aria-expanded", "true");
    menuButton.setAttribute("aria-label", "Close navigation menu");
    var icon = menuButton.querySelector(".nav-toggle-icon");
    if (icon) {
      icon.setAttribute("data-vsh-icon", "close");
      if (window.VSHIconSystem) window.VSHIconSystem.render(icon, "close");
    }
    setModalBackgroundInert(true, [sidebar, sidebarBackdrop]);
    window.setTimeout(function () {
      if (!sidebarIsOpen || !sidebar) return;
      try { sidebar.focus({ preventScroll: true }); } catch (error) { sidebar.focus(); }
    }, 0);
  }

  function closeSidebar(restoreFocus) {
    if (!sidebarIsOpen) return;
    sidebarIsOpen = false;
    body.classList.remove("vsh-sidebar-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation menu");
    var icon = menuButton.querySelector(".nav-toggle-icon");
    if (icon) {
      icon.setAttribute("data-vsh-icon", "menu");
      if (window.VSHIconSystem) window.VSHIconSystem.render(icon, "menu");
    }
    setModalBackgroundInert(false);
    if (restoreFocus !== false) menuButton.focus();
  }

  function openViewFrame(key, title) {
    var active = document.activeElement;
    previousFocus = sidebar && sidebar.contains(active) ? menuButton : active;
    previousScrollY = window.scrollY || 0;
    viewIsOpen = true;
    lastViewKey = key;
    viewRoot.hidden = false;
    viewTitle.textContent = title;
    viewContent.textContent = "";
    body.classList.add("vsh-view-open");
    setWorkspaceBackgroundInert();
    requestAnimationFrame(function () { viewRoot.classList.add("is-open"); });
    if (!viewHistoryPending) {
      var nextUrl = window.location.pathname + window.location.search + "#vsh-" + key;
      window.history.pushState({ vshSubpage: key }, "", nextUrl);
      viewHistoryPending = true;
    } else {
      var nextReplaceUrl = window.location.pathname + window.location.search + "#vsh-" + key;
      window.history.replaceState({ vshSubpage: key }, "", nextReplaceUrl);
    }
    window.setTimeout(function () {
      var back = viewRoot.querySelector("[data-vsh-view-back]");
      if (back) back.focus();
    }, 40);
  }

  function finishCloseView() {
    if (!viewIsOpen) return;
    viewIsOpen = false;
    lastViewKey = "";
    viewRoot.classList.remove("is-open");
    body.classList.remove("vsh-view-open");
    restoreMovedNodes();
    setModalBackgroundInert(false);
    window.setTimeout(function () {
      if (!viewIsOpen) viewRoot.hidden = true;
    }, 390);
    if (previousFocus && typeof previousFocus.focus === "function") {
      try { previousFocus.focus({ preventScroll: true }); } catch (error) { previousFocus.focus(); }
    }
    window.scrollTo(0, previousScrollY);
  }

  function closeView() {
    if (!viewIsOpen) return;
    if (viewHistoryPending) {
      viewHistoryPending = false;
      window.history.back();
    } else {
      finishCloseView();
    }
  }

  window.addEventListener("popstate", function () {
    if (viewIsOpen) {
      viewHistoryPending = false;
      finishCloseView();
    }
  });

  function createIntro(title, description) {
    var intro = element("div", "vsh-help-card");
    var heading = element("h2", "", title);
    var paragraph = element("p", "", description);
    intro.appendChild(heading);
    intro.appendChild(paragraph);
    return intro;
  }

  function addEmptyState(host, text) {
    host.appendChild(element("div", "vsh-library-empty", text));
  }

  function renderRecentActivity() {
    var host = element("div", "vsh-recent-list");
    var raw = safeRead(RECENT_KEY);
    var list = [];
    try { list = raw ? JSON.parse(raw) : []; } catch (error) { list = []; }
    if (!Array.isArray(list) || !list.length) {
      addEmptyState(host, "No recent labs yet. Open a live simulation and it will appear here.");
      viewContent.appendChild(host);
      return;
    }
    list.slice(0, 3).forEach(function (entry) {
      if (!entry || !entry.title || !entry.url) return;
      var safePath = normalizePath(entry.url);
      if (!safePath) return;
      var item = element("article", "vsh-library-item");
      var copy = element("div");
      var link = element("a", "", entry.title);
      link.href = safePath;
      var meta = element("small", "", "Recently opened");
      copy.appendChild(link);
      copy.appendChild(meta);
      item.appendChild(copy);
      item.appendChild(element("span", "", entry.icon || "◈"));
      host.appendChild(item);
    });
    if (!host.children.length) addEmptyState(host, "No recent labs yet.");
    viewContent.appendChild(host);
  }

  function renderSavedLabs() {
    if (!viewContent) return;
    viewContent.textContent = "";
    viewContent.appendChild(createIntro("Your saved simulation library", "Save a lab from its catalog card with the star control."));
    var host = element("div", "vsh-saved-list");
    var ids = readSavedIds();
    var items = ids.map(itemById).filter(function (item) { return item && item.status === "live" && item.url; });
    if (!items.length) {
      addEmptyState(host, "Your Saved Labs library is empty. Use the star button on any simulation card to save it here.");
      viewContent.appendChild(host);
      return;
    }
    items.forEach(function (item) {
      var card = element("article", "vsh-library-item");
      var copy = element("div");
      var link = element("a", "", item.title);
      link.href = item.url;
      var meta = element("small", "", item.category || "Simulation");
      copy.appendChild(link);
      copy.appendChild(meta);
      var remove = element("button", "", "★");
      remove.type = "button";
      remove.setAttribute("data-vsh-remove-saved", item.id);
      remove.setAttribute("aria-label", "Remove " + item.title + " from Saved Labs");
      card.appendChild(copy);
      card.appendChild(remove);
      host.appendChild(card);
    });
    viewContent.appendChild(host);
  }

  function renderThemeSettings() {
    var wrapper = element("div");
    var heading = createIntro("Choose your interface skin", "The page layout, navigation and component positions stay the same. Only the visual palette and surface treatment change.");
    wrapper.appendChild(heading);
    var options = element("div", "vsh-theme-cards");
    var chemistry = body.getAttribute("data-subject") === "chemistry";
    var choices = chemistry ? [
      { value: "holographic", title: "Holographic", subtitle: "Emerald aqua · soft mint", one: "#2dd4bf", two: "#6ee7b7", icon: "◈" },
      { value: "control-room", title: "Control Room", subtitle: "Deep teal · fresh jade", one: "#0f9d8a", two: "#86efac", icon: "▦" },
      { value: "constellation", title: "Constellation", subtitle: "Emerald · lime starlight", one: "#34d399", two: "#a3e635", icon: "✧" },
      { value: "terminal", title: "Terminal", subtitle: "Electric lime · teal signal", one: "#84cc16", two: "#10b981", icon: "▣" }
    ] : [
      { value: "holographic", title: "Holographic", subtitle: "Liquid glass · cyan and violet", one: "#a78bfa", two: "#67e8f9", icon: "◈" },
      { value: "control-room", title: "Control Room", subtitle: "Deep blue · focused panels", one: "#60a5fa", two: "#818cf8", icon: "▦" },
      { value: "constellation", title: "Constellation", subtitle: "Sky blue · starlight gold", one: "#38bdf8", two: "#fbbf24", icon: "✧" },
      { value: "terminal", title: "Terminal", subtitle: "Matrix green · signal rose", one: "#4ade80", two: "#fb7185", icon: "▣" }
    ];
    var select = themePicker ? themePicker.querySelector("#theme-select") : document.getElementById("theme-select");
    var current = select ? select.value : "holographic";
    choices.forEach(function (choice) {
      var button = element("button", "vsh-theme-choice");
      button.type = "button";
      button.setAttribute("data-vsh-theme-choice", choice.value);
      button.setAttribute("aria-pressed", choice.value === current ? "true" : "false");
      button.style.setProperty("--swatch-one", choice.one);
      button.style.setProperty("--swatch-two", choice.two);
      button.appendChild(element("span", "vsh-theme-swatch"));
      var labels = element("span");
      labels.appendChild(element("strong", "", choice.title));
      labels.appendChild(element("small", "", choice.subtitle));
      button.appendChild(labels);
      options.appendChild(button);
    });
    wrapper.appendChild(options);
    if (themePicker) {
      moveNode(themePicker);
      wrapper.appendChild(themePicker);
    }
    viewContent.appendChild(wrapper);
  }

  function renderUnifiedSettings() {
    viewContent.appendChild(createIntro("Settings", "One workspace for interface themes, appearance and ambient behaviour."));
    renderThemeSettings();
    renderAppearanceSettings();
    renderAmbientSettings();
  }

  function renderAppearanceSettings() {
    var panel = element("div", "vsh-appearance-panel");
    panel.appendChild(element("h2", "", "Appearance"));
    if (appearanceSegment) moveNode(appearanceSegment);
    if (ambientToggle) moveNode(ambientToggle);
    if (appearanceSegment) panel.appendChild(appearanceSegment);
    if (ambientToggle) panel.appendChild(ambientToggle);
    viewContent.appendChild(panel);
  }

  function renderAmbientSettings() {
    viewContent.appendChild(createIntro("Ambient engine", "Tune the background lighting and motion behaviour. These settings are stored locally on this device."));
    if (ambientPanel) {
      moveNode(ambientPanel);
      viewContent.appendChild(ambientPanel);
    } else {
      addEmptyState(viewContent, "Ambient controls are unavailable in this build.");
    }
  }

  function renderLocalProfile() {
    var card = element("form", "vsh-local-profile-card");
    card.innerHTML =
      '<h2>Local Profile</h2>' +
      '<p>Your display name and profile image stay in this browser on this device. This is not a sign-in or cloud account.</p>' +
      '<label for="vsh-local-profile-name">Display name</label>' +
      '<input id="vsh-local-profile-name" name="displayName" maxlength="32" autocomplete="nickname" placeholder="Enter a display name">' +
      '<label for="vsh-local-profile-avatar-file">Profile image</label>' +
      '<input id="vsh-local-profile-avatar-file" type="file" accept="image/png,image/jpeg,image/webp">' +
      '<small class="vsh-profile-help">Centre-cropped and resized to 192 × 192 before local storage. Maximum source file: 8 MB.</small>' +
      '<button type="submit">Save local profile</button>' +
      '<p class="vsh-local-profile-status" role="status" aria-live="polite"></p>';
    var input = card.querySelector("#vsh-local-profile-name");
    var upload = card.querySelector("#vsh-local-profile-avatar-file");
    var status = card.querySelector(".vsh-local-profile-status");
    var saved = safeRead(PROFILE_KEY);
    if (input && saved) input.value = saved;

    if (upload) upload.addEventListener("change", function () {
      var file = upload.files && upload.files[0];
      if (!file) return;
      if (!/^image\/(?:png|jpeg|webp)$/i.test(file.type || "") || file.size > 8 * 1024 * 1024) {
        status.textContent = "Choose a PNG, JPEG or WebP image smaller than 8 MB.";
        upload.value = "";
        return;
      }
      var objectUrl = URL.createObjectURL(file);
      var image = new Image();
      image.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        status.textContent = "This image could not be decoded. Choose another PNG, JPEG or WebP file.";
      };
      image.onload = function () {
        try {
          var size = 192;
          var canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          var context = canvas.getContext("2d");
          if (!context) throw new Error("Canvas is unavailable");
          var scale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
          var drawWidth = image.naturalWidth * scale;
          var drawHeight = image.naturalHeight * scale;
          context.drawImage(image, (size - drawWidth) / 2, (size - drawHeight) / 2, drawWidth, drawHeight);
          var imageData = canvas.toDataURL("image/webp", 0.78);
          if (imageData.indexOf("data:image/webp;base64,") !== 0) {
            imageData = canvas.toDataURL("image/jpeg", 0.76);
          }
          if (imageData.length > 260000) {
            var smallCanvas = document.createElement("canvas");
            smallCanvas.width = 128;
            smallCanvas.height = 128;
            var smallContext = smallCanvas.getContext("2d");
            smallContext.drawImage(canvas, 0, 0, 128, 128);
            imageData = smallCanvas.toDataURL("image/jpeg", 0.68);
          }
          if (!safeWrite(PROFILE_AVATAR_KEY, imageData)) {
            status.textContent = "Browser storage is full. Remove site data or choose a smaller image.";
            return;
          }
          updateProfileLabel();
          status.textContent = "Profile image resized and saved on this device.";
        } catch (error) {
          status.textContent = "Image processing failed in this browser.";
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      image.src = objectUrl;
    });

    card.addEventListener("submit", function (event) {
      event.preventDefault();
      var name = input.value.trim().slice(0, 32);
      if (!name) {
        status.textContent = "Enter a display name first.";
        return;
      }
      if (!safeWrite(PROFILE_KEY, name)) {
        status.textContent = "This browser could not save the profile on this device.";
        return;
      }
      updateProfileLabel();
      status.textContent = "Saved on this device.";
    });
    viewContent.appendChild(card);
  }

  function renderHelp() {
    var card = element("div", "vsh-help-card");
    card.appendChild(element("h2", "", "Using Vinit Simulation Hub"));
    card.appendChild(element("p", "", "Choose Physics or Chemistry in the Activity Catalog, search for a concept, then filter by chapter or category. Open only labs marked Live."));
    card.appendChild(element("h3", "", "Keyboard shortcuts"));
    card.appendChild(element("p", "", "Press / or Ctrl + K to focus the global simulation search. Press Escape to close the navigation drawer or current workspace screen."));
    card.appendChild(element("h3", "", "Progress and privacy"));
    card.appendChild(element("p", "", "Learning progress, recent activity, saved labs, appearance preferences and the local display name are stored in this browser. They are not synced to an account."));
    var link = element("a", "", "Open the VSH source repository ↗");
    link.href = "https://github.com/vinitprajapat0822-coder/vinit-simulations";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    card.appendChild(link);
    viewContent.appendChild(card);
  }

  function renderMathWorkspace() {
    viewContent.appendChild(createIntro(
      "Mathematics tools",
      "Open the available vector and measurement tools from the existing simulation library."
    ));
    var grid = element("div", "vsh-math-tool-grid");
    var tools = [
      { title: "2D Vector Lab", description: "Resolve vectors, inspect components and calculate resultants.", url: "projects/vectors-2d.html" },
      { title: "Vector Diagram Tool", description: "Draw vector diagrams and work with vector directions.", url: "projects/vector-draw.html" },
      { title: "Unit Converter", description: "Convert common measurement units used in numerical problems.", url: "projects/unit-converter.html" }
    ];
    tools.forEach(function (entry) {
      var card = element("article", "vsh-math-tool-card");
      card.appendChild(element("h3", "", entry.title));
      card.appendChild(element("p", "", entry.description));
      var link = element("a", "vsh-math-tool-link", "Open tool →");
      link.href = entry.url;
      card.appendChild(link);
      grid.appendChild(card);
    });
    viewContent.appendChild(grid);
  }

  function showClassicView() {
    if (sidebarIsOpen) closeSidebar(false);
    if (viewIsOpen) {
      viewHistoryPending = false;
      window.history.replaceState({ vshClassicView: true }, "", window.location.pathname + window.location.search);
      finishCloseView();
    }
    window.setTimeout(function () {
      var target = document.getElementById("simulations");
      if (target) target.scrollIntoView({
        behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start"
      });
    }, 40);
  }

  function openView(key) {
    if (!key) return;
    if (sidebarIsOpen) {
      closeSidebar(false);
      if (viewIsOpen) setWorkspaceBackgroundInert();
    }
    if (viewIsOpen) {
      restoreMovedNodes();
      viewContent.textContent = "";
      lastViewKey = key;
      viewTitle.textContent = "";
      var titlesReplace = {
        dashboard: "Learning Dashboard", quickstart: "Quick Start",
        recent: "Recent Activity", saved: "Saved Labs", themes: "Interface Themes",
        physics: "Physics", chemistry: "Chemistry", math: "Math Tools",
        appearance: "Appearance", ambient: "Ambient Settings", settings: "Settings",
        practice: "JEE Main PYQ Practice", about: "About VSH",
        help: "Help & Documentation", profile: "Local Profile"
      };
      viewTitle.textContent = titlesReplace[key] || "VSH Workspace";
      window.history.replaceState({ vshSubpage: key }, "", window.location.pathname + window.location.search + "#vsh-" + key);
    } else {
      var titles = {
        dashboard: "Learning Dashboard", quickstart: "Quick Start",
        recent: "Recent Activity", saved: "Saved Labs", themes: "Interface Themes",
        physics: "Physics", chemistry: "Chemistry", math: "Math Tools",
        appearance: "Appearance", ambient: "Ambient Settings", settings: "Settings",
        practice: "JEE Main PYQ Practice", about: "About VSH",
        help: "Help & Documentation", profile: "Local Profile"
      };
      openViewFrame(key, titles[key] || "VSH Workspace");
    }

    if (key === "dashboard") {
      moveNode(document.getElementById("learning-dashboard"));
    } else if (key === "physics" || key === "chemistry") {
      moveNode(document.getElementById("simulations"));
      var subjectButton = document.querySelector('#subject-seg button[data-subject="' + key + '"]');
      if (subjectButton && subjectButton.getAttribute("aria-pressed") !== "true") subjectButton.click();
    } else if (key === "math") {
      renderMathWorkspace();
    } else if (key === "quickstart") {
      moveNode(document.getElementById("quick-start"));
    } else if (key === "recent") {
      viewContent.appendChild(createIntro("Pick up where you left off", "Your three most recently opened live simulations."));
      renderRecentActivity();
    } else if (key === "saved") {
      renderSavedLabs();
    } else if (key === "themes") {
      renderThemeSettings();
    } else if (key === "appearance") {
      renderAppearanceSettings();
    } else if (key === "ambient") {
      renderAmbientSettings();
    } else if (key === "settings") {
      renderUnifiedSettings();
    } else if (key === "practice") {
      if (window.VSHPYQ && typeof window.VSHPYQ.render === "function") window.VSHPYQ.render(viewContent);
      else addEmptyState(viewContent, "The PYQ practice module is unavailable in this page build.");
    } else if (key === "about") {
      ["why-vsh", "about", "contact"].forEach(function (id) {
        moveNode(document.getElementById(id));
      });
      if (!viewContent.children.length) addEmptyState(viewContent, "Project information is not available in this page build.");
    } else if (key === "help") {
      renderHelp();
    } else if (key === "profile") {
      renderLocalProfile();
    }
  }

  function scrollToSection(id) {
    closeSidebar(false);
    if (viewIsOpen) finishCloseView();
    var target = document.getElementById(id);
    if (!target) return;
    window.setTimeout(function () {
      target.scrollIntoView({ behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      if (id === "simulations" && searchInput) {
        window.setTimeout(function () { searchInput.focus({ preventScroll: true }); }, 320);
      }
    }, 50);
  }

  function newExploration() {
    closeSidebar(false);
    if (searchInput) {
      searchInput.value = "";
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    var allFilter = document.querySelector('#filters .filter[data-filter="all"]');
    if (allFilter) allFilter.click();
    scrollToSection("simulations");
  }

  function initialsFromName(name) {
    var words = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return "V";
    if (words.length === 1) return words[0].charAt(0).toUpperCase();
    return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
  }

  function setAvatarContent(node, name, imageData) {
    if (!node) return;
    node.textContent = "";
    node.classList.remove("has-image");
    if (imageData && /^data:image\/(?:webp|jpeg|png);base64,/i.test(imageData)) {
      var image = element("img", "vsh-avatar-image");
      image.src = imageData;
      image.alt = "";
      image.setAttribute("aria-hidden", "true");
      node.appendChild(image);
      node.classList.add("has-image");
    } else {
      node.textContent = initialsFromName(name);
    }
  }

  function updateProfileLabel() {
    var name = safeRead(PROFILE_KEY) || "Local Profile";
    var imageData = safeRead(PROFILE_AVATAR_KEY) || "";
    if (sidebar) {
      var label = sidebar.querySelector("[data-vsh-profile-name]");
      if (label) label.textContent = name;
      setAvatarContent(sidebar.querySelector("[data-vsh-avatar]"), name, imageData);
    }
    setAvatarContent(profileButton, name, imageData);
    if (profileButton) profileButton.setAttribute("aria-label", "Open local profile for " + name);
  }

  function makeSearchTools() {
    var slot = nav.querySelector("#vsh-header-search-slot");
    if (!slot) {
      slot = element("div", "vsh-header-search-slot");
      slot.id = "vsh-header-search-slot";
      nav.appendChild(slot);
    }
    slot.appendChild(searchRow);

    searchClear = element("button", "vsh-search-clear", "×");
    searchClear.type = "button";
    searchClear.setAttribute("aria-label", "Clear simulation search");
    var control = searchRow.querySelector(".catalog-search-control");
    if (control) control.appendChild(searchClear);

    searchSuggestions = element("div", "vsh-search-suggestions");
    searchSuggestions.setAttribute("role", "listbox");
    searchSuggestions.setAttribute("aria-label", "Suggested searches");
    ["Projectile Motion", "Waves", "Electrostatics"].forEach(function (term) {
      var button = element("button", "", term);
      button.type = "button";
      button.setAttribute("role", "option");
      button.setAttribute("data-vsh-suggestion", term);
      searchSuggestions.appendChild(button);
    });
    slot.appendChild(searchSuggestions);
    var profileActions = element("div", "vsh-profile-actions");
    profileButton = element("button", "vsh-profile-trigger");
    profileButton.type = "button";
    profileButton.setAttribute("aria-label", "Open local profile");
    profileButton.addEventListener("click", function () { openView("profile"); });
    profileActions.appendChild(profileButton);

    var headerSettings = element("button", "vsh-settings-trigger", "⚙");
    headerSettings.type = "button";
    headerSettings.setAttribute("aria-label", "Open Settings");
    headerSettings.title = "Settings";
    headerSettings.addEventListener("click", function () { openView("settings"); });
    profileActions.appendChild(headerSettings);
    nav.appendChild(profileActions);

    if (searchClear) {
      searchClear.addEventListener("click", function () {
        searchInput.value = "";
        searchInput.dispatchEvent(new Event("input", { bubbles: true }));
        searchInput.focus();
        if (searchSuggestions) searchSuggestions.classList.add("is-open");
      });
    }
    searchInput.addEventListener("input", function () {
      if (searchClear) searchClear.classList.toggle("is-visible", !!searchInput.value);
      if (searchSuggestions) searchSuggestions.classList.toggle("is-open", document.activeElement === searchInput && !searchInput.value.trim());
    });
    searchInput.addEventListener("focus", function () {
      if (searchSuggestions && !searchInput.value.trim()) searchSuggestions.classList.add("is-open");
    });
    searchInput.addEventListener("blur", function () {
      window.setTimeout(function () {
        if (searchSuggestions && !searchSuggestions.contains(document.activeElement)) searchSuggestions.classList.remove("is-open");
      }, 140);
    });
    searchSuggestions.addEventListener("click", function (event) {
      var button = event.target.closest("[data-vsh-suggestion]");
      if (!button) return;
      searchInput.value = button.getAttribute("data-vsh-suggestion");
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
      searchSuggestions.classList.remove("is-open");
      scrollToSection("simulations");
    });
  }

  function arrangeHomepage() {
    var why = document.getElementById("why-vsh");
    var sections = [
      document.getElementById("simulations"),
      document.getElementById("learning-dashboard"),
      document.getElementById("quick-start")
    ];
    if (!why || !why.parentNode) return;
    sections.forEach(function (section) {
      if (section) why.parentNode.insertBefore(section, why);
    });
  }

  function updateThemeChoices() {
    if (!viewIsOpen || (lastViewKey !== "themes" && lastViewKey !== "settings")) return;
    var active = document.getElementById("theme-select");
    var value = active ? active.value : "holographic";
    viewContent.querySelectorAll("[data-vsh-theme-choice]").forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute("data-vsh-theme-choice") === value ? "true" : "false");
    });
  }

  function setupEvents() {
    menuButton.addEventListener("click", function (event) {
      event.preventDefault();
      if (sidebarIsOpen) closeSidebar();
      else openSidebar();
    });
    sidebarBackdrop.addEventListener("click", function () { closeSidebar(); });
    sidebar.addEventListener("click", function (event) {
      if (event.target.closest("[data-vsh-classic-view]")) {
        showClassicView();
        return;
      }
      if (event.target.closest("[data-vsh-settings]")) {
        openView("settings");
        return;
      }
      if (event.target.closest("[data-vsh-sidebar-close]")) {
        closeSidebar();
        return;
      }
      var scrollButton = event.target.closest("[data-vsh-scroll]");
      if (scrollButton) {
        scrollToSection(scrollButton.getAttribute("data-vsh-scroll"));
        return;
      }
      if (event.target.closest("[data-vsh-new-exploration]")) {
        newExploration();
        return;
      }
      var viewButton = event.target.closest("[data-vsh-view]");
      if (viewButton) openView(viewButton.getAttribute("data-vsh-view"));
    });
    if (menuSearch) {
      menuSearch.addEventListener("input", function () {
        var query = menuSearch.value.trim().toLowerCase();
        sidebar.querySelectorAll(".vsh-side-group").forEach(function (group) {
          var visible = false;
          group.querySelectorAll(".vsh-side-link").forEach(function (button) {
            var matches = !query || button.textContent.toLowerCase().includes(query);
            button.hidden = !matches;
            if (matches) visible = true;
          });
          group.hidden = !visible;
        });
      });
    }
    viewRoot.addEventListener("click", function (event) {
      if (event.target.closest("[data-vsh-view-back]")) closeView();
      var themeButton = event.target.closest("[data-vsh-theme-choice]");
      if (themeButton) {
        var select = document.getElementById("theme-select");
        if (select) {
          select.value = themeButton.getAttribute("data-vsh-theme-choice");
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }
        updateThemeChoices();
      }
      var removeButton = event.target.closest("[data-vsh-remove-saved]");
      if (removeButton) {
        var id = removeButton.getAttribute("data-vsh-remove-saved");
        toggleSaved(id);
      }
    });
    document.addEventListener("click", function (event) {
      var saveButton = event.target.closest("[data-vsh-save-lab]");
      if (!saveButton) return;
      event.preventDefault();
      event.stopPropagation();
      var id = saveButton.getAttribute("data-vsh-save-lab");
      var saved = toggleSaved(id);
      updateSaveButton(saveButton, saved);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (viewIsOpen) { event.preventDefault(); closeView(); }
        else if (sidebarIsOpen) { event.preventDefault(); closeSidebar(); }
        return;
      }
      var activeRoot = viewIsOpen ? document : sidebarIsOpen ? sidebar : null;
      if (!activeRoot || event.key !== "Tab") return;
      var focusable = Array.prototype.slice.call(activeRoot.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]'))
        .filter(function (node) {
          return !node.hidden && node.getAttribute("aria-hidden") !== "true" &&
            !node.closest("[inert], [hidden]");
        });
      if (!focusable.length) { event.preventDefault(); return; }
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (sidebarIsOpen && window.innerWidth > 760) {
        body.style.paddingLeft = "";
      }
    }, { passive: true });
    document.addEventListener("vsh-theme-change", updateThemeChoices);
    document.addEventListener("vsh-subject-change", function () {
      if (searchSuggestions) searchSuggestions.classList.remove("is-open");
      if (viewIsOpen && lastViewKey === "themes") {
        restoreMovedNodes();
        viewContent.textContent = "";
        renderThemeSettings();
      } else if (viewIsOpen && lastViewKey === "settings") {
        restoreMovedNodes();
        viewContent.textContent = "";
        renderUnifiedSettings();
      }
    });
  }

  function installCatalogSaveControls() {
    if (!catalogGrid) return;
    syncSaveButtons(catalogGrid);
    if (window.MutationObserver) {
      var observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
          mutation.addedNodes.forEach(function (node) {
            if (node.nodeType === 1) syncSaveButtons(node);
          });
        });
      });
      observer.observe(catalogGrid, { childList: true, subtree: true });
    }
  }

  function init() {
    body.classList.add("vsh-shell-pinned");
    var leading = nav.querySelector(".vsh-nav-leading");
    if (!leading) {
      leading = element("div", "vsh-nav-leading");
      var brand = nav.querySelector(".brand");
      leading.appendChild(menuButton);
      if (brand) leading.appendChild(brand);
      nav.insertBefore(leading, nav.firstChild);
    }
    makeSidebar();
    makeViewRoot();
    makeSearchTools();
    arrangeHomepage();
    installCatalogSaveControls();
    setupEvents();
    updateProfileLabel();

    var hiddenNav = document.getElementById("primary-navigation");
    if (hiddenNav) hiddenNav.hidden = true;
    if (appearanceBar) appearanceBar.setAttribute("aria-hidden", "true");

    window.VSHAppShell = {
      openSidebar: openSidebar,
      closeSidebar: closeSidebar,
      openView: openView,
      closeView: closeView,
      showClassicView: showClassicView,
      newExploration: newExploration,
      refreshSavedLabs: renderSavedLabs
    };

    var requestedView = (window.location.hash.match(/^#vsh-(dashboard|quickstart|recent|saved|settings|practice|profile|physics|chemistry|math|about|help)$/i) || [])[1];
    window.setTimeout(function () {
      openView(requestedView || body.getAttribute("data-vsh-default-view") || "dashboard");
    }, 0);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})(window, document);
