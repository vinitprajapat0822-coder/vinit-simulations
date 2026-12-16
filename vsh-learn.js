(function (global, document) {
  "use strict";

  var DATA_FILES = {
    taxonomy: "data/jee-main/taxonomy/jee-main-2027-paper1.json?v=1",
    blueprint: "data/jee-main/learn/learn-blueprint.json?v=1",
    labMap: "data/jee-main/learn/chapter-lab-map.json?v=1"
  };
  var foundationPromise = null;

  function node(tag, className, text) {
    var result = document.createElement(tag);
    if (className) result.className = className;
    if (text !== undefined && text !== null) result.textContent = String(text);
    return result;
  }

  function append(parent, tag, className, text) {
    var child = node(tag, className, text);
    parent.appendChild(child);
    return child;
  }

  function formatCount(value, singular, plural) {
    return String(value) + " " + (value === 1 ? singular : (plural || singular + "s"));
  }

  function getFoundation() {
    if (foundationPromise) return foundationPromise;
    foundationPromise = Promise.all([
      fetch(DATA_FILES.taxonomy, { credentials: "same-origin" }),
      fetch(DATA_FILES.blueprint, { credentials: "same-origin" }),
      fetch(DATA_FILES.labMap, { credentials: "same-origin" })
    ]).then(function (responses) {
      responses.forEach(function (response) {
        if (!response.ok) throw new Error("Learning data could not be loaded (HTTP " + response.status + ").");
      });
      return Promise.all(responses.map(function (response) { return response.json(); }));
    }).then(function (data) {
      if (!data[0] || !Array.isArray(data[0].subjects) ||
          !data[1] || !Array.isArray(data[1].lessonSections) ||
          !data[2] || !data[2].chapters) {
        throw new Error("Learning data has an unexpected structure.");
      }
      return { taxonomy: data[0], blueprint: data[1], labMap: data[2] };
    }).catch(function (error) {
      foundationPromise = null;
      throw error;
    });
    return foundationPromise;
  }

  function getSubject(data, subjectId) {
    return data.taxonomy.subjects.find(function (subject) { return subject.id === subjectId; }) || null;
  }

  function countSubtopics(chapter) {
    return chapter.topics.reduce(function (sum, topic) {
      return sum + topic.subtopics.length;
    }, 0);
  }

  function getCatalogEntries(ids) {
    var catalog = typeof CATALOG !== "undefined" && Array.isArray(CATALOG) ? CATALOG : [];
    return (ids || []).map(function (id) {
      return catalog.find(function (entry) {
        return entry && entry.id === id && entry.status === "live" &&
          typeof entry.url === "string" && entry.url.trim() && entry.url !== "#";
      });
    }).filter(function (entry) {
      if (!entry) return false;
      try {
        var destination = new URL(entry.url, global.location.href);
        return destination.protocol === "https:" || destination.protocol === "http:";
      } catch (error) {
        return false;
      }
    });
  }

  function renderStats(host, subject, data) {
    var chapterCount = subject.chapters.length;
    var topicCount = subject.chapters.reduce(function (sum, chapter) { return sum + chapter.topics.length; }, 0);
    var subtopicCount = subject.chapters.reduce(function (sum, chapter) { return sum + countSubtopics(chapter); }, 0);
    var stats = append(host, "div", "vsh-learn-stats");
    [
      { value: chapterCount, label: "Syllabus units" },
      { value: topicCount, label: "Topics" },
      { value: subtopicCount, label: "Subtopics" }
    ].forEach(function (item) {
      var card = append(stats, "div", "vsh-learn-stat");
      append(card, "strong", "", item.value);
      append(card, "span", "", item.label);
    });
  }

  function renderLessonFlow(host, blueprint) {
    var section = append(host, "section", "vsh-learn-flow");
    append(section, "div", "vsh-learn-section-kicker", "THE LEARNING PATH");
    append(section, "h3", "", "A consistent route from concept to confidence");
    append(section, "p", "vsh-learn-muted", "Every chapter follows the same teaching sequence. Content is published only after academic review.");
    var flow = append(section, "ol", "vsh-learn-flow-list");
    blueprint.learnerFlow.forEach(function (item, index) {
      var li = append(flow, "li", "vsh-learn-flow-step");
      append(li, "span", "vsh-learn-step-number", String(index + 1).padStart(2, "0"));
      var copy = append(li, "div", "vsh-learn-step-copy");
      append(copy, "strong", "", item.label);
      append(copy, "small", "", item.description);
    });
  }

  function renderOverview(root, state) {
    var subject = getSubject(state.data, state.subjectId);
    if (!subject) {
      renderError(root, state, new Error("This subject is not present in the 2027 Paper 1 taxonomy."));
      return;
    }

    root.textContent = "";
    root.classList.remove("is-chapter-open", "is-topic-open");
    var hero = append(root, "header", "vsh-learn-hero");
    append(hero, "span", "vsh-learn-eyebrow", "JEE MAIN 2027  ·  " + subject.name.toUpperCase());
    append(hero, "h2", "", "Learn the idea. See the model. Apply it.");
    append(hero, "p", "", "A syllabus-mapped learning space built around clear concepts, conditions, worked examples, simulations and verified practice.");

    renderStats(root, subject, state.data);

    var controls = append(root, "div", "vsh-learn-controls");
    var searchLabel = append(controls, "label", "vsh-learn-search-wrap");
    append(searchLabel, "span", "vsh-learn-control-label", "SEARCH THE SYLLABUS");
    var search = append(searchLabel, "input", "vsh-learn-search");
    search.type = "search";
    search.placeholder = "Find a chapter, topic or subtopic…";
    search.setAttribute("aria-label", "Search " + subject.name + " chapters, topics and subtopics");
    search.value = state.query || "";

    var sectionNames = Array.from(new Set(subject.chapters.map(function (chapter) { return chapter.section; }).filter(Boolean)));
    var filterWrap = append(controls, "label", "vsh-learn-filter-wrap");
    append(filterWrap, "span", "vsh-learn-control-label", "SYLLABUS GROUP");
    var filter = append(filterWrap, "select", "vsh-learn-filter");
    filter.setAttribute("aria-label", "Filter syllabus group");
    var allOption = append(filter, "option", "", "All groups");
    allOption.value = "all";
    sectionNames.forEach(function (name) {
      var option = append(filter, "option", "", name);
      option.value = name;
    });
    filter.value = state.section || "all";

    var listHeading = append(root, "div", "vsh-learn-list-heading");
    append(listHeading, "h3", "", "Your syllabus map");
    state.resultCount = append(listHeading, "span", "vsh-learn-result-count", "");
    state.cardsHost = append(root, "div", "vsh-learn-chapter-grid");
    var empty = append(root, "p", "vsh-learn-empty", "No chapters match this search. Try another keyword or group.");
    empty.hidden = true;
    state.emptyNode = empty;

    function updateList() {
      state.query = search.value.trim().toLowerCase();
      state.section = filter.value;
      var visible = subject.chapters.filter(function (chapter) {
        if (state.section !== "all" && chapter.section !== state.section) return false;
        var haystack = [
          chapter.name,
          chapter.section || "",
          chapter.topics.map(function (topic) {
            return topic.name + " " + topic.subtopics.map(function (subtopic) { return subtopic.name; }).join(" ");
          }).join(" ")
        ].join(" ").toLowerCase();
        return !state.query || haystack.indexOf(state.query) >= 0;
      });

      state.cardsHost.textContent = "";
      state.resultCount.textContent = formatCount(visible.length, "unit") + " shown";
      state.emptyNode.hidden = visible.length !== 0;
      visible.forEach(function (chapter) {
        var labs = getCatalogEntries(state.data.labMap.chapters[chapter.id]);
        var card = append(state.cardsHost, "article", "vsh-learn-chapter-card");
        var top = append(card, "div", "vsh-learn-card-top");
        append(top, "span", "vsh-learn-unit", "UNIT " + String(chapter.unitNumber).padStart(2, "0"));
        if (chapter.section) append(top, "span", "vsh-learn-group", chapter.section);
        var open = append(card, "button", "vsh-learn-chapter-open");
        open.type = "button";
        open.setAttribute("data-action", "chapter");
        open.setAttribute("data-chapter-id", chapter.id);
        append(open, "span", "vsh-learn-card-title", chapter.name);
        append(open, "span", "vsh-learn-card-arrow", "↗");
        var counts = append(card, "div", "vsh-learn-card-counts");
        append(counts, "span", "", formatCount(chapter.topics.length, "topic"));
        append(counts, "span", "", formatCount(countSubtopics(chapter), "subtopic"));
        append(counts, "span", "", formatCount(labs.length, "linked lab"));
      });
    }

    search.addEventListener("input", updateList);
    filter.addEventListener("change", updateList);
    updateList();
    renderLessonFlow(root, state.data.blueprint);
    var note = append(root, "p", "vsh-learn-integrity-note");
    note.textContent = "Syllabus structure is mapped to the official JEE Main 2027 Paper 1 units. Individual lesson text is kept separate and is not marked complete until it passes academic review.";
  }

  function renderChapter(root, state, chapter) {
    root.textContent = "";
    root.classList.add("is-chapter-open");
    root.classList.remove("is-topic-open");
    var back = append(root, "button", "vsh-learn-back");
    back.type = "button";
    back.setAttribute("data-action", "back-chapters");
    back.textContent = "← All " + state.subjectName + " units";

    var hero = append(root, "header", "vsh-learn-detail-hero");
    append(hero, "span", "vsh-learn-eyebrow", "UNIT " + String(chapter.unitNumber).padStart(2, "0") + (chapter.section ? "  ·  " + chapter.section.toUpperCase() : ""));
    append(hero, "h2", "", chapter.name);
    append(hero, "p", "", formatCount(chapter.topics.length, "topic") + " · " + formatCount(countSubtopics(chapter), "subtopic") + " in the official syllabus map");

    var topicSection = append(root, "section", "vsh-learn-detail-section");
    append(topicSection, "h3", "", "Topics and subtopics");
    append(topicSection, "p", "vsh-learn-muted", "Open a topic to inspect its syllabus coverage, then choose any subtopic to see the standard lesson structure.");
    var topicList = append(topicSection, "div", "vsh-learn-topic-list");
    chapter.topics.forEach(function (topic, index) {
      var details = append(topicList, "details", "vsh-learn-topic");
      if (index === 0) details.open = true;
      var summary = append(details, "summary", "vsh-learn-topic-summary");
      append(summary, "span", "vsh-learn-topic-index", String(index + 1).padStart(2, "0"));
      append(summary, "strong", "", topic.name);
      append(summary, "small", "", formatCount(topic.subtopics.length, "subtopic"));
      var subs = append(details, "div", "vsh-learn-subtopic-list");
      topic.subtopics.forEach(function (subtopic) {
        var button = append(subs, "button", "vsh-learn-subtopic");
        button.type = "button";
        button.setAttribute("data-action", "subtopic");
        button.setAttribute("data-chapter-id", chapter.id);
        button.setAttribute("data-topic-id", topic.id);
        button.setAttribute("data-subtopic-id", subtopic.id);
        append(button, "span", "", subtopic.name);
        append(button, "span", "vsh-learn-subtopic-arrow", "→");
      });
    });

    renderLessonTemplate(root, state, chapter, null, null);
    renderLinkedLabs(root, state, chapter);
  }

  function renderTopicLesson(root, state, chapter, topic, subtopic) {
    root.textContent = "";
    root.classList.add("is-topic-open");
    root.classList.remove("is-chapter-open");
    var back = append(root, "button", "vsh-learn-back");
    back.type = "button";
    back.setAttribute("data-action", "back-chapter");
    back.setAttribute("data-chapter-id", chapter.id);
    back.textContent = "← " + chapter.name;

    var hero = append(root, "header", "vsh-learn-detail-hero");
    append(hero, "span", "vsh-learn-eyebrow", state.subjectName + "  ·  " + chapter.name);
    append(hero, "h2", "", subtopic.name);
    append(hero, "p", "", "Topic: " + topic.name + " · Lesson structure for JEE Main 2027");

    var banner = append(root, "div", "vsh-learn-authoring-banner");
    append(banner, "strong", "", "Lesson blueprint ready · Verified content pending");
    append(banner, "p", "", "This page shows the required structure. Draft records remain separate and are not presented as verified teaching notes until academic review and publication gates pass.");

    var objective = append(root, "section", "vsh-learn-detail-section");
    append(objective, "h3", "", "What this lesson will cover");
    var list = append(objective, "ul", "vsh-learn-outcome-list");
    [
      "Build the concept from its physical or mathematical meaning.",
      "Identify definitions, assumptions, symbols and conditions before using a formula.",
      "Connect the concept to at least one worked JEE-level application.",
      "Recognise common sign, unit, boundary-condition and interpretation errors."
    ].forEach(function (text) { append(list, "li", "", text); });

    renderLessonTemplate(root, state, chapter, topic, subtopic);
    renderLinkedLabs(root, state, chapter);
  }

  function renderLessonTemplate(root, state, chapter, topic, subtopic) {
    var section = append(root, "section", "vsh-learn-detail-section");
    append(section, "h3", "", topic ? "Required lesson components" : "Standard lesson structure");
    append(section, "p", "vsh-learn-muted", "Required components are the publication checklist. Optional sections appear only when the topic needs them.");
    var grid = append(section, "div", "vsh-learn-template-grid");
    state.data.blueprint.lessonSections.forEach(function (item) {
      var card = append(grid, "article", "vsh-learn-template-card");
      append(card, "span", "vsh-learn-template-number", String(item.order).padStart(2, "0"));
      append(card, "strong", "", item.title);
      append(card, "small", "", item.required ? "Required for publication" : "Include when relevant");
      card.setAttribute("data-content-section", item.id);
    });
  }

  function renderLinkedLabs(root, state, chapter) {
    var entries = getCatalogEntries(state.data.labMap.chapters[chapter.id]);
    var section = append(root, "section", "vsh-learn-detail-section");
    append(section, "h3", "", "Connect the concept to a VSH simulation");
    append(section, "p", "vsh-learn-muted", "Only simulations already marked Live in the VSH catalogue are shown here.");
    if (!entries.length) {
      append(section, "div", "vsh-learn-no-labs", "No live simulation is mapped to this unit yet. The lesson can still be studied through its theory and practice content.");
      return;
    }
    var grid = append(section, "div", "vsh-learn-lab-grid");
    entries.forEach(function (entry) {
      var card = append(grid, "article", "vsh-learn-lab-card");
      append(card, "strong", "", entry.title);
      append(card, "p", "", entry.desc || "Interactive VSH simulation.");
      var link = append(card, "a", "", "Open simulation ↗");
      link.href = entry.url;
      link.rel = "noopener";
    });
  }

  function renderError(root, state, error) {
    root.textContent = "";
    root.classList.remove("is-chapter-open", "is-topic-open");
    var panel = append(root, "section", "vsh-learn-error");
    append(panel, "h2", "", "Learn module could not load");
    append(panel, "p", "", error && error.message ? error.message : "The syllabus data is temporarily unavailable.");
    var retry = append(panel, "button", "vsh-learn-retry", "Retry loading");
    retry.type = "button";
    retry.addEventListener("click", function () {
      retry.disabled = true;
      getFoundation().then(function (data) {
        state.data = data;
        renderOverview(root, state);
      }).catch(function (nextError) {
        renderError(root, state, nextError);
      });
    });
  }

  function render(host, options) {
    if (!host) return;
    options = options || {};
    var subjectId = options.subject || "physics";
    host.querySelectorAll(".vsh-learn-root").forEach(function (existing) { existing.remove(); });
    var root = node("section", "vsh-learn-root");
    root.setAttribute("aria-label", "JEE Main Learn module");
    root.setAttribute("data-learn-subject", subjectId);
    host.appendChild(root);

    var state = { subjectId: subjectId, subjectName: "", data: null, query: "", section: "all" };
    var subjectLabels = { physics: "Physics", chemistry: "Chemistry", mathematics: "Mathematics" };
    state.subjectName = subjectLabels[subjectId] || "Subject";

    root.appendChild(node("p", "vsh-learn-loading", "Loading official syllabus map…"));
    getFoundation().then(function (data) {
      state.data = data;
      renderOverview(root, state);
      root.addEventListener("click", function (event) {
        var action = event.target.closest("[data-action]");
        if (!action || !root.contains(action)) return;
        var name = action.getAttribute("data-action");
        if (name === "chapter") {
          var selectedChapter = state.data.taxonomy.subjects
            .filter(function (subject) { return subject.id === state.subjectId; })
            .reduce(function (all, subject) { return all.concat(subject.chapters); }, [])
            .find(function (chapter) { return chapter.id === action.getAttribute("data-chapter-id"); });
          if (selectedChapter) renderChapter(root, state, selectedChapter);
        } else if (name === "back-chapters") {
          renderOverview(root, state);
        } else if (name === "back-chapter") {
          var backChapter = state.data.taxonomy.subjects
            .filter(function (subject) { return subject.id === state.subjectId; })
            .reduce(function (all, subject) { return all.concat(subject.chapters); }, [])
            .find(function (chapter) { return chapter.id === action.getAttribute("data-chapter-id"); });
          if (backChapter) renderChapter(root, state, backChapter);
        } else if (name === "subtopic") {
          var foundChapter = null, foundTopic = null, foundSubtopic = null;
          state.data.taxonomy.subjects.forEach(function (subject) {
            if (subject.id !== state.subjectId) return;
            subject.chapters.forEach(function (chapter) {
              if (chapter.id !== action.getAttribute("data-chapter-id")) return;
              chapter.topics.forEach(function (topic) {
                if (topic.id !== action.getAttribute("data-topic-id")) return;
                topic.subtopics.forEach(function (subtopic) {
                  if (subtopic.id === action.getAttribute("data-subtopic-id")) {
                    foundChapter = chapter;
                    foundTopic = topic;
                    foundSubtopic = subtopic;
                  }
                });
              });
            });
          });
          if (foundChapter && foundTopic && foundSubtopic) renderTopicLesson(root, state, foundChapter, foundTopic, foundSubtopic);
        }
      });
    }).catch(function (error) {
      renderError(root, state, error);
    });
    return root;
  }

  global.VSHLearn = { render: render, reload: function () { foundationPromise = null; } };
})(window, document);
