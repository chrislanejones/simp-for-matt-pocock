/* Layers demo. Markup contract:
 *   .layers-demo
 *     .layer[data-target="<id>"]            one per layer in the panel
 *     .levels button[data-level="<level>"]  optional, lights every box at that level
 *     .status                               optional, aria-live description
 *     .mock [id][data-level][data-name]     the boxes
 * Picking a layer lights its box (and its children's outline stays off), like
 * selecting a layer in Figma. Picking a level lights every box of that level.
 */
(function () {
  "use strict";

  function initDemo(demo) {
    var layers = Array.prototype.slice.call(demo.querySelectorAll(".layer"));
    var levels = Array.prototype.slice.call(demo.querySelectorAll(".levels button"));
    var boxes = Array.prototype.slice.call(demo.querySelectorAll(".mock [data-level]"));
    var status = demo.querySelector(".status");
    if (status) status.setAttribute("aria-live", "polite");

    function clear() {
      boxes.forEach(function (b) { b.classList.remove("lit"); });
      layers.concat(levels).forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
    }

    function say(text) { if (status) status.textContent = text; }

    layers.forEach(function (btn) {
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", function () {
        var box = demo.querySelector("#" + btn.dataset.target);
        if (!box) return;
        var was = btn.getAttribute("aria-pressed") === "true";
        clear();
        if (was) { say(""); return; }
        box.classList.add("lit");
        btn.setAttribute("aria-pressed", "true");
        var kids = box.querySelectorAll("[data-level]").length;
        say(box.dataset.name + " is a " + box.dataset.level + ". It holds " +
          (kids ? kids + " smaller box" + (kids === 1 ? "" : "es") : "no smaller boxes") + ".");
      });
    });

    levels.forEach(function (btn) {
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", function () {
        var was = btn.getAttribute("aria-pressed") === "true";
        clear();
        if (was) { say(""); return; }
        var hits = boxes.filter(function (b) { return b.dataset.level === btn.dataset.level; });
        hits.forEach(function (b) { b.classList.add("lit"); });
        btn.setAttribute("aria-pressed", "true");
        var names = hits.map(function (b) { return b.dataset.name; });
        var unique = names.filter(function (n, i) { return names.indexOf(n) === i; });
        say(hits.length + " " + btn.dataset.level + " box" + (hits.length === 1 ? "" : "es") +
          ", from " + unique.length + " component" + (unique.length === 1 ? "" : "s") + ": " + unique.join(", ") + ".");
      });
    });
  }

  function boot() {
    Array.prototype.forEach.call(document.querySelectorAll(".layers-demo"), initDemo);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
