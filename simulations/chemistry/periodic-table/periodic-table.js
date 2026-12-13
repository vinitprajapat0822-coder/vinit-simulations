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

  var TREND_PROPERTIES = {
    electronegativityPauling: {
      id: "electronegativityPauling",
      key: "electronegativityPauling",
      label: "Electronegativity (Pauling)",
      shortLabel: "Electronegativity",
      unit: "Pauling",
      digits: 2,
      note: "Pauling-scale values only. Noble gases and other elements without a source value remain blank; this is not a universal electronegativity scale."
    },
    pubchemAtomicRadiusPm: {
      id: "pubchemAtomicRadiusPm",
      key: "pubchemAtomicRadiusPm",
      label: "Atomic radius (PubChem-reported)",
      shortLabel: "Atomic radius",
      unit: "pm",
      digits: 0,
      note: "The adapted source does not state which radius definition is used. Treat this as a PubChem-reported radius only, not as covalent, metallic, ionic or van der Waals radius."
    },
    ionizationEnergyEv: {
      id: "ionizationEnergyEv",
      key: "ionizationEnergyEv",
      label: "Ionization energy (PubChem-reported)",
      shortLabel: "Ionization energy",
      unit: "eV",
      digits: 3,
      note: "One element-level value is supplied by the snapshot. Successive ionisation stages are not represented in this map."
    },
    electronAffinityEv: {
      id: "electronAffinityEv",
      key: "electronAffinityEv",
      label: "Electron affinity (PubChem-reported)",
      shortLabel: "Electron affinity",
      unit: "eV",
      digits: 3,
      note: "Values and signs are preserved exactly as exported by PubChem. VSH does not reverse the sign or mix conventions from other sources."
    },
    densityGPerCm3: {
      id: "densityGPerCm3",
      key: "densityGPerCm3",
      label: "Density",
      shortLabel: "Density",
      unit: "g cm⁻³",
      digits: 3,
      note: "Density is phase- and condition-dependent. The adapted snapshot does not fully normalise temperature, pressure, allotrope or material state."
    },
    meltingPointK: {
      id: "meltingPointK",
      key: "meltingPointK",
      label: "Melting point",
      shortLabel: "Melting point",
      unit: "K",
      digits: 2,
      note: "Source-reported kelvin values. Allotrope, pressure and measurement conditions can differ or be unspecified."
    },
    boilingPointK: {
      id: "boilingPointK",
      key: "boilingPointK",
      label: "Boiling point",
      shortLabel: "Boiling point",
      unit: "K",
      digits: 2,
      note: "Source-reported kelvin values. Pressure and measurement conditions can differ or be unspecified."
    }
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

  function numericValue(record, key) {
    if (!record) return null;
    var value = record[key];
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  function getTrendStats(records, key) {
    var values = (records || []).map(function (row) { return numericValue(row, key); })
      .filter(function (value) { return value !== null; });
    var min = values.length ? Math.min.apply(Math, values) : null;
    var max = values.length ? Math.max.apply(Math, values) : null;
    return {
      available: values.length,
      missing: (records || []).length - values.length,
      total: (records || []).length,
      min: min,
      max: max
    };
  }

  function normalizeTrendValue(value, stats) {
    if (typeof value !== "number" || !Number.isFinite(value) || !stats || stats.min === null) return null;
    if (stats.max === stats.min) return 0.5;
    return Math.max(0, Math.min(1, (value - stats.min) / (stats.max - stats.min)));
  }

  function formatTrendValue(value, property) {
    if (typeof value !== "number" || !Number.isFinite(value)) return "Not available";
    var digits = property && Number.isInteger(property.digits) ? property.digits : 3;
    var unit = property && property.unit ? " " + property.unit : "";
    return value.toLocaleString("en-IN", { maximumFractionDigits: digits }) + unit;
  }

  function trendMeta(propertyId) {
    return TREND_PROPERTIES[propertyId] || TREND_PROPERTIES.electronegativityPauling;
  }

  var core = {
    normalizeSearch: normalizeSearch,
    matchesElement: matchesElement,
    familyLabel: familyLabel,
    colorKey: colorKey,
    atomicMassDisplay: atomicMassDisplay,
    massSourceLabel: massSourceLabel,
    isPredicted: isPredicted,
    numericValue: numericValue,
    getTrendStats: getTrendStats,
    normalizeTrendValue: normalizeTrendValue,
    formatTrendValue: formatTrendValue,
    trendMeta: trendMeta,
    trendProperties: TREND_PROPERTIES
  };
  window.VSHPeriodicTableCore = core;

  if (!document || !document.getElementById) return;

  function createNode(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function createTextLink(label, href) {
    var link = createNode("a", "", label);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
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
    tile.dataset.baseTitle = tile.title;
    tile.addEventListener("click", function () { onSelect(element); });
    return tile;
  }

  function appendStat(container, label, value) {
    var card = createNode("div", "stat-card");
    card.appendChild(createNode("span", "", label));
    card.appendChild(createNode("strong", "", value == null || value === "" ? "—" : value));
    container.appendChild(card);
  }

  function renderInspector(element, detailRoot, trendRecord, propertyId) {
    detailRoot.replaceChildren();
    var property = trendMeta(propertyId);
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

    var trendCard = createNode("div", "element-trend-card");
    trendCard.appendChild(createNode("span", "", "CURRENT TREND · " + property.shortLabel.toUpperCase()));
    trendCard.appendChild(createNode("strong", "", formatTrendValue(numericValue(trendRecord, property.key), property)));
    trendCard.appendChild(createNode("small", "", "Source: PubChem-adapted snapshot · 2026-09-04"));
    detailRoot.appendChild(trendCard);

    if (trendRecord && trendRecord.oxidationStates) {
      var oxidation = createNode("div", "oxidation-card");
      oxidation.appendChild(createNode("span", "", "REPORTED OXIDATION STATES"));
      var parts = String(trendRecord.oxidationStates).split(",").map(function (value) { return value.trim(); }).filter(Boolean);
      var chips = createNode("div", "oxidation-chips");
      parts.forEach(function (part) { chips.appendChild(createNode("span", "oxidation-chip", part)); });
      oxidation.appendChild(chips);
      oxidation.appendChild(createNode("small", "", "Reported possibilities; occurrence and stability depend on the compound and chemical environment."));
      detailRoot.appendChild(oxidation);
    }

    if (trendRecord && trendRecord.standardState) {
      var stateLine = createNode("p", "element-state-line", "Source-reported state: " + trendRecord.standardState);
      detailRoot.appendChild(stateLine);
    }

    var sourceLine = createNode("p", "source-line");
    sourceLine.appendChild(document.createTextNode("Mass reference: "));
    sourceLine.appendChild(createTextLink(
      element.atomicWeight && element.atomicWeight.sourceId === "ciaaw-radioactive-nubase-2026"
        ? "CIAAW / NUBASE 2026" : "CIAAW Abridged Atomic Weights 2024",
      element.atomicWeight && element.atomicWeight.sourceId === "ciaaw-radioactive-nubase-2026"
        ? "https://www.ciaaw.org/radioactive-elements.htm" : "https://www.ciaaw.org/abridged-atomic-weights.htm"
    ));
    detailRoot.appendChild(sourceLine);

    var callout = createNode("div", "detail-callout",
      "Trend values are source-reported secondary snapshot data. Missing or condition-dependent values are not estimated. Use the source and definition notes before comparing measurements.");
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
    var trendSelect = document.getElementById("trend-property");
    var trendTitle = document.getElementById("trend-title");
    var trendNote = document.getElementById("trend-note");
    var trendCoverage = document.getElementById("trend-coverage");
    var trendStatsNode = document.getElementById("trend-stats");
    var trendLegend = document.getElementById("trend-legend");
    var trendCanvas = document.getElementById("trend-chart");
    var trendCaption = document.getElementById("trend-chart-caption");
    var trendAudioButton = document.getElementById("trend-audio-button");
    var trendAudioStatus = document.getElementById("trend-audio-status");
    var trendResetButton = document.getElementById("trend-family-colors");
    if (!mainGrid || !lanthanoidGrid || !actinoidGrid || !detailRoot) return;

    var elements = [];
    var trendRecords = [];
    var trendByZ = new Map();
    var tileNodes = new Map();
    var selectedZ = null;
    var currentPropertyId = trendSelect ? trendSelect.value : "electronegativityPauling";
    var currentStats = null;
    var chartObserver = null;
    var audioContext = null;
    var audioNodes = [];
    var audioTimer = null;
    var audioPlaying = false;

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

    function selectElement(element) {
      selectedZ = element.atomicNumber;
      tileNodes.forEach(function (node, atomicNumber) {
        node.setAttribute("aria-pressed", String(atomicNumber === selectedZ));
      });
      renderInspector(element, detailRoot, trendByZ.get(element.atomicNumber), currentPropertyId);
      drawTrendChart();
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
        var label = createNode("span", "series-row-label", "f");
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
      applyTrendColors();
    }

    function getSelectedProperty() {
      return trendMeta(currentPropertyId);
    }

    function updateTrendSummary() {
      var property = getSelectedProperty();
      currentStats = getTrendStats(trendRecords, property.key);
      if (trendTitle) trendTitle.textContent = property.label;
      if (trendNote) trendNote.textContent = property.note;
      if (trendCoverage) {
        trendCoverage.textContent = currentStats.available + " / " + currentStats.total +
          " values available · " + currentStats.missing + " missing";
      }
      if (trendStatsNode) {
        trendStatsNode.replaceChildren();
        appendStat(trendStatsNode, "Available", currentStats.available + " / " + currentStats.total);
        appendStat(trendStatsNode, "Minimum", formatTrendValue(currentStats.min, property));
        appendStat(trendStatsNode, "Maximum", formatTrendValue(currentStats.max, property));
      }
      if (trendLegend) {
        trendLegend.replaceChildren();
        trendLegend.appendChild(createNode("span", "legend-low", currentStats.min === null ? "No values" : formatTrendValue(currentStats.min, property)));
        trendLegend.appendChild(createNode("span", "trend-legend-gradient"));
        trendLegend.appendChild(createNode("span", "legend-high", currentStats.max === null ? "No values" : formatTrendValue(currentStats.max, property)));
      }
      if (trendCaption) {
        trendCaption.textContent = "Atomic number on the horizontal axis. Missing observations create visible gaps; values are not interpolated.";
      }
    }

    function applyTrendColors() {
      if (!currentStats) updateTrendSummary();
      var property = getSelectedProperty();
      var active = !!(currentStats && currentStats.available > 0);
      document.body.classList.toggle("trend-mode", active);
      tileNodes.forEach(function (tile, atomicNumber) {
        var record = trendByZ.get(atomicNumber);
        var value = numericValue(record, property.key);
        tile.classList.toggle("is-no-trend-data", active && value === null);
        if (!active || value === null) {
          tile.style.removeProperty("--trend-hue");
          tile.style.removeProperty("--trend-ratio");
          tile.title = tile.dataset.baseTitle || tile.title;
          return;
        }
        var ratio = normalizeTrendValue(value, currentStats);
        var hue = 207 - (ratio * 155);
        tile.style.setProperty("--trend-hue", hue.toFixed(1));
        tile.style.setProperty("--trend-ratio", ratio.toFixed(4));
        tile.title = tile.dataset.baseTitle + " · " + property.shortLabel + ": " + formatTrendValue(value, property);
      });
    }

    function drawTrendChart() {
      if (!trendCanvas || !trendCanvas.getContext || !trendRecords.length) return;
      var rect = trendCanvas.getBoundingClientRect();
      var width = Math.max(280, Math.round(rect.width || 640));
      var height = Math.max(180, Math.round(rect.height || 250));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      trendCanvas.width = Math.round(width * dpr);
      trendCanvas.height = Math.round(height * dpr);
      var context = trendCanvas.getContext("2d");
      if (!context) return;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);

      var property = getSelectedProperty();
      var stats = currentStats || getTrendStats(trendRecords, property.key);
      var left = 54, right = 16, top = 18, bottom = 34;
      var plotWidth = width - left - right;
      var plotHeight = height - top - bottom;
      if (stats.available === 0 || stats.min === null || stats.max === null) {
        context.fillStyle = "#8fa7c3";
        context.font = "12px Inter, sans-serif";
        context.fillText("No source values available for this property.", 18, height / 2);
        return;
      }
      var span = stats.max - stats.min || 1;
      function xAt(z) { return left + ((z - 1) / 117) * plotWidth; }
      function yAt(value) { return top + ((stats.max - value) / span) * plotHeight; }

      context.strokeStyle = "rgba(156,190,226,.13)";
      context.lineWidth = 1;
      context.font = "9px DM Mono, monospace";
      context.fillStyle = "#7895b3";
      for (var tick = 0; tick <= 4; tick += 1) {
        var y = top + (plotHeight * tick / 4);
        var value = stats.max - (span * tick / 4);
        context.beginPath();
        context.moveTo(left, y);
        context.lineTo(width - right, y);
        context.stroke();
        context.textAlign = "right";
        context.fillText(value.toLocaleString("en-IN", { maximumFractionDigits: property.digits }), left - 8, y + 3);
      }
      [1,20,40,60,80,100,118].forEach(function (z) {
        var x = xAt(z);
        context.beginPath();
        context.moveTo(x, top);
        context.lineTo(x, top + plotHeight);
        context.stroke();
        context.textAlign = "center";
        context.fillStyle = "#7895b3";
        context.fillText(String(z), x, height - 11);
      });

      var started = false;
      context.beginPath();
      context.lineWidth = 2.2;
      context.strokeStyle = "#7ce3ee";
      context.shadowColor = "rgba(86,213,238,.34)";
      context.shadowBlur = 9;
      trendRecords.forEach(function (record) {
        var value = numericValue(record, property.key);
        if (value === null) {
          started = false;
          return;
        }
        var x = xAt(record.atomicNumber);
        var y = yAt(value);
        if (!started) { context.moveTo(x, y); started = true; }
        else context.lineTo(x, y);
      });
      context.stroke();
      context.shadowBlur = 0;

      trendRecords.forEach(function (record) {
        var value = numericValue(record, property.key);
        if (value === null) return;
        var x = xAt(record.atomicNumber);
        var y = yAt(value);
        context.beginPath();
        context.arc(x, y, record.atomicNumber === selectedZ ? 4.1 : 2.0, 0, Math.PI * 2);
        context.fillStyle = record.atomicNumber === selectedZ ? "#fff1ad" : "#9cecf4";
        context.fill();
        if (record.atomicNumber === selectedZ) {
          context.beginPath();
          context.arc(x, y, 7, 0, Math.PI * 2);
          context.strokeStyle = "rgba(255,241,173,.7)";
          context.lineWidth = 1.3;
          context.stroke();
        }
      });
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

    function stopSonification() {
      if (audioTimer) window.clearTimeout(audioTimer);
      audioTimer = null;
      audioNodes.forEach(function (node) {
        try { node.stop(); } catch (error) { /* Already stopped. */ }
      });
      audioNodes = [];
      audioPlaying = false;
      if (trendAudioButton) {
        trendAudioButton.textContent = "Sonify selected trend";
        trendAudioButton.setAttribute("aria-pressed", "false");
      }
      if (trendAudioStatus) trendAudioStatus.textContent = "Generated trend sonification · not a recording";
    }

    function sonifyTrend() {
      if (audioPlaying) { stopSonification(); return; }
      var property = getSelectedProperty();
      var available = trendRecords.filter(function (record) {
        return numericValue(record, property.key) !== null;
      });
      if (!available.length || !window.AudioContext && !window.webkitAudioContext) {
        if (trendAudioStatus) trendAudioStatus.textContent = "Audio is unavailable in this browser or for this property.";
        return;
      }
      var AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      if (!audioContext) audioContext = new AudioContextConstructor();
      audioContext.resume().catch(function () {});
      audioPlaying = true;
      audioNodes = [];
      var start = audioContext.currentTime + 0.06;
      var noteDuration = 0.105;
      var gap = 0.018;
      available.forEach(function (record, index) {
        var value = numericValue(record, property.key);
        var ratio = normalizeTrendValue(value, currentStats);
        var frequency = 220 + (ratio * 660);
        var when = start + index * (noteDuration + gap);
        var oscillator = audioContext.createOscillator();
        var gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, when);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(0.028, when + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + noteDuration);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(when);
        oscillator.stop(when + noteDuration + 0.005);
        audioNodes.push(oscillator);
      });
      var totalMs = available.length * (noteDuration + gap) * 1000 + 180;
      if (trendAudioButton) {
        trendAudioButton.textContent = "Stop sonification";
        trendAudioButton.setAttribute("aria-pressed", "true");
      }
      if (trendAudioStatus) {
        trendAudioStatus.textContent = "Sonifying " + available.length + " source values. Pitch follows value; this is generated sonification, not an atomic recording.";
      }
      audioTimer = window.setTimeout(stopSonification, totalMs);
    }

    function loadData() {
      return Promise.all([
        fetch("/data/chemistry/periodic-table/elements.v1.json", { cache: "no-cache" }).then(function (response) {
          if (!response.ok) throw new Error("Element data returned HTTP " + response.status);
          return response.json();
        }),
        fetch("/data/chemistry/periodic-table/trend-values.v1.json", { cache: "no-cache" }).then(function (response) {
          if (!response.ok) throw new Error("Trend data returned HTTP " + response.status);
          return response.json();
        })
      ]).then(function (payload) {
        var elementData = payload[0];
        var trendData = payload[1];
        if (!elementData || !Array.isArray(elementData.records) || elementData.records.length !== 118) {
          throw new Error("The 118-element identity dataset is incomplete.");
        }
        if (!trendData || !Array.isArray(trendData.records) || trendData.records.length !== 118) {
          throw new Error("The 118-element trend snapshot is incomplete.");
        }
        elements = elementData.records.slice().sort(function (a, b) { return a.atomicNumber - b.atomicNumber; });
        trendRecords = trendData.records.slice().sort(function (a, b) { return a.atomicNumber - b.atomicNumber; });
        trendRecords.forEach(function (record, index) {
          if (record.atomicNumber !== elements[index].atomicNumber || record.symbol !== elements[index].symbol) {
            throw new Error("Element identity mismatch in trend record Z=" + record.atomicNumber);
          }
          trendByZ.set(record.atomicNumber, record);
        });
        if (elementCount) elementCount.textContent = String(elements.length);
        updateTrendSummary();
        mountElements();
        var hydrogen = elements.find(function (element) { return element.atomicNumber === 1; });
        if (hydrogen) selectElement(hydrogen);
        if (trendCanvas && typeof window.ResizeObserver === "function") {
          chartObserver = new window.ResizeObserver(drawTrendChart);
          chartObserver.observe(trendCanvas.parentElement);
        } else {
          window.addEventListener("resize", drawTrendChart);
        }
      });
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
    if (trendSelect) trendSelect.addEventListener("change", function () {
      currentPropertyId = trendSelect.value;
      stopSonification();
      updateTrendSummary();
      applyTrendColors();
      if (selectedZ != null) {
        var selected = elements.find(function (element) { return element.atomicNumber === selectedZ; });
        if (selected) renderInspector(selected, detailRoot, trendByZ.get(selectedZ), currentPropertyId);
      }
      drawTrendChart();
    });
    if (trendResetButton) trendResetButton.addEventListener("click", function () {
      document.body.classList.remove("trend-mode");
      tileNodes.forEach(function (tile) {
        tile.classList.remove("is-no-trend-data");
        tile.style.removeProperty("--trend-hue");
        tile.style.removeProperty("--trend-ratio");
      });
      if (trendSelect) {
        trendSelect.value = "electronegativityPauling";
        currentPropertyId = trendSelect.value;
      }
      updateTrendSummary();
      if (selectedZ != null) {
        var selected = elements.find(function (element) { return element.atomicNumber === selectedZ; });
        if (selected) renderInspector(selected, detailRoot, trendByZ.get(selectedZ), currentPropertyId);
      }
      drawTrendChart();
    });
    if (trendAudioButton) trendAudioButton.addEventListener("click", sonifyTrend);
    document.addEventListener("keydown", handleKeyboardSearch);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && audioPlaying) stopSonification();
    });

    loadData().catch(function (error) {
      mainGrid.replaceChildren();
      var errorPanel = createNode("div", "load-error",
        "Element or trend data could not be loaded. Check your connection or reload the page. " +
        (error && error.message ? error.message : ""));
      errorPanel.style.gridColumn = "1 / -1";
      mainGrid.appendChild(errorPanel);
      if (resultCount) resultCount.textContent = "Data unavailable";
      if (trendAudioStatus) trendAudioStatus.textContent = "Trend data unavailable.";
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})(typeof window !== "undefined" ? window : globalThis, typeof document !== "undefined" ? document : null);
