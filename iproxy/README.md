iproxy source

needs node.js, in this folder run:
  npm install
  node server.js
then open http://localhost:8791/86.html

site/                    the original files, unchanged except config.js
site/config.js           uses the wisp server built into server.js, put another address here if you want
site/config.original.js  the sites own config (its server, with the password prompt)
server.js                serves site/ and runs the wisp server, only reachable from this computer

it has to be opened through a server, at the top of an address (not in a subfolder).
double-clicking 86.html **won't work.**
