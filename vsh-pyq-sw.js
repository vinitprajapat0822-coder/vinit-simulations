"use strict";

var CACHE_NAME = "vsh-pyq-core-v4";
var CORE_ASSETS = [
  "./",
  "./index.html",
  "./vsh-pyq-bank.js",
  "./vsh-pyq-analytics.js",
  "./vsh-pyq-practice.js",
  "./vsh-pyq-practice.css",
  "./vsh-pyq-social.css",
  "./vsh-pyq-social.js",
  "./vsh-pyq-config.js",
  "./vsh-pyq-offline.js",
  "./hub-home-themes.css",
  "./components/premium-ui/vsh-app-shell.js",
  "./components/premium-ui/vsh-app-shell.css",
  "./vsh-learn.js",
  "./vsh-learn.css",
  "./data/jee-main/taxonomy/jee-main-2027-paper1.json",
  "./data/jee-main/learn/chapter-lab-map.json",
  "./data/jee-main/learn/learn-blueprint.json",
  "./data/jee-main/pyq/archive-manifest-2006-2026.json",
  "./data/jee-main/pyq/paper-source-index-2006-2026.json",
  "./data/jee-main/pyq/imported/jee-main-2026-04-02-shift-1-id-key-register.json",
  "./data/jee-main/analytics/syllabus-edition-2027.json"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(CORE_ASSETS.map(function (asset) {
        return cache.add(asset).catch(function () { return null; });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.indexOf("vsh-pyq-core-") === 0 && key !== CACHE_NAME;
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
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put("./index.html", copy); });
        }
        return response;
      }).catch(function () {
        return caches.match("./index.html").then(function (cached) { return cached || Response.error(); });
      })
    );
    return;
  }
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok && response.type === "basic") {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
