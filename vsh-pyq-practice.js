/* VSH JEE Main PYQ Practice — vanilla JS, responsive, local progress. */
(function (global, document) {
  "use strict";
  var BANK = global.VSH_PYQ_BANK;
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
    return BANK.questions.filter(function (question) { return question.subject === subject; });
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
    if (!root || !BANK || !Array.isArray(BANK.questions)) return;
    root.textContent = "";
    root.appendChild(build());
    document.dispatchEvent(new Event("vsh-pyq-rendered"));
  }
  function build() {
    var state = {
      mode: "practice", seen: {}, queue: [], queueIndex: 0,
      practiceHistory: [], practiceIndex: -1,
      answered: new Set(), results: {}, correct: 0, current: null
    };
    var wrapper = el("section", "vsh-pyq");
    wrapper.id = "vsh-pyq-root";
    var savedStats = readStats();
    var header = el("header", "vsh-pyq-header");
    var heading = el("div", "vsh-pyq-heading");
    heading.appendChild(el("span", "vsh-pyq-kicker", "IIT-JEE · AIEEE · JEE MAIN · JEE ADVANCED · 2006–2026"));
    heading.appendChild(el("h2", "", "Practice for JEE"));
    heading.appendChild(el("p", "", "Exam-wise, year-wise and subject-wise practice. Only verified loaded records are counted; historical archive coverage is still in progress."));
    header.appendChild(heading);
    var count = el("div", "vsh-pyq-count");
    count.appendChild(el("strong", "vsh-pyq-total", String(Number(savedStats.total || 0))));
    count.appendChild(el("span", "", "practised"));
    header.appendChild(count);
    wrapper.appendChild(header);

    var overview = el("section", "vsh-pyq-overview");
    overview.setAttribute("aria-label", "PYQ practice progress summary");
    var availableCard = el("article", "vsh-pyq-overview-card");
    availableCard.appendChild(el("strong", "", String(BANK.questions.length)));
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
    wrapper.appendChild(overview);

    var coverageNotice = el("div", "vsh-pyq-coverage-notice");
    coverageNotice.appendChild(el("strong", "", "Archive coverage is being built"));
    coverageNotice.appendChild(el("p", "", "The current interactive bank contains 25 paraphrased Physics records from JEE Main 2024–2026 Shift 1 only. Other exam/year filters are available for navigation, but their complete question sets have not been imported."));
    var offlineState = el("span", "vsh-pyq-offline-state", "Offline cache: preparing on first visit");
    offlineState.id = "vsh-pyq-offline-state";
    offlineState.setAttribute("role", "status");
    offlineState.setAttribute("aria-live", "polite");
    coverageNotice.appendChild(offlineState);
    wrapper.appendChild(coverageNotice);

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
    wrapper.appendChild(controls);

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
    wrapper.appendChild(modebar);

    var testOptions = el("div", "vsh-pyq-test-options");
    testOptions.hidden = true;
    testOptions.appendChild(makeSelect("Test scope", "vsh-pyq-scope", [
      {value:"chapter",label:"Current chapter"},
      {value:"subject",label:"Entire subject"},
      {value:"selected",label:"Selected chapters"}
    ]));
    var scope = testOptions.querySelector("#vsh-pyq-scope");
    var multiLabel = el("label", "vsh-pyq-field vsh-pyq-multi-wrap");
    multiLabel.appendChild(el("span", "", "Selected chapters (multi-select)"));
    var multi = el("select", "vsh-pyq-multi");
    multi.id = "vsh-pyq-selected-chapters";
    multi.multiple = true;
    multi.size = 4;
    multiLabel.appendChild(multi);
    testOptions.appendChild(multiLabel);
    wrapper.appendChild(testOptions);

    var startRow = el("div", "vsh-pyq-start-row");
    var start = el("button", "vsh-pyq-primary", "Start practice");
    start.type = "button";
    start.id = "vsh-pyq-start";
    var poolText = el("span", "vsh-pyq-pool-count");
    startRow.appendChild(start);
    startRow.appendChild(poolText);
    wrapper.appendChild(startRow);

    var card = el("article", "vsh-pyq-card");
    card.id = "vsh-pyq-question-card";
    wrapper.appendChild(card);
    wrapper.appendChild(el("p", "vsh-pyq-note", "Question text and data are paraphrased from public shift papers. No screenshots or question images are used. Practice count is stored on this device."));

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
      var rows = BANK.questions.filter(function (question) {
        return question.subject === subject.value &&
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
      chapters.forEach(function (name, index) {
        var option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        chapter.appendChild(option);
        var multiOption = document.createElement("option");
        multiOption.value = name;
        multiOption.textContent = name;
        multi.appendChild(multiOption);
        if (index === 0) chapter.value = name;
      });
      refreshMetadataFilters();
      updatePool();
    }

    function questionPool() {
      var selected = Array.prototype.map.call(multi.selectedOptions, function (option) { return option.value; });
      return BANK.questions.filter(function (question) {
        if (question.subject !== subject.value) return false;
        if (exam.value !== "all" && question.examId !== exam.value) return false;
        if (year.value !== "all" && String(question.year) !== year.value) return false;
        if (topic.value !== "all" && question.topicId !== topic.value) return false;
        if (subtopic.value !== "all" && question.subtopicId !== subtopic.value) return false;
        if (paper.value !== "all" && question.paperType !== paper.value) return false;
        if (session.value !== "all" && question.session !== session.value) return false;
        if (shift.value !== "all" && question.shift !== shift.value) return false;
        if (format.value !== "all" && question.type !== format.value) return false;
        if (difficulty.value !== "all" && question.difficulty !== difficulty.value) return false;
        if (state.mode !== "test") {
          return chapter.value === "all" || question.chapter === chapter.value;
        }
        if (scope.value === "chapter") return chapter.value !== "all" && question.chapter === chapter.value;
        if (scope.value === "selected") return selected.indexOf(question.chapter) >= 0;
        return true;
      });
    }

    function updatePool() {
      var pool = questionPool();
      poolText.textContent = pool.length ? pool.length + " question" + (pool.length === 1 ? "" : "s") + " in this filter" : "No questions in this filter";
      start.disabled = !pool.length;
      card.textContent = "";
      if (!pool.length) {
        var text = state.mode === "test" && scope.value === "chapter" && chapter.value === "all"
          ? "Choose a specific chapter for this test, or select Entire subject."
          : "No imported question records match this exam, year, subject and chapter yet. This does not mean the exam had zero questions.";
        card.appendChild(el("div", "vsh-pyq-empty", text));
      } else {
        card.appendChild(el("div", "vsh-pyq-empty",
          state.mode === "test" ? "Test filters ready. Start the test when you are set." : "Practice filters ready. Start a random question."));
      }
    }

    function selectMode(mode) {
      state.mode = mode;
      practiceMode.setAttribute("aria-pressed", mode === "practice" ? "true" : "false");
      testMode.setAttribute("aria-pressed", mode === "test" ? "true" : "false");
      testOptions.hidden = mode !== "test";
      start.textContent = mode === "test" ? "Start test" : "Start practice";
      updatePool();
    }

    function showQuestion(question, index, total) {
      state.current = question;
      card.textContent = "";
      var meta = el("div", "vsh-pyq-meta");
      meta.appendChild(el("span", "vsh-pyq-tag", question.chapter));
      meta.appendChild(el("span", "vsh-pyq-tag vsh-pyq-difficulty", question.difficulty));
      meta.appendChild(el("span", "vsh-pyq-source", (question.examLabel || "JEE") + " · " + question.year + " · " + question.session));
      card.appendChild(meta);
      var top = el("div", "vsh-pyq-topline");
      top.appendChild(el("span", "vsh-pyq-index", state.mode === "test" ? "TEST " + index + " / " + total : "PRACTICE"));
      top.appendChild(el("span", "vsh-pyq-date", question.date + " · " + question.shift));
      card.appendChild(top);
      card.appendChild(el("h3", "vsh-pyq-prompt", question.prompt));

      var answerArea = el("div", "vsh-pyq-answer-area");
      var selected = null;
      var options = null;
      if (question.type === "mcq") {
        options = el("div", "vsh-pyq-options");
        question.options.forEach(function (label, optionIndex) {
          var option = el("button", "vsh-pyq-option", String.fromCharCode(65 + optionIndex) + ". " + label);
          option.type = "button";
          option.dataset.index = String(optionIndex);
          option.setAttribute("aria-pressed", "false");
          option.addEventListener("click", function () {
            if (state.answered.has(question.id)) return;
            selected = optionIndex;
            options.querySelectorAll("button").forEach(function (button) {
              var chosen = button === option;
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

      var hintRow = el("div", "vsh-pyq-hint-row");
      if (state.mode === "practice") {
        var hintButton = el("button", "vsh-pyq-hint-button", "Show one-line hint");
        hintButton.id = "vsh-pyq-hint-button";
        hintButton.type = "button";
        var hint = el("p", "vsh-pyq-hint", question.hint || "Identify the governing relation before substituting values.");
        hint.hidden = true;
        hintButton.addEventListener("click", function () {
          hint.hidden = false;
          hintButton.hidden = true;
        });
        hintRow.appendChild(hintButton);
        hintRow.appendChild(hint);
      }
      card.appendChild(hintRow);

      var actions = el("div", "vsh-pyq-actions");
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
      actions.appendChild(previous);
      actions.appendChild(bookmark);
      actions.appendChild(check);
      actions.appendChild(next);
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
      card.appendChild(el("p", "vsh-pyq-review-note", "Question mapping and answer verification status must be reviewed before this record is marked as an official, fully verified PYQ."));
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
        feedback.appendChild(el("p", "", question.explanation));
        if (question.type === "numeric") {
          selected.value = priorResult.selectedValue;
          selected.disabled = true;
          feedback.appendChild(el("small", "", "Answer: " + question.answer));
        } else if (options) {
          selected = priorResult.selectedValue;
          options.querySelectorAll("button").forEach(function (button) {
            var optionIndex = Number(button.dataset.index);
            button.disabled = true;
            if (optionIndex === selected) button.classList.add("is-selected");
            if (optionIndex === question.answerIndex) button.classList.add("is-correct");
            else if (optionIndex === selected) button.classList.add("is-wrong");
          });
        }
      }

      var sourceLink = el("a", "vsh-pyq-source-link", "Source: " + question.paper + " ↗");
      sourceLink.href = question.url;
      sourceLink.target = "_blank";
      sourceLink.rel = "noopener noreferrer";
      card.appendChild(sourceLink);

      check.addEventListener("click", function () {
        if (state.answered.has(question.id)) return;
        var correct = false;
        if (question.type === "mcq") {
          if (selected === null) {
            feedback.hidden = false;
            feedback.textContent = "Select one option first.";
            feedback.className = "vsh-pyq-feedback is-neutral";
            return;
          }
          correct = selected === question.answerIndex;
        } else {
          var value = String(selected.value || "").trim();
          if (!value) {
            feedback.hidden = false;
            feedback.textContent = "Enter a numerical answer first.";
            feedback.className = "vsh-pyq-feedback is-neutral";
            return;
          }
          correct = numericMatch(value, question);
        }

        state.answered.add(question.id);
        state.results[question.id] = {
          correct: correct,
          selectedValue: question.type === "mcq" ? selected : String(selected.value || "")
        };
        if (correct) state.correct++;
        var stats = readStats();
        stats.total = Number(stats.total || 0) + 1;
        stats.correct = Number(stats.correct || 0) + (correct ? 1 : 0);
        stats.lastPractised = new Date().toISOString();
        stats.attempts = Array.isArray(stats.attempts) ? stats.attempts : [];
        stats.attempts.unshift({
          questionId: question.id,
          examId: question.examId || "jee-main",
          year: question.year,
          subject: question.subject,
          correct: correct,
          at: stats.lastPractised
        });
        if (stats.attempts.length > 1000) stats.attempts.length = 1000;
        saveStats(stats);
        attemptedValue.textContent = String(Number(stats.total || 0));
        accuracyValue.textContent = (Number(stats.total || 0) ? Math.round((Number(stats.correct || 0) / Number(stats.total || 1)) * 100) : 0) + "%";
        var totalNode = wrapper.querySelector(".vsh-pyq-total");
        if (totalNode) totalNode.textContent = String(stats.total);

        feedback.textContent = "";
        feedback.className = "vsh-pyq-feedback " + (correct ? "is-correct" : "is-wrong");
        feedback.hidden = false;
        feedback.appendChild(el("strong", "", correct ? "Correct" : "Not quite"));
        feedback.appendChild(el("p", "", question.explanation));
        if (question.type === "numeric") feedback.appendChild(el("small", "", "Answer: " + question.answer));
        check.disabled = true;
        if (options) {
          options.querySelectorAll("button").forEach(function (button) {
            var optionIndex = Number(button.dataset.index);
            if (optionIndex === question.answerIndex) button.classList.add("is-correct");
            else if (button.classList.contains("is-selected")) button.classList.add("is-wrong");
            button.disabled = true;
          });
        } else selected.disabled = true;
        next.hidden = false;
      });

      next.addEventListener("click", function () {
        if (state.mode === "test") {
          state.queueIndex++;
          if (state.queueIndex >= state.queue.length) finishTest();
          else showQuestion(state.queue[state.queueIndex], state.queueIndex + 1, state.queue.length);
        } else showPracticeQuestion();
      });
    }

    function finishTest() {
      card.textContent = "";
      var summary = el("div", "vsh-pyq-summary");
      summary.appendChild(el("span", "vsh-pyq-kicker", "TEST COMPLETE"));
      summary.appendChild(el("h3", "", "Session summary"));
      summary.appendChild(el("strong", "vsh-pyq-score", state.correct + " / " + state.queue.length));
      summary.appendChild(el("p", "", "Correct answers. " + state.answered.size + " attempted. Your total practice count is saved locally."));
      var restart = el("button", "vsh-pyq-primary", "Start another test");
      restart.type = "button";
      restart.addEventListener("click", begin);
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

    function begin() {
      state.answered = new Set();
      state.correct = 0;
      state.seen = {};
      var pool = questionPool();
      if (!pool.length) { updatePool(); return; }
      if (state.mode === "test") {
        state.queue = shuffle(pool);
        state.queueIndex = 0;
        showQuestion(state.queue[0], 1, state.queue.length);
      } else {
        state.practiceHistory = [];
        state.practiceIndex = -1;
        showPracticeQuestion();
      }
    }

    subject.addEventListener("change", rebuildChapters);
    [exam, year, chapter, topic, subtopic, paper, session, shift, format, difficulty, scope, multi].forEach(function (node) {
      node.addEventListener("change", function () {
        if (node === exam || node === year || node === chapter || node === topic) refreshMetadataFilters();
        updatePool();
      });
    });
    practiceMode.addEventListener("click", function () { selectMode("practice"); });
    testMode.addEventListener("click", function () { selectMode("test"); });
    scope.addEventListener("change", function () {
      multiLabel.hidden = scope.value !== "selected";
      updatePool();
    });
    multiLabel.hidden = true;
    start.addEventListener("click", begin);
    rebuildChapters();
    var friendPanel = el("section", "vsh-pyq-friend-panel");
    friendPanel.appendChild(el("h3", "", "Study with a friend"));
    friendPanel.appendChild(el("p", "", "Share the VSH practice workspace. The shared link opens the same question practice screen; it does not sync scores or create a live multiplayer room."));
    var friendStatus = el("p", "vsh-pyq-friend-status", "Live friend leaderboard is not connected because this repository has no dedicated VSH backend yet. Your profile, attempts and scores remain on this device.");
    friendStatus.setAttribute("role", "status");
    var invite = el("button", "vsh-pyq-secondary", "Share practice link");
    invite.type = "button";
    invite.addEventListener("click", function () {
      var url = global.location.origin + global.location.pathname + "#vsh-practice";
      var payload = { title: "VSH PYQ Practice", text: "Join me in the VSH PYQ Practice workspace.", url: url };
      if (global.navigator && typeof global.navigator.share === "function") {
        global.navigator.share(payload).catch(function () { friendStatus.textContent = "Share cancelled. You can copy the page URL from the browser address bar."; });
      } else if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
        global.navigator.clipboard.writeText(url).then(function () {
          friendStatus.textContent = "Practice link copied. This is a workspace link, not a live score-sharing invite.";
        }).catch(function () {
          friendStatus.textContent = "Copy is unavailable here. Copy the page URL from your browser address bar.";
        });
      } else {
        friendStatus.textContent = "Copy is unavailable here. Copy the page URL from your browser address bar.";
      }
    });
    friendPanel.appendChild(invite);
    friendPanel.appendChild(friendStatus);
    wrapper.appendChild(friendPanel);

    var loadedYearCounts = {};
    BANK.questions.forEach(function (question) { loadedYearCounts[question.year] = (loadedYearCounts[question.year] || 0) + 1; });
    var trend = el("section", "vsh-pyq-trend");
    trend.appendChild(el("h3", "", "Year-wise loaded question records"));
    trend.appendChild(el("p", "", "This chart counts only records currently bundled in VSH, not the total questions asked in each year's exam."));
    var years = Object.keys(loadedYearCounts).map(Number).sort(function (a,b) { return a-b; });
    var maxYearCount = Math.max.apply(Math, years.map(function (y) { return loadedYearCounts[y]; }).concat([1]));
    years.forEach(function (y) {
      var row = el("div", "vsh-pyq-trend-row");
      row.appendChild(el("span", "vsh-pyq-trend-year", String(y)));
      var track = el("span", "vsh-pyq-trend-track");
      var bar = el("span", "vsh-pyq-trend-bar");
      bar.style.width = (loadedYearCounts[y] / maxYearCount * 100) + "%";
      track.appendChild(bar);
      row.appendChild(track);
      row.appendChild(el("strong", "vsh-pyq-trend-value", String(loadedYearCounts[y])));
      trend.appendChild(row);
    });
    wrapper.insertBefore(trend, controls.nextSibling);

    // Keep the historical archive discoverable without implying that linked PDFs
    // have been imported into the searchable, offline question bank.
    var archive = el("section", "vsh-pyq-trend vsh-pyq-archive-index");
    archive.appendChild(el("h3", "", "Historical paper archive · 2006–2026"));
    archive.appendChild(el("p", "", "These are source indexes, not imported question records. Open the original paper source; only questions verified and licensed for reuse will appear in the searchable bank."));
    var archiveTracks = [
      { id: "IIT-JEE", start: 2007, end: 2012, url: "https://jeeadv.ac.in/archive.html", label: "Official archive · IIT-JEE papers listed under JEE Advanced" },
      { id: "IIT-JEE", start: 2006, end: 2006, url: "https://www.math.iitb.ac.in/~kdjoshi/jee2006.pdf", label: "2006 memory-based academic reconstruction · not an official full paper" },
      { id: "AIEEE", start: 2006, end: 2012, url: "https://cbseportal.com/aieee/previous-years-paper", label: "AIEEE paper index · secondary archive" },
      { id: "JEE Main", start: 2013, end: 2018, url: "https://exammaster.smartailabs.in/previous-year-papers/jee_main/", label: "CBSE-era JEE Main paper index · secondary archive" },
      { id: "JEE Main", start: 2019, end: 2026, url: "https://jeemain.nta.nic.in/sitemap/", label: "NTA JEE Main official question-paper index" },
      { id: "JEE Advanced", start: 2013, end: 2026, url: "https://jeeadv.ac.in/archive.html", label: "Official JEE Advanced archive" }
    ];
    archiveTracks.forEach(function (track) {
      var row = el("div", "vsh-pyq-trend-row");
      row.appendChild(el("span", "vsh-pyq-trend-year", track.id + " · " + track.start + "–" + track.end));
      var link = el("a", "vsh-pyq-source-link", track.label + " ↗");
      link.href = track.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      row.appendChild(link);
      row.appendChild(el("strong", "vsh-pyq-trend-value", "Source only"));
      archive.appendChild(row);
    });
    wrapper.insertBefore(archive, friendPanel);

    return wrapper;
  }

  global.VSHPYQ = { render: render };
})(window, document);
