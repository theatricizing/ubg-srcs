function unscramble(code) {
  var body = code;
  var dot = code.indexOf(".");
  if (dot >= 0) body = code.slice(dot + 1);
  body = body.split("").reverse().join("");
  body = body.replace(/-/g, "+").replace(/_/g, "/");
  while (body.length % 4) body += "=";
  var bin = atob(body);
  var key = "truffled";
  var out = "";
  for (var i = 0; i < bin.length; i++)
    out += String.fromCharCode(bin.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  return out;
}
function resolveProxyTarget(raw) {
  try {
    var target = new URL(raw, window.location.href);
    if (target.protocol !== "http:" && target.protocol !== "https:") return "";
    if (target.origin === window.location.origin)
      return target.pathname + target.search + target.hash;
    return "/studying/frame/?mode=preview&url=" + encodeURIComponent(target.href);
  } catch (e) {
    return "";
  }
}
function getTargetFromQuery() {
  var params = new URLSearchParams(window.location.search);
  var coded = params.get("g") || "";
  if (coded) {
    var raw = "";
    try {
      raw = unscramble(coded);
    } catch (e) {
      raw = "";
    }
    if (raw.indexOf("proxy::") === 0) return resolveProxyTarget(raw.slice(7));
    if (raw) return raw;
  }
  var proxy = params.get("proxy") || "";
  if (proxy) return resolveProxyTarget(proxy);
  return params.get("url") || "";
}
function normalizeTarget(raw) {
  if (!raw) return "";
  try {
    var t = new URL(raw, window.location.href);
    if (t.protocol !== "http:" && t.protocol !== "https:") return "";
    if (t.origin === window.location.origin) return t.pathname + t.search + t.hash;
    return t.href;
  } catch (e) {
    return "";
  }
}
function setLoading(on, text) {
  text = text || "loading...";
  var frame = document.getElementById("vf");
  var loader = document.getElementById("frame-loading");
  var box = frame && frame.closest(".view-wrap");
  if (!loader || !box) return;
  loader.textContent = text;
  box.classList.toggle("is-loading", on);
  box.classList.toggle("frame-loaded", !on);
  box.setAttribute("aria-busy", on ? "true" : "false");
}
function isNotFound(frame) {
  try {
    return (
      /(?:^|\/)404(?:\.html)?\/?$/i.test(frame.contentWindow.location.pathname) ||
      (frame.contentDocument &&
        frame.contentDocument.body &&
        frame.contentDocument.body.classList.contains("not-found-page") === true)
    );
  } catch (e) {
    return false;
  }
}
async function localTargetExists(target) {
  var u = new URL(target, window.location.href);
  if (u.origin !== window.location.origin) return true;
  if (/^\/games\/[^/]+\/?$/i.test(u.pathname)) return true;
  try {
    var r = await fetch(u.href, {
      method: "GET",
      headers: { Range: "bytes=0-0" },
      cache: "no-store",
      redirect: "follow",
    });
    var p = new URL(r.url, window.location.href).pathname;
    return r.ok && !/(?:^|\/)404(?:\.html)?\/?$/i.test(p);
  } catch (e) {
    return true;
  }
}
function showError(text) {
  setLoading(true, text || "this page could not be loaded");
}
function navigate(frame, target) {
  setLoading(true);
  var timer = window.setTimeout(function () {
    cleanup();
    showError("this page is taking too long to load");
  }, 25000);
  function cleanup() {
    window.clearTimeout(timer);
    frame.removeEventListener("load", handleLoad);
    frame.removeEventListener("error", handleError);
  }
  function handleLoad() {
    cleanup();
    if (frame.src === "about:blank" || isNotFound(frame)) {
      showError();
      return;
    }
    window.requestAnimationFrame(function () {
      window.setTimeout(function () {
        setLoading(false);
      }, 120);
    });
  }
  function handleError() {
    cleanup();
    showError();
  }
  frame.addEventListener("load", handleLoad);
  frame.addEventListener("error", handleError);
  window.__frameTarget = target;
  frame.src = maskTarget(target);
}
function maskTarget(target) {
  try {
    var u = new URL(target, window.location.href);
    if (u.origin !== window.location.origin || !/^\/(games|gamefile)\//.test(u.pathname)) return target;
    var key = "truffled";
    var bin = "";
    for (var i = 0; i < u.pathname.length; i++)
      bin += String.fromCharCode(u.pathname.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    return "/f/" + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") + "/" + u.search + u.hash;
  } catch (e) {
    return target;
  }
}
async function loadFromQuery() {
  var frame = document.getElementById("vf");
  var raw = getTargetFromQuery();
  var proxy = new URLSearchParams(window.location.search).has("proxy") || raw.indexOf("/studying/frame/") === 0;
  if (!frame || !raw) {
    setLoading(false);
    return;
  }
  var target = normalizeTarget(raw);
  if (!target) {
    frame.src = "about:blank";
    showError();
    return;
  }
  if (!proxy && !(await localTargetExists(target))) {
    frame.src = "about:blank";
    showError();
    return;
  }
  document.body.classList.toggle("celeste64-frame", /\/celeste64(?:\/|$)/i.test(target));
  navigate(frame, target);
}
function reload() {
  var frame = document.getElementById("vf");
  if (!frame || frame.src === "about:blank") return;
  navigate(frame, window.__frameTarget || frame.src);
}
var icons = document.getElementById("view-reload");
if (icons) icons.addEventListener("click", reload);
window.frameLoader = { load: loadFromQuery, reload: reload };
if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    function () {
      loadFromQuery().catch(function (err) {
        console.error("loader error", err);
      });
    },
    { once: true },
  );
} else {
  loadFromQuery().catch(function (err) {
    console.error("loader error", err);
  });
}
