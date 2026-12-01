/* ASCII audio player. Any button.listen[data-src][data-title][data-track][data-time]
 * on the page plays its MP3 in one shared player, drawn as a box at the bottom:
 *
 *   +-[ now playing ]------------------------------------------[ x ]-+
 *   |  UI Components / Large to small: where a component comes from  |
 *   |  [ || ]  [ -10s ]  [ +10s ]  [ 1x    ]          0:42 /  7:12  |
 *   |  [=====>----------------------------------------------------]  |
 *   +----------------------------------------------------------------+
 *
 * The playback position is kept per lesson in localStorage, so a lesson
 * picks up where you stopped. Lock-screen controls come from Media Session.
 */
(function () {
  "use strict";
  var W = 64;                       // characters between the side borders
  var BAR = W - 6;                  // "|  [" + bar + "]  |"
  var SPEEDS = [1, 1.25, 1.5, 2, 0.75];
  var KEY = "sfmp:audio:";

  var listens = Array.prototype.slice.call(document.querySelectorAll("button.listen[data-src]"));
  if (!listens.length) return;

  var audio = new Audio();
  audio.preload = "none";
  var current = null;               // the listen button now loaded
  var speedIx = 0;
  var lastSave = 0;

  function rep(ch, n) { return n > 0 ? new Array(n + 1).join(ch) : ""; }
  function pad(s, n) { return s.length > n ? s.slice(0, n - 3) + "..." : s + rep(" ", n - s.length); }
  function padL(s, n) { return rep(" ", n - s.length) + s; }
  function clock(t) {
    if (!isFinite(t) || t < 0) t = 0;
    t = Math.floor(t);
    return Math.floor(t / 60) + ":" + ("0" + (t % 60)).slice(-2);
  }
  function words(t) {
    t = Math.floor(isFinite(t) ? t : 0);
    var m = Math.floor(t / 60), s = t % 60;
    return (m ? m + " minute" + (m === 1 ? "" : "s") + " " : "") + s + " second" + (s === 1 ? "" : "s");
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function art(text, cls) {
    var s = el("span", "ap-art" + (cls ? " " + cls : ""), text);
    s.setAttribute("aria-hidden", "true");
    return s;
  }
  function btn(text, label, onClick) {
    var b = el("button", "", text);
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.addEventListener("click", onClick);
    return b;
  }
  function line() { return el("span", "ap-line"); }

  // ---- build the box once; later updates only change text ----
  var box = el("section", "ap");
  box.hidden = true;
  box.setAttribute("aria-label", "Audio player");

  var top = line();
  var closeBtn = btn("[ x ]", "Close the player", close);
  top.append(art("+-[ now playing ]", "ap-head"), art(rep("-", W + 2 - 24)), closeBtn, art("-+"));

  var titleLine = line();
  var title = el("span", "ap-title");
  titleLine.append(art("|  "), title, art("  |"));

  var ctl = line();
  var playBtn = btn("[ || ]", "Pause", toggle);
  var backBtn = btn("[ -10s ]", "Back 10 seconds", function () { seek(audio.currentTime - 10); });
  var fwdBtn = btn("[ +10s ]", "Forward 10 seconds", function () { seek(audio.currentTime + 10); });
  var speedBtn = btn("[ 1x    ]", "Playback speed 1x", cycleSpeed);
  var time = el("span", "ap-time");
  time.setAttribute("aria-hidden", "true");
  var fixed = 3 + 6 + 2 + 8 + 2 + 8 + 2 + 9 + 13 + 3;
  ctl.append(art("|  "), playBtn, art("  "), backBtn, art("  "), fwdBtn, art("  "), speedBtn,
    art(rep(" ", W + 2 - fixed)), time, art("  |"));

  var barLine = line();
  var bar = el("span", "ap-bar");
  bar.tabIndex = 0;
  bar.setAttribute("role", "slider");
  bar.setAttribute("aria-label", "Position");
  bar.setAttribute("aria-valuemin", "0");
  var barDone = el("span", "done"), barRest = el("span", "rest");
  bar.append(barDone, barRest);
  barLine.append(art("|  ["), bar, art("]  |"));

  var bottom = line();
  bottom.append(art("+" + rep("-", W) + "+"));

  var live = el("span", "ap-sr");
  live.setAttribute("aria-live", "polite");

  box.append(top, titleLine, ctl, barLine, bottom, live);
  document.body.appendChild(box);

  // ---- rendering ----
  function drawBar() {
    var d = audio.duration, t = audio.currentTime;
    var f = isFinite(d) && d > 0 ? Math.min(t / d, 1) : 0;
    var n = Math.round(f * BAR);
    barDone.textContent = n >= BAR ? rep("=", BAR) : rep("=", n) + (n > 0 || t > 0 ? ">" : "");
    barRest.textContent = rep("-", BAR - barDone.textContent.length);
    time.textContent = padL(clock(t), 5) + " / " + padL(isFinite(d) ? clock(d) : (current ? current.dataset.time : "0:00"), 5);
    bar.setAttribute("aria-valuemax", String(Math.floor(isFinite(d) ? d : 0)));
    bar.setAttribute("aria-valuenow", String(Math.floor(t)));
    bar.setAttribute("aria-valuetext", words(t) + " of " + (isFinite(d) ? words(d) : current ? current.dataset.time : ""));
  }

  function drawButtons() {
    var playing = !audio.paused && !audio.ended;
    playBtn.textContent = playing ? "[ || ]" : "[ >  ]";
    playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
    listens.forEach(function (b) {
      var on = b === current && playing;
      b.textContent = (on ? "[ || " : "[ >  ") + b.dataset.time + " ]";
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  // ---- actions ----
  function say(text) { live.textContent = text; }

  function seek(t) {
    if (!isFinite(audio.duration)) return;
    audio.currentTime = Math.min(Math.max(t, 0), audio.duration - 0.25);
    drawBar();
  }

  function save(force) {
    if (!current) return;
    var now = Date.now();
    if (!force && now - lastSave < 4000) return;
    lastSave = now;
    try {
      var d = audio.duration;
      if (audio.ended || (isFinite(d) && audio.currentTime > d - 5) || audio.currentTime < 5) {
        localStorage.removeItem(KEY + current.dataset.src);
      } else {
        localStorage.setItem(KEY + current.dataset.src, String(Math.floor(audio.currentTime)));
      }
    } catch (e) { /* storage blocked: resume just won't work */ }
  }

  function load(b) {
    save(true);
    current = b;
    audio.src = b.dataset.src;
    audio.playbackRate = SPEEDS[speedIx];
    title.textContent = pad(b.dataset.track + " / " + b.dataset.title, W - 4);
    var resume = 0;
    try { resume = parseInt(localStorage.getItem(KEY + b.dataset.src) || "0", 10) || 0; } catch (e) { resume = 0; }
    if (resume) {
      audio.addEventListener("loadedmetadata", function once() {
        audio.removeEventListener("loadedmetadata", once);
        if (resume < audio.duration - 5) audio.currentTime = resume;
      });
    }
    box.hidden = false;
    document.body.classList.add("ap-open");
    if ("mediaSession" in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: b.dataset.title, artist: "Simp for Matt Pocock", album: b.dataset.track });
    }
    say("Playing " + b.dataset.title + (resume ? ", from " + words(resume) : ""));
    drawBar();
  }

  function play() {
    var p = audio.play();
    if (p && p.catch) p.catch(function () { drawButtons(); });
  }

  function toggle() {
    if (!current) return;
    if (audio.paused) play(); else audio.pause();
  }

  function close() {
    audio.pause();
    save(true);
    box.hidden = true;
    document.body.classList.remove("ap-open");
    var back = current;
    drawButtons();
    if (back) back.focus();
  }

  function cycleSpeed() {
    speedIx = (speedIx + 1) % SPEEDS.length;
    var s = SPEEDS[speedIx];
    audio.playbackRate = s;
    speedBtn.textContent = "[ " + pad(s + "x", 5) + " ]";
    speedBtn.setAttribute("aria-label", "Playback speed " + s + "x");
  }

  listens.forEach(function (b) {
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function () {
      if (b === current) { if (box.hidden) { box.hidden = false; document.body.classList.add("ap-open"); } toggle(); return; }
      load(b);
      play();
    });
  });

  bar.addEventListener("click", function (e) {
    var r = bar.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * audio.duration);
  });
  bar.addEventListener("keydown", function (e) {
    var step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }[e.key];
    if (step) { seek(audio.currentTime + step); e.preventDefault(); }
    else if (e.key === "Home") { seek(0); e.preventDefault(); }
    else if (e.key === "End") { seek(audio.duration); e.preventDefault(); }
  });

  audio.addEventListener("timeupdate", function () { drawBar(); save(false); });
  audio.addEventListener("loadedmetadata", drawBar);
  audio.addEventListener("play", drawButtons);
  audio.addEventListener("pause", function () { drawButtons(); save(true); });
  audio.addEventListener("ended", function () { drawButtons(); save(true); say("Finished " + (current ? current.dataset.title : "")); });
  audio.addEventListener("error", function () {
    if (!current) return;
    title.textContent = pad("Couldn't load the audio for " + current.dataset.title, W - 4);
    say("Couldn't load the audio.");
    drawButtons();
  });
  window.addEventListener("pagehide", function () { save(true); });

  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", play);
      navigator.mediaSession.setActionHandler("pause", function () { audio.pause(); });
      navigator.mediaSession.setActionHandler("seekbackward", function () { seek(audio.currentTime - 10); });
      navigator.mediaSession.setActionHandler("seekforward", function () { seek(audio.currentTime + 10); });
    } catch (e) { /* older browsers lack some actions */ }
  }

  drawButtons();
})();
