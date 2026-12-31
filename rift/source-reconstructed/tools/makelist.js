const fs = require('fs');
const path = require('path');

const base = [
  'index.html', 'launch.js', 'config.js', 'net.js', 'guard.js', 'gate.js', 'app.js', 'welcome.js',
  'home-widgets.js', 'styles.css', 'rift.css', 'manifest.json', 'favicon.ico', 'tos.html', 'dmca.html',
  'ban.html', 'games.dat', 'apps.dat', 'rift-worker.js', 'retro-tools.js', 'retro-bowl.html',
  'vendor/bm/alpha-http.mjs', 'vendor/bm/alpha.mjs', 'vendor/bm/index.js', 'vendor/bm/transport.mjs',
  'vendor/ct/api.js', 'vendor/ct/inject.js',
  'vendor/lm/bundle.js', 'vendor/lm/config.js',
  'vendor/s1/relay.all.js', 'vendor/s1/relay.wasm.js',
  'vendor/s2/relay.js', 'vendor/s2/relay.wasm',
  'assets/outfit.woff2', 'assets/fa-solid.woff2', 'assets/fa-brands.woff2', 'assets/cloak.woff2',
  'assets/logo.webp', 'assets/rift-wordmark.png', 'assets/w.svg', 'assets/oakridge-chime.wav',
  'assets/icon-192.png', 'assets/icon-512.png',
  'assets/app-icons/reddit.png', 'assets/app-icons/x.png', 'assets/app-icons/facebook.png',
  'assets/app-icons/chatgpt.png', 'assets/app-icons/gemini.png', 'assets/app-icons/gauth.png',
  'assets/app-icons/whatsapp.svg', 'assets/app-icons/telegram.jpg', 'assets/app-icons/spotify.svg'
];

const data = path.join(__dirname, '..', 'data');
const games = JSON.parse(fs.readFileSync(path.join(data, 'games.json'), 'utf8'));
const apps = JSON.parse(fs.readFileSync(path.join(data, 'apps.json'), 'utf8'));

const files = new Set(base.map((f) => '/' + f));

for (const g of games) {
  if (g.image && !/^https?:/.test(g.image)) files.add('/' + g.image.replace(/^\//, ''));
}

for (const a of apps) {
  if (a.img && !/^https?:/.test(a.img)) files.add('/' + a.img.replace(/^\//, ''));
  if (a.icon && a.icon.startsWith('assets/')) files.add('/' + a.icon);
}

fs.writeFileSync(path.join(__dirname, 'mirror_list.json'), JSON.stringify([...files], null, 1));
console.log(files.size);
