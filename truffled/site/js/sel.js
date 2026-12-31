(function () {
  function b64(s) {
    var bytes = new TextEncoder().encode(s);
    var bin = "";
    for (var i = 0; i < bytes.length; i += 8192)
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return btoa(bin);
  }
  document.addEventListener(
    "copy",
    function (ev) {
      try {
        if (!ev.clipboardData) return;
        var sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
        var n = sel.anchorNode;
        var el = n && (n.nodeType === 1 ? n : n.parentElement);
        if (el && el.closest && el.closest("input,textarea,select,[contenteditable]")) return;
        var text = sel.toString();
        if (!text || text.length > 100000) return;
        var out = b64(text);
        if (!out) return;
        ev.clipboardData.setData("text/plain", out);
        ev.preventDefault();
      } catch (e) {}
    },
    true,
  );
})();
