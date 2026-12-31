// Serves the iProxy copy and its own Wisp server, on this computer only. Run: node server.js  ->  http://localhost:8791/86.html
const http = require("http"), fs = require("fs"), path = require("path");
const { server: wisp, logging } = require("@mercuryworkshop/wisp-js/server");
logging.set_level(logging.WARN);
const root = path.join(__dirname, "site"), port = process.env.PORT || 8791;
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".jpg": "image/jpeg", ".ico": "image/x-icon" };
const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split("?")[0]); } catch { res.writeHead(400); return res.end(); }
  const file = path.join(root, p === "/" ? "86.html" : p);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { console.log("404", p); res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(data);
  });
});
// Only this page may use the Wisp server, not other websites open in the browser.
server.on("upgrade", (req, socket, head) => {
  const allowed = [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
  if (!req.url.endsWith("/wisp/") || !allowed.includes(req.headers.origin)) return socket.destroy();
  wisp.routeRequest(req, socket, head);
});
server.listen(port, "127.0.0.1", () => console.log(`iProxy: http://localhost:${port}/86.html`));
