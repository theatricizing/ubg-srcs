(() => {
  if (window.__pad) return;
  try {
    if (window.parent !== window && window.parent.__pad) return;
  } catch {}
  window.__pad = true;
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = "/css/pad.css";
  document.head.appendChild(sheet);
  const kind = (id) =>
    /xbox|xinput|045e/i.test(id)
      ? "xbox"
      : /054c|playstation|dualsense|dualshock|wireless controller/i.test(id)
        ? "ps"
        : /057e|nintendo|pro controller|joy-con/i.test(id)
          ? "switch"
          : "other";
  const FACE = {
    xbox: ["a", "b", "x", "y", "lb", "rb", "lt", "rt", "view", "menu", "l3", "r3"],
    ps: ["cross", "circle", "square", "triangle", "l1", "r1", "l2", "r2", "share", "options", "l3", "r3"],
    switch: ["b", "a", "y", "x", "l", "r", "zl", "zr", "minus", "plus", "l3", "r3"],
    other: ["a", "b", "x", "y", "lb", "rb", "lt", "rt", "back", "start", "l3", "r3"],
  };
  const EXTRA = {
    xbox: ["share", "paddle 1", "paddle 2", "paddle 3", "paddle 4"],
    ps: ["touchpad"],
    switch: ["capture"],
    other: [],
  };
  const MOVE = ["up", "down", "left", "right", "stick up", "stick down", "stick left", "stick right"];
  const names = (gp) => {
    const type = kind(gp ? gp.id : "");
    const extra = [];
    for (let i = 17; gp && i < gp.buttons.length; i++) extra.push(EXTRA[type][i - 17] || `button ${i + 1}`);
    return [...FACE[type], ...MOVE, ...extra];
  };
  const DEFAULTS = {
    0: [" ", "Space", 32],
    1: ["Enter", "Enter", 13],
    9: ["Escape", "Escape", 27],
    11: ["MouseLeft", "MouseLeft", 0],
    12: ["ArrowUp", "ArrowUp", 38],
    13: ["ArrowDown", "ArrowDown", 40],
    14: ["ArrowLeft", "ArrowLeft", 37],
    15: ["ArrowRight", "ArrowRight", 39],
    16: ["w", "KeyW", 87],
    17: ["s", "KeyS", 83],
    18: ["a", "KeyA", 65],
    19: ["d", "KeyD", 68],
  };
  const LABELS = {
    " ": "space",
    Escape: "esc",
    Control: "ctrl",
    Backspace: "bksp",
    Delete: "del",
    CapsLock: "caps",
    PageUp: "pg up",
    PageDown: "pg dn",
    MouseLeft: "left click",
  };
  const STORE = "padBinds";
  const NAV =
    'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"]),[role="button"],.game,.game-link,.clickable';
  const TEXT =
    'input:not([type]),input[type="text"],input[type="search"],input[type="url"],input[type="email"],input[type="password"],input[type="number"],input[type="tel"],textarea';
  let pop = null;
  let card = null;
  let list = null;
  let cap = null;
  let open = false;
  let waiting = null;
  let cfg = null;
  let cfgKey = null;
  let prev = [];
  let homeWas = false;
  let cur = null;
  let dir = null;
  let next = 0;
  let backAt = 0;
  let last = 0;
  let raf = 0;
  let activePad = "";
  let returnFocus = null;
  let mouse = null;
  let mouseDown = null;
  let visual = null;
  let visualLoading = null;
  let calibration = null;
  let calibrationKey = null;
  let calibrationProfile = null;
  let statusText = null;
  const CALIBRATION_STORE = "padCalibration";
  const sent = new Map();
  const frame = () => document.getElementById("vf");
  const inGame = () => !!(frame() && window.__frameTarget);
  const pads = () =>
    [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected);
  const deviceKey = (gp) => `${gp.id}|${gp.axes.length}|${gp.buttons.length}`;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const rawAxes = (gp) => Array.from(gp.axes, (value) => Number.isFinite(value) ? clamp(value, -1, 1) : 0);
  const defaultCalibration = (gp) => ({
    center: gp.axes.map(() => 0),
    min: gp.axes.map(() => -1),
    max: gp.axes.map(() => 1),
    deadzone: 0.12,
  });
  const loadCalibration = (gp) => {
    const key = deviceKey(gp);
    if (key === calibrationKey && calibrationProfile) return calibrationProfile;
    let saved;
    try { saved = JSON.parse(localStorage.getItem(CALIBRATION_STORE) || "{}")[key]; } catch {}
    const count = gp.axes.length;
    const valid = saved && ["center", "min", "max"].every((name) =>
      Array.isArray(saved[name]) && saved[name].length === count &&
      saved[name].every((value) => Number.isFinite(value) && Math.abs(value) <= 1),
    ) && saved.center.every((value, i) => Math.abs(value) <= 0.35 &&
      saved.min[i] < value - 0.1 && saved.max[i] > value + 0.1) &&
      Number.isFinite(saved.deadzone) && saved.deadzone >= 0 && saved.deadzone <= 0.4;
    calibrationKey = key;
    calibrationProfile = valid ? saved : defaultCalibration(gp);
    return calibrationProfile;
  };
  const saveCalibration = (gp) => {
    try {
      const all = JSON.parse(localStorage.getItem(CALIBRATION_STORE) || "{}");
      all[deviceKey(gp)] = calibrationProfile;
      localStorage.setItem(CALIBRATION_STORE, JSON.stringify(all));
      return true;
    } catch { return false; }
  };
  const calibratedAxes = (gp) => {
    const profile = loadCalibration(gp);
    const axes = rawAxes(gp);
    for (let i = 0; i < Math.min(4, axes.length); i++) {
      const delta = axes[i] - profile.center[i];
      const range = delta < 0 ? profile.center[i] - profile.min[i] : profile.max[i] - profile.center[i];
      axes[i] = clamp(delta / range, -1, 1);
    }
    for (let i = 0; i < Math.min(4, axes.length); i += 2) {
      const length = Math.hypot(axes[i], axes[i + 1] || 0);
      const scale = length <= profile.deadzone ? 0 :
        (Math.min(1, length) - profile.deadzone) / (1 - profile.deadzone) / length;
      axes[i] *= scale;
      if (i + 1 < axes.length) axes[i + 1] *= scale;
    }
    return axes;
  };
  window.__padNativeState = (gp) => ({
    enabled: !open && !document.hidden,
    axes: gp.index === pads()[0]?.index ? calibratedAxes(gp) : null,
  });
  const status = (text) => {
    if (!pop || text === statusText) return;
    statusText = text;
    pop.querySelector(".pad-status").textContent = text;
  };
  const stopCalibration = (text = "") => {
    calibration = null;
    if (!pop) return;
    const gp = pads()[0];
    const button = pop.querySelector('[data-act="calibrate"]');
    button.textContent = "calibrate";
    button.disabled = !gp || gp.axes.length < 2;
    pop.querySelector('[data-act="reset-calibration"]').disabled = !gp || gp.axes.length < 2;
    pop.querySelector('[data-act="cancel-calibration"]').hidden = true;
    pop.querySelector(".pad-deadzone input").disabled = !gp || gp.axes.length < 2;
    pop.querySelector(".pad-bindings").inert = false;
    if (text) status(text);
  };
  const startCalibration = () => {
    const gp = pads()[0];
    if (!gp || gp.axes.length < 2) return;
    stopWait();
    release();
    resetMouse();
    const axes = rawAxes(gp);
    calibration = {
      key: deviceKey(gp), phase: "center", start: performance.now(), count: 0,
      sum: axes.map(() => 0), min: axes.map(() => Infinity), max: axes.map(() => -Infinity),
    };
    const button = pop.querySelector('[data-act="calibrate"]');
    button.textContent = "measuring…";
    button.disabled = true;
    pop.querySelector('[data-act="reset-calibration"]').disabled = true;
    pop.querySelector('[data-act="cancel-calibration"]').hidden = false;
    pop.querySelector(".pad-deadzone input").disabled = true;
    pop.querySelector(".pad-bindings").open = false;
    pop.querySelector(".pad-bindings").inert = true;
    status("let go of both sticks and keep them still for 2 seconds");
    wake();
  };
  const sampleCalibration = (gp, now) => {
    const job = calibration;
    if (!job) return;
    if (deviceKey(gp) !== job.key) return stopCalibration("controller changed; calibration cancelled");
    const axes = rawAxes(gp);
    const count = Math.min(4, axes.length);
    if (job.phase === "center") {
      if (now - job.start < 750) return;
      job.count++;
      for (let i = 0; i < count; i++) {
        job.sum[i] += axes[i];
        job.min[i] = Math.min(job.min[i], axes[i]);
        job.max[i] = Math.max(job.max[i], axes[i]);
      }
      if (now - job.start < 2750) return;
      if (job.count < 10 || axes.slice(0, count).some((_, i) =>
        Math.abs(job.sum[i] / job.count) > 0.35 || job.max[i] - job.min[i] > 0.06)) {
        return stopCalibration("sticks moved; leave them centered and try again");
      }
      job.center = axes.map((_, i) => i < count ? job.sum[i] / job.count : 0);
      const noise = Math.max(...job.max.slice(0, count).map((value, i) =>
        Math.max(Math.abs(value - job.center[i]), Math.abs(job.min[i] - job.center[i]))));
      job.deadzone = clamp(noise * 2 + 0.04, 0.04, 0.25);
      job.min = axes.map(() => -1);
      job.max = axes.map(() => 1);
      for (let i = 0; i < count; i++) job.min[i] = job.max[i] = job.center[i];
      job.phase = "range";
      pop.querySelector('[data-act="calibrate"]').textContent = "finish";
      status("rotate both sticks in full circles, then select finish");
    } else {
      for (let i = 0; i < count; i++) {
        job.min[i] = Math.min(job.min[i], axes[i]);
        job.max[i] = Math.max(job.max[i], axes[i]);
      }
      job.ready = axes.slice(0, count).every((_, i) =>
        job.center[i] - job.min[i] >= 0.6 && job.max[i] - job.center[i] >= 0.6);
      pop.querySelector('[data-act="calibrate"]').disabled = !job.ready;
      if (job.ready) status("full range measured; select finish to save");
    }
  };
  const finishCalibration = () => {
    const gp = pads()[0];
    if (!gp || !calibration?.ready || deviceKey(gp) !== calibration.key) return;
    calibrationProfile = {
      center: calibration.center, min: calibration.min, max: calibration.max,
      deadzone: calibration.deadzone,
    };
    calibrationKey = deviceKey(gp);
    const saved = saveCalibration(gp);
    stopCalibration(saved ? "calibration saved for this controller" : "calibrated for this session; browser storage is unavailable");
    syncCalibration(gp);
  };
  const syncCalibration = (gp) => {
    const value = Math.round(loadCalibration(gp).deadzone * 100);
    pop.querySelector(".pad-deadzone input").value = value;
    pop.querySelector(".pad-deadzone output").textContent = `${value}%`;
  };
  const updateVisual = (gp) => {
    const axes = calibration ? rawAxes(gp) : calibratedAxes(gp);
    const number = (value) => (Math.abs(value || 0) < 0.005 ? 0 : value).toFixed(2);
    const values = pop.querySelectorAll(".pad-axes output");
    values[0].textContent = `x ${number(axes[0])}  y ${number(axes[1])}`;
    values[1].textContent = axes.length >= 4 ? `x ${number(axes[2])}  y ${number(axes[3])}` : "unavailable";
    if (visual) visual.update({ id: gp.id, buttons: gp.buttons, axes });
  };
  const ensureVisual = () => {
    if (visual) return;
    if (!visualLoading) {
      visualLoading = new Promise((resolve, reject) => {
        if (window.GamepadHelper) return resolve();
        const script = document.createElement("script");
        script.src = "/js/vendor/gamepad-helper.min.js";
        script.onload = resolve;
        script.onerror = () => { script.remove(); reject(new Error("controller preview unavailable")); };
        document.head.appendChild(script);
      });
    }
    visualLoading.then(() => {
      if (visual || !open) return;
      const gp = pads()[0];
      if (!gp) return;
      const helper = new window.GamepadHelper();
      const detect = helper.detectControllerType.bind(helper);
      helper.detectControllerType = (id) => {
        const type = detect(id);
        return type === helper.CONTROLLER_TYPES.STANDARD ? helper.CONTROLLER_TYPES.XBOX : type;
      };
      const text = getComputedStyle(card).color.match(/[\d.]+/g) || [255, 255, 255];
      visual = helper.createVisualizer(pop.querySelector(".pad-visual"), {
        assetBasePath: "/png/gamepads/",
        colorScheme: (Number(text[0]) + Number(text[1]) + Number(text[2])) / 3 > 128 ? "White" : "Black",
      });
      updateVisual(gp);
    }).catch(() => {
      visualLoading = null;
      if (pop) pop.querySelector(".pad-visual").textContent = "controller preview unavailable; reopen to retry";
    });
  };
  const nice = (id) =>
    String(id || "")
      .replace(/\(.*?\)/g, "")
      .replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase() || "controller";
  const gameKey = () => {
    if (!window.__frameTarget) return "";
    try {
      return new URL(window.__frameTarget, location.href).pathname.replace(/index\.html?$/, "");
    } catch {
      return String(window.__frameTarget);
    }
  };
  const gameName = () => {
    const parts = gameKey().split("/").filter(Boolean);
    let name = parts[1] || parts[0] || "this game";
    try {
      name = decodeURIComponent(name);
    } catch {}
    return name.replace(/\.html?$/, "").replace(/[-_]+/g, " ").toLowerCase();
  };
  const readAll = () => {
    try {
      return JSON.parse(localStorage.getItem(STORE)) || {};
    } catch {
      return {};
    }
  };
  const load = () => {
    const key = gameKey();
    if (cfg && cfgKey === key) return cfg;
    const saved = readAll()[key];
    cfgKey = key;
    cfg = { map: { 11: DEFAULTS[11], ...(saved && saved.map ? saved.map : DEFAULTS) } };
    return cfg;
  };
  const save = () => {
    const all = readAll();
    all[cfgKey] = cfg;
    try {
      localStorage.setItem(STORE, JSON.stringify(all));
    } catch {}
  };
  const label = (k) => (k ? (LABELS[k[0]] || k[0].replace(/^Arrow/, "")).toLowerCase() : "");
  const read = (gp, axes = calibratedAxes(gp)) => {
    const out = [];
    for (let i = 0; i < 16; i++) {
      const b = gp.buttons[i];
      out[i] = !!b && (b.pressed || b.value > 0.5);
    }
    const x = axes[0] || 0;
    const y = axes[1] || 0;
    out.push(y < -0.5, y > 0.5, x < -0.5, x > 0.5);
    for (let i = 17; i < gp.buttons.length; i++) out.push(!!gp.buttons[i].pressed);
    return out;
  };
  const keyEvent = (view, type, k) => {
    const ev = new view.KeyboardEvent(type, {
      key: k[0],
      code: k[1],
      bubbles: true,
      cancelable: true,
      composed: true,
    });
    Object.defineProperty(ev, "keyCode", { get: () => k[2] });
    Object.defineProperty(ev, "which", { get: () => k[2] });
    return ev;
  };
  const sink = () => {
    try {
      let doc = frame().contentDocument;
      while (doc) {
        const el = doc.activeElement;
        if (el && el.tagName === "IFRAME" && el.contentDocument) {
          doc = el.contentDocument;
          continue;
        }
        return el && el !== doc.documentElement ? el : doc.body || doc;
      }
    } catch {}
    return null;
  };
  const nativeGamepad = () => {
    const el = sink();
    return (el?.ownerDocument || el)?.documentElement?.dataset.gamepad === "native";
  };
  const fire = (k, type) => {
    if (k && k[1] === "MouseLeft") return clickMouse(type === "keydown");
    const el = sink();
    if (!el || !k) return;
    el.dispatchEvent(keyEvent((el.ownerDocument || el).defaultView, type, k));
  };
  const release = () => {
    sent.forEach((k) => k[1] === "MouseLeft" ? clickMouse(false, false) : fire(k, "keyup"));
    sent.clear();
    if (mouseDown) clickMouse(false, false);
  };
  const mouseTarget = () => {
    if (!inGame()) return null;
    try {
      let doc = frame().contentDocument;
      while (doc) {
        const active = doc.activeElement;
        const canvas = [...doc.querySelectorAll("canvas")].find(shown);
        const child = active && active.tagName === "IFRAME" && shown(active)
          ? active : !canvas && [...doc.querySelectorAll("iframe")].find(shown);
        if (child && child.contentDocument) {
          doc = child.contentDocument;
          continue;
        }
        const locked = doc.pointerLockElement;
        const el = locked || canvas || doc.body;
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        if (!mouse || mouse.doc !== doc || mouse.el !== el) {
          mouse = { doc, el, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        }
        mouse.rect = rect;
        mouse.locked = !!locked;
        return mouse;
      }
    } catch {}
    return null;
  };
  const mouseEvent = (target, type, dx = 0, dy = 0) => {
    const view = target.doc.defaultView;
    const pointer = type.startsWith("pointer");
    if (pointer && !view.PointerEvent) return true;
    const Event = pointer ? view.PointerEvent : view.MouseEvent;
    const event = new Event(type, {
      bubbles: true,
      cancelable: true,
      view,
      clientX: target.x,
      clientY: target.y,
      button: pointer && type === "pointermove" ? -1 : 0,
      buttons: mouseDown ? 1 : 0,
      movementX: dx,
      movementY: dy,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
    });
    Object.defineProperty(event, "movementX", { value: dx });
    Object.defineProperty(event, "movementY", { value: dy });
    return target.el.dispatchEvent(event);
  };
  const resetMouse = () => {
    if (mouseDown) clickMouse(false, false);
    mouse = null;
  };
  const look = (gp, dt, axes = calibratedAxes(gp)) => {
    const x = axes[2] || 0;
    const y = axes[3] || 0;
    const length = Math.hypot(x, y);
    if (length <= 0) return;
    const target = mouseTarget();
    if (!target) return;
    const speed = Math.min(1, length) * dt * 0.6;
    const dx = x / length * speed;
    const dy = y / length * speed;
    if (!target.locked) {
      const r = target.rect;
      target.x = Math.max(r.left, Math.min(r.right - 1, target.x + dx));
      target.y = Math.max(r.top, Math.min(r.bottom - 1, target.y + dy));
    }
    mouseEvent(target, "pointermove", dx, dy);
    mouseEvent(target, "mousemove", dx, dy);
  };
  const clickMouse = (down, activate = true) => {
    if (down) {
      if (mouseDown || open) return;
      const target = mouseTarget();
      if (!target) return;
      mouseDown = { ...target };
      if (mouseEvent(target, "pointerdown") && mouseEvent(target, "mousedown")) {
        target.el.focus({ preventScroll: true });
      }
    } else if (mouseDown) {
      const start = mouseDown;
      const target = mouse && mouse.doc === start.doc ? { ...mouse, el: start.el } : start;
      mouseDown = null;
      mouseEvent(target, "pointerup");
      mouseEvent(target, "mouseup");
      if (activate) mouseEvent(target, "click");
    }
  };
  const scope = () => (open ? card : document.querySelector("dialog[open]") || document);
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      return false;
    return getComputedStyle(el).pointerEvents !== "none";
  };
  const targets = () =>
    [...scope().querySelectorAll(NAV)].filter(
      (el) =>
        !el.disabled &&
        !el.closest('[inert],[aria-hidden="true"]') &&
        !(el.parentElement && el.parentElement.closest("a[href],button,.game,.game-link")) &&
        shown(el),
    );
  const live = () => cur && cur.isConnected && scope().contains(cur) && shown(cur);
  const scroller = (el) => {
    for (let n = el && el.parentElement; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (/auto|scroll/.test(s.overflowY + s.overflowX) && n.scrollHeight > n.clientHeight + 1)
        return n;
    }
    return document.scrollingElement || document.documentElement;
  };
  const mark = (el) => {
    if (cur) cur.classList.remove("pad-at");
    cur = el;
    if (!el) return;
    el.classList.add("pad-at");
    if (!el.matches(TEXT)) el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  };
  const first = (all) => {
    const seen = all.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    });
    const pool = seen.length ? seen : all;
    const pos = (el) => {
      const r = el.getBoundingClientRect();
      return Math.round(r.top / 8) * 100000 + r.left;
    };
    return pool.sort((a, b) => pos(a) - pos(b))[0] || null;
  };
  const move = (to) => {
    resetMouse();
    const all = targets();
    if (!live()) return mark(first(all));
    cur.classList.add("pad-at");
    const flat = to === "left" || to === "right";
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2;
    const ay = a.top + a.height / 2;
    let best = null;
    let score = Infinity;
    all.forEach((el) => {
      if (el === cur) return;
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const ahead = to === "right" ? x - ax : to === "left" ? ax - x : to === "down" ? y - ay : ay - y;
      if (ahead <= 1) return;
      const gap = flat
        ? to === "right"
          ? r.left - a.right
          : a.left - r.right
        : to === "down"
          ? r.top - a.bottom
          : a.top - r.bottom;
      const off = flat
        ? Math.max(r.top, a.top) - Math.min(r.bottom, a.bottom)
        : Math.max(r.left, a.left) - Math.min(r.right, a.right);
      const s = Math.max(0, gap) + Math.max(0, off) * 4 + Math.abs(flat ? y - ay : x - ax) * 0.05;
      if (s < score) {
        score = s;
        best = el;
      }
    });
    if (best) return mark(best);
    if (!flat) scroller(cur).scrollBy({ top: (to === "down" ? 1 : -1) * innerHeight * 0.5, behavior: "instant" });
  };
  const press = () => {
    if (!live()) return move("down");
    if (cur.matches(TEXT)) return cur.focus();
    if (cur.tagName === "SELECT") {
      cur.focus();
      try {
        cur.showPicker();
      } catch {}
      return;
    }
    cur.click();
  };
  const back = () => {
    if (waiting) return stopWait();
    if (open) return hide();
    const active = document.activeElement;
    if (active && active.matches(TEXT + ",select")) return active.blur();
    const target = active || document.body;
    if (!target.dispatchEvent(keyEvent(window, "keydown", ["Escape", "Escape", 27]))) return;
    if (history.length > 1) history.back();
  };
  const paint = () => {
    const c = load();
    [...list.children].forEach((row) => {
      const k = c.map[row.dataset.id];
      row.lastChild.textContent = waiting === row ? "press a key" : label(k) || "—";
      row.classList.toggle("is-none", !k);
    });
    pop.querySelector(".pad-game").textContent = gameName();
  };
  const wait = (row) => {
    stopWait();
    waiting = row;
    resetMouse();
    row.classList.add("is-wait");
    paint();
    cap.value = "";
    cap.focus({ preventScroll: true });
  };
  const stopWait = () => {
    if (!waiting) return;
    waiting.classList.remove("is-wait");
    waiting = null;
    if (document.activeElement === cap) cap.blur();
    paint();
  };
  const bind = (k) => {
    if (!waiting) return;
    cfg.map[waiting.dataset.id] = k;
    save();
    stopWait();
  };
  const setOn = (gp) => {
    if (!card) return;
    if (gp) {
      pop.querySelector(".pad-name").textContent = nice(gp.id);
      rows(gp);
      paint();
      syncCalibration(gp);
      pop.querySelector('[data-act="calibrate"]').disabled = gp.axes.length < 2;
      pop.querySelector('[data-act="reset-calibration"]').disabled = gp.axes.length < 2;
      pop.querySelector(".pad-deadzone input").disabled = gp.axes.length < 2;
      if (open) ensureVisual();
    } else {
      stopCalibration("controller disconnected");
      if (visual) { visual.destroy(); visual = null; }
    }
    card.classList.toggle("is-on", !!gp);
  };
  const rows = (gp) => {
    const all = names(gp);
    if (list.dataset.names === all.join("|")) return;
    stopWait();
    list.dataset.names = all.join("|");
    list.innerHTML = all
      .map((name, i) => `<button type="button" class="pad-row" data-id="${i}"><span>${name}</span><kbd></kbd></button>`)
      .join("");
  };
  const build = () => {
    pop = document.createElement("div");
    pop.className = "pad-pop";
    pop.hidden = true;
    pop.innerHTML =
      '<div class="pad-card" role="dialog" aria-modal="true" aria-label="controller settings" tabindex="-1">' +
      '<button type="button" class="pad-close" data-act="close" aria-label="close controller settings">&times;</button>' +
      '<div class="pad-wait"><b>connect a controller</b><span>plug it in or pair it, then press any button</span></div>' +
      '<div class="pad-main"><div class="pad-info"><b class="pad-name"></b><span class="pad-game"></span></div>' +
      '<div class="pad-visual" aria-label="live controller inputs">loading controller preview…</div>' +
      '<div class="pad-axes"><span>left stick<output aria-label="left stick position">x 0.00 y 0.00</output></span>' +
      '<span>right stick<output aria-label="right stick position">x 0.00 y 0.00</output></span></div>' +
      '<div class="pad-calibration"><div class="pad-calibration-actions">' +
      '<button type="button" data-act="calibrate">calibrate</button>' +
      '<button type="button" data-act="reset-calibration" aria-label="reset calibration">reset</button>' +
      '<button type="button" data-act="cancel-calibration" hidden>cancel</button>' +
      '<label class="pad-deadzone">deadzone <input type="range" min="0" max="40" value="12" aria-label="stick deadzone" /><output>12%</output></label></div>' +
      '<span class="pad-status" role="status" aria-live="polite">calibration applies to controls on this site</span></div>' +
      '<details class="pad-bindings"><summary>button mappings</summary><div class="pad-list"></div>' +
      '<div class="pad-foot"><span>select a button to change its key</span>' +
      '<button type="button" class="pad-act" data-act="reset">reset mappings</button></div></details></div>' +
      '<input class="pad-cap" tabindex="-1" aria-label="button binding" autocomplete="off" autocapitalize="off" spellcheck="false" /></div>';
    card = pop.querySelector(".pad-card");
    list = pop.querySelector(".pad-list");
    cap = pop.querySelector(".pad-cap");
    rows(null);
    pop.addEventListener("click", (e) => {
      if (e.target === pop) return hide();
      if (e.target.closest('[data-act="close"]')) return hide();
      if (e.target.closest('[data-act="calibrate"]')) return calibration ? finishCalibration() : startCalibration();
      if (e.target.closest('[data-act="cancel-calibration"]')) return stopCalibration("calibration cancelled");
      if (e.target.closest('[data-act="reset-calibration"]')) {
        const gp = pads()[0];
        if (!gp || calibration) return;
        calibrationKey = deviceKey(gp);
        calibrationProfile = defaultCalibration(gp);
        const saved = saveCalibration(gp);
        syncCalibration(gp);
        status(saved ? "calibration reset" : "calibration reset for this session; browser storage is unavailable");
        return;
      }
      const row = e.target.closest(".pad-row");
      if (row) return wait(row);
      if (!e.target.closest('[data-act="reset"]')) return;
      stopWait();
      load().map = { ...DEFAULTS };
      save();
      paint();
    });
    pop.querySelector(".pad-deadzone input").addEventListener("input", (e) => {
      const gp = pads()[0];
      if (!gp || calibration) return;
      loadCalibration(gp).deadzone = Number(e.target.value) / 100;
      const saved = saveCalibration(gp);
      syncCalibration(gp);
      if (!saved) status("deadzone changed for this session; browser storage is unavailable");
    });
    cap.addEventListener("keydown", (e) => {
      if (!waiting || e.key === "Unidentified" || e.keyCode === 229) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") return stopWait();
      if (e.key === "Backspace" || e.key === "Delete") return bind(null);
      bind([e.key.length === 1 ? e.key.toLowerCase() : e.key, e.code, e.keyCode]);
    });
    cap.addEventListener("input", () => {
      const ch = cap.value.slice(-1);
      cap.value = "";
      if (!ch) return;
      const up = ch.toUpperCase();
      const code = /[a-z]/i.test(ch) ? "Key" + up : /\d/.test(ch) ? "Digit" + ch : ch === " " ? "Space" : "";
      bind([ch.toLowerCase(), code, up.charCodeAt(0)]);
    });
    cap.addEventListener("blur", () => {
      setTimeout(() => {
        if (document.activeElement !== cap) stopWait();
      });
    });
  };
  const show = () => {
    if (open) return;
    if (!pop) build();
    returnFocus = document.activeElement;
    release();
    resetMouse();
    load();
    (document.fullscreenElement || document.body).appendChild(pop);
    const gp = pads()[0];
    setOn(gp);
    paint();
    pop.hidden = false;
    open = true;
    if (gp) { ensureVisual(); updateVisual(gp); }
    card.focus({ preventScroll: true });
    document.getElementById("view-pad")?.setAttribute("aria-expanded", "true");
    if (gp) wake();
  };
  const hide = () => {
    if (!open) return;
    stopWait();
    stopCalibration();
    open = false;
    release();
    resetMouse();
    mark(null);
    pop.hidden = true;
    document.getElementById("view-pad")?.setAttribute("aria-expanded", "false");
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
  };
  const ui = (s, now) => {
    const d = s[12] || s[16] ? "up" : s[13] || s[17] ? "down" : s[14] || s[18] ? "left" : s[15] || s[19] ? "right" : null;
    if (d !== dir) {
      dir = d;
      next = now + 360;
      if (d) move(d);
    } else if (d && now >= next) {
      next = now + 110;
      move(d);
    }
    if (s[0] && !prev[0]) press();
    if (s[1] && !prev[1]) back();
  };
  const game = (s, now) => {
    const c = load();
    if (s[8] && !prev[8]) backAt = now;
    if (!s[8]) backAt = 0;
    if (backAt && now - backAt > 500) {
      backAt = 0;
      return show();
    }
    const held = new Map();
    s.forEach((on, id) => {
      const k = c.map[id];
      if (on && k) held.set(k[1] || k[0], k);
    });
    sent.forEach((k, code) => {
      if (held.has(code)) return;
      fire(k, "keyup");
      sent.delete(code);
    });
    held.forEach((k, code) => {
      if (sent.has(code)) return;
      sent.set(code, k);
      fire(k, "keydown");
    });
  };
  const tick = (now) => {
    raf = 0;
    if (document.hidden) return;
    const gp = pads()[0];
    if (!gp) {
      prev = [];
      homeWas = false;
      activePad = "";
      dir = null;
      backAt = 0;
      release();
      resetMouse();
      if (open) setOn(null);
      return;
    }
    const id = `${gp.index}:${gp.id}`;
    if (activePad !== id) {
      release();
      resetMouse();
      prev = [];
      homeWas = false;
      dir = null;
      backAt = 0;
      activePad = id;
      if (open) setOn(gp);
    }
    raf = requestAnimationFrame(tick);
    const dt = Math.min(64, now - (last || now));
    last = now;
    const axes = calibratedAxes(gp);
    const s = read(gp, axes);
    const home = !!(gp.buttons[16] && gp.buttons[16].pressed);
    if (open && !card.classList.contains("is-on")) setOn(gp);
    if (open) {
      sampleCalibration(gp, now);
      updateVisual(gp);
    }
    if (calibration) { prev = s; homeWas = home; return; }
    if (home && !homeWas && inGame()) open ? hide() : show();
    else if (open || !inGame()) ui(s, now);
    else if (nativeGamepad()) {
      release();
      resetMouse();
    } else {
      look(gp, dt, axes);
      game(s, now);
    }
    if (open) [...list.children].forEach((row) => row.classList.toggle("is-hit", !!s[row.dataset.id]));
    prev = s;
    homeWas = home;
  };
  const wake = () => {
    if (raf) return;
    last = 0;
    raf = requestAnimationFrame(tick);
  };
  addEventListener("gamepadconnected", (e) => {
    if (open) setOn(e.gamepad);
    wake();
  });
  addEventListener("gamepaddisconnected", () => {
    const gp = pads()[0];
    if (open) setOn(gp || null);
    if (!gp) release();
  });
  document.addEventListener("keydown", (e) => {
    if (!open) return;
    if (!waiting && e.key === "Escape") {
      e.preventDefault();
      hide();
    } else if (e.key === "Tab") {
      const all = targets();
      if (!all.length) return;
      const index = all.indexOf(document.activeElement);
      const next = index < 0 ? all[e.shiftKey ? all.length - 1 : 0] : all[(index + (e.shiftKey ? all.length - 1 : 1)) % all.length];
      e.preventDefault();
      next.focus({ preventScroll: true });
    }
  });
  document.addEventListener("pointermove", (e) => {
    if (!e.isTrusted) return;
    if (cur) cur.classList.remove("pad-at");
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return wake();
    if (calibration) stopCalibration("calibration cancelled; keep this tab visible and try again");
    cancelAnimationFrame(raf);
    raf = 0;
    release();
    resetMouse();
    prev = [];
    homeWas = false;
  });
  addEventListener("pagehide", () => {
    release();
    resetMouse();
  });
  const hook = () => {
    const btn = document.getElementById("view-pad");
    if (btn) {
      btn.setAttribute("aria-haspopup", "dialog");
      btn.setAttribute("aria-expanded", "false");
      btn.addEventListener("click", () => (open ? hide() : show()));
    }
    if (pads().length) wake();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook, { once: true });
  else hook();
})();
