(function () {
  var abBtn = document.getElementById("openAboutBlankButton");
  var blobBtn = document.getElementById("openBlobButton");
  var status = document.getElementById("newWindowStatus");
  function say(msg) {
    if (status) status.textContent = msg;
  }
  function fill(win, target) {
    var doc = win.document;
    doc.title = "New Tab";
    doc.documentElement.style.cssText = "width:100%;height:100%;margin:0;background:#071313";
    doc.body.style.cssText = "width:100%;height:100%;margin:0;overflow:hidden";
    var frame = doc.createElement("iframe");
    frame.src = target;
    frame.style.cssText = "display:block;width:100%;height:100%;border:0";
    frame.allow = "autoplay; fullscreen; gamepad; cross-origin-isolated";
    doc.body.replaceChildren(frame);
  }
  function openAboutBlank(target) {
    target = target || location.href;
    var win = window.open("about:blank", "_blank");
    if (!win) return false;
    fill(win, target);
    return true;
  }
  function openBlob(target) {
    target = target || location.href;
    var source =
      '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>New Tab</title><style>html,body,iframe{width:100%;height:100%;margin:0;border:0}body{overflow:hidden;background:#071313}iframe{display:block}</style></head><body><iframe allow="autoplay; fullscreen; gamepad; cross-origin-isolated"></iframe><script>document.querySelector("iframe").src=' +
      JSON.stringify(target) +
      "<\/script></body></html>";
    var url = URL.createObjectURL(new Blob([source], { type: "text/html" }));
    var win = window.open(url, "_blank");
    if (!win) {
      URL.revokeObjectURL(url);
      return false;
    }
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 60000);
    return true;
  }
  function run(fn, msg) {
    say(fn(location.href) ? msg : "allow popups for this site and try again");
  }
  if (abBtn)
    abBtn.addEventListener("click", function () {
      run(openAboutBlank, "opened in about:blank");
    });
  if (blobBtn)
    blobBtn.addEventListener("click", function () {
      run(openBlob, "opened with a Blob address");
    });
  window.newWindow = { openAboutBlank: openAboutBlank, openBlob: openBlob };
})();
