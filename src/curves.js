// Curve families.
//
// Every family is pinned to two points: the shooter (the anchor) and the point the
// player is dragging (the crest). One drag therefore sets the whole shape, and the
// curve always passes through the pointer, which is what makes aiming legible.

const MIN_SPAN = 0.55;
const STEP = 0.05;
const BOUND_X = 24;
const BOUND_Y = 14;

export const FAMILIES = [
    { id: 'line', label: 'Line', hint: 'Straight. The cheapest path there is.' },
    { id: 'parabola', label: 'Parabola', hint: 'Rises to the crest you set, then falls away.' },
    { id: 'corner', label: 'Corner', hint: 'Two straight legs meeting at the crest.' },
    { id: 'wave', label: 'Wave', hint: 'Crests at your point, then keeps rolling.' },
];

export function familyLabel(id) {
    const f = FAMILIES.find((x) => x.id === id);
    return f ? f.label : id;
}

function trim(n, places = 2) {
    let s = n.toFixed(places);
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s === '-0') s = '0';
    return s;
}

export function signed(n, places = 2) {
    const v = trim(Math.abs(n), places);
    return (n < 0 ? '\u2212' : '+') + ' ' + v;
}

export function plain(n, places = 2) {
    return trim(n, places).replace('-', '\u2212');
}

// Shape of a curve from its anchor and crest.
export function shapeOf(family, anchor, crest) {
    const x0 = anchor.x, y0 = anchor.y;
    const dir = crest.x < x0 ? -1 : 1;
    let span = Math.abs(crest.x - x0);
    const signedSpan = Math.max(span, MIN_SPAN) * dir;
    const px = x0 + signedSpan;
    const py = crest.y;

    if (family === 'parabola') {
        const a = (y0 - py) / (signedSpan * signedSpan);
        return {
            dir, px, py,
            fn: (x) => py + a * (x - px) * (x - px),
            eq: `y = ${plain(a, 3)}(x ${signed(-px)})² ${signed(py)}`,
        };
    }
    if (family === 'corner') {
        const a = (y0 - py) / Math.abs(signedSpan);
        return {
            dir, px, py,
            fn: (x) => py + a * Math.abs(x - px),
            eq: Math.abs(px) < 1e-9
                ? `y = ${plain(a, 2)}|x| ${signed(py)}`
                : `y = ${plain(a, 2)}|x ${signed(-px)}| ${signed(py)}`,
        };
    }
    if (family === 'wave') {
        const amp = py - y0;
        const k = (Math.PI / 2) / signedSpan;
        return {
            dir, px, py,
            fn: (x) => y0 + amp * Math.sin(k * (x - x0)),
            eq: `y = ${plain(y0)} ${signed(amp)}·sin(${plain(k, 3)}(x ${signed(-x0)}))`,
        };
    }
    const m = (py - y0) / signedSpan;
    const b = y0 - m * x0;
    return {
        dir, px, py,
        fn: (x) => m * x + b,
        eq: `y = ${plain(m)}x ${signed(b)}`,
    };
}

// Dense polyline with cumulative arc length. Stops at the ink limit or the edge of the plane.
export function sampleCurve(curve, ink) {
    const { dir, fn, eq } = shapeOf(curve.family, curve.anchor, curve.crest);
    const pts = [{ x: curve.anchor.x, y: curve.anchor.y, s: 0 }];
    let s = 0;
    let prev = pts[0];
    let x = prev.x;
    let truncated = false;
    for (let i = 0; i < 6000; i++) {
        x += STEP * dir;
        const y = fn(x);
        if (!Number.isFinite(y) || Math.abs(y) > BOUND_Y || Math.abs(x) > BOUND_X) break;
        const seg = Math.hypot(x - prev.x, y - prev.y);
        if (s + seg >= ink) {
            const t = (ink - s) / seg;
            pts.push({ x: prev.x + (x - prev.x) * t, y: prev.y + (y - prev.y) * t, s: ink });
            s = ink;
            truncated = true;
            break;
        }
        s += seg;
        const p = { x, y, s };
        pts.push(p);
        prev = p;
    }
    return { pts, total: s, dir, eq, truncated };
}

// Points in travel order, with `d` measured from the start of this leg.
export function orderFrom(pts, fromS, dirSign) {
    let i = 0;
    while (i + 1 < pts.length && pts[i + 1].s <= fromS) i++;
    const a = pts[i];
    const b = pts[Math.min(i + 1, pts.length - 1)];
    const span = b.s - a.s;
    const t = span > 1e-9 ? Math.min(1, Math.max(0, (fromS - a.s) / span)) : 0;
    const start = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s: fromS, d: 0 };
    const out = [start];
    if (dirSign > 0) {
        for (let j = i + 1; j < pts.length; j++) {
            const p = pts[j];
            const q = out[out.length - 1];
            out.push({ x: p.x, y: p.y, s: p.s, d: q.d + Math.hypot(p.x - q.x, p.y - q.y) });
        }
    } else {
        for (let j = i; j >= 0; j--) {
            const p = pts[j];
            const q = out[out.length - 1];
            if (Math.hypot(p.x - q.x, p.y - q.y) < 1e-9) continue;
            out.push({ x: p.x, y: p.y, s: p.s, d: q.d + Math.hypot(p.x - q.x, p.y - q.y) });
        }
    }
    return out;
}

export function headingAt(pts, d) {
    let i = 0;
    while (i + 1 < pts.length && pts[i + 1].d < d) i++;
    const a = pts[Math.max(0, i)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
}

export function pointAt(pts, d) {
    let i = 0;
    while (i + 1 < pts.length && pts[i + 1].d < d) i++;
    const a = pts[i];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const span = b.d - a.d;
    const t = span > 1e-9 ? Math.min(1, Math.max(0, (d - a.d) / span)) : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function sliceTo(pts, d) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
        if (pts[i].d <= d) out.push({ x: pts[i].x, y: pts[i].y });
        else {
            const p = pointAt(pts, d);
            out.push(p);
            break;
        }
    }
    return out;
}
