const fs = require('fs');
const path = require('path');
const https = require('https');

const ORIGIN = 'https://rift.elit3bot.com';
const OUT = path.join(__dirname, '..', '..', 'site');

function get(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36',
        accept: '*/*'
      }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        get(new URL(res.headers.location, url).toString()).then(resolve, reject);
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('timeout')));
  });
}

async function main() {
  const listFile = process.argv[2] || path.join(__dirname, 'mirror_list.json');
  const paths = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  let ok = 0, fail = 0, next = 0;

  async function worker() {
    while (next < paths.length) {
      const item = paths[next++];
      const dest = path.join(OUT, item.replace(/^\//, '').split('?')[0]);
      if (fs.existsSync(dest) && fs.statSync(dest).size > 0) { ok++; continue; }

      fs.mkdirSync(path.dirname(dest), { recursive: true });
      try {
        const r = await get(ORIGIN + '/' + item.replace(/^\//, ''));
        if (r.status === 200) {
          fs.writeFileSync(dest, r.body);
          ok++;
        } else {
          console.error(r.status, item);
          fail++;
        }
      } catch (e) {
        console.error(item, e.message);
        fail++;
      }
      if ((ok + fail) % 100 === 0) console.error(ok, fail);
    }
  }

  await Promise.all(Array.from({ length: 8 }, worker));
  console.log('done', ok, fail);
}

main();
