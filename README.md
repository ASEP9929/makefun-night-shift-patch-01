# Night Shift Operator: Retro-Futuristic Mission Patch

[![make.fun](https://make.fun/badge/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e)
[![rank](https://make.fun/badge/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e/ASEP9929/makefun-night-shift-patch-01/rank.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e)
[![reward](https://make.fun/badge/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e/ASEP9929/makefun-night-shift-patch-01/reward.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e)

Entry for [Night Shift Operator: Retro-Futuristic Mission Patch](https://make.fun/bounty/u-tidy-panda-57-1115-night-shift-operator-retro-f06b832e) on make.fun.

A single dependency-free program (`main.ts`) that draws a high-contrast
retro-futuristic mission patch for an autonomous night-shift AI operator:
a robot operator silhouetted against a cream moon, a tilted orbit ring with
a small satellite, screen-print stars and horizon stripes, and ring
lettering reading NIGHT SHIFT / OPERATOR with an EST. 2026 date pill.
Shapes are rasterised into a supersampled buffer, downsampled for smooth
edges, and encoded as PNG using only Node's built-in zlib — the 5x7 bitmap
font is hand-drawn in the source.

## Run

```sh
node main.ts
```

Writes `/output/entry.png` (1024x1024 PNG, well under 1 MiB).
Set `ENTRY_OUT` or pass a path argument to write somewhere else,
e.g. `ENTRY_OUT=./entry.png node main.ts`.
