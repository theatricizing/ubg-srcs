(function () {
  var $ = function (id) {
    return document.getElementById(id);
  };
  var frame = $("game");
  var panel = $("panel");
  var backdrop = $("panelBackdrop");
  var settingsButton = $("settingsButton");
  var exitFullscreen = $("exitFullscreen");
  var lookZone = document.querySelector(".look-zone");
  var dpad = $("dpad");
  var stick = $("joystickZone");
  var thumb = $("joystickThumb");
  var sliders = {
    size: [$("sizeSlider"), $("sizeValue"), 100],
    opacity: [$("opacitySlider"), $("opacityValue"), 100],
    sensitivity: [$("sensitivitySlider"), $("sensitivityValue"), 1],
  };
  var storeKey = "mobileControlConfig";
  var held = new Set();
  var clicks = new Set();
  var pressed = new Map();
  var config = load();
  var pikmin = false;
  var menu = false;
  var cstickDirs = {};
  function defaults() {
    return { size: 1, opacity: 0.7, movement: "wasd", sensitivity: 1, controls: "joystick", jumpKey: "Space", look: false, version: 3 };
  }
  function load() {
    var base = defaults();
    try {
      var saved = JSON.parse(localStorage.getItem(storeKey) || "null");
      if (!saved) return base;
      var merged = Object.assign({}, base, saved);
      if (saved.version !== base.version) {
        merged.opacity = base.opacity;
        merged.controls = base.controls;
      }
      merged.version = base.version;
      return merged;
    } catch {
      return base;
    }
  }
  function save() {
    try {
      localStorage.setItem(storeKey, JSON.stringify(config));
    } catch {}
  }
  function apply() {
    var root = document.documentElement.style;
    root.setProperty("--control-scale", String(config.size));
    root.setProperty("--control-opacity", String(config.opacity));
    Object.keys(sliders).forEach(function (name) {
      var s = sliders[name];
      s[0].value = String(config[name] * s[2]);
      s[1].textContent = s[2] === 100 ? Math.round(config[name] * 100) + "%" : Number(config[name]).toFixed(1);
    });
    document.querySelectorAll("[data-movement], [data-controls], [data-jump], [data-look]").forEach(function (b) {
      var d = b.dataset;
      var on = d.movement ? d.movement === config.movement : d.controls ? d.controls === config.controls : d.jump ? d.jump === config.jumpKey : (d.look === "on") === config.look;
      b.classList.toggle("is-active", on);
    });
    lookZone.classList.toggle("active", config.look);
    dpad.classList.toggle("hidden", config.controls === "joystick");
    stick.classList.toggle("active", config.controls === "joystick");
  }
  function syncViewport() {
    var h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    document.documentElement.style.setProperty("--app-height", h + "px");
  }
  function dirKey(dir) {
    return (config.movement === "arrows" ? { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" } : { up: "w", down: "s", left: "a", right: "d" })[dir];
  }
  function keyInfo(key) {
    var named = {
      Escape: ["Escape", 27],
      Space: ["Space", 32],
      Shift: ["ShiftLeft", 16],
      Control: ["ControlLeft", 17],
      Alt: ["AltLeft", 18],
      Enter: ["Enter", 13],
      Tab: ["Tab", 9],
      ArrowUp: ["ArrowUp", 38],
      ArrowDown: ["ArrowDown", 40],
      ArrowLeft: ["ArrowLeft", 37],
      ArrowRight: ["ArrowRight", 39],
    };
    return named[key] || ["Key" + key.toUpperCase(), key.toUpperCase().charCodeAt(0)];
  }
  function game() {
    try {
      var win = frame.contentWindow;
      var doc = win.document;
      return { win: win, doc: doc, canvas: doc.querySelector("canvas") };
    } catch {
      return null;
    }
  }
  function sendKey(type, key) {
    var g = game();
    if (!g) return;
    var info = keyInfo(key);
    var e = new g.win.KeyboardEvent(type, { key: key === "Space" ? " " : key, code: info[0], bubbles: true, cancelable: true, composed: true });
    ["keyCode", "which"].forEach(function (n) {
      Object.defineProperty(e, n, { value: info[1] });
    });
    (g.doc.activeElement || g.doc.body || g.doc).dispatchEvent(e);
  }
  function press(key) {
    if (held.has(key)) return;
    held.add(key);
    sendKey("keydown", key);
  }
  function release(key) {
    if (held.delete(key)) sendKey("keyup", key);
  }
  var cursor = { x: 0, y: 0, set: false };
  var locks = new WeakMap();
  function fakeLock(g) {
    var target = g.canvas || g.doc.body;
    if (!target || locks.has(g.doc)) return;
    var state = { el: null };
    locks.set(g.doc, state);
    var change = function (el) {
      if (state.el === el) return;
      state.el = el;
      g.doc.dispatchEvent(new g.win.Event("pointerlockchange"));
    };
    try {
      Object.defineProperty(g.doc, "pointerLockElement", {
        configurable: true,
        get: function () {
          return state.el;
        },
      });
      g.win.Element.prototype.requestPointerLock = function () {
        change(this);
        return Promise.resolve();
      };
      g.doc.exitPointerLock = function () {
        change(null);
      };
      change(target);
    } catch {}
  }
  function sendMouse(type, button, x, y, dx, dy) {
    var g = game();
    if (!g) return;
    var target = g.canvas || g.doc.body;
    if (type !== "mousemove" && x != null) {
      var hit = g.doc.elementFromPoint(x, y);
      if (hit && hit.tagName !== "IFRAME" && !hit.contains(target)) target = hit;
    }
    var code = button === "right" ? 2 : 0;
    var init = {
      button: type === "mousemove" ? 0 : code,
      buttons: type === "mousedown" ? (code === 2 ? 2 : 1) : 0,
      clientX: x == null ? cursor.x : x,
      clientY: y == null ? cursor.y : y,
      movementX: dx || 0,
      movementY: dy || 0,
      bubbles: true,
      cancelable: true,
      composed: true,
      view: g.win,
    };
    if (type !== "click") {
      var p = Object.assign({ pointerId: 1, pointerType: "mouse", isPrimary: true }, init);
      target.dispatchEvent(new g.win.PointerEvent(type.replace("mouse", "pointer"), p));
    }
    target.dispatchEvent(new g.win.MouseEvent(type, init));
  }
  function center() {
    var g = game();
    if (!g || cursor.set) return;
    var r = (g.canvas || g.doc.documentElement).getBoundingClientRect();
    cursor = { x: r.left + r.width / 2, y: r.top + r.height / 2, set: true };
  }
  function clickDown(button) {
    if (clicks.has(button)) return;
    clicks.add(button);
    center();
    sendMouse("mousedown", button);
  }
  function clickUp(button) {
    if (!clicks.delete(button)) return;
    sendMouse("mouseup", button);
    sendMouse(button === "right" ? "contextmenu" : "click", button);
  }
  function inputFor(btn) {
    var d = btn.dataset;
    if (d.direction) return ["key", dirKey(d.direction)];
    if (d.jumpBtn) return ["key", config.jumpKey];
    if (d.key) return ["key", d.key];
    return ["click", d.click];
  }
  function down(e) {
    if (e.button) return;
    e.preventDefault();
    var btn = e.currentTarget;
    var input = inputFor(btn);
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {}
    pressed.set(e.pointerId, { btn: btn, input: input });
    btn.classList.add("is-pressed");
    if (input[0] === "key") press(input[1]);
    else clickDown(input[1]);
  }
  function up(e) {
    var p = pressed.get(e.pointerId);
    if (!p) return;
    pressed.delete(e.pointerId);
    p.btn.classList.remove("is-pressed");
    if (p.input[0] === "key") release(p.input[1]);
    else clickUp(p.input[1]);
  }
  var look = null;
  function frameXY(x, y) {
    var r = frame.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  }
  function lookDown(e) {
    if (look || e.button) return;
    e.preventDefault();
    try {
      lookZone.setPointerCapture(e.pointerId);
    } catch {}
    look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
  }
  function lookMove(e) {
    if (!look || e.pointerId !== look.id) return;
    e.preventDefault();
    if (!look.moved && Math.abs(e.clientX - look.sx) + Math.abs(e.clientY - look.sy) < 8) return;
    if (pikmin) {
      look.moved = true;
      var ax = Math.abs(e.clientX - look.sx);
      var ay = Math.abs(e.clientY - look.sy);
      setCstick({
        up: ay > ax && e.clientY < look.sy,
        down: ay > ax && e.clientY > look.sy,
        left: ax > ay && e.clientX < look.sx,
        right: ax > ay && e.clientX > look.sx,
      });
      return;
    }
    var g = game();
    if (!look.moved && g) {
      look.moved = true;
      center();
      fakeLock(g);
    }
    var dx = (e.clientX - look.x) * config.sensitivity;
    var dy = (e.clientY - look.y) * config.sensitivity;
    look.x = e.clientX;
    look.y = e.clientY;
    if (!dx && !dy) return;
    cursor.x += dx;
    cursor.y += dy;
    sendMouse("mousemove", "left", null, null, dx, dy);
  }
  function lookUp(e) {
    if (!look || e.pointerId !== look.id) return;
    var tap = e.type === "pointerup" && !look.moved && performance.now() - look.t < 350;
    look = null;
    setCstick({});
    if (!tap) return;
    var at = frameXY(e.clientX, e.clientY);
    cursor = { x: at.x, y: at.y, set: true };
    sendMouse("mousemove", "left", at.x, at.y);
    sendMouse("mousedown", "left", at.x, at.y);
    setTimeout(function () {
      sendMouse("mouseup", "left", at.x, at.y);
      sendMouse("click", "left", at.x, at.y);
    }, 60);
  }
  var joy = null;
  var joyDirs = {};
  function joyDown(e) {
    if (joy || e.button) return;
    e.preventDefault();
    try {
      stick.setPointerCapture(e.pointerId);
    } catch {}
    joy = { id: e.pointerId, rect: stick.getBoundingClientRect() };
    thumb.classList.add("active");
    joyMove(e);
  }
  function joyMove(e) {
    if (!joy || e.pointerId !== joy.id) return;
    e.preventDefault();
    var r = joy.rect;
    var max = Math.max(24, r.width / 2 - thumb.offsetWidth / 2);
    var dx = e.clientX - (r.left + r.width / 2);
    var dy = e.clientY - (r.top + r.height / 2);
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > max) {
      dx = (dx / dist) * max;
      dy = (dy / dist) * max;
    }
    thumb.style.transform = "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px))";
    var nx = dx / max;
    var ny = dy / max;
    setDirs({ up: ny < -0.2, down: ny > 0.2, left: nx < -0.2, right: nx > 0.2 });
  }
  function joyUp(e) {
    if (!joy || e.pointerId !== joy.id) return;
    joy = null;
    thumb.classList.remove("active");
    thumb.style.transform = "translate(-50%, -50%)";
    setDirs({});
  }
  function setDirs(want) {
    ["up", "down", "left", "right"].forEach(function (d) {
      if (want[d] && !joyDirs[d]) press(dirKey(d));
      if (!want[d] && joyDirs[d]) release(dirKey(d));
      joyDirs[d] = !!want[d];
    });
  }
  // Pikmin uses the C-stick to move the swarm. Touch drags on the empty area
  // become the four C-stick directions (the port's defaults are T/F/G/H).
  function setCstick(want) {
    [
      ["up", "t"],
      ["down", "g"],
      ["left", "f"],
      ["right", "h"],
    ].forEach(function (pair) {
      var d = pair[0];
      if (want[d] && !cstickDirs[d]) press(pair[1]);
      if (!want[d] && cstickDirs[d]) release(pair[1]);
      cstickDirs[d] = !!want[d];
    });
  }
  function releaseAll() {
    pressed.forEach(function (p) {
      p.btn.classList.remove("is-pressed");
    });
    pressed.clear();
    setDirs({});
    setCstick({});
    held.forEach(release);
    clicks.forEach(clickUp);
    look = null;
    joy = null;
    thumb.classList.remove("active");
    thumb.style.transform = "translate(-50%, -50%)";
  }
  function togglePanel(open) {
    if (open === undefined) open = !panel.classList.contains("is-open");
    releaseAll();
    panel.classList.toggle("is-open", open);
    backdrop.classList.toggle("is-open", open);
    document.body.classList.toggle("panel-open", open);
    panel.setAttribute("aria-hidden", String(!open));
    settingsButton.setAttribute("aria-expanded", String(open));
  }
  function on(el, types, fn) {
    types.split(" ").forEach(function (t) {
      el.addEventListener(t, fn);
    });
  }
  function bindControl(btn) {
    on(btn, "pointerdown", down);
    on(btn, "pointerup pointercancel lostpointercapture", up);
    on(btn, "contextmenu", function (e) {
      e.preventDefault();
    });
  }
  function setKey(btn, key, label) {
    if (!btn) return;
    delete btn.dataset.jumpBtn;
    delete btn.dataset.click;
    btn.dataset.key = key;
    btn.textContent = label;
    btn.setAttribute("aria-label", label);
    btn.classList.remove("long");
  }
  function keyButton(label, key, cls) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "action-button game-control" + (cls ? " " + cls : "");
    b.dataset.key = key;
    b.textContent = label;
    b.setAttribute("aria-label", label);
    bindControl(b);
    return b;
  }
  function applyPikmin() {
    pikmin = true;
    document.documentElement.classList.add("profile-pikmin");
    var jump = document.querySelector(".jump-button");
    if (jump) jump.hidden = true;
    setKey(document.querySelector(".action-a"), "Space", "A");
    setKey(document.querySelector(".action-b"), "Shift", "B");
    setKey(document.querySelector(".shoulder-left"), "q", "L");
    setKey(document.querySelector(".shoulder-right"), "e", "R");
    var cluster = document.querySelector(".action-cluster");
    if (!cluster || cluster.querySelector(".pikmin-extra")) return;
    var extra = document.createElement("div");
    extra.className = "pikmin-extra";
    [
      ["X", "x"],
      ["Y", "y"],
      ["Z", "z"],
      ["Start", "Enter", "pikmin-start"],
    ].forEach(function (item) {
      extra.appendChild(keyButton(item[0], item[1], item[2]));
    });
    cluster.appendChild(extra);
  }
  function isMenuUrl(url) {
    try {
      return /^\/games\/minecraft(?:\/|\/index\.html)?$/i.test(new URL(url, location.href).pathname);
    } catch {
      return false;
    }
  }
  function setMenu(on) {
    if (menu === on) return;
    menu = on;
    document.documentElement.classList.toggle("profile-menu", on);
    if (on) releaseAll();
  }
  document.querySelectorAll(".game-control, .dpad-key").forEach(bindControl);
  on(lookZone, "pointerdown", lookDown);
  on(lookZone, "pointermove", lookMove);
  on(lookZone, "pointerup pointercancel lostpointercapture", lookUp);
  on(stick, "pointerdown", joyDown);
  on(stick, "pointermove", joyMove);
  on(stick, "pointerup pointercancel lostpointercapture", joyUp);
  on(settingsButton, "click", function () {
    togglePanel();
  });
  on($("closePanel"), "click", function () {
    togglePanel(false);
  });
  on(backdrop, "click", function () {
    togglePanel(false);
  });
  Object.keys(sliders).forEach(function (name) {
    var s = sliders[name];
    on(s[0], "input", function () {
      config[name] = Number(s[0].value) / s[2];
      apply();
      save();
    });
  });
  document.querySelectorAll("[data-movement], [data-controls], [data-jump], [data-look]").forEach(function (b) {
    on(b, "click", function () {
      var d = b.dataset;
      releaseAll();
      if (d.movement) config.movement = d.movement;
      else if (d.controls) config.controls = d.controls;
      else if (d.jump) config.jumpKey = d.jump;
      else config.look = d.look === "on";
      apply();
      save();
    });
  });
  on($("resetControls"), "click", function () {
    releaseAll();
    config = defaults();
    save();
    apply();
  });
  on(document, "keydown", function (e) {
    if (e.key === "Escape" && panel.classList.contains("is-open")) {
      e.preventDefault();
      togglePanel(false);
    }
  });
  on(window, "blur pagehide", releaseAll);
  on(document, "visibilitychange", function () {
    if (document.hidden) releaseAll();
  });
  on(window, "resize", syncViewport);
  if (window.visualViewport) on(window.visualViewport, "resize", syncViewport);
  function parentDoc() {
    try {
      return window.parent !== window ? window.parent.document : null;
    } catch {
      return null;
    }
  }
  function syncExit() {
    var d = parentDoc();
    exitFullscreen.hidden = !(d && (d.fullscreenElement || d.webkitFullscreenElement || d.body.classList.contains("fullscreenfallbackactive")));
  }
  on(exitFullscreen, "click", function () {
    var d = parentDoc();
    var b = d && d.getElementById("fullscreen");
    if (b) b.click();
  });
  var pd = parentDoc();
  if (pd) {
    on(pd, "fullscreenchange webkitfullscreenchange", syncExit);
    new MutationObserver(syncExit).observe(pd.body, { attributes: true, attributeFilter: ["class"] });
  }
  syncExit();
  function decodeGame(code) {
    try {
      if (code.indexOf(".") > -1) code = code.slice(code.indexOf(".") + 1);
      code = code.split("").reverse().join("").replace(/-/g, "+").replace(/_/g, "/");
      var bytes = atob(code + "===".slice((code.length + 3) % 4));
      var out = "";
      for (var i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes.charCodeAt(i) ^ "truffled".charCodeAt(i % 8));
      return out;
    } catch {
      return "";
    }
  }
  function unityFix(win) {
    try {
      if (!win || win.__uf) return;
      win.__uf = 1;
      var fix = function (u) {
        try {
          if (u && u.compatibilityCheck)
            u.compatibilityCheck = function (g, ok, no) {
              if (u.SystemInfo && u.SystemInfo.hasWebGL === false) return no && no();
              ok();
            };
        } catch {}
        return u;
      };
      if (win.UnityLoader) fix(win.UnityLoader);
      else {
        var val;
        Object.defineProperty(win, "UnityLoader", {
          configurable: true,
          enumerable: true,
          get: function () {
            return val;
          },
          set: function (v) {
            val = fix(v);
          },
        });
      }
      var obs = new win.MutationObserver(function (muts) {
        muts.forEach(function (m) {
          Array.prototype.forEach.call(m.addedNodes, function (n) {
            if (n.nodeType !== 1 || n.tagName !== "DIV" || !/supported on mobiles|browser is not currently supported/i.test(n.textContent)) return;
            var b = n.querySelector("button");
            if (b) b.click();
          });
        });
      });
      obs.observe(win.document.documentElement || win.document, { childList: true, subtree: true });
      setTimeout(function () {
        obs.disconnect();
      }, 120000);
    } catch {}
  }
  function watchFrame() {
    var last = null;
    var stop = 0;
    var timer = setInterval(function () {
      try {
        var w = frame.contentWindow;
        var d = w && w.document;
        if (d && d !== last && d.URL !== "about:blank") {
          last = d;
          cursor.set = false;
          setMenu(isMenuUrl(d.URL));
          unityFix(w);
        }
      } catch {}
      if (stop && Date.now() > stop) clearInterval(timer);
    }, 4);
    on(frame, "load", function () {
      stop = Date.now() + 3000;
      try {
        setMenu(isMenuUrl(frame.contentWindow.location.href));
      } catch {}
    });
  }
  function gameUrl() {
    var q = new URLSearchParams(location.search);
    var raw = q.get("g") ? decodeGame(q.get("g")) : q.get("url") || "";
    try {
      var u = new URL(raw, location.href);
      return raw && /^https?:$/.test(u.protocol) ? u.href : "about:blank";
    } catch {
      return "about:blank";
    }
  }
  var startUrl = gameUrl();
  if (/\/games\/pikmin(?:\/|$)/i.test(startUrl)) applyPikmin();
  setMenu(isMenuUrl(startUrl));
  watchFrame();
  frame.src = startUrl;
  syncViewport();
  apply();
})();
