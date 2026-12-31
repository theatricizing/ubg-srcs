const http = require('http')
const https = require('https')
const fs = require('fs')
const path = require('path')

const port = process.argv[2] || 5194
const site = path.join(__dirname, 'site')
const host = 'truffled.lol'

const mime = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  wasm: 'application/wasm'
}

function pick(headers, names) {
  const out = { host }
  for (const n of names) if (headers[n]) out[n] = headers[n]
  return out
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}

function end(res, code, msg) {
  if (res.headersSent) return res.destroy()
  res.writeHead(code, { 'Content-Type': 'text/plain' })
  res.end(msg)
}

function sendFile(req, res, file, url) {
  const size = fs.statSync(file).size
  const headers = {
    'Content-Type': mime[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
    'Accept-Ranges': 'bytes'
  }
  if (url !== '/' && url !== '/index.html' && url !== '/search.html') {
    headers['Cross-Origin-Embedder-Policy'] = 'credentialless'
    headers['Cross-Origin-Opener-Policy'] = 'same-origin'
    headers['Cross-Origin-Resource-Policy'] = 'cross-origin'
  }

  let code = 200
  let opts = {}
  let length = size
  const range = (req.headers.range || '').match(/^bytes=(\d+)-(\d*)$/)
  if (range) {
    const from = Number(range[1])
    const to = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    if (from <= to) {
      code = 206
      opts = { start: from, end: to }
      length = to - from + 1
      headers['Content-Range'] = `bytes ${from}-${to}/${size}`
    }
  }

  headers['Content-Length'] = length
  res.writeHead(code, headers)
  if (req.method === 'HEAD') return res.end()
  fs.createReadStream(file, opts).on('error', () => res.destroy()).pipe(res)
}

function fromTruffled(req, res) {
  const headers = pick(req.headers, [
    'accept', 'accept-encoding', 'accept-language', 'content-type', 'content-length',
    'if-modified-since', 'if-none-match', 'if-range', 'range', 'user-agent'
  ])
  const r = https.request({ host, path: req.url, method: req.method, headers }, (up) => {
    const h = { ...up.headers }
    for (const n of ['connection', 'keep-alive', 'transfer-encoding', 'alt-svc', 'set-cookie', 'strict-transport-security']) delete h[n]
    if (h.location) h.location = h.location.replace('https://' + host, '')
    res.writeHead(up.statusCode, h)
    up.on('error', () => res.destroy())
    up.pipe(res)
  })
  r.on('error', () => end(res, 502, 'truffled is down or you have no internet'))
  res.on('close', () => r.destroy())
  req.pipe(r)
}

const server = http.createServer((req, res) => {
  let url
  try {
    url = decodeURIComponent(req.url.split('?')[0])
  } catch {
    return end(res, 400, 'bad url')
  }
  if (url[0] !== '/' || url.includes('\0')) return end(res, 400, 'bad url')

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (url.startsWith('/api/')) return fromTruffled(req, res)
    return end(res, 405, 'nope')
  }

  const file = path.join(site, url.endsWith('/') ? url + 'index.html' : url)
  if (!file.startsWith(site + path.sep)) return end(res, 403, 'nope')

  if (isFile(file)) sendFile(req, res, file, url)
  else if (isFile(file + '.html')) sendFile(req, res, file + '.html', url)
  else fromTruffled(req, res)
})

server.on('upgrade', (req, socket, head) => {
  socket.on('error', () => socket.destroy())
  if (!req.url.startsWith('/wisp/')) return socket.destroy()
  if (req.headers.origin !== 'http://' + req.headers.host) return socket.destroy()

  const headers = pick(req.headers, [
    'sec-websocket-key', 'sec-websocket-version', 'sec-websocket-protocol', 'sec-websocket-extensions'
  ])
  headers.connection = 'Upgrade'
  headers.upgrade = 'websocket'

  const r = https.request({ host, path: '/wisp/', headers })
  r.on('upgrade', (up, wisp, first) => {
    const lines = ['HTTP/1.1 101 Switching Protocols']
    for (let i = 0; i < up.rawHeaders.length; i += 2) lines.push(up.rawHeaders[i] + ': ' + up.rawHeaders[i + 1])
    socket.write(lines.join('\r\n') + '\r\n\r\n')
    socket.write(first)
    wisp.write(head)
    wisp.on('error', () => socket.destroy())
    wisp.on('close', () => socket.destroy())
    socket.on('close', () => wisp.destroy())
    wisp.pipe(socket)
    socket.pipe(wisp)
  })
  r.on('response', () => socket.destroy())
  r.on('error', () => socket.destroy())
  r.end()
})

server.on('error', (e) => {
  console.log(e.code === 'EADDRINUSE' ? `port ${port} is taken, try node server.js 8080` : e.message)
  process.exit(1)
})

server.listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
