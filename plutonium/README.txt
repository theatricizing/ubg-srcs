plutonium copy

needs node.js, in this folder run:
  node server.js
then open http://localhost:5193/

if the port is taken, node server.js 8080 uses another one.

site/ is the app, it's the compiled code, not their real source (ill get that soon idk). original/ has the files i changed, untouched, still with the tracker and ads.

only the front end is here. games, ai, music, media, vms, accounts and the proxy relay all run on their servers, so it needs internet and their site being up. signing in uses a real plutonium account.

cloudflare analytics and the ad scripts are taken out. the countdown before a game is still there

this has been tested a little:
- desktop, guest mode and the curated game list work
- 10 minutes till dawn works, bacon may die stayed blank after about 13 seconds
- proxy works with compaxy (runs on their server), ultraviolet and scramjet v1
- scramjet v2 shows the page but scripts on it broke
- their relay didn't load example.com on the last 3, wikipedia was fine
- signing in, ai, music, media, vms and chat weren't tested
