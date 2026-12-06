(function () {
  "use strict";
  if (typeof CATALOG === "undefined") return;

  var FAV_KEY = "vsh-favorites-v1";
  var RECENT_KEY = "vsh-recent-v1";
  var VISIT_KEY = "vsh-visited-v1";

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  function loadArray(key) {
    var value = loadJSON(key, []);
    if (!Array.isArray(value)) return [];
    if (key === RECENT_KEY) {
      return value.filter(function (entry) {
        return entry && typeof entry === "object" &&
          typeof entry.id === "string" && typeof entry.url === "string";
      });
    }
    return value.filter(function (entry) { return typeof entry === "string"; });
  }

  var favorites = loadArray(FAV_KEY);
  var recent = loadArray(RECENT_KEY);
  var visited = loadArray(VISIT_KEY);

  function isFav(id) {
    return favorites.indexOf(id) >= 0;
  }
  function toggleFav(id) {
    var i = favorites.indexOf(id);
    if (i >= 0) favorites.splice(i, 1);
    else favorites.push(id);
    saveJSON(FAV_KEY, favorites);
    refreshChrome();
    document.dispatchEvent(new CustomEvent("vsh-fav-change"));
  }
  function markVisited(id, title, url) {
    if (visited.indexOf(id) < 0) {
      visited.push(id);
      saveJSON(VISIT_KEY, visited);
    }
    recent = recent.filter(function (r) {
      return r.id !== id;
    });
    recent.unshift({ id: id, title: title, url: url, t: Date.now() });
    recent = recent.slice(0, 8);
    saveJSON(RECENT_KEY, recent);
    refreshChrome();
  }

  function subjectOf(item) {
    var c = String((item && item.category) || "").toLowerCase();
    if (c.indexOf("chem-") === 0 || c === "chemistry" || c === "organic" || c === "general-organic") return "chemistry";
    if (c === "math" || c === "mathematics") return "math";
    return "physics";
  }  function currentSubject() {
    try { return window.VSH_SUBJECT || localStorage.getItem("vsh-subject") || "physics"; }
    catch (e) { return "physics"; }
  }
  function liveLabs() {
    var sub = currentSubject();
    return CATALOG.filter(function (x) {
      return x.status === "live" && x.url && subjectOf(x) === sub;
    });
  }

  function ensureToolbar() {
    if (document.getElementById("hub-features-bar")) return;
    var host =
      document.getElementById("bento-live") ||
      document.getElementById("project-grid");
    if (!host || !host.parentNode) return;
    var bar = document.createElement("div");
    bar.id = "hub-features-bar";
    bar.className = "hub-features-bar";
    bar.innerHTML =
      '<div class="hf-left">' +
      '<button type="button" id="hf-random" class="hf-btn primary"><span class="vsh-icon-slot" data-vsh-icon="shuffle" aria-hidden="true"></span><span>Random live lab</span></button>' +
      '<button type="button" id="hf-favs" class="hf-btn"><span class="vsh-icon-slot" data-vsh-icon="heart" aria-hidden="true"></span><span>Favorites</span></button>' +
      '<button type="button" id="hf-recent" class="hf-btn"><span class="vsh-icon-slot" data-vsh-icon="clock" aria-hidden="true"></span><span>Recent</span></button>' +
      "</div>" +
      '<div class="hf-right">' +
      '<span class="hf-pill" id="hf-progress">Progress —</span>' +
      '<span class="hf-pill" id="hf-fav-count"><span class="vsh-icon-slot" data-vsh-icon="star" aria-hidden="true"></span><span class="hf-fav-count-value" id="hf-fav-count-value">0</span></span>' +
      "</div>" +
      '<div id="hf-panel" class="hf-panel" hidden></div>';
    host.parentNode.insertBefore(bar, host);
    document.getElementById("hf-random").addEventListener("click", function () {
      var labs = liveLabs();
      if (!labs.length) return;
      var pick = labs[Math.floor(Math.random() * labs.length)];
      markVisited(pick.id, pick.title, pick.url);
      location.href = pick.url;
    });
    document.getElementById("hf-favs").addEventListener("click", function () {
      showList(
        "Favorites",
        favorites
          .map(function (id) {
            return CATALOG.find(function (x) {
              return x.id === id;
            });
          })
          .filter(Boolean)
      );
    });
    document.getElementById("hf-recent").addEventListener("click", function () {
      showList(
        "Recently opened",
        recent
          .map(function (r) {
            return (
              CATALOG.find(function (x) {
                return x.id === r.id;
              }) || r
            );
          })
          .filter(function (x) {
            return x && (x.url || x.title);
          })
      );
    });
  }

  function showList(title, items) {
    var panel = document.getElementById("hf-panel");
    if (!panel) return;
    if (!items.length) {
      panel.hidden = false;
      panel.innerHTML =
        "<strong>" +
        title +
        "</strong><p class='hf-empty'>Nothing here yet. Open labs or star them.</p>";
      return;
    }
    panel.hidden = false;
    panel.innerHTML =
      "<div class='hf-panel-top'><strong>" +
      title +
      '</strong><button type="button" id="hf-close"><span class="vsh-icon-slot" data-vsh-icon="close" aria-hidden="true"></span><span>Close</span></button></div><div class="hf-list">' +
      items
        .map(function (x) {
          var url = x.url || "#";
          var t = x.title || x.id;
          return (
            '<a class="hf-item" href="' +
            url +
            '" data-lab-id="' +
            (x.id || "") +
            '">' +
            (x.icon ? x.icon + " " : "") +
            t +
            "</a>"
          );
        })
        .join("") +
      "</div>";
    var c = document.getElementById("hf-close");
    if (c)
      c.onclick = function () {
        panel.hidden = true;
      };
  }

  function refreshChrome() {
    var labs = liveLabs();
    var live = labs.length;
    var liveIds = new Set(labs.map(function (item) { return item.id; }));
    var visitedCount = new Set(visited.filter(function (id) { return liveIds.has(id); })).size;
    var prog = document.getElementById("hf-progress");
    var fc = document.getElementById("hf-fav-count");
    if (prog) prog.textContent = "Progress " + visitedCount + " / " + live + " live";
    var favValue = document.getElementById("hf-fav-count-value");
    if (favValue) favValue.textContent = String(favorites.length);
    else if (fc) fc.textContent = String(favorites.length);
    document.querySelectorAll(".fav-btn[data-lab-id]").forEach(function (button) {
      var active = isFav(button.getAttribute("data-lab-id"));
      button.classList.toggle("on", active);
      button.setAttribute("aria-label", active ? "Remove from favorites" : "Add to favorites");
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.title = active ? "Remove from favorites" : "Add to favorites";
    });
    var statLive = document.getElementById("stat-live");
    var allLiveCount = CATALOG.filter(function (item) {
      return item && item.status === "live" && !!item.url;
    }).length;
    if (statLive) statLive.textContent = String(allLiveCount);
  }

  function enhanceCards() {
    var grid = document.getElementById("project-grid");
    if (!grid) return;
    grid.querySelectorAll(".card").forEach(function (card) {
      var link = card.querySelector("a.card-link[href]");
      if (!link) return;
      var href = link.getAttribute("href") || "";
      var item = CATALOG.find(function (x) {
        return x.url === href || (x.url && href.indexOf(x.url) >= 0);
      });
      if (!item) return;
      if (card.querySelector("[data-vsh-save-lab]")) {
        if (!link.__vshVisitTracker) {
          link.__vshVisitTracker = true;
          link.addEventListener("click", function () {
            markVisited(item.id, item.title, item.url);
          });
        }
        return;
      }
      if (card.querySelector(".fav-btn")) return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fav-btn" + (isFav(item.id) ? " on" : "");
      btn.setAttribute("data-lab-id", item.id);
      btn.type = "button";
      btn.setAttribute("aria-label", isFav(item.id) ? "Remove from favorites" : "Add to favorites");
      btn.setAttribute("aria-pressed", isFav(item.id) ? "true" : "false");
      btn.title = isFav(item.id) ? "Remove from favorites" : "Add to favorites";
      btn.innerHTML = '<span class="vsh-icon-slot" data-vsh-icon="star" aria-hidden="true"></span>';
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggleFav(item.id);
        var active = isFav(item.id);
        btn.setAttribute("aria-label", active ? "Remove from favorites" : "Add to favorites");
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        btn.title = active ? "Remove from favorites" : "Add to favorites";
        btn.classList.toggle("on", active);
      });
      var top = card.querySelector(".card-top");
      if (top) top.appendChild(btn);
      else card.insertBefore(btn, card.firstChild);
      link.addEventListener("click", function () {
        markVisited(item.id, item.title, item.url);
      });
    });
  }

  // Track visits from bento too
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (href.indexOf("projects/") < 0) return;
    var item = CATALOG.find(function (x) {
      return x.url && href.indexOf(x.url) >= 0;
    });
    if (item) markVisited(item.id, item.title, item.url);
  });

  function boot() {
    ensureToolbar();
    refreshChrome();
    enhanceCards();
  }

  // Observe catalog re-renders
  var grid = document.getElementById("project-grid");
  if (grid && window.MutationObserver) {
    new MutationObserver(function () {
      enhanceCards();
    }).observe(grid, { childList: true });
  }
  document.addEventListener("vsh-fav-change", refreshChrome);
  window.addEventListener("storage", function (event) {
    if (event.key && [FAV_KEY, RECENT_KEY, VISIT_KEY].indexOf(event.key) < 0) return;
    favorites = loadArray(FAV_KEY);
    recent = loadArray(RECENT_KEY);
    visited = loadArray(VISIT_KEY);
    refreshChrome();
    enhanceCards();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
  // late catalog paint
  setTimeout(boot, 300);
  setTimeout(boot, 1000);
})();
