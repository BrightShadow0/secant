# Secant: the plan, and the audit of the plan

Built overnight on 14 December 2026, from the Graph War build and its audit.

## The ask

Sheldon, on WhatsApp at 12:23 AM: "just turn that graph game thing into a unique new idea using
audit and online sources and make a new unique game". Two pieces of steering followed: the core
stays A against B, two sides against each other, and the graphing stays. The game should still
live on a coordinate plane and be built out of graphs, the way Graph War is. What has to be new
is the game around them.

The shape of the delivery is the one he set for the last overnight build: a plan, an audit of
that plan, the build, repo housekeeping, then an audit over UI, features and presentation, and a
list of what to improve.

## What the last audit said

Graph War's own next-run list, written on 12 December, ended with parry bots: "a parry bot would
reflect an incoming beam rather than shoot, so the pick becomes a read on your opponent". That is
the thread this game pulls. In Graph War the defender has no action at all; the geometry is the
whole defence. So the new game gives the defender a graph of their own.

## What already exists (checked before committing to a concept)

| Game | Year | What it does | Why Secant is not it |
| --- | --- | --- | --- |
| [Graphwar](https://www.graphwar.com/) | 2010 | Type a function, the graph is your trajectory, it disappears after the shot. Obstacles, HP, teams. On Steam since 2022. | Secant keeps the graph on the board as terrain, and the defender can act. |
| [Function Battle](https://functionbattle.netlify.app/) | 2026 | Mobile version of the same idea, function keypad, pass and play, online rooms. | Same as above, plus no parries and no persistent graphs. |
| Graph War (Sheldon's, Dec 2026) | 2026 | Aim a straight line, it reflects off fixed graph walls. Six bots, five maps. | No deflection by either side, no graph authorship, no persistence. |
| [Khet / Deflexion](https://en.wikipedia.org/wiki/Khet_(game)) | 2005 | Laser chess: move mirrored pieces, fire, the beam reflects, hit the pharaoh. | Pieces on a grid, not graphs; the beam never rides a curve. |
| [Inky](https://github.com/andrewkreisher/inky) | 2024 | Draw the path your projectile will follow, ink budget, 1v1 online. | Freehand paths, they do not persist, no functions, no parries. |
| [Ink Rally](https://slopnest.com/games/ink-rally/) | 2026 | Drag straight lines that a ball bounces off, three lines at a time. | Real time ball game, straight lines only, no graphs. |
| Bulwink, Chalk, Draw to Goal | 2025-26 | Draw a shield or a ramp, physics reacts. | Drawing, not plotting; single player or physics toys. |

The one thing nobody in that list does: **a graph you fire stays on the board, and the next beam
to cross it, from either side, rides it.** That is the game.

## The game

**Secant.** Two bots on a coordinate plane. A turn is: plot a graph, fire, and the other side may
spend a parry to steal it.

- **Plotting.** Every family is pinned to your bot and to the point you drag, so one gesture sets
  the whole shape and the curve passes through your pointer. The pointer is the crest.
- **Four families.** Line, Parabola, Corner, Wave. Same ink for the three curves, more for the
  line because a straight path is the shortest one.
- **Shots become roads.** The travelled part of your graph stays for the rest of the round, capped
  at three per side. A beam that crosses a road at under 42 degrees switches onto it and rides it
  in the direction it was going.
- **Parries are mirrors.** Each side gets two a match. A parry is a curve laid after the shot is
  committed; a shallow crossing turns the beam back along the mirror, so the defender can put the
  shot into the shooter.
- **Damage by proximity.** A centre hit is 34, a graze is 4, 100 HP a side, first to two rounds.
- **Readable aiming.** The full path, the merge points, the damage and the ink cost are all shown
  while you drag. Graph War hid everything past the first bend; that was its tension and its
  frustration. Here the tension comes from the opponent's parry instead of from the dark.

## Auditing the plan

The plan above is what shipped. These are the things the first version got wrong, found by
running the tracer rather than by reading it.

1. **A parry could never hit the shooter.** The first rule was that a beam rides any curve in the
   direction it was already going. A function of x can only carry a beam forward in x, so a parry
   could only ever push a shot sideways. The 2,904 placement search found 13.8% of parries
   stealing a lob and 0.0% returning it. Parries are now mirrors: the beam turns back along the
   curve. That moved the return rate to 0.3% on a lob and 1.7% on a wave.
2. **Damage was measured at the edge of the circle, not the closest approach.** Every hit was
   scoring 0 to 5 because the tracer reported the point where the path first entered the bot's
   radius. Fixed, and now a straight shot scores 34 instead of 5.
3. **A beam running along a wall passed through it.** The wall on The Shelf was collinear with
   both spawns, so the intersection test found a parallel pair and returned nothing. Parallel
   overlap is now a hit, and the arena was rebuilt with pillars instead of a flat ledge.
4. **The Bowl was unwinnable in practice.** Its arms ran to ±6.5, so clearing them meant clearing
   y = 6.2 at the edge of the plane. The sweep showed 0.3%. Shortened to ±4.6 and dropped to
   y = 0.25x² − 6.2, and it now sits at 3.1% to 3.8% depending on the family.
5. **The Gate's door was 1.4 units tall.** 1.3% across the board. The pillar tops came down to
   −0.4 and the lintel went up to 4.6, which puts it at 2.0% to 2.5%: still the hardest plane,
   which is where it should be, but findable while dragging.
6. **The plan claimed the line was a general-purpose family.** The sweep says otherwise: 0.0% on
   all four walled planes, because a straight line either crosses the wall or misses the bot.
   Rather than delete the family, it now has the two jobs the numbers actually support: 56 ink
   instead of 44, so it is the reach tool, and the lowest parry-catch rate on the board (0.8%),
   so it is the shot a defender cannot steal. The fix that did not make this build is asymmetric
   spawns, which would give the line a lane of its own.
7. **The parry budget was a guess.** Two each was picked before any numbers existed. The search
   says a parry steals 14% to 17% of placements on a curved shot, so two parries is roughly two
   saves, against the four clean hits a side needs. That is the pacing the plan wanted, and it
   held up.

## What is in the build

- Four arenas plus a practice plane, each wall labelled with its equation.
- Four curve families, one drag each, with a live equation readout and an ink meter.
- The riding rule, with merge points marked as circles for roads and diamonds for mirrors.
- Two parries a side, laid after the shot is committed, with a live reroute preview.
- Damage by proximity, floating damage numbers, screen shake, synthesised sound.
- Best of three with a scoreboard, a practice range with no opponent, and a how-to-play screen.
- Keyboard and touch: drag to plot, number keys for the family, space to fire.

## Next

1. **Asymmetric spawns.** Give the Line a door on at least one walled plane.
2. **A shot history strip.** The last four equations per side, so a player can see what they
   tried. It was on Graph War's next list too, and it is more useful here because roads persist.
3. **A "what the parry would have done" replay.** After a parry is spent, show the path the shot
   would have taken without it. It teaches the mirror rule faster than losing does.
4. **Road decay.** Three roads a side is a hard cap; fading the oldest after four turns would keep
   the board readable without the cliff.
5. **Per-family parry shapes.** Right now a parry can be any family. Restricting each side to two
   parry families would make the pick a read, which is the thing the last audit asked for.

## What breaks first if it grows

- **The trace budget.** The tracer walks a dense polyline and re-crosses it against every road.
  Four roads is fine at 60fps; twenty would need a spatial index.
- **Three or four players.** Roads would need owners per pair, and a beam that rides a road would
  need to know whose turn it is to take the damage.
- **Mirror chains.** A mirror reverses the beam, and a reversed beam can meet another mirror. The
  loop guard is ten switches; a board full of mirrors would start hitting it.
- **The 42 degree rule.** It is invisible until a shot behaves unexpectedly. A tutorial that
  draws the angle at the crossing would carry it.
