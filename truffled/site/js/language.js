(function () {
  var KEY = "siteLanguage";
  var langs = [
    { id: "en", name: "English", flag: "/png/flags/usa.webp", dir: "ltr" },
    { id: "es", name: "Español", flag: "/png/flags/spain.webp", dir: "ltr" },
    { id: "ar", name: "العربية", flag: "/png/flags/saudia.webp", dir: "rtl" },
    { id: "fr", name: "Français", flag: "/png/flags/french.webp", dir: "ltr" },
    { id: "ru", name: "Русский", flag: "/png/flags/russia.webp", dir: "ltr" },
    { id: "zh", name: "中文", flag: "/png/flags/china.webp", dir: "ltr" },
    { id: "ga", name: "Gaeilge", flag: "/png/flags/ireland.webp", dir: "ltr" },
    { id: "sv", name: "Svenska", flag: "/png/flags/sweden.webp", dir: "ltr" },
    { id: "pt", name: "Português", flag: "/png/flags/brazil.webp", dir: "ltr" },
    { id: "de", name: "Deutsch", flag: "/png/flags/germany.webp", dir: "ltr" },
  ];
  var cache = {};
  function get() {
    var saved = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {}
    for (var i = 0; i < langs.length; i++) {
      if (langs[i].id === saved) return saved;
    }
    return "en";
  }
  function t(key, values, fallback) {
    var hit = cache[get()];
    hit = hit && hit[key] !== undefined ? hit[key] : fallback === undefined ? key : fallback;
    return String(hit).replace(/\{(\w+)\}/g, function (m, name) {
      return values && values[name] !== undefined ? values[name] : m;
    });
  }
  function real(s) {
    try {
      return window.__scdec ? window.__scdec(s) : String(s || "");
    } catch (e) {
      return String(s || "");
    }
  }
  function coded(s) {
    try {
      return window.__scenc ? window.__scenc(s) : String(s || "");
    } catch (e) {
      return String(s || "");
    }
  }
  function paintText(el) {
    var key = el.dataset.i18n;
    if (!el.dataset.i18nDefault) el.dataset.i18nDefault = coded(el.textContent.trim());
    el.textContent = t(key, {}, real(el.dataset.i18nDefault));
  }
  function paintAttr(el, attr) {
    var name = "i18n" + attr.charAt(0).toUpperCase() + attr.slice(1).replace(/-(\w)/g, function (m, c) {
      return c.toUpperCase();
    });
    var prop = name + "Default";
    if (!el.dataset[prop]) el.dataset[prop] = coded(el.getAttribute(attr) || "");
    el.setAttribute(attr, t(el.dataset[name], {}, real(el.dataset[prop])));
  }
  function apply(root) {
    var lang = get();
    var meta = langs[0];
    for (var i = 0; i < langs.length; i++) {
      if (langs[i].id === lang) meta = langs[i];
    }
    document.documentElement.lang = meta.id;
    document.documentElement.dir = meta.dir;
    root = root || document;
    var texts = root.querySelectorAll("[data-i18n]");
    for (var j = 0; j < texts.length; j++) paintText(texts[j]);
    var attrs = ["placeholder", "aria-label", "title", "alt"];
    for (var k = 0; k < attrs.length; k++) {
      var found = root.querySelectorAll("[data-i18n-" + attrs[k] + "]");
      for (var n = 0; n < found.length; n++) paintAttr(found[n], attrs[k]);
    }
  }
  function load(id) {
    if (id === "en" || cache[id]) return Promise.resolve();
    return fetch("/js/i18n/" + id + ".json")
      .then(function (r) {
        if (!r.ok) throw new Error("bad lang");
        return r.json();
      })
      .then(function (data) {
        cache[id] = data;
      })
      .catch(function () {
        cache[id] = {};
      });
  }
  function set(id) {
    var ok = false;
    for (var i = 0; i < langs.length; i++) {
      if (langs[i].id === id) ok = true;
    }
    if (!ok) return;
    try {
      localStorage.setItem(KEY, id);
    } catch {}
    load(id).then(function () {
      apply();
      window.dispatchEvent(new CustomEvent("site:languagechange", { detail: { language: id } }));
    });
  }
  function boot() {
    if (!window.__uiLanguage && !document.querySelector("script[data-ui-language]")) {
      window.__uiLanguage = true;
      var ui = document.createElement("script");
      ui.src = "/js/ui-language.js";
      ui.dataset.uiLanguage = "";
      document.head.appendChild(ui);
    }
    load(get()).then(function () {
      apply();
      window.dispatchEvent(new Event("site:languagechange"));
    });
  }
  window.lang = { languages: langs, getLanguage: get, setLanguage: set, t: t, apply: apply };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
  window.addEventListener("storage", function (e) {
    if (e.key === KEY) boot();
  });
})();
