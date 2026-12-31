(function () {
  var btn = document.getElementById("fullscreen");
  if (!btn) return;
  var mobile =
    !!document.getElementById("game") && !!document.getElementById("controls");
  var ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var box = btn.closest(".view-wrap");
  var fake = false;
  var savedY = 0;
  function fullEl() {
    return (
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }
  function goFull(el) {
    var go =
      el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen;
    if (!go) return Promise.reject(new Error("no"));
    return Promise.resolve(go.call(el));
  }
  function leaveFull() {
    var out =
      document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.mozCancelFullScreen ||
      document.msExitFullscreen;
    if (!out) return Promise.reject(new Error("no"));
    return Promise.resolve(out.call(document));
  }
  function target() {
    if (mobile) return document.documentElement;
    return (
      box ||
      document.getElementById("vf") ||
      document.getElementById("view-alt") ||
      document.documentElement
    );
  }
  function draw(active) {
    btn.classList.toggle("isactive", active);
    btn.title = active ? "exit" : "full";
    btn.setAttribute("aria-pressed", String(active));
    var img = btn.querySelector("img");
    if (img) {
      img.src = "/png/fullscreen.svg";
      img.alt = "";
      return;
    }
    var icon = btn.querySelector("i");
    if (icon) icon.className = active ? "fas fa-compress" : "fas fa-expand";
    else btn.textContent = active ? "exit" : "full";
  }
  function setFake(active) {
    fake = active;
    document.body.classList.toggle("fullscreenfallbackactive", active);
    draw(active);
    if (active) {
      savedY = window.scrollY;
      window.scrollTo(0, 1);
    } else {
      window.scrollTo(0, savedY);
    }
  }
  function syncHeight() {
    var h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    document.documentElement.style.setProperty("--app-height", h + "px");
  }
  function sync() {
    var active = !!fullEl() || fake;
    document.body.classList.toggle("fullscreenactive", active);
    draw(active);
  }
  async function toggle(e) {
    e.preventDefault();
    var frame = document.getElementById("vf");
    if (box) box.classList.toggle("has-controls", !!((frame && frame.src) || "").includes("/mobile.html"));
    if (fake) {
      setFake(false);
      return;
    }
    if (fullEl()) {
      await leaveFull().catch(function () {});
      sync();
      return;
    }
    if (ios) {
      setFake(true);
      return;
    }
    try {
      await Promise.race([
        goFull(target()),
        new Promise(function (done) {
          setTimeout(done, 900);
        }),
      ]);
      await new Promise(function (done) {
        requestAnimationFrame(function () {
          requestAnimationFrame(done);
        });
      });
      if (fullEl()) sync();
      else setFake(true);
    } catch (err) {
      setFake(true);
    }
  }
  btn.addEventListener("click", toggle);
  if (box && !mobile) {
    var exit = document.createElement("button");
    exit.type = "button";
    exit.id = "fullscreenExit";
    exit.title = "exit fullscreen";
    exit.setAttribute("aria-label", "exit fullscreen");
    exit.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>';
    exit.addEventListener("click", toggle);
    box.appendChild(exit);
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && fake) setFake(false);
  });
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  document.addEventListener("mozfullscreenchange", sync);
  window.addEventListener("resize", syncHeight);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", syncHeight);
  syncHeight();
  sync();
})();
