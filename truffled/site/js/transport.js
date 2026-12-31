(function () {
  var keys = { transport: "browserTransport", wisp: "browserWispUrl" };
  var moved = "browserTransportDefaultV2";
  if (localStorage.getItem(moved) !== "epoxy") {
    if (localStorage.getItem(keys.transport) === "libcurl")
      localStorage.setItem(keys.transport, "epoxy");
    localStorage.setItem(moved, "epoxy");
  }
  var channel =
    typeof BroadcastChannel === "function" ? new BroadcastChannel("site-settings") : null;
  function defaultWisp() {
    var proto = location.protocol === "https:" ? "wss:" : "ws:";
    return proto + "//" + location.host + "/wisp/";
  }
  function normalizeWisp(value) {
    var url = new URL(String(value || "").trim() || defaultWisp());
    if (!/^wss?:$/.test(url.protocol)) throw new TypeError("wisp must use ws:// or wss://");
    url.hash = "";
    if (url.pathname.charAt(url.pathname.length - 1) !== "/") url.pathname += "/";
    return url.href;
  }
  function getTransport(value) {
    if (value === undefined) value = localStorage.getItem(keys.transport);
    return value === "libcurl" ? "libcurl" : "epoxy";
  }
  function getWisp() {
    try {
      return normalizeWisp(localStorage.getItem(keys.wisp) || defaultWisp());
    } catch (e) {
      localStorage.removeItem(keys.wisp);
      return defaultWisp();
    }
  }
  function getModule(transport) {
    if (transport === undefined) transport = getTransport();
    return transport === "epoxy" ? "/epoxy/index.mjs" : "/js/libcurlbareclient.mjs";
  }
  async function createClient(pick, wispOverride) {
    var name = getTransport(pick);
    var mod = await import(getModule(name));
    var Client = mod.default;
    if (typeof Client !== "function") throw new Error(name + " transport did not load");
    var client = new Client({ wisp: wispOverride ? normalizeWisp(wispOverride) : getWisp() });
    return name === "epoxy" ? keepAlive(client) : client;
  }
  function keepAlive(client) {
    function dead(err) {
      return /MuxTaskEnded|Multiplexor task ended|Wisp/i.test(String((err && err.message) || err));
    }
    function cut(err) {
      return /IncompleteMessage|connection closed before message completed|tls handshake eof/i.test(
        String((err && err.message) || err),
      );
    }
    var waiting = null;
    function reconnect() {
      if (!waiting)
        waiting = (async function () {
          try {
            if (client.client && client.client.free) client.client.free();
          } catch (e) {}
          client.client = null;
          await client.init();
        })().finally(function () {
          waiting = null;
        });
      return waiting;
    }
    var request = client.request.bind(client);
    client.request = async function () {
      var args = arguments;
      if (waiting) await waiting;
      try {
        return await request.apply(null, args);
      } catch (err) {
        var method = String(args[1] || "GET").toUpperCase();
        var signal = args[4];
        if ((signal && signal.aborted) || !/^(GET|HEAD)$/.test(method) || (!dead(err) && !cut(err)))
          throw err;
        await reconnect();
        if (signal && signal.aborted) throw err;
        return request.apply(null, args);
      }
    };
    var connect = client.connect.bind(client);
    client.connect = function (url, protocols, headers, onopen, onmessage, onclose, onerror) {
      return connect(url, protocols, headers, onopen, onmessage, onclose, function (err) {
        if (dead(err))
          reconnect().catch(function () {});
        onerror(err);
      });
    };
    return client;
  }
  function save(transport, wisp) {
    var name = getTransport(transport);
    var url = normalizeWisp(wisp);
    localStorage.setItem(keys.transport, name);
    localStorage.setItem(keys.wisp, url);
    localStorage.setItem("proxyBackend", "studying");
    sessionStorage.setItem("activeProxyBackend", "studying");
    sessionStorage.removeItem("encodedUrl");
    if (channel)
      channel.postMessage({ type: "browser-transport-changed", transport: name, wisp: url });
    return { transport: name, wisp: url };
  }
  function reset() {
    localStorage.removeItem(keys.transport);
    localStorage.removeItem(keys.wisp);
    return save("epoxy", defaultWisp());
  }
  localStorage.setItem("proxyBackend", "studying");
  localStorage.removeItem("proxyDefaultVersion");
  window.proxyTransport = {
    keys: keys,
    createClient: createClient,
    defaultWisp: defaultWisp,
    getModule: getModule,
    getTransport: getTransport,
    getWisp: getWisp,
    normalizeWisp: normalizeWisp,
    reset: reset,
    save: save,
  };
})();
