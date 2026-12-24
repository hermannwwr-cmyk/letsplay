#!/bin/sh
# Build a claude.ai Artifact copy of the app into a scratch folder (never inside the repo).
#   tools/build-artifact.sh main    <dir>   the owner's copy "Let's Play!"  -> <dir>/lets-play.html
#   tools/build-artifact.sh preview <dir>   "Let's Play! Preview", everything unlocked in the bus garage
#                                           (the unlock edits exist only in <dir>; they are never committed)
# Then publish <dir>/lets-play.html (or lets-play-preview.html) with the game files as supporting files
# (games/bus3d/index.html, games/bus3d/vendor/three.min.js, games/bus3d/js/*.js, games/grizzly/index.html,
# games/mrt/index.html) at the same paths, with root = <dir>.
set -e
KIND="$1"; OUT="$2"
[ -n "$KIND" ] && [ -n "$OUT" ] || { echo "usage: $0 main|preview <scratch dir>"; exit 1; }
REPO="$(cd "$(dirname "$0")/.." && pwd)"
case "$(cd "$(dirname "$OUT")" 2>/dev/null && pwd)/" in "$REPO"/*) echo "refusing to build inside the repo"; exit 1;; esac
mkdir -p "$OUT"; rm -rf "$OUT/games"; mkdir -p "$OUT/games/bus3d" "$OUT/games/grizzly" "$OUT/games/mrt"
cp -r "$REPO/games/bus3d/index.html" "$REPO/games/bus3d/vendor" "$REPO/games/bus3d/js" "$OUT/games/bus3d/"
cp "$REPO/games/grizzly/index.html" "$OUT/games/grizzly/"; cp "$REPO/games/mrt/index.html" "$OUT/games/mrt/"
if [ "$KIND" = main ]; then
  sed -e '/^<!DOCTYPE html>/d' -e '/^<\/\?html/d' -e '/^<\/\?head>$/d' -e '/^<\/\?body>$/d' -e '/^<meta /d' -e '/^<link rel=/d' "$REPO/index.html" > "$OUT/lets-play.html"
  echo "built $OUT/lets-play.html"; exit 0
fi
sed -e '/^<!DOCTYPE html>/d' -e '/^<\/\?html/d' -e '/^<\/\?head>$/d' -e '/^<\/\?body>$/d' -e '/^<meta /d' -e '/^<link rel=/d' "$REPO/index.html" \
  | sed "s|<title>Let's Play!</title>|<title>Let's Play! Preview</title>|" > "$OUT/lets-play-preview.html"
python3 - "$OUT/games/bus3d/js/depot.js" <<'PY'
import sys
f = sys.argv[1]; s = open(f).read()
def rep(a, b):
    global s
    if s.count(a) != 1: sys.exit('preview patch no longer matches (fix tools/build-artifact.sh): ' + a[:70])
    s = s.replace(a, b)
rep("cash: Math.max(0, BB.store.get('cash', 0) | 0),", "cash: Math.max(500, BB.store.get('cash', 0) | 0) /* PREVIEW BUILD ONLY */,")
rep("  const S = BB.save;\n", "  const S = BB.save;\n  try { S.upgrades.horn = true; S.upgrades.sticker3 = true; } catch (e) { /* PREVIEW BUILD ONLY: the Extras unlocked */ }\n")
rep("const partOwned = (kind, id, i) => i === 0 || S.partsOwned.includes(partKey(kind, id));", "const partOwned = (kind, id, i) => true;   // PREVIEW BUILD ONLY")
rep("const ownsVeh = (id) => !VEH_PRICE[id] || S.vehiclesOwned.includes(id) || (!!BB.callum && CALLUM_FREE.includes(id));", "const ownsVeh = (id) => true;   // PREVIEW BUILD ONLY")
rep("const own = S.paints.includes(p.id);", "const own = true;   // PREVIEW BUILD ONLY")
rep("const own = S.stickersOwned.includes(st.id),", "const own = true /* PREVIEW BUILD ONLY */,")
open(f, 'w').write(s)
PY
echo "built $OUT/lets-play-preview.html ($(grep -c 'PREVIEW BUILD' "$OUT/games/bus3d/js/depot.js") unlock edits; expect 6)"
