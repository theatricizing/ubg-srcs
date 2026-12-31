function hookDownloadButton() {
  var btn = document.getElementById("view-save");
  if (!btn) {
    console.error("not found");
    return;
  }
  btn.addEventListener("click", function () {
    var frame = document.getElementById("vf");
    if (!frame || !frame.src) {
      alert("no game to download");
      console.error("not found");
      return;
    }
    var url = window.__frameTarget ? new URL(window.__frameTarget, location.href).href : frame.src;
    try {
      var code = new URL(url).searchParams.get("g");
      if (code) {
        var b = code;
        var d = code.indexOf(".");
        if (d >= 0) b = code.slice(d + 1);
        b = b.split("").reverse().join("").replace(/-/g, "+").replace(/_/g, "/");
        while (b.length % 4) b += "=";
        var bin = atob(b);
        var key = "truffled";
        var out = "";
        for (var i = 0; i < bin.length; i++)
          out += String.fromCharCode(bin.charCodeAt(i) ^ key.charCodeAt(i % key.length));
        if (out.indexOf("proxy::") === 0) out = out.slice(7);
        if (out) url = new URL(out, window.location.origin).href;
      } else if (url.includes("iframe.html?url=")) {
        var param = new URL(url).searchParams.get("url");
        if (param) url = new URL(param, window.location.origin).href;
      }
    } catch (e) {
      console.error("Error parsing game URL:", e);
      alert("failed");
      return;
    }
    if (!url || url.includes("/404.html")) {
      alert("no game");
      return;
    }
    downloadFile(getGameName(url) + ".html", gamePage(url, getGameName(url)), "text/html");
  });
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", hookDownloadButton, { once: true });
} else {
  hookDownloadButton();
}
function getGameName(url) {
  var parts = url.split("/").filter(Boolean);
  var last = parts.pop();
  if (last && last !== "index.html" && last.includes(".")) return last.split(".")[0];
  var prev = parts.pop();
  if (prev) return prev;
  return "game";
}
function gamePage(url, name) {
  var home = window.location.origin;
  return (
    "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n" +
    '<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>Geography</title>\n<style>\n' +
    "html, body {\n    margin: 0;\n    padding: 0;\n    width: 100%;\n    height: 100%;\n    overflow: hidden;\n    background: #000;\n}\n" +
    "iframe {\n    position: fixed;\n    top: 0;\n    left: 0;\n    width: 100vw;\n    height: 100vh;\n    border: none;\n}\n" +
    "#site-logo {\n    position: fixed;\n    bottom: 10px;\n    right: 10px;\n    width: 150px;\n    height: 150px;\n    cursor: pointer;\n    z-index: 9999;\n}\n" +
    "</style>\n</head>\n<body>\n" +
    '<iframe src="' +
    url +
    '" allowfullscreen></iframe>\n<a href="' +
    home +
    '" target="_blank">\n    <img id="site-logo" src="' +
    home +
    '/png/logo.png" alt="Logo">\n</a>\n</body>\n</html>'
  );
}
function downloadFile(name, content, type) {
  var blob = new Blob([content], { type: type });
  var link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}
var htmlWithRemovedAnalytics =
  "<!DOCTYPE html>\n<html lang=\"en\">\n<head>...</head>\n<body>\n    ...\n    </body>\n</html>";
