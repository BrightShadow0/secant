# Secant

A hotseat 1v1 duel on a coordinate plane. Every shot is a graph, the graph stays on the
board afterwards, and from then on either side can ride it.

**Play:** https://brightshadow0.github.io/secant/

No build step, no dependencies, no server. Plain ES modules and one canvas.

## What makes it its own game

Artillery on a Cartesian plane has been done: Graphwar (2010) takes a typed function as the
trajectory and the graph vanishes after the shot. Secant keeps the plane and the graphs and
changes the game around them in three ways:

1. **Shots are terrain.** The part of your graph the beam travelled stays on the board as a
   road, for the rest of the round.
2. **Any graph is a road for anyone.** Where a beam crosses a road at less than 42 degrees it
   switches onto it and follows it. Your misses are your opponent's infrastructure, and theirs
   are yours.
3. **The defender gets a move.** Each side has two parries a match. A parry is a mirror: the
   beam turns back along it, so a well placed parry can land your own shot on your own bot.

## How to play

1. Player 1 plots and fires, then player 2 does. Pass the machine between turns.
2. **Drag on the plane.** The curve leaves your bot and passes through your pointer: the
   pointer is the crest of the curve.
3. **Fire.** The beam runs along your graph until it meets a wall, a bot, or the end of your ink.
4. **Ride.** Cross a road at a shallow angle and the beam switches onto it. Merge points are
   marked while you aim.
5. **Parry.** After you fire, the defender may spend one of two parries to lay a mirror across
   the path, or let the shot land.
6. **Damage** depends on how close the beam passes to the bot: a centre hit takes 34, a graze
   takes 4. 100 HP a side. First to two rounds takes the match.

| Control | Action |
| --- | --- |
| Drag on the plane | Set the crest of the curve |
| `1` `2` `3` `4` | Line, Parabola, Corner, Wave |
| `Space` / `Enter` | Fire |
| Sound button | Mute the synthesised effects |

## The families

| Family | Ink | Shape | What it is for |
| --- | ---: | --- | --- |
| Line | 56 | `y = mx + b` | Reach and precision. Crosses almost everything steeply, so a parry can rarely catch one. |
| Parabola | 44 | `y = a(x − h)² + k` | Rises to the crest you set, then falls away. The workhorse for clearing a wall and dropping back down. |
| Corner | 44 | `y = a\|x − h\| + k` | Two straight legs. A sharp peak, so it spends less ink going over something than a parabola does. |
| Wave | 44 | `y = A sin(k(x − h)) + k` | Crests at your point and keeps rolling, so it covers the same ground twice. |

Every family is pinned to your bot and to the point you drag, so one gesture sets the whole
shape and the curve always passes through the pointer.

## The arenas

| Arena | What is in the way |
| --- | --- |
| The Shelf | Two pillars with a lip above them. The slot between the pillar tops is the door. |
| The Bowl | One parabola across the middle. It blocks the straight line twice, so clear an arm. |
| The Wave | A sine wall at chest height. Cross above the crests or below the troughs. |
| The Gate | Two pillars and a lintel. The door is the gap between the pillar tops and the lintel. |
| The Open Plane | Nothing. Practice only. |

## Balance

Every arena was swept with the real tracing code: 60 by 40 crest positions per family, per
arena, from the left spawn, with no roads on the board. The figures are the share of those
positions that land a hit on the other bot.

| Arena | Line | Parabola | Corner | Wave |
| --- | ---: | ---: | ---: | ---: |
| The Shelf | 0.0% | 4.0% | 4.2% | 5.2% |
| The Bowl | 0.0% | 3.1% | 3.5% | 3.8% |
| The Wave | 0.0% | 5.2% | 6.3% | 5.9% |
| The Gate | 0.0% | 2.0% | 2.5% | 2.4% |
| The Open Plane | 6.2% | 13.6% | 18.8% | 22.0% |

No walled arena can be won with a straight line: the sweep confirms a line from spawn to spawn
hits a wall on all four. The doors are narrow on purpose, and the live preview is what makes
them findable.

Parry strength was measured the same way, by searching 2,904 parry placements against three
known shots:

| Shot | Lands on its own | Parry placements that steal it | Of those, that hit the shooter |
| --- | --- | ---: | ---: |
| Straight line | 34 | 0.8% | 0.0% |
| Parabola lob | 34 | 13.8% | 0.3% |
| Wave | miss | 17.0% | 1.7% |

A parry almost always saves the defender and only rarely turns the shot around, which is the
intent: two parries a match, and the attacker needs four clean hits.

## How it works

```
index.html            the page
styles.css            graph paper, ink, one accent per side
src/game.js           screens, turn flow, input, HUD
src/trace.js          the beam: riding, mirrors, walls, damage
src/curves.js         the four families, sampling, equations
src/geom.js           segment maths, crossings, closest approach
src/draw.js           canvas rendering
src/arenas.js         the five planes
src/audio.js          WebAudio effects, no files
tools/sweep.mjs       the arena sweep behind the table above
tools/parry-search.mjs  the parry search behind the second table
```

The tracer walks a dense polyline of the current curve. It collects the crossings ahead of the
beam, the walls, and the closest approach to each bot, sorts them by distance travelled, and
takes the first. A road is ridden in the direction of travel, a mirror is ridden backwards, and
a wall or a bot ends the beam.

## What is not here

- No online play, no AI opponent, no saved match. Hotseat on one screen.
- No undo of a fired shot. The road it leaves is the commitment.
- The Line has no door on the four walled planes. It is the reach and anti-parry family there,
  not a finishing shot. `docs/PLAN.md` has the fix that did not make this build.

## Running it locally

ES modules will not load from `file://`, so serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## License

MIT. See [LICENSE](LICENSE).
