// Balance sweep: how much of the aiming space actually lands a hit, per arena and family.
// Run with: node tools/sweep.mjs
import { ARENAS, allWallSegs } from '../src/arenas.js';
import { sampleCurve, FAMILIES } from '../src/curves.js';
import { trace, BOT_RADIUS } from '../src/trace.js';

const BASE_INK = Number(process.argv[2] || 44);
const INK_FOR = (family) => (family === 'line' ? 56 : BASE_INK);
const GRID_X = 60;
const GRID_Y = 40;

function makeShot(arena, side, family, crest) {
    const me = arena.spawns[side];
    const ink = INK_FOR(family);
    const curve = { id: 'shot', owner: side, family, anchor: { x: me.x, y: me.y }, crest, ink };
    const s = sampleCurve(curve, ink);
    return { ...curve, pts: s.pts, eq: s.eq, truncated: s.truncated };
}

const rows = [];
for (const arena of ARENAS) {
    const walls = allWallSegs(arena);
    for (const fam of FAMILIES) {
        let tries = 0, hits = 0, best = 0, blocked = 0;
        for (let ix = 0; ix < GRID_X; ix++) {
            const x = -11 + (22 * ix) / (GRID_X - 1);
            for (let iy = 0; iy < GRID_Y; iy++) {
                const y = -7 + (14 * iy) / (GRID_Y - 1);
                const shot = makeShot(arena, 0, fam.id, { x, y });
                if (shot.pts.length < 4) continue;
                tries++;
                const bots = [{ x: arena.spawns[0].x, y: arena.spawns[0].y, r: BOT_RADIUS }, { x: arena.spawns[1].x, y: arena.spawns[1].y, r: BOT_RADIUS }];
                const t = trace({ shot, walls, bots, roads: [] });
                if (t.hit && t.hit.bot === 1) { hits++; if (t.hit.dmg > best) best = t.hit.dmg; }
                if (t.stopped === 'wall') blocked++;
            }
        }
        rows.push({
            arena: arena.name,
            family: fam.label,
            hit: ((100 * hits) / Math.max(1, tries)).toFixed(1) + '%',
            best,
            wall: ((100 * blocked) / Math.max(1, tries)).toFixed(0) + '%',
        });
    }
}

console.log('ink =', BASE_INK, '(line', INK_FOR('line') + ')');
console.table(rows);

// Straight-line check: can either side just point at the other?
for (const arena of ARENAS) {
    const walls = allWallSegs(arena);
    const [a, b] = arena.spawns;
    const shot = makeShot(arena, 0, 'line', { x: b.x, y: b.y });
    const t = trace({ shot, walls, bots: [{ ...a, r: BOT_RADIUS }, { ...b, r: BOT_RADIUS }] });
    console.log(arena.name.padEnd(16), 'straight line ->', t.hit ? 'HIT ' + t.hit.dmg : 'no (' + t.stopped + ')');
}
