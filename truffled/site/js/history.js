function getHistory() {
  var raw = localStorage.getItem("browsingHistory");
  return raw ? JSON.parse(raw) : [];
}
function addToHistory(url, title) {
  title = title || "";
  if (!url || url.indexOf("site://") === 0 || url === "about:blank") return;
  var list = getHistory();
  if (list.length > 0 && list[0].url === url) {
    if (title && list[0].title !== title) {
      list[0].title = title;
      localStorage.setItem("browsingHistory", JSON.stringify(list));
    }
    return;
  }
  list.unshift({ url: url, title: title || url, timestamp: new Date().toISOString() });
  if (list.length > 150) list.pop();
  localStorage.setItem("browsingHistory", JSON.stringify(list));
}
function clearHistory() {
  localStorage.removeItem("browsingHistory");
  renderHistoryPage();
}
function deleteHistoryItem(index) {
  var list = getHistory();
  list.splice(index, 1);
  localStorage.setItem("browsingHistory", JSON.stringify(list));
  renderHistoryPage();
}
function showHistory() {
  if (window.openHistoryTab) window.openHistoryTab(true);
}
function getHistoryQuery() {
  var input = document.getElementById("historySearchInput");
  return ((input && input.value) || "").trim().toLowerCase();
}
function getHistoryHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch (e) {
    return url;
  }
}
function useFavicon(host) {
  return !!host && !/^(example\.(com|net|org)|localhost|127\.0\.0\.1|0\.0\.0\.0)$/i.test(host);
}
function getHistoryIcon(url) {
  try {
    var u = new URL(url);
    if (!useFavicon(u.hostname)) return "";
    return "https://www.google.com/s2/favicons?sz=64&domain_url=" + encodeURIComponent(u.origin);
  } catch (e) {
    return "";
  }
}
function noIcon(wrap) {
  wrap.innerHTML = "";
  wrap.className = "history-row-icon fa-solid fa-globe";
}
function getHistoryTitle(item) {
  var title = (item.title || "").trim();
  if (title && title !== item.url && title.indexOf("http") !== 0) return title;
  return getHistoryHost(item.url);
}
function dateHeading(list) {
  if (!list.length) return "history";
  var date = new Date(list[0].timestamp);
  if (date.toDateString() === new Date().toDateString()) return "today";
  return date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}
function renderHistoryPage() {
  var list = document.getElementById("historyPageList");
  var heading = document.getElementById("historyDateHeading");
  if (!list) return;
  var q = getHistoryQuery();
  var all = getHistory();
  var rows = all.filter(function (item) {
    var title = item.title || item.url;
    var host = getHistoryHost(item.url);
    return (
      !q ||
      title.toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q) ||
      host.toLowerCase().includes(q)
    );
  });
  list.innerHTML = "";
  if (heading) heading.textContent = q ? 'results for "' + q + '"' : dateHeading(rows);
  if (rows.length === 0) {
    var empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = q ? "no matching history" : "no browsing history yet";
    list.appendChild(empty);
    return;
  }
  rows.forEach(function (item) {
    var index = all.indexOf(item);
    var row = document.createElement("div");
    row.className = "history-row";
    var iconWrap = document.createElement("span");
    iconWrap.className = "history-row-icon";
    var src = getHistoryIcon(item.url);
    if (src) {
      var icon = document.createElement("img");
      icon.src = src;
      icon.alt = "";
      icon.loading = "lazy";
      icon.referrerPolicy = "no-referrer";
      icon.addEventListener(
        "error",
        function () {
          noIcon(iconWrap);
        },
        { once: true },
      );
      iconWrap.appendChild(icon);
    } else {
      noIcon(iconWrap);
    }
    var main = document.createElement("div");
    main.setAttribute("role", "button");
    main.tabIndex = 0;
    main.className = "history-row-main";
    main.addEventListener("click", function () {
      var sel = window.getSelection();
      if (sel && sel.toString()) return;
      loadHistoryUrl(item.url);
    });
    main.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        loadHistoryUrl(item.url);
      }
    });
    var title = document.createElement("span");
    title.className = "history-row-title";
    title.textContent = getHistoryTitle(item);
    var url = document.createElement("span");
    url.className = "history-row-url";
    url.textContent = item.url;
    var time = document.createElement("span");
    time.className = "history-row-time";
    time.textContent = new Date(item.timestamp).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    var del = document.createElement("button");
    del.type = "button";
    del.className = "history-row-delete";
    del.setAttribute("aria-label", "Delete history item");
    del.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    del.addEventListener("click", function () {
      deleteHistoryItem(index);
    });
    main.appendChild(title);
    main.appendChild(url);
    row.appendChild(iconWrap);
    row.appendChild(main);
    row.appendChild(time);
    row.appendChild(del);
    list.appendChild(row);
  });
}
function displayHistory() {
  showHistory();
  renderHistoryPage();
}
function hideHistory() {}
function loadHistoryUrl(url) {
  loadNewPage(url);
}
function selectHistoryPageText() {
  var panel = document.getElementById("history-page-panel");
  if (!panel) return;
  var sel = window.getSelection();
  if (!sel) return;
  var range = document.createRange();
  range.selectNodeContents(panel);
  sel.removeAllRanges();
  sel.addRange(range);
}
function handleHistorySelectAll(event) {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "a") return;
  if (!document.body.classList.contains("history-page")) return;
  var active = document.activeElement;
  if (active && ["INPUT", "TEXTAREA"].includes(active.tagName)) return;
  if (active && active.isContentEditable) return;
  event.preventDefault();
  selectHistoryPageText();
}
document.addEventListener("DOMContentLoaded", function () {
  var input = document.getElementById("historySearchInput");
  var form = document.getElementById("history-search-form");
  var clear = document.getElementById("historySearchClear");
  if (input) input.addEventListener("input", renderHistoryPage);
  if (form)
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      renderHistoryPage();
    });
  if (clear)
    clear.addEventListener("click", function () {
      if (input) input.value = "";
      renderHistoryPage();
    });
  document.addEventListener("keydown", handleHistorySelectAll, true);
});
