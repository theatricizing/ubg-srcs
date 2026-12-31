(function () {
  var KEY = "selectedTitle";
  var OLD = "selectedCloak";
  var list = [];
  var coverEl = null;
  var cloakRun = 0;
  var coverCache = null;
  function fallbackIcon(entry) {
    try {
      var origin = new URL(entry.icon, location.href).origin;
      return "https://www.google.com/s2/favicons?sz=128&domain_url=" + encodeURIComponent(origin);
    } catch (e) {
      return "/png/logo.png";
    }
  }
  function setIcon(url, entry) {
    try {
      var old = document.querySelectorAll("link[rel*='icon']");
      for (var i = 0; i < old.length; i++) {
        if (old[i].parentNode) old[i].parentNode.removeChild(old[i]);
      }
      var link = document.createElement("link");
      link.rel = "icon";
      link.onerror = function () {
        link.onerror = null;
        link.href = fallbackIcon(entry);
      };
      link.href = url;
      document.head.appendChild(link);
    } catch (e) {}
  }
  function applyTitle(entry) {
    if (!entry) return removeTitle();
    try {
      document.title = entry.title;
      setIcon(entry.icon, entry);
    } catch (e) {}
  }
  function removeTitle() {
    try {
      dropCover();
      var tag = document.querySelector("title");
      document.title = (tag && tag.dataset && tag.dataset.original) || document.title;
      setIcon("/png/logo.png", null);
      localStorage.removeItem(KEY);
    } catch (e) {}
  }
  function saveTitle(entry) {
    localStorage.setItem(KEY, JSON.stringify(entry));
    applyTitle(entry);
    warmCover(entry);
  }
  function loadSaved() {
    var raw = localStorage.getItem(KEY);
    if (!raw) {
      raw = localStorage.getItem(OLD);
      if (raw) {
        try {
          localStorage.setItem(KEY, raw);
        } catch (e) {}
        try {
          localStorage.removeItem(OLD);
        } catch (e) {}
      }
    }
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }
  function coverColor(name) {
    var n = String(name || "").toLowerCase();
    if (n.indexOf("classroom") >= 0) return "#0f9d58";
    if (n.indexOf("ixl") >= 0) return "#6ca62b";
    if (n.indexOf("drive") >= 0) return "#2684fc";
    if (n.indexOf("docs") >= 0) return "#2684fc";
    if (n.indexOf("slides") >= 0) return "#e8a400";
    if (n.indexOf("sheets") >= 0) return "#0f9d58";
    if (n.indexOf("gmail") >= 0) return "#d93025";
    if (n.indexOf("canvas") >= 0) return "#e72429";
    if (n.indexOf("khan") >= 0) return "#1865f2";
    if (n.indexOf("clever") >= 0) return "#1464ff";
    if (n.indexOf("schoology") >= 0) return "#0677ba";
    if (n.indexOf("quiz") >= 0) return "#4600a8";
    if (n.indexOf("edpuzzle") >= 0) return "#3a86ff";
    if (n.indexOf("desmos") >= 0) return "#2a7d2e";
    if (n.indexOf("delta") >= 0) return "#0d47a1";
    if (n.indexOf("powerschool") >= 0) return "#00427a";
    if (n.indexOf("i-ready") >= 0 || n.indexOf("iready") >= 0) return "#d32f2f";
    if (n.indexOf("blooket") >= 0) return "#1e40af";
    if (n.indexOf("kahoot") >= 0) return "#46178f";
    if (n.indexOf("gimkit") >= 0) return "#00c985";
    if (n.indexOf("cool math") >= 0) return "#1b87c9";
    if (n.indexOf("classlink") >= 0) return "#0086d6";
    if (n.indexOf("nearpod") >= 0) return "#0089e5";
    if (n.indexOf("prodigy") >= 0) return "#5b2d8e";
    if (n.indexOf("st math") >= 0) return "#003da5";
    if (n.indexOf("meet") >= 0) return "#00832d";
    return "#1a73e8";
  }
  function coverRows() {
    var rows = [
      ["Chapter 4 review worksheet", "Math", "Due tomorrow"],
      ["Reading log week 6", "Language arts", "Due Friday"],
      ["Lab report draft", "Science", "Due Monday"],
      ["Quiz prep notes", "History", "Due Thursday"],
    ];
    var out = "";
    for (var i = 0; i < rows.length; i++) {
      out +=
        '<div style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid #eef0f2">' +
        '<span style="width:34px;height:34px;border-radius:50%;background:#e8f0fe;color:#1a73e8;text-align:center;line-height:34px;font-size:15px">✓</span>' +
        '<span><b style="font-size:14px;color:#202124">' +
        rows[i][0] +
        '</b><br><span style="font-size:12px;color:#5f6368">' +
        rows[i][1] +
        " · " +
        rows[i][2] +
        "</span></span></div>";
    }
    return out;
  }
  function buildCover(entry) {
    var name = String(entry.name || entry.title || "Classroom").replace(/"/g, "&quot;");
    var sub = String(entry.title || "").replace(/"/g, "&quot;");
    var icon = String(entry.icon || "/png/logo.png").replace(/"/g, "&quot;");
    var el = document.createElement("div");
    el.setAttribute(
      "style",
      "position:absolute;inset:0;background:#f1f3f4;overflow:auto;font-family:Arial,Helvetica,sans-serif;text-align:left",
    );
    el.innerHTML =
      '<div style="background:' +
      coverColor(entry.name) +
      ';padding:12px 20px;display:flex;align-items:center;gap:12px;color:#fff">' +
      '<img src="' +
      icon +
      '" style="width:26px;height:26px;border-radius:4px;background:#fff" onerror="this.style.display=\'none\'">' +
      '<span style="font-size:19px">' +
      name +
      '</span>' +
      '<span style="margin-left:auto;font-size:13px;opacity:.9">Home&nbsp;&nbsp;Classes&nbsp;&nbsp;Calendar</span></div>' +
      '<div style="max-width:860px;margin:0 auto;padding:22px 18px">' +
      '<div style="font-size:15px;color:#5f6368;margin-bottom:12px">' +
      sub +
      "</div>" +
      '<div style="background:#fff;border:1px solid #dadce0;border-radius:8px">' +
      coverRows() +
      "</div></div>";
    return el;
  }
  function dropCover() {
    try {
      if (coverEl && coverEl.parentNode) coverEl.parentNode.removeChild(coverEl);
    } catch (e) {}
    coverEl = null;
  }
  function warmCover(entry) {
    var name = entry.name || "";
    if (!name || (coverCache && coverCache.name === name)) return;
    fetch("/cloakpage?site=" + encodeURIComponent(name))
      .then(function (r) {
        if (!r.ok) throw new Error("no cover");
        return r.json();
      })
      .then(function (d) {
        if (!d || !d.ok || !d.body) return;
        coverCache = { name: name, d: d };
        (d.css || []).forEach(function (href) {
          try {
            var l = document.createElement("link");
            l.rel = "preload";
            l.as = "style";
            l.href = href;
            document.head.appendChild(l);
          } catch (e) {}
        });
      })
      .catch(function () {});
  }
  function swapCover(d, fb, run) {
    if (run !== cloakRun || !coverEl || !document.hidden) return;
    var wrap = document.createElement("div");
    var css = "";
    (d.css || []).forEach(function (href) {
      css += '<link rel="stylesheet" href="' + href + '">';
    });
    if (d.style) css += "<style>" + d.style + "</style>";
    wrap.innerHTML = css + d.body;
    var imgs = wrap.querySelectorAll("img");
    for (var i = 0; i < imgs.length; i++) {
      if (!imgs[i].getAttribute("src")) {
        var ds =
          imgs[i].getAttribute("data-src") ||
          imgs[i].getAttribute("data-lazy-src") ||
          imgs[i].getAttribute("data-original");
        if (ds) imgs[i].src = ds;
      }
    }
    try {
      if (fb.parentNode === coverEl) fb.parentNode.replaceChild(wrap, fb);
    } catch (e) {}
  }
  function loadRealCover(entry, fb, run) {
    var name = entry.name || "";
    if (coverCache && coverCache.name === name) {
      swapCover(coverCache.d, fb, run);
      return;
    }
    fetch("/cloakpage?site=" + encodeURIComponent(name))
      .then(function (r) {
        if (!r.ok) throw new Error("no cover");
        return r.json();
      })
      .then(function (d) {
        if (d && d.ok && d.body) {
          coverCache = { name: name, d: d };
          swapCover(d, fb, run);
        }
      })
      .catch(function () {});
  }
  function cloakNow() {
    var saved = loadSaved();
    if (!saved) return;
    applyTitle(saved);
    try {
      dropCover();
      if (!document.body) return;
      var run = ++cloakRun;
      coverEl = document.createElement("div");
      coverEl.id = "cloakcover";
      coverEl.setAttribute(
        "style",
        "position:fixed;inset:0;z-index:2147483647;background:#fff;overflow:hidden",
      );
      var fb = buildCover(saved);
      coverEl.appendChild(fb);
      document.body.appendChild(coverEl);
      loadRealCover(saved, fb, run);
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) cloakNow();
    else dropCover();
  });
  function buildUI(box) {
    var select = box.querySelector("#titleSelect");
    if (!select) return;
    list.forEach(function (c, i) {
      var opt = document.createElement("option");
      opt.value = i;
      opt.textContent = c.name;
      opt.dataset.icon = c.icon;
      select.appendChild(opt);
    });
    var saved = loadSaved();
    if (saved) {
      var idx = list.findIndex(function (c) {
        return c.name === saved.name;
      });
      if (idx !== -1) select.value = idx;
    }
    select.addEventListener("change", function () {
      if (select.value === "") removeTitle();
      else saveTitle(list[select.value]);
    });
    var resetBtn = box.querySelector("#titleReset");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        select.value = "";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }
  }
  fetch("/js/json/title.json")
    .then(function (r) {
      if (!r.ok) throw new Error("Failed to fetch title.json");
      return r.json();
    })
    .then(function (data) {
      list = data;
      var saved = loadSaved();
      if (saved) {
        applyTitle(saved);
        warmCover(saved);
      }
      var box = document.getElementById("titlesettings");
      if (box) buildUI(box);
    })
    .catch(function () {
      var saved = loadSaved();
      if (saved) {
        applyTitle(saved);
        warmCover(saved);
      }
    });
  var tag = document.querySelector("title");
  if (tag && !tag.dataset.original) tag.dataset.original = document.title;
})();
