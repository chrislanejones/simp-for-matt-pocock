/* Persistent ASCII audio player. Include on every page:
 *   <script src="(root)/assets/player.js" defer></script>
 *
 * Any button.listen[data-src][data-title][data-track][data-time] plays its MP3:
 *
 *   +-[ UI Components ]--------------[ x ]-+
 *   |  Large to small: where a   0:42/ 7:02  |
 *   |  [=====>----------------------------]  |
 *   |  [ || ] [ -10 ] [ +10 ] [ 1x    ]      |
 *   +----------------------------------------+
 *
 * Keeping it playing across pages: while the player is open, clicks on links
 * to other pages of this site swap the page in place (fetch, replace <body>,
 * pushState) instead of loading a new document, so the <audio> element never
 * stops. If a page does load from scratch (reload, new tab, typed URL), the
 * player comes back from sessionStorage at the same spot.
 */
(function () {
  "use strict";
  if (window.sfmpPlayer) return;          // already running (soft navigation re-adds scripts)
  window.sfmpPlayer = true;

  var script = document.currentScript;
  var ROOT = script ? new URL("../", script.src) : new URL("./", location.href);
  var W = 40;                              // characters between the side borders
  var BAR = W - 6;
  var SPEEDS = [1, 1.25, 1.5, 2, 0.75];
  var POS = "sfmp:audio:";                 // localStorage: per-lesson position
  var STATE = "sfmp:player";               // sessionStorage: what's loaded, for full reloads

  var css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL("assets/player.css", ROOT).href;
  css.setAttribute("data-keep", "");
  document.head.appendChild(css);
  // The home page used to link player.css itself; drop duplicates.
  Array.prototype.forEach.call(document.querySelectorAll('link[rel="stylesheet"][href$="player.css"]:not([data-keep])'), function (l) { l.remove(); });

  var audio = new Audio();
  audio.preload = "none";
  var cur = null;                          // { src, title, track, time }
  var speedIx = 0;
  var lastSave = 0;
  var pending = null;                      // a resume position not applied yet (metadata still loading)

  // ---- small helpers ----
  function rep(ch, n) { return n > 0 ? new Array(n + 1).join(ch) : ""; }
  function pad(s, n) { return s.length > n ? s.slice(0, n - 1) + "…" : s + rep(" ", n - s.length); }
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
  function art(text) {
    var s = el("span", "ap-art", text);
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
  function abs(src) { return new URL(src, location.href).href; }

  // ---- build the box once; updates only change text ----
  var box = el("section", "ap");
  box.hidden = true;
  box.setAttribute("aria-label", "Audio player");
  box.setAttribute("data-keep", "");
  var inner = el("div", "ap-in");

  var top = line();
  var trackEl = el("span", "ap-track");
  var topFill = art("");
  var closeBtn = btn("[ x ]", "Close the player", close);
  top.append(art("+-[ "), trackEl, topFill, closeBtn, art("-+"));

  var titleLine = line();
  var title = el("span", "ap-title");
  var time = el("span", "ap-time");
  time.setAttribute("aria-hidden", "true");
  titleLine.append(art("|  "), title, art(" "), time, art("  |"));

  var barLine = line();
  var bar = el("span", "ap-bar");
  bar.tabIndex = 0;
  bar.setAttribute("role", "slider");
  bar.setAttribute("aria-label", "Position");
  bar.setAttribute("aria-valuemin", "0");
  var barDone = el("span", "done"), barRest = el("span", "rest");
  bar.append(barDone, barRest);
  barLine.append(art("|  ["), bar, art("]  |"));

  var ctl = line();
  var playBtn = btn("[ || ]", "Pause", toggle);
  var backBtn = btn("[ -10 ]", "Back 10 seconds", function () { seek(audio.currentTime - 10); });
  var fwdBtn = btn("[ +10 ]", "Forward 10 seconds", function () { seek(audio.currentTime + 10); });
  var speedBtn = btn("[ 1x    ]", "Playback speed 1x", cycleSpeed);
  ctl.append(art("|  "), playBtn, art(" "), backBtn, art(" "), fwdBtn, art(" "), speedBtn,
    art(rep(" ", W + 2 - (3 + 6 + 1 + 7 + 1 + 7 + 1 + 9) - 1) + "|"));

  var bottom = line();
  bottom.append(art("+" + rep("-", W) + "+"));

  var live = el("span", "ap-sr");
  live.setAttribute("aria-live", "polite");

  inner.append(top, titleLine, barLine, ctl, bottom);
  box.append(inner, live);
  document.body.appendChild(box);

  // ---- room for the player: --ap-h on <html> ----
  function reserve() {
    var px = 0;
    if (!box.hidden && getComputedStyle(box).getPropertyValue("--ap-reserve").trim() !== "0") {
      px = box.offsetHeight + (parseFloat(getComputedStyle(box).bottom) || 0);
    }
    document.documentElement.style.setProperty("--ap-h", px + "px");
  }
  window.addEventListener("resize", reserve);

  function show(on) {
    box.hidden = !on;
    document.body.classList.toggle("ap-open", on);
    reserve();
  }

  // ---- rendering ----
  function drawHead() {
    var t = cur ? cur.track : "";
    t = t.length > W - 12 ? t.slice(0, W - 13) + "…" : t;
    trackEl.textContent = t;
    topFill.textContent = " ]" + rep("-", W + 2 - 4 - t.length - 2 - 5 - 2);
    title.textContent = pad(cur ? cur.title : "", W - 4 - 12);
    title.title = cur ? cur.title : "";
  }

  function drawBar() {
    var d = audio.duration, t = pending != null ? pending : audio.currentTime;
    var total = isFinite(d) && d > 0 ? d : 0;
    var f = total ? Math.min(t / total, 1) : 0;
    var n = Math.round(f * BAR);
    barDone.textContent = n >= BAR ? rep("=", BAR) : rep("=", n) + (t > 0 ? ">" : "");
    barRest.textContent = rep("-", BAR - barDone.textContent.length);
    time.textContent = padL(clock(t), 5) + "/" + padL(total ? clock(total) : (cur ? cur.time : "0:00"), 5);
    bar.setAttribute("aria-valuemax", String(Math.floor(total)));
    bar.setAttribute("aria-valuenow", String(Math.floor(t)));
    bar.setAttribute("aria-valuetext", words(t) + " of " + (total ? words(total) : cur ? cur.time : ""));
  }

  function listenLabel(b, on) {
    var t = b.dataset.time || "";
    return (on ? "[ || " : (t.length === 4 ? "[ >  " : "[ > ")) + t + " ]";
  }

  function drawButtons() {
    var playing = !audio.paused && !audio.ended;
    playBtn.textContent = playing ? "[ || ]" : "[ >  ]";
    playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
    Array.prototype.forEach.call(document.querySelectorAll("button.listen[data-src]"), function (b) {
      var on = !!cur && abs(b.dataset.src) === cur.src && playing;
      b.textContent = listenLabel(b, on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  // ---- state ----
  function say(text) { live.textContent = text; }

  function save(force) {
    if (!cur) return;
    var now = Date.now();
    if (!force && now - lastSave < 3000) return;
    lastSave = now;
    try {
      var d = audio.duration, t = pending != null ? pending : audio.currentTime;
      if (audio.ended || (isFinite(d) && t > d - 5) || t < 5) localStorage.removeItem(POS + cur.src);
      else localStorage.setItem(POS + cur.src, String(Math.floor(t)));
      sessionStorage.setItem(STATE, JSON.stringify({
        src: cur.src, title: cur.title, track: cur.track, time: cur.time,
        at: Math.floor(t), speed: speedIx, playing: !audio.paused && !audio.ended, open: !box.hidden, saved: now
      }));
    } catch (e) { /* storage blocked: resume just won't work */ }
  }

  function load(info, startAt) {
    if (cur) save(true);
    cur = info;
    audio.src = info.src;
    audio.playbackRate = SPEEDS[speedIx];
    var resume = startAt;
    if (resume == null) {
      try { resume = parseInt(localStorage.getItem(POS + info.src) || "0", 10) || 0; } catch (e) { resume = 0; }
    }
    pending = null;
    if (resume) {
      pending = resume;
      audio.preload = "metadata";
      audio.addEventListener("loadedmetadata", function once() {
        audio.removeEventListener("loadedmetadata", once);
        if (resume < audio.duration - 5) audio.currentTime = resume;
        pending = null;
        drawBar();
      });
    }
    if ("mediaSession" in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: info.title, artist: "Simp for Matt Pocock", album: info.track });
    }
    drawHead();
    drawBar();
    show(true);
    return resume;
  }

  function play() {
    var p = audio.play();
    if (p && p.catch) p.catch(function () { drawButtons(); });
  }
  function toggle() {
    if (!cur) return;
    if (audio.paused) play(); else audio.pause();
  }
  function seek(t) {
    if (!isFinite(audio.duration)) return;
    audio.currentTime = Math.min(Math.max(t, 0), audio.duration - 0.25);
    drawBar();
  }
  function close() {
    audio.pause();
    save(true);
    try { sessionStorage.removeItem(STATE); } catch (e) { /* ignore */ }
    show(false);
    drawButtons();
    var back = Array.prototype.filter.call(document.querySelectorAll("button.listen[data-src]"), function (b) {
      return cur && abs(b.dataset.src) === cur.src;
    })[0];
    if (back) back.focus();
  }
  function setSpeed(ix) {
    speedIx = ix % SPEEDS.length;
    var s = SPEEDS[speedIx];
    audio.playbackRate = s;
    speedBtn.textContent = "[ " + pad(s + "x", 5) + " ]";
    speedBtn.setAttribute("aria-label", "Playback speed " + s + "x");
  }
  function cycleSpeed() { setSpeed(speedIx + 1); save(true); }

  // ---- listen buttons (delegated, so swapped-in pages work too) ----
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button.listen[data-src]");
    if (!b) return;
    var src = abs(b.dataset.src);
    if (cur && cur.src === src) { if (box.hidden) show(true); toggle(); return; }
    var from = load({ src: src, title: b.dataset.title, track: b.dataset.track, time: b.dataset.time });
    say("Playing " + b.dataset.title + (from ? ", from " + words(from) : ""));
    play();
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
  audio.addEventListener("play", function () { drawButtons(); save(true); });
  audio.addEventListener("pause", function () { drawButtons(); save(true); });
  audio.addEventListener("ended", function () { drawButtons(); save(true); say("Finished " + (cur ? cur.title : "")); });
  audio.addEventListener("error", function () {
    if (!cur || !audio.getAttribute("src")) return;
    title.textContent = pad("Couldn't load the audio", W - 16);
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

  // ---- soft navigation: swap pages in place so the audio keeps going ----
  var shownPath = location.pathname;
  var busy = false;

  function freshScript(old, base) {
    var s = document.createElement("script");
    Array.prototype.forEach.call(old.attributes, function (a) { if (a.name !== "src" && a.name !== "defer") s.setAttribute(a.name, a.value); });
    if (old.getAttribute("src")) { s.src = new URL(old.getAttribute("src"), base).href; s.async = false; }
    else s.textContent = old.textContent;
    return s;
  }

  function navigate(href, push) {
    if (busy) return;
    busy = true;
    var url = new URL(href, location.href);
    fetch(url.href, { credentials: "same-origin" }).then(function (res) {
      if (!res.ok) throw new Error(String(res.status));
      return res.text();
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");

      // 1. New stylesheets load in the background (media=print), then switch on.
      var oldStyles = Array.prototype.filter.call(document.head.querySelectorAll('link[rel="stylesheet"], style'), function (n) { return !n.hasAttribute("data-keep"); });
      var loads = [];
      var added = Array.prototype.map.call(doc.head.querySelectorAll('link[rel="stylesheet"], style'), function (n) {
        var c;
        if (n.tagName === "LINK") {
          c = document.createElement("link");
          c.rel = "stylesheet";
          c.href = new URL(n.getAttribute("href"), url).href;
          loads.push(new Promise(function (r) { c.onload = c.onerror = r; }));
        } else {
          c = document.createElement("style");
          c.textContent = n.textContent;
        }
        c.dataset.media = n.getAttribute("media") || "all";
        c.media = "print";
        document.head.appendChild(c);
        return c;
      });
      var wait = new Promise(function (r) { setTimeout(r, 2500); });
      return Promise.race([Promise.all(loads), wait]).then(function () { return [doc, oldStyles, added]; });
    }).then(function (parts) {
      var doc = parts[0];
      if (push) history.pushState({ sfmp: 1 }, "", url.href);
      shownPath = location.pathname;
      document.title = doc.title;

      // 2. Swap the body, keeping the player and the search dialog.
      Array.prototype.slice.call(document.body.childNodes).forEach(function (n) {
        if (!(n.nodeType === 1 && n.hasAttribute("data-keep"))) n.remove();
      });
      var keepClasses = ["ap-open"].filter(function (c) { return document.body.classList.contains(c); });
      document.body.className = doc.body.className;
      keepClasses.forEach(function (c) { document.body.classList.add(c); });
      Array.prototype.slice.call(doc.body.childNodes).forEach(function (n) {
        document.body.insertBefore(document.adoptNode(n), box);
      });

      // 3. Old styles out, new styles on. Icons and the description follow the page too,
      //    resolved against the new URL (relative hrefs would break otherwise).
      parts[1].forEach(function (n) { n.remove(); });
      Array.prototype.forEach.call(document.head.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], meta[name="description"]'), function (n) { n.remove(); });
      Array.prototype.forEach.call(doc.head.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], meta[name="description"]'), function (n) {
        var c = n.cloneNode(false);
        if (n.getAttribute("href")) c.setAttribute("href", new URL(n.getAttribute("href"), url).href);
        document.head.appendChild(document.importNode(c, false));
      });
      parts[2].forEach(function (n) { n.media = n.dataset.media; });

      // 4. Run the new page's scripts (not the player or search, which are already running).
      Array.prototype.forEach.call(document.head.querySelectorAll("script[data-page-script]"), function (s) { s.remove(); });
      Array.prototype.forEach.call(doc.head.querySelectorAll("script"), function (s) {
        var src = s.getAttribute("src") ? new URL(s.getAttribute("src"), url).href : "";
        if (src && /\/assets\/(player|search)\.js$/.test(src)) return;
        var f = freshScript(s, url);
        f.setAttribute("data-page-script", "");
        document.head.appendChild(f);
      });
      Array.prototype.forEach.call(document.body.querySelectorAll("script"), function (s) {
        s.replaceWith(freshScript(s, url));
      });

      // 5. Scroll, focus, and tell the rest of the site.
      var target = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
      var h1 = document.querySelector("h1");
      if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
      drawButtons();
      reserve();
      document.dispatchEvent(new CustomEvent("sfmp:page"));
      busy = false;
    }).catch(function () {
      busy = false;
      location.href = url.href;            // anything odd: fall back to a normal page load
    });
  }

  window.sfmpNavigate = function (href) {
    if (box.hidden) location.href = href; else navigate(href, true);
  };

  document.addEventListener("click", function (e) {
    if (box.hidden || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (!/(\.html|\/)$/.test(url.pathname)) return;       // .md and other files load normally
    if (url.pathname === location.pathname) return;      // same page: let anchors work
    e.preventDefault();
    navigate(url.href, true);
  });

  window.addEventListener("popstate", function () {
    if (location.pathname !== shownPath) navigate(location.href, false);
  });

  // ---- after a full page load, bring the player back where it was ----
  function restore() {
    var st = null;
    try { st = JSON.parse(sessionStorage.getItem(STATE) || "null"); } catch (e) { st = null; }
    if (!st || !st.open || !st.src || Date.now() - (st.saved || 0) > 6 * 3600 * 1000) return;
    setSpeed(st.speed || 0);
    load({ src: st.src, title: st.title, track: st.track, time: st.time }, st.at || 0);
    audio.preload = "metadata";
    audio.load();
    if (st.playing) play();                // browsers may refuse until you press play; that's fine
    drawButtons();
  }

  drawHead();
  drawButtons();
  restore();
})();
