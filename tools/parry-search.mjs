// How findable is a parry? Grid-search placements that steal a given shot.
import { sampleCurve } from '../src/curves.js';
import { trace, BOT_RADIUS } from '../src/trace.js';

const A = { x: -8, y: -1.6 }, B = { x: 8, y: -1.6 };
const bots = [{ ...A, r: BOT_RADIUS }, { ...B, r: BOT_RADIUS }];
const PARRY_INK = Number(process.env.PARRY_INK || 15);
const ANGLE = Number(process.argv[2] || 42);

function curve(o) { const s = sampleCurve(o, o.ink); return { ...o, pts: s.pts, eq: s.eq }; }

const shots = [
    { name: 'straight', family: 'line', crest: { x: 8, y: -1.6 } },
    { name: 'lob', family: 'parabola', crest: { x: 0, y: 2.6 } },
    { name: 'wave', family: 'wave', crest: { x: 1, y: 1.4 } },
];

for (const s of shots) {
    const shot = curve({ id: 'shot', owner: 0, family: s.family, anchor: A, crest: s.crest, ink: 44 });
    const base = trace({ shot, bots, walls: [] });
    let tried = 0, steals = 0, back = 0;
    for (let ax = -4; ax <= 6; ax += 1) {
        for (let ay = -4; ay <= 6; ay += 1) {
            for (const [dx, dy] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1],[2,0],[-2,0],[0,2],[0,-2]]) {
                const anchor = { x: ax, y: ay };
                const crest = { x: ax + dx * 2, y: ay + dy * 2 };
                for (const family of ['line', 'parabola']) {
                    const parry = { ...curve({ id: 'p', owner: 1, family, anchor, crest, ink: PARRY_INK }), mirror: true };
                    if (parry.pts.length < 4) continue;
                    tried++;
                    const t = trace({ shot, roads: [parry], bots, walls: [], mergeAngle: ANGLE });
                    if (t.merges.length) {
                        steals++;
                        if (t.hit && t.hit.bot === 0) back++;
                    }
                }
            }
        }
    }
    console.log(`${s.name.padEnd(9)} lands alone: ${base.hit ? base.hit.dmg : 'no'} | parry placements tried ${tried} | steal ${(100*steals/tried).toFixed(1)}% | steal + hit shooter ${(100*back/tried).toFixed(1)}%`);
}
