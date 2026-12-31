function isDeviceMobile() {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}
function getMobileMode() {
  var forced = localStorage.getItem("forceMobile");
  if (forced !== null) return forced === "true";
  return isDeviceMobile();
}
function setMobileOverride(v) {
  if (v === null) localStorage.removeItem("forceMobile");
  else localStorage.setItem("forceMobile", v ? "true" : "false");
}
function getDeviceType() {
  return isDeviceMobile() ? "mobile" : "desktop";
}
function updateMobileUI() {
  var toggle = document.getElementById("mobileToggle");
  var info = document.getElementById("deviceInfo");
  if (!toggle) return;
  var forced = localStorage.getItem("forceMobile");
  var seen = getDeviceType();
  var mode = getMobileMode() ? "mobile" : "desktop";
  function t(key, values, fallback) {
    return (window.lang && window.lang.t(key, values, fallback)) || fallback;
  }
  function label(device) {
    return t("settings.device." + device, {}, device);
  }
  toggle.checked = forced === "true";
  if (info) {
    if (forced === null) {
      info.textContent = t("settings.device", { device: label(seen) }, "device: " + seen);
    } else if ((forced === "true" && seen === "mobile") || (forced === "false" && seen === "desktop")) {
      info.textContent = t("settings.device", { device: label(seen) }, "device: " + seen);
    } else {
      var word = t("settings.device.forced", {}, "forced");
      info.textContent = t(
        "settings.device",
        { device: label(mode) + " (" + word + ")" },
        "device: " + mode + " (forced)",
      );
    }
  }
}
window.addEventListener("site:languagechange", updateMobileUI);
function scrambleMobile(path) {
  var key = "truffled";
  var out = "";
  for (var i = 0; i < path.length; i++)
    out += String.fromCharCode(path.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  var b64 = btoa(out).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return b64.split("").reverse().join("");
}
function transformGameUrl(url) {
  if (!getMobileMode()) return url;
  var skip = ["/mobile.html", "/gamefile/nowgg/", "/extra/", "http://", "https://"];
  for (var i = 0; i < skip.length; i++) {
    if (url.includes(skip[i])) return url;
  }
  return "/mobile.html?g=" + scrambleMobile(url);
}
function transformGameData(games) {
  if (!getMobileMode()) return games;
  return games.map(function (g) {
    var copy = {};
    for (var k in g) copy[k] = g[k];
    copy.url = transformGameUrl(g.url);
    return copy;
  });
}
async function loadGames() {
  try {
    var r = await fetch("/path/to/games.json");
    var data = await r.json();
    return transformGameData(data.games);
  } catch (e) {
    console.error("error:", e);
    return [];
  }
}
function getGameUrl(url) {
  return transformGameUrl(url);
}
function autoTransformGameLinks() {
  if (!getMobileMode()) return;
  document.querySelectorAll("[data-game-url]").forEach(function (link) {
    link.href = transformGameUrl(link.getAttribute("data-game-url"));
  });
  document.querySelectorAll("iframe[data-game-url]").forEach(function (frame) {
    frame.src = transformGameUrl(frame.getAttribute("data-game-url"));
  });
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", autoTransformGameLinks);
} else {
  autoTransformGameLinks();
}
var mobileInitInterval = setInterval(function () {
  var toggle = document.getElementById("mobileToggle");
  if (toggle) {
    toggle.addEventListener("change", function () {
      setMobileOverride(toggle.checked);
      updateMobileUI();
      setTimeout(function () {
        location.reload();
      }, 500);
    });
    updateMobileUI();
    clearInterval(mobileInitInterval);
  }
}, 100);
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    getMobileMode: getMobileMode,
    transformGameUrl: transformGameUrl,
    transformGameData: transformGameData,
    loadGames: loadGames,
    getGameUrl: getGameUrl,
    getDeviceType: getDeviceType,
  };
}
