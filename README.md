# Doodle Pond

[Play in your browser](https://doodle-pond-dissu.patientberry4.chatgpt.site)

**Online room** lets 2–8 friends play draw-and-guess on separate devices. Pick a nickname, create a room, and share the invite or six-character code. The host starts the game and each player draws once in each of three rounds. Two players get six turns in total. Scores carry over between rounds. Type your guesses in the room chat. Each correct guess earns 50–100 points based on time remaining, and the artist earns 30 points for each person who solves it. Scores reset for a rematch.

| Level | Time per turn | First hint after | Max letters revealed |
| --- | --- | --- | --- |
| Easy | 90 seconds | 22.5 seconds | 60% |
| Medium | 60 seconds | 21 seconds | 50% |
| Hard | 40 seconds | 20 seconds | One third |

Letters appear one at a time for all guessers. Easy starts with the first letter. Other positions are randomized once per turn. The letter limit rounds up, always leaving at least one blank until you solve the word or the turn ends.

Anyone with the code can join the lobby or a finished match. Share it with people you trust. Select a player to mute their messages locally. The host can also remove players. Keep personal information out of room chat.

**Solo and pass-and-play** let you finish a squiggle, send your drawing floating on the pond and hear it as a melody. Two players can secretly finish the same line on one device and reveal both versions together. The browser keeps up to 12 drawings when local storage is available.

[Download the offline edition](https://github.com/Dissu33/doodle-noodle/raw/refs/heads/main/dist/Doodle-Pond.html) for solo and same-device play.

## Run locally

Use Node.js 24. There are no third-party runtime dependencies.

```sh
npm start
```

Open [localhost:3000](http://localhost:3000) in two tabs. Make a room in one, join with a different nickname in the other, then start a match. Set PORT, HOST or ROOM_DB to override the defaults. For a local network game, use the host device’s LAN address on both devices.

```sh
npm test
```

## Project structure

- `dist/` contains the browser game. The multiplayer interface lives in `party.js` and `party.css`. Run `python bundle.py` after changing solo mode to rebuild the offline HTML.
- `rooms.mjs` handles the room API, word selection, deadlines, turn changes, chat, scoring and access checks. Clients poll the API for changes. A static file server alone cannot run multiplayer.
- `server.mjs` and `local-db.mjs` run the API with SQLite. Keep the SQLite file on persistent storage.
- `npm run build` generates a Worker module at `dist/server/index.js` for a deployment with a D1 binding named `DB`. Apply the SQL migration in `drizzle/` before serving requests.

Rooms retain the latest 48 chat events and the current drawing on the server. Players who stop checking in are removed after 75 seconds when another player checks in. Rooms expire after two hours of inactivity. Expired rows are cleaned up on subsequent room creation. Treat invites like private group links. There are no user accounts or public lobbies.

## Fonts

Caveat and Nunito are distributed under the SIL Open Font License. Both license files are included in `dist`.
