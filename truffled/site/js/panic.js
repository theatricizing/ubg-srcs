function normalizePanicUrl(value) {
  var link = String(value || "").trim();
  if (!link) return "";
  if (!/^[a-z][a-z\d+.-]*:/i.test(link)) link = "https://" + link;
  try {
    var u = new URL(link);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : "";
  } catch (e) {
    return "";
  }
}
function handlePanicKey(event) {
  var key = localStorage.getItem("panicKey") || "`";
  var url = normalizePanicUrl(localStorage.getItem("panicUrl")) || "https://www.google.com/";
  if (event.key === key) {
    event.preventDefault();
    window.location.href = url;
  }
}
function panicText(key, values, fallback) {
  return (window.lang && window.lang.t(key, values, fallback)) || fallback;
}
function displayCurrentPanicKey() {
  var el = document.getElementById("currentPanicKey");
  if (!el) return;
  var key = localStorage.getItem("panicKey") || "`";
  el.textContent = panicText("settings.panic.currentKey", { key: "'" + key + "'" }, "your key: '" + key + "'");
}
function changePanicKey() {
  var hint = document.getElementById("instruction");
  if (!hint) return;
  hint.textContent = panicText("settings.panic.changeHint", {}, "click any key to change:");
  function grab(event) {
    var key = event.key;
    localStorage.setItem("panicKey", key);
    alert("panic key set to: '" + key + "'");
    window.removeEventListener("keydown", grab);
    hint.textContent = "(updated successfully)";
    displayCurrentPanicKey();
  }
  window.addEventListener("keydown", grab);
}
function displayCurrentPanicUrl() {
  var text = document.getElementById("currentPanicUrl");
  var input = document.getElementById("panicUrlInput");
  if (!text || !input) return;
  var url = normalizePanicUrl(localStorage.getItem("panicUrl")) || "https://www.google.com/";
  text.textContent = panicText("settings.panic.currentUrl", { url: url }, "your url: " + url);
  input.value = url;
}
function savePanicUrl() {
  var input = document.getElementById("panicUrlInput");
  if (!input) return;
  var url = normalizePanicUrl(input.value);
  if (!url) {
    alert("enter a valid link");
    return;
  }
  localStorage.setItem("panicUrl", url);
  alert("url saved: " + url);
  displayCurrentPanicUrl();
}
window.addEventListener("keydown", handlePanicKey);
window.addEventListener("site:languagechange", function () {
  displayCurrentPanicKey();
  displayCurrentPanicUrl();
});
window.onload = function () {
  displayCurrentPanicKey();
  displayCurrentPanicUrl();
};
