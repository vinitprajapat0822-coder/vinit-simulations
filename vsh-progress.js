/* Vinit Simulation Hub — mastery ring, daily streak and explicit lab completion. */
(function () {
  "use strict";

  var COMPLETED_KEY = "vsh-mastery-completed-v1";
  var STREAK_KEY = "vsh-daily-streak-v1";
  var BADGES_KEY = "vsh-mastery-badges-v1";
  var grid = document.getElementById("project-grid");
  var progressStat = document.getElementById("stat-progress");

  function normalizePath(value) {
    try {
      var url = new URL(value, window.location.href);
      if (url.origin !== window.location.origin) return "";
      return url.pathname.replace(/\/+$/, "") || "/";
    } catch (error) { return ""; }
  }

  function readArray(key) {
    try {
      var parsed = JSON.parse(window.localStorage.getItem(key) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) { return []; }
  }

  function todayKey(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  function updateDailyStreak() {
    var now = new Date();
    var today = todayKey(now);
    var saved = { lastVisit: "", streak: 0, totalDays: 0 };
    try {
      var parsed = JSON.parse(window.localStorage.getItem(STREAK_KEY) || "{}");
      if (parsed && typeof parsed === "object") saved = Object.assign(saved, parsed);
    } catch (error) {}
    if (saved.lastVisit !== today) {
      var yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      saved.streak = saved.lastVisit === todayKey(yesterday) ? Math.max(1, Number(saved.streak) || 0) + 1 : 1;
      saved.totalDays = Math.max(0, Number(saved.totalDays) || 0) + 1;
      saved.lastVisit = today;
      try { window.localStorage.setItem(STREAK_KEY, JSON.stringify(saved)); } catch (error) {}
    }
    return saved;
  }

  var catalogItems = typeof CATALOG !== "undefined" && Array.isArray(CATALOG) ? CATALOG : [];
  var livePaths = new Set();
  catalogItems.forEach(function (item) {
    if (item && item.status === "live" && item.url) {
      var path = normalizePath(item.url);
      if (path) livePaths.add(path);
    }
  });

  function getCompleted() {
    var completed = new Set();
    readArray(COMPLETED_KEY).forEach(function (value) {
      var path = normalizePath(value);
      if (path && livePaths.has(path)) completed.add(path);
    });
    return completed;
  }

  function applyProgress() {
    var completed = getCompleted();
    var total = livePaths.size;
    var count = completed.size;
    if (progressStat) progressStat.textContent = count + " / " + total;

    if (grid) {
      grid.querySelectorAll(".card").forEach(function (card) {
        var link = card.querySelector(".card-link[href]");
        var heading = card.querySelector("h3");
        if (!link || !heading) return;
        var path = normalizePath(link.href);
        var badge = heading.querySelector(".vsh-completed-badge");
        if (completed.has(path) && !badge) {
          badge = document.createElement("span");
          badge.className = "vsh-completed-badge";
          badge.textContent = "✓ Completed";
          badge.setAttribute("aria-label", "Simulation marked complete");
          heading.appendChild(badge);
        } else if (!completed.has(path) && badge) {
          badge.remove();
        }
      });
    }

    // Keep the existing streak and milestone storage, but render mastery only
    // inside the dedicated Learning Dashboard to avoid a duplicate Hero widget.
    updateDailyStreak();
    var milestones = [
      { at: 1, label: "First Lab" },
      { at: 5, label: "Explorer" },
      { at: 10, label: "Focused Learner" },
      { at: 25, label: "Lab Specialist" },
      { at: 50, label: "Physics Master" },
      { at: 100, label: "Hub Legend" }
    ];
    var earned = milestones.filter(function (milestone) { return count >= milestone.at; }).slice(-3);
    try {
      window.localStorage.setItem(BADGES_KEY, JSON.stringify(earned.map(function (milestone) { return milestone.label; })));
    } catch (error) {}
  }

  var style = document.createElement("style");
  style.textContent = ".vsh-completed-badge{display:inline-flex;align-items:center;vertical-align:middle;margin:6px 0 0 8px;padding:3px 8px;border:1px solid rgba(124,240,189,.42);border-radius:999px;background:rgba(124,240,189,.10);color:#7cf0bd;font-size:10px;font-weight:800;letter-spacing:.02em;white-space:nowrap}";
  document.head.appendChild(style);

  window.addEventListener("storage", function (event) {
    if (!event.key || event.key === COMPLETED_KEY || event.key === STREAK_KEY) applyProgress();
  });

  if (grid && typeof MutationObserver === "function") {
    var observer = new MutationObserver(applyProgress);
    observer.observe(grid, { childList: true, subtree: true });
  }

  applyProgress();
})();
