const fs = require('fs');
const crypto = require('crypto');

const KEY_A = 'RiftKeY-a91f3c7d';
const SUFFIX = 'Qz82mPx-4e6b1d0f';

function decryptDat(input, output) {
  const raw = fs.readFileSync(input);
  const buf = Buffer.from(raw.toString('utf8').trim(), 'base64');
  const salt = buf.subarray(0, 16);
  const iv = buf.subarray(16, 28);
  const ct = buf.subarray(28);

  const key = crypto.createHash('sha256')
    .update(salt.toString('base64') + KEY_A + SUFFIX, 'utf8')
    .digest();

  const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const out = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);

  fs.writeFileSync(output, out);
  console.log(input, '->', output, out.length);
  return out;
}

if (require.main === module) {
  try {
    decryptDat(process.argv[2], process.argv[3]);
  } catch (e) {
    console.error(e.message);
  }
}

module.exports = { decryptDat, KEY_A, SUFFIX };
