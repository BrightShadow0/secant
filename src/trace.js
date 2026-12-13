// The tracer.
//
// A beam always travels along a curve. It leaves the shooter's graph, and the first
// other graph it meets at a shallow angle takes it: the beam switches onto that curve
// and rides it, in the direction it was already heading. A steep crossing is ignored.
// Walls stop it, a bot stops it and takes damage.

import { polyCross, closestApproach, angleBetween } from './geom.js';
import { orderFrom, headingAt, sliceTo, pointAt } from './curves.js';

export const MERGE_ANGLE = 42;
export const GRACE = 1.8;
export const BOT_RADIUS = 0.85;

export function damageFor(dist, r = BOT_RADIUS) {
    const t = Math.max(0, 1 - dist / r);
    return Math.round(34 * Math.pow(t, 0.7));
}

export function trace({ shot, roads = [], walls = [], bots = [], grace = GRACE, mergeAngle = MERGE_ANGLE }) {
    const budget = shot.ink;
    const ridden = new Set([shot.id]);
    let curve = shot;
    let fromS = 0;
    let dirSign = 1;
    let traveled = 0;
    let shotUsed = 0;
    let hit = null;
    let stopped = 'ink';
    const merges = [];
    const path = [{ x: shot.pts[0].x, y: shot.pts[0].y }];

    for (let guard = 0; guard < 10; guard++) {
        const ord = orderFrom(curve.pts, fromS, dirSign);
        const left = budget - traveled;
        if (left <= 0.02 || ord.length < 2) { stopped = 'ink'; break; }

        const events = [];

        for (const w of walls) {
            for (let i = 0; i + 1 < ord.length; i++) {
                if (ord[i].d > left) break;
                const hitSeg = segHit(ord[i], ord[i + 1], w.a, w.b);
                if (hitSeg !== null) events.push({ kind: 'wall', d: ord[i].d + (ord[i + 1].d - ord[i].d) * hitSeg });
            }
        }

        for (const o of roads) {
            if (ridden.has(o.id)) continue;
            for (const c of polyCross(ord, o.pts)) {
                if (c.d <= left) events.push({ kind: 'curve', d: c.d, curve: o, tb: c.tb, x: c.x, y: c.y, tangent: c.tangent });
            }
        }

        for (let bi = 0; bi < bots.length; bi++) {
            const b = bots[bi];
            const near = closestApproach(ord, b, b.r || BOT_RADIUS, left);
            if (near && !(bi === shot.owner && traveled + near.d < grace)) {
                events.push({ kind: 'bot', d: near.d, bot: bi, dist: near.dist });
            }
        }

        events.sort((p, q) => p.d - q.d);

        let switched = false;
        for (const e of events) {
            if (e.kind === 'bot') {
                appendTo(path, ord, e.d);
                traveled += e.d;
                hit = { bot: e.bot, dist: e.dist, dmg: damageFor(e.dist, bots[e.bot].r || BOT_RADIUS), at: pointAt(ord, e.d) };
                stopped = 'bot';
                break;
            }
            if (e.kind === 'wall') {
                appendTo(path, ord, e.d);
                traveled += e.d;
                stopped = 'wall';
                break;
            }
            const head = headingAt(ord, e.d);
            const a1 = angleBetween(head.x, head.y, e.tangent.x, e.tangent.y);
            const a2 = angleBetween(head.x, head.y, -e.tangent.x, -e.tangent.y);
            const best = Math.min(a1, a2);
            if (best <= mergeAngle) {
                appendTo(path, ord, e.d);
                traveled += e.d;
                if (curve === shot && !merges.length) shotUsed = traveled;
                merges.push({ at: { x: e.x, y: e.y }, angle: best, mirror: !!e.curve.mirror });
                curve = e.curve;
                fromS = e.tb;
                // A road carries the beam on the way it was already going. A parry
                // is a mirror: it turns the beam back along itself.
                dirSign = e.curve.mirror ? (a2 < a1 ? 1 : -1) : (a2 < a1 ? -1 : 1);
                ridden.add(e.curve.id);
                switched = true;
                break;
            }
        }
        if (stopped === 'bot' || stopped === 'wall') break;
        if (!switched) {
            const last = ord[ord.length - 1];
            const d = Math.min(left, last.d);
            appendTo(path, ord, d);
            traveled += d;
            if (curve === shot && !merges.length) shotUsed = traveled;
            stopped = d >= left - 1e-6 ? 'ink' : 'end';
            break;
        }
    }

    if (shotUsed === 0) shotUsed = traveled;
    return { path, hit, stopped, merges, traveled, shotUsed, outOfInk: stopped === 'ink' };
}

function segHit(p, q, a, b) {
    const d1x = q.x - p.x, d1y = q.y - p.y;
    const d2x = b.x - a.x, d2y = b.y - a.y;
    const den = d2x * d1y - d1x * d2y;
    if (Math.abs(den) < 1e-12) {
        // A beam running along a wall still hits it.
        const len2 = d1x * d1x + d1y * d1y;
        if (len2 < 1e-12) return null;
        const off = Math.abs((a.x - p.x) * d1y - (a.y - p.y) * d1x) / Math.sqrt(len2);
        if (off > 0.05) return null;
        const ta = ((a.x - p.x) * d1x + (a.y - p.y) * d1y) / len2;
        const tb = ((b.x - p.x) * d1x + (b.y - p.y) * d1y) / len2;
        const lo = Math.max(0, Math.min(ta, tb));
        const hi = Math.min(1, Math.max(ta, tb));
        return lo <= hi ? lo : null;
    }
    const ex = a.x - p.x, ey = a.y - p.y;
    const t = (d2x * ey - ex * d2y) / den;
    const u = (d1x * ey - d1y * ex) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return t;
}

function appendTo(path, ord, d) {
    const pts = sliceTo(ord, d);
    for (const p of pts) {
        const last = path[path.length - 1];
        if (last && Math.hypot(p.x - last.x, p.y - last.y) < 1e-6) continue;
        path.push({ x: p.x, y: p.y });
    }
}
