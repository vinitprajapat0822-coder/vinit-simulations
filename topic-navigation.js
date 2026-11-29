(function () {
  "use strict";

  var root = document.getElementById("chapter-navigation");
  if (!root) return;

  var catalogItems = typeof CATALOG !== "undefined" && Array.isArray(CATALOG) ? CATALOG : [];
  var panels = Array.prototype.slice.call(root.querySelectorAll("[data-topic-panel]"));
  var topicButtons = Array.prototype.slice.call(root.querySelectorAll("[data-nav-categories], [data-nav-ids]"));
  var subjectButtons = Array.prototype.slice.call(document.querySelectorAll("#subject-seg button[data-subject]"));
  var search = document.getElementById("search");
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var resetButton = document.getElementById("topic-reset");
  var searchTrigger = document.getElementById("topic-search-trigger");

  function listFromAttribute(button, name) {
    return (button.getAttribute(name) || "").split(",").map(function (value) {
      return value.trim();
    }).filter(Boolean);
  }

  function matchesTopic(button, item) {
    var categories = listFromAttribute(button, "data-nav-categories");
    var ids = listFromAttribute(button, "data-nav-ids");
    return categories.indexOf(item.category) >= 0 || ids.indexOf(item.id) >= 0;
  }

  function setSubject(subject) {
    panels.forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-topic-panel") !== subject;
    });
    root.setAttribute("data-active-subject", subject);
  }

  function clearSelection() {
    topicButtons.forEach(function (button) {
      button.classList.remove("is-selected");
      button.setAttribute("aria-pressed", "false");
    });
  }

  function updateCounts() {
    topicButtons.forEach(function (button) {
      var matching = catalogItems.filter(function (item) { return matchesTopic(button, item); });
      var live = matching.filter(function (item) { return item.status === "live"; }).length;
      var planned = matching.filter(function (item) { return item.status !== "live"; }).length;
      var count = button.querySelector("[data-topic-count]");
      if (count) {
        count.textContent = live + " live" + (planned ? " · " + planned + " planned" : "");
        count.classList.toggle("is-planned", planned > 0 && live === 0);
      }
      var title = button.querySelector(".topic-link-copy strong");
      if (title) {
        button.setAttribute("aria-label", title.textContent.trim() + ": " + live + " live labs" +
          (planned ? ", " + planned + " planned" : "") + ". Filter the activity catalog.");
      }
      button.setAttribute("aria-pressed", "false");
    });

    updateSubjectStatus(window.VSH_SUBJECT || "physics");
  }

  function updateSubjectStatus(subject) {
    var items = catalogItems.filter(function (item) {
      return subject === "chemistry"
        ? item.category.indexOf("chem-") === 0 || item.category === "chemistry"
        : item.category.indexOf("chem-") !== 0 && item.category !== "chemistry" && item.category !== "math";
    });
    var live = items.filter(function (item) { return item.status === "live"; }).length;
    var planned = items.filter(function (item) { return item.status !== "live"; }).length;
    var status = document.getElementById("chapter-nav-status");
    if (status) status.textContent = (subject === "chemistry" ? "Chemistry" : "Physics") +
      " · " + live + " live labs" + (planned ? " · " + planned + " planned" : "");
  }

  function resetToAll() {
    clearSelection();
    window.__vshTopicItemIds = null;
    window.__vshShowSoon = false;
    var soon = document.getElementById("show-soon-toggle");
    if (soon) soon.checked = false;
    if (search) {
      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
    }
    var allFilter = document.querySelector('#filters .filter[data-filter="all"]');
    if (allFilter) allFilter.click();
  }

  function activateTopic(button) {
    var subject = button.getAttribute("data-topic-subject") || "physics";
    if (window.VSH_SUBJECT !== subject) {
      var subjectButton = document.querySelector('#subject-seg button[data-subject="' + subject + '"]');
      if (subjectButton) subjectButton.click();
    }
    setSubject(subject);

    var selected = catalogItems.filter(function (item) { return matchesTopic(button, item); });
    var selectedIds = selected.map(function (item) { return item.id; });
    var hasPlanned = selected.some(function (item) { return item.status !== "live"; });

    clearSelection();
    button.classList.add("is-selected");
    button.setAttribute("aria-pressed", "true");

    if (search) search.value = "";
    var soon = document.getElementById("show-soon-toggle");
    if (soon) soon.checked = hasPlanned;
    window.__vshShowSoon = hasPlanned;

    var allFilter = document.querySelector('#filters .filter[data-filter="all"]');
    if (allFilter) allFilter.click();
    window.__vshTopicItemIds = selectedIds;
    if (search) search.dispatchEvent(new Event("input", { bubbles: true }));

    var grid = document.getElementById("project-grid");
    if (grid) grid.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  topicButtons.forEach(function (button) {
    button.addEventListener("click", function () { activateTopic(button); });
  });

  if (resetButton) resetButton.addEventListener("click", resetToAll);

  if (searchTrigger) {
    searchTrigger.addEventListener("click", function () {
      if (search) {
        search.focus();
        search.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      }
    });
  }

  document.addEventListener("vsh-subject-change", function (event) {
    var subject = event && event.detail && event.detail.subject === "chemistry" ? "chemistry" : "physics";
    setSubject(subject);
    clearSelection();
    window.__vshTopicItemIds = null;
    window.__vshShowSoon = false;
    updateSubjectStatus(subject);
    var soon = document.getElementById("show-soon-toggle");
    if (soon) soon.checked = false;
  });

  document.addEventListener("keydown", function (event) {
    var target = event.target;
    var typing = target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if (typing || event.altKey) return;
    var key = String(event.key || "").toLowerCase();
    if (key === "/" || ((event.ctrlKey || event.metaKey) && key === "k")) {
      event.preventDefault();
      if (searchTrigger) searchTrigger.click();
    }
  });

  if (!reduceMotion && "IntersectionObserver" in window) {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -18px 0px" });
    root.classList.add("chapter-reveal");
    topicButtons.forEach(function (button, index) {
      button.style.transitionDelay = Math.min(index % 6, 5) * 35 + "ms";
      revealObserver.observe(button);
    });
  } else {
    root.classList.add("is-visible");
  }

  document.addEventListener("pointermove", function (event) {
    if (reduceMotion || event.pointerType === "touch" || window.innerWidth < 760) return;
    var rect = root.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
    root.style.setProperty("--chapter-glow-x", (event.clientX - rect.left) + "px");
    root.style.setProperty("--chapter-glow-y", (event.clientY - rect.top) + "px");
  }, { passive: true });

  document.addEventListener("vsh-theme-change", function () {
    root.classList.add("theme-refresh");
    window.requestAnimationFrame(function () { root.classList.remove("theme-refresh"); });
  });

  var initialSubject = window.VSH_SUBJECT === "chemistry" ? "chemistry" : "physics";
  setSubject(initialSubject);
  updateCounts();
})();
