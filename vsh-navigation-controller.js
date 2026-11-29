(function () {
  "use strict";
  var header = document.querySelector("body[data-theme] > .nav-wrap");
  if (!header) return;

  var toggle = header.querySelector(".nav-toggle");
  var menu = header.querySelector("#primary-navigation");
  var mobileQuery = window.matchMedia ? window.matchMedia("(max-width: 760px)") : { matches: false };
  var lastY = Math.max(0, window.scrollY || window.pageYOffset || 0);
  var frame = 0;

  function menuIsOpen() {
    return !!(toggle && toggle.getAttribute("aria-expanded") === "true");
  }
  function keepVisible() {
    return !mobileQuery.matches || menuIsOpen() || header.contains(document.activeElement);
  }
  function showHeader() {
    header.classList.remove("is-scroll-hidden");
  }
  function updateHeader() {
    frame = 0;
    var y = Math.max(0, window.scrollY || window.pageYOffset || 0);
    if (keepVisible() || y < 28) {
      showHeader();
    } else if (y > lastY + 7 && y > 88) {
      header.classList.add("is-scroll-hidden");
    } else if (y < lastY - 4) {
      showHeader();
    }
    header.classList.toggle("is-menu-open", menuIsOpen());
    lastY = y;
  }
  function scheduleUpdate() {
    if (frame) return;
    frame = window.requestAnimationFrame(updateHeader);
  }

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate, { passive: true });
  document.addEventListener("focusin", function () { showHeader(); scheduleUpdate(); });
  document.addEventListener("focusout", scheduleUpdate);
  document.addEventListener("click", function () {
    window.requestAnimationFrame(function () {
      header.classList.toggle("is-menu-open", menuIsOpen());
      if (keepVisible()) showHeader();
    });
  });
  if (menu) {
    menu.addEventListener("click", function (event) {
      if (event.target.closest('a[href^="#"]')) {
        window.requestAnimationFrame(function () {
          header.classList.remove("is-menu-open");
          showHeader();
        });
      }
    });
  }
  scheduleUpdate();
})();
