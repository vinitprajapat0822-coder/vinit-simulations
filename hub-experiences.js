(function () {
  "use strict";
  var deck = document.getElementById("experience-deck");
  var stage = document.getElementById("experience-stage");
  var picker = document.getElementById("theme-select");
  if (!deck || !stage || !picker || typeof CATALOG === "undefined") return;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function subjectOf(item) {
    var c = String((item && item.category) || "").toLowerCase();
    if (c.indexOf("chem-") === 0 || c === "chemistry" || c === "organic" || c === "general-organic") return "chemistry";
    if (c === "math" || c === "mathematics") return "math";
    return "physics";
  }  function currentSubject() {
    try {
      if (window.VSH_SUBJECT) return window.VSH_SUBJECT;
      return localStorage.getItem("vsh-subject") || "physics";
    } catch (e) { return "physics"; }
  }
  function rebuildPool() {
    var sub = currentSubject();
    all = CATALOG.filter(function (x) { return subjectOf(x) === sub; });
    live = all.filter(function (x) { return x.status === "live" && !!x.url; });
    cats = [];
    live.forEach(function (x) {
      if (cats.indexOf(x.category) === -1) cats.push(x.category);
    });
    if (searchInput && searchInput.value.trim()) {
      searchQuery = searchInput.value.trim().toLowerCase();
      selected = "";
    } else if (cats.indexOf(selected) < 0) {
      selected = cats[0] || "";
    }
    stackItems = live.slice();
    stackIndex = 0;
  }
  var all = [];
  var live = [];
  var cats = [];
  var searchInput = document.getElementById("search");
  var searchQuery = "";

  function matchesSearch(item) {
    if (!searchQuery) return true;
    return [item.id, item.title, item.desc, item.category, item.tags]
      .join(" ").toLowerCase().indexOf(searchQuery) >= 0;
  }

  function savedLabIds() {
    try {
      var value = JSON.parse(localStorage.getItem("vsh-favorites-v1") || "[]");
      return Array.isArray(value) ? value : [];
    } catch (error) { return []; }
  }

  function saveButton(item) {
    var saved = savedLabIds().indexOf(item.id) >= 0;
    return '<button type="button" class="exp-save vsh-card-save" data-vsh-save-lab="' +
      esc(item.id) + '" aria-pressed="' + (saved ? "true" : "false") + '" aria-label="' +
      (saved ? "Remove from Saved Labs" : "Save this lab") + '" title="' +
      (saved ? "Saved to your library" : "Save lab") + '">' + (saved ? "★" : "☆") + '</button>';
  }

  function syncExperienceSaveButtons() {
    var saved = savedLabIds();
    deck.querySelectorAll("[data-vsh-save-lab]").forEach(function (button) {
      var active = saved.indexOf(button.getAttribute("data-vsh-save-lab")) >= 0;
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.setAttribute("aria-label", active ? "Remove from Saved Labs" : "Save this lab");
      button.title = active ? "Saved to your library" : "Save lab";
      button.textContent = active ? "★" : "☆";
    });
  }

  function label(c) {
    return c.replace(/[-_]/g, " ").replace(/\b\w/g, function (m) { return m.toUpperCase(); });
  }

  var selected = "modern";
  if (cats.indexOf("kinematics") >= 0) selected = "kinematics";
  var terminalHistory = ["VINIT SIM HUB // SECURE SHELL", "Type help | ls | open ID | clear"];
  var stackIndex = 0;
  var stackItems = live.slice();
  var activeExperienceCleanup = null;

  function liveList(cat) {
    return live.filter(function (x) {
      return (!cat || x.category === cat) && matchesSearch(x);
    });
  }

  function currentSectorLabel() {
    return selected ? label(selected) : (searchQuery ? "Search results" : "All live labs");
  }

  function controlRoom() {
    var catBtns = cats.map(function (c) {
      return '<button type="button" class="cr-cat' + (c === selected ? " on" : "") +
        '" data-category="' + esc(c) + '">' + esc(label(c)) +
        " <em>" + liveList(c).length + "</em></button>";
    }).join("");
    var cards = liveList(selected).map(function (x) {
      return '<div class="cr-entry"><a class="cr-card" href="' + esc(x.url) + '">' +
        '<span class="cr-badge">LIVE</span><strong>' + esc(x.title) +
        "</strong><span>" + esc(x.desc) + "</span></a>" + saveButton(x) + "</div>";
    }).join("") || '<p class="cr-empty">No live labs match this sector or search.</p>';
    return '<div class="cr-wrap"><div class="cr-top"><div class="cr-title"><span class="cr-icon">◈</span><div>' +
      "<h2>Space Data Center</h2><p>Live labs only · mission control</p></div></div>" +
      '<div class="cr-status"><span class="cr-dot"></span> ONLINE</div></div>' +
      '<div class="cr-stats"><div class="cr-stat"><b>' + live.length + "</b><span>Live</span></div>" +
      '<div class="cr-stat"><b>' + cats.length + "</b><span>Sectors</span></div>" +
      '<div class="cr-stat"><b>' + liveList(selected).length + "</b><span>This sector</span></div>" +
      '<div class="cr-stat warn"><b>' + (all.length - live.length) + "</b><span>Hidden</span></div></div>" +
      '<div class="cr-body"><div class="cr-side"><div class="cr-panel"><h3>Sectors</h3><div class="cr-cats">' +
      catBtns + '</div></div></div><div class="cr-main"><div class="cr-panel"><h3>' +
      esc(currentSectorLabel()) + ' · Live</h3><div class="cr-grid">' + cards +
      "</div></div></div></div></div>";
  }

  
  function topicCategoryLabel(categoryId) {
    var definitions = Array.isArray(window.CATEGORIES) ? window.CATEGORIES : [];
    var found = definitions.filter(function (item) { return item && item.id === categoryId; })[0];
    return found && found.label ? found.label : label(categoryId || "Topics");
  }

  function topicLabsFor(categoryId) {
    var records = Array.isArray(window.CATALOG) ? window.CATALOG : CATALOG;
    return records.filter(function (item) {
      return item && subjectOf(item) === currentSubject() && item.category === categoryId &&
        item.status === "live" && !!item.url && matchesSearch(item);
    });
  }

  function constellation() {
    var categoryId = cats.indexOf(selected) >= 0 ? selected : (cats[0] || "");
    if (categoryId) selected = categoryId;
    var categoryName = topicCategoryLabel(categoryId);
    var labs = categoryId ? topicLabsFor(categoryId) : [];
    var tabs = cats.map(function (id) {
      return '<button type="button" class="topic-solar-category' + (id === categoryId ? " is-active" : "") +
        '" data-category="' + esc(id) + '" aria-pressed="' + (id === categoryId ? "true" : "false") + '">' +
        esc(topicCategoryLabel(id)) + '<span>' + topicLabsFor(id).length + '</span></button>';
    }).join("");
    var accessible = labs.map(function (item) {
      return '<div class="topic-solar-a11y-item"><a href="' + esc(item.url) + '">' +
        esc(item.title) + '</a>' + saveButton(item) + '</div>';
    }).join("");
    return '<div class="st-wrap topic-solar-wrap">' +
      '<div class="topic-solar-head"><div><span class="topic-solar-eyebrow">VSH / CATEGORY ORBITAL MAP</span>' +
      '<h2>Topic Solar System</h2><p>The category is the Sun. Every live lab is an orbiting planet.</p></div>' +
      '<span class="topic-solar-live"><i></i> LIVE SYSTEM</span></div>' +
      '<div class="topic-solar-categories" role="group" aria-label="Choose a topic category">' + tabs + '</div>' +
      '<div class="topic-solar-frame" id="topic-solar-frame">' +
      '<canvas class="topic-solar-canvas" id="topic-solar-canvas" role="img" aria-label="' +
      esc(categoryName + " solar system with " + labs.length + " live labs. Select a planet to open its lab.") + '">' +
      '</canvas><div class="topic-solar-tooltip" id="topic-solar-tooltip" role="tooltip" hidden><strong></strong><p></p></div>' +
      '<div class="topic-solar-hint">HOVER A PLANET TO INSPECT / CLICK TO OPEN</div></div>' +
      '<div class="topic-solar-meta"><span><b>' + labs.length + '</b> live labs / ' + esc(categoryName) +
      '</span><span>Inner planets orbit faster / outer planets slower</span></div>' +
      '<div class="topic-solar-a11y" aria-label="Keyboard-accessible live labs">' + accessible + '</div>' +
      (labs.length ? "" : '<p class="topic-solar-empty">No live labs match this category and search.</p>') +
      '</div>';
  }

  class TopicSolarSystem {
    constructor(canvas, frame, tooltip, categoryName, labs) {
      this.canvas = canvas;
      this.frame = frame;
      this.tooltip = tooltip;
      this.tipTitle = tooltip.querySelector("strong");
      this.tipText = tooltip.querySelector("p");
      this.categoryName = categoryName;
      this.ctx = canvas.getContext("2d", { alpha: false });
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.lastTime = 0;
      this.raf = 0;
      this.dead = false;
      this.hovered = null;
      this.reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      this.planets = labs.map(function (lab, index) {
        return {
          lab: lab,
          index: index,
          angle: index * 2.399963,
          radius: 0,
          orbitY: 0,
          orbitRotation: 0,
          size: 5 + (index % 3) * 0.5,
          angularVelocity: 0,
          hoverScale: 1,
          trail: [],
          trailElapsed: 0,
          x: 0,
          y: 0,
          color: ["#72ddff", "#a78bfa", "#7ee7c4", "#ffc878", "#ff8db7", "#9eafff"][index % 6]
        };
      });
      this.stars = [];
      this.tickBound = this.tick.bind(this);
      this.resizeBound = this.resize.bind(this);
      this.moveBound = this.onMove.bind(this);
      this.leaveBound = this.onLeave.bind(this);
      this.clickBound = this.onClick.bind(this);
      this.visibilityBound = this.onVisibility.bind(this);
      this.resizeObserver = null;
      this.canvas.addEventListener("pointermove", this.moveBound);
      this.canvas.addEventListener("pointerleave", this.leaveBound);
      this.canvas.addEventListener("click", this.clickBound);
      window.addEventListener("resize", this.resizeBound, { passive: true });
      document.addEventListener("visibilitychange", this.visibilityBound);
      if (typeof window.ResizeObserver === "function") {
        this.resizeObserver = new window.ResizeObserver(this.resizeBound);
        this.resizeObserver.observe(frame);
      }
      this.resize();
      this.draw(0);
      if (!this.reduced && !document.hidden) this.raf = requestAnimationFrame(this.tickBound);
    }

    resize() {
      if (this.dead || !this.ctx) return;
      var rect = this.frame.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.width = rect.width;
      this.height = rect.height;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
      this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      var outer = Math.max(64, Math.min(this.width * 0.43, this.height * 0.405) - 12);
      var inner = Math.min(78, Math.max(48, outer * 0.43));
      var span = Math.max(12, outer - inner);
      var divisor = Math.max(1, this.planets.length - 1);
      this.planets.forEach(function (p) {
        p.radius = inner + span * p.index / divisor;
        p.orbitY = p.radius * (0.78 + (p.index % 3) * 0.04);
        p.orbitRotation = ((p.index % 5) - 2) * 0.025;

        /* Kepler-inspired angular speed: outer orbits move more slowly. */
        p.angularVelocity = 0.30 * Math.pow(outer / Math.max(1, p.radius), 1.5);
        p.trail = [];
        p.trailElapsed = 0;
      });
      var seed = 82731;
      var random = function () { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
      var count = Math.max(55, Math.min(190, Math.round(this.width * this.height / 4200)));
      this.stars = [];
      for (var i = 0; i < count; i++) {
        this.stars.push({ x: random() * this.width, y: random() * this.height,
          r: 0.35 + random(), a: 0.16 + random() * 0.3, phase: random() * 6.283, speed: 0.35 + random() });
      }
      this.draw(0);
    }

    tick(time) {
      if (this.dead) return;
      if (!this.canvas.isConnected) { this.destroy(); return; }
      var dt = this.lastTime ? Math.min((time - this.lastTime) / 1000, 0.05) : 0;
      this.lastTime = time;

      this.planets.forEach(function (p) {
        p.angle = (p.angle + p.angularVelocity * dt) % (Math.PI * 2);

        /* Exponential easing is frame-rate independent and avoids hover snapping. */
        var targetScale = this.hovered === p ? 1.34 : 1;
        var blend = 1 - Math.exp(-dt * 14);
        p.hoverScale += (targetScale - p.hoverScale) * blend;
      }, this);

      this.draw(time);
      this.recordTrails(dt);
      this.raf = requestAnimationFrame(this.tickBound);
    }

    draw(time) {
      if (!this.ctx || !this.width || !this.height) return;
      var c = this.ctx, w = this.width, h = this.height, cx = w / 2, cy = h / 2;
      c.clearRect(0, 0, w, h);
      var bg = c.createRadialGradient(cx, cy, 8, cx, cy, Math.max(w, h) * 0.72);
      bg.addColorStop(0, "#0c1830"); bg.addColorStop(0.58, "#070e20"); bg.addColorStop(1, "#030711");
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      this.stars.forEach(function (s) {
        c.globalAlpha = s.a * (0.66 + 0.34 * Math.sin(time * 0.001 * s.speed + s.phase));
        c.fillStyle = "#ccecff"; c.beginPath(); c.arc(s.x, s.y, s.r, 0, Math.PI * 2); c.fill();
      });
      c.globalAlpha = 1;
      c.save(); c.setLineDash([3, 7]); c.lineWidth = 0.8;
      this.planets.forEach(function (p, i) {
        c.strokeStyle = i % 3 === 0 ? "rgba(125,211,252,.24)" : "rgba(148,174,218,.14)";
        c.beginPath();
        c.ellipse(cx, cy, p.radius, p.orbitY || p.radius * 0.82,
          p.orbitRotation || 0, 0, Math.PI * 2);
        c.stroke();
      });
      c.restore();

      this.planets.forEach(function (p) {
        var cosRotation = Math.cos(p.orbitRotation || 0);
        var sinRotation = Math.sin(p.orbitRotation || 0);
        var localX = Math.cos(p.angle) * p.radius;
        var localY = Math.sin(p.angle) * (p.orbitY || p.radius * 0.82);
        p.x = cx + localX * cosRotation - localY * sinRotation;
        p.y = cy + localX * sinRotation + localY * cosRotation;
      });

      /* Draw stored tail segments before the moving planet itself. */
      this.planets.forEach(function (p) { this.drawTrail(p); }, this);
      this.drawSun(cx, cy, time);
      this.planets.forEach(function (p) { this.drawPlanet(p); this.drawLabel(p, cx); }, this);
    }

    drawSun(cx, cy, time) {
      var c = this.ctx, pulse = 0.5 + 0.5 * Math.sin(time * 0.0011), r = 30 + pulse * 2;
      var aura = c.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * (3 + pulse * 0.4));
      aura.addColorStop(0, "rgba(255,219,142,.34)"); aura.addColorStop(0.4, "rgba(255,165,74,.14)"); aura.addColorStop(1, "rgba(255,125,48,0)");
      c.fillStyle = aura; c.beginPath(); c.arc(cx, cy, r * 3.4, 0, Math.PI * 2); c.fill();
      c.save(); c.shadowColor = "rgba(255,176,80,.9)"; c.shadowBlur = 20 + pulse * 13;
      var sun = c.createRadialGradient(cx - 10, cy - 12, 2, cx, cy, r);
      sun.addColorStop(0, "#fffbe0"); sun.addColorStop(0.3, "#ffe6a2"); sun.addColorStop(0.7, "#ffb84f"); sun.addColorStop(1, "#e87924");
      c.fillStyle = sun; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill(); c.restore();
      c.save(); c.fillStyle = "#ffe2b1"; c.font = "700 10px Inter,system-ui,sans-serif";
      c.textAlign = "center"; c.textBaseline = "middle"; c.shadowColor = "rgba(255,188,100,.6)";
      c.shadowBlur = 8; c.fillText(this.categoryName, cx, cy + r + 17, Math.min(148, this.width * 0.48)); c.restore();
    }

    recordTrails(dt) {
      if (!dt) return;
      this.planets.forEach(function (p) {
        p.trailElapsed += dt;
        if (p.trailElapsed < 0.045) return;
        p.trailElapsed %= 0.045;
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 22) p.trail.shift();
      });
    }

    drawTrail(p) {
      if (!p.trail || p.trail.length < 2) return;
      var c = this.ctx;
      c.save();
      c.lineCap = "round";
      c.lineJoin = "round";
      c.shadowColor = p.color;
      c.shadowBlur = 8;
      for (var i = 1; i < p.trail.length; i++) {
        var age = i / (p.trail.length - 1);
        c.globalAlpha = 0.04 + age * 0.34;
        c.strokeStyle = p.color;
        c.lineWidth = 1 + age * 2.1;
        c.beginPath();
        c.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
        c.lineTo(p.trail[i].x, p.trail[i].y);
        c.stroke();
      }
      c.restore();
    }

    drawPlanet(p) {
      var c = this.ctx, hot = this.hovered === p;
      var r = p.size * (p.hoverScale || (hot ? 1.34 : 1));
      c.save(); c.shadowColor = p.color; c.shadowBlur = hot ? 24 : 10;
      var g = c.createRadialGradient(p.x - r * 0.4, p.y - r * 0.4, 0, p.x, p.y, r * 1.25);
      g.addColorStop(0, "#fff"); g.addColorStop(0.28, p.color); g.addColorStop(1, "#1b3a64");
      c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill();
      if (hot) { c.strokeStyle = "rgba(226,248,255,.9)"; c.lineWidth = 1; c.beginPath(); c.arc(p.x, p.y, r + 5, 0, Math.PI * 2); c.stroke(); }
      c.restore();
    }

    drawLabel(p, cx) {
      var c = this.ctx, size = this.width < 440 ? 8.5 : 10, max = this.width < 440 ? 76 : 124;
      c.save(); c.font = "600 " + size + "px Inter,system-ui,sans-serif";
      var full = String(p.lab.title || p.lab.id || "Live lab"), text = full;
      while (text.length > 5 && c.measureText(text).width > max - 10) text = text.slice(0, -2);
      if (text !== full) text = text.replace(/[ .,:;-]+$/, "") + "...";
      var pw = Math.min(max, c.measureText(text).width) + 12, ph = size + 9;
      var dir = p.x >= cx ? 1 : -1, x = p.x + dir * (p.size + 9);
      if (dir > 0 && x + pw > this.width - 7) { dir = -1; x = p.x - p.size - 9 - pw; }
      else if (dir < 0 && x - pw < 7) { dir = 1; x = p.x + p.size + 9; }
      var y = Math.max(6, Math.min(this.height - ph - 6, p.y - ph / 2 - 5));
      c.strokeStyle = "rgba(125,211,252,.28)"; c.lineWidth = 0.7;
      c.beginPath(); c.moveTo(p.x + dir * (p.size + 2), p.y); c.lineTo(dir > 0 ? x : x + pw, y + ph / 2); c.stroke();
      c.fillStyle = this.hovered === p ? "rgba(21,43,69,.98)" : "rgba(7,16,31,.86)";
      c.fillRect(x, y, pw, ph); c.strokeStyle = "rgba(125,211,252,.24)"; c.strokeRect(x, y, pw, ph);
      c.fillStyle = this.hovered === p ? "#fff" : "rgba(218,237,255,.9)";
      c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(text, x + 6, y + ph / 2, max - 8); c.restore();
    }

    point(event) {
      var rect = this.canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    hit(point) {
      var found = null, nearest = Infinity;
      this.planets.forEach(function (p) {
        var d = Math.hypot(point.x - p.x, point.y - p.y);
        if (d <= Math.max(17, p.size + 9) && d < nearest) { found = p; nearest = d; }
      });
      return found;
    }

    onMove(event) {
      if (event.pointerType === "touch") return;
      var point = this.point(event), planet = this.hit(point);
      this.hovered = planet; this.canvas.style.cursor = planet ? "pointer" : "default";
      if (this.reduced) {
        this.planets.forEach(function (p) { p.hoverScale = p === planet ? 1.34 : 1; });
      }
      if (!planet) { this.tooltip.hidden = true; }
      else {
        this.tipTitle.textContent = planet.lab.title || planet.lab.id || "Live lab";
        this.tipText.textContent = planet.lab.desc || "Open this live simulation.";
        var left = point.x + 14, top = point.y + 14, tw = Math.min(236, this.width - 20), th = 104;
        if (left + tw > this.width - 8) left = point.x - tw - 14;
        if (left < 8) left = 8;
        if (top + th > this.height - 8) top = point.y - th - 12;
        if (top < 8) top = 8;
        this.tooltip.style.left = left + "px"; this.tooltip.style.top = top + "px"; this.tooltip.hidden = false;
      }
      if (this.reduced) this.draw(0);
    }

    onLeave() {
      this.hovered = null;
      this.canvas.style.cursor = "default";
      this.tooltip.hidden = true;
      if (this.reduced) {
        this.planets.forEach(function (p) { p.hoverScale = 1; });
        this.draw(0);
      }
    }

    onClick(event) {
      var planet = this.hit(this.point(event));
      if (planet && planet.lab.url) window.location.href = planet.lab.url;
    }

    onVisibility() {
      if (this.dead || this.reduced) return;
      if (document.hidden) {
        if (this.raf) cancelAnimationFrame(this.raf);
        this.raf = 0; this.lastTime = 0;
      } else if (!this.raf) {
        this.lastTime = 0; this.raf = requestAnimationFrame(this.tickBound);
      }
    }

    destroy() {
      if (this.dead) return;
      this.dead = true;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      if (this.resizeObserver) this.resizeObserver.disconnect();
      this.canvas.removeEventListener("pointermove", this.moveBound);
      this.canvas.removeEventListener("pointerleave", this.leaveBound);
      this.canvas.removeEventListener("click", this.clickBound);
      window.removeEventListener("resize", this.resizeBound);
      document.removeEventListener("visibilitychange", this.visibilityBound);
      this.tooltip.hidden = true;
    }
  }

  function bindTopicSolarSystem() {
    var frame = document.getElementById("topic-solar-frame");
    var canvas = document.getElementById("topic-solar-canvas");
    var tooltip = document.getElementById("topic-solar-tooltip");
    if (!frame || !canvas || !tooltip) return null;
    var categoryId = cats.indexOf(selected) >= 0 ? selected : (cats[0] || "");
    var system = new TopicSolarSystem(canvas, frame, tooltip, topicCategoryLabel(categoryId), categoryId ? topicLabsFor(categoryId) : []);
    return function cleanupTopicSolarSystem() { system.destroy(); };
  }

  function holographic() {
    stackItems = liveList(selected);
    if (stackIndex >= stackItems.length) stackIndex = 0;
    if (!stackItems.length) {
      return '<div class="hg-wrap"><div class="hg-empty">No live labs in this sector. Pick another sector below.</div>' +
        sectorChips() + "</div>";
    }
    var cards = "";
    var maxShow = Math.min(4, stackItems.length);
    for (var i = 0; i < maxShow; i++) {
      var idx = (stackIndex + i) % stackItems.length;
      var item = stackItems[idx];
      var z = maxShow - i;
      var scale = 1 - i * 0.04;
      var y = i * 12;
      cards += '<div class="hg-card" data-stack="' + i + '" style="z-index:' + z +
        ";transform:translateY(" + y + "px) scale(" + scale + ')" data-url="' + esc(item.url) + '">' +
        '<div class="hg-card-glow"></div>' +
        '<span class="hg-badge">LIVE · ' + esc(item.category) + "</span>" +
        "<h3>" + esc(item.title) + "</h3>" +
        "<p>" + esc(item.desc) + "</p>" +
        '<div class="hg-card-actions">' +
        '<a class="hg-open" href="' + esc(item.url) + '">Open lab →</a>' +
        saveButton(item) +
        "<span>" + (idx + 1) + " / " + stackItems.length + "</span></div></div>";
    }
    return '<div class="hg-wrap">' +
      '<div class="hg-head"><h2>Featured Experiences</h2>' +
      "<p>Swipe left / right or use buttons · like app cards</p></div>" +
      sectorChips() +
      '<div class="hg-stack-zone" id="hg-stack">' + cards + "</div>" +
      '<div class="hg-controls">' +
      '<button type="button" id="hg-prev" class="hg-nav">← Prev</button>' +
      '<button type="button" id="hg-next" class="hg-nav">Next →</button>' +
      "</div>" +
      '<p class="hg-hint">Swipe card left/right · tap Open lab</p></div>';
  }

  function sectorChips() {
    return '<div class="hg-sectors">' + cats.map(function (c) {
      return '<button type="button" class="hg-chip' + (c === selected ? " on" : "") +
        '" data-category="' + esc(c) + '">' + esc(label(c)) +
        " · " + liveList(c).length + "</button>";
    }).join("") + "</div>";
  }

  function terminal() {
    var lines = terminalHistory.map(function (l) {
      return '<div class="tm-line">' + esc(l) + "</div>";
    }).join("");
    var side = cats.map(function (c) {
      return '<button type="button" class="tm-file" data-category="' + esc(c) +
        '">./' + esc(c) + "/</button>";
    }).join("");
    var labs = liveList(selected).map(function (x) {
      return '<div class="tm-lab-row"><a class="tm-lab" href="' + esc(x.url) + '"><span class="tm-id">' +
        esc(x.id) + "</span> " + esc(x.title) + "</a>" + saveButton(x) + "</div>";
    }).join("") || '<div class="tm-line"># no live labs match this sector or search</div>';
    return '<div class="tm-wrap"><div class="tm-bar"><span>root@vinit-sim:~#</span>' +
      '<span class="tm-online">● ONLINE</span></div><div class="tm-body">' +
      '<div class="tm-side"><div class="tm-file on">./hub.sh</div>' + side +
      '</div><div class="tm-main"><div class="tm-cards">' +
      '<div class="tm-card"><span>LIVE</span><b>' + live.length + "</b></div>" +
      '<div class="tm-card"><span>SECTOR</span><b>' + esc(currentSectorLabel()) + "</b></div>" +
      '<div class="tm-card"><span>SHOWN</span><b>' + liveList(selected).length + "</b></div></div>" +
      '<div class="tm-log" id="exp-log">' + lines + "</div>" +
      '<div class="tm-labs"><div class="tm-labs-title">// live — ' + esc(label(selected)) +
      "</div>" + labs + "</div>" +
      '<form id="exp-terminal-form" class="tm-form"><span>$</span>' +
      '<input id="exp-command" autocomplete="off" placeholder="help | ls | open ID | clear"/>' +
      '<button type="submit">EXEC</button></form>' +
      '<div id="exp-terminal-result" class="tm-result"></div></div></div></div>';
  }

  function bindHolographicGestures() {
    var zone = document.getElementById("hg-stack");
    var prev = document.getElementById("hg-prev");
    var next = document.getElementById("hg-next");
    if (prev) prev.onclick = function () {
      stackIndex = (stackIndex - 1 + stackItems.length) % stackItems.length;
      render();
    };
    if (next) next.onclick = function () {
      stackIndex = (stackIndex + 1) % stackItems.length;
      render();
    };
    if (!zone) return;
    var startX = 0, startY = 0, dragging = false;
    var top = zone.querySelector('.hg-card[data-stack="0"]');
    if (!top) return;

    function onStart(x, y) {
      dragging = true;
      startX = x;
      startY = y;
      top.style.transition = "none";
    }
    function onMove(x, y) {
      if (!dragging || !top) return;
      var dx = x - startX;
      var dy = y - startY;
      top.style.transform = "translate(" + dx + "px," + dy + "px) rotate(" + dx * 0.05 + "deg)";
      top.style.opacity = String(Math.max(0.35, 1 - Math.abs(dx) / 220));
    }
    function onEnd(x, y) {
      if (!dragging || !top) return;
      dragging = false;
      var dx = x - startX;
      var dy = y - startY;
      top.style.transition = "transform 0.28s ease, opacity 0.28s ease";
      if (Math.abs(dx) > 80 || dy < -90) {
        var dir = dx > 0 ? 1 : -1;
        if (Math.abs(dx) < 40 && dy < -90) dir = 1;
        top.style.transform = "translate(" + dir * 420 + "px," + dy + "px) rotate(" + dir * 18 + "deg)";
        top.style.opacity = "0";
        setTimeout(function () {
          stackIndex = (stackIndex + 1) % Math.max(stackItems.length, 1);
          render();
        }, 240);
      } else {
        top.style.transform = "";
        top.style.opacity = "1";
      }
    }

    top.addEventListener("touchstart", function (e) {
      var t = e.changedTouches[0];
      onStart(t.clientX, t.clientY);
    }, { passive: true });
    top.addEventListener("touchmove", function (e) {
      var t = e.changedTouches[0];
      onMove(t.clientX, t.clientY);
    }, { passive: true });
    top.addEventListener("touchend", function (e) {
      var t = e.changedTouches[0];
      onEnd(t.clientX, t.clientY);
    });
    top.addEventListener("mousedown", function (e) {
      onStart(e.clientX, e.clientY);
      function mm(ev) { onMove(ev.clientX, ev.clientY); }
      function mu(ev) {
        onEnd(ev.clientX, ev.clientY);
        window.removeEventListener("mousemove", mm);
        window.removeEventListener("mouseup", mu);
      }
      window.addEventListener("mousemove", mm);
      window.addEventListener("mouseup", mu);
    });
  }

  function render() {
    var theme = picker.value;
    document.dispatchEvent(new CustomEvent("vsh-experience-render-start"));
    if (activeExperienceCleanup) {
      activeExperienceCleanup();
      activeExperienceCleanup = null;
    }
    try {
      stage.setAttribute("data-experience-skin", theme);
      if (theme === "control-room") {
        stage.innerHTML = controlRoom();
      } else if (theme === "constellation") {
        stage.innerHTML = constellation();
        activeExperienceCleanup = bindTopicSolarSystem();
      } else if (theme === "terminal") {
        stage.innerHTML = terminal();
      } else {
        stage.setAttribute("data-experience-skin", "holographic");
        stage.innerHTML = holographic();
        bindHolographicGestures();
      }
      syncExperienceSaveButtons();
    } catch (err) {
      stage.innerHTML = '<div style="padding:20px;color:#f88">Render error: ' +
        esc(String(err && err.message ? err.message : err)) + "</div>";
    } finally {
      document.dispatchEvent(new CustomEvent("vsh-experience-render-end"));
    }
  }

  deck.addEventListener("click", function (e) {
    var b = e.target.closest("[data-category]");
    if (!b) return;
    selected = b.dataset.category;
    stackIndex = 0;
    render();
  });

  deck.addEventListener("submit", function (e) {
    if (e.target.id !== "exp-terminal-form") return;
    e.preventDefault();
    var input = deck.querySelector("#exp-command");
    if (!input) return;
    var raw = input.value.trim();
    var parts = raw.split(/\s+/);
    var cmd = (parts.shift() || "").toLowerCase();
    var arg = parts.join(" ");
    var result = "";
    if (cmd === "help") result = "help | ls | cd CATEGORY | open ID | clear";
    else if (cmd === "ls") {
      result = cats.map(function (c) { return c + " (" + liveList(c).length + " live)"; }).join("\n");
    } else if (cmd === "cd") {
      var c = cats.filter(function (x) {
        return x.toLowerCase() === arg.toLowerCase() || label(x).toLowerCase() === arg.toLowerCase();
      })[0];
      if (c) { selected = c; stackIndex = 0; result = "sector → " + label(c); render(); return; }
      result = "unknown sector";
    } else if (cmd === "open") {
      var x = live.filter(function (item) { return item.id === arg; })[0];
      if (x && x.url) { location.href = x.url; return; }
      result = "not found";
    } else if (cmd === "clear") { terminalHistory = ["cleared."]; render(); return; }
    else result = "unknown. type help";
    terminalHistory.push("$ " + raw, result);
    terminalHistory = terminalHistory.slice(-12);
    input.value = "";
    render();
  });

  if (searchInput) {
    searchQuery = searchInput.value.trim().toLowerCase();
    searchInput.addEventListener("input", function () {
      searchQuery = searchInput.value.trim().toLowerCase();
      selected = searchQuery ? "" : (cats[0] || "");
      stackIndex = 0;
      render();
    });
  }
  document.addEventListener("vsh-fav-change", syncExperienceSaveButtons);
  picker.addEventListener("change", function () {
    stackIndex = 0;
    render();
  });
  document.addEventListener("vsh-theme-change", function () {
    stackIndex = 0;
    render();
  });
  document.addEventListener("vsh-subject-change", function () {
    rebuildPool();
    render();
  });
  rebuildPool();
  render();
})();
