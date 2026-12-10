(function (global, document) {
  "use strict";
  var registration = null;
  function updateStatus() {
    var node = document.getElementById("vsh-pyq-offline-state");
    if (!node) return;
    var controlled = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    if (!navigator.onLine && controlled) node.textContent = "Offline · previously synced published questions are available when cached";
    else if (!navigator.onLine) node.textContent = "Offline · this browser has not finished caching the practice workspace yet";
    else if (controlled) node.textContent = "Offline cache ready · visited core question assets are saved on this device";
    else node.textContent = "Online · preparing the offline cache for future visits";
  }
  global.addEventListener("online", updateStatus);
  global.addEventListener("offline", updateStatus);
  global.addEventListener("vsh-pyq-rendered", updateStatus);
  if (!("serviceWorker" in navigator)) {
    document.addEventListener("vsh-pyq-rendered", function () {
      var node = document.getElementById("vsh-pyq-offline-state");
      if (node) node.textContent = "Offline caching is not supported by this browser.";
    });
    return;
  }
  if (global.location.protocol !== "https:" && global.location.hostname !== "localhost") return;
  navigator.serviceWorker.register("./vsh-pyq-sw.js", { scope: "./" }).then(function (value) {
    registration = value;
    updateStatus();
    navigator.serviceWorker.addEventListener("controllerchange", updateStatus);
    if (registration.installing) registration.installing.addEventListener("statechange", updateStatus);
  }).catch(function () {
    var node = document.getElementById("vsh-pyq-offline-state");
    if (node) node.textContent = "Offline cache could not be installed. Online practice remains available.";
  });
  document.addEventListener("vsh-pyq-rendered", updateStatus);
})(window, document);
