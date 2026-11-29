# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Let's Play!": an all-in-one app for a ~6–7-year-old that combines three of the owner's games behind one launcher (the "hub") with ONE shared daily play-time limit set by a grown-up. Tablet first, also iPhone.

```
index.html               the hub: storybook launcher, shared play time, grown-up settings, shared sleep scene
games/bus3d/             Little Bus Captain (the 3D bus game the hub opens; first called Bendy Bus 3D): index.html, vendor/three.min.js (three r149, MIT), js/*.js; landscape
games/bus/               the old 2D Bendy Bus, no longer opened by the hub or cached (kept for reference)
games/grizzly/index.html Grizzly and the Lemmings (20 mini games), canvas 960x540, landscape
games/mrt/index.html     MRT Math Express, DOM, portrait-phone first
icons/, manifest.webmanifest, .nojekyll   hosting (icons drawn with the hub's art: node icons/make-icons.js)
sw.js                    the service worker that makes the Home Screen app work offline
```

No build step, no dependencies; everything is drawn and synthesised in code and works offline from `file://` (Little Bus Captain needs WebGL).

The owner reviews as a player, from screenshots and a link, not from code. Report in plain language and send screenshots of visible changes.

## Commands

There is no build step, linter or test suite. The everyday commands:

- **Syntax check** (the only "lint"; a syntax error blanks the whole game): `for f in games/bus3d/js/*.js; do node -e "new Function(require('fs').readFileSync('$f','utf8'))" || echo BAD $f; done`
- **Try it:** open `index.html` (the hub) or `games/bus3d/index.html` from `file://`, or serve the folder with `python3 -m http.server`.
- **Test helpers:** `tools/` (see `tools/README.md`): play a whole job on a ride, time the drives between stops, the steering-wheel grid, hub bedtime.
- **Test a change:** copy `games/bus3d` (or the whole app, for hub tests) to a scratch folder and test the copy, never `/home/user`. Headless Playwright needs `chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })` to draw the 3D game at all (a few fps). The usual flow: seed `localStorage['bus3d.save']` (e.g. `{jobsDone: 6, questions: 14, seen: {add: true, sub: true}, vehiclesOwned: [...]}`), stub `speechSynthesis.speak` to log the lines, then click "Play" and "Drive!" with `{ force: true }` (the buttons bob, so normal clicks time out). Jump to the current stop: `const j = BB.jobs.current, s = j.stops[j.index], bay = BB.world.bayOf(s); BB.bus.setPose(bay.nose.x - bay.fwd.x * 3, bay.nose.z - bay.fwd.z * 3, bay.heading); for (let i = 0; i < 60 && !BB.bus.atStop; i++) BB.update(0.05);` and answer by tapping the `.bbq` button whose text is `BB.jobs.question.answer` (pointerdown, pointerup, click). Hub tests: open the hub's `index.html` and call `__hub.open('bus')`, then reach the game with `page.frames()`.
- **Preview build:** `tools/build-artifact.sh preview <scratch dir>` (and `main <scratch dir>` for the owner's copy) does all of this. The preview Artifact is a scratch copy of the app with the hub stripped by the `sed` line below and `<title>` "Let's Play! Preview". At the owner's request everything is unlocked in it: in the copy's `depot.js`, `ownsVeh`, `partOwned`, the paint and sticker `own` checks return true, both Extras are set (`S.upgrades.horn`, `S.upgrades.sticker3`) and the starting cash is at least 500; after copying in a changed `depot.js`, re-apply all of them and check the shop shows no price chips (the other helpers' edits can move the lines). Those edits live only in the scratch copy; never commit them, and check `grep -c "PREVIEW BUILD" games/bus3d/js/depot.js` is 0 before a release.
- **Release (after the owner says "go"):** if this release has no number yet, raise `APP_VERSION` to the next number never used before (a cancelled release's number counts as used: 17 was cancelled, so the next was 18; reusing it would skip the "Updated" card on devices that had it) in both `index.html` and `sw.js` (they must match; `sw.js` builds `VERSION` from it) and add a `CHANGELOG` entry for it in `index.html` (plain words a parent understands, newest first), push the branch, fast-forward `main` to it (`git push origin HEAD:main`), confirm the "pages build and deployment" run for that commit succeeded, then rebuild and republish the main Artifact (if this session didn't publish its files, read them with the Artifact tool first, or the publish is refused). A release that changes `relay/` also redeploys the Cloudflare Worker, which can't be reached from here: ask the owner to check on two devices (admin mode lists both).

## Published copy

`main` is served by GitHub Pages from the repo root at https://hermannwwr-cmyk.github.io/letsplay/. Every push to `main` redeploys it within a minute or two. Cloud containers usually can't reach github.io (the proxy refuses it), so confirm a deploy with the "pages build and deployment" workflow run for that commit (GitHub MCP `actions_list`). `.nojekyll` turns off Jekyll.

The owner also has a private claude.ai Artifact copy titled "Let's Play!" (https://claude.ai/artifact/3HjW7hseEgPHX7MHT1sJvp). After a change, rebuild it in a scratch folder and republish it to that URL, with the hub as the page and the game files (`games/bus3d/index.html`, `vendor/three.min.js`, `js/*.js`, `games/grizzly/index.html`, `games/mrt/index.html`) as supporting files at the same paths (the games' icons and manifests aren't needed). The host supplies the document skeleton, so strip it and the head tags from the hub:
```
sed -e '/^<!DOCTYPE html>/d' -e '/^<\/\?html/d' -e '/^<\/\?head>$/d' -e '/^<\/\?body>$/d' -e '/^<meta /d' -e '/^<link rel=/d' index.html > lets-play.html
```
Keep `<title>` and `<style>` near the top of `index.html` and each head tag on its own line, so this stays a line deletion. `sw.js` isn't needed in the Artifact (the hub only registers it on https in a top-level page, and a failed registration is ignored).

**Offline Home Screen app (`sw.js`):** a small versioned service worker, registered from `index.html` only when `location.protocol === 'https:'` and the hub is the top window (never from `file://`). On install it precaches the hub, the game files and the icons/manifest (`CORE`; the games' own icons and manifests are `EXTRA`, skipped if missing), then `skipWaiting()`; on activate it deletes every other cache and `clients.claim()`s. Pages and code (`.html`, `.js`, `.css`, `.webmanifest`, navigations) are network-first with a cache fallback, fetched with `cache: 'no-cache'` so GitHub's `max-age=600` doesn't delay a push (a cheap 304 when unchanged). An error answer (404, 503) or a network slower than 4 s falls back to the cached copy (the fresh copy still lands in the cache), so a push shows up on the next launch with a connection. Redirected responses, or ones whose URL isn't the requested file (a Wi-Fi login page), are never cached. A redirect or a different page while online is treated like an error answer (the cached copy is used). A failed install removes the empty new cache; icons and images are cache-first; the bus game's Google Font is cached at runtime in `lets-play-fonts`. Lookups ignore the query string (games load as `index.html?hub=1`). **Bump `APP_VERSION` in `sw.js` and `index.html` (with a `CHANGELOG` entry) on every release** (any change to `index.html`, `games/` or `icons/`), and add new files to `CORE`: a missing `CORE` file makes the install fail and the old copy stays. To test it locally, serve a scratch copy and relax the https check to allow `localhost` (a secure context); Playwright's `context.setOffline(true)` after a first load simulates the offline relaunch.

**Previewing before going live:** a push to `main` goes public at once, so visible changes are shown to the owner first and pushed to `main` only after they say go. Show options as screenshots (before/after sheets at phone and iPad sizes), then build the chosen one into the preview Artifact "Let's Play! Preview" (https://claude.ai/artifact/TsjDv2hfXpHCB2ba5Lv4v5; same build, with `<title>` changed to match). Meanwhile commit the work to the `claude/dazzling-albattani-67ajm8` branch (Pages doesn't serve it), then fast-forward `main` to it on approval and republish the main Artifact.

## Where the games come from

The games are copies of the owner's standalone games, plus a small "hub mode" patch in each:
- Bus: Little Bus Captain (first called Bendy Bus 3D) was built here (`games/bus3d/`, brief in `games/bus3d/SPEC.md`, partly outdated (where it and this file disagree, this file wins): the owner later chose free driving with a steering wheel and Go/Back pedals (the only control; the joystick was removed) plus an optional lane helper, left-hand traffic, two lanes each way, side-view stops with a dollhouse cut-away, three generic Singapore bus types plus five drivable vehicles (taxi, fire engine, ambulance, ice cream van, tow truck), real parts in the garage, no faces on vehicles, a written sum with pictures, a 6-minute day cycle with ~30 s of night, weather). It has no standalone repo; the old 2D bus came from the `Bendy-Bus-Game` repo's `gh-pages` branch.
- Grizzly: the `Grizzly-and-the-lemmings-game` repo's `index.html` (its CLAUDE.md documents the game in depth).
- MRT: the `MRT-GAME` repo's `index.html` (its CLAUDE.md and `tests/play.js` document and test it).

Hub mode only switches on with `?hub=1` inside an iframe (`const HUB = /[?&]hub=1\b/.test(location.search) && window.parent !== window`). Without it each copy behaves exactly like the original. To bring in a newer version of a game, re-apply that game's hub-mode code (everything guarded by `HUB`, plus the hub-only CSS) to the new file. The hub-mode code exists only here, not in the original repos. This repo starts from a single import commit, so diff `games/<game>` against the original game's file to see exactly what hub mode adds (the step-by-step history is on the `claude/dazzling-albattani-67ajm8` branch of `Bendy-Bus-Game`, where the app was first built; that branch is no longer updated).

## Hub ↔ game protocol (postMessage, always to `'*'`)

In `file://` the frames have opaque origins, so never touch `parent.document` and don't rely on storage shared between hub and game. Ignore messages that aren't objects with a `hub` string; games also check `e.source === window.parent`, and the hub checks that messages come from the current frame.

| from → to | message | when |
|---|---|---|
| game → hub | `{hub:'hello', game}` | script start; the hub closes a frame that hasn't said hello within ~6 s |
| game → hub | `{hub:'exit'}` | child taps the "all games" button |
| game → hub | `{hub:'sleep'}` | the game's own gentle bedtime ending has finished; the hub treats it as the end of the day |
| game → hub | `{hub:'stars', count}` | optional, for the stars shown on the launcher |
| game → hub | `{hub:'sound', mute, music}` | the child tapped the game's own 🔊 or 🎵: the full new shared setting (both booleans). The game applies it at once; the hub saves it (`hub-mute`, `hub-music`), updates its own icons and sends a time message straight back with it |
| hub → game | `{hub:'time', limit, left, used, share, mute, music}` | about every second, on hello, and at once whenever the sound setting changes; `left` is null and `share` 0 when the limit is off. `mute: true` = all sound off (music, effects, voice); `music: false` = music off only |
| game → hub | `{hub:'settings'}` | a grown-up tapped the game's clock chip: the hub covers the game with its times-table check, then the play-time settings |
| game → hub | `{hub:'admin'}` | a grown-up held the game's clock chip for 3 s (a ring fills round it meanwhile): the hub covers the game with the PIN keypad, then the admin panel (all devices) |
| hub → game | `{hub:'hold', on}` | `on:true` when the "turn me sideways" card or a grown-up panel (settings, admin) covers a running game, `on:false` when it goes. The game freezes (no updates, timers or speech, sound suspended) and then carries on exactly where it was. Bus re-says the line that was cut off, or the question on screen. MRT (never covered by the sideways card, but covered by the grown-up panels) hushes its voice, music and sound effects while held (its rides and walks may finish under the cover; nothing counts there) and reads an unanswered question again on release. After a grown-up panel the hub also sends a fresh time message at once, so a changed limit takes effect straight away. |
| hub → game | `{hub:'pause'}` | right before the frame is removed |

In hub mode every game: doesn't count time or touch its own play-time storage; doesn't read or write its own saved sound/music switches (it starts with sound and music on until the first time message, which comes on hello, and its buttons always show the hub's values; its 🔊 means all sound off); hides its own grown-up gear/gate/settings; shows the shared **all-games button** top-left on its start screen (a 64px cream paper circle, at least 56 CSS px on phones, fill `#fff6e0`, rim `#d9b57f`, with a 2×2 grid of rounded cards `#f26b5b` `#f5b83d` / `#5cb85c` `#4fa3e0`, bobbing gently); shows the shared clock chip look (cream pill, drawn clock, m:ss, orange with a moon in the last minute), which is for grown-ups too: a tap posts `{hub:'settings'}` and a press held 3 s posts `{hub:'admin'}`, with a green ring filling round the chip from 0.25 s (it follows the pill's shape; a finger sliding more than 40 px away cancels; only a release before 3 s counts as a tap; the chip only shows with a limit set, so with the limit off a grown-up goes back to the launcher's pill); runs its own gentle bedtime ending and then posts `sleep` once; never starts a new round once time is up; and fills the screen around its canvas with a cheap continuation of its own scene (Grizzly, Bus; no per-frame pixel reads, no CSS blur, dimmed and tinted with the picture). All three send `hello` at the end of their setup.

- **Grizzly:** the menu gear spot becomes the all-games button (grown by `hubExitR()` on small screens, with the "N min" chip moved along). Both time chips (the in-game `drawPlayClock` m:ss chip and the menu's "N min" chip) report where they were drawn (`hubClockAt()`, which also draws the hold ring); a press on one starts `hubPress` instead of a button or swipe, `hubClockTick()` in the frame loop posts `admin` at 3 s, a release before posts `settings`. Round games check `lastTurn()` before starting a new round: once `timeUp()`, the next finished turn gets a sleepy "Goodnight!" card and line, then `sleep` (Grizzly's own sleep scene and speech never show in hub mode). Continuous action games (Leap, Rafts, Bounce, Boop, Catch, Stack) freeze their difficulty and tips once time is up and say goodnight at a calm moment about `CONT_GRACE` (35 s) after zero, never mid-jump; `BEDTIME_GRACE` (150 s) is the last safety net. The backdrop (`hubBackdrop()`/`paintHubBackdrop()`) is a half-resolution canvas repainted at most twice a second: canopy or sky on top, meadow below, and on phones a vertical gradient of the scene's layers (`hubSideStops()`). The main loop's update/render is wrapped in try/catch so one error can't freeze the game.
- **MRT:** `#homeClock` becomes the all-games button (inline SVG), and the all-games button also shows on the end screens. The game screen's `#clock` chip takes the grown-up tap / 3 s hold (the ring is a fixed `svg.hub-ring` laid over it, so `showClocks()` rewriting the chip every second doesn't wipe it); `hubHeld` (from `{hub:'hold'}`) makes `quiet()` true. In hub mode `<html>` gets a `hub` class for layout tweaks that fit the hub's inset iPhone frame (about 390×763). Its "2 more stops" flow starts at 60 s left (at once if a ride starts with 60 s or less), so its bedtime ride usually ends before zero; the train always says goodnight (also when time runs out on the start screen or a normal end screen, after "Hooray!"), and `sleep` is posted ~7 s into the sleepy end screen. Direction signs on the start picker and at interchanges take two taps: the first lights the sign and speaks where it goes, the second takes it. On sideways screens the game screen splits into station (left, sized by `fitScene()`) and question (right) with no scrolling.
- **Bus (Little Bus Captain, `games/bus3d/`):** three.js scene, classic scripts sharing `window.BB` (core, fleet, world, bus, jobs, depot, ui, main). Opens on its own home screen (title, the child's bus, one big Play button to the garage, a friends count, the Book tile bottom-left and the wish card bottom-right); the garage has the ride (bus types and the other vehicles), colour, number, parts shop and settings (fuel is filled at the pump in the depot yard, jobs.js). Hub mode: clock chip (the HUD's and the garage's, `U.makeClock()`/`clockPress()` in ui.js: the grown-up tap / 3 s hold, the ring is a fixed `svg.bbu-hring`), last-minute warning between stops (never during a question; `BB.jobs.busy()`), the sky eases to night in the last minute, goodnight after the stop in progress, or after the job-done banner (a trophy is shown and said in full first) (passengers walk off, lights off, "Goodnight, bus!") then `sleep` once; never starts a new job after time is up. `{hub:'stars'}` = jobs done. Hold and a hidden page freeze the loop and `BB.later` timers; use `BB.later`/`BB.cancelLater`/`BB.wait` for new timers. The all-games button (with a "Home" tag) is on the game's home screen only; the driving HUD's and garage's Home tiles go back to that home screen.

## Little Bus Captain (`games/bus3d/`)

About 17,000 lines of classic `<script>`s (not ES modules, which fail from `file://`) sharing one global `window.BB`, loaded in this order by `index.html`: `vendor/three.min.js` (global `THREE`), `core.js`, `landmarks.js`, `fleet.js`, `world.js`, `bus.js`, `hands.js`, `jobs.js`, `depot.js`, `ui.js`, `net.js`, `events.js`, `main.js`. Each file adds its own CSS through `BB.css`. Modules talk through an event bus (`BB.on(name, fn)` / `BB.emit(name, data)`); grep `BB.emit('` for the full list.

### Modules (details in `games/bus3d/NOTES.md`)

Read the matching section of `games/bus3d/NOTES.md` before changing a module, and update it in the same commit.

- **core.js:** event bus, `BB.store`/`BB.save` (one saved object, `bus3d.save`), `BB.mk` mesh merging, `BB.pic` icons, sound and music, speech (`BB.say`), hold-aware timers (`BB.later`/`BB.cancelLater`/`BB.wait`, `BB.setHeld()`), hub mode (`BB.HUB`, `BB.hub`), Christmas by date (`BB.xmas`, 1 Dec–6 Jan, no setting).
- **fleet.js:** the three bus types and five other rides (`BB.fleet.build`), ten-frame seats, paint via a shader patch.
- **world.js:** the town on a road graph (left-hand traffic, two lanes each way), about 79 stops (one about every 30 road units per kerb) and about 168 roadside places for the other rides, the depot with the fuel pump, landmarks, colliders, day cycle and weather, and the town's life (walkers, town cars, boats; the rule: nothing pops in or out in plain view).
- **bus.js:** driving, the lane helper (corners at nearly full speed), parking into a bay, fuel (`C.fuelPerUnit` 1/1800, about every 6 jobs), cameras (chase and the planned side-view stop camera), parts and stickers.
- **hands.js:** the hands-on moments (`BB.hands.run`); switched off at bus stops (`HANDS_ON = false` in jobs.js), on for the other rides and for refuelling.
- **jobs.js:** jobs, questions (numbers 0–10, fair add/take-away mix, difficulty follows the child), stop names, the job-done banner (tickets, trophy every 5 jobs), passenger friends, special trips, the fuel pump, playing together.
- **depot.js:** the garage (My ride, Shop, Settings), coins, the wish (saving up for the next ride).
- **ui.js / main.js:** the driving HUD (steering wheel, pedals, cues), home screen, boot, renderer and adaptive quality, main loop, hub-mode bedtime.
- **net.js:** automatic multiplayer over the owner's Cloudflare relay (`relay/`), friends' rides, shared weather.
- **landmarks.js / events.js:** the landmark art kit; busy-town events (one at a time, never near a stop or during a question).

Performance budget for older iPads: about 25–50 draw calls and up to ~100k triangles; no new objects in per-frame code (see "Performance" in NOTES.md).

## The hub (`index.html`) (details in `docs/hub.md`)

One canvas in the Grizzly paper-cut style, one IIFE (`GAMES`/`ORDER`, `playTime`, art kit, `layout()`, one `draw…Place()` per game, then the frame lifecycle). Read `docs/hub.md` before changing it.

- **Launcher:** three places on paper islands; tap a place to open its game in a frame. Grizzly and Bus need landscape ("Turn me sideways!" card; it covers a running game if the device is turned upright).
- **Play time:** `hub-limit` (default 15; Off/10/15/20/30) and `hub-play` (`{day, used, extra}`); counts only while a game frame shows; the sky follows the share used; bedtime ends the day with the shared sleep scene.
- **Grown-ups:** no cog. Tap the time pill (or a game's clock chip) → times-table check → settings. Hold it 3 s → PIN **8888** → admin panel for every device (`ADMIN_PIN` in `index.html` and in `relay/wrangler.toml` [vars]; change both together). Admin changes reach every device online through the relay's `/family/all` channel, which every device on the live app joins (no family code: the owner's choice).
- **Versions:** `APP_VERSION` + `CHANGELOG` (matching `sw.js`), the "Updated to version N" card and "What's new".
- **Test hook:** `window.__hub` (`open`, `exit`, `state`, `playTime`, `modal`, `settings`, `admin`, `family`, …).

## Testing

No test suite in this repo. Verify with headless Playwright (`require('playwright')` is preinstalled in cloud sessions), serving the folder with `python3 -m http.server` or loading `file://`. Useful sizes: iPad 1180×820, 1024×768, 820×1180; iPhone 390×844, 844×390, 375×667.
- Seed bedtime states with `page.addInitScript(() => { localStorage.setItem('hub-limit','20'); localStorage.setItem('hub-play', JSON.stringify({day, used: 1130, extra: 0})) })`; `hub-limit` `'0'` turns the limit off.
- The MRT suite (`node tests/play.js` in the MRT-GAME repo) still runs against a copy of `games/mrt/index.html` placed next to that `tests/` folder (with its `icons/` and manifest), proving standalone behaviour is unchanged. Its `play()` helper and the `change`/`cab` checks must tap direction and interchange signs twice (first tap lights, second goes), and the `bedtime` check now expects 2 questions when a ride starts with 30 s left.
- Hold: open Bus or Grizzly landscape, then `page.setViewportSize` to portrait; while covered, the bus's `BB.bus.pos` and Grizzly's canvas and `__game.music.step` must not change, and nothing is spoken.
- Each game's own test hooks still work inside the frame (`frame.evaluate`): Grizzly `window.__game`, Little Bus Captain `window.BB` (`BB.bus.input = {analog, throttle, steer}`, `BB.bus.setPose`, `BB.jobs`, `BB.depot`, `BB.world.setDayTime/setWeather`). Headless Chromium renders the 3D bus in software at a few fps; check smoothness on a real iPad.
- Never commit test hooks or shortened timers.

## Future work

- A heartbeat from the games (`{hub:'alive'}` about once a second), so the hub can show its own way back if a game hangs after saying hello. It needs changes in all three games and the hub, so it isn't done yet.
- The improvements made to the game copies here (e.g. the bus's shuffled answers, Grizzly's no-new-round bedtime) haven't been carried back to the standalone game repos.

## Design constraints

Gentle for young kids: no game over, no timers except the grown-up's daily limit, which never cuts a child off mid-turn. Pre-readers: big targets, minimal text, spoken names. Touch first. Original characters, tunes and sounds; no copied TV-cartoon looks, real MRT/bus chimes or operator branding. Paper-cut storybook look: flat shapes, a darker crescent on the lower right, rims in a deeper tone, no black outlines.
