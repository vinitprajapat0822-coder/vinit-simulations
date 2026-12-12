/* VSH Main Interface V2.1 — one navigation shell, four visual skins, preserved catalog runtime. */
(function (window, document) {
  "use strict";

  if (window.VSHAppShell) return;

  var body = document.body;
  var nav = document.querySelector(".nav-wrap .nav");
  var workspaceMain = document.querySelector("body > main") || document.querySelector("main");
  var main = workspaceMain;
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
  var sidebarGrip = null;
  var sidebarLauncher = null;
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
  var activeWorkspace = body.getAttribute("data-vsh-workspace") || "physics";
  var lastSidebarRoute = "";
  var lastSidebarRouteAt = 0;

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

  function themeChoicesForWorkspace() {
    var workspace = body.getAttribute("data-vsh-workspace");
    var chemistry = workspace === "chemistry" || body.getAttribute("data-subject") === "chemistry";
    var math = workspace === "math";
    if (chemistry) return [
      { value: "holographic", title: "Holographic", subtitle: "Emerald aqua · soft mint", one: "#2dd4bf", two: "#6ee7b7" },
      { value: "control-room", title: "Control Room", subtitle: "Deep teal · fresh jade", one: "#0f9d8a", two: "#86efac" },
      { value: "constellation", title: "Constellation", subtitle: "Emerald · lime starlight", one: "#34d399", two: "#a3e635" },
      { value: "terminal", title: "Terminal", subtitle: "Electric lime · teal signal", one: "#84cc16", two: "#10b981" }
    ];
    if (math) return [
      { value: "holographic", title: "Holographic", subtitle: "Amber glass · warm gold", one: "#fbbf24", two: "#f59e0b" },
      { value: "control-room", title: "Control Room", subtitle: "Deep amber · brass", one: "#d97706", two: "#fbbf24" },
      { value: "constellation", title: "Constellation", subtitle: "Golden light · copper", one: "#f59e0b", two: "#fcd34d" },
      { value: "terminal", title: "Terminal", subtitle: "Amber signal · gold", one: "#eab308", two: "#fb9232" }
    ];
    return [
      { value: "holographic", title: "Holographic", subtitle: "Liquid glass · cyan and violet", one: "#a78bfa", two: "#67e8f9" },
      { value: "control-room", title: "Control Room", subtitle: "Deep blue · focused panels", one: "#60a5fa", two: "#818cf8" },
      { value: "constellation", title: "Constellation", subtitle: "Sky blue · starlight gold", one: "#38bdf8", two: "#fbbf24" },
      { value: "terminal", title: "Terminal", subtitle: "Matrix green · signal rose", one: "#4ade80", two: "#fb7185" }
    ];
  }

  function renderSidebarThemeCatalog() {
    if (!sidebar) return;
    var host = sidebar.querySelector(".vsh-side-scroll");
    if (!host) return;
    var previous = host.querySelector(".vsh-side-theme-group");
    if (previous) previous.remove();
    var group = element("section", "vsh-side-group vsh-side-theme-group");
    group.appendChild(element("h2", "", "THEME CATALOG"));
    var select = document.getElementById("theme-select");
    var current = select ? select.value : "holographic";
    themeChoicesForWorkspace().forEach(function (choice) {
      var button = element("button", "vsh-theme-choice vsh-side-theme-choice");
      button.type = "button";
      button.setAttribute("data-vsh-theme-choice", choice.value);
      button.setAttribute("aria-label", "Apply " + choice.title + " theme");
      button.setAttribute("aria-pressed", choice.value === current ? "true" : "false");
      button.style.setProperty("--swatch-one", choice.one);
      button.style.setProperty("--swatch-two", choice.two);
      button.appendChild(element("span", "vsh-theme-swatch"));
      var labels = element("span", "vsh-side-theme-copy");
      labels.appendChild(element("strong", "", choice.title));
      labels.appendChild(element("small", "", choice.subtitle));
      button.appendChild(labels);
      group.appendChild(button);
    });
    host.insertBefore(group, host.firstChild);
  }

  function updateSidebarThemeChoices() {
    if (!sidebar) return;
    var select = document.getElementById("theme-select");
    var current = select ? select.value : "holographic";
    sidebar.querySelectorAll("[data-vsh-theme-choice]").forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute("data-vsh-theme-choice") === current ? "true" : "false");
    });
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

  function inertSnapshotFor(node) {
    for (var i = 0; i < inertSnapshots.length; i++) {
      if (inertSnapshots[i].node === node) return inertSnapshots[i];
    }
    var snapshot = {
      node: node,
      wasInert: !!node.inert,
      hadInertAttribute: node.hasAttribute("inert"),
      inertAttributeValue: node.getAttribute("inert"),
      hadAriaHiddenAttribute: node.hasAttribute("aria-hidden"),
      ariaHiddenValue: node.getAttribute("aria-hidden")
    };
    inertSnapshots.push(snapshot);
    return snapshot;
  }

  function restoreInertSnapshot(snapshot) {
    if (!snapshot || !snapshot.node) return;
    snapshot.node.inert = snapshot.wasInert;
    if (snapshot.hadInertAttribute) {
      snapshot.node.setAttribute("inert", snapshot.inertAttributeValue || "");
    } else {
      snapshot.node.removeAttribute("inert");
    }
    if (snapshot.hadAriaHiddenAttribute) {
      snapshot.node.setAttribute("aria-hidden", snapshot.ariaHiddenValue === null ? "" : snapshot.ariaHiddenValue);
    } else {
      snapshot.node.removeAttribute("aria-hidden");
    }
  }

  function setModalBackgroundInert() {
    var lockBackground = viewIsOpen || sidebarIsOpen;
    if (!lockBackground) {
      inertSnapshots.forEach(restoreInertSnapshot);
      inertSnapshots = [];
      return;
    }

    // A workspace and its navigation drawer can coexist. Keep both active layers
    // interactive while the legacy page surface remains inert underneath them.
    var activeLayers = [];
    if (viewIsOpen) {
      activeLayers.push(nav.closest(".nav-wrap"), viewRoot, sidebar, sidebarLauncher);
    }
    if (sidebarIsOpen) {
      activeLayers.push(sidebar, sidebarBackdrop);
    }

    var targets = [
      document.querySelector(".nav-wrap"),
      document.querySelector(".appearance-bar"),
      workspaceMain,
      document.querySelector("footer"),
      document.querySelector(".footer"),
      document.getElementById("vsh-back-to-top"),
      sidebar,
      sidebarBackdrop,
      sidebarLauncher,
      viewRoot
    ].filter(function (node) { return !!node; });

    targets.forEach(function (node) {
      var snapshot = inertSnapshotFor(node);
      var shouldInert = activeLayers.indexOf(node) < 0;
      if (node === workspaceMain && viewIsOpen) shouldInert = true;

      if (shouldInert) {
        node.inert = true;
        node.setAttribute("inert", "");
      } else {
        node.inert = snapshot.wasInert;
        if (snapshot.hadInertAttribute) {
          node.setAttribute("inert", snapshot.inertAttributeValue || "");
        } else {
          node.removeAttribute("inert");
        }
      }

      if (node === workspaceMain && shouldInert) {
        node.setAttribute("aria-hidden", "true");
      } else if (snapshot.hadAriaHiddenAttribute) {
        node.setAttribute("aria-hidden", snapshot.ariaHiddenValue === null ? "" : snapshot.ariaHiddenValue);
      } else {
        node.removeAttribute("aria-hidden");
      }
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
      '<button class="vsh-sidebar-grip" type="button" data-vsh-sidebar-grip aria-label="Expand navigation panel" aria-expanded="false">' +
        '<span></span><span></span><span></span>' +
      '</button>' +
      '<div class="vsh-side-brand">' +
        '<img src="/assets/vsh-glass-mark.svg" alt="" width="42" height="42">' +
        '<div><strong>VINIT SIMULATION HUB</strong><small>SCIENCE · VISUALIZED</small></div>' +
      '</div>' +
      '<button class="vsh-sidebar-close" type="button" data-vsh-sidebar-close aria-label="Close navigation">×</button>' +
      '<label class="vsh-side-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Find a workspace…" aria-label="Find a workspace"></label>' +
      '<div class="vsh-side-scroll">' +
        '<section class="vsh-side-group"><h2>WORKSPACES</h2>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="dashboard"><span>▦</span>Learning Dashboard</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="physics"><span>◉</span>Physics</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="chemistry"><span>⚗</span>Chemistry</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="math"><span>∑</span>Math</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="practice"><span>✎</span>PYQ Practice</button>' +
          '<button class="vsh-side-link vsh-profile-nav-link" type="button" data-vsh-view="profile">' +
            '<span class="vsh-side-avatar" data-vsh-avatar>LP</span><span><strong>Profile</strong><small data-vsh-profile-name>Local Profile</small></span>' +
          '</button>' +
          '<button class="vsh-side-link" type="button" data-vsh-view="settings"><span>⚙</span>Settings</button>' +
        '</section>' +
      '</div>';

    document.body.appendChild(sidebarBackdrop);
    document.body.appendChild(sidebar);
    sidebarGrip = sidebar.querySelector("[data-vsh-sidebar-grip]");
    sidebarLauncher = element("button", "vsh-sidebar-launcher");
    sidebarLauncher.type = "button";
    sidebarLauncher.setAttribute("aria-label", "Open VSH menu");
    sidebarLauncher.setAttribute("aria-controls", "vsh-sidebar");
    sidebarLauncher.setAttribute("aria-expanded", "false");
    sidebarLauncher.innerHTML = '<span aria-hidden="true"></span><span aria-hidden="true"></span>';
    document.body.appendChild(sidebarLauncher);
    menuSearch = sidebar.querySelector(".vsh-side-search input");
    renderSidebarThemeCatalog();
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
    setModalBackgroundInert();
  }

  function setSidebarExpanded(expanded) {
    if (!sidebar || !window.matchMedia || !window.matchMedia("(max-width: 760px)").matches) return;
    var wasExpanded = sidebar.classList.contains("is-expanded");
    var isExpanded = !!expanded;
    sidebar.classList.toggle("is-expanded", isExpanded);
    if (isExpanded || wasExpanded) sidebar.style.removeProperty("--vsh-sidebar-height");
    if (sidebarGrip) {
      sidebarGrip.setAttribute("aria-expanded", isExpanded ? "true" : "false");
      sidebarGrip.setAttribute("aria-label", isExpanded ? "Collapse navigation panel" : "Expand navigation panel");
    }
  }

  function openSidebar() {
    if (sidebarIsOpen) return;
    sidebarIsOpen = true;
    setSidebarExpanded(false);
    body.classList.add("vsh-sidebar-open");
    menuButton.setAttribute("aria-expanded", "true");
    menuButton.setAttribute("aria-label", "Close navigation menu");
    if (sidebarLauncher) sidebarLauncher.setAttribute("aria-expanded", "true");
    var icon = menuButton.querySelector(".nav-toggle-icon");
    if (icon) {
      icon.setAttribute("data-vsh-icon", "close");
      if (window.VSHIconSystem) window.VSHIconSystem.render(icon, "close");
    }
    setModalBackgroundInert();
  }

  function closeSidebar(restoreFocus) {
    if (!sidebarIsOpen) return;
    sidebarIsOpen = false;
    setSidebarExpanded(false);
    body.classList.remove("vsh-sidebar-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation menu");
    if (sidebarLauncher) sidebarLauncher.setAttribute("aria-expanded", "false");
    var icon = menuButton.querySelector(".nav-toggle-icon");
    if (icon) {
      icon.setAttribute("data-vsh-icon", "menu");
      if (window.VSHIconSystem) window.VSHIconSystem.render(icon, "menu");
    }
    setModalBackgroundInert();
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
      // Do not steal focus if the user moved it after the workspace opened.
      if (back && document.activeElement === active) back.focus();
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

  function renderThemeSettings(host) {
    var target = host || viewContent;
    var wrapper = element("div", "vsh-settings-panel-content");
    wrapper.appendChild(createIntro("Interface themes", "Choose one of the four skins. Layout and workspace positions remain consistent."));
    var options = element("div", "vsh-theme-cards");
    var choices = themeChoicesForWorkspace();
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
    target.appendChild(wrapper);
  }

  function renderUnifiedSettings() {
    var page = element("section", "vsh-settings-page");
    page.appendChild(createIntro("⚙ Settings", "Search and adjust themes, appearance, ambient lighting and performance."));
    var searchWrap = element("label", "vsh-settings-search-wrap");
    searchWrap.appendChild(element("span", "", "SEARCH SETTINGS"));
    var search = element("input", "vsh-settings-search");
    search.id = "vsh-settings-search";
    search.type = "search";
    search.placeholder = "Search themes, appearance, ambient, performance…";
    search.setAttribute("aria-label", "Search settings");
    searchWrap.appendChild(search);
    page.appendChild(searchWrap);
    var groups = element("div", "vsh-settings-groups");

    var themeGroup = element("section", "vsh-settings-group");
    themeGroup.setAttribute("data-vsh-setting-group", "themes interface skin palette");
    themeGroup.appendChild(element("h2", "", "Interface Themes"));
    renderThemeSettings(themeGroup);

    var appearanceGroup = element("section", "vsh-settings-group");
    appearanceGroup.setAttribute("data-vsh-setting-group", "appearance daylight evening night ambient light");
    appearanceGroup.appendChild(element("h2", "", "Appearance"));
    renderAppearanceSettings(appearanceGroup);

    var ambientGroup = element("section", "vsh-settings-group");
    ambientGroup.setAttribute("data-vsh-setting-group", "ambient lighting blur strength smoothing motion performance power");
    ambientGroup.appendChild(element("h2", "", "Ambient & Performance"));
    renderAmbientSettings(ambientGroup);

    groups.appendChild(themeGroup);
    groups.appendChild(appearanceGroup);
    groups.appendChild(ambientGroup);
    page.appendChild(groups);
    viewContent.appendChild(page);
    search.addEventListener("input", function () {
      var query = search.value.trim().toLowerCase();
      groups.querySelectorAll("[data-vsh-setting-group]").forEach(function (group) {
        var tags = (group.getAttribute("data-vsh-setting-group") || "").toLowerCase();
        var content = group.textContent.toLowerCase();
        group.hidden = !!query && tags.indexOf(query) < 0 && content.indexOf(query) < 0;
      });
    });
  }

  function renderAppearanceSettings(host) {
    var target = host || viewContent;
    var panel = element("div", "vsh-appearance-panel");
    panel.appendChild(element("h2", "", "Appearance"));
    if (appearanceSegment) moveNode(appearanceSegment);
    if (ambientToggle) moveNode(ambientToggle);
    if (appearanceSegment) panel.appendChild(appearanceSegment);
    if (ambientToggle) panel.appendChild(ambientToggle);
    target.appendChild(panel);
  }

  function renderAmbientSettings(host) {
    var target = host || viewContent;
    target.appendChild(createIntro("Ambient & performance", "Tune background lighting, motion and device performance. These preferences remain local to this browser."));
    if (ambientPanel) {
      moveNode(ambientPanel);
      target.appendChild(ambientPanel);
    } else {
      addEmptyState(target, "Ambient controls are unavailable in this build.");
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


  function renderLocalPYQSummary() {
    var stats = {};
    var bookmarks = [];
    try { stats = JSON.parse(window.localStorage.getItem("vsh-pyq-practiced-v1") || "{}"); } catch (error) { stats = {}; }
    try { bookmarks = JSON.parse(window.localStorage.getItem("vsh-pyq-bookmarks-v1") || "[]"); } catch (error) { bookmarks = []; }
    if (!Array.isArray(bookmarks)) bookmarks = [];
    var total = Number(stats.total || 0);
    var correct = Number(stats.correct || 0);
    var accuracy = total ? Math.round(correct / total * 100) : 0;
    var attempts = Array.isArray(stats.attempts) ? stats.attempts : [];
    function localDayKey(date) {
      return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    }
    var dayCounts = {};
    attempts.forEach(function (attempt) {
      var date = attempt && attempt.at ? new Date(attempt.at) : null;
      if (!date || !Number.isFinite(date.getTime())) return;
      var key = localDayKey(date);
      dayCounts[key] = (dayCounts[key] || 0) + 1;
    });
    var todayKey = localDayKey(new Date());
    var todayCount = dayCounts[todayKey] || 0;
    var goal = 30;
    try {
      var savedGoal = Number(window.localStorage.getItem("vsh-pyq-daily-goal-v1"));
      if (Number.isFinite(savedGoal) && savedGoal >= 5 && savedGoal <= 200) goal = Math.round(savedGoal);
    } catch (error) {}
    var streak = 0;
    var cursor = new Date();
    if (!(dayCounts[localDayKey(cursor)] > 0)) cursor.setDate(cursor.getDate() - 1);
    while (dayCounts[localDayKey(cursor)] > 0 && streak < 365) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    var panel = element("section", "vsh-profile-pyq-summary");
    panel.appendChild(element("h2", "", "JEE PYQ Practice"));
    panel.appendChild(element("p", "", "Your practice history stays on this device. It is separate from your VSH simulation mastery."));
    var metrics = element("div", "vsh-profile-pyq-metrics");
    [[String(total), "Questions attempted"], [String(correct), "Correct answers"], [accuracy + "%", "Local accuracy"], [String(bookmarks.length), "Saved questions"], [todayCount + "/" + goal, "Today's goal"], [String(streak) + " days", "Current streak"]].forEach(function (item) {
      var metric = element("div", "vsh-profile-pyq-metric");
      metric.appendChild(element("strong", "", item[0]));
      metric.appendChild(element("span", "", item[1]));
      metrics.appendChild(metric);
    });
    panel.appendChild(metrics);
    var progress = element("div", "vsh-profile-pyq-daily-progress");
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-label", "Today's PYQ practice goal");
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", String(goal));
    progress.setAttribute("aria-valuenow", String(Math.min(todayCount, goal)));
    var fill = element("span", "vsh-profile-pyq-daily-fill");
    fill.style.width = Math.min(100, todayCount / goal * 100) + "%";
    progress.appendChild(fill);
    var progressText = element("small", "vsh-profile-pyq-daily-copy", todayCount >= goal ? "Daily target reached" : Math.max(0, goal - todayCount) + " more questions to reach today's target");
    panel.appendChild(progress);
    panel.appendChild(progressText);
    var open = element("button", "vsh-profile-pyq-open", "Open PYQ Practice →");
    open.type = "button";
    open.setAttribute("data-vsh-view", "practice");
    panel.appendChild(open);
    viewContent.appendChild(panel);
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
    if (window.VSHLearn && typeof window.VSHLearn.render === "function") {
      window.VSHLearn.render(viewContent, { subject: "mathematics" });
    } else {
      addEmptyState(viewContent, "The Learn module is unavailable in this page build.");
    }
    viewContent.appendChild(createIntro(
      "Interactive Mathematics Tools",
      "Use these live tools alongside the syllabus-mapped lessons above."
    ));
    var grid = element("div", "vsh-math-tool-grid");
    var tools = [
      { title: "Graphing Calculator", description: "Plot functions and inspect mathematical and experimental graphs.", url: "projects/graphing-tool.html" },
      { title: "2D Vector Lab", description: "Resolve vectors, inspect components and calculate resultants.", url: "projects/vectors-2d.html" },
      { title: "Vector Diagram Tool", description: "Draw vector diagrams and work with directions and components.", url: "projects/vector-draw.html" },
      { title: "Unit Converter", description: "Convert measurement units used in numerical problem solving.", url: "projects/unit-converter.html" }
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



  function updateSidebarActive(key) {
    if (!sidebar) return;
    sidebar.querySelectorAll("[data-vsh-view]").forEach(function (button) {
      if (button.getAttribute("data-vsh-view") === key) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }

  function setSubjectWorkspaceHeading(subject) {
    var section = document.getElementById("simulations");
    if (!section) return;
    var heading = section.querySelector(".section-head h2");
    var searchLabel = section.querySelector(".catalog-search-label > span:first-child");
    var label = subject === "chemistry" ? "Chemistry" : "Physics";
    if (heading) heading.textContent = label + " Workspace";
    if (searchLabel) searchLabel.textContent = "SEARCH " + label.toUpperCase() + " WORKSPACE";
  }

  function openView(key) {
    if (!key) return;
    if (sidebarIsOpen) {
      closeSidebar(false);
      if (viewIsOpen) setWorkspaceBackgroundInert();
    }
    if (key === "physics" || key === "chemistry" || key === "math") activeWorkspace = key;
    body.setAttribute("data-vsh-workspace", activeWorkspace);
    renderSidebarThemeCatalog();
    updateSidebarActive(key);

    if (viewIsOpen) {
      restoreMovedNodes();
      viewContent.textContent = "";
      lastViewKey = key;
      var titlesReplace = {
        dashboard: "Learning Dashboard",
        physics: "Physics Workspace",
        chemistry: "Chemistry Workspace",
        math: "Mathematics Workspace",
        practice: "JEE PYQ Practice · 2006–2026",
        settings: "Settings",
        profile: "Profile"
      };
      viewTitle.textContent = titlesReplace[key] || "VSH Workspace";
      window.history.replaceState({ vshSubpage: key }, "", window.location.pathname + window.location.search + "#vsh-" + key);
    } else {
      var titles = {
        dashboard: "Learning Dashboard",
        physics: "Physics Workspace",
        chemistry: "Chemistry Workspace",
        math: "Mathematics Workspace",
        practice: "JEE PYQ Practice · 2006–2026",
        settings: "Settings",
        profile: "Profile"
      };
      openViewFrame(key, titles[key] || "VSH Workspace");
    }

    if (key === "dashboard") {
      moveNode(document.getElementById("learning-dashboard"));
    } else if (key === "physics" || key === "chemistry") {
      if (window.VSHLearn && typeof window.VSHLearn.render === "function") {
        window.VSHLearn.render(viewContent, { subject: key });
      } else {
        addEmptyState(viewContent, "The Learn module is unavailable in this page build.");
      }
      moveNode(document.getElementById("simulations"));
      setSubjectWorkspaceHeading(key);
      var subjectButton = document.querySelector('#subject-seg button[data-subject="' + key + '"]');
      if (subjectButton && subjectButton.getAttribute("aria-pressed") !== "true") subjectButton.click();
    } else if (key === "math") {
      renderMathWorkspace();
    } else if (key === "settings") {
      renderUnifiedSettings();
    } else if (key === "practice") {
      if (window.VSHPYQ && typeof window.VSHPYQ.render === "function") window.VSHPYQ.render(viewContent);
      else addEmptyState(viewContent, "The PYQ practice module is unavailable in this page build.");
    } else if (key === "profile") {
      renderLocalProfile();
      renderLocalPYQSummary();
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
    // Profile and Settings are single destinations in the sidebar.
    profileButton = null;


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
    var active = document.getElementById("theme-select");
    var value = active ? active.value : "holographic";
    updateSidebarThemeChoices();
    if (!viewIsOpen || (lastViewKey !== "themes" && lastViewKey !== "settings") || !viewContent) return;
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
    if (sidebarLauncher) sidebarLauncher.addEventListener("click", openSidebar);
    if (sidebarGrip) {
      var gripStartY = null;
      var gripStartHeight = null;
      var gripDidResize = false;
      var suppressGripClick = false;

      sidebarGrip.addEventListener("pointerdown", function (event) {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        gripStartY = event.clientY;
        gripStartHeight = sidebar.getBoundingClientRect().height;
        gripDidResize = false;
        if (sidebarGrip.setPointerCapture) {
          try { sidebarGrip.setPointerCapture(event.pointerId); } catch (error) {}
        }
      });

      sidebarGrip.addEventListener("pointermove", function (event) {
        if (gripStartY === null || gripStartHeight === null) return;
        var delta = gripStartY - event.clientY;
        if (Math.abs(delta) < 4 && !gripDidResize) return;
        gripDidResize = true;
        suppressGripClick = true;

        var viewportHeight = Math.max(1, window.visualViewport ? window.visualViewport.height : window.innerHeight);
        var minHeight = Math.min(260, viewportHeight * 0.38);
        var maxHeight = Math.max(minHeight, viewportHeight - 20);
        var nextHeight = Math.max(minHeight, Math.min(maxHeight, gripStartHeight + delta));

        sidebar.classList.remove("is-expanded");
        sidebar.style.setProperty("--vsh-sidebar-height", (nextHeight / viewportHeight * 100).toFixed(2) + "dvh");
        sidebarGrip.setAttribute("aria-expanded", "false");
        sidebarGrip.setAttribute("aria-label", "Resize or expand navigation panel");
      });

      sidebarGrip.addEventListener("pointerup", function () {
        if (gripStartY === null) return;
        if (gripDidResize) suppressGripClick = true;
        gripStartY = null;
        gripStartHeight = null;
        gripDidResize = false;
      });

      sidebarGrip.addEventListener("pointercancel", function () {
        gripStartY = null;
        gripStartHeight = null;
        gripDidResize = false;
      });

      sidebarGrip.addEventListener("click", function (event) {
        if (suppressGripClick) {
          suppressGripClick = false;
          event.preventDefault();
          return;
        }
        setSidebarExpanded(!sidebar.classList.contains("is-expanded"));
      });
    }
    sidebarBackdrop.addEventListener("click", function () { closeSidebar(); });
    sidebar.addEventListener("click", function (event) {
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
      var themeButton = event.target.closest("[data-vsh-theme-choice]");
      if (themeButton && sidebar.contains(themeButton)) {
        event.preventDefault();
        var themeSelect = document.getElementById("theme-select");
        if (themeSelect) {
          themeSelect.value = themeButton.getAttribute("data-vsh-theme-choice");
          themeSelect.dispatchEvent(new Event("change", { bubbles: true }));
        }
        updateThemeChoices();
        return;
      }
      var viewButton = event.target.closest("[data-vsh-view]");
      if (viewButton) {
        event.preventDefault();
        var route = viewButton.getAttribute("data-vsh-view");
        var now = Date.now();
        if (route === lastSidebarRoute && now - lastSidebarRouteAt < 220) return;
        lastSidebarRoute = route;
        lastSidebarRouteAt = now;
        openView(route);
      }
    });
    document.addEventListener("click", function (event) {
      var launch = event.target.closest("[data-vsh-view]");
      if (!launch || (sidebar && sidebar.contains(launch))) return;
      event.preventDefault();
      openView(launch.getAttribute("data-vsh-view"));
    });
    if (menuSearch) {
      menuSearch.addEventListener("input", function () {
        var query = menuSearch.value.trim().toLowerCase();
        sidebar.querySelectorAll(".vsh-side-group").forEach(function (group) {
          var visible = false;
          group.querySelectorAll(".vsh-side-link, .vsh-side-theme-choice").forEach(function (button) {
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
    // Global slash shortcut: focus the visible VSH search without
    // hijacking normal typing in form fields or editable content.
    document.addEventListener("keydown", function (e) {
      var activeElement = document.activeElement;
      var activeTag = activeElement ? activeElement.tagName.toLowerCase() : "";
      var isTyping = ["input", "textarea", "select", "contenteditable"].includes(activeTag) ||
        !!(activeElement && activeElement.isContentEditable);
      var event = e;
      var slashShortcut = event.key === "/" || event.code === "Slash";

      if (slashShortcut && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();

        var sidebarVisible = !!(sidebar && window.getComputedStyle(sidebar).visibility === "visible");
        sidebarVisible = sidebarVisible || sidebarIsOpen;
        var targetSearch = sidebarVisible
          ? document.querySelector(".vsh-side-search input")
          : document.querySelector("#search");

        if (targetSearch && !targetSearch.disabled) {
          var focusAttempts = 0;
          function focusSearchWhenVisible() {
            var sidebarSearchTarget = !!targetSearch.closest("#vsh-sidebar");
            var sidebarReady = !sidebarSearchTarget || !sidebar ||
              window.getComputedStyle(sidebar).visibility === "visible";
            if (!sidebarReady && focusAttempts < 30) {
              focusAttempts += 1;
              window.requestAnimationFrame(focusSearchWhenVisible);
              return;
            }
            try { targetSearch.focus({ preventScroll: true }); }
            catch (error) { targetSearch.focus(); }
          }
          window.requestAnimationFrame(focusSearchWhenVisible);
        }

        // Prevent another legacy shortcut listener from overriding this target.
        event.stopImmediatePropagation();
      }
    }, true);

    window.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        // V-AI's full-screen intro owns Escape until it hands off to chat.
        // This shell listener is registered before the tutor's dynamically mounted listener.
        if (document.querySelector(".vsh-intro-overlay")) return;
        // Let the desktop keyboard-help dialog consume Escape first.
        var shortcutGuide = document.getElementById("vsh-shortcuts-dialog");
        if (shortcutGuide && shortcutGuide.open) return;
        if (viewIsOpen) { event.preventDefault(); closeView(); }
        else if (sidebarIsOpen) { event.preventDefault(); closeSidebar(); }
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (searchInput) searchInput.focus({ preventScroll: true });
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
    }, true);
    window.addEventListener("resize", function () {
      if (sidebarIsOpen && window.innerWidth > 760) {
        body.style.paddingLeft = "";
      }
    }, { passive: true });
    document.addEventListener("vsh-theme-change", updateThemeChoices);
    document.addEventListener("vsh-subject-change", function () {
      if (searchSuggestions) searchSuggestions.classList.remove("is-open");
      renderSidebarThemeCatalog();
      updateThemeChoices();
      if (lastViewKey === "physics" || lastViewKey === "chemistry") {
        activeWorkspace = body.getAttribute("data-subject") === "chemistry" ? "chemistry" : "physics";
        body.setAttribute("data-vsh-workspace", activeWorkspace);
        setSubjectWorkspaceHeading(activeWorkspace);
      }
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
    body.classList.remove("vsh-shell-pinned");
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
      newExploration: newExploration,
      refreshSavedLabs: renderSavedLabs
    };

    var requestedView = (window.location.hash.match(/^#vsh-(dashboard|settings|practice|profile|physics|chemistry|math)$/i) || [])[1];
    window.setTimeout(function () {
      if (requestedView) openView(requestedView);
    }, 0);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})(window, document);
