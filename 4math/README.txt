4math copy, shitty gpt paste though i'd rather fucking die than dev for this slop
idk if this is even a paste its styling is so ass i dont even think gpt could do this 😂😂

needs node.js or python, in this folder run one of these:

  node server.js

  OR

  python -m http.server 5190 --bind 127.0.0.1

then open http://localhost:5190/

no npm install needed, if the port is taken, node server.js 8080 uses another one

index.html is the app. original/ is the unmodified source with IP tracking that swaps to an alternate branding if you're in certain locations, play count tracking, online counter, and ads. the games, icons and game list are fetched from their github, so it needs internet and their repo being up

their tracking and stuff is taken out of index.html

this has been tested a little, 2048, escape road and wheely 4 work, papa's cheeseria gets to its loading screen, the other games weren't opened, bot and chat don't work (not even my fault lol their devs cant host a chat server)

don't put this on the same domain as something with logins, the games can read that site's saved data
