const http = require('http')
const https = require('https')
const fs = require('fs')
const path = require('path')

const PORT = 8185
const HOST = 'studies.elkdistrict.help'
const ORIGIN = `http://localhost:${PORT}`
const site = path.join(__dirname, 'site')

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
}

const pages = ['', 'studies', 'movies', 'music', 'web', 'apps', 'ai', 'chat', 'account', 'settings', 'terms']

function forward(req) {
  return https.request({
    host: HOST,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: HOST }
  })
}

function proxy(req, res) {
  const out = forward(req)

  out.on('response', r => {
    res.writeHead(r.statusCode, r.headers)
    r.on('error', () => res.destroy())
    r.pipe(res)
  })

  out.on('error', err => {
    console.log(req.url, err.message)
    if (res.headersSent) return res.destroy()
    res.writeHead(502, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ error: "couldn't reach zenith" }))
  })

  res.on('close', () => out.destroy())
  req.pipe(out)
}

async function games(res) {
  try {
    const r = await fetch(`https://${HOST}/api/zenith-games`)
    const list = await r.text()
    res.writeHead(r.status, { 'content-type': 'application/json' })
    res.end(list.replaceAll(`https://${HOST}/play`, `${ORIGIN}/play`))
  } catch (err) {
    console.log('games', err.message)
    res.writeHead(502)
    res.end()
  }
}

const server = http.createServer((req, res) => {
  let url
  try {
    url = decodeURIComponent(req.url.split('?')[0])
  } catch {
    res.writeHead(400)
    return res.end()
  }

  if (url === '/api/zenith-games') return games(res)

  if (url.startsWith('/api/') || (req.method !== 'GET' && req.method !== 'HEAD')) {
    return proxy(req, res)
  }

  if (!path.extname(url) && pages.includes(url.split('/')[1])) url = '/studies.html'

  const file = path.join(site, url)
  if (!file.startsWith(site + path.sep)) {
    res.writeHead(403)
    return res.end()
  }

  fs.readFile(file, (err, data) => {
    if (err) return proxy(req, res)
    res.writeHead(200, {
      'content-type': types[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-cache'
    })
    res.end(data)
  })
})

server.on('upgrade', (req, socket, head) => {
  const out = forward(req)

  out.on('upgrade', (r, remote, remoteHead) => {
    const lines = ['HTTP/1.1 101 Switching Protocols']
    for (let i = 0; i < r.rawHeaders.length; i += 2) {
      lines.push(r.rawHeaders[i] + ': ' + r.rawHeaders[i + 1])
    }
    socket.write(lines.join('\r\n') + '\r\n\r\n')
    socket.write(remoteHead)
    remote.write(head)

    remote.on('error', () => socket.destroy())
    remote.on('close', () => socket.destroy())
    socket.on('close', () => remote.destroy())
    remote.pipe(socket)
    socket.pipe(remote)
  })

  out.on('response', () => socket.destroy())
  out.on('error', () => socket.destroy())
  socket.on('error', () => out.destroy())
  out.end()
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`${ORIGIN}/studies.html`)
})
