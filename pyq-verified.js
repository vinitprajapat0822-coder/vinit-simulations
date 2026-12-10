(function () {
  "use strict";

  var PAGE_SIZE = 20;
  var config = window.VSH_SUPABASE_CONFIG || {};
  var statusNode = document.getElementById("bank-status");
  var countNode = document.getElementById("bank-count");
  var listNode = document.getElementById("question-list");
  var subjectNode = document.getElementById("filter-subject");
  var yearNode = document.getElementById("filter-year");
  var chapterNode = document.getElementById("filter-chapter");
  var activeFiltersNode = document.getElementById("active-filters");
  var clearFiltersButton = document.getElementById("clear-all-filters");
  var previousButton = document.getElementById("previous-page");
  var nextButton = document.getElementById("next-page");
  var pageLabel = document.getElementById("page-label");
  var pageIndex = 0;
  var exactCount = null;
  var countAvailable = false;
  var loading = false;
  var reloadQueued = false;
  var chapterRequestId = 0;

  function status(value) {
    statusNode.textContent = value;
  }

  function text(parent, tag, className, value) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value == null ? "" : String(value);
    parent.appendChild(node);
    return node;
  }

  function endpoint(path) {
    return String(config.url).replace(/\\/+$/, "") + path;
  }

  function headers(range, json) {
    var result = { apikey: config.publishableKey, Accept: "application/json" };
    if (range) {
      result.Prefer = "count=exact";
      result["Range-Unit"] = "items";
      result.Range = range;
    }
    if (json) result["Content-Type"] = "application/json";
    return result;
  }

  async function fetchRows(params, range) {
    var response = await fetch(
      endpoint("/rest/v1/pyq_verified_questions") + "?" + params.toString(),
      { headers: headers(range, false) }
    );
    if (!response.ok) {
      throw new Error("Supabase HTTP " + response.status + ": " +
        (await response.text()).slice(0, 220));
    }
    var contentRange = response.headers.get("content-range") || "";
    var match = contentRange.match(/\\/(\\d+|\\*)$/);
    var total = match && match[1] !== "*" ? Number(match[1]) : null;
    var rows = await response.json();
    return {
      rows: rows,
      total: Number.isSafeInteger(total) && total >= 0 ? total : null
    };
  }

  async function rpc(path, payload) {
    var response = await fetch(endpoint(path), {
      method: "POST",
      headers: headers(null, true),
      body: JSON.stringify(payload)
    });
    var raw = await response.text();
    var data = {};
    try { data = raw ? JSON.parse(raw) : {}; }
    catch (error) { data = { message: raw }; }
    if (!response.ok) {
      throw new Error("RPC HTTP " + response.status + ": " +
        (data.message || raw.slice(0, 220)));
    }
    return data;
  }

  function currentFilters() {
    var filters = [];
    if (subjectNode.value) filters.push("Subject: " + subjectNode.value);
    if (yearNode.value) filters.push("Year: " + yearNode.value);
    if (chapterNode.value) filters.push("Chapter: " + chapterNode.value);
    return filters;
  }

  function updateActiveFilters() {
    var filters = currentFilters();
    activeFiltersNode.textContent = filters.length
      ? "Active filters: " + filters.join(" · ")
      : "Active filters: None (showing all subjects, years and chapters)";
    clearFiltersButton.disabled = filters.length === 0;
  }

  function optText(option) {
    return typeof option === "string"
      ? option
      : (option && (option.text || option.option_text)) || "";
  }

  function answerControls(row, card) {
    var section = document.createElement("section");
    section.className = "answer-section";
    text(section, "h3", "", "Your answer");
    var choices = document.createElement("div");
    choices.className = "answer-choices";
    var numeric = null;
    var options = Array.isArray(row.options) ? row.options : [];

    if (row.question_type === "numerical-value" || row.question_type === "integer") {
      var numericLabel = text(choices, "label", "numeric-label", "Enter your numeric answer");
      numeric = document.createElement("input");
      numeric.type = "text";
      numeric.inputMode = "decimal";
      numeric.maxLength = 120;
      numeric.autocomplete = "off";
      numeric.className = "numeric-answer";
      numeric.setAttribute("aria-label", "Numeric answer");
      numericLabel.appendChild(numeric);
    } else {
      var multiple = row.question_type === "multiple-correct-mcq";
      options.forEach(function (option) {
        var key = option && option.key ? String(option.key) : "";
        var label = document.createElement("label");
        label.className = "choice";
        var input = document.createElement("input");
        input.type = multiple ? "checkbox" : "radio";
        input.name = "answer-" + row.id;
        input.value = key;
        label.appendChild(input);
        text(label, "span", "choice-key", key);
        text(label, "span", "choice-text", optText(option));
        choices.appendChild(label);
      });
      if (multiple) text(section, "p", "hint", "Select every option you think is correct.");
    }

    section.appendChild(choices);
    var actions = document.createElement("div");
    actions.className = "card-actions";
    var button = text(actions, "button", "primary-button answer-check", "Check Answer");
    button.type = "button";
    var feedback = text(actions, "p", "answer-feedback", "");
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");

    button.addEventListener("click", async function () {
      var selected = numeric
        ? numeric.value.trim()
        : Array.from(choices.querySelectorAll("input:checked"))
          .map(function (input) { return input.value; }).filter(Boolean).join(",");
      if (!selected) {
        feedback.className = "answer-feedback error";
        feedback.textContent = "Select or enter an answer first.";
        return;
      }
      button.disabled = true;
      feedback.textContent = "Checking this question…";
      try {
        var result = await rpc("/rest/v1/rpc/check_pyq_answer", {
          p_question_id: row.id,
          p_selected_answer: selected
        });
        var available = result.available === true || typeof result.is_correct === "boolean";
        var correct = typeof result.is_correct === "boolean"
          ? result.is_correct : result.correct;
        if (!available || typeof correct !== "boolean") {
          feedback.className = "answer-feedback error";
          feedback.textContent = "Answer checking is unavailable for this unreleased record.";
        } else if (correct) {
          feedback.className = "answer-feedback success";
          feedback.textContent = "Correct.";
        } else {
          feedback.className = "answer-feedback error";
          feedback.textContent = "Not correct. Review the method and try again.";
        }
      } catch (error) {
        feedback.className = "answer-feedback error";
        feedback.textContent = "Could not check this answer. " + error.message;
      } finally {
        button.disabled = false;
      }
    });

    section.appendChild(actions);
    card.appendChild(section);
  }

  function reportControls(row, card) {
    var wrap = document.createElement("section");
    wrap.className = "report-section issue-report";
    var toggle = text(wrap, "button", "text-button", "Report an Issue");
    toggle.type = "button";
    var panel = document.createElement("div");
    panel.className = "report-panel";
    panel.hidden = true;

    var typeLabel = text(panel, "label", "", "Issue type");
    var select = document.createElement("select");
    [
      ["typo", "Typo / question text"],
      ["wrong-options", "Incorrect or missing options"],
      ["formatting", "Formatting / notation"],
      ["answer-disagreement", "Answer-key disagreement"],
      ["other", "Other"]
    ].forEach(function (item) {
      var option = document.createElement("option");
      option.value = item[0];
      option.textContent = item[1];
      select.appendChild(option);
    });
    typeLabel.appendChild(select);

    var notesLabel = text(panel, "label", "", "Notes (optional, max 500 characters)");
    var notes = document.createElement("textarea");
    notes.maxLength = 500;
    notes.rows = 3;
    notes.placeholder = "Describe the issue briefly.";
    notesLabel.appendChild(notes);

    var send = text(panel, "button", "primary-button", "Send report");
    send.type = "button";
    var feedback = text(panel, "p", "report-feedback", "");
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");

    toggle.addEventListener("click", function () {
      panel.hidden = !panel.hidden;
      toggle.textContent = panel.hidden ? "Report an Issue" : "Close report";
    });
    send.addEventListener("click", async function () {
      send.disabled = true;
      feedback.textContent = "Submitting report…";
      try {
        var result = await rpc("/rest/v1/rpc/report_pyq_issue", {
          p_question_id: row.id,
          p_issue_type: select.value,
          p_notes: notes.value.trim()
        });
        feedback.textContent = result.submitted
          ? "Report submitted. Thank you."
          : (result.message || "Report was not accepted.");
        if (result.submitted) {
          notes.disabled = true;
          select.disabled = true;
        }
      } catch (error) {
        feedback.textContent = "Could not submit report. " + error.message;
      } finally {
        if (!notes.disabled) send.disabled = false;
      }
    });

    [typeLabel, notesLabel, send, feedback].forEach(function (node) {
      panel.appendChild(node);
    });
    wrap.appendChild(panel);
    card.appendChild(wrap);
  }

  function render(row) {
    var card = document.createElement("article");
    card.className = "question-card";
    var meta = [row.subject, row.year, row.chapter, row.exam_type].filter(Boolean);
    if (row.session) meta.push(row.session);
    if (row.shift) meta.push(row.shift);
    if (row.paper_code) meta.push("Paper " + row.paper_code);
    text(card, "p", "question-meta", meta.join(" · "));
    text(card, "p", "key-status", "Community / Unverified Key Practice");
    text(card, "h2", "question-heading", "Question");
    var question = text(card, "p", "question-text", row.question_text);
    question.setAttribute("dir", "auto");

    var options = Array.isArray(row.options) ? row.options : [];
    if (options.length) {
      var list = document.createElement("ol");
      list.className = "options";
      options.forEach(function (option) {
        var key = option && option.key ? String(option.key) : "";
        text(list, "li", "", (key ? key + ". " : "") + optText(option));
      });
      card.appendChild(list);
    }
    answerControls(row, card);
    reportControls(row, card);
    return card;
  }

  function pager(rowsLength) {
    var pages = countAvailable ? Math.max(1, Math.ceil(exactCount / PAGE_SIZE)) : null;
    pageLabel.textContent = countAvailable
      ? "Page " + (pageIndex + 1) + " of " + pages
      : "Page " + (pageIndex + 1) + " · total pages unavailable";
    previousButton.disabled = loading || pageIndex <= 0;
    nextButton.disabled = loading || rowsLength !== PAGE_SIZE ||
      (countAvailable && pageIndex + 1 >= pages);
    countNode.textContent = countAvailable
      ? exactCount + " matching question(s)"
      : "Count unavailable · showing " + rowsLength + " question(s) on this page";
  }

  async function chapters() {
    var requestId = ++chapterRequestId;
    var retainedChapter = chapterNode.value;
    var rows = [];
    var offset = 0;
    chapterNode.disabled = true;
    while (chapterNode.options.length > 1) chapterNode.remove(1);

    try {
      while (offset < 50000) {
        var params = new URLSearchParams({
          select: "chapter",
          chapter: "not.is.null",
          order: "chapter.asc",
          limit: "1000",
          offset: String(offset)
        });
        if (subjectNode.value) params.set("subject", "eq." + subjectNode.value);
        if (yearNode.value) params.set("year", "eq." + yearNode.value);
        var result = await fetchRows(params, offset + "-" + (offset + 999));
        var batch = result.rows || [];
        rows = rows.concat(batch);
        if (batch.length < 1000) break;
        offset += 1000;
      }

      if (requestId !== chapterRequestId) return;
      var names = Array.from(new Set(rows.map(function (row) {
        return row.chapter;
      }).filter(Boolean))).sort(function (a, b) {
        return a.localeCompare(b);
      });
      names.forEach(function (chapter) {
        var option = document.createElement("option");
        option.value = chapter;
        option.textContent = chapter;
        chapterNode.appendChild(option);
      });
      chapterNode.value = names.indexOf(retainedChapter) >= 0 ? retainedChapter : "";
      updateActiveFilters();
    } finally {
      if (requestId === chapterRequestId) chapterNode.disabled = false;
    }
  }

  async function loadCurrentPage() {
    var rowsLength = 0;
    previousButton.disabled = true;
    nextButton.disabled = true;
    status("Loading community questions…");
    countNode.textContent = "";
    listNode.textContent = "";
    exactCount = null;
    countAvailable = false;

    try {
      var params = new URLSearchParams({
        select: "id,exam_type,year,subject,chapter,question_type,question_text,options,session,paper_code,shift,created_at",
        order: "year.desc,created_at.asc",
        limit: String(PAGE_SIZE),
        offset: String(pageIndex * PAGE_SIZE)
      });
      if (subjectNode.value) params.set("subject", "eq." + subjectNode.value);
      if (yearNode.value) params.set("year", "eq." + yearNode.value);
      if (chapterNode.value) params.set("chapter", "eq." + chapterNode.value);

      var start = pageIndex * PAGE_SIZE;
      var result = await fetchRows(params, start + "-" + (start + PAGE_SIZE - 1));
      var rows = Array.isArray(result.rows) ? result.rows : [];
      rowsLength = rows.length;
      exactCount = result.total;
      countAvailable = result.total !== null;

      if (!rows.length) {
        text(listNode, "p", "empty-state",
          "No community questions match these filters. Image-dependent, incomplete-answer and unknown-year rows remain hidden.");
        status(countAvailable
          ? "Public verified bank: 0 matching questions. Only released community practice records are listed."
          : "Count unavailable. No questions were returned for this page; clear filters or retry to check the feed.");
      } else {
        rows.forEach(function (row) { listNode.appendChild(render(row)); });
        status(countAvailable
          ? "Public verified bank: " + exactCount + " matching questions. Only released community practice records are listed."
          : "Public verified bank: count unavailable. Showing " + rows.length +
            " question(s) on page " + (pageIndex + 1) + ".");
      }
    } catch (error) {
      exactCount = null;
      countAvailable = false;
      status("Public verified bank unavailable. " + error.message);
      text(listNode, "p", "empty-state",
        "Check the Supabase project URL, publishable key and public question view.");
    } finally {
      loading = false;
      pager(rowsLength);
    }
  }

  async function load() {
    if (loading) {
      reloadQueued = true;
      return;
    }
    do {
      reloadQueued = false;
      loading = true;
      await loadCurrentPage();
    } while (reloadQueued);
  }

  function years() {
    for (var year = 2026; year >= 2006; year -= 1) {
      var option = document.createElement("option");
      option.value = String(year);
      option.textContent = String(year);
      yearNode.appendChild(option);
    }
  }

  async function refreshChaptersAndLoad() {
    try {
      await chapters();
    } catch (error) {
      status("Chapter filter unavailable: " + error.message);
    }
    load();
  }

  if (!/^https:\\/\\/[a-z0-9-]+\\.supabase\\.co$/i.test(String(config.url || "")) ||
      !String(config.publishableKey || "").trim()) {
    status("Supabase is not configured. Add the project URL and publishable/anon key to vsh-pyq-config.js. Never add a service-role key to browser code.");
    text(listNode, "p", "empty-state",
      "The community practice bank is not connected in this build.");
    return;
  }

  years();
  updateActiveFilters();
  refreshChaptersAndLoad();

  document.getElementById("apply-filters").addEventListener("click", function () {
    pageIndex = 0;
    updateActiveFilters();
    load();
  });

  subjectNode.addEventListener("change", function () {
    chapterNode.value = "";
    pageIndex = 0;
    updateActiveFilters();
    refreshChaptersAndLoad();
  });

  yearNode.addEventListener("change", function () {
    pageIndex = 0;
    updateActiveFilters();
    refreshChaptersAndLoad();
  });

  chapterNode.addEventListener("change", function () {
    pageIndex = 0;
    updateActiveFilters();
    load();
  });

  clearFiltersButton.addEventListener("click", function () {
    subjectNode.value = "";
    yearNode.value = "";
    chapterNode.value = "";
    pageIndex = 0;
    updateActiveFilters();
    refreshChaptersAndLoad();
  });

  previousButton.addEventListener("click", function () {
    if (pageIndex > 0 && !loading) {
      pageIndex -= 1;
      load();
    }
  });

  nextButton.addEventListener("click", function () {
    if (!nextButton.disabled && !loading) {
      pageIndex += 1;
      load();
    }
  });
})();