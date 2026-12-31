rift copy

needs node.js, in this folder run:
  node server.js
then open http://127.0.0.1:51837/

keep port 51837 (localhost/127.0.0.1 is what gate.js treats as local, and launch.js's dev redirect points at that port).

to host it on another port: node server.js 9000 (the server side is fine with that, just don't put it on a public hostname unless you also proxy the php endpoints, see below).

site/ is the app (unchanged except local-patch.js added in index.html). Anything not in site/ is fetched from rift.elit3bot.com, so it needs internet and their site being up.

btw most of the stuff is fetched from their server. they have heavy obfuscation and anti-tamper and this is probably a paste anyways so im not wasting my time on that

source-reconstructed/ has the deobfuscated js, decrypted games.json/apps.json, and the tools used
