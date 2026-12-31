(function () {
  var engines = {
    duckduckgo: { label: "DuckDuckGo", template: "https://duckduckgo.com/?q=%s" },
    google: { label: "Google", template: "https://www.google.com/search?q=%s" },
    brave: { label: "Brave", template: "https://search.brave.com/search?q=%s" },
    bing: { label: "Bing", template: "https://www.bing.com/search?q=%s" },
    yahoo: { label: "Yahoo", template: "https://search.yahoo.com/search?p=%s" },
    mojeek: { label: "Mojeek", template: "https://www.mojeek.com/search?q=%s" },
  };
  var order = ["duckduckgo", "google", "brave", "bing", "yahoo", "mojeek"];
  function getId(value = localStorage.getItem("proxySearchEngine") || "duckduckgo") {
    return Object.prototype.hasOwnProperty.call(engines, value) ? value : "duckduckgo";
  }
  function get(value = getId()) {
    var id = getId(value);
    return { id: id, label: engines[id].label, template: engines[id].template };
  }
  function set(value) {
    var id = getId(value);
    localStorage.setItem("proxySearchEngine", id);
    return get(id);
  }
  function buildUrl(query, value = getId()) {
    return get(value).template.replace("%s", encodeURIComponent(String(query || "").trim()));
  }
  function list() {
    return order.map(function (id) {
      return get(id);
    });
  }
  window.searchEngines = {
    key: "proxySearchEngine",
    buildUrl: buildUrl,
    get: get,
    getId: getId,
    list: list,
    set: set,
  };
})();
