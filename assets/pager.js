/* Pager for the ASCII /teach folder. Markup comes from scripts/build-teach-folder.py:
 * .teach-page[data-page] spans (the visible one has .on), plus a .pager row with
 * .pg-prev, .pg-num and .pg-next. The page number lives in the URL hash
 * (#teach-2) so Back, reload and shared links land on the same page.
 */
(function () {
  "use strict";
  var folder = document.querySelector(".folder[data-pages]");
  if (!folder) return;
  var pages = Array.prototype.slice.call(folder.querySelectorAll(".teach-page"));
  var total = pages.length;
  var prev = folder.querySelector(".pg-prev");
  var next = folder.querySelector(".pg-next");
  var num = folder.querySelector(".pg-num");
  if (total < 2 || !prev || !next || !num) return;

  function fromHash() {
    var m = /^#teach-(\d+)$/.exec(location.hash);
    var n = m ? parseInt(m[1], 10) : 1;
    return Math.min(Math.max(n, 1), total);
  }

  function show(n, focusTarget) {
    pages.forEach(function (p) { p.classList.toggle("on", Number(p.dataset.page) === n); });
    num.textContent = "page " + n + " of " + total;
    prev.disabled = n === 1;
    next.disabled = n === total;
    // Keep focus on a usable control when the one pressed becomes disabled.
    if (focusTarget && focusTarget.disabled) (focusTarget === prev ? next : prev).focus();
  }

  function go(n, btn) {
    var hash = n === 1 ? location.pathname + location.search : "#teach-" + n;
    history.replaceState(null, "", hash);
    show(n, btn);
  }

  prev.addEventListener("click", function () { go(fromHash() - 1, prev); });
  next.addEventListener("click", function () { go(fromHash() + 1, next); });
  window.addEventListener("hashchange", function () { show(fromHash()); });
  show(fromHash());
})();
