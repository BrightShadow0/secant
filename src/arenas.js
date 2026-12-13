// Arenas: the fixed graph furniture. Every wall is either a graph piece (a function over
// a domain, sampled to segments) or a plain segment. Walls stop a beam dead.

const WALL_STEP = 0.1;

function graph(fn, from, to, label) {
    const segs = [];
    let prev = { x: from, y: fn(from) };
    for (let x = from + WALL_STEP; x <= to + 1e-9; x += WALL_STEP) {
        const p = { x, y: fn(x) };
        if (Number.isFinite(p.y) && Math.abs(p.y) < 20) segs.push({ a: prev, b: p });
        prev = p;
    }
    return { segs, label };
}

function seg(a, b, label) {
    return { segs: [{ a, b }], label };
}

export const ARENAS = [
    {
        id: 'shelf',
        name: 'The Shelf',
        note: 'Two pillars and a lip above them. The slot between the pillar tops is the door.',
        spawns: [{ x: -8.6, y: -2.6 }, { x: 8.6, y: -2.6 }],
        walls: [
            seg({ x: -1.3, y: -4.6 }, { x: -1.3, y: -1.7 }, 'x = \u22121.3'),
            seg({ x: 1.3, y: -4.6 }, { x: 1.3, y: -1.7 }, 'x = 1.3'),
            seg({ x: -5.2, y: 1.6 }, { x: 5.2, y: 1.6 }, 'y = 1.6'),
        ],
    },
    {
        id: 'bowl',
        name: 'The Bowl',
        note: 'One parabola across the middle. It blocks the line twice, so clear an arm.',
        spawns: [{ x: -9.2, y: -2.4 }, { x: 9.2, y: -2.4 }],
        walls: [
            graph((x) => 0.25 * x * x - 6.2, -4.6, 4.6, 'y = 0.25x² \u2212 6.2'),
        ],
    },
    {
        id: 'wave',
        name: 'The Wave',
        note: 'A sine wall at chest height. Cross it above the crests or below the troughs.',
        spawns: [{ x: -9.4, y: -2.4 }, { x: 9.4, y: -2.4 }],
        walls: [
            graph((x) => 1.0 * Math.sin(x / 1.9) - 2.4, -7, 7, 'y = sin(x/1.9) \u2212 2.4'),
        ],
    },
    {
        id: 'gate',
        name: 'The Gate',
        note: 'Two pillars and a lintel. The door is the gap between the pillar tops and the lintel.',
        spawns: [{ x: -9, y: -2.4 }, { x: 9, y: -2.4 }],
        walls: [
            seg({ x: -1.9, y: -9 }, { x: -1.9, y: -0.4 }, 'x = \u22121.9'),
            seg({ x: 1.9, y: -9 }, { x: 1.9, y: -0.4 }, 'x = 1.9'),
            seg({ x: -5.4, y: 4.6 }, { x: 5.4, y: 4.6 }, 'y = 4.6'),
        ],
    },
    {
        id: 'open',
        name: 'The Open Plane',
        note: 'Nothing in the way. A straight line is enough here.',
        spawns: [{ x: -8, y: -1.6 }, { x: 8, y: -1.6 }],
        walls: [],
    },
];

export function arenaById(id) {
    return ARENAS.find((a) => a.id === id) || ARENAS[0];
}

export function allWallSegs(arena) {
    const out = [];
    for (const w of arena.walls) for (const s of w.segs) out.push({ a: s.a, b: s.b, label: w.label });
    return out;
}

export const ARENA_IDS = ARENAS.filter((a) => a.id !== 'open').map((a) => a.id);
