'use strict';

var http = require('http');
var https = require('https');
var fs = require('fs');
var path = require('path');
var tls = require('tls');
var URL = require('url').URL;

var PORT = Number(process.argv[2] || process.env.PORT || 51837);
var HOST = '127.0.0.1';
var ORIGIN = 'https://rift.elit3bot.com';
var SITE = path.join(__dirname, 'site');

var MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.dat': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8'
};

var HOP = ['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailers', 'transfer-encoding', 'upgrade'];

function findFile(pathname) {
  if (!pathname || pathname === '/') return path.join(SITE, 'index.html');
  var decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (e) {
    return null;
  }
  var p = path.normalize(path.join(SITE, decoded));
  if (!p.startsWith(path.normalize(SITE + path.sep))) return null;
  try {
    var st = fs.statSync(p);
    if (st.isFile()) return p;
    if (st.isDirectory()) {
      var idx = path.join(p, 'index.html');
      if (fs.existsSync(idx)) return idx;
    }
  } catch (e) {}
  return null;
}

function sendFile(req, res, file) {
  var st = fs.statSync(file);
  var ext = path.extname(file).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': st.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

function fixCookies(list) {
  if (!list) return list;
  return list.map(function (c) {
    return c.replace(/;\s*Domain=[^;]*/ig, '').replace(/;\s*Secure/ig, '');
  });
}

function proxy(req, res) {
  var target = new URL(req.url, ORIGIN);
  var headers = {};
  for (var k in req.headers) headers[k] = req.headers[k];
  headers.host = target.host;
  headers.origin = ORIGIN;
  headers.referer = ORIGIN + '/';
  delete headers['accept-encoding'];
  for (var i = 0; i < HOP.length; i++) delete headers[HOP[i]];

  var up = https.request({
    hostname: target.hostname,
    port: 443,
    method: req.method,
    path: target.pathname + target.search,
    headers: headers,
    timeout: 60000
  }, function (r) {
    var out = {};
    for (var k in r.headers) out[k] = r.headers[k];
    for (var i = 0; i < HOP.length; i++) delete out[HOP[i]];
    if (out['set-cookie']) out['set-cookie'] = fixCookies(out['set-cookie']);
    if (out.location) out.location = out.location.replace(/^https:\/\/rift\.elit3bot\.com/i, '');
    if (out['content-security-policy']) {
      out['content-security-policy'] = out['content-security-policy'].replace(
        "frame-src 'self' https: blob:",
        "frame-src 'self' http://127.0.0.1:51837 http://localhost:51837 https: blob:"
      );
    }
    res.writeHead(r.statusCode || 502, out);
    r.pipe(res);
  });

  up.on('timeout', function () {
    up.destroy(new Error('timeout'));
  });
  up.on('error', function (err) {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end('upstream error: ' + err.message);
  });
  req.pipe(up);
}

var server = http.createServer(function (req, res) {
  var pathname = '/';
  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch (e) {}

  var file = findFile(pathname);
  if (file && (req.method === 'GET' || req.method === 'HEAD')) {
    try {
      return sendFile(req, res, file);
    } catch (e) {
      res.writeHead(500);
      return res.end('static error');
    }
  }
  proxy(req, res);
});

server.on('upgrade', function (req, socket, head) {
  var host = new URL(ORIGIN).hostname;
  var up = tls.connect({ host: host, port: 443, servername: host }, function () {
    var raw = req.method + ' ' + req.url + ' HTTP/1.1\r\n';
    var headers = {};
    for (var k in req.headers) headers[k] = req.headers[k];
    headers.host = new URL(ORIGIN).host;
    headers.origin = ORIGIN;
    for (var k in headers) {
      var v = headers[k];
      if (Array.isArray(v)) {
        for (var j = 0; j < v.length; j++) raw += k + ': ' + v[j] + '\r\n';
      } else {
        raw += k + ': ' + v + '\r\n';
      }
    }
    raw += '\r\n';
    up.write(raw);
    if (head && head.length) up.write(head);
    up.pipe(socket);
    socket.pipe(up);
  });

  function stop() {
    try { socket.destroy(); } catch (e) {}
    try { up.destroy(); } catch (e) {}
  }
  up.on('error', stop);
  socket.on('error', stop);
  up.on('close', stop);
  socket.on('close', stop);
});

server.listen(PORT, HOST, function () {
  console.log('http://' + HOST + ':' + PORT + '/');
});
