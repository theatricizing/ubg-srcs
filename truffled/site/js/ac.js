(function () {
  var box = document.getElementById("antiCloseToggle");
  function on() {
    return localStorage.getItem("antiCloseEnabled") === "true";
  }
  function draw() {
    if (box) box.checked = on();
  }
  window.addEventListener("beforeunload", function (e) {
    if (!on()) return;
    e.preventDefault();
    e.returnValue = "";
  });
  if (box)
    box.addEventListener("change", function () {
      localStorage.setItem("antiCloseEnabled", String(box.checked));
      draw();
    });
  draw();
})();
