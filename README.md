# Let's Play! 🚌🐻🛗🚆

Four kids' games in one app, for children around 6–7, played mostly on a tablet:

| | Game | What it is |
|---|---|---|
| 🚌 | **Little Bus Captain** | Drive your own Singapore-style bus (bendy, double-decker or single-decker) around a 3D town; at each stop count who gets on and off and answer an adding or taking-away sum (numbers up to 10). Earn coins for paint, stickers and real bus parts. |
| 🐻 | **Grizzly and the Lemmings** | 20 gentle mini games: catching, counting, adding and taking away with pictures, mazes, puzzles and more. |
| 🚆 | **MRT Train** | Ride a real MRT line and answer adding and taking-away questions (numbers up to 10) as passengers get on and off. |
| 🛗 | **Little Lift** | Run the lift in a 3D block of flats: press the big floor buttons to fetch people, count who gets in and out (numbers up to 10), take friends to the floor they ask for, and earn coins for lift colours, buttons, lights, wallpaper and bells. |

Play it at **https://hermannwwr-cmyk.github.io/letsplay/** (on an iPad: Safari → Share → Add to Home Screen), or open `index.html`, tap a picture, and play. Every game has a round cream "all games" button (four coloured squares) on its start screen to come back.

## One play-time limit for all four

A grown-up sets a single daily limit that covers all four games together (15 minutes a day unless changed).

- **Settings:** tap the timer on the home screen or in any game. A times-table question keeps children out. Then choose Off, 10, 15, 20 or 30 minutes, give "+5 minutes today", or "Start today again".
- **Admin mode (every device at once):** hold the timer for 3 seconds and enter the PIN (8888). You see every device with the app (with the minutes it has left) and can change one or all of them; online devices update within a second or two, even mid-game.
- **What counts:** time only counts while a game is open, not on the home screen.
- **Sky clock:** the sky in the home screen and the games goes from morning to evening to night as the time is used up.
- **Ending:** no game ever stops mid-question. In the last minute each game says it's getting sleepy. When the time is up, the child finishes the current turn, sees that game's goodnight, and then everyone (Grizzly, the lemmings, the bus, the lift and the train) is asleep under the stars until tomorrow or until a grown-up adds time.

Like any web page, this can be undone by clearing the browser's site data. For a hard lock, use the device's own screen-time controls.

## Files

| Path | What it is |
|---|---|
| `index.html` | The home screen ("hub"): the storybook world, the shared play-time limit, the grown-up settings and the bedtime scene |
| `games/bus3d/` | Little Bus Captain (3D) |
| `games/bus/` | The old 2D Bendy Bus (no longer used) |
| `games/grizzly/index.html` | Grizzly and the Lemmings |
| `games/mrt/index.html` | MRT Math Express |
| `games/lift/` | Little Lift (3D) |
| `sw.js` | Keeps a copy of the app for the offline Home Screen app (raise `APP_VERSION` here and in `index.html` on every release) |
| `relay/` | The small Cloudflare server for playing together and for admin mode |
| `tools/` | Test and build helpers for developers |
| `docs/hub.md`, `games/bus3d/NOTES.md`, `games/lift/NOTES.md` | Detailed notes for developers |

No build step, no downloads: everything is drawn and synthesised in code, and it works offline from `file://`. Added to the Home Screen from the published page, it keeps a copy of itself (a service worker, `sw.js`), so after the first launch with a connection it opens without one too, and picks up a new version the next time it's opened online. Each game still works on its own when opened directly.
