// Serves site/. No npm install needed. Change the port with: node server.js 8080
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, 'site');
const port = Number(process.argv[2] || process.env.PORT) || 5193;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.wasm': 'application/wasm'
};

const server = http.createServer((req, res) => {
  const fail = (code, text) => {
    res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(text);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, 'method not allowed');

  let name;
  try { name = decodeURIComponent(req.url.split('?')[0]); } catch { return fail(400, 'bad url'); }
  if (name.includes('\0')) return fail(400, 'bad url');
  if (name.endsWith('/')) name += 'index.html';

  // never serve anything outside this folder
  let file = path.join(root, name);
  if (!file.startsWith(root + path.sep)) return fail(403, 'forbidden');

  fs.stat(file, (err, info) => {
    if (err || !info.isFile()) {
      if (path.extname(name)) return fail(404, 'not found');
      // app routes have no file, so they get the app itself
      file = path.join(root, 'index.html');
      info = fs.statSync(file);
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
});

server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE'
    ? `port ${port} is already in use, try: node server.js ${port + 1}`
    : err.message);
  process.exit(1);
});
server.listen(port, '127.0.0.1', () => console.log(`open http://localhost:${port}/`));
