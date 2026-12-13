// Small geometry helpers shared by the curve sampler, the tracer and the renderer.

export function segIntersect(p1, p2, p3, p4) {
    const d1x = p2.x - p1.x, d1y = p2.y - p1.y;
    const d2x = p4.x - p3.x, d2y = p4.y - p3.y;
    const den = d2x * d1y - d1x * d2y;
    if (Math.abs(den) < 1e-12) return null;
    const ex = p3.x - p1.x, ey = p3.y - p1.y;
    const t = (d2x * ey - ex * d2y) / den;
    const u = (d1x * ey - d1y * ex) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { t, u, x: p1.x + t * d1x, y: p1.y + t * d1y };
}

export function segPointDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = a.x + t * dx, qy = a.y + t * dy;
    return Math.hypot(p.x - qx, p.y - qy);
}

export function angleBetween(ax, ay, bx, by) {
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (la < 1e-9 || lb < 1e-9) return 180;
    let c = (ax * bx + ay * by) / (la * lb);
    c = c < -1 ? -1 : c > 1 ? 1 : c;
    return (Math.acos(c) * 180) / Math.PI;
}

// Crossing points between two dense polylines, reported as arc distance along `a`.
// Coarse stride first so the cost stays small, then a local refine inside the hit cells.
export function polyCross(a, b, stride = 4) {
    const out = [];
    const na = a.length, nb = b.length;
    if (na < 2 || nb < 2) return out;
    for (let i = 0; i + 1 < na; i += stride) {
        const iEnd = Math.min(i + stride, na - 1);
        const a0 = a[i], a1 = a[iEnd];
        if (Math.abs(a0.x - a1.x) + Math.abs(a0.y - a1.y) < 1e-9) continue;
        for (let j = 0; j + 1 < nb; j += stride) {
            const jEnd = Math.min(j + stride, nb - 1);
            const b0 = b[j], b1 = b[jEnd];
            if (Math.abs(b0.x - b1.x) + Math.abs(b0.y - b1.y) < 1e-9) continue;
            if (!segIntersect(a0, a1, b0, b1)) continue;
            for (let ii = i; ii < iEnd; ii++) {
                for (let jj = j; jj < jEnd; jj++) {
                    const hit = segIntersect(a[ii], a[ii + 1], b[jj], b[jj + 1]);
                    if (!hit) continue;
                    const d = a[ii].d + (a[ii + 1].d - a[ii].d) * hit.t;
                    const tb = b[jj].s + (b[jj + 1].s - b[jj].s) * hit.u;
                    out.push({
                        d, tb, x: hit.x, y: hit.y,
                        tangent: { x: b[jj + 1].x - b[jj].x, y: b[jj + 1].y - b[jj].y },
                    });
                }
            }
        }
    }
    out.sort((p, q) => p.d - q.d);
    return out;
}

// Closest approach of the path to a point, if it comes within `r` before `limit`.
export function closestApproach(a, point, r, limit) {
    let best = null;
    for (let i = 0; i + 1 < a.length; i++) {
        const p0 = a[i], p1 = a[i + 1];
        if (p0.d > limit) break;
        const dx = p1.x - p0.x, dy = p1.y - p0.y;
        const len2 = dx * dx + dy * dy;
        let t = len2 > 0 ? ((point.x - p0.x) * dx + (point.y - p0.y) * dy) / len2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = p0.x + t * dx, qy = p0.y + t * dy;
        const dist = Math.hypot(point.x - qx, point.y - qy);
        const d = p0.d + (p1.d - p0.d) * t;
        if (dist <= r && d <= limit && (!best || dist < best.dist)) best = { d, dist, x: qx, y: qy };
    }
    return best;
}
