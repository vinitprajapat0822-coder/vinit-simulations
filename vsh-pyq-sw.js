"use strict";

var CACHE_NAME = "vsh-pyq-core-v40";
// Phase 9 refresh: adaptive PBR scene toolkit, shared spatial sonification engine and studio assets.
var CORE_ASSETS = [
  "./",
  "./index.html",
  "./vsh-pyq-practice.js",
  "./vsh-pyq-analytics.js",
  "./vsh-knowledge.js",
  "./vsh-knowledge.js?v=5",
  "./vsh-chatbot.css",
  "./vsh-chatbot.css?v=11",
  "./vsh-chatbot.js",
  "./vsh-chatbot.js?v=14",
  "./vsh-gemini-bridge.js?v=2",
  "./vsh-pyq-practice.css",
  "./vsh-pyq-workspace.css",
  "./vsh-pyq-social.css",
  "./vsh-pyq-social.js",
  "./vsh-pyq-config.js",
  "./vsh-pyq-offline.js",
  "./hub-home-themes.css",
  "./components/premium-ui/vsh-app-shell.js",
  "./components/premium-ui/vsh-app-shell.js?v=19",
  "./components/premium-ui/vsh-app-shell.css",
  "./vsh-learn.js",
  "./vsh-learn.css",
  "./data/jee-main/taxonomy/jee-main-2027-paper1.json",
  "./data/jee-main/learn/chapter-lab-map.json",
  "./data/jee-main/learn/learn-blueprint.json",
  "./data/jee-main/pyq/archive-manifest-2006-2026.json",
  "./data/jee-main/pyq/paper-source-index-2006-2026.json",
  "./data/jee-main/pyq/imported/jee-main-2026-04-02-shift-1-id-key-register.json",
  "./data/jee-main/analytics/syllabus-edition-2027.json",
  "./simulations/chemistry/periodic-table/index.html",
  "./simulations/chemistry/periodic-table/periodic-table.css?v=3",
  "./simulations/chemistry/periodic-table/periodic-table.js?v=3",
  "./data/chemistry/periodic-table/elements.v1.json",
  "./data/chemistry/periodic-table/property-registry.v1.json",
  "./data/chemistry/periodic-table/sources.v1.json",
  "./data/chemistry/periodic-table/trend-values.v1.json",
  "./data/chemistry/periodic-table/compound-trends.v1.json",
  "./data/chemistry/periodic-table/electron-configurations.v1.json",
  "./simulations/chemistry/periodic-table/molecular-studio.html",
  "./simulations/chemistry/periodic-table/molecular-studio.js?v=2",
  "./simulations/chemistry/periodic-table/scientific-scene-quality.js?v=1",
  "./simulations/chemistry/periodic-table/scientific-audio-engine.js?v=1",
  "./data/chemistry/periodic-table/molecular-models.v1.json",
  "./simulations/chemistry/periodic-table/solid-state-studio.html",
  "./simulations/chemistry/periodic-table/xrd-studio.html",
  "./simulations/chemistry/periodic-table/solid-state-studio.js?v=2",
  "./data/chemistry/periodic-table/crystal-structures.v1.json",
  "./data/chemistry/periodic-table/atomic-spectral-lines.v1.json",
  "./simulations/chemistry/periodic-table/ion-properties-lab.html",
  "./simulations/chemistry/periodic-table/ion-properties-lab.css?v=1",
  "./simulations/chemistry/periodic-table/ion-properties-lab.js?v=1",
  "./data/chemistry/periodic-table/ionic-radii.v1.json",
  "./data/chemistry/periodic-table/successive-ionization-energies.v1.json",
  "./data/chemistry/periodic-table/limiting-ionic-conductivities.v1.json",
  "./data/chemistry/periodic-table/nist-ionization-energies.v1.json",
  "./data/chemistry/periodic-table/elemental-abundance.v1.json",
    "./data/chemistry/periodic-table/phase8-data-audit.v1.json"
];

var NETWORK_FIRST_ASSETS = [
  "/",
  "/index.html",
  "/pyq-verified.html",
  "/pyq-verified.js",
  "/pyq-verified.css",
  "/vsh-pyq-practice.js",
  "/vsh-pyq-practice.css",
  "/vsh-pyq-config.js",
  "/vsh-pyq-social.js",
  "/vsh-pyq-social.css",
  "/vsh-pyq-offline.js",
  "/vsh-knowledge.js",
  "/vsh-chatbot.css",
  "/vsh-chatbot.js",
  "/vsh-gemini-bridge.js",
  "/components/premium-ui/vsh-app-shell.js",
  "/hub-home-themes.css",
  "/hub-features.css",
  "/hub-features.js",
  "/hub-experiences.css",
  "/hub-experiences.js",
  "/components/premium-ui/home-components.css",
  "/components/premium-ui/home-integration.js",
  "/components/premium-ui/status-badge.css",
  "/components/premium-ui/status-badge.js",
  "/components/premium-ui/vsh-app-shell.css",
  "/vsh-responsive-system.css",
  "/vsh-boot-experience.css",
  "/vsh-boot-experience.js",
  "/vsh-navigation-controller.js",
  "/vsh-icon-system.css",
  "/vsh-icon-system.js",
  "/vsh-ambient-engine.css",
  "/vsh-ambient-engine.js",
  "/vsh-liquid-physics.js",
  "/vsh-progress.js",
  "/vsh-desktop-guide.js",
  "/simulations/chemistry/periodic-table/index.html",
  "/simulations/chemistry/periodic-table/periodic-table.css",
  "/simulations/chemistry/periodic-table/ion-properties-lab.html",
  "/simulations/chemistry/periodic-table/ion-properties-lab.css",
  "/simulations/chemistry/periodic-table/ion-properties-lab.js",
  "/simulations/chemistry/periodic-table/periodic-table.js",
  "/data/chemistry/periodic-table/elements.v1.json",
  "/data/chemistry/periodic-table/property-registry.v1.json",
  "/data/chemistry/periodic-table/sources.v1.json",
  "/data/chemistry/periodic-table/trend-values.v1.json",
  "/data/chemistry/periodic-table/compound-trends.v1.json",
  "/data/chemistry/periodic-table/electron-configurations.v1.json",
  "/simulations/chemistry/periodic-table/molecular-studio.html",
  "/simulations/chemistry/periodic-table/molecular-studio.js",
  "/simulations/chemistry/periodic-table/scientific-scene-quality.js",
  "/simulations/chemistry/periodic-table/scientific-audio-engine.js",
  "/data/chemistry/periodic-table/molecular-models.v1.json",
  "/simulations/chemistry/periodic-table/solid-state-studio.html",
  "/simulations/chemistry/periodic-table/xrd-studio.html",
  "/simulations/chemistry/periodic-table/solid-state-studio.js",
  "/data/chemistry/periodic-table/crystal-structures.v1.json",
  "/data/chemistry/periodic-table/atomic-spectral-lines.v1.json",
  "/data/chemistry/periodic-table/ionic-radii.v1.json",
  "/data/chemistry/periodic-table/successive-ionization-energies.v1.json",
  "/data/chemistry/periodic-table/limiting-ionic-conductivities.v1.json",
  "/data/chemistry/periodic-table/nist-ionization-energies.v1.json",
  "/data/chemistry/periodic-table/elemental-abundance.v1.json",
    "/data/chemistry/periodic-table/phase8-data-audit.v1.json"
];

function isNetworkFirstAsset(url) {
  return NETWORK_FIRST_ASSETS.some(function (assetPath) {
    return url.pathname === assetPath;
  }) || (
    url.pathname.indexOf("/vsh-pyq-") === 0 &&
    (url.pathname.slice(-3) === ".js" || url.pathname.slice(-4) === ".css")
  ) || (
    url.pathname.indexOf("/data/jee-main/pyq/") === 0 &&
    url.pathname.slice(-5) === ".json"
  );
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(CORE_ASSETS.map(function (asset) {
        return cache.add(new Request(asset, { cache: "reload" })).catch(function () { return null; });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  // Purge all older vsh-pyq- cache namespaces on activation.
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return /^vsh-pyq-/.test(key) && key !== CACHE_NAME;
      }).map(function (key) { return caches.delete(key); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url;
  try { url = new URL(request.url); } catch (error) { return; }
  if (url.origin !== self.location.origin) return;

  // The public verified feed and its runtime configuration must be refreshed
  // from the origin on every request. Cache is used only as an offline fallback.
  if (isNetworkFirstAsset(url)) {
    event.respondWith(
      fetch(request, { cache: "no-store" }).then(function (response) {
        if (!response || !response.ok) return response;
        return caches.open(CACHE_NAME).then(function (cache) {
          return cache.put(request, response.clone()).then(function () {
            return response;
          });
        });
      }).catch(function () {
        return caches.match(request).then(function (cached) {
          return cached || Response.error();
        });
      })
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-store" }).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put("./index.html", copy);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (cached) {
          if (cached) return cached;
          return caches.match("./index.html").then(function (fallback) {
            return fallback || Response.error();
          });
        });
      })
    );
    return;
  }

  // Preserve the full request URL; versioned assets must not match stale
  // cache entries whose query strings differ.
  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok && response.type === "basic") {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      });
    })
  );
});
