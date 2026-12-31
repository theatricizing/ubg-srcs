let k = new URLSearchParams(location.search).get("k");
if (k) localStorage.setItem("wk", k);
if (location.search.includes("reset")) { localStorage.removeItem("wk"); k = null; }
if (!k) k = localStorage.getItem("wk");
if (!k) k = prompt("Password") || "";
localStorage.setItem("wk", k);
window.IPROXY_WISP_URL = "wss://3.151.202.46.sslip.io/" + encodeURIComponent(k) + "/wisp/";
