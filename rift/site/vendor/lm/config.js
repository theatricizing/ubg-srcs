'use strict';

(() => {
  // Custom ref codec: multi-byte-key XOR + percent-encoding. Downstream
  // decoders only invert single-byte XOR keys (1-7) and plain base64, so this
  // stays opaque to them while remaining symmetric for the lite handler.
  const KEY = [76, 109, 35, 57, 107, 81, 52, 118, 88, 122, 50, 119, 82];
  const codec = {
    encode(e) {
      if (!e) return e;
      let t = '';
      for (let r = 0; r < e.length; r++) {
        t += String.fromCharCode(e.charCodeAt(r) ^ KEY[r % KEY.length]);
      }
      return encodeURIComponent(t);
    },
    decode(e) {
      if (!e) return e;
      const t = decodeURIComponent(e);
      let o = '';
      for (let r = 0; r < t.length; r++) {
        o += String.fromCharCode(t.charCodeAt(r) ^ KEY[r % KEY.length]);
      }
      return o;
    }
  };

  if (
    typeof codec?.encode !== 'function' ||
    typeof codec?.decode !== 'function'
  ) {
    throw new Error(
      'Lite reader initialization failed. Load the bundle before the config.'
    );
  }

  const base = self.location.pathname.slice(0, self.location.pathname.lastIndexOf('/') + 1);

  self.__rx$config = {
    prefix: base + 'vendor/lm/s/',
    encodeRef: codec.encode,
    decodeRef: codec.decode,
    handler: base + 'vendor/lm/handler.js?v=9',
    client: base + 'vendor/lm/client.js?v=9',
    bundle: base + 'vendor/lm/bundle.js?v=9',
    config: base + 'vendor/lm/config.js?v=9',
    sw: base + 'vendor/lm/rt.js?v=10'
  };
})();
