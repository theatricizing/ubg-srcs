(function () {
  function bind(prefix) {
    prefix = prefix || "";
    var transport = document.getElementById(prefix + "Transport");
    var wisp = document.getElementById(prefix + "WispUrl");
    var save = document.getElementById(prefix + "SaveNetwork");
    var reset = document.getElementById(prefix + "ResetNetwork");
    var status = document.getElementById(prefix + "NetworkStatus");
    var engine = document.getElementById(prefix + "TransportStatus");
    if (!transport || !wisp || !save || !window.proxyTransport) return;
    function draw(msg) {
      transport.value = window.proxyTransport.getTransport();
      wisp.value = window.proxyTransport.getWisp();
      if (status) status.textContent = msg || "using this wisp server.";
      if (engine)
        engine.textContent =
          "studying uses " + (transport.value === "epoxy" ? "epoxy" : "libcurl.js") + ".";
    }
    transport.addEventListener("change", function () {
      try {
        window.proxyTransport.save(transport.value, wisp.value);
        draw();
      } catch (e) {
        if (status) status.textContent = e.message;
      }
    });
    save.addEventListener("click", function () {
      try {
        var v = window.proxyTransport.save(transport.value, wisp.value);
        draw((v.transport === "epoxy" ? "epoxy" : "libcurl.js") + " saved for " + v.wisp);
      } catch (e) {
        if (status) status.textContent = e.message;
      }
    });
    if (reset)
      reset.addEventListener("click", function () {
        window.proxyTransport.reset();
        draw("using this server with epoxy.");
      });
    draw();
  }
  document.addEventListener("DOMContentLoaded", function () {
    bind("browser");
    bind("settingsProxy");
  });
})();
