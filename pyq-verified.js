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
  var previousButton = document.getElementById("previous-page");
  var nextButton = document.getElementById("next-page");
  var pageLabel = document.getElementById("page-label");
  var pageIndex = 0;
  var exactCount = 0;
  var loading = false;

  function setStatus(message) { statusNode.textContent = message; }
  function safeHttpUrl(value) {
    try {
      var parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
    } catch (error) { return ""; }
  }
  function apiUrl(params) {
    return String(config.url).replace(/\/+$/, "") + "/rest/v1/pyq_verified_questions?" + params.toString();
  }
  function requestHeaders(range) {
    return {
      // Publishable keys are API keys, not JWT bearer tokens.
      // PostgREST receives the key through apikey and maps it to the anon role.
      apikey: config.publishableKey,
      Prefer: "count=exact",
      "Range-Unit": "items",
      Range: range
    };
  }
  async function fetchRows(params, range) {
    var response = await fetch(apiUrl(params), {method:"GET",headers:requestHeaders(range)});
    if (!response.ok) {
      var body = await response.text();
      throw new Error("Supabase returned HTTP " + response.status + ": " + body.slice(0, 300));
    }
    var contentRange = response.headers.get("content-range") || "";
    var totalMatch = contentRange.match(/\/(\d+|\*)$/);
    return {
      rows: await response.json(),
      total: totalMatch && totalMatch[1] !== "*" ? Number(totalMatch[1]) : null
    };
  }
  function addText(parent, tag, className, value) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value == null ? "" : String(value);
    parent.appendChild(node);
    return node;
  }
  function renderQuestion(row) {
    var card = document.createElement("article");
    card.className = "question-card";
    addText(card, "p", "question-meta", [
      row.year || "Year unconfirmed",
      row.exam_type || "Exam unconfirmed",
      row.subject || "Subject unconfirmed",
      row.chapter || "Chapter unclassified"
    ].join(" · "));
    addText(card, "h2", "", "Question");
    var question = addText(card, "p", "question-text", row.question_text);
    question.setAttribute("dir", "auto");

    if (row.is_image_dependent) {
      addText(card, "p", "image-warning", "This record references a figure or diagram and is not suitable for verified display.");
    }
    var options = Array.isArray(row.options) ? row.options : [];
    if (options.length) {
      var list = document.createElement("ol");
      list.className = "options";
      options.forEach(function (option) {
        var text = typeof option === "string" ? option : (option && (option.text || option.option_text)) || "";
        addText(list, "li", "", text);
      });
      card.appendChild(list);
    }
    addText(card, "div", "solution", row.solution ? String(row.solution) : "Solution not published or not supplied.");
    var sourceUrl = safeHttpUrl(row.source_url);
    if (sourceUrl) {
      var link = addText(card, "a", "source-link", "Open source reference ↗");
      link.href = sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    return card;
  }
  function updatePagination(rowsOnPage) {
    var totalPages = Math.max(1, Math.ceil(exactCount / PAGE_SIZE));
    pageLabel.textContent = "Page " + (pageIndex + 1) + " of " + totalPages;
    previousButton.disabled = loading || pageIndex <= 0;
    nextButton.disabled = loading || pageIndex + 1 >= totalPages || rowsOnPage < PAGE_SIZE;
    countNode.textContent = exactCount + " verified question(s)";
  }
  async function loadChapters() {
    var params = new URLSearchParams({
      select:"chapter", chapter:"not.is.null", order:"chapter.asc", limit:"1000"
    });
    var result = await fetchRows(params, "0-999");
    var values = Array.from(new Set((result.rows || []).map(function (row) { return row.chapter; }).filter(Boolean)));
    values.sort(function (a, b) { return a.localeCompare(b); });
    values.forEach(function (chapter) {
      var option = document.createElement("option");
      option.value = chapter;
      option.textContent = chapter;
      chapterNode.appendChild(option);
    });
  }
  async function loadPage() {
    if (loading) return;
    loading = true;
    previousButton.disabled = true;
    nextButton.disabled = true;
    setStatus("Loading verified questions…");
    listNode.textContent = "";
    try {
      var params = new URLSearchParams({
        select:"id,exam_type,year,subject,chapter,question_text,options,solution,source_file,source_url,verification_status,is_image_dependent,created_at",
        verification_status:"eq.verified",
        is_image_dependent:"eq.false",
        order:"year.desc,created_at.desc",
        limit:String(PAGE_SIZE),
        offset:String(pageIndex * PAGE_SIZE)
      });
      if (subjectNode.value) params.set("subject", "eq." + subjectNode.value);
      if (yearNode.value) params.set("year", "eq." + yearNode.value);
      if (chapterNode.value) params.set("chapter", "eq." + chapterNode.value);
      var start = pageIndex * PAGE_SIZE;
      var result = await fetchRows(params, start + "-" + (start + PAGE_SIZE - 1));
      exactCount = result.total == null ? (result.rows || []).length : result.total;

      if (!result.rows || !result.rows.length) {
        addText(listNode, "p", "empty-state",
          "No reviewed questions match these filters. Draft, answer-unverified, rights-unreviewed and image-dependent records are not shown.");
        setStatus("No verified questions found for the selected filters.");
      } else {
        result.rows.forEach(function (row) {
          if (row.verification_status !== "verified" || row.is_image_dependent) return;
          listNode.appendChild(renderQuestion(row));
        });
        setStatus("Showing only verified, rights-cleared, self-contained questions.");
      }
      loading = false;
      updatePagination(result.rows ? result.rows.length : 0);
    } catch (error) {
      loading = false;
      setStatus("Online verified bank unavailable. " + error.message);
      addText(listNode, "p", "empty-state",
        "Check that the Supabase SQL migration is applied and the public publishable key is configured in vsh-pyq-config.js.");
      updatePagination(0);
    }
  }
  function populateYears() {
    for (var year = 2026; year >= 2006; year -= 1) {
      var option = document.createElement("option");
      option.value = String(year);
      option.textContent = String(year);
      yearNode.appendChild(option);
    }
  }

  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(String(config.url || "")) ||
      !String(config.publishableKey || "").trim()) {
    setStatus("Supabase is not configured. Add project URL and publishable/anon key to vsh-pyq-config.js. Never put the service-role key in this file.");
    addText(listNode, "p", "empty-state", "The reviewed online bank is not connected in this build.");
    return;
  }
  populateYears();
  Promise.resolve().then(loadChapters).then(loadPage).catch(function (error) {
    setStatus("Could not load chapter filters: " + error.message);
    loadPage();
  });
  document.getElementById("apply-filters").addEventListener("click", function () {
    pageIndex = 0; loadPage();
  });
  [subjectNode, yearNode, chapterNode].forEach(function (node) {
    node.addEventListener("change", function () { pageIndex = 0; loadPage(); });
  });
  previousButton.addEventListener("click", function () {
    if (pageIndex > 0) { pageIndex -= 1; loadPage(); }
  });
  nextButton.addEventListener("click", function () {
    if ((pageIndex + 1) * PAGE_SIZE < exactCount) { pageIndex += 1; loadPage(); }
  });
})();
