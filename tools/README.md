# Test and build helpers

Run from anywhere; always point them at a **scratch copy** (never serve the repo itself). Headless Chromium draws the
3D game in software (swiftshader), a few frames a second; run one browser at a time.

| Script | What it does | Example |
|---|---|---|
| `build-artifact.sh` | Builds the claude.ai Artifact copy into a scratch folder: `main` (the owner's "Let's Play!") or `preview` (everything unlocked in the bus garage; the unlock edits exist only in the copy and the script stops if they no longer match `depot.js`) | `tools/build-artifact.sh preview /tmp/…/scratchpad/preview3d` |
| `hlib.js` | Bus-game test library: serves a folder, seeds `bus3d.save`, stubs speech (logs `SAY`/`END`/`CUT` lines), clicks Play and Drive, `jump()` to the current stop, `answer()`, `finger()`/`tap()`, `st()` (phase, question, hands state, draw calls) | used by the scripts below |
| `lib.js` | The same kind of helpers for `wheelgrid.js` and `hubbed.js` (serve, launch, `openBus`) | |
| `play1.js` | Plays one whole job on one ride (taps every hands-on moment, answers one question wrong first), screenshots, spoken lines, page errors | `DIR=<copy>/games/bus3d OUT=<shots> TYPE=taxi W=844 H=390 node tools/play1.js` |
| `legs.js` | Drives 10 stop-to-stop bus legs with the lane helper only: time per leg, bumps, how far off the yellow line | `DIR=<copy>/games/bus3d TYPE=bendy TAG=x node tools/legs.js` |
| `vlegs.js` | The same for the other rides' roadside places (taxi): leg lengths and drive times | `DIR=<copy>/games/bus3d TAG=x node tools/vlegs.js` |
| `wheelgrid.js` | The steering-wheel grid: the critics' finger paths and mirrors on phone and iPad; a pushed wheel must never steer against a mostly-sideways finger | `ROOT=<copy>/games/bus3d node tools/wheelgrid.js` |
| `hubbed.js` | Hub-mode bedtime: about 40 s left, play the bus as a child would until the goodnight and the hub's sleep scene | `ROOT=<copy of the whole app> OUT=<shots> node tools/hubbed.js` |

Test hooks needed by a script go into the scratch copy only, never into the repo.
