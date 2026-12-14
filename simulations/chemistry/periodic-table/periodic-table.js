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
    nistFirstIonizationEnergyEv: {
      id: "nistFirstIonizationEnergyEv",
      key: "nistFirstIonizationEnergyEv",
      label: "First ionization energy (NIST ASD v5.12)",
      shortLabel: "First ionisation energy · NIST",
      unit: "eV",
      digits: 4,
      note: "NIST ASD ground-state neutral-atom values through Hs (Z=108). Raw brackets, parentheses, available uncertainty and bibliography are preserved. A bracket qualifier does not mean a directly measured value."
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

  var SLATER_GROUPS = [
    { id: "1sp", n: 1, type: "sp" },
    { id: "2sp", n: 2, type: "sp" },
    { id: "3sp", n: 3, type: "sp" },
    { id: "3d", n: 3, type: "d" },
    { id: "4sp", n: 4, type: "sp" },
    { id: "4d", n: 4, type: "d" },
    { id: "4f", n: 4, type: "f" },
    { id: "5sp", n: 5, type: "sp" },
    { id: "5d", n: 5, type: "d" },
    { id: "5f", n: 5, type: "f" },
    { id: "6sp", n: 6, type: "sp" },
    { id: "6d", n: 6, type: "d" },
    { id: "7sp", n: 7, type: "sp" }
  ];

  function parseElectronConfiguration(record) {
    var source = record && (record.expandedConfiguration || record.configuration) || "";
    var tokens = source.match(/\d+[spdf]\d+/g) || [];
    var counts = Object.create(null);
    var total = 0;
    tokens.forEach(function (token) {
      var match = token.match(/^(\d+)([spdf])(\d+)$/);
      if (!match) return;
      var key = match[1] + match[2];
      var count = Number(match[3]);
      counts[key] = (counts[key] || 0) + count;
      total += count;
    });
    return { counts: counts, totalElectrons: total, tokens: tokens };
  }

  function getOccupiedSubshells(record) {
    var parsed = parseElectronConfiguration(record);
    return parsed.tokens.map(function (token) {
      var match = token.match(/^(\d+)([spdf])(\d+)$/);
      return match ? {
        value: match[1] + match[2],
        n: Number(match[1]),
        type: match[2],
        count: Number(match[3])
      } : null;
    }).filter(Boolean).sort(function (a, b) {
      return a.n - b.n || "spdf".indexOf(a.type) - "spdf".indexOf(b.type);
    }).filter(function (item, index, list) {
      return list.findIndex(function (other) { return other.value === item.value; }) === index;
    });
  }

  function calculateSlater(record, targetOrbital) {
    if (!record || !record.electronCountValidated) {
      return { valid: false, message: "Configuration is not validated against the atomic number." };
    }
    var match = String(targetOrbital || "").match(/^(\d+)([spdf])$/);
    if (!match) return { valid: false, message: "Choose an occupied s, p, d or f subshell." };
    var n = Number(match[1]);
    var type = match[2];
    var groupId = n + (type === "s" || type === "p" ? "sp" : type);
    var groupIndex = SLATER_GROUPS.findIndex(function (group) { return group.id === groupId; });
    var parsed = parseElectronConfiguration(record);
    var targetCount = parsed.counts[n + type] || 0;
    if (groupIndex < 0 || targetCount < 1) {
      return { valid: false, message: "The selected subshell is not occupied in this configuration." };
    }

    var sameGroup = SLATER_GROUPS[groupIndex];
    var sameGroupCount = sameGroup.type === "sp"
      ? (parsed.counts[n + "s"] || 0) + (parsed.counts[n + "p"] || 0)
      : (parsed.counts[n + type] || 0);
    var sameCoefficient = n === 1 && type === "s" ? 0.30 : 0.35;
    var contributions = [];
    var shielding = 0;

    for (var i = 0; i < groupIndex; i += 1) {
      var previous = SLATER_GROUPS[i];
      var previousCount = previous.type === "sp"
        ? (parsed.counts[previous.n + "s"] || 0) + (parsed.counts[previous.n + "p"] || 0)
        : (parsed.counts[previous.n + previous.type] || 0);
      if (!previousCount) continue;
      var coefficient = type === "s" || type === "p"
        ? (previous.id === (n - 1) + "sp" ? 0.85 : 1.00)
        : 1.00;
      var subtotal = previousCount * coefficient;
      shielding += subtotal;
      contributions.push({
        group: previous.type === "sp" ? previous.n + "s/" + previous.n + "p" : previous.n + previous.type,
        electrons: previousCount,
        coefficient: coefficient,
        subtotal: subtotal
      });
    }

    var sameOther = Math.max(0, sameGroupCount - 1);
    if (sameOther) {
      var sameSubtotal = sameOther * sameCoefficient;
      shielding += sameSubtotal;
      contributions.push({
        group: sameGroup.type === "sp" ? n + "s/" + n + "p (same group)" : n + type + " (same group)",
        electrons: sameOther,
        coefficient: sameCoefficient,
        subtotal: sameSubtotal
      });
    }

    return {
      valid: true,
      atomicNumber: record.atomicNumber,
      symbol: record.symbol,
      orbital: n + type,
      orbitalType: type,
      configuration: record.configuration,
      configurationStatus: record.status,
      shieldingConstant: shielding,
      effectiveNuclearCharge: record.atomicNumber - shielding,
      electronCount: parsed.totalElectrons,
      contributions: contributions,
      model: "Slater's semi-empirical shielding rules",
      caveat: "Approximate orbital-specific model estimate; not a measured charge or an exact quantum-chemical result."
    };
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
    trendProperties: TREND_PROPERTIES,
    slaterGroups: SLATER_GROUPS,
    parseElectronConfiguration: parseElectronConfiguration,
    getOccupiedSubshells: getOccupiedSubshells,
    calculateSlater: calculateSlater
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
    if (property.id === "nistFirstIonizationEnergyEv") {
      var notation = trendRecord && trendRecord.nistFirstIonizationNotation;
      var notationLabel = notation === "square-bracket" ? "interpolated / extrapolated / semi-empirical" :
        notation === "parentheses" ? "ab-initio / non-evaluated-experimental method" : "unbracketed in NIST output";
      var rawValue = trendRecord && trendRecord.nistFirstIonizationRawValue || "not listed";
      var uncertainty = trendRecord && Number.isFinite(trendRecord.nistFirstIonizationUncertaintyEv)
        ? " · uncertainty ±" + trendRecord.nistFirstIonizationUncertaintyEv + " eV"
        : " · uncertainty not listed";
      var bibliography = trendRecord && trendRecord.nistFirstIonizationBibliographicCode
        ? " · reference " + trendRecord.nistFirstIonizationBibliographicCode : "";
      trendCard.appendChild(createNode("small", "", "NIST ASD v5.12 · " + notationLabel + " · raw " + rawValue + uncertainty + bibliography));
      var nistLink = createNode("a", "source-link", "NIST Atomic Spectra Database ↗");
      nistLink.href = "https://physics.nist.gov/PhysRefData/ASD/ionEnergy.html";
      nistLink.target = "_blank";
      nistLink.rel = "noopener noreferrer";
      trendCard.appendChild(nistLink);
    } else {
      trendCard.appendChild(createNode("small", "", "Source: PubChem-adapted snapshot · 2026-09-04"));
    }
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
      "Values retain their source, definition and qualifier. NIST bracketed/theoretical entries are not direct experimental measurements; condition-dependent values must only be compared under compatible conventions. Missing values are never estimated.");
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
    var compoundSelect = document.getElementById("compound-module");
    var compoundPanel = document.getElementById("compound-panel");
    var compoundChart = document.getElementById("compound-chart");
    var compoundChartCard = document.getElementById("compound-chart-card");
    var slaterElementSelect = document.getElementById("slater-element");
    var slaterOrbitalSelect = document.getElementById("slater-orbital");
    var slaterSummary = document.getElementById("slater-summary");
    var slaterBreakdown = document.getElementById("slater-breakdown");
    var slaterStatus = document.getElementById("slater-status");
    var fajansCharge = document.getElementById("fajans-charge");
    var fajansCationSize = document.getElementById("fajans-cation-size");
    var fajansAnionSize = document.getElementById("fajans-anion-size");
    var fajansSvg = document.getElementById("fajans-svg");
    var fajansLevel = document.getElementById("fajans-level");
    var fajansCaption = document.getElementById("fajans-caption");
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
    var compoundModules = [];
    var electronConfigurations = [];
    var sourceRecords = [];
    var sourcesById = new Map();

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
      if (slaterElementSelect) {
        slaterElementSelect.value = String(element.atomicNumber);
        renderSlaterOrbitalOptions();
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


    function formatCompoundNumber(value) {
      if (typeof value !== "number" || !Number.isFinite(value)) return "—";
      if (value !== 0 && Math.abs(value) < 0.001) return value.toExponential(2);
      return value.toLocaleString("en-IN", { maximumFractionDigits: 4 });
    }

    function appendSourceLinks(host, sourceIds) {
      if (!Array.isArray(sourceIds) || !sourceIds.length) return;
      var box = createNode("div", "compound-source-links");
      box.appendChild(createNode("span", "section-kicker", "SOURCES"));
      sourceIds.forEach(function (id) {
        var source = sourcesById.get(id);
        if (!source) return;
        var link = createNode("a", "", source.name);
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        box.appendChild(link);
      });
      host.appendChild(box);
    }

    function renderRanking(container, ranking) {
      var card = createNode("article", "compound-ranking-card");
      card.appendChild(createNode("span", "section-kicker", ranking.label));
      var track = createNode("div", "compound-ranking-track");
      (ranking.species || []).forEach(function (species, index) {
        var item = createNode("div", "compound-ranking-item");
        item.appendChild(createNode("span", "compound-rank-number", String(index + 1).padStart(2, "0")));
        item.appendChild(createNode("strong", "", species));
        if (index < ranking.species.length - 1) item.appendChild(createNode("span", "compound-rank-arrow", "›"));
        track.appendChild(item);
      });
      card.appendChild(track);
      card.appendChild(createNode("p", "compound-ranking-order", ranking.order || ""));
      container.appendChild(card);
    }

    function renderNumericTable(container, tableData) {
      var wrapper = createNode("div", "compound-table-scroll");
      var table = createNode("table", "compound-data-table");
      var thead = createNode("thead");
      var headerRow = createNode("tr");
      headerRow.appendChild(createNode("th", "", "Species"));
      tableData.columns.forEach(function (column) {
        headerRow.appendChild(createNode("th", "", column.label));
      });
      thead.appendChild(headerRow);
      var tbody = createNode("tbody");
      (tableData.rows || []).forEach(function (row) {
        var tr = createNode("tr");
        tr.appendChild(createNode("th", "", row.species));
        tableData.columns.forEach(function (column) {
          var value = row[column.key];
          tr.appendChild(createNode("td", "", value == null ? "—" : formatCompoundNumber(value) + (column.unit ? " " + column.unit : "")));
        });
        tbody.appendChild(tr);
      });
      table.appendChild(thead);
      table.appendChild(tbody);
      wrapper.appendChild(table);
      container.appendChild(wrapper);
      container.appendChild(createNode("p", "compound-table-conditions", tableData.conditions || ""));
    }

    function drawCompoundChart(module) {
      if (!compoundChart || !compoundChartCard) return;
      var tableData = module && module.numericTable;
      if (!tableData || !tableData.rows || !tableData.rows.length || !tableData.columns.length) {
        compoundChartCard.classList.add("is-hidden");
        return;
      }
      compoundChartCard.classList.remove("is-hidden");
      var key = tableData.columns[0].key;
      var points = tableData.rows.map(function (row) {
        return { label: row.species, value: row[key] };
      }).filter(function (point) { return typeof point.value === "number" && Number.isFinite(point.value); });
      var rect = compoundChart.getBoundingClientRect();
      var width = Math.max(300, Math.round(rect.width || 640));
      var height = Math.max(190, Math.round(rect.height || 220));
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      compoundChart.width = Math.round(width * dpr);
      compoundChart.height = Math.round(height * dpr);
      var ctx = compoundChart.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (!points.length) return;

      var min = Math.min(0, ...points.map(function (p) { return p.value; }));
      var max = Math.max(0, ...points.map(function (p) { return p.value; }));
      var span = max - min || 1;
      var left = 42, right = 14, top = 16, bottom = 44;
      var plotW = width - left - right;
      var plotH = height - top - bottom;
      var yZero = top + (max / span) * plotH;
      ctx.strokeStyle = "rgba(159,190,220,.24)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, yZero);
      ctx.lineTo(width - right, yZero);
      ctx.stroke();
      var gap = 9;
      var barW = Math.max(12, (plotW - gap * (points.length - 1)) / points.length);
      points.forEach(function (point, index) {
        var x = left + index * (barW + gap);
        var y = top + ((max - point.value) / span) * plotH;
        var barH = Math.max(2, Math.abs(yZero - y));
        ctx.fillStyle = "rgba(83,205,224,.78)";
        ctx.strokeStyle = "rgba(180,244,255,.42)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, Math.min(y, yZero), barW, barH, 4);
        else ctx.rect(x, Math.min(y, yZero), barW, barH);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#a9bfd5";
        ctx.font = "8px DM Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillText(point.label, x + barW / 2, height - 18);
        ctx.fillStyle = "#e0f7ff";
        ctx.fillText(formatCompoundNumber(point.value), x + barW / 2, Math.max(11, Math.min(y, yZero) - 5));
      });
      ctx.fillStyle = "#7794ae";
      ctx.font = "8px DM Mono, monospace";
      ctx.textAlign = "left";
      ctx.fillText(tableData.columns[0].label, left, 10);
    }

    function renderCompoundModule() {
      if (!compoundPanel || !compoundSelect) return;
      var module = compoundModules.find(function (entry) { return entry.id === compoundSelect.value; });
      if (!module) return;
      compoundPanel.replaceChildren();
      var head = createNode("div", "compound-module-head");
      head.appendChild(createNode("span", "section-kicker", String(module.category || "CHEMISTRY").toUpperCase().replace(/-/g, " ")));
      head.appendChild(createNode("h3", "", module.title));
      head.appendChild(createNode("p", "compound-subtitle", module.subtitle || ""));
      head.appendChild(createNode("p", "compound-summary", module.summary || ""));
      compoundPanel.appendChild(head);

      if (Array.isArray(module.rankings) && module.rankings.length) {
        var rankings = createNode("div", "compound-rankings");
        module.rankings.forEach(function (ranking) { renderRanking(rankings, ranking); });
        compoundPanel.appendChild(rankings);
      }

      if (module.numericTable) {
        var tableSection = createNode("section", "compound-data-section");
        tableSection.appendChild(createNode("h4", "", module.numericTable.label));
        renderNumericTable(tableSection, module.numericTable);
        compoundPanel.appendChild(tableSection);
      }

      if (Array.isArray(module.examples) && module.examples.length) {
        var examples = createNode("div", "compound-example-grid");
        module.examples.forEach(function (example) {
          var card = createNode("article", "compound-example-card");
          card.appendChild(createNode("strong", "", example.formula));
          card.appendChild(createNode("span", "compound-example-character", example.character));
          card.appendChild(createNode("p", "", example.reaction));
          examples.appendChild(card);
        });
        compoundPanel.appendChild(examples);
      }

      if (Array.isArray(module.equations) && module.equations.length) {
        var equations = createNode("div", "compound-equations");
        equations.appendChild(createNode("span", "section-kicker", "DECOMPOSITION / REACTION EQUATIONS"));
        module.equations.forEach(function (equation) {
          var row = createNode("div", "compound-equation-row");
          row.appendChild(createNode("span", "", equation.label));
          row.appendChild(createNode("code", "", equation.formula));
          equations.appendChild(row);
        });
        compoundPanel.appendChild(equations);
      }

      var mechanism = createNode("section", "compound-explanation-card");
      mechanism.appendChild(createNode("span", "section-kicker", "WHY THE TREND OCCURS"));
      mechanism.appendChild(createNode("p", "", module.mechanism || "No mechanism note has been registered."));
      compoundPanel.appendChild(mechanism);

      if (Array.isArray(module.exceptions) && module.exceptions.length) {
        var exceptions = createNode("section", "compound-exceptions");
        exceptions.appendChild(createNode("span", "section-kicker", "EXCEPTIONS / LIMITATIONS"));
        var exceptionList = createNode("ul");
        module.exceptions.forEach(function (item) { exceptionList.appendChild(createNode("li", "", item)); });
        exceptions.appendChild(exceptionList);
        compoundPanel.appendChild(exceptions);
      }

      var trap = createNode("div", "compound-exam-trap");
      trap.appendChild(createNode("span", "section-kicker", "JEE CHECKPOINT"));
      trap.appendChild(createNode("p", "", module.examTrap || ""));
      compoundPanel.appendChild(trap);
      compoundPanel.appendChild(createNode("p", "compound-conditions", module.conditions || ""));
      appendSourceLinks(compoundPanel, module.sourceIds);
      drawCompoundChart(module);
    }

    function renderSlaterElementOptions() {
      if (!slaterElementSelect) return;
      slaterElementSelect.replaceChildren();
      elements.forEach(function (element) {
        var option = createNode("option", "", element.atomicNumber + " · " + element.symbol + " · " + element.name);
        option.value = String(element.atomicNumber);
        slaterElementSelect.appendChild(option);
      });
      slaterElementSelect.value = "1";
      renderSlaterOrbitalOptions();
    }

    function renderSlaterOrbitalOptions() {
      if (!slaterElementSelect || !slaterOrbitalSelect) return;
      var record = electronConfigurations.find(function (item) {
        return item.atomicNumber === Number(slaterElementSelect.value);
      });
      slaterOrbitalSelect.replaceChildren();
      if (!record) return;
      var occupied = window.VSHPeriodicTableCore.getOccupiedSubshells(record);
      occupied.forEach(function (orbital) {
        var option = createNode("option", "", orbital.value + " · " + orbital.count + " e⁻");
        option.value = orbital.value;
        slaterOrbitalSelect.appendChild(option);
      });
      if (slaterOrbitalSelect.options.length) {
        slaterOrbitalSelect.selectedIndex = slaterOrbitalSelect.options.length - 1;
      }
      updateSlaterResult();
    }

    function updateSlaterResult() {
      if (!slaterElementSelect || !slaterOrbitalSelect || !slaterSummary || !slaterBreakdown) return;
      var record = electronConfigurations.find(function (item) {
        return item.atomicNumber === Number(slaterElementSelect.value);
      });
      var result = window.VSHPeriodicTableCore.calculateSlater(record, slaterOrbitalSelect.value);
      slaterSummary.replaceChildren();
      slaterBreakdown.replaceChildren();
      if (!result.valid) {
        slaterSummary.appendChild(createNode("p", "slater-error", result.message));
        return;
      }

      var headline = createNode("div", "slater-result-head");
      var zeff = createNode("div", "slater-zeff-value");
      zeff.appendChild(createNode("span", "", "ESTIMATED EFFECTIVE NUCLEAR CHARGE"));
      zeff.appendChild(createNode("strong", "", "Zeff = " + result.effectiveNuclearCharge.toFixed(2)));
      var shield = createNode("div", "slater-shield-value");
      shield.appendChild(createNode("span", "", "SHIELDING CONSTANT"));
      shield.appendChild(createNode("strong", "", "S = " + result.shieldingConstant.toFixed(2)));
      headline.appendChild(zeff);
      headline.appendChild(shield);
      slaterSummary.appendChild(headline);
      slaterSummary.appendChild(createNode("p", "slater-equation", "Zeff = Z − S = " + result.atomicNumber + " − " + result.shieldingConstant.toFixed(2) + " = " + result.effectiveNuclearCharge.toFixed(2)));
      slaterSummary.appendChild(createNode("p", "slater-selected-orbital", result.symbol + " · " + result.configuration + " · target electron: " + result.orbital));
      if (result.configurationStatus !== "source-listed") {
        slaterSummary.appendChild(createNode("p", "slater-config-warning", "Configuration status: " + result.configurationStatus + ". Treat this result as a model estimate from a calculated/predicted configuration."));
      }

      var title = createNode("span", "section-kicker", "SHIELDING CONTRIBUTIONS · Σ(nᵢ × Sᵢ)");
      slaterBreakdown.appendChild(title);
      var table = createNode("table", "slater-breakdown-table");
      var head = createNode("tr");
      ["Group","Electrons","Coefficient","Contribution"].forEach(function (label) { head.appendChild(createNode("th", "", label)); });
      var thead = createNode("thead");
      thead.appendChild(head);
      table.appendChild(thead);
      var tbody = createNode("tbody");
      result.contributions.forEach(function (item) {
        var row = createNode("tr");
        row.appendChild(createNode("td", "", item.group));
        row.appendChild(createNode("td", "", item.electrons));
        row.appendChild(createNode("td", "", item.coefficient.toFixed(2)));
        row.appendChild(createNode("td", "", item.subtotal.toFixed(2)));
        tbody.appendChild(row);
      });
      table.appendChild(tbody);
      slaterBreakdown.appendChild(table);
      if (!result.contributions.length) {
        slaterBreakdown.appendChild(createNode("p", "slater-no-shielding", "No other electrons contribute in the selected 1s case."));
      }
      slaterBreakdown.appendChild(createNode("p", "slater-caveat", result.caveat));
      if (slaterStatus) slaterStatus.textContent = "Model: Slater's semi-empirical rules · 118 configurations count-validated";
    }

    function updateFajansVisualizer() {
      if (!fajansSvg || !fajansCharge || !fajansCationSize || !fajansAnionSize) return;
      var charge = Number(fajansCharge.value);
      var size = fajansCationSize.value;
      var anion = fajansAnionSize.value;
      var sizeRank = size === "small" ? 1 : size === "medium" ? 2 : 3;
      var anionRank = anion === "small" ? 1 : anion === "medium" ? 2 : 3;
      var tendency = charge * anionRank / sizeRank;
      var level = tendency >= 4 ? 3 : tendency >= 2.2 ? 2 : 1;
      var labels = ["Low", "Moderate", "High"];
      var cationRadius = size === "small" ? 15 : size === "medium" ? 23 : 31;
      var anionRadius = anion === "small" ? 26 : anion === "medium" ? 34 : 42;
      var shift = 4 + level * 5;
      fajansSvg.replaceChildren();

      function svgNode(name, attrs, text) {
        var node = document.createElementNS("http://www.w3.org/2000/svg", name);
        Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, String(attrs[key])); });
        if (text != null) node.textContent = String(text);
        return node;
      }

      fajansSvg.appendChild(svgNode("line",{x1:18,y1:88,x2:342,y2:88,stroke:"rgba(154,190,229,.22)","stroke-width":1}));
      fajansSvg.appendChild(svgNode("circle",{cx:74,cy:88,r:cationRadius,fill:"rgba(115,217,239,.26)",stroke:"#89e5f4","stroke-width":2}));
      fajansSvg.appendChild(svgNode("text",{x:74,y:92,fill:"#e4f8ff","font-size":11,"font-family":"DM Mono","text-anchor":"middle"},"M" + (charge === 1 ? "⁺" : charge === 2 ? "²⁺" : "³⁺")));
      fajansSvg.appendChild(svgNode("ellipse",{cx:250-shift,cy:88,rx:anionRadius+level*4,ry:anionRadius-level*2,fill:"rgba(172,143,246,.19)",stroke:"#b7a6ff","stroke-width":2}));
      fajansSvg.appendChild(svgNode("ellipse",{cx:250-shift-8,cy:88,rx:Math.max(8,anionRadius*.35),ry:Math.max(7,(anionRadius-level*2)*.42),fill:"rgba(199,182,255,.11)",stroke:"rgba(202,189,255,.35)","stroke-width":1}));
      fajansSvg.appendChild(svgNode("text",{x:250-shift,y:92,fill:"#f0eaff","font-size":11,"font-family":"DM Mono","text-anchor":"middle"},"X⁻"));
      fajansSvg.appendChild(svgNode("path",{d:"M 112 88 C 144 48, 174 48, 202 81",fill:"none",stroke:"#78d9e9","stroke-width":2,"stroke-dasharray":"4 5"}));
      fajansSvg.appendChild(svgNode("path",{d:"M 195 73 L 204 83 L 190 85",fill:"none",stroke:"#78d9e9","stroke-width":2}));
      fajansSvg.appendChild(svgNode("text",{x:74,y:145,fill:"#8eb8ce","font-size":9,"font-family":"DM Mono","text-anchor":"middle"},"CATION"));
      fajansSvg.appendChild(svgNode("text",{x:250-shift,y:145,fill:"#b4a8e8","font-size":9,"font-family":"DM Mono","text-anchor":"middle"},"ANION CLOUD"));
      if (fajansLevel) fajansLevel.textContent = labels[level-1] + " qualitative polarisation tendency";
      if (fajansCaption) {
        fajansCaption.textContent = "Illustrative only: " + charge + "+ charge, " + size + " cation, " + anion + " anion. No numeric covalent percentage is inferred.";
      }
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
        }),
        fetch("/data/chemistry/periodic-table/compound-trends.v1.json", { cache: "no-cache" }).then(function (response) {
          if (!response.ok) throw new Error("Compound trend data returned HTTP " + response.status);
          return response.json();
        }),
        fetch("/data/chemistry/periodic-table/electron-configurations.v1.json", { cache: "no-cache" }).then(function (response) {
          if (!response.ok) throw new Error("Electron-configuration data returned HTTP " + response.status);
          return response.json();
        }),
        fetch("/data/chemistry/periodic-table/sources.v1.json", { cache: "no-cache" }).then(function (response) {
          if (!response.ok) throw new Error("Source registry returned HTTP " + response.status);
          return response.json();
        })
      ]).then(function (payload) {
        var elementData = payload[0];
        var trendData = payload[1];
        var compoundData = payload[2];
        var configurationData = payload[3];
        var sourceData = payload[4];
        if (!elementData || !Array.isArray(elementData.records) || elementData.records.length !== 118) {
          throw new Error("The 118-element identity dataset is incomplete.");
        }
        if (!trendData || !Array.isArray(trendData.records) || trendData.records.length !== 118) {
          throw new Error("The 118-element trend snapshot is incomplete.");
        }
        if (!compoundData || !Array.isArray(compoundData.modules) || compoundData.modules.length !== 12) {
          throw new Error("The Phase 3 compound trend atlas is incomplete.");
        }
        if (!configurationData || !Array.isArray(configurationData.records) || configurationData.records.length !== 118) {
          throw new Error("The 118-element electron-configuration set is incomplete.");
        }
        if (!sourceData || !Array.isArray(sourceData.sources)) {
          throw new Error("The source registry is incomplete.");
        }
        elements = elementData.records.slice().sort(function (a, b) { return a.atomicNumber - b.atomicNumber; });
        trendRecords = trendData.records.slice().sort(function (a, b) { return a.atomicNumber - b.atomicNumber; });
        compoundModules = compoundData.modules.slice();
        electronConfigurations = configurationData.records.slice().sort(function (a, b) { return a.atomicNumber - b.atomicNumber; });
        sourceRecords = sourceData.sources;
        sourcesById.clear();
        sourceRecords.forEach(function (source) { sourcesById.set(source.id, source); });
        trendRecords.forEach(function (record, index) {
          if (record.atomicNumber !== elements[index].atomicNumber || record.symbol !== elements[index].symbol) {
            throw new Error("Element identity mismatch in trend record Z=" + record.atomicNumber);
          }
          trendByZ.set(record.atomicNumber, record);
        });
        electronConfigurations.forEach(function (record, index) {
          if (record.atomicNumber !== elements[index].atomicNumber ||
              record.symbol !== elements[index].symbol ||
              record.parsedElectronCount !== record.atomicNumber ||
              !record.electronCountValidated) {
            throw new Error("Electron configuration validation failed at Z=" + record.atomicNumber);
          }
        });
        if (elementCount) elementCount.textContent = String(elements.length);
        updateTrendSummary();
        mountElements();
        renderCompoundModule();
        renderSlaterElementOptions();
        updateFajansVisualizer();
        var hydrogen = elements.find(function (element) { return element.atomicNumber === 1; });
        if (hydrogen) selectElement(hydrogen);
        if (trendCanvas && typeof window.ResizeObserver === "function") {
          chartObserver = new window.ResizeObserver(function () {
            drawTrendChart();
            drawCompoundChart(compoundModules.find(function (entry) { return compoundSelect && entry.id === compoundSelect.value; }));
          });
          chartObserver.observe(trendCanvas.parentElement);
          if (compoundChart) chartObserver.observe(compoundChart.parentElement);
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
    if (compoundSelect) compoundSelect.addEventListener("change", renderCompoundModule);
    if (slaterElementSelect) slaterElementSelect.addEventListener("change", renderSlaterOrbitalOptions);
    if (slaterOrbitalSelect) slaterOrbitalSelect.addEventListener("change", updateSlaterResult);
    [fajansCharge, fajansCationSize, fajansAnionSize].forEach(function (control) {
      if (control) control.addEventListener("change", updateFajansVisualizer);
    });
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
