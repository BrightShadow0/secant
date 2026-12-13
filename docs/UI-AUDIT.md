# Secant: the audit of the build

Written after playing the live build at 1280x720 on 14 December 2026. The plan and the audit of
the plan are in [PLAN.md](PLAN.md); this is the pass over what actually shipped.

## What the pass covered

Title card, how-to-play card, a plotted shot with the damage preview, the parry step with a catch
and with a miss, and the board after a parry resolved. Console was clean: no errors, no warnings.

## What it gets right

- The plot gesture is the whole game and it reads. Drag anywhere, the curve passes through the
  pointer, the equation is spelled out in the dock, the ink meter fills as the curve grows, and
  the damage lands on the target before the shot is committed.
- The rules are taught at the moment they bite. A shallow crossing shows a merge marker and the
  button changes from "Lay it anyway" to "Parry"; a steep one says "No catch: this crosses too
  steeply" instead of quietly wasting a parry.
- Roads and mirrors persist with their equations on the board, so the state of the match is
  legible at a glance without a scoreboard.
- The paper-and-ink look is a different register from Graph War's dark synthwave. The two games
  do not read as the same product.

## What was wrong, and what changed

1. **Roads and mirrors looked identical.** Both were solid light curves in the owner's colour.
   Mirrors now draw dashed. The merge marker is a diamond for a mirror and a circle for a road.
2. **The parry button said "Lay it anyway" before anything was drawn,** and looked like an
   enabled primary button while it was disabled. It now reads "Parry" until a curve exists, and a
   disabled primary is pale with muted text.
3. **Nothing said whose turn it was** beyond a thin ring on the HP panel and one line of hint
   text. The top bar now carries "Player 1 to plot" / "Player 2 to parry" / "resolving" in the
   active side's colour.
4. **The HP panels floated over the top corners of the plane** and hid part of the grid. They are
   now their own row above the board. The canvas comes first in the document, so both rows are
   pinned explicitly; without that the board took the wrong row and collapsed.
5. **The ink meter was four pixels tall with an eleven pixel number,** and the ink limit is what
   decides whether a shot reaches. It is now 9px with a 12px count, and a curve that dies at the
   limit turns red, reads "out of ink" in the dock, and is marked on the board with a dashed tick
   and the words at the point it died.
6. **Arena walls wore the same equation style as the players' roads,** so terrain read as
   something a player had fired. Walls now draw with a paper casing and their equation sits in a
   dark filled chip. Roads stay as bare coloured text.
7. **Repeating a shot stacks roads and labels.** Three roads of the same shape printed the same
   equation on top of itself. The label is now drawn once per shape. The underlying behaviour is
   left alone on purpose: a second identical curve merges onto the first one almost immediately
   and stalls short, and that is the road rule doing its job.

## What the numbers say

The arena sweep and the parry search are in [PLAN.md](PLAN.md). The two figures that shaped the
build: no walled arena can be won with a straight line, and a parry steals 14% to 17% of
placements against a curved shot but only 0.8% against a straight one. That is why the Line keeps
a role as the anti-parry shot even though it cannot reach a bot through a wall.

## Not verified

- The round-end and match-end cards. The live pass did not play a round to zero HP, so those two
  screens are unexercised.
- The mobile layout. The dock stacks below 760px, but it has not been driven on a real phone, and
  a drag-to-plot gesture on touch is the thing most likely to need work.
- The ink limit on a shot that is also truncated by a wall, where the "out of ink" marker and the
  wall stop compete for the same end point.

## Improvements, in order

1. Show the crossing angle at the merge marker, so the 42 degree rule is visible instead of
   mysterious.
2. Arm then fire, so one click cannot commit a permanent road.
3. A shot history strip: the last four equations per side.
4. Road decay after four turns instead of the hard cap of three.
5. One line in the practice range saying nothing shoots back.
6. Asymmetric spawns so the Line has a door on one walled plane.
7. A phone pass on the touch drag, with a two-step confirm for the aim.
8. Per-family parry shapes, so the parry pick becomes a read on the opponent.
