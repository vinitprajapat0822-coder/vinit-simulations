/* Private staged-question practice extension. Owner key stays in memory only. */
(function (global, document) {
  "use strict";

  var PANEL_ID = "vsh-pyq-owner-private";
  var PAGE_SIZE = 20;
  var ownerKey = "";
  var currentPage = 1;
  var currentRows = [];
  var totalCount = 0;
  var busy = false;

  function create(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function safeUrl(value) {
    try {
      var url = new URL(String(value || ""));
      return url.protocol === "https:" ? url.href : "";
    } catch (_) {
      return "";
    }
  }

  function questionPlainText(markup) {
    var parser = new DOMParser();
    var parsed = parser.parseFromString(String(markup || ""), "text/html");
    parsed.querySelectorAll("script,style,noscript,iframe,object,embed,svg,video,audio").forEach(function (node) {
      node.remove();
    });
    parsed.querySelectorAll("img").forEach(function (node) {
      node.replaceWith(parsed.createTextNode(" [image/diagram pending] "));
    });
    return (parsed.body.textContent || "").replace(/\s+/g, " ").trim();
  }

  function answerKeys(row) {
    var answer = row && row.correct_answer && typeof row.correct_answer === "object" ? row.correct_answer : {};
    return Array.isArray(answer.keys) ? answer.keys.map(function (key) { return String(key).trim().toUpperCase(); }).filter(Boolean) : [];
  }

  function renderQuestion(row, index) {
    var card = create("article", "vsh-pyq-owner-card");
    var meta = create("div", "vsh-pyq-owner-meta");
    var verified = row.verification_status === "verified";
    meta.appendChild(create("span", "vsh-pyq-owner-badge " + (verified ? "is-reviewed" : "is-draft"),
      verified ? "Verified status" : "DRAFT / UNVERIFIED"));
    meta.appendChild(create("span", "vsh-pyq-owner-tag", row.subject || "Subject unconfirmed"));
    meta.appendChild(create("span", "vsh-pyq-owner-tag", row.year == null ? "Year unconfirmed" : String(row.year)));
    meta.appendChild(create("span", "vsh-pyq-owner-tag", row.exam_type || "Exam unconfirmed"));
    card.appendChild(meta);

    var chapter = create("p", "vsh-pyq-owner-chapter", (row.chapter || "Chapter unclassified") + " · " + (row.question_type || "Type unclassified"));
    card.appendChild(chapter);
    card.appendChild(create("p", "vsh-pyq-owner-question", questionPlainText(row.question_text)));

    if (row.is_image_dependent || /<img\b/i.test(String(row.question_text || ""))) {
      card.appendChild(create("p", "vsh-pyq-owner-warning", "Image / diagram required — pending. This item may be incomplete without its original figure."));
    }
    if (row.needs_manual_review || !verified) {
      card.appendChild(create("p", "vsh-pyq-owner-warning is-muted", "Manual review pending. Do not treat the stored answer or solution as official."));
    }

    var options = Array.isArray(row.options) ? row.options : [];
    var selectedKeys = [];
    var isMulti = row.question_type === "multiple-correct-mcq";
    if (options.length) {
      var optionList = create("div", "vsh-pyq-owner-options");
      options.forEach(function (option, optionIndex) {
        var key = option && option.key != null ? String(option.key).toUpperCase() : String.fromCharCode(65 + optionIndex);
        var label = typeof option === "string" ? option : String((option && (option.text || option.option_text)) || "");
        var choice = create("button", "vsh-pyq-owner-option", key + ". " + label);
        choice.type = "button";
        choice.setAttribute("aria-pressed", "false");
        choice.addEventListener("click", function () {
          if (isMulti) {
            var selectedIndex = selectedKeys.indexOf(key);
            if (selectedIndex >= 0) selectedKeys.splice(selectedIndex, 1);
            else selectedKeys.push(key);
          } else {
            selectedKeys = [key];
          }
          optionList.querySelectorAll("button").forEach(function (button) {
            var buttonKey = button.textContent.split(".")[0].trim().toUpperCase();
            var selected = selectedKeys.indexOf(buttonKey) >= 0;
            button.classList.toggle("is-selected", selected);
            button.setAttribute("aria-pressed", selected ? "true" : "false");
          });
        });
        optionList.appendChild(choice);
      });
      card.appendChild(optionList);
    } else {
      card.appendChild(create("p", "vsh-pyq-owner-note", "No selectable options were extracted for this record."));
    }

    var reveal = create("button", "vsh-pyq-owner-reveal", "Reveal stored candidate answer / solution");
    reveal.type = "button";
    var disclosure = create("div", "vsh-pyq-owner-disclosure");
    disclosure.hidden = true;
    reveal.addEventListener("click", function () {
      if (!disclosure.hidden) {
        disclosure.hidden = true;
        reveal.textContent = "Reveal stored candidate answer / solution";
        return;
      }
      disclosure.textContent = "";
      var keys = answerKeys(row);
      if (row.has_candidate_answer && keys.length) {
        var answerLine = create("p", "vsh-pyq-owner-answer", "Stored candidate key (UNVERIFIED): " + keys.join(", "));
        disclosure.appendChild(answerLine);
        if (selectedKeys.length) {
          disclosure.appendChild(create("p", "vsh-pyq-owner-note",
            "Your selected option: " + selectedKeys.join(", ") + ". Compare it with the candidate key yourself; no correctness score is recorded."));
        }
      } else {
        disclosure.appendChild(create("p", "vsh-pyq-owner-answer", "No valid stored answer is available for this record."));
      }
      if (row.solution && String(row.solution).trim()) {
        disclosure.appendChild(create("p", "vsh-pyq-owner-solution-label", "Stored solution / explanation · UNVERIFIED"));
        disclosure.appendChild(create("p", "vsh-pyq-owner-solution", questionPlainText(row.solution)));
      } else {
        disclosure.appendChild(create("p", "vsh-pyq-owner-note", "No solution is stored for this record."));
      }
      disclosure.appendChild(create("p", "vsh-pyq-owner-warning", "This is an unverified candidate, not an official answer key."));
      disclosure.hidden = false;
      reveal.textContent = "Hide stored candidate answer / solution";
    });

    card.appendChild(reveal);
    card.appendChild(disclosure);
    var source = safeUrl(row.source_url);
    if (source) {
      var link = create("a", "vsh-pyq-owner-source", "Open stored source reference ↗");
      link.href = source;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      card.appendChild(link);
    }
    card.setAttribute("data-question-index", String(index));
    return card;
  }

  function mount() {
    var root = document.getElementById("vsh-pyq-root");
    if (!root || document.getElementById(PANEL_ID)) return;

    var panel = create("section", "vsh-pyq-owner-panel");
    panel.id = PANEL_ID;
    panel.setAttribute("aria-labelledby", "vsh-pyq-owner-title");

    var heading = create("div", "vsh-pyq-owner-heading");
    heading.appendChild(create("span", "vsh-pyq-owner-eyebrow", "RESTRICTED REVIEW WORKSPACE"));
    heading.appendChild(create("h3", "", "Private / Owner Practice Mode"));
    heading.appendChild(create("p", "", "Browse staged candidates without changing their verification status. Only the owner-key protected server endpoint can read the staging table."));
    panel.appendChild(heading);

    var keyForm = create("form", "vsh-pyq-owner-key-form");
    var keyLabel = create("label", "vsh-pyq-owner-key-label");
    keyLabel.appendChild(create("span", "", "Owner review key"));
    var keyInput = create("input", "vsh-pyq-owner-key-input");
    keyInput.type = "password";
    keyInput.autocomplete = "off";
    keyInput.autocapitalize = "none";
    keyInput.spellcheck = false;
    keyInput.required = true;
    keyInput.maxLength = 64;
    keyInput.minLength = 64;
    keyInput.placeholder = "Paste your 64-character owner key";
    keyLabel.appendChild(keyInput);
    keyForm.appendChild(keyLabel);
    var unlockButton = create("button", "vsh-pyq-owner-unlock", "Unlock private practice");
    unlockButton.type = "submit";
    keyForm.appendChild(unlockButton);
    panel.appendChild(keyForm);

    var toolbar = create("div", "vsh-pyq-owner-toolbar");
    toolbar.hidden = true;
    var filterForm = create("form", "vsh-pyq-owner-filters");

    function addFilter(label, id, options) {
      var wrap = create("label", "vsh-pyq-owner-field");
      wrap.appendChild(create("span", "", label));
      var control = document.createElement("select");
      control.id = id;
      options.forEach(function (item) {
        var option = document.createElement("option");
        option.value = item.value;
        option.textContent = item.label;
        control.appendChild(option);
      });
      wrap.appendChild(control);
      filterForm.appendChild(wrap);
      return control;
    }

    var subject = addFilter("Subject", "vsh-pyq-owner-subject", [
      {value:"",label:"All subjects"},
      {value:"Physics",label:"Physics"},
      {value:"Chemistry",label:"Chemistry"},
      {value:"Mathematics",label:"Mathematics"}
    ]);
    var status = addFilter("Staging status", "vsh-pyq-owner-status", [
      {value:"all-staged",label:"All staged"},
      {value:"text-only-complete",label:"Text-only complete"},
      {value:"image-dependent",label:"Image-dependent"},
      {value:"missing-answer",label:"Missing / invalid answer"}
    ]);

    var yearWrap = create("label", "vsh-pyq-owner-field");
    yearWrap.appendChild(create("span", "", "Year (blank = all, unknown years included)"));
    var year = create("input", "vsh-pyq-owner-input");
    year.type = "number";
    year.min = "2006";
    year.max = "2026";
    year.step = "1";
    year.placeholder = "All years";
    yearWrap.appendChild(year);
    filterForm.appendChild(yearWrap);

    var chapterWrap = create("label", "vsh-pyq-owner-field");
    chapterWrap.appendChild(create("span", "", "Chapter contains"));
    var chapter = create("input", "vsh-pyq-owner-input");
    chapter.type = "search";
    chapter.maxLength = 120;
    chapter.placeholder = "e.g. Electrostatics";
    chapterWrap.appendChild(chapter);
    filterForm.appendChild(chapterWrap);

    var filterActions = create("div", "vsh-pyq-owner-filter-actions");
    var applyButton = create("button", "vsh-pyq-owner-unlock", "Apply filters");
    applyButton.type = "submit";
    filterActions.appendChild(applyButton);
    var lockButton = create("button", "vsh-pyq-owner-lock", "Lock");
    lockButton.type = "button";
    filterActions.appendChild(lockButton);
    filterForm.appendChild(filterActions);
    toolbar.appendChild(filterForm);

    var statusLine = create("p", "vsh-pyq-owner-status", "Enter the owner key to unlock the staged practice feed.");
    statusLine.setAttribute("role", "status");
    statusLine.setAttribute("aria-live", "polite");
    panel.appendChild(statusLine);

    var results = create("div", "vsh-pyq-owner-results");
    results.setAttribute("aria-live", "polite");
    var pager = create("nav", "vsh-pyq-owner-pager");
    pager.setAttribute("aria-label", "Private staged question pages");
    var previous = create("button", "vsh-pyq-owner-lock", "Previous");
    previous.type = "button";
    var pageLabel = create("span", "", "Page 1");
    var next = create("button", "vsh-pyq-owner-lock", "Next");
    next.type = "button";
    pager.appendChild(previous);
    pager.appendChild(pageLabel);
    pager.appendChild(next);
    toolbar.appendChild(results);
    toolbar.appendChild(pager);
    panel.appendChild(toolbar);

    var note = create("p", "vsh-pyq-owner-footer",
      "Private staged feed only · 20 records per request · candidate keys and stored explanations remain unverified · no row is promoted or published by this mode.");
    panel.appendChild(note);

    var controls = root.querySelector(".vsh-pyq-controls");
    if (controls && controls.parentNode === root) root.insertBefore(panel, controls);
    else root.appendChild(panel);

    function currentFilters() {
      return {
        page: currentPage,
        subject: subject.value,
        year: year.value,
        chapter: chapter.value.trim(),
        status: status.value
      };
    }

    async function loadPage() {
      if (busy || !ownerKey) return;
      if (!global.VSH_SUPABASE_CONFIG ||
          !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(String(global.VSH_SUPABASE_CONFIG.url || "")) ||
          !String(global.VSH_SUPABASE_CONFIG.publishableKey || "")) {
        statusLine.textContent = "Supabase browser configuration is missing. The private staging table has not been queried.";
        return;
      }
      busy = true;
      applyButton.disabled = true;
      previous.disabled = true;
      next.disabled = true;
      statusLine.textContent = "Loading one private page of staged questions…";
      results.textContent = "";

      try {
        var response = await fetch(String(global.VSH_SUPABASE_CONFIG.url).replace(/\/+$/, "") + "/functions/v1/vsh-owner-pyq", {
          method: "POST",
          headers: {
            "apikey": global.VSH_SUPABASE_CONFIG.publishableKey,
            "Content-Type": "application/json",
            "x-vsh-owner-key": ownerKey
          },
          body: JSON.stringify(currentFilters()),
          cache: "no-store"
        });

        var payload = await response.json().catch(function () { return {}; });
        if (response.status === 401) {
          ownerKey = "";
          toolbar.hidden = true;
          keyForm.hidden = false;
          statusLine.textContent = "Owner key rejected. The private session is locked.";
          busy = false;
          applyButton.disabled = false;
          return;
        }
        if (!response.ok) {
          throw new Error(payload.error || ("Private practice endpoint returned HTTP " + response.status + "."));
        }

        currentRows = Array.isArray(payload.rows) ? payload.rows : [];
        totalCount = Number(payload.totalCount || 0);
        currentRows.forEach(function (row, index) {
          results.appendChild(renderQuestion(row, index));
        });

        var pages = Math.max(1, Number(payload.pageCount || Math.ceil(totalCount / PAGE_SIZE)));
        var first = totalCount ? ((currentPage - 1) * PAGE_SIZE + 1) : 0;
        var last = Math.min(currentPage * PAGE_SIZE, totalCount);
        statusLine.textContent = totalCount
          ? "Showing " + first + "–" + last + " of " + totalCount.toLocaleString() + " staged candidates. Every record remains a draft unless independently reviewed."
          : "No staged candidates match these filters.";
        if (!currentRows.length) results.appendChild(create("p", "vsh-pyq-owner-empty", "No questions on this page."));
        pageLabel.textContent = "Page " + currentPage + " of " + pages;
        previous.disabled = currentPage <= 1;
        next.disabled = currentPage >= pages;
      } catch (error) {
        statusLine.textContent = "Private practice unavailable. " + String(error && error.message || "Request failed.");
        results.textContent = "";
      } finally {
        busy = false;
        applyButton.disabled = false;
      }
    }

    keyForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var candidate = keyInput.value.trim();
      keyInput.value = "";
      if (!/^[a-f0-9]{64}$/i.test(candidate)) {
        statusLine.textContent = "Enter the 64-character owner key.";
        return;
      }
      ownerKey = candidate;
      currentPage = 1;
      keyForm.hidden = true;
      toolbar.hidden = false;
      loadPage();
    });

    filterForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (year.value && (!Number.isInteger(Number(year.value)) || Number(year.value) < 2006 || Number(year.value) > 2026)) {
        statusLine.textContent = "Year must be between 2006 and 2026, or left blank.";
        return;
      }
      currentPage = 1;
      loadPage();
    });

    previous.addEventListener("click", function () {
      if (currentPage > 1) { currentPage -= 1; loadPage(); }
    });
    next.addEventListener("click", function () {
      if (currentPage * PAGE_SIZE < totalCount) { currentPage += 1; loadPage(); }
    });
    lockButton.addEventListener("click", function () {
      ownerKey = "";
      currentRows = [];
      totalCount = 0;
      currentPage = 1;
      results.textContent = "";
      toolbar.hidden = true;
      keyForm.hidden = false;
      keyInput.value = "";
      statusLine.textContent = "Private session locked. The owner key was cleared from memory.";
    });
  }

  document.addEventListener("vsh-pyq-rendered", mount);
  var observer = new MutationObserver(mount);
  if (document.body) observer.observe(document.body, { childList: true, subtree: true });
  mount();
})(window, document);
