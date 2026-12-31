(function () {
  var themeState = {
    key: "siteTheme",
    legacyKey: "truffledTheme",
    unlockedPrefix: "siteUnlocked:",
    legacyUnlockedPrefix: "truffledUnlocked:",
    channel: "site-theme",
  };
  const themeChannel =
    typeof BroadcastChannel === "function" ? new BroadcastChannel(themeState.channel) : null;
  const defaultCursors = {
    cursor: { url: "/cursors/truf/normal.cur", hotspot: [0, 0] },
    linkCursor: { url: "/cursors/truf/link.cur", hotspot: [0, 0] },
    textCursor: { url: "/cursors/truf/text.cur", hotspot: [0, 0] },
  };
  const statusCursors = {
    busy: { url: "/cursors/truf/busy-01.cur", hotspot: [0, 0] },
    working: { url: "/cursors/truf/working-01.cur", hotspot: [0, 0] },
  };
  const themes = {
    default: {
      name: "default",
    },
    old: {
      name: "old",
      bg: "#000000",
      bgAlt: "#1a1a1a",
      surface: "#333333",
      surface2: "#444444",
      border: "#555555",
      text: "#ffffff",
      muted: "#b3b3b3",
      accent: "#888888",
      highlight: "#555555",
      radius: "5px",
    },
    green: {
      name: "green",
      bg: "#06170b",
      bgAlt: "#031008",
      surface: "#0b2412",
      surface2: "#10381b",
      border: "#1d6b35",
      text: "#f0fff4",
      muted: "#a9cdb2",
      accent: "#22c55e",
      highlight: "#15803d",
      cursor: { url: "/cursors/tinted/green/cursor.cur", hotspot: [0, 0] },
      linkCursor: { url: "/cursors/tinted/green/link.cur", hotspot: [0, 0] },
      textCursor: { url: "/cursors/tinted/green/text.cur", hotspot: [0, 0] },
    },
    gray: {
      name: "gray",
      bg: "#1a1a1a",
      bgAlt: "#181818",
      surface: "#1f1f1f",
      surface2: "#202020",
      border: "#4d4d4d",
      text: "#f2f5f7",
      muted: "#aab3bb",
      accent: "rgb(104, 104, 104)",
      highlight: "rgb(75, 75, 75)",
      cursor: { url: "/cursors/tinted/gray/cursor.cur", hotspot: [0, 0] },
      linkCursor: { url: "/cursors/tinted/gray/link.cur", hotspot: [0, 0] },
      textCursor: { url: "/cursors/tinted/gray/text.cur", hotspot: [0, 0] },
    },
    blue: {
      name: "blue",
      bg: "#112e4d",
      bgAlt: "#081a2e",
      surface: "#194268",
      surface2: "#2b7ec7",
      border: "#2574af",
      text: "#f0f8ff",
      muted: "#a8bfd3",
      accent: "#38bdf8",
      highlight: "#0580c2",
      cursor: { url: "/cursors/tinted/blue/cursor.cur", hotspot: [0, 0] },
      linkCursor: { url: "/cursors/tinted/blue/link.cur", hotspot: [0, 0] },
      textCursor: { url: "/cursors/tinted/blue/text.cur", hotspot: [0, 0] },
    },
    go: {
      name: "go",
      bg: "#0c424e",
      bgAlt: "#09343f",
      surface: "#145f6e",
      surface2: "#166c7e",
      border: "#2fd2eb",
      text: "#effdff",
      muted: "#ace4ea",
      accent: "#00c8e8",
      highlight: "#0099b8",
    },
    purple: {
      name: "purple",
      bg: "#160a24",
      bgAlt: "#0f0718",
      surface: "#241336",
      surface2: "#32194c",
      border: "#6d3aa0",
      text: "#faf5ff",
      muted: "#cdb7df",
      accent: "#a855f7",
      highlight: "#7e22ce",
      cursor: { url: "/cursors/tinted/purple/cursor.cur", hotspot: [0, 0] },
      linkCursor: { url: "/cursors/tinted/purple/link.cur", hotspot: [0, 0] },
      textCursor: { url: "/cursors/tinted/purple/text.cur", hotspot: [0, 0] },
    },
    catppuccin: {
      name: "catppuccin",
      bg: "#1e1e2e",
      bgAlt: "#181825",
      surface: "#313244",
      surface2: "#45475a",
      border: "#585b70",
      text: "#cdd6f4",
      muted: "#a6adc8",
      accent: "#cba6f7",
      highlight: "#b4befe",
      cursor: { url: "/cursors/tinted/purple/cursor.cur", hotspot: [0, 0] },
      linkCursor: { url: "/cursors/tinted/purple/link.cur", hotspot: [0, 0] },
      textCursor: { url: "/cursors/tinted/purple/text.cur", hotspot: [0, 0] },
    },
    "cruety-squad": {
      name: "cruety squad",
      bg: "#151008",
      bgAlt: "#0f0c06",
      surface: "#221a0e",
      surface2: "#0e6614",
      border: "#0c8218",
      text: "#f8fbff",
      muted: "#b8b7b3",
      accent: "#0a9b1b",
      highlight: "#087915",
      image: "/cursors/cruety-squad/bg.webp",
      cursor: { url: "/cursors/cruety-squad/cursor.cur", hotspot: [4, 6] },
      linkCursor: { url: "/cursors/cruety-squad/link.cur", hotspot: [10, 12] },
      textCursor: { url: "/cursors/cruety-squad/text.cur", hotspot: [4, 6] },
    },
    "cut-the-rope": {
      name: "cut the rope",
      bg: "#c6a16b",
      bgAlt: "#6b482b",
      surface: "#8b633b",
      surface2: "#d8b17a",
      border: "#c18a4f",
      text: "#f8fbff",
      muted: "#f7ead4",
      accent: "#7fbf2a",
      highlight: "#4f7e1c",
      image: "/cursors/cut-the-rope/bg.webp",
      cursor: { url: "/cursors/cut-the-rope/cursor.cur", hotspot: [0, 0] },
      linkCursor: { url: "/cursors/cut-the-rope/link.cur", hotspot: [0, 0] },
      textCursor: { url: "/cursors/cut-the-rope/text.cur", hotspot: [0, 0] },
    },
    "frutiger-aero": {
      name: "frutiger aero",
      bg: "#8bd8ff",
      bgAlt: "#d7f8ff",
      surface: "#f7ffff",
      surface2: "#b8f25b",
      border: "#24a8e8",
      text: "#06386a",
      muted: "#2c718d",
      accent: "#08a8ee",
      highlight: "#6bd91f",
      image: "/cursors/frutiger-aero/bg.webp",
      cursor: { url: "/cursors/frutiger-aero/cursor.cur", hotspot: [0, 0] },
      linkCursor: { url: "/cursors/frutiger-aero/link.cur", hotspot: [5, 0] },
      textCursor: { url: "/cursors/frutiger-aero/text.cur", hotspot: [0, 0] },
    },
    hands: {
      name: "hands",
      bg: "#44403d",
      bgAlt: "#302d2c",
      surface: "#6d6662",
      surface2: "#6c3926",
      border: "#79371f",
      text: "#f8fbff",
      muted: "#f0f1f3",
      accent: "#853619",
      highlight: "#672a13",
      image: "/cursors/hands/bg.webp",
      cursor: { url: "/cursors/hands/cursor.cur", hotspot: [0, 0] },
      linkCursor: { url: "/cursors/hands/link.cur", hotspot: [10, 0] },
      textCursor: { url: "/cursors/hands/text.cur", hotspot: [0, 0] },
    },
    linux: {
      name: "linux",
      bg: "#3c2a25",
      bgAlt: "#2b1e1b",
      surface: "#61443c",
      surface2: "#693d51",
      border: "#78435f",
      text: "#f8fbff",
      muted: "#e8d7d5",
      accent: "#85496c",
      highlight: "#673954",
      image: "/cursors/linux/bg.webp",
      cursor: { url: "/cursors/linux/cursor.cur", hotspot: [5, 0] },
      linkCursor: { url: "/cursors/linux/link.cur", hotspot: [12, 8] },
      textCursor: { url: "/cursors/linux/text.cur", hotspot: [5, 0] },
    },
    portal: {
      name: "portal",
      bg: "#0b0d0f",
      bgAlt: "#08090b",
      surface: "#121518",
      surface2: "#314d58",
      border: "#3e626f",
      text: "#f8fbff",
      muted: "#acb4ba",
      accent: "#497485",
      highlight: "#395b67",
      image: "/cursors/portal/bg.webp",
      cursor: { url: "/cursors/portal/cursor.cur", hotspot: [3, 0] },
      linkCursor: { url: "/cursors/portal/link.cur", hotspot: [3, 0] },
      textCursor: { url: "/cursors/portal/text.cur", hotspot: [3, 0] },
    },
    wii: {
      name: "wii",
      bg: "#f7f7f5",
      bgAlt: "#d7d7d7",
      surface: "#ffffff",
      surface2: "#e6f8ff",
      border: "#1aa4d1",
      text: "#151515",
      muted: "#5f6467",
      accent: "#159ccd",
      highlight: "#0e80ac",
      image: "/cursors/wii/bg.webp",
      cursor: { url: "/cursors/wii/cursor.cur", hotspot: [8, 2] },
      linkCursor: { url: "/cursors/wii/link.cur", hotspot: [11, 10] },
      textCursor: { url: "/cursors/wii/text.cur", hotspot: [8, 2] },
    },
    cat: {
      name: "blue collar cat",
      bg: "#cfe7f2",
      bgAlt: "#a9d3ea",
      surface: "#fff6dc",
      surface2: "#f4d56e",
      border: "#b0679a",
      text: "#3a2416",
      muted: "#7a5a45",
      accent: "#d9708f",
      highlight: "#8fb6ee",
      image: "/cursors/cat/bg.webp",
      cursor: { url: "/cursors/cat/cursor.cur", hotspot: [3, 1] },
      linkCursor: { url: "/cursors/cat/cursor.cur", hotspot: [3, 1] },
      textCursor: { url: "/cursors/cat/cursor.cur", hotspot: [3, 1] },
      busy: { url: "/cursors/cat/cursor.cur", hotspot: [3, 1] },
      working: { url: "/cursors/cat/cursor.cur", hotspot: [3, 1] },
    },
    leo: {
      name: "leo",
      hidden: true,
      bg: "#2b2826",
      bgAlt: "#1f1c1b",
      surface: "#3d3835",
      surface2: "#57514c",
      border: "#7a726b",
      text: "#f5f0ec",
      muted: "#c8beb6",
      accent: "#d99a94",
      highlight: "#9a8fd8",
      image: "/cursors/leo/bg.webp",
      effects: "/js/leo.js",
      cursor: { url: "/cursors/leo/cursor.cur", hotspot: [3, 1] },
      linkCursor: { url: "/cursors/leo/cursor.cur", hotspot: [3, 1] },
    },
    mexi: {
      name: "mexi math",
      bg: "#030436",
      bgAlt: "#070a21",
      surface: "#0a0a5c",
      surface2: "#1d1d95",
      border: "#4a4c8f",
      text: "#ffffff",
      muted: "#b9bbd9",
      accent: "#8f95e8",
      highlight: "#1d1d95",
      radius: "15px",
      effects: "/js/ta.js",
    },
    lucide: {
      name: "lucide",
      bg: "#000000",
      bgAlt: "#0b0b0e",
      surface: "#101014",
      surface2: "#17171c",
      border: "#26262c",
      text: "#f5f6f8",
      muted: "#9a9aa2",
      accent: "#3a3a42",
      highlight: "#2a2a31",
      radius: "6px",
      effects: "/js/ta.js",
    },
    stelight: {
      name: "stelight",
      bg: "#1e1e2e",
      bgAlt: "#181825",
      surface: "#181825",
      surface2: "#313244",
      border: "#45475a",
      text: "#cdd6f4",
      muted: "#a6adc8",
      accent: "#cba6f7",
      highlight: "#b4befe",
      radius: "6px",
    },
    verity: {
      name: "verity",
      bg: "#171204",
      bgAlt: "#0e0b02",
      surface: "#211a06",
      surface2: "#2e2408",
      border: "#a07c00",
      text: "#fefce8",
      muted: "#cbb96a",
      accent: "#facc15",
      highlight: "#a16207",
      image: "/cursors/verity/bg.webp",
      cursor: { url: "/cursors/verity/smiley-regular.cur", hotspot: [0, 0] },
      linkCursor: { url: "/cursors/verity/smiley-link.cur", hotspot: [0, 0] },
      textCursor: { url: "/cursors/verity/smiley-text.cur", hotspot: [0, 0] },
      busy: { url: "/cursors/verity/smiley-busy.cur", hotspot: [0, 0] },
      working: { url: "/cursors/verity/smiley-busy.cur", hotspot: [0, 0] },
    },
    marin: {
      name: "marin",
      bg: "#efe8dc",
      bgAlt: "#e7dccb",
      surface: "#fffaf3",
      surface2: "#fbd9d4",
      border: "#d9bfae",
      text: "#40262e",
      muted: "#8a6f68",
      accent: "#e85d7f",
      highlight: "#c94062",
      image: "/cursors/marin/bg.webp",
    },
    christmas: {
      name: "christmas",
      bg: "#09170d",
      bgAlt: "#061008",
      surface: "#102b17",
      surface2: "#183b20",
      border: "#2b5833",
      text: "#fff7f2",
      muted: "#bdcbbb",
      accent: "#c5222c",
      highlight: "#e0333d",
    },
  };
  function readThemeCookie(name) {
    const key = encodeURIComponent(name || themeState.key) + "=";
    const entry = document.cookie
      .split(";")
      .map((value) => value.trim())
      .find((value) => value.startsWith(key));
    return entry ? decodeURIComponent(entry.slice(key.length)) : "";
  }
  function getStoredTheme() {
    try {
      const stored = localStorage.getItem(themeState.key);
      if (stored) return stored;
      const legacy = localStorage.getItem(themeState.legacyKey);
      if (legacy) {
        try {
          localStorage.setItem(themeState.key, legacy);
          localStorage.removeItem(themeState.legacyKey);
        } catch {}
        return legacy;
      }
    } catch {}
    return readThemeCookie() || readThemeCookie(themeState.legacyKey) || "default";
  }
  function persistTheme(themeId) {
    try {
      localStorage.setItem(themeState.key, themeId);
    } catch {}
    document.cookie =
      encodeURIComponent(themeState.key) +
      "=" +
      encodeURIComponent(themeId) +
      "; Path=/; Max-Age=31536000; SameSite=Lax";
  }
  function isUnlocked(id) {
    try {
      if (localStorage.getItem(themeState.unlockedPrefix + id) === "1") return true;
      if (localStorage.getItem(themeState.legacyUnlockedPrefix + id) === "1") {
        try {
          localStorage.setItem(themeState.unlockedPrefix + id, "1");
          localStorage.removeItem(themeState.legacyUnlockedPrefix + id);
        } catch {}
        return true;
      }
    } catch {}
    return getStoredTheme() === id;
  }
  function unlockTheme(id) {
    try {
      localStorage.setItem(themeState.unlockedPrefix + id, "1");
    } catch {}
  }
  function getThemeId(id = getStoredTheme()) {
    if (id === "halloween") id = "christmas";
    return themes[id] ? id : "default";
  }
  function getThemeStylesheets() {
    return Array.from(document.querySelectorAll('link[rel="stylesheet"]')).filter((link) => {
      try {
        return new URL(link.href, location.href).pathname.endsWith("/css/theme.css");
      } catch {
        return false;
      }
    });
  }
  const themeVars = new Map();
  function writeVars() {
    let el = document.getElementById("site-vars");
    if (!el) {
      el = document.createElement("style");
      el.id = "site-vars";
      document.head.appendChild(el);
    }
    let css = "";
    themeVars.forEach((value, name) => {
      css += name + ":" + value + " !important;";
    });
    el.textContent = ":root{" + css + "}";
    try {
      localStorage.setItem("siteVarsCache", JSON.stringify({ theme: document.documentElement.dataset.theme, css: el.textContent }));
    } catch (e) {}
  }
  function setVar(name, value) {
    if (value == null || value === "") themeVars.delete(name);
    else themeVars.set(name, String(value));
    writeVars();
  }
  function removeVar(name) {
    if (themeVars.delete(name)) writeVars();
  }
  function clearThemeVariables(root) {
    [
      "--bg",
      "--bg-alt",
      "--surface",
      "--surface-2",
      "--border",
      "--text",
      "--text-muted",
      "--accent",
      "--highlight",
      "--radius",
      "--theme-bg-image",
      "--theme-bg-opacity",
      "--cursor-default",
      "--cursor-link",
      "--cursor-text",
      "--cursor-busy",
      "--cursor-working",
      "--proxy-chrome-bg",
      "--proxy-chrome-strip",
      "--proxy-chrome-surface",
      "--proxy-chrome-surface-2",
      "--proxy-chrome-border",
      "--proxy-chrome-text",
      "--proxy-chrome-muted",
      "--proxy-tooltip-bg",
      "--proxy-tooltip-preview-bg",
      "--proxy-tooltip-preview-border",
    ].forEach((name) => {
      removeVar(name);
    });
  }
  function cursorValue(cursor) {
    if (!cursor?.url) return "";
    if (/\.cur(?:[?#]|$)/i.test(cursor.url)) return `url("${cursor.url}")`;
    const [x = 0, y = 0] = cursor.hotspot || [];
    return `url("${cursor.url}") ${x} ${y}`;
  }
  function applyCursorVariables(root, theme = {}) {
    setVar("--cursor-default", cursorValue(theme.cursor || defaultCursors.cursor));
    setVar(
      "--cursor-link",
      cursorValue(theme.linkCursor || defaultCursors.linkCursor),
    );
    setVar(
      "--cursor-text",
      cursorValue(theme.textCursor || defaultCursors.textCursor),
    );
    setVar("--cursor-busy", cursorValue(theme.busy || statusCursors.busy));
    setVar("--cursor-working", cursorValue(theme.working || statusCursors.working));
  }
  function setThemeStylesheetEnabled(enabled) {
    getThemeStylesheets().forEach((link) => {
      link.disabled = !enabled;
    });
  }
  function syncGoMascot(themeId) {
    const existing = document.getElementById("goThemeMascot");
    if (themeId !== "go" || document.getElementById("game")) {
      existing?.remove();
      return;
    }
    if (existing || !document.body) return;
    const mascot = document.createElement("img");
    mascot.id = "goThemeMascot";
    mascot.src = "/png/other/go.webp";
    mascot.alt = "";
    mascot.setAttribute("aria-hidden", "true");
    mascot.draggable = false;
    document.body.appendChild(mascot);
  }
  function syncGoMascotHover(event) {
    const mascot = document.getElementById("goThemeMascot");
    if (!mascot) return;
    const rect = mascot.getBoundingClientRect();
    const isOver =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    mascot.classList.toggle("is-faded", isOver);
  }
  function syncThemeFont(themeId) {
    const href = themes[themeId]?.font;
    if (!href || !document.head) return;
    if (document.querySelector(`link[data-theme-font="${themeId}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.themeFont = themeId;
    document.head.appendChild(link);
  }
  function loadScript(src, onload) {
    if (document.querySelector(`script[src="${src}"]`)) return;
    const script = document.createElement("script");
    script.src = src;
    script.addEventListener("load", onload);
    document.head.appendChild(script);
  }
  function syncThemeEffects(themeId) {
    const registry = (window.themeEffects ||= {});
    Object.entries(registry).forEach(([id, effect]) => {
      if (id !== themeId) effect.unmount();
    });
    try {
      if (
        document.getElementById("vf") ||
        document.querySelector(".view-wrap iframe") ||
        new URLSearchParams(location.search).has("url")
      ) {
        Object.values(registry).forEach((effect) => {
          try {
            effect.unmount();
          } catch {}
        });
        return;
      }
    } catch {}
    const source = themes[themeId]?.effects;
    if (!source) return;
    if (registry[themeId]) {
      registry[themeId].mount();
      return;
    }
    loadScript(source, () => {
      registry[document.documentElement.dataset.theme]?.mount();
    });
  }
  function applyTheme(id = getStoredTheme()) {
    const themeId = getThemeId(id);
    const root = document.documentElement;
    if (id !== themeId) persistTheme(themeId);
    root.dataset.theme = themeId;
    syncOldHome(themeId);
    window.dispatchEvent(new Event("site:themechange"));
    if (themeId === "default") {
      clearThemeVariables(root);
      setThemeStylesheetEnabled(true);
      syncGoMascot(themeId);
      syncThemeEffects(themeId);
      applyCursorVariables(root);
      return;
    }
    const theme = themes[themeId];
    setThemeStylesheetEnabled(true);
    syncGoMascot(themeId);
    syncThemeFont(themeId);
    syncThemeEffects(themeId);
    setVar("--bg", theme.bg);
    setVar("--bg-alt", theme.bgAlt);
    setVar("--surface", theme.surface);
    setVar("--surface-2", theme.surface2);
    setVar("--border", theme.border);
    setVar("--text", theme.text);
    setVar("--text-muted", theme.muted);
    setVar("--accent", theme.accent);
    setVar("--highlight", theme.highlight);
    setVar("--radius", theme.radius || "8px");
    setVar("--proxy-chrome-bg", theme.bgAlt);
    setVar("--proxy-chrome-strip", theme.bg);
    setVar("--proxy-chrome-surface", theme.surface);
    setVar("--proxy-chrome-surface-2", theme.surface2);
    setVar("--proxy-chrome-border", theme.border);
    setVar("--proxy-chrome-text", theme.text);
    setVar("--proxy-chrome-muted", theme.muted);
    setVar("--proxy-tooltip-bg", theme.surface);
    setVar("--proxy-tooltip-preview-bg", theme.bgAlt);
    setVar("--proxy-tooltip-preview-border", theme.border);
    setVar("--theme-bg-image", theme.image ? `url("${theme.image}")` : "none");
    setVar("--theme-bg-opacity", theme.image ? "1" : "0");
    applyCursorVariables(root, theme);
  }
  function saveTheme(id) {
    const themeId = getThemeId(id);
    persistTheme(themeId);
    applyTheme(themeId);
    themeChannel?.postMessage({ type: "theme-changed", id: themeId });
  }
  function syncOldHome(themeId = document.documentElement.dataset.theme) {
    const home = document.querySelector(".index-page .content");
    const form = home?.querySelector("#uv-form");
    if (themeId !== "old" || !form || home.querySelector(".old-theme-tagline")) return;
    const title = document.createElement("h1");
    title.className = "old-theme-title";
    title.textContent = "Welcome to truffled";
    home.prepend(title);
    const tagline = document.createElement("p");
    tagline.className = "old-theme-tagline";
    tagline.textContent = "Games with your Desire!";
    form.before(tagline);
    const actions = document.createElement("div");
    actions.className = "old-theme-actions";
    actions.setAttribute("data-noscramble", "");
    const blank = document.createElement("button");
    blank.type = "button";
    blank.textContent = "About:Blank";
    const status = document.createElement("p");
    status.className = "old-theme-status";
    status.setAttribute("role", "status");
    blank.addEventListener("click", () => {
      const opened = window.newWindow?.openAboutBlank();
      status.textContent = opened ? "" : "Allow popups for this site and try again.";
    });
    const discord = document.createElement("a");
    discord.href = "https://discord.gg/vVqY36mzvj";
    discord.textContent = "Discord";
    actions.append(blank, discord);
    form.after(actions, status);
    if (!window.newWindow) loadScript("/js/newwindow.js", () => {});
  }
  function updateControls() {
    const select = document.getElementById("themeSelect");
    if (select) select.value = getThemeId();
  }
  function initSettingsControls() {
    const select = document.getElementById("themeSelect");
    if (select) {
      select.innerHTML = "";
      Object.entries(themes).forEach(([id, theme]) => {
        if (theme.hidden && !isUnlocked(id)) return;
        const option = document.createElement("option");
        option.value = id;
        option.textContent = theme.name;
        select.appendChild(option);
      });
      select.addEventListener("change", () => {
        saveTheme(select.value);
        updateControls();
      });
      select.addEventListener("input", () => {
        saveTheme(select.value);
        updateControls();
      });
    }
    updateControls();
  }
  window.theme = {
    applyTheme,
    saveTheme,
    unlockTheme,
    themes,
  };
  themeChannel?.addEventListener("message", (event) => {
    if (event.data?.type === "theme-changed") {
      applyTheme(event.data.id);
      updateControls();
    }
  });
  window.addEventListener("storage", (event) => {
    if (event.key === themeState.key) {
      applyTheme(event.newValue || getStoredTheme());
      updateControls();
    }
  });
  window.addEventListener("pagehide", () => {
    const select = document.getElementById("themeSelect");
    if (select && themes[select.value]) persistTheme(select.value);
  });
  document.addEventListener("pointermove", syncGoMascotHover);
  document.addEventListener("pointerleave", () => {
    document.getElementById("goThemeMascot")?.classList.remove("is-faded");
  });
  applyTheme();
  window.addEventListener("site:pagechange", () => syncOldHome());
  if (!window.__pad) {
    const pad = document.createElement("script");
    pad.src = "/js/pad.js";
    document.head.appendChild(pad);
  }
  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        initSettingsControls();
      },
      { once: true },
    );
  } else {
    initSettingsControls();
  }
})();
