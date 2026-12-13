(function (window, document) {
  "use strict";

  var FAMILY_LABELS = {
    "alkali-metal": "Alkali metal",
    "alkaline-earth-metal": "Alkaline earth metal",
    "transition-metal": "Transition metal",
    "group-12-metal": "Group 12 metal",
    "post-transition-metal": "Post-transition metal",
    "metalloid": "Metalloid",
    "other-nonmetal": "Other nonmetal",
    "halogen": "Halogen",
    "noble-gas": "Noble gas",
    "lanthanoid": "Lanthanoid",
    "actinoid": "Actinoid",
    "classification-varies": "Classification varies by reference",
    "predicted-transition-metal": "Predicted transition metal",
    "predicted-group-12-metal": "Predicted Group 12 metal",
    "predicted-post-transition-metal": "Predicted post-transition metal"
  };

  var COLOR_KEYS = {
    "alkali-metal": "alkali",
    "alkaline-earth-metal": "alkaline",
    "transition-metal": "transition",
    "group-12-metal": "transition",
    "post-transition-metal": "post",
    "metalloid": "metalloid",
    "other-nonmetal": "nonmetal",
    "halogen": "halogen",
    "noble-gas": "noble",
    "lanthanoid": "lanthanoid",
    "actinoid": "actinoid",
    "classification-varies": "varies",
    "predicted-transition-metal": "predicted",
    "predicted-group-12-metal": "predicted",
    "predicted-post-transition-metal": "predicted"
  };

  function normalizeSearch(value) {
    return String(value == null ? "" : value).trim().toLocaleLowerCase();
  }

  function isPredicted(element) {
    return String(element.familyClassificationStatus || "").indexOf("predicted") === 0 ||
      String(element.family || "").indexOf("predicted-") === 0;
  }

  function matchesElement(element, filters) {
    filters = filters || {};
    var query = normalizeSearch(filters.query);
    var family = filters.family || "all";
    var block = filters.block || "all";
    if (family === "predicted") {
      if (!isPredicted(element)) return false;
    } else if (family !== "all" && element.family !== family) {
      return false;
    }
    if (block !== "all" && element.block !== block) return false;
    if (!query) return true;
    var terms = [
      element.name, element.symbol, element.atomicNumber,
      element.group, element.period, element.block, element.family
    ].map(normalizeSearch);
    return terms.some(function (term) { return term.indexOf(query) !== -1; });
  }

  function familyLabel(element) {
    return FAMILY_LABELS[element.family] || "Unclassified";
  }

  function colorKey(element) {
    return COLOR_KEYS[element.family] || "varies";
  }

  function atomicMassDisplay(element) {
    var mass = element && element.atomicWeight;
    return mass && mass.displayValue ? mass.displayValue : "—";
  }

  function massSourceLabel(element) {
    var status = element && element.atomicWeight && element.atomicWeight.status;
    if (status === "verified-abridged-standard-weight") return "CIAAW abridged standard atomic weight · 2024";
    if (status === "radioactive-isotope-reference") return "NUBASE 2026 most-stable-isotope mass number";
    return "No standard atomic weight listed in CIAAW abridged table";
  }

  var core = {
    normalizeSearch: normalizeSearch,
    matchesElement: matchesElement,
    familyLabel: familyLabel,
    colorKey: colorKey,
    atomicMassDisplay: atomicMassDisplay,
    massSourceLabel: massSourceLabel,
    isPredicted: isPredicted
  };
  window.VSHPeriodicTableCore = core;

  if (!document || !document.getElementById) return;

  function createNode(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function createElementTile(element, onSelect, selectedZ) {
    var tile = createNode("button", "element-tile family-" + colorKey(element));
    tile.type = "button";
    tile.dataset.atomicNumber = String(element.atomicNumber);
    tile.dataset.family = element.family;
    tile.dataset.block = element.block;
    tile.setAttribute("aria-pressed", String(selectedZ === element.atomicNumber));
    tile.setAttribute("aria-label",
      element.name + ", atomic number " + element.atomicNumber +
      ", group " + (element.group == null ? "f-block" : element.group) +
      ", period " + element.period + ". " + familyLabel(element) + ".");
    if (isPredicted(element)) tile.classList.add("is-predicted");
    if (element.family === "classification-varies") tile.classList.add("family-varies");

    var top = createNode("span", "tile-top");
    top.appendChild(createNode("span", "tile-number", element.atomicNumber));
    top.appendChild(createNode("span", "tile-mass", atomicMassDisplay(element)));
    tile.appendChild(top);
    tile.appendChild(createNode("span", "tile-symbol", element.symbol));
    tile.appendChild(createNode("span", "tile-name", element.name));
    tile.title = element.name + " · " + element.symbol + " · Z=" + element.atomicNumber;
    tile.addEventListener("click", function () { onSelect(element); });
    return tile;
  }

  function appendStat(container, label, value) {
    var card = createNode("div", "stat-card");
    card.appendChild(createNode("span", "", label));
    card.appendChild(createNode("strong", "", value == null || value === "" ? "—" : value));
    container.appendChild(card);
  }

  function renderInspector(element, detailRoot) {
    detailRoot.replaceChildren();
    var head = createNode("div", "detail-head");
    var symbol = createNode("div", "detail-symbol");
    symbol.appendChild(createNode("strong", "", element.symbol));
    symbol.appendChild(createNode("small", "", "Z = " + element.atomicNumber));
    var name = createNode("div", "detail-name");
    name.appendChild(createNode("h2", "", element.name));
    name.appendChild(createNode("p", "", "ELEMENT " + String(element.atomicNumber).padStart(3, "0")));
    name.appendChild(createNode("span", "detail-badge", familyLabel(element)));
    head.appendChild(symbol);
    head.appendChild(name);
    detailRoot.appendChild(head);

    var stats = createNode("div", "detail-stats");
    appendStat(stats, "Atomic number", element.atomicNumber);
    appendStat(stats, "Group", element.group == null ? "f-block row" : element.group);
    appendStat(stats, "Period", element.period);
    appendStat(stats, "Block", element.block.toUpperCase());
    appendStat(stats, "Series", element.series || "Main group");
    appendStat(stats, "Family", familyLabel(element));
    appendStat(stats, "Classification status", element.familyClassificationStatus || "Not classified");
    detailRoot.appendChild(stats);

    var mass = createNode("div", "mass-card");
    mass.appendChild(createNode("span", "", element.atomicWeight && element.atomicWeight.status === "verified-abridged-standard-weight"
      ? "ABRIDGED STANDARD ATOMIC WEIGHT"
      : "ATOMIC MASS REFERENCE"));
    mass.appendChild(createNode("strong", "", atomicMassDisplay(element) + (element.atomicWeight && element.atomicWeight.status === "verified-abridged-standard-weight" ? " u" : "")));
    mass.appendChild(createNode("small", "", massSourceLabel(element)));
    if (element.radioactiveReferenceMassNumber && Array.isArray(element.radioactiveReferenceMassNumber.candidates)) {
      var list = createNode("ul", "mass-candidates");
      element.radioactiveReferenceMassNumber.candidates.forEach(function (candidate) {
        var item = createNode("li");
        item.appendChild(createNode("b", "", "Mass " + candidate.massNumber));
        item.appendChild(createNode("span", "", "Half-life " + candidate.halfLife));
        list.appendChild(item);
      });
      mass.appendChild(list);
    }
    detailRoot.appendChild(mass);

    var sourceLine = createNode("p", "source-line");
    if (element.atomicWeight && element.atomicWeight.sourceId === "ciaaw-radioactive-nubase-2026") {
      sourceLine.appendChild(document.createTextNode("Reference: "));
      var radioactiveLink = createNode("a", "", "CIAAW / NUBASE 2026");
      radioactiveLink.href = "https://www.ciaaw.org/radioactive-elements.htm";
      radioactiveLink.target = "_blank";
      radioactiveLink.rel = "noopener noreferrer";
      sourceLine.appendChild(radioactiveLink);
    } else {
      sourceLine.appendChild(document.createTextNode("Reference: "));
      var weightLink = createNode("a", "", "CIAAW Abridged Atomic Weights 2024");
      weightLink.href = "https://www.ciaaw.org/abridged-atomic-weights.htm";
      weightLink.target = "_blank";
      weightLink.rel = "noopener noreferrer";
      sourceLine.appendChild(weightLink);
    }
    detailRoot.appendChild(sourceLine);

    var callout = createNode("div", "detail-callout",
      "Atomic configuration, measured periodic trends, compound behaviour, spectra and crystal data will appear in their dedicated audited modules. This inspector currently presents identity and mass-reference data only.");
    detailRoot.appendChild(callout);
  }

  function init() {
    var mainGrid = document.getElementById("main-periodic-grid");
    var lanthanoidGrid = document.getElementById("lanthanoid-grid");
    var actinoidGrid = document.getElementById("actinoid-grid");
    var detailRoot = document.getElementById("element-detail");
    var search = document.getElementById("element-search");
    var familyFilter = document.getElementById("family-filter");
    var blockFilter = document.getElementById("block-filter");
    var clearButton = document.getElementById("clear-filters");
    var resultCount = document.getElementById("result-count");
    var elementCount = document.getElementById("element-count");
    if (!mainGrid || !lanthanoidGrid || !actinoidGrid || !detailRoot) return;

    var elements = [];
    var tileNodes = new Map();
    var selectedZ = null;

    function createGridHeaders() {
      for (var group = 1; group <= 18; group += 1) {
        var groupHeader = createNode("span", "group-heading", group);
        groupHeader.style.gridColumn = String(group + 1);
        groupHeader.style.gridRow = "1";
        mainGrid.appendChild(groupHeader);
      }
      for (var period = 1; period <= 7; period += 1) {
        var periodHeader = createNode("span", "period-heading", period);
        periodHeader.style.gridRow = String(period + 1);
        mainGrid.appendChild(periodHeader);
      }
    }

    function mountElements() {
      mainGrid.replaceChildren(createNode("div", "grid-corner", "PERIOD"));
      lanthanoidGrid.replaceChildren();
      actinoidGrid.replaceChildren();
      tileNodes.clear();
      createGridHeaders();

      elements.filter(function (element) { return element.tableRegion === "main-table"; }).forEach(function (element) {
        var tile = createElementTile(element, selectElement, selectedZ);
        tile.style.gridColumn = String(element.group + 1);
        tile.style.gridRow = String(element.period + 1);
        mainGrid.appendChild(tile);
        tileNodes.set(element.atomicNumber, tile);
      });

      [
        { key: "lanthanoid-row", host: lanthanoidGrid },
        { key: "actinoid-row", host: actinoidGrid }
      ].forEach(function (row) {
        var label = createNode("span", "series-row-label", row.key === "lanthanoid-row" ? "f" : "f");
        label.style.gridColumn = "1";
        label.style.gridRow = "1";
        row.host.appendChild(label);
        elements.filter(function (element) { return element.tableRegion === row.key; })
          .sort(function (a, b) { return a.fBlockSeriesIndex - b.fBlockSeriesIndex; })
          .forEach(function (element) {
            var tile = createElementTile(element, selectElement, selectedZ);
            tile.style.gridColumn = String(element.fBlockSeriesIndex + 3);
            tile.style.gridRow = "1";
            row.host.appendChild(tile);
            tileNodes.set(element.atomicNumber, tile);
          });
      });
      applyFilters();
    }

    function selectElement(element) {
      selectedZ = element.atomicNumber;
      tileNodes.forEach(function (node, atomicNumber) {
        node.setAttribute("aria-pressed", String(atomicNumber === selectedZ));
      });
      renderInspector(element, detailRoot);
    }

    function applyFilters() {
      var filters = {
        query: search ? search.value : "",
        family: familyFilter ? familyFilter.value : "all",
        block: blockFilter ? blockFilter.value : "all"
      };
      var visible = 0;
      elements.forEach(function (element) {
        var tile = tileNodes.get(element.atomicNumber);
        if (!tile) return;
        var matches = matchesElement(element, filters);
        tile.classList.toggle("is-dimmed", !matches);
        tile.setAttribute("aria-hidden", String(!matches));
        tile.tabIndex = matches ? 0 : -1;
        if (matches) visible += 1;
      });
      if (resultCount) resultCount.textContent = "Showing " + visible + " / " + elements.length + " elements";
      if (selectedZ != null) {
        var current = elements.find(function (element) { return element.atomicNumber === selectedZ; });
        if (current && !matchesElement(current, filters)) {
          selectedZ = null;
          tileNodes.forEach(function (node) { node.setAttribute("aria-pressed", "false"); });
          detailRoot.replaceChildren(createNode("div", "empty-inspector"));
          var empty = detailRoot.firstChild;
          empty.appendChild(createNode("div", "empty-symbol", "✳"));
          empty.appendChild(createNode("h2", "", "No selected element"));
          empty.appendChild(createNode("p", "", "Your current filters hide the selected element. Choose another visible tile or reset the filters."));
        }
      }
    }

    function handleKeyboardSearch(event) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      var target = event.target;
      var tag = target && target.tagName ? target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select" || (target && target.isContentEditable)) return;
      event.preventDefault();
      if (search) search.focus();
    }

    if (search) search.addEventListener("input", applyFilters);
    if (familyFilter) familyFilter.addEventListener("change", applyFilters);
    if (blockFilter) blockFilter.addEventListener("change", applyFilters);
    if (clearButton) clearButton.addEventListener("click", function () {
      if (search) search.value = "";
      if (familyFilter) familyFilter.value = "all";
      if (blockFilter) blockFilter.value = "all";
      applyFilters();
      if (search) search.focus();
    });
    document.addEventListener("keydown", handleKeyboardSearch);

    fetch("/data/chemistry/periodic-table/elements.v1.json", { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) throw new Error("Element data returned HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.records) || data.records.length !== 118) {
          throw new Error("The periodic-table dataset is incomplete.");
        }
        elements = data.records.slice().sort(function (a, b) { return a.atomicNumber - b.atomicNumber; });
        if (elementCount) elementCount.textContent = String(elements.length);
        mountElements();
        var hydrogen = elements.find(function (element) { return element.atomicNumber === 1; });
        if (hydrogen) selectElement(hydrogen);
      })
      .catch(function (error) {
        mainGrid.replaceChildren();
        var errorPanel = createNode("div", "load-error",
          "Element data could not be loaded. Check your connection or reload the page. " + (error && error.message ? error.message : ""));
        errorPanel.style.gridColumn = "1 / -1";
        mainGrid.appendChild(errorPanel);
        if (resultCount) resultCount.textContent = "Data unavailable";
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})(typeof window !== "undefined" ? window : globalThis, typeof document !== "undefined" ? document : null);
