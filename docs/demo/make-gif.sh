#!/usr/bin/env bash
# Turns the frames recorded by record.mjs into docs/demo.gif.
# Usage: docs/demo/make-gif.sh <workdir>   (the same workdir given to record.mjs)
set -euo pipefail
W="$1"; OUT="$(dirname "$0")/../demo.gif"
python3 - "$W/frames" <<'PY'
import json, sys
d = sys.argv[1]
f = json.load(open(f"{d}/index.json"))
end = f[-1]["t"] - 2.9          # stop before the Stop click (Ctrl+C traceback)
f = [x for x in f if x["t"] <= end]
out = ["ffconcat version 1.0"]
for i, x in enumerate(f):
    dur = (f[i + 1]["t"] - x["t"]) if i + 1 < len(f) else 1.5
    out += [f"file {x['n']}.jpg", f"duration {max(dur, 0.01):.3f}"]
out.append(f"file {f[-1]['n']}.jpg")
open(f"{d}/list.ffconcat", "w").write("\n".join(out) + "\n")
PY
ffmpeg -y -loglevel error -f concat -safe 0 -i "$W/frames/list.ffconcat" \
  -vf "fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff:max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" \
  -loop 0 "$OUT"
du -h "$OUT"
