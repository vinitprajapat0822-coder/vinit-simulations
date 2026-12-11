/* VSH JEE Main PYQ Practice — vanilla JS, responsive, local progress. */
(function (global, document) {
  "use strict";
  var REMOTE_BANK = [];
  var REMOTE_BANK_READY = false;
  var REMOTE_LOADS = Object.create(null);
  function allQuestionRecords() {
    return REMOTE_BANK_READY ? REMOTE_BANK : [];
  }
  var STATS_KEY = "vsh-pyq-practiced-v1";
  var BOOKMARK_KEY = "vsh-pyq-bookmarks-v1";

  function readStats() {
    try {
      var value = JSON.parse(global.localStorage.getItem(STATS_KEY) || "{}");
      return value && typeof value === "object" ? value : {};
    } catch (error) { return {}; }
  }
  function readBookmarks() {
    try {
      var value = JSON.parse(global.localStorage.getItem(BOOKMARK_KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (error) { return []; }
  }
  function saveBookmarks(value) {
    try { global.localStorage.setItem(BOOKMARK_KEY, JSON.stringify(value)); } catch (error) {}
  }
  function saveStats(value) {
    try { global.localStorage.setItem(STATS_KEY, JSON.stringify(value)); } catch (error) {}
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function escapePyqHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }
  function formatPyqText(rawText) {
    var text = String(rawText == null ? "" : rawText);
    text = text.replace(/\\\[/g, "").replace(/\\\]/g, "").replace(/\\\(/g, "").replace(/\\\)/g, "")
      .replace(/\\(?:displaystyle|left|right|,|;|!|quad|qquad)\b/g, " ")
      .replace(/\\(?:text|mathrm|mathbf|operatorname)\s*\{([^{}]*)\}/g, "$1")
      .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1)/($2)")
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, "√($1)")
      .replace(/\\(?:cdot|cdotp)\b/g, "·").replace(/\\times\b/g, "×").replace(/\\div\b/g, "÷")
      .replace(/\\rightarrow\b|\\to\b/g, "→").replace(/\\leftarrow\b/g, "←").replace(/\\Rightarrow\b/g, "⇒")
      .replace(/\\leq?\b/g, "≤").replace(/\\geq?\b/g, "≥").replace(/\\neq\b|\\ne\b/g, "≠")
      .replace(/\\approx\b/g, "≈").replace(/\\pm\b/g, "±").replace(/\\infty\b/g, "∞")
      .replace(/\\degree\b|\\circ\b/g, "°").replace(/\\parallel\b/g, "∥").replace(/\\perp\b/g, "⊥")
      .replace(/\\sum\b/g, "Σ").replace(/\\int\b/g, "∫")
      .replace(/\\pi\b/g, "π").replace(/\\theta\b/g, "θ").replace(/\\alpha\b/g, "α")
      .replace(/\\beta\b/g, "β").replace(/\\gamma\b/g, "γ").replace(/\\omega\b/g, "ω")
      .replace(/\\mu\b/g, "μ").replace(/\\lambda\b/g, "λ").replace(/\\Delta\b/g, "Δ")
      .replace(/\\phi\b/g, "φ").replace(/\\epsilon\b/g, "ε").replace(/\\sigma\b/g, "σ")
      .replace(/\\[,;!]/g, " ");
    text = text.replace(/\$\$([\s\S]*?)\$\$/g, "$1").replace(/\$([^\n$]+)\$/g, "$1");
    text = escapePyqHtml(text);
    return text.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>").replace(/\^([A-Za-z0-9+-])/g, "<sup>$1</sup>")
      .replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>").replace(/_([A-Za-z0-9])/g, "<sub>$1</sub>")
      .replace(/\r?\n/g, "<br>");
  }
  function normalizePyqSearch(value) {
    var text = String(value == null ? "" : value).toLocaleLowerCase();
    var supers = {"⁰":"0","¹":"1","²":"2","³":"3","⁴":"4","⁵":"5","⁶":"6","⁷":"7","⁸":"8","⁹":"9","⁻":"-","⁺":"+"};
    text = text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g, function (c) { return supers[c] || c; });
    return text.replace(/\$\$?/g, "").replace(/\\[()[\]]/g, "")
      .replace(/\\(?:times|cdot)/g, " ").replace(/\\(pi|theta|alpha|beta|gamma|omega|mu|lambda)\b/g, "$1")
      .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1 $2").replace(/\\sqrt\s*\{([^{}]*)\}/g, "$1")
      .replace(/\^{?([A-Za-z0-9+-]+)}?/g, "$1").replace(/_{?([A-Za-z0-9]+)}?/g, "$1")
      .replace(/π/g,"pi").replace(/θ/g,"theta").replace(/α/g,"alpha").replace(/β/g,"beta")
      .replace(/γ/g,"gamma").replace(/ω/g,"omega").replace(/μ/g,"mu").replace(/λ/g,"lambda")
      .replace(/×/g," ").replace(/≤/g," le ").replace(/≥/g," ge ")
      .replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ");
  }

  function appendSolutionToggle(target,rawText) {
    var source = String(rawText == null ? "" : rawText).trim();
    if (!source) return null;
    var details = el("details","vsh-pyq-solution");
    details.appendChild(el("summary","","View solution / explanation"));
    var content = el("p","vsh-pyq-solution-content");
    content.innerHTML = formatPyqText(source);
    details.appendChild(content);
    target.appendChild(details);
    return details;
  }

  function makeSelect(label, id, rows) {
    var wrap = el("label", "vsh-pyq-field");
    wrap.appendChild(el("span", "", label));
    var select = el("select");
    select.id = id;
    rows.forEach(function (row) {
      var option = document.createElement("option");
      option.value = row.value;
      option.textContent = row.label;
      select.appendChild(option);
    });
    wrap.appendChild(select);
    return wrap;
  }
  function shuffle(source) {
    var values = source.slice();
    for (var i = values.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = values[i]; values[i] = values[j]; values[j] = temp;
    }
    return values;
  }
  function filteredBank(subject) {
    return allQuestionRecords().filter(function (question) { return subject === "all" || question.subject === subject; });
  }
  function chaptersFor(subject) {
    return Array.from(new Set(filteredBank(subject).map(function (question) { return question.chapter; }))).sort();
  }
  function numericMatch(value, question) {
    var actual = Number(String(value).replace(/,/g, "").trim());
    var expected = Number(question.answer);
    if (!Number.isFinite(actual) || !Number.isFinite(expected)) return false;
    var tolerance = Number(question.tolerance || Math.max(0.001, Math.abs(expected) * 0.001));
    return Math.abs(actual - expected) <= tolerance;
  }
  function render(root) {
    if (!root) return;
    root.textContent = "";
    root.appendChild(build());
    document.dispatchEvent(new Event("vsh-pyq-rendered"));
  }
  function build() {
    var state = {
      mode: "practice", seen: {}, queue: [], queueIndex: 0,
      practiceHistory: [], practiceIndex: -1,
      answered: new Set(), results: {}, correct: 0, current: null,
      testTimer: null, testEndsAt: null, customTestTitle: null,
      mockSessionId: null, finishing: false, testPool: null
    };
    var wrapper = el("section", "vsh-pyq vsh-pyq-workspace");
    wrapper.id = "vsh-pyq-root";
    var savedStats = readStats();
    var header = el("header", "vsh-pyq-header");
    var heading = el("div", "vsh-pyq-heading");
    heading.appendChild(el("span", "vsh-pyq-kicker", "VSH WORKSPACE · JEE PYQ PRACTICE · 2006–2026"));
    heading.appendChild(el("h2", "", "JEE PYQ Practice"));
    heading.appendChild(el("p", "", "A focused practice desk powered by the published Supabase question bank."));
    header.appendChild(heading);
    var metrics = el("div", "vsh-pyq-header-metrics");
    var count = el("div", "vsh-pyq-count");
    count.appendChild(el("strong", "vsh-pyq-total", String(Number(savedStats.total || 0))));
    count.appendChild(el("span", "", "attempted"));
    metrics.appendChild(count);
    var liveCountBadge = el("div", "vsh-pyq-count vsh-pyq-live-count");
    var liveCountValue = el("strong", "vsh-pyq-live-total", "—");
    var liveCountLabel = el("span", "", "loading live bank");
    liveCountBadge.appendChild(liveCountValue);
    liveCountBadge.appendChild(liveCountLabel);
    metrics.appendChild(liveCountBadge);
    header.appendChild(metrics);
    wrapper.appendChild(header);
    var toast = el("div", "vsh-pyq-toast");
    toast.hidden = true;
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    wrapper.appendChild(toast);
    var toastTimer = null;
    function notifyToast(message, tone) {
      toast.textContent = String(message || "");
      toast.className = "vsh-pyq-toast" + (tone ? " is-" + tone : "");
      toast.hidden = !toast.textContent;
      if (toastTimer) global.clearTimeout(toastTimer);
      if (!toast.hidden) toastTimer = global.setTimeout(function () { toast.hidden = true; toastTimer = null; }, 2600);
    }
    var tabNav = el("div", "vsh-pyq-tabs");
    tabNav.setAttribute("role", "tablist");
    tabNav.setAttribute("aria-label", "PYQ workspace views");
    function makeTab(key, label, selected) {
      var button = el("button", "vsh-pyq-tab", label);
      button.type = "button";
      button.id = "vsh-pyq-tab-" + key;
      button.dataset.tab = key;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", "vsh-pyq-panel-" + key);
      button.setAttribute("aria-selected", selected ? "true" : "false");
      button.tabIndex = selected ? 0 : -1;
      tabNav.appendChild(button);
      return button;
    }
    var practiceTab = makeTab("practice", "Practice", true);
    var testTab = makeTab("test", "Custom Test", false);
    var progressTab = makeTab("progress", "Progress & Archive", false);
    var practicePanel = el("section", "vsh-pyq-panel vsh-pyq-panel-practice");
    practicePanel.id = "vsh-pyq-panel-practice";
    practicePanel.setAttribute("role", "tabpanel");
    practicePanel.setAttribute("aria-labelledby", practiceTab.id);
    var testPanel = el("section", "vsh-pyq-panel vsh-pyq-panel-test");
    testPanel.id = "vsh-pyq-panel-test";
    testPanel.setAttribute("role", "tabpanel");
    testPanel.setAttribute("aria-labelledby", testTab.id);
    testPanel.hidden = true;
    var progressPanel = el("section", "vsh-pyq-panel vsh-pyq-panel-progress");
    progressPanel.id = "vsh-pyq-panel-progress";
    progressPanel.setAttribute("role", "tabpanel");
    progressPanel.setAttribute("aria-labelledby", progressTab.id);
    progressPanel.hidden = true;
    var testRunSlot = el("div", "vsh-pyq-test-run");
    testRunSlot.hidden = true;
    wrapper.appendChild(tabNav);
    wrapper.appendChild(practicePanel);
    wrapper.appendChild(testPanel);
    wrapper.appendChild(progressPanel);
    function activateTab(key) {
      var map = {practice:practiceTab,test:testTab,progress:progressTab};
      Object.keys(map).forEach(function(name) {
        var active = name === key;
        map[name].setAttribute("aria-selected", active ? "true" : "false");
        if (key === "practice" && state.mode !== "practice") selectMode("practice");
        map[name].tabIndex = active ? 0 : -1;
        map[name].classList.toggle("is-active", active);
        var panel = name === "practice" ? practicePanel : (name === "test" ? testPanel : progressPanel);
        panel.hidden = !active;
      });
    }
    [practiceTab,testTab,progressTab].forEach(function(button,index,buttons) {
      button.addEventListener("click",function(){activateTab(button.dataset.tab);});
      button.addEventListener("keydown",function(event) {
        if(event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        var nextIndex = (index + (event.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length;
        buttons[nextIndex].focus();
        activateTab(buttons[nextIndex].dataset.tab);
      });
    });
    var remoteLoadState = "loading";

    var overview = el("section", "vsh-pyq-overview");
    overview.setAttribute("aria-label", "PYQ practice progress summary");
    var availableCard = el("article", "vsh-pyq-overview-card");
    var loadedCountValue = el("strong", "vsh-pyq-loaded-count", String(allQuestionRecords().length));
    availableCard.appendChild(loadedCountValue);
    availableCard.appendChild(el("span", "", "Loaded questions"));
    var attemptedCard = el("article", "vsh-pyq-overview-card");
    var attemptedValue = el("strong", "", String(Number(savedStats.total || 0)));
    attemptedCard.appendChild(attemptedValue);
    attemptedCard.appendChild(el("span", "", "Solved on this device"));
    var accuracyCard = el("article", "vsh-pyq-overview-card");
    var accuracyValue = el("strong", "", (Number(savedStats.total || 0) ? Math.round((Number(savedStats.correct || 0) / Number(savedStats.total || 1)) * 100) : 0) + "%");
    accuracyCard.appendChild(accuracyValue);
    accuracyCard.appendChild(el("span", "", "Local accuracy"));
    var bookmarkCard = el("article", "vsh-pyq-overview-card");
    var bookmarkValue = el("strong", "", String(readBookmarks().length));
    bookmarkCard.appendChild(bookmarkValue);
    bookmarkCard.appendChild(el("span", "", "Saved questions"));
    overview.appendChild(availableCard);
    overview.appendChild(attemptedCard);
    overview.appendChild(accuracyCard);
    overview.appendChild(bookmarkCard);
    progressPanel.appendChild(overview);

    function localDateKey(date) {
      var d = date || new Date();
      return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
    }
    function buildProgressDashboard(stats) {
      var section = el("section", "vsh-pyq-dashboard");
      section.appendChild(el("h3", "", "Your JEE progress"));
      section.appendChild(el("p", "vsh-pyq-dashboard-note", "Progress on this device · based on questions currently loaded in this VSH build, not the full 2006–2026 archive."));
      var attempts = Array.isArray(stats.attempts) ? stats.attempts : [];
      var allRows = allQuestionRecords();
      var today = localDateKey(new Date());
      var dayCounts = {};
      var subjectIds = {Physics:{},Chemistry:{},Mathematics:{}};
      attempts.forEach(function (attempt) {
        if (!attempt || !attempt.at) return;
        var dateKey = localDateKey(new Date(attempt.at));
        dayCounts[dateKey] = (dayCounts[dateKey] || 0) + 1;
        if (subjectIds[attempt.subject]) subjectIds[attempt.subject][attempt.questionId] = true;
      });
      var todayCount = dayCounts[today] || 0;
      var goal = 30;
      var days = [];
      var current = new Date();
      var mondayOffset = (current.getDay() + 6) % 7;
      current.setDate(current.getDate() - mondayOffset);
      current.setHours(0,0,0,0);
      var weekCount = 0;
      for (var i=0;i<7;i++) {
        var d = new Date(current);
        d.setDate(current.getDate()+i);
        var key = localDateKey(d);
        var countForDay = dayCounts[key] || 0;
        weekCount += countForDay;
        days.push({label:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i],date:key,count:countForDay});
      }
      var dateSet = Object.keys(dayCounts).filter(function (key) { return dayCounts[key] > 0; }).sort().reverse();
      var streak = 0;
      var cursor = new Date();
      cursor.setHours(0,0,0,0);
      if (!dayCounts[today]) cursor.setDate(cursor.getDate()-1);
      while (dateSet.indexOf(localDateKey(cursor)) >= 0) {
        streak++;
        cursor.setDate(cursor.getDate()-1);
      }
      var daily = el("div", "vsh-pyq-daily-goal");
      var dailyTop = el("div", "vsh-pyq-dashboard-row");
      dailyTop.appendChild(el("strong", "", "Daily goal"));
      dailyTop.appendChild(el("span", "", todayCount + " / " + goal + " questions"));
      daily.appendChild(dailyTop);
      var track = el("div", "vsh-pyq-progress-track");
      var fill = el("span", "vsh-pyq-progress-fill");
      fill.style.width = Math.min(100,todayCount/goal*100) + "%";
      track.appendChild(fill);
      daily.appendChild(track);
      daily.appendChild(el("small", "", Math.max(0,goal-todayCount) + " questions left to reach today's goal"));
      section.appendChild(daily);

      var subjects = el("div", "vsh-pyq-subject-progress");
      ["Physics","Chemistry","Mathematics"].forEach(function (name) {
        var available = allRows.filter(function(q){return q.subject===name;}).length;
        var complete = Object.keys(subjectIds[name]).length;
        var percent = available ? Math.min(100,Math.round(complete/available*100)) : 0;
        var row = el("div", "vsh-pyq-subject-progress-row");
        var labels = el("div", "vsh-pyq-dashboard-row");
        labels.appendChild(el("strong", "", name));
        labels.appendChild(el("span", "", complete + " / " + available + " loaded questions attempted"));
        var barTrack = el("div", "vsh-pyq-progress-track");
        var barFill = el("span", "vsh-pyq-progress-fill");
        barFill.style.width = percent + "%";
        barTrack.appendChild(barFill);
        row.appendChild(labels);
        row.appendChild(barTrack);
        subjects.appendChild(row);
      });
      section.appendChild(subjects);

      var week = el("div", "vsh-pyq-week");
      var weekHeader = el("div", "vsh-pyq-dashboard-row");
      weekHeader.appendChild(el("strong", "", "Study streak"));
      weekHeader.appendChild(el("span", "", streak + " day" + (streak===1?"":"s") + " · " + weekCount + " this week"));
      week.appendChild(weekHeader);
      var daysRow = el("div", "vsh-pyq-week-days");
      days.forEach(function (day) {
        var dayNode = el("div", "vsh-pyq-week-day" + (day.count ? " is-active" : ""));
        dayNode.appendChild(el("strong", "", day.label));
        dayNode.appendChild(el("span", "", day.count ? String(day.count) : "·"));
        daysRow.appendChild(dayNode);
      });
      week.appendChild(daysRow);
      section.appendChild(week);
      return section;
    }
    var dashboard = buildProgressDashboard(savedStats);
    progressPanel.appendChild(dashboard);

    var coverageNotice = el("div", "vsh-pyq-coverage-notice");
    coverageNotice.appendChild(el("strong", "", "Published JEE PYQ bank"));
    var coverageDetail = el("p", "vsh-pyq-coverage-detail", "Connecting to the published JEE question bank. Answer keys remain server-side and are checked when you submit.");
    coverageNotice.appendChild(coverageDetail);
    global.fetch("./data/jee-main/pyq/imported/jee-main-2026-04-02-shift-1-id-key-register.json")
      .then(function (response) { if (!response.ok) throw new Error("Question identity index unavailable."); return response.json(); })
      .then(function (data) {
        var stats = data.extraction || {};
        coverageDetail.textContent =
          "Official NTA 2 Apr 2026 Shift 1: " + stats.questionIdsIndexed +
          " question IDs indexed and " + stats.finalKeyEntriesMapped +
          " final-key entries mapped; complete question text/options imported: " +
          stats.questionTextImported + "/75. Remaining source-PDF-only questions: " + stats.remainingQuestionContent + "; these are not playable imported questions.";
      })
      .catch(function () {
        coverageDetail.textContent = "Historical source links are available, but this device could not load the additional 2026 question-ID/key index.";
      });
    var offlineState = el("span", "vsh-pyq-offline-state", "Offline cache: preparing on first visit");
    offlineState.id = "vsh-pyq-offline-state";
    offlineState.setAttribute("role", "status");
    offlineState.setAttribute("aria-live", "polite");
    coverageNotice.appendChild(offlineState);
    progressPanel.appendChild(coverageNotice);

    var controls = el("div", "vsh-pyq-controls");
    controls.appendChild(makeSelect("Exam", "vsh-pyq-exam", [
      {value:"all",label:"All exam tracks"},
      {value:"jee-main",label:"JEE Main"},
      {value:"jee-advanced",label:"JEE Advanced"},
      {value:"aieee",label:"AIEEE"},
      {value:"iit-jee",label:"IIT-JEE"}
    ]));
    var yearRows = [{value:"all",label:"All years"}];
    for (var archiveYear = 2026; archiveYear >= 2006; archiveYear--) yearRows.push({value:String(archiveYear),label:String(archiveYear)});
    controls.appendChild(makeSelect("Year", "vsh-pyq-year", yearRows));
    controls.appendChild(makeSelect("Subject", "vsh-pyq-subject", [
      {value:"all",label:"All subjects"},
      {value:"Physics",label:"Physics"},
      {value:"Chemistry",label:"Chemistry"},
      {value:"Mathematics",label:"Mathematics"}
    ]));
    controls.appendChild(makeSelect("Chapter", "vsh-pyq-chapter", []));
    controls.appendChild(makeSelect("Topic", "vsh-pyq-topic", [{value:"all",label:"All mapped topics"}]));
    controls.appendChild(makeSelect("Subtopic", "vsh-pyq-subtopic", [{value:"all",label:"All mapped subtopics"}]));
    controls.appendChild(makeSelect("Paper", "vsh-pyq-paper", [{value:"all",label:"All papers"}]));
    controls.appendChild(makeSelect("Session", "vsh-pyq-session", [{value:"all",label:"All sessions"}]));
    controls.appendChild(makeSelect("Shift", "vsh-pyq-shift", [{value:"all",label:"All shifts"}]));
    controls.appendChild(makeSelect("Format", "vsh-pyq-format", [
      {value:"all",label:"All formats"},
      {value:"mcq",label:"MCQ"},
      {value:"numeric",label:"Numerical"}
    ]));
    controls.appendChild(makeSelect("Difficulty", "vsh-pyq-difficulty", [
      {value:"all",label:"All difficulties"},
      {value:"Easy",label:"Easy"},
      {value:"Medium",label:"Medium"},
      {value:"Hard",label:"Hard"},
      {value:"Multi-conceptual",label:"Multi-conceptual"}
    ]));

    var exam = controls.querySelector("#vsh-pyq-exam");
    var year = controls.querySelector("#vsh-pyq-year");
    var subject = controls.querySelector("#vsh-pyq-subject");
    var chapter = controls.querySelector("#vsh-pyq-chapter");
    var topic = controls.querySelector("#vsh-pyq-topic");
    var subtopic = controls.querySelector("#vsh-pyq-subtopic");
    var paper = controls.querySelector("#vsh-pyq-paper");
    var session = controls.querySelector("#vsh-pyq-session");
    var shift = controls.querySelector("#vsh-pyq-shift");
    var format = controls.querySelector("#vsh-pyq-format");
    var difficulty = controls.querySelector("#vsh-pyq-difficulty");
    var filterPanel = el("section", "vsh-pyq-filter-panel");
    var filterGrid = el("div", "vsh-pyq-filter-grid");
    filterGrid.appendChild(subject.parentNode);
    filterGrid.appendChild(year.parentNode);
    filterGrid.appendChild(chapter.parentNode);
    filterGrid.appendChild(exam.parentNode);
    filterGrid.appendChild(format.parentNode);
    var searchField = el("label", "vsh-pyq-field vsh-pyq-search-field");
    searchField.appendChild(el("span", "", "Search questions"));
    var searchInput = el("input", "vsh-pyq-search");
    searchInput.type = "search";
    searchInput.id = "vsh-pyq-search";
    searchInput.maxLength = 160;
    searchInput.placeholder = "Search a concept, question or paper…";
    searchInput.autocomplete = "off";
    searchField.appendChild(searchInput);
    filterGrid.appendChild(searchField);
    var resetFilters = el("button", "vsh-pyq-secondary vsh-pyq-reset", "Reset filters");
    resetFilters.type = "button";
    filterGrid.appendChild(resetFilters);
    filterPanel.appendChild(filterGrid);
    var activeFilterChips = el("div", "vsh-filter-chips");
    activeFilterChips.hidden = true;
    activeFilterChips.setAttribute("aria-label", "Active question filters");
    activeFilterChips.setAttribute("aria-live", "polite");
    filterPanel.appendChild(activeFilterChips);
    var advancedFilters = el("details", "vsh-pyq-advanced-filters");
    advancedFilters.appendChild(el("summary", "", "More filters · exam, paper, session, format"));
    advancedFilters.appendChild(controls);
    filterPanel.appendChild(advancedFilters);
    practicePanel.appendChild(filterPanel);
    var remoteStatus = el("p", "vsh-pyq-remote-status vsh-pyq-dashboard-note", "Connecting to the live Supabase question bank…");
    remoteStatus.setAttribute("role", "status");
    remoteStatus.setAttribute("aria-live", "polite");
    practicePanel.appendChild(remoteStatus);
    var modebar = el("div", "vsh-pyq-modebar");
    var modecopy = el("div", "vsh-pyq-mode-copy");
    modecopy.appendChild(el("strong", "", "Choose practice mode"));
    modecopy.appendChild(el("span", "", "Practice includes an optional one-line hint. Test hides all hints."));
    modebar.appendChild(modecopy);
    var segment = el("div", "vsh-pyq-segment");
    var practiceMode = el("button", "", "Practice");
    practiceMode.type = "button";
    practiceMode.id = "vsh-pyq-mode-practice";
    practiceMode.setAttribute("aria-pressed", "true");
    practiceMode.dataset.mode = "practice";
    var testMode = el("button", "", "Test");
    testMode.type = "button";
    testMode.id = "vsh-pyq-mode-test";
    testMode.setAttribute("aria-pressed", "false");
    testMode.dataset.mode = "test";
    segment.appendChild(practiceMode);
    segment.appendChild(testMode);
    modebar.appendChild(segment);
    modebar.hidden = true;
    modebar.setAttribute("aria-hidden", "true");
    testPanel.appendChild(modebar);

    var testOptions = el("div", "vsh-pyq-test-options");
    testOptions.hidden = false;
    testOptions.appendChild(makeSelect("Test scope", "vsh-pyq-scope", [
      {value:"chapter",label:"Current chapter"},
      {value:"subject",label:"Entire subject"},
      {value:"selected",label:"Selected chapters"}
    ]));
    var scope = testOptions.querySelector("#vsh-pyq-scope");
    // Start tests with the full subject pool; chapter scope requires a specific chapter.
    scope.value = "subject";
    var multiLabel = el("label", "vsh-pyq-field vsh-pyq-multi-wrap");
    multiLabel.appendChild(el("span", "", "Selected chapters (multi-select)"));
    var multi = el("select", "vsh-pyq-multi");
    multi.id = "vsh-pyq-selected-chapters";
    multi.multiple = true;
    multi.size = 4;
    multiLabel.appendChild(multi);
    testOptions.appendChild(multiLabel);
    testPanel.appendChild(testOptions);

    var customBuilder = el("section", "vsh-pyq-custom-builder");
    customBuilder.appendChild(el("h3", "", "Create Your Own Test"));
    customBuilder.appendChild(el("p", "vsh-pyq-dashboard-note", "Build a timed test from the active Practice filters. The test template is saved on this device."));
    var customFields = el("div", "vsh-pyq-controls vsh-pyq-custom-fields");
    var customTitle = el("label", "vsh-pyq-field");
    customTitle.appendChild(el("span", "", "Test name"));
    var customTitleInput = el("input", "vsh-pyq-custom-title");
    customTitleInput.type = "text";
    customTitleInput.maxLength = 64;
    customTitleInput.value = "My JEE practice test";
    customTitle.appendChild(customTitleInput);
    customFields.appendChild(customTitle);
    customFields.appendChild(makeSelect("Question count", "vsh-pyq-custom-count", [
      {value:"5",label:"5 questions"},{value:"10",label:"10 questions"},
      {value:"15",label:"15 questions"},{value:"20",label:"20 questions"},
      {value:"30",label:"30 questions"},{value:"45",label:"45 questions"},
      {value:"60",label:"60 questions"}
    ]));
    customFields.appendChild(makeSelect("Time limit", "vsh-pyq-custom-duration", [
      {value:"15",label:"15 minutes"},{value:"30",label:"30 minutes"},
      {value:"45",label:"45 minutes"},{value:"60",label:"60 minutes"},
      {value:"90",label:"90 minutes"},{value:"120",label:"120 minutes"}
    ]));
    customBuilder.appendChild(customFields);
    var savedTestStatus = el("p", "vsh-pyq-dashboard-note", "");
    var createCustomTest = el("button", "vsh-pyq-primary", "Create my test");
    createCustomTest.type = "button";
    var activeFilterSummary = el("p", "vsh-pyq-active-filter-summary", "Active filters · loading question metadata…");
    customBuilder.appendChild(activeFilterSummary);
    customBuilder.appendChild(createCustomTest);
    customBuilder.appendChild(savedTestStatus);
    testPanel.appendChild(customBuilder);
    testPanel.appendChild(testRunSlot);
    var startRow = el("div", "vsh-pyq-start-row");
    var start = el("button", "vsh-pyq-primary", "Start practice");
    start.type = "button";
    start.id = "vsh-pyq-start";
    var poolText = el("span", "vsh-pyq-pool-count");
    startRow.appendChild(start);
    startRow.appendChild(poolText);
    practicePanel.appendChild(startRow);

    var card = el("article", "vsh-pyq-card");
    card.id = "vsh-pyq-question-card";
    practicePanel.appendChild(card);
    practicePanel.appendChild(el("p", "vsh-pyq-note", "Answer keys stay server-side. Answer checks use the published Supabase RPC; bookmarks and progress are stored on this device."));

    function fillDynamicSelect(select, values, allLabel) {
      var current = select.value;
      select.textContent = "";
      var all = document.createElement("option");
      all.value = "all";
      all.textContent = allLabel;
      select.appendChild(all);
      values.filter(Boolean).sort().forEach(function (value) {
        var option = document.createElement("option");
        option.value = String(value);
        option.textContent = String(value);
        select.appendChild(option);
      });
      select.value = Array.prototype.some.call(select.options, function (option) { return option.value === current; }) ? current : "all";
    }

    function refreshMetadataFilters() {
      var rows = allQuestionRecords().filter(function (question) {
        return (subject.value === "all" || question.subject === subject.value) &&
          (exam.value === "all" || question.examId === exam.value) &&
          (year.value === "all" || String(question.year) === year.value) &&
          (chapter.value === "all" || question.chapter === chapter.value);
      });
      var unique = function (key) {
        return Array.from(new Set(rows.map(function (question) { return question[key]; }).filter(Boolean)));
      };
      fillDynamicSelect(topic, unique("topicId"), "All mapped topics");
      fillDynamicSelect(subtopic, unique("subtopicId"), "All mapped subtopics");
      fillDynamicSelect(paper, unique("paperType"), "All papers");
      fillDynamicSelect(session, unique("session"), "All sessions");
      fillDynamicSelect(shift, unique("shift"), "All shifts");
    }

    function rebuildChapters() {
      var chapters = chaptersFor(subject.value);
      chapter.textContent = "";
      var all = document.createElement("option");
      all.value = "all";
      all.textContent = "All chapters";
      chapter.appendChild(all);
      multi.textContent = "";
      chapters.forEach(function (name) {
        var option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        chapter.appendChild(option);
        var multiOption = document.createElement("option");
        multiOption.value = name;
        multiOption.textContent = name;
        multi.appendChild(multiOption);
      });
      // Start with the complete loaded subject bank rather than silently
      // narrowing the user to the first alphabetic chapter.
      chapter.value = "all";
      refreshMetadataFilters();
      updatePool();
    }

    function questionPool(practiceFiltersOnly) {
      var selected = Array.prototype.map.call(multi.selectedOptions, function (option) { return option.value; });
      var records = !practiceFiltersOnly && state.mode === "test" && Array.isArray(state.testPool)
        ? state.testPool
        : allQuestionRecords();
      return records.filter(function (question) {
        if (subject.value !== "all" && question.subject !== subject.value) return false;
        if (exam.value !== "all" && question.examId !== exam.value) return false;
        if (year.value !== "all" && String(question.year) !== year.value) return false;
        if (topic.value !== "all" && question.topicId !== topic.value) return false;
        if (subtopic.value !== "all" && question.subtopicId !== subtopic.value) return false;
        if (paper.value !== "all" && question.paperType !== paper.value) return false;
        if (session.value !== "all" && question.session !== session.value) return false;
        if (shift.value !== "all" && question.shift !== shift.value) return false;
        var questionFormat = question.type === "multiple-mcq" ? "mcq" : question.type;
        if (format.value !== "all" && questionFormat !== format.value) return false;
        if (difficulty.value !== "all" && question.difficulty !== difficulty.value) return false;
        var searchTerm = normalizePyqSearch(searchInput.value);
        if (searchTerm) {
          var searchable = normalizePyqSearch([
            question.prompt, question.options && question.options.join(" "), question.hint,
            question.explanation, question.chapter, question.paper, question.examLabel,
            question.subject, question.year
          ].join(" "));
          if (searchable.indexOf(searchTerm) < 0) return false;
        }
        if (practiceFiltersOnly || state.mode !== "test") {
          return chapter.value === "all" || question.chapter === chapter.value;
        }
        if (scope.value === "chapter") return chapter.value !== "all" && question.chapter === chapter.value;
        if (scope.value === "selected") return selected.indexOf(question.chapter) >= 0;
        return true;
      });
    }

    function updateActiveTestFilterSummary() {
      var active = [];
      [[subject,"Subject"],[year,"Year"],[chapter,"Chapter"],[exam,"Exam"],[topic,"Topic"],[subtopic,"Subtopic"],[paper,"Paper"],[session,"Session"],[shift,"Shift"],[format,"Format"],[difficulty,"Difficulty"]].forEach(function(entry){
        var node=entry[0];
        if(node.value!=="all") active.push(entry[1]+": "+(node.options[node.selectedIndex] ? node.options[node.selectedIndex].textContent : node.value));
      });
      if (searchInput.value.trim()) active.push("Search: " + searchInput.value.trim());
      activeFilterSummary.textContent = "Active filters · " + (active.length ? active.join(" / ") : "All published questions");
      renderActiveFilterChips();
    }
    function renderActiveFilterChips() {
      activeFilterChips.textContent = "";
      var definitions = [
        ["subject","Subject",subject],["year","Year",year],["chapter","Chapter",chapter],
        ["exam","Exam",exam],["format","Format",format],["topic","Topic",topic],
        ["subtopic","Subtopic",subtopic],["paper","Paper",paper],["session","Session",session],
        ["shift","Shift",shift],["difficulty","Difficulty",difficulty]
      ];
      var active = definitions.filter(function (entry) { return entry[2].value && entry[2].value !== "all"; })
        .map(function (entry) {
          var node = entry[2];
          return {key:entry[0],label:entry[1],value:node.options[node.selectedIndex] ? node.options[node.selectedIndex].textContent : node.value};
        });
      if (searchInput.value.trim()) active.push({key:"search",label:"Search",value:searchInput.value.trim()});
      activeFilterChips.hidden = !active.length;
      if (!active.length) return;
      active.forEach(function (entry) {
        var chip = el("span","vsh-filter-chip");
        chip.appendChild(el("span","",entry.label + ": " + entry.value));
        var remove = el("button","","×");
        remove.type = "button";
        remove.dataset.filterKey = entry.key;
        remove.setAttribute("aria-label","Remove " + entry.label + " filter");
        remove.addEventListener("click",function(){removeActiveFilter(entry.key);});
        chip.appendChild(remove);
        activeFilterChips.appendChild(chip);
      });
      var resetAll = el("button","vsh-reset-chips-btn","Reset all");
      resetAll.type = "button";
      resetAll.addEventListener("click",function(){resetFilters.click();});
      activeFilterChips.appendChild(resetAll);
    }
    function removeActiveFilter(key) {
      if (key === "search") { searchInput.value = ""; updatePool(); return; }
      var nodes = {subject:subject,year:year,chapter:chapter,exam:exam,format:format,topic:topic,subtopic:subtopic,paper:paper,session:session,shift:shift,difficulty:difficulty};
      var node = nodes[key];
      if (!node) return;
      node.value = "all";
      if (node === subject) { rebuildChapters(); return; }
      if (node === exam || node === year || node === chapter || node === topic) refreshMetadataFilters();
      updatePool();
    }
    function updatePool() {
      updateActiveTestFilterSummary();
      var pool = questionPool();
      poolText.textContent = pool.length ? pool.length + " question" + (pool.length === 1 ? "" : "s") + " in this filter" : "No questions in this filter";
      start.disabled = remoteLoadState !== "ready" || !pool.length;
      card.textContent = "";
      if (!REMOTE_BANK_READY && remoteLoadState === "loading") {
        card.className = "vsh-pyq-card vsh-pyq-card-loading";
        var skeleton = el("div", "vsh-pyq-skeleton", "");
        skeleton.appendChild(el("span", "vsh-pyq-skeleton-line is-wide", ""));
        skeleton.appendChild(el("span", "vsh-pyq-skeleton-line", ""));
        skeleton.appendChild(el("span", "vsh-pyq-skeleton-line is-short", ""));
        skeleton.appendChild(el("span", "vsh-pyq-skeleton-block", ""));
        card.appendChild(skeleton);
      } else if (!pool.length) {
        card.className = "vsh-pyq-card";
        var text = remoteLoadState === "error"
          ? "The published Supabase question bank could not be loaded. Check your connection and reload; the retired local starter bank is not used."
          : (state.mode === "test" && scope.value === "chapter" && chapter.value === "all"
          ? "Choose a specific chapter for this test, or select Entire subject."
          : "No published question records match these filters. Reset filters to broaden the search.");
        card.appendChild(el("div", "vsh-pyq-empty", text));
      } else {
        card.className = "vsh-pyq-card";
        card.appendChild(el("div", "vsh-pyq-empty", state.mode === "test" ? "Test filters ready. Start when you are set." : "Filters ready. Start practice to load a question."));
      }
    }

    function selectMode(mode) {
      state.mode = mode;
      if (mode === "practice") state.testPool = null;
      practiceMode.setAttribute("aria-pressed", mode === "practice" ? "true" : "false");
      testMode.setAttribute("aria-pressed", mode === "test" ? "true" : "false");
      testOptions.hidden = mode !== "test";
      if (mode === "test") {
        testRunSlot.hidden = false;
        testRunSlot.appendChild(card);
      } else {
        testRunSlot.hidden = true;
        practicePanel.appendChild(card);
      }
      start.textContent = mode === "test" ? "Start test" : "Start practice";
      updatePool();
    }

    function stopTestTimer() {
      if (state.testTimer) global.clearInterval(state.testTimer);
      state.testTimer = null;
      state.testEndsAt = null;
    }
    function startTestTimer(minutes) {
      stopTestTimer();
      if (!minutes || !Number.isFinite(Number(minutes))) return;
      state.testEndsAt = Date.now() + Number(minutes) * 60000;
      function tick() {
        var remaining = Math.max(0,Math.ceil((state.testEndsAt-Date.now())/1000));
        var node = card.querySelector(".vsh-pyq-test-timer");
        if (node) {
          var mins = Math.floor(remaining/60);
          var secs = remaining%60;
          node.textContent = "Time left · " + String(mins).padStart(2,"0") + ":" + String(secs).padStart(2,"0");
        }
        if (remaining <= 0) {
          stopTestTimer();
          finishTest(true);
        }
      }
      tick();
      state.testTimer = global.setInterval(tick,1000);
    }

    function showQuestion(question, index, total) {
      state.current = question;
      card.textContent = "";
      var meta = el("div", "vsh-pyq-meta");
      var subjectTag = el("span","vsh-pyq-tag vsh-pyq-tag-subject");
      subjectTag.innerHTML = formatPyqText(question.subject || "JEE"); meta.appendChild(subjectTag);
      var examTag = el("span","vsh-pyq-tag vsh-pyq-tag-exam");
      examTag.innerHTML = formatPyqText(question.examLabel || question.examId || "JEE"); meta.appendChild(examTag);
      var yearTag = el("span","vsh-pyq-tag vsh-pyq-tag-year");
      yearTag.innerHTML = formatPyqText(question.year == null ? "Year n/a" : String(question.year)); meta.appendChild(yearTag);
      var chapterTag = el("span","vsh-pyq-tag");
      chapterTag.innerHTML = formatPyqText(question.chapter || "Chapter not mapped"); meta.appendChild(chapterTag);
      if (question.difficulty) {
        var difficultyTag = el("span","vsh-pyq-tag vsh-pyq-difficulty");
        difficultyTag.innerHTML = formatPyqText(question.difficulty); meta.appendChild(difficultyTag);
      }
      var sourceTag = el("span","vsh-pyq-source");
      sourceTag.innerHTML = formatPyqText([question.session,question.shift].filter(Boolean).join(" · ") || question.paper || "");
      meta.appendChild(sourceTag);
      card.appendChild(meta);
      if (state.mode === "test" && state.testEndsAt) {
        var timer = el("span","vsh-pyq-test-timer","Time left");
        timer.setAttribute("role","timer");
        card.appendChild(timer);
      }
      if (state.mode === "test" && state.customTestTitle) {
        card.appendChild(el("p","vsh-pyq-custom-test-title",state.customTestTitle));
      }
      var top = el("div", "vsh-pyq-topline");
      top.appendChild(el("span","vsh-pyq-index",state.mode === "test"
        ? "TEST · QUESTION " + index + " / " + total
        : "PRACTICE · QUESTION " + index + " / " + Math.max(total,index)));
      var dateMeta = el("span", "vsh-pyq-date"); dateMeta.innerHTML = formatPyqText([question.date, question.shift, question.session].filter(Boolean).join(" · ") || question.paper); top.appendChild(dateMeta);
      card.appendChild(top);
      var promptNode = el("h3", "vsh-pyq-prompt"); promptNode.innerHTML = formatPyqText(question.prompt); card.appendChild(promptNode);

      var answerArea = el("div", "vsh-pyq-answer-area");
      var selected = null;
      var selectedIndices = new Set();
      var options = null;
      if (question.type === "mcq" || question.type === "multiple-mcq") {
        var multipleChoice = question.type === "multiple-mcq";
        options = el("div", "vsh-pyq-options");
        question.options.forEach(function (label, optionIndex) {
          var option = el("button", "vsh-pyq-option");
          option.innerHTML = '<span class="vsh-pyq-option-key">' + String.fromCharCode(65 + optionIndex) + '.</span><span class="vsh-pyq-option-text">' + formatPyqText(label) + '</span>';
          option.type = "button";
          option.dataset.index = String(optionIndex);
          option.setAttribute("aria-pressed", "false");
          option.addEventListener("click", function () {
            if (state.answered.has(question.id)) return;
            if (multipleChoice) {
              if (selectedIndices.has(optionIndex)) selectedIndices.delete(optionIndex);
              else selectedIndices.add(optionIndex);
              selected = selectedIndices;
            } else {
              selected = optionIndex;
            }
            options.querySelectorAll("button").forEach(function (button) {
              var buttonIndex = Number(button.dataset.index);
              var chosen = multipleChoice ? selectedIndices.has(buttonIndex) : button === option;
              button.classList.toggle("is-selected", chosen);
              button.setAttribute("aria-pressed", chosen ? "true" : "false");
            });
          });
          options.appendChild(option);
        });
        answerArea.appendChild(options);
      } else {
        var numericLabel = el("label", "vsh-pyq-numeric-label", "Your numerical answer");
        var numeric = el("input", "vsh-pyq-numeric");
        numeric.type = "text";
        numeric.inputMode = "decimal";
        numeric.autocomplete = "off";
        numeric.placeholder = "Enter value";
        numeric.id = "vsh-pyq-numeric-answer";
        numericLabel.appendChild(numeric);
        answerArea.appendChild(numericLabel);
        selected = numeric;
      }
      card.appendChild(answerArea);

      var hintRow = el("div","vsh-pyq-hint-row");
      var hintButton = null;
      if (state.mode === "practice") {
        hintButton = el("button","vsh-pyq-hint-button","Hint");
        hintButton.id = "vsh-pyq-hint-button";
        hintButton.type = "button";
        hintButton.setAttribute("aria-controls","vsh-pyq-hint-content");
        hintButton.setAttribute("aria-expanded","false");
        var hint = el("p","vsh-pyq-hint");
        hint.id = "vsh-pyq-hint-content";
        hint.innerHTML = formatPyqText(question.hint || "Identify the governing relation before substituting values.");
        hint.hidden = true;
        hintButton.addEventListener("click",function(){
          hint.hidden = !hint.hidden;
          hintButton.textContent = hint.hidden ? "Hint" : "Hide hint";
          hintButton.setAttribute("aria-expanded",hint.hidden ? "false" : "true");
        });
        hintRow.appendChild(hint);
      }
      card.appendChild(hintRow);
      var actions = el("div","vsh-pyq-actions");
      var previous = el("button", "vsh-pyq-secondary", "Previous");
      previous.type = "button";
      previous.hidden = state.mode === "test" ? state.queueIndex <= 0 : state.practiceIndex <= 0;
      var bookmark = el("button", "vsh-pyq-secondary", "☆ Save");
      bookmark.type = "button";
      var savedIds = readBookmarks();
      var isBookmarked = savedIds.indexOf(question.id) >= 0;
      bookmark.textContent = isBookmarked ? "★ Saved" : "☆ Save";
      bookmark.setAttribute("aria-pressed", isBookmarked ? "true" : "false");
      var check = el("button", "vsh-pyq-primary", "Check answer");
      check.type = "button";
      var next = el("button", "vsh-pyq-secondary", "Next question");
      next.type = "button";
      next.hidden = true;
      var randomButton = el("button", "vsh-pyq-secondary vsh-pyq-random", "Random");
      randomButton.type = "button";
      randomButton.hidden = state.mode === "test";
      actions.appendChild(previous);
      actions.appendChild(bookmark);
      actions.appendChild(check);
      if (hintButton) actions.appendChild(hintButton);
      actions.appendChild(next);
      if (state.mode !== "test") actions.appendChild(randomButton);
      card.appendChild(actions);
      bookmark.addEventListener("click", function () {
        var currentBookmarks = readBookmarks();
        var at = currentBookmarks.indexOf(question.id);
        if (at >= 0) currentBookmarks.splice(at, 1);
        else currentBookmarks.push(question.id);
        saveBookmarks(currentBookmarks);
        var nowSaved = currentBookmarks.indexOf(question.id) >= 0;
        bookmark.textContent = nowSaved ? "★ Saved" : "☆ Save";
        bookmark.setAttribute("aria-pressed", nowSaved ? "true" : "false");
        bookmarkValue.textContent = String(currentBookmarks.length);
        notifyToast(nowSaved ? "Question saved to bookmarks." : "Question removed from bookmarks.","info");
      });
      randomButton.addEventListener("click", function () {
        var pool = questionPool();
        if (!pool.length || state.mode === "test") return;
        var alternatives = pool.filter(function (item) { return item.id !== question.id; });
        var candidates = alternatives.length ? alternatives : pool;
        var selectedRandom = candidates[Math.floor(Math.random() * candidates.length)];
        state.practiceHistory = state.practiceHistory.slice(0, state.practiceIndex + 1);
        state.practiceHistory.push(selectedRandom);
        state.practiceIndex = state.practiceHistory.length - 1;
        showQuestion(selectedRandom, state.practiceIndex + 1, state.practiceHistory.length);
      });
      previous.addEventListener("click", function () {
        if (state.mode === "test") {
          if (state.queueIndex <= 0) return;
          state.queueIndex--;
          showQuestion(state.queue[state.queueIndex], state.queueIndex + 1, state.queue.length);
        } else {
          if (state.practiceIndex <= 0) return;
          state.practiceIndex--;
          showQuestion(state.practiceHistory[state.practiceIndex], state.practiceIndex + 1, state.practiceHistory.length);
        }
      });
      card.appendChild(el("p", "vsh-pyq-review-note", question.isPublishedQuestion
        ? "Published community practice record · answer key remains private and is checked by Supabase when submitted."
        : "Question mapping and answer verification status must be reviewed before this record is marked as an official, fully verified PYQ."));
      var feedback = el("div", "vsh-pyq-feedback");
      feedback.hidden = true;
      feedback.setAttribute("role", "status");
      feedback.setAttribute("aria-live", "polite");
      card.appendChild(feedback);
      var priorResult = state.results[question.id];
      if (priorResult) {
        check.disabled = true;
        next.hidden = false;
        feedback.hidden = false;
        feedback.className = "vsh-pyq-feedback " + (priorResult.correct ? "is-correct" : "is-wrong");
        feedback.appendChild(el("strong", "", priorResult.correct ? "Already answered · Correct" : "Already answered · Review"));
        appendSolutionToggle(feedback,question.explanation || "");
        if (question.type === "numeric") {
          selected.value = priorResult.selectedValue;
          selected.disabled = true;
          if (!question.remoteQuestionId) feedback.appendChild(el("small", "", "Answer: " + question.answer));
        } else if (options) {
          if (question.type === "multiple-mcq") {
            selectedIndices = new Set(Array.isArray(priorResult.selectedValue) ? priorResult.selectedValue : []);
            selected = selectedIndices;
          } else {
            selected = priorResult.selectedValue;
          }
          options.querySelectorAll("button").forEach(function (button) {
            var optionIndex = Number(button.dataset.index);
            var chosen = question.type === "multiple-mcq"
              ? selectedIndices.has(optionIndex)
              : optionIndex === selected;
            button.disabled = true;
            if (chosen) button.classList.add("is-selected");
            if ((!question.remoteQuestionId && optionIndex === question.answerIndex) ||
                (question.remoteQuestionId && chosen && priorResult.correct)) button.classList.add("is-correct");
            else if (chosen && !priorResult.correct) button.classList.add("is-wrong");
          });
        }
      }

      if (question.url && question.url !== "#") {
        var sourceLink = el("a", "vsh-pyq-source-link", "Source: " + question.paper + " ↗");
        sourceLink.href = question.url;
        sourceLink.target = "_blank";
        sourceLink.rel = "noopener noreferrer";
        card.appendChild(sourceLink);
      } else {
        card.appendChild(el("span", "vsh-pyq-source-link", "Paper: " + (question.paper || "JEE PYQ")));
      }
      if (question.isPublishedQuestion) {
        var reportWrap = el("section", "vsh-pyq-report");
        var reportToggle = el("button", "vsh-pyq-secondary", "Report an issue");
        reportToggle.type = "button";
        var reportPanel = el("div", "vsh-pyq-report-panel");
        reportPanel.hidden = true;
        var reportTypeLabel = el("label", "vsh-pyq-report-field", "Issue type");
        var reportType = el("select", "vsh-pyq-report-select");
        [
          ["typo", "Typo / question text"],
          ["wrong-options", "Incorrect or missing options"],
          ["formatting", "Formatting / notation"],
          ["answer-disagreement", "Answer-key disagreement"],
          ["other", "Other"]
        ].forEach(function (item) {
          var reportOption = document.createElement("option");
          reportOption.value = item[0];
          reportOption.textContent = item[1];
          reportType.appendChild(reportOption);
        });
        reportTypeLabel.appendChild(reportType);
        var reportNotesLabel = el("label", "vsh-pyq-report-field", "Notes (optional, max 500 characters)");
        var reportNotes = el("textarea", "vsh-pyq-report-notes");
        reportNotes.maxLength = 500;
        reportNotes.rows = 3;
        reportNotes.placeholder = "Describe the issue briefly.";
        reportNotesLabel.appendChild(reportNotes);
        var reportSend = el("button", "vsh-pyq-secondary", "Send report");
        reportSend.type = "button";
        var reportFeedback = el("p", "vsh-pyq-report-feedback", "");
        reportFeedback.setAttribute("role", "status");
        reportFeedback.setAttribute("aria-live", "polite");
        reportToggle.addEventListener("click", function () {
          reportPanel.hidden = !reportPanel.hidden;
          reportToggle.textContent = reportPanel.hidden ? "Report an issue" : "Close report";
        });
        reportSend.addEventListener("click", async function () {
          reportSend.disabled = true;
          reportFeedback.textContent = "Submitting report…";
          var result = await global.VSHPYQSocial.reportPublishedIssue(
            question.remoteQuestionId, reportType.value, reportNotes.value.trim()
          );
          if (result && result.submitted) {
            reportFeedback.textContent = result.message || "Report submitted. Thank you.";
            notifyToast("Issue report submitted.","success");
            reportNotes.disabled = true;
            reportType.disabled = true;
          } else {
            reportFeedback.textContent = result && result.error && result.error.message
              ? result.error.message
              : (result && result.message) || "Report was not accepted.";
            reportSend.disabled = false;
          }
        });
        reportPanel.appendChild(reportTypeLabel);
        reportPanel.appendChild(reportNotesLabel);
        reportPanel.appendChild(reportSend);
        reportPanel.appendChild(reportFeedback);
        actions.insertBefore(reportToggle,next);
        reportWrap.appendChild(reportPanel);
        card.appendChild(reportWrap);
      }

      check.addEventListener("click", async function () {
        if (state.answered.has(question.id) || check.disabled) return;
        var selectedValue = question.type === "mcq"
          ? selected
          : (question.type === "multiple-mcq"
            ? Array.from(selectedIndices)
            : String(selected.value || "").trim());
        if ((question.type === "mcq" && selected === null) ||
            (question.type === "multiple-mcq" && selectedIndices.size === 0)) {
          feedback.hidden = false;
          feedback.textContent = question.type === "multiple-mcq"
            ? "Select at least one option."
            : "Select one option first.";
          feedback.className = "vsh-pyq-feedback is-neutral";
          return;
        }
        if (question.type === "numeric" && !selectedValue) {
          feedback.hidden = false;
          feedback.textContent = "Enter a numerical answer first.";
          feedback.className = "vsh-pyq-feedback is-neutral";
          return;
        }

        var correct = false;
        var explanation = question.explanation || "";
        var answerWasServerVerified = false;
        if (question.remoteQuestionId) {
          if (!global.VSHPYQSocial) {
            feedback.hidden = false;
            feedback.textContent = "Online answer checking is not connected. Try the bundled offline questions or reconnect to VSH.";
            feedback.className = "vsh-pyq-feedback is-neutral";
            return;
          }
          check.disabled = true;
          check.textContent = "Checking…";
          feedback.hidden = false;
          feedback.textContent = "Verifying your answer securely…";
          feedback.className = "vsh-pyq-feedback is-neutral";
          var serverResponse;
          if (question.isPublishedQuestion &&
              typeof global.VSHPYQSocial.checkPublishedAnswer === "function") {
            var selectedAnswer = question.type === "mcq"
              ? question.optionKeys[selected]
              : (question.type === "multiple-mcq"
                ? question.optionKeys.filter(function (_key, optionIndex) {
                    return selectedIndices.has(optionIndex);
                  }).join(",")
                : selectedValue);
            serverResponse = await global.VSHPYQSocial.checkPublishedAnswer(
              question.remoteQuestionId, selectedAnswer
            );
          } else if (typeof global.VSHPYQSocial.recordAttempt === "function") {
            serverResponse = await global.VSHPYQSocial.recordAttempt(
              question,
              null,
              question.type === "mcq"
                ? { selectedOptionKeys: [question.optionKeys[selected]] }
                : (question.type === "multiple-mcq"
                  ? { selectedOptionKeys: question.optionKeys.filter(function (_key, optionIndex) {
                      return selectedIndices.has(optionIndex);
                    }) }
                  : { numericResponse: selectedValue }),
              state.mode,
              state.mockSessionId
            );
          } else {
            serverResponse = { error: new Error("No answer-checking endpoint is available.") };
          }
          if (!serverResponse || serverResponse.error || typeof serverResponse.is_correct !== "boolean") {
            check.disabled = false;
            check.textContent = "Check answer";
            feedback.textContent = serverResponse && serverResponse.error && serverResponse.error.message
              ? String(serverResponse.error.message)
              : "Answer key is unavailable for this question. Your attempt was not counted.";
            feedback.className = "vsh-pyq-feedback is-neutral";
            return;
          }
          correct = Boolean(serverResponse.is_correct);
          explanation = question.isPublishedQuestion
            ? (serverResponse.correct_answer
              ? "Answer checked by Supabase. Correct option(s): " + serverResponse.correct_answer
              : "Answer checked by Supabase.")
            : (serverResponse.solution_text || (serverResponse.verification_status
              ? "Answer checked using the verified answer key (" + serverResponse.verification_status + ")."
              : "Answer checked using the VSH answer service."));
          answerWasServerVerified = true;
        } else {
          correct = question.type === "mcq"
            ? selected === question.answerIndex
            : (question.type === "multiple-mcq" ? false : numericMatch(selectedValue, question));
        }

        state.answered.add(question.id);
        state.results[question.id] = { correct: correct, selectedValue: selectedValue };
        if (correct) state.correct++;
        var stats = readStats();
        stats.total = Number(stats.total || 0) + 1;
        stats.correct = Number(stats.correct || 0) + (correct ? 1 : 0);
        stats.lastPractised = new Date().toISOString();
        stats.dailyLog = stats.dailyLog && typeof stats.dailyLog === "object" ? stats.dailyLog : {};
        var localToday = localDateKey(new Date());
        stats.dailyLog[localToday] = Number(stats.dailyLog[localToday] || 0) + 1;
        stats.attempts = Array.isArray(stats.attempts) ? stats.attempts : [];
        stats.attempts.unshift({
          questionId: question.id,
          examId: question.examId || "jee-main",
          year: question.year,
          subject: question.subject,
          correct: correct,
          verifiedByServer: answerWasServerVerified,
          at: stats.lastPractised
        });
        if (stats.attempts.length > 1000) stats.attempts.length = 1000;
        saveStats(stats);
        var updatedDashboard = buildProgressDashboard(stats);
        if (dashboard.parentNode) dashboard.parentNode.replaceChild(updatedDashboard,dashboard);
        dashboard = updatedDashboard;
        attemptedValue.textContent = String(Number(stats.total || 0));
        accuracyValue.textContent = (Number(stats.total || 0) ? Math.round((Number(stats.correct || 0) / Number(stats.total || 1)) * 100) : 0) + "%";
        var totalNode = wrapper.querySelector(".vsh-pyq-total");
        if (totalNode) totalNode.textContent = String(stats.total);

        feedback.textContent = "";
        feedback.className = "vsh-pyq-feedback " + (correct ? "is-correct" : "is-wrong");
        feedback.hidden = false;
        feedback.appendChild(el("strong","",correct ? "Correct" : "Not quite"));
        appendSolutionToggle(feedback,explanation);
        if (question.type === "numeric" && !question.remoteQuestionId) {
          feedback.appendChild(el("small", "", "Answer: " + question.answer));
        }
        check.disabled = true;
        check.textContent = "Checked";
        if (options) {
          options.querySelectorAll("button").forEach(function (button) {
            var optionIndex = Number(button.dataset.index);
            if ((!question.remoteQuestionId && optionIndex === question.answerIndex) ||
                (question.remoteQuestionId && button.classList.contains("is-selected") && correct)) button.classList.add("is-correct");
            else if (button.classList.contains("is-selected") && !correct) button.classList.add("is-wrong");
            button.disabled = true;
          });
        } else {
          selected.disabled = true;
          selected.classList.add(correct ? "is-correct" : "is-wrong");
        }
        next.hidden = false;
        notifyToast(correct ? "Correct answer." : "Answer checked. Review the explanation.",correct ? "success" : "warning");
      });

      next.addEventListener("click", function () {
        if (state.mode === "test") {
          state.queueIndex++;
          if (state.queueIndex >= state.queue.length) finishTest();
          else showQuestion(state.queue[state.queueIndex], state.queueIndex + 1, state.queue.length);
        } else showPracticeQuestion();
      });
    }

    async function finishTest(expired) {
      if (state.finishing) return;
      state.finishing = true;
      stopTestTimer();
      var serverSummary = null;
      var serverError = null;
      if (state.mockSessionId && global.VSHPYQSocial && typeof global.VSHPYQSocial.finishMockTestSession === "function") {
        var finalized = await global.VSHPYQSocial.finishMockTestSession(state.mockSessionId);
        if (finalized && finalized.error) serverError = finalized.error;
        else serverSummary = finalized;
      }
      card.textContent = "";
      var summary = el("div", "vsh-pyq-summary");
      summary.appendChild(el("span", "vsh-pyq-kicker", "TEST COMPLETE"));
      summary.appendChild(el("h3", "", state.customTestTitle || "Session summary"));
      if (expired) summary.appendChild(el("p","vsh-pyq-test-expired","Time is up. Only questions checked during this session are included in the score."));
      if (serverSummary) {
        summary.appendChild(el("strong","vsh-pyq-score",String(serverSummary.correct_count || 0)+" correct · "+String(serverSummary.score || 0)+" marks"));
        summary.appendChild(el("p","","Server-finalized score · "+String(serverSummary.incorrect_count || 0)+" incorrect · "+String(serverSummary.unattempted_count || 0)+" unattempted."));
      } else {
        summary.appendChild(el("strong", "vsh-pyq-score", state.correct + " / " + state.queue.length));
        summary.appendChild(el("p", "", "Local test score. " + state.answered.size + " attempted. This test was not server-finalized."));
      }
      if (serverError) summary.appendChild(el("p","vsh-pyq-test-expired","Online test score could not be finalized: "+String(serverError.message||serverError)));
      var restart = el("button", "vsh-pyq-primary", "Start another test");
      restart.type = "button";
      restart.addEventListener("click", function () {
        state.finishing = false;
        state.mockSessionId = null;
        begin();
      });
      summary.appendChild(restart);
      card.appendChild(summary);
    }

    function showPracticeQuestion() {
      var pool = questionPool();
      if (!pool.length) { updatePool(); return; }
      if (state.practiceIndex < state.practiceHistory.length - 1) {
        state.practiceIndex++;
        showQuestion(state.practiceHistory[state.practiceIndex], state.practiceIndex + 1, state.practiceHistory.length);
        return;
      }
      var seenKey = exam.value + "|" + year.value + "|" + subject.value + "|" + chapter.value + "|" + format.value + "|" + difficulty.value;
      var seen = state.seen[seenKey] || [];
      var remaining = pool.filter(function (question) { return seen.indexOf(question.id) < 0; });
      if (!remaining.length) { seen = []; remaining = pool.slice(); }
      var selected = remaining[Math.floor(Math.random() * remaining.length)];
      seen.push(selected.id);
      state.seen[seenKey] = seen;
      state.practiceHistory.push(selected);
      state.practiceIndex = state.practiceHistory.length - 1;
      showQuestion(selected, state.practiceIndex + 1, state.practiceHistory.length);
    }

    async function begin(customCount, customTitleValue, durationMinutes) {
      if (state.finishing) state.finishing = false;
      state.mockSessionId = null;
      stopTestTimer();
      state.customTestTitle = Number(customCount) > 0 ? (String(customTitleValue || "My JEE practice test").slice(0,64)) : null;
      state.answered = new Set();
      state.correct = 0;
      state.seen = {};
      var pool = questionPool();
      if (!pool.length) { updatePool(); return; }
      if (state.mode === "test") {
        state.queue = shuffle(pool);
        if (Number.isInteger(Number(customCount)) && Number(customCount) > 0) {
          state.queue = state.queue.slice(0, Number(customCount));
          var storedTests = [];
          try { storedTests = JSON.parse(global.localStorage.getItem("vsh-pyq-custom-tests-v1") || "[]"); } catch (error) { storedTests = []; }
          storedTests.unshift({
            title: String(customTitleValue || "Custom JEE test").slice(0,64),
            questionIds: state.queue.map(function(q){return q.id;}),
            durationMinutes: Number(durationMinutes || 30),
            createdAt: new Date().toISOString()
          });
          if (storedTests.length > 30) storedTests.length = 30;
          try { global.localStorage.setItem("vsh-pyq-custom-tests-v1", JSON.stringify(storedTests)); } catch (error) {}
          savedTestStatus.textContent = "Saved this " + state.queue.length + "-question test locally from " + pool.length + " matching published questions.";
          var allRemote = state.queue.length > 0 && state.queue.every(function(q){
            return !!q.remoteQuestionId && !!q.appearanceId &&
              q.marks !== null && q.marks !== undefined &&
              q.negativeMarks !== null && q.negativeMarks !== undefined;
          });
          if (allRemote && global.VSHPYQSocial && typeof global.VSHPYQSocial.createMockTestSession === "function") {
            savedTestStatus.textContent = "Creating a secure, server-scored mock-test session…";
            var createdSession = await global.VSHPYQSocial.createMockTestSession({
              title: state.customTestTitle,
              questions: state.queue,
              durationMinutes: Number(durationMinutes || 30),
              filters: {
                exam: exam.value, year: year.value, subject: subject.value,
                chapter: chapter.value, shift: shift.value
              }
            });
            if (createdSession && createdSession.sessionId) {
              state.mockSessionId = createdSession.sessionId;
              savedTestStatus.textContent = "Online mock test created. Answers and final score are server-verified.";
            } else {
              savedTestStatus.textContent = "Timed practice test created locally. Online scoring unavailable: " +
                String(createdSession && createdSession.error && createdSession.error.message || "missing database or marking metadata.");
            }
          } else {
            savedTestStatus.textContent = "Timed test saved locally. Online scoring requires approved database questions with paper-specific marks and an account.";
          }
        }
        state.queueIndex = 0;
        showQuestion(state.queue[0], 1, state.queue.length);
        if (Number.isInteger(Number(customCount)) && Number(customCount) > 0) {
          startTestTimer(Number(durationMinutes || 30));
        }
      } else {
        state.practiceHistory = [];
        state.practiceIndex = -1;
        showPracticeQuestion();
      }
    }

    async function loadRemoteQuestions() {
      if (!global.VSHPYQSocial || typeof global.VSHPYQSocial.loadPublishedQuestionPool !== "function") {
        remoteLoadState = "error";
        remoteStatus.textContent = "The Supabase question-feed module is unavailable in this page build.";
        liveCountLabel.textContent = "count unavailable";
        updatePool();
        return [];
      }
      if (REMOTE_LOADS.all) return REMOTE_LOADS.all;
      var status = remoteStatus;
      remoteLoadState = "loading";
      liveCountValue.textContent = "—";
      liveCountLabel.textContent = "loading live bank";
      if (status) status.textContent = "Loading the published JEE question bank from Supabase…";
      updatePool();
      REMOTE_LOADS.all = global.VSHPYQSocial.loadPublishedQuestionPool()
        .then(function(rows) {
          if (!Array.isArray(rows)) throw new Error("Supabase returned an invalid published question list.");
          REMOTE_BANK = rows;
          REMOTE_BANK_READY = true;
          remoteLoadState = "ready";
          var totalLoaded = rows.length;
          liveCountValue.textContent = totalLoaded.toLocaleString();
          var count = wrapper.querySelector(".vsh-pyq-loaded-count");
          if (count) count.textContent = String(totalLoaded);
          var subjects = ["Physics", "Chemistry", "Mathematics"];
          var subjectSummary = subjects.map(function(name) {
            return name + ": " + rows.filter(function(question) {
              return question.subject === name;
            }).length.toLocaleString();
          }).join(" · ");
          var source = typeof global.VSHPYQSocial.getPublishedQuestionPoolSource === "function"
            ? global.VSHPYQSocial.getPublishedQuestionPoolSource()
            : "supabase";
          liveCountLabel.textContent = totalLoaded.toLocaleString() + " published · " + (source === "offline-cache" ? "saved offline" : "Supabase live");
          if (status) {
            status.textContent = totalLoaded.toLocaleString() + " published questions loaded from " +
              (source === "offline-cache" ? "the saved offline bank" : "Supabase") +
              " (" + subjectSummary + "). Answers are checked securely when submitted.";
          }
          if (coverageDetail) {
            coverageDetail.textContent = totalLoaded.toLocaleString() +
              " published question records spanning 2006–2026 · " + subjectSummary +
              ". Answer keys are kept server-side.";
          }
          rebuildChapters();
          var refreshedDashboard = buildProgressDashboard(readStats());
          if (dashboard.parentNode) dashboard.parentNode.replaceChild(refreshedDashboard, dashboard);
          dashboard = refreshedDashboard;
          renderYearTrend(rows);
          document.dispatchEvent(new Event("vsh-pyq-bank-loaded"));
          return rows;
        })
        .catch(function(error) {
          delete REMOTE_LOADS.all;
          remoteLoadState = "error";
          liveCountValue.textContent = "—";
          liveCountLabel.textContent = "count unavailable";
          if (status) status.textContent = "Supabase question bank unavailable. No local starter set is used as a substitute. " + String(error && error.message || "");
          if (coverageDetail) coverageDetail.textContent = "The published feed is unavailable. This workspace does not substitute unverified local starter questions.";
          updatePool();
          return [];
        });
      return REMOTE_LOADS.all;
    }
    [exam, year, chapter, topic, subtopic, paper, session, shift, format, difficulty, scope, multi, subject].forEach(function (node) {
      node.addEventListener("change", function () {
        if (node === subject) rebuildChapters();
        else {
          if (node === exam || node === year || node === chapter || node === topic) refreshMetadataFilters();
          updatePool();
        }
      });
    });
    searchInput.addEventListener("input", updatePool);
    resetFilters.addEventListener("click", function () {
      [exam, year, topic, subtopic, paper, session, shift, format, difficulty, scope].forEach(function (node) { node.value = "all"; });
      subject.value = "all";
      searchInput.value = "";
      multi.querySelectorAll("option").forEach(function (option) { option.selected = false; });
      rebuildChapters();
      advancedFilters.open = false;
      updatePool();
      subject.focus();
    });
    practiceMode.addEventListener("click", function () { selectMode("practice"); });
    testMode.addEventListener("click", function () { selectMode("test"); });
    scope.addEventListener("change", function () {
      multiLabel.hidden = scope.value !== "selected";
      updatePool();
    });
    multiLabel.hidden = true;
    start.addEventListener("click", function () { activateTab("practice"); selectMode("practice"); begin(); });
    createCustomTest.addEventListener("click", function () {
      var countValue = Number(customBuilder.querySelector("#vsh-pyq-custom-count").value);
      var durationValue = Number(customBuilder.querySelector("#vsh-pyq-custom-duration").value);
      var pool = questionPool(true);
      if (!pool.length) {
        savedTestStatus.textContent = "No published questions match the current filters. Adjust the filters and try again.";
        return;
      }
      state.testPool = pool.slice();
      activateTab("test");
      selectMode("test");
      begin(countValue, customTitleInput.value.trim() || "My JEE practice test", durationValue);
      if (state.queue.length < countValue) {
        savedTestStatus.textContent = "Created a " + state.queue.length + "-question test because only " + pool.length + " matching questions are currently loaded.";
      }
      card.scrollIntoView({behavior:"smooth",block:"start"});
    });
    rebuildChapters();
    updateActiveTestFilterSummary();
    if (!global.VSH_SUPABASE_CONFIG || !global.VSH_SUPABASE_CONFIG.url || !global.VSH_SUPABASE_CONFIG.publishableKey) {
      remoteLoadState = "error";
      liveCountValue.textContent = "—";
      liveCountLabel.textContent = "count unavailable";
      remoteStatus.textContent = "Supabase is not configured. The published question bank cannot be loaded in this page build.";
      updatePool();
    } else {
      loadRemoteQuestions();
    }

    function buildOwnerPracticePanel() {
      var panel = el("section", "vsh-pyq-owner-panel");
      panel.setAttribute("aria-labelledby", "vsh-pyq-owner-title");
      var intro = el("div", "vsh-pyq-owner-intro");
      intro.appendChild(el("span", "vsh-pyq-kicker", "PRIVATE REVIEW WORKSPACE"));
      var title = el("h3", "", "Owner / Private Practice Mode");
      title.id = "vsh-pyq-owner-title";
      intro.appendChild(title);
      intro.appendChild(el("p", "vsh-pyq-dashboard-note",
        "Browse imported staging records without publishing them. Every row remains Draft / Unverified; stored answer keys and solutions are review material, not trusted grading data."));
      panel.appendChild(intro);

      var access = el("div", "vsh-pyq-owner-access");
      var keyLabel = el("label", "vsh-pyq-owner-key-label");
      keyLabel.appendChild(el("span", "", "Owner review key"));
      var keyInput = el("input", "vsh-pyq-owner-key");
      keyInput.type = "password";
      keyInput.autocomplete = "off";
      keyInput.spellcheck = false;
      keyInput.maxLength = 64;
      keyInput.placeholder = "Paste the 64-character owner key";
      keyInput.setAttribute("aria-label", "64-character owner review key");
      keyLabel.appendChild(keyInput);
      access.appendChild(keyLabel);
      var unlock = el("button", "vsh-pyq-owner-button", "Unlock private bank");
      unlock.type = "button";
      access.appendChild(unlock);
      var lock = el("button", "vsh-pyq-owner-button is-secondary", "Lock");
      lock.type = "button";
      lock.hidden = true;
      access.appendChild(lock);
      panel.appendChild(access);

      var status = el("p", "vsh-pyq-owner-status", "Locked. Enter the owner key to load staged questions.");
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      panel.appendChild(status);

      var filters = el("div", "vsh-pyq-owner-filters");
      var subject = makeSelect("Subject", "vsh-pyq-owner-subject", [
        {value:"all",label:"All subjects"},{value:"Physics",label:"Physics"},
        {value:"Chemistry",label:"Chemistry"},{value:"Mathematics",label:"Mathematics"}
      ]).querySelector("select");
      var years = [{value:"all",label:"All years"}];
      for (var y=2026;y>=2006;y--) years.push({value:String(y),label:String(y)});
      var year = makeSelect("Year", "vsh-pyq-owner-year", years).querySelector("select");
      var chapterWrap = el("label", "vsh-pyq-field");
      chapterWrap.appendChild(el("span", "", "Chapter contains"));
      var chapter = el("input", "vsh-pyq-owner-chapter-input");
      chapter.type = "search";
      chapter.maxLength = 120;
      chapter.placeholder = "e.g. Electrostatics";
      chapter.setAttribute("aria-label", "Filter private questions by chapter");
      chapterWrap.appendChild(chapter);
      var statusFilter = makeSelect("Question status", "vsh-pyq-owner-status-filter", [
        {value:"all-staged",label:"All staged"},
        {value:"text-only-complete",label:"Text-only complete"},
        {value:"image-dependent",label:"Image-dependent"},
        {value:"missing-answer",label:"Missing / invalid answer"}
      ]).querySelector("select");
      filters.appendChild(subject.parentNode);
      filters.appendChild(year.parentNode);
      filters.appendChild(chapterWrap);
      filters.appendChild(statusFilter.parentNode);
      panel.appendChild(filters);

      var resultsBar = el("div", "vsh-pyq-owner-results-bar");
      var count = el("strong", "", "No records loaded");
      var pageLabel = el("span", "", "Page 1");
      resultsBar.appendChild(count);
      resultsBar.appendChild(pageLabel);
      panel.appendChild(resultsBar);
      var list = el("div", "vsh-pyq-owner-list");
      list.setAttribute("aria-live", "polite");
      panel.appendChild(list);
      var pager = el("nav", "vsh-pyq-owner-pagination");
      pager.setAttribute("aria-label", "Private staged question pages");
      var previous = el("button", "vsh-pyq-owner-button is-secondary", "Previous");
      previous.type = "button";
      previous.disabled = true;
      var next = el("button", "vsh-pyq-owner-button is-secondary", "Next");
      next.type = "button";
      next.disabled = true;
      pager.appendChild(previous);
      pager.appendChild(next);
      panel.appendChild(pager);
      panel.appendChild(el("p", "vsh-pyq-owner-footnote",
        "The key is kept in this browser tab's session storage only. The staging table itself is not readable by the anon role; this panel calls a key-gated database function and requests at most 20 records per page."));

      var ownerKey = "";
      var unlocked = false;
      var loading = false;
      var page = 0;
      var total = 0;
      var pageSize = 20;
      var sessionName = "vsh-pyq-owner-session-key-v2";
      var config = global.VSH_SUPABASE_CONFIG || {};

      function safeUrl(value) {
        try {
          var parsed = new URL(String(value || ""));
          return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
        } catch (error) { return ""; }
      }
      function appendSafeMarkup(target, markup) {
        var parsed = new DOMParser().parseFromString(
          "<!doctype html><html><body><div>" + String(markup || "") + "</div></body></html>", "text/html"
        );
        var sourceRoot = parsed.body.firstElementChild;
        var allowed = {p:1,div:1,span:1,br:1,strong:1,b:1,em:1,i:1,sub:1,sup:1,ul:1,ol:1,li:1,
          table:1,thead:1,tbody:1,tfoot:1,tr:1,td:1,th:1,blockquote:1,pre:1,code:1,hr:1,small:1};
        var blocked = {script:1,style:1,iframe:1,object:1,embed:1,svg:1,math:1,form:1,input:1,
          button:1,video:1,audio:1};
        function copy(source, destination) {
          if (source.nodeType === 3) {
            destination.appendChild(document.createTextNode(source.nodeValue || ""));
            return;
          }
          if (source.nodeType !== 1) return;
          var tag = String(source.tagName || "").toLowerCase();
          if (blocked[tag]) return;
          if (tag === "img") {
            var imageUrl = safeUrl(source.getAttribute("src") || source.getAttribute("data-orsrc"));
            var fallback = el("span","vsh-pyq-owner-image-pending",source.getAttribute("alt") || "Referenced image unavailable");
            if (!imageUrl || new URL(imageUrl).hostname !== "app-content.cdn.examgoal.net") {
              destination.appendChild(fallback);
              return;
            }
            var image = document.createElement("img");
            image.className = "vsh-pyq-owner-image";
            image.src = imageUrl;
            image.alt = source.getAttribute("alt") || "Question image";
            image.loading = "lazy";
            image.decoding = "async";
            image.referrerPolicy = "no-referrer";
            image.addEventListener("error",function(){
              image.hidden = true;
              if (fallback.parentNode !== destination) destination.insertBefore(fallback,image.nextSibling);
            });
            destination.appendChild(image);
            return;
          }
          if (tag === "a") {
            var href = safeUrl(source.getAttribute("href"));
            if (!href) {
              Array.prototype.forEach.call(source.childNodes,function(child){copy(child,destination);});
              return;
            }
            var anchor = document.createElement("a");
            anchor.href = href; anchor.target = "_blank"; anchor.rel = "noopener noreferrer";
            Array.prototype.forEach.call(source.childNodes,function(child){copy(child,anchor);});
            destination.appendChild(anchor);
            return;
          }
          if (allowed[tag]) {
            var clean = document.createElement(tag);
            Array.prototype.forEach.call(source.childNodes,function(child){copy(child,clean);});
            destination.appendChild(clean);
            return;
          }
          Array.prototype.forEach.call(source.childNodes,function(child){copy(child,destination);});
        }
        if (sourceRoot) Array.prototype.forEach.call(sourceRoot.childNodes,function(child){copy(child,target);});
      }
      function refreshChapters(values) {
        var current = chapter.value || "all";
        chapter.textContent = "";
        var allOption = document.createElement("option");
        allOption.value = "all"; allOption.textContent = "All chapters";
        chapter.appendChild(allOption);
        (Array.isArray(values) ? values : []).forEach(function(name){
          var option = document.createElement("option");
          option.value = name; option.textContent = name;
          chapter.appendChild(option);
        });
        chapter.value = Array.prototype.some.call(chapter.options,function(o){return o.value===current;}) ? current : "all";
      }
      function renderQuestion(row) {
        var card = el("article","vsh-pyq-owner-card");
        card.appendChild(el("p","vsh-pyq-owner-meta",[
          row.year === null || row.year === undefined ? "Year unconfirmed" : String(row.year),
          row.exam_type || "Exam unconfirmed",row.subject || "Subject unconfirmed",
          row.chapter || "Chapter unclassified"
        ].join(" · ")));
        var badges = el("div","vsh-pyq-owner-badges");
        badges.appendChild(el("span","vsh-pyq-owner-badge is-draft","DRAFT / UNVERIFIED"));
        if (row.is_image_dependent) badges.appendChild(el("span","vsh-pyq-owner-badge is-warning","IMAGE-DEPENDENT · CHECK FIGURE"));
        if (row.year === null || row.year === undefined) badges.appendChild(el("span","vsh-pyq-owner-badge","YEAR UNCONFIRMED"));
        badges.appendChild(el("span","vsh-pyq-owner-badge",row.answer_verification_status || "Answer unverified"));
        card.appendChild(badges);

        var questionNode = el("div","vsh-pyq-owner-question");
        appendSafeMarkup(questionNode,row.question_text);
        if (!questionNode.childNodes.length) questionNode.appendChild(el("p","","Question text is empty."));
        card.appendChild(questionNode);
        if (row.is_image_dependent) card.appendChild(el("p","vsh-pyq-owner-warning",
          "A referenced image/figure is required. Images load only from the original question-image host; unavailable assets remain marked pending."));

        var options = Array.isArray(row.options) ? row.options : [];
        var selected = Object.create(null);
        var optionArea = el("div","vsh-pyq-owner-options");
        if (options.length) {
          options.forEach(function(optionRow,index){
            var key = optionRow && optionRow.key != null ? String(optionRow.key) : String.fromCharCode(65+index);
            var optionText = optionRow && (optionRow.text || optionRow.option_text) ||
              (typeof optionRow === "string" ? optionRow : "");
            var button = el("button","vsh-pyq-owner-option",key + ". " + String(optionText));
            button.type = "button"; button.setAttribute("aria-pressed","false");
            button.addEventListener("click",function(){
              if (row.question_type !== "multiple-correct-mcq") {
                selected = Object.create(null);
                optionArea.querySelectorAll("button").forEach(function(b){
                  b.classList.remove("is-selected"); b.setAttribute("aria-pressed","false");
                });
              }
              if (selected[key]) {
                delete selected[key]; button.classList.remove("is-selected"); button.setAttribute("aria-pressed","false");
              } else {
                selected[key] = true; button.classList.add("is-selected"); button.setAttribute("aria-pressed","true");
              }
            });
            optionArea.appendChild(button);
          });
          card.appendChild(optionArea);
        } else {
          card.appendChild(el("p","vsh-pyq-owner-warning","Structured options are not available for this record."));
        }

        var answer = row.correct_answer && typeof row.correct_answer === "object" ? row.correct_answer : {};
        var answerKeys = answer.kind === "option_keys" && Array.isArray(answer.keys)
          ? answer.keys.map(function(value){return String(value).toUpperCase();}) : [];
        var usableAnswer = answerKeys.length > 0 && answerKeys.every(function(key){
          return options.some(function(optionRow,index){
            var optionKey = optionRow && optionRow.key != null ? String(optionRow.key).toUpperCase() : String.fromCharCode(65+index);
            return optionKey === key;
          });
        });
        var actions = el("div","vsh-pyq-owner-actions");
        var check = el("button","vsh-pyq-owner-button","Check against staged key");
        check.type = "button";
        var feedback = el("p","vsh-pyq-owner-feedback");
        feedback.hidden = true;
        if (!usableAnswer || !options.length) {
          check.disabled = true; feedback.hidden = false;
          feedback.textContent = "No structurally usable answer key is attached. Answer pending.";
        }
        check.addEventListener("click",function(){
          var chosen = Object.keys(selected).sort();
          var expected = answerKeys.slice().sort();
          feedback.hidden = false;
          if (!chosen.length) { feedback.textContent = "Select an option first."; return; }
          var match = chosen.length === expected.length && chosen.every(function(k,i){return k===expected[i];});
          feedback.textContent = (match ? "Your selection matches" : "Your selection does not match") +
            " the stored staged key (" + expected.join(", ") +
            "). This key is UNVERIFIED and is not an official correctness result.";
        });
        actions.appendChild(check); actions.appendChild(feedback);
        card.appendChild(actions);

        var details = document.createElement("details");
        details.className = "vsh-pyq-owner-solution";
        var summary = document.createElement("summary");
        summary.textContent = "Show imported solution (unverified)";
        details.appendChild(summary);
        var solution = el("div","vsh-pyq-owner-solution-content");
        if (row.solution) appendSafeMarkup(solution,row.solution);
        else solution.textContent = "No solution supplied in this staging record.";
        details.appendChild(solution);
        card.appendChild(details);
        var source = safeUrl(row.source_url);
        if (source) {
          var sourceLink = el("a","vsh-pyq-owner-source","Open source record ↗");
          sourceLink.href = source; sourceLink.target = "_blank"; sourceLink.rel = "noopener noreferrer";
          card.appendChild(sourceLink);
        }
        return card;
      }
      async function loadPage(isUnlockAttempt) {
        if (!ownerKey || loading) return;
        loading = true; previous.disabled = true; next.disabled = true;
        status.textContent = "Loading a 20-question page from private staging…";
        list.textContent = "";
        try {
          var body = {
            page: page + 1,
            subject: subject.value === "all" ? null : subject.value,
            year: year.value === "all" ? null : Number(year.value),
            chapter: chapter.value.trim(),
            status: statusFilter.value
          };
          var endpoint = String(config.url || "").replace(/\/+$/, "") + "/functions/v1/vsh-owner-pyq";
          var response = await fetch(endpoint,{
            method:"POST",mode:"cors",credentials:"omit",cache:"no-store",
            headers:{
              apikey:config.publishableKey,
              "Content-Type":"application/json",
              "x-vsh-owner-key":ownerKey
            },
            body:JSON.stringify(body)
          });
          if (!response.ok) {
            var details = await response.text();
            throw new Error(response.status===401 || response.status===403
              ? "Owner key rejected. Check the key and try again."
              : "Private bank request failed ("+response.status+"): "+details.slice(0,180));
          }
          var payload = await response.json();
          if (!payload || !Array.isArray(payload.rows) || !Number.isFinite(Number(payload.totalCount))) {
            throw new Error("The private bank returned an invalid response.");
          }
          total = Number(payload.totalCount || 0);
          if (!unlocked) {
            unlocked = true; keyLabel.hidden = true; unlock.hidden = true; lock.hidden = false;
            try { global.sessionStorage.setItem(sessionName,ownerKey); } catch (storageError) {}
          }
          payload.rows.forEach(function(row){list.appendChild(renderQuestion(row));});
          if (!payload.rows.length) list.appendChild(el("p","vsh-pyq-empty","No staged records match these filters."));
          var pages = Math.max(1,Number(payload.pageCount || Math.ceil(total/pageSize)));
          count.textContent = total.toLocaleString()+" staged record(s) · 20 per page";
          pageLabel.textContent = "Page "+(page+1)+" of "+pages;
          status.textContent = (payload.answerDisclosure || "Private staging loaded; candidate answers remain unverified.")+" Showing "+payload.rows.length+" record(s).";
          if (global.MathJax && typeof global.MathJax.typesetPromise === "function") {
            global.MathJax.typesetPromise([list]).catch(function(){});
          }
        } catch(error) {
          status.textContent = String(error && error.message || "Private staging could not be loaded.");
          if (isUnlockAttempt) {
            ownerKey = ""; unlocked = false;
            try { global.sessionStorage.removeItem(sessionName); } catch (storageError) {}
            keyInput.focus();
          }
          list.textContent = "";
          list.appendChild(el("p","vsh-pyq-empty","Private records were not loaded. The public question feed and private staging records remain separate."));
        } finally {
          loading = false;
          previous.disabled = !unlocked || page <= 0;
          next.disabled = !unlocked || (page+1)*pageSize >= total;
        }
      }
      unlock.addEventListener("click",function(){
        if (!/^[0-9a-f]{64}$/.test(keyInput.value.trim())) {
          status.textContent = "Enter the 64-character owner key."; keyInput.focus(); return;
        }
        ownerKey = keyInput.value.trim(); page = 0; loadPage(true);
      });
      keyInput.addEventListener("keydown",function(event){if(event.key==="Enter") unlock.click();});
      lock.addEventListener("click",function(){
        unlocked=false; ownerKey=""; total=0; page=0; keyInput.value="";
        keyLabel.hidden=false; unlock.hidden=false; lock.hidden=true;
        list.textContent=""; count.textContent="No records loaded"; pageLabel.textContent="Page 1";
        status.textContent="Locked. Private page data cleared from this view.";
        try { global.sessionStorage.removeItem(sessionName); } catch (storageError) {}
      });
      [subject,year,chapter,statusFilter].forEach(function(node){
        node.addEventListener("change",function(){if(!unlocked)return;page=0;loadPage(false);});
      });
      previous.addEventListener("click",function(){if(!unlocked||page<=0||loading)return;page--;loadPage(false);});
      next.addEventListener("click",function(){if(!unlocked||(page+1)*pageSize>=total||loading)return;page++;loadPage(false);});
      try {
        var saved = global.sessionStorage.getItem(sessionName) || "";
        if (/^[0-9a-f]{64}$/.test(saved)) { ownerKey=saved; loadPage(true); }
      } catch (storageError) {}
      return panel;
    }

    var ownerAccordion = el("details","vsh-pyq-secondary-tools vsh-pyq-owner-accordion");
    ownerAccordion.appendChild(el("summary","","Owner / Private Staging Review"));
    var ownerPracticePanel = buildOwnerPracticePanel();
    ownerAccordion.appendChild(ownerPracticePanel);
    progressPanel.appendChild(ownerAccordion);

    var studyRoomAccordion = el("details","vsh-pyq-secondary-tools vsh-pyq-study-room-accordion");
    studyRoomAccordion.appendChild(el("summary","","Study Room"));
    var friendPanel = el("section","vsh-pyq-friend-panel");
    friendPanel.id = "vsh-pyq-social-root";
    studyRoomAccordion.appendChild(friendPanel);
    if (global.VSHPYQSocial && typeof global.VSHPYQSocial.render === "function") {
      global.VSHPYQSocial.render(friendPanel);
    } else {
      friendPanel.appendChild(el("h3", "", "Study with a friend"));
      friendPanel.appendChild(el("p", "vsh-pyq-social-muted", "The online room module is loading. Local question practice remains available."));
    }

    var yearTrendPanel = el("section", "vsh-pyq-trend vsh-pyq-year-trend");
    yearTrendPanel.appendChild(el("h3", "", "Published questions by year"));
    yearTrendPanel.appendChild(el("p", "vsh-pyq-social-muted", "Distribution of published question rows returned by Supabase; this is not a measure of total exam-question volume."));
    var yearTrendList = el("div", "vsh-pyq-year-trend-list");
    yearTrendPanel.appendChild(yearTrendList);
    progressPanel.appendChild(yearTrendPanel);
    function renderYearTrend(records) {
      yearTrendList.textContent = "";
      var countsByYear = {};
      (Array.isArray(records) ? records : []).forEach(function (question) {
        var yearValue = Number(question.year);
        if (Number.isInteger(yearValue) && yearValue >= 2006 && yearValue <= 2026) countsByYear[yearValue] = (countsByYear[yearValue] || 0) + 1;
      });
      var years = Object.keys(countsByYear).map(Number).sort(function (a, b) { return b - a; });
      if (!years.length) {
        yearTrendList.appendChild(el("p", "vsh-pyq-empty", remoteLoadState === "loading" ? "Loading year distribution…" : "No year metadata is available from the published feed."));
        return;
      }
      var maximum = Math.max.apply(Math, years.map(function (yearValue) { return countsByYear[yearValue]; }).concat([1]));
      years.forEach(function (yearValue) {
        var row = el("div", "vsh-pyq-trend-row");
        row.appendChild(el("span", "vsh-pyq-trend-year", String(yearValue)));
        var track = el("span", "vsh-pyq-trend-track");
        var bar = el("span", "vsh-pyq-trend-bar");
        bar.style.width = (countsByYear[yearValue] / maximum * 100) + "%";
        track.appendChild(bar);
        row.appendChild(track);
        row.appendChild(el("strong", "vsh-pyq-trend-value", countsByYear[yearValue].toLocaleString()));
        yearTrendList.appendChild(row);
      });
    }
    progressPanel.appendChild(studyRoomAccordion);
    var verifiedBankLink = el("a","vsh-pyq-verified-bank-link","Open the standalone reviewed question feed ↗");
    verifiedBankLink.href = "./pyq-verified.html";
    progressPanel.appendChild(verifiedBankLink);
    renderYearTrend(allQuestionRecords());

    // Keep the historical archive discoverable without implying that linked PDFs
    // have been imported into the searchable, offline question bank.
    var archive = el("section", "vsh-pyq-trend vsh-pyq-archive-index");
    archive.appendChild(el("h3","","Paper source index"));
    archive.appendChild(el("p", "", "Paper-level source links with exam, year, paper and language metadata. These links do not mean each question has been imported into the searchable bank."));
    var archiveFilters = el("div", "vsh-pyq-controls vsh-pyq-archive-filters");
    archiveFilters.appendChild(makeSelect("Exam track", "vsh-pyq-archive-exam", [
      {value:"all",label:"All tracks"},
      {value:"iit-jee",label:"IIT-JEE"},
      {value:"aieee",label:"AIEEE"},
      {value:"jee-main",label:"JEE Main"},
      {value:"jee-advanced",label:"JEE Advanced"}
    ]));
    var archiveYearOptions = [{value:"all",label:"All years"}];
    for (var sourceYear = 2026; sourceYear >= 2006; sourceYear--) archiveYearOptions.push({value:String(sourceYear),label:String(sourceYear)});
    archiveFilters.appendChild(makeSelect("Year", "vsh-pyq-archive-year", archiveYearOptions));
    archive.appendChild(archiveFilters);
    var archiveStatus = el("p", "vsh-pyq-social-muted", "Loading official and secondary archive references…");
    archiveStatus.setAttribute("role", "status");
    var archiveList = el("div", "vsh-pyq-archive-list");
    archiveList.setAttribute("aria-live", "polite");
    archive.appendChild(archiveStatus);
    archive.appendChild(archiveList);
    function drawArchive(records, locators) {
      archiveList.textContent = "";
      var selectedExam = archiveFilters.querySelector("#vsh-pyq-archive-exam").value;
      var selectedYear = archiveFilters.querySelector("#vsh-pyq-archive-year").value;
      var items = records.filter(function (record) {
        return (selectedExam === "all" || record.examId === selectedExam) &&
          (selectedYear === "all" || String(record.year) === selectedYear);
      }).concat(locators.filter(function (record) {
        return (selectedExam === "all" || record.examId === selectedExam) &&
          (selectedYear === "all" || String(record.year) === selectedYear);
      }));
      items.sort(function (a,b) {
        return b.year-a.year || String(a.examId).localeCompare(String(b.examId)) || String(a.paper || a.resourceType).localeCompare(String(b.paper || b.resourceType));
      });
      archiveStatus.textContent = items.length
        ? items.length + " source record(s) · imported question records from this index: 0"
        : "No paper-source record is listed for these filters. This is not proof that the exam had no paper.";
      items.forEach(function (record) {
        var row = el("div", "vsh-pyq-archive-row");
        var title = [record.year, record.examId.toUpperCase(), record.paper || record.resourceType, record.language && record.language !== "source language not labelled in archive" ? record.language : ""].filter(Boolean).join(" · ");
        var link = el("a", "vsh-pyq-source-link", title + " ↗");
        link.href = record.sourceUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        row.appendChild(link);
        var type = record.sourceAuthority || record.status || "source index";
        row.appendChild(el("small", "vsh-pyq-archive-authority", type + " · link only"));
        archiveList.appendChild(row);
      });
    }
    var archiveExam = archiveFilters.querySelector("#vsh-pyq-archive-exam");
    var archiveYear = archiveFilters.querySelector("#vsh-pyq-archive-year");
    function refreshArchive() { if (window.VSHPYQ_PAPER_SOURCES) drawArchive(window.VSHPYQ_PAPER_SOURCES.papers, window.VSHPYQ_PAPER_SOURCES.yearLevelLocators); }
    archiveExam.addEventListener("change", refreshArchive);
    archiveYear.addEventListener("change", refreshArchive);
    global.fetch("./data/jee-main/pyq/paper-source-index-2006-2026.json")
      .then(function (response) { if (!response.ok) throw new Error("Paper-source index request failed."); return response.json(); })
      .then(function (data) {
        global.VSHPYQ_PAPER_SOURCES = data;
        refreshArchive();
      })
      .catch(function () {
        archiveStatus.textContent = "The paper-source index could not be loaded. Published PYQ practice remains available when Supabase is reachable.";
      });
    var archiveAccordion = el("details","vsh-pyq-secondary-tools vsh-pyq-archive-accordion");
    archiveAccordion.appendChild(el("summary","","Historical Paper Archive · 2006–2026"));
    archiveAccordion.appendChild(archive);
    progressPanel.appendChild(archiveAccordion);

    return wrapper;
  }

  global.VSHPYQ = { render: render };
})(window, document);
