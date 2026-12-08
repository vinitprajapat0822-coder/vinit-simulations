"use strict";

(function () {
  const Model = window.VSHLabIntelligenceModel;
  const labId = document.body && document.body.getAttribute("data-vsh-jee-lab");
  if (!Model || !labId) return;

  const ROOT_CLASS = "vsh-jee-intelligence";
  const idMap = {
    relative: ["rm-mode", "rm-ax", "rm-ay", "rm-avx", "rm-avy", "rm-bx", "rm-by", "rm-bvx", "rm-bvy", "rm-radius"],
    vectors: ["v2-ax", "v2-ay", "v2-bx", "v2-by"],
    uniform: ["u", "a", "T"],
    projectile3d: ["u", "ang"],
    incline: ["m", "th", "mu"],
    incline3d: ["mass", "angle", "friction"],
    circular: ["v", "r", "m"],
    position: ["u", "a", "T"],
    velocity: ["u", "a", "T"],
    river: ["vb", "vr", "w", "mode"],
    air: ["u", "ang", "k"],
    multi: ["a1", "t1", "a2", "t2"],
    newton: ["F", "m"],
    friction: ["mu", "m", "F"],
    inclineforce: ["m", "th", "mu"],
    atwood: ["m1", "m2"],
    spring: ["k", "m", "A"],
    tension: ["m", "a"],
    pseudo: ["m", "A"],
    equilibrium: ["f1", "f2", "ang"]
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function readInputs() {
    const result = {};
    const vectorKeys = { "v2-ax": "ax", "v2-ay": "ay", "v2-bx": "bx", "v2-by": "by" };
    const relativeKeys = {
      "rm-mode": "mode", "rm-ax": "ax", "rm-ay": "ay", "rm-avx": "vax",
      "rm-avy": "vay", "rm-bx": "bx", "rm-by": "by", "rm-bvx": "vbx",
      "rm-bvy": "vby", "rm-radius": "radius"
    };
    (idMap[labId] || []).forEach(id => {
      const node = document.getElementById(id);
      if (!node) return;
      const key = labId === "relative" ? relativeKeys[id] : labId === "vectors" ? vectorKeys[id] : (id === "friction" ? "mu" : id);
      if (node.tagName === "SELECT") result[key] = node.value;
      else result[key] = Number(node.value);
    });
    if (labId === "relative" && result.mode === "1d") {
      result.ay = 0; result.vay = 0; result.by = 0; result.vby = 0;
    }
    return result;
  }

  function buildPanel() {
    const panel = el("section", ROOT_CLASS);
    panel.setAttribute("aria-labelledby", "vsh-jee-title");
    const header = el("div", "vsh-jee-head");
    const heading = el("div", "vsh-jee-heading");
    heading.appendChild(el("span", "vsh-jee-kicker", "VSH · JEE MAIN · LIVE ANALYSIS"));
    heading.appendChild(el("h2", "", "Physics model check"));
    heading.appendChild(el("p", "", "Independent calculations from the experiment controls. The original simulation engine remains unchanged."));
    header.appendChild(heading);
    const badge = el("span", "vsh-jee-badge", "LIVE");
    badge.setAttribute("aria-label", "Live calculation");
    header.appendChild(badge);
    panel.appendChild(header);

    const summary = el("div", "vsh-jee-summary");
    const summaryTitle = el("strong", "", "Current interpretation");
    const summaryText = el("p", "", "");
    summary.appendChild(summaryTitle);
    summary.appendChild(summaryText);
    panel.appendChild(summary);

    const metrics = el("div", "vsh-jee-metrics");
    panel.appendChild(metrics);

    const lower = el("div", "vsh-jee-lower");
    const formulas = el("section", "vsh-jee-block");
    formulas.appendChild(el("h3", "", "Equations used"));
    const formulaList = el("ul", "vsh-jee-formulas");
    formulas.appendChild(formulaList);
    const concepts = el("section", "vsh-jee-block");
    concepts.appendChild(el("h3", "", "JEE interpretation"));
    const conceptText = el("p", "vsh-jee-copy", "");
    concepts.appendChild(conceptText);
    const cautionText = el("p", "vsh-jee-caution", "");
    concepts.appendChild(cautionText);
    lower.appendChild(formulas);
    lower.appendChild(concepts);
    panel.appendChild(lower);

    const footer = el("div", "vsh-jee-footer");
    footer.appendChild(el("span", "", "Assumptions and equations are specific to this lab's displayed model."));
    const reset = el("button", "vsh-jee-reset", "Reset experiment");
    reset.type = "button";
    reset.addEventListener("click", () => {
      const candidate = ["rm-reset", "resetBtn", "reset", "reset-button", "resetSimulation", "reset-simulation"]
        .map(id => document.getElementById(id)).find(Boolean);
      if (candidate) candidate.click();
    });
    footer.appendChild(reset);
    panel.appendChild(footer);

    return { panel, summaryText, metrics, formulaList, conceptText, cautionText };
  }

  function render(view, result) {
    view.summaryText.textContent = result.summary;
    view.metrics.replaceChildren();
    result.metrics.forEach(([label, value]) => {
      const card = el("div", "vsh-jee-metric");
      card.appendChild(el("span", "", label));
      card.appendChild(el("strong", "", String(value)));
      view.metrics.appendChild(card);
    });
    view.formulaList.replaceChildren();
    result.formulas.forEach(formula => {
      const item = el("li", "");
      item.appendChild(el("code", "", formula));
      view.formulaList.appendChild(item);
    });
    view.conceptText.textContent = result.concept;
    view.cautionText.textContent = "JEE caution: " + result.caution;
  }

  function init() {
    if (document.querySelector("." + ROOT_CLASS)) return;
    const main = document.querySelector("main") || document.body;
    const layout = main.querySelector(".rm-layout") || main.querySelector(".layout");
    const panel = buildPanel();
    const insertion = layout || main.querySelector("section.hero") || main.lastElementChild;
    if (insertion && insertion.parentNode) insertion.insertAdjacentElement("afterend", panel.panel);
    else main.appendChild(panel.panel);

    let queued = false;
    function update() {
      queued = false;
      try {
        render(panel, Model.calculate(labId, readInputs()));
        panel.panel.dataset.state = "ok";
      } catch (error) {
        panel.summaryText.textContent = "Live analysis unavailable: " + error.message;
        panel.metrics.replaceChildren();
        panel.panel.dataset.state = "error";
      }
    }
    function schedule() {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(update);
    }
    (idMap[labId] || []).forEach(id => {
      const node = document.getElementById(id);
      if (!node) return;
      node.addEventListener("input", schedule, { passive: true });
      node.addEventListener("change", schedule, { passive: true });
    });
    if (labId === "relative") {
      const presetButton = document.getElementById("rm-apply-preset");
      if (presetButton) presetButton.addEventListener("click", schedule);
    }
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
