/* VSH Topic Navigation — uses the existing catalog and category engine */
(function () {
  "use strict";

  var root = document.getElementById("topic-browser");
  if (!root) return;

  var catalogItems = typeof CATALOG !== "undefined" && Array.isArray(CATALOG) ? CATALOG : [];
  var tabs = Array.prototype.slice.call(root.querySelectorAll("[data-topic-subject]"));
  var panels = Array.prototype.slice.call(root.querySelectorAll("[data-topic-panel]"));
  var topicButtons = Array.prototype.slice.call(root.querySelectorAll("[data-nav-categories], [data-nav-ids]"));
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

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
          (planned ? ", " + planned + " planned" : "") + ". Open this topic.");
      }
    });

    tabs.forEach(function (tab) {
      var subject = tab.getAttribute("data-topic-subject");
      var items = catalogItems.filter(function (item) {
        return subject === "chemistry"
          ? item.category.indexOf("chem-") === 0
          : item.category.indexOf("chem-") !== 0 && item.category !== "math";
      });
      var live = items.filter(function (item) { return item.status === "live"; }).length;
      var count = tab.querySelector("[data-subject-count]");
      if (count) count.textContent = live + " live labs";
    });

    var liveTotal = catalogItems.filter(function (item) { return item.status === "live"; }).length;
    var foot = root.querySelector("[data-topic-total]");
    if (foot) foot.textContent = liveTotal + " live activities in the current catalog";
  }

  function setSubject(subject) {
    tabs.forEach(function (tab) {
      var active = tab.getAttribute("data-topic-subject") === subject;
      tab.setAttribute("aria-pressed", active ? "true" : "false");
    });
    panels.forEach(function (panel) {
      var active = panel.getAttribute("data-topic-panel") === subject;
      panel.hidden = !active;
    });

    var selectorButton = document.querySelector('#subject-seg button[data-subject="' + subject + '"]');
    if (selectorButton && selectorButton.getAttribute("aria-pressed") !== "true") {
      selectorButton.click();
    }
  }

  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      setSubject(tab.getAttribute("data-topic-subject"));
    });
  });

  function activateTopic(button) {
    var subject = button.getAttribute("data-topic-subject") || "physics";
    var selected = catalogItems.filter(function (item) { return matchesTopic(button, item); });
    var selectedIds = selected.map(function (item) { return item.id; });
    var hasPlanned = selected.some(function (item) { return item.status !== "live"; });

    setSubject(subject);

    var search = document.getElementById("search");
    var allFilter = document.querySelector('#filters .filter[data-filter="all"]');
    var comingSoonToggle = document.getElementById("show-soon-toggle");

    if (search) search.value = "";
    if (comingSoonToggle) comingSoonToggle.checked = hasPlanned;
    window.__vshShowSoon = hasPlanned;

    // Reset the old category filter first, then apply the hierarchical topic selection.
    if (allFilter) allFilter.click();
    window.__vshTopicItemIds = selectedIds;

    if (search) search.dispatchEvent(new Event("input", { bubbles: true }));

    var catalog = document.getElementById("simulations");
    if (catalog) {
      catalog.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }
  }

  topicButtons.forEach(function (button) {
    button.addEventListener("click", function () { activateTopic(button); });
  });

  var searchTrigger = document.getElementById("topic-search-trigger");
  if (searchTrigger) {
    searchTrigger.addEventListener("click", function () {
      var catalog = document.getElementById("simulations");
      var search = document.getElementById("search");
      if (catalog) catalog.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      if (search) window.setTimeout(function () { search.focus(); }, reduceMotion ? 0 : 260);
    });
  }

  // "/" focuses catalog search; Ctrl/Cmd + K works from anywhere outside form fields.
  document.addEventListener("keydown", function (event) {
    var target = event.target;
    var typing = target && (target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if (typing || event.altKey) return;
    var key = String(event.key || "").toLowerCase();
    if (key === "/" || ((event.ctrlKey || event.metaKey) && key === "k")) {
      event.preventDefault();
      if (searchTrigger) searchTrigger.click();
    }
  });

  // Reveal the topic groups once they enter the viewport.
  if (!reduceMotion && "IntersectionObserver" in window) {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -24px 0px" });
    root.classList.add("topic-reveal");
    revealObserver.observe(root);
  } else {
    root.classList.add("is-visible");
  }

  updateCounts();
  var savedSubject = "physics";
  try { savedSubject = localStorage.getItem("vsh-subject") || "physics"; } catch (error) {}
  setSubject(savedSubject === "chemistry" ? "chemistry" : "physics");
})();