// Canvas renderer. Everything is drawn in world units (the plane), with a
// letterboxed transform so the aspect never distorts.

export const COLORS = ['#1d4ed8', '#c2410c'];
const SOFT = ['#93a9e8', '#e8a887'];
const PAPER = '#f7f4ec';
const GRID = '#e2dcc9';
const GRID_MAJOR = '#d2cab4';
const AXIS = '#b3a98f';
const INK = '#232019';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const WORLD = { x0: -12, x1: 12, y0: -8, y1: 8 };

export function createBoard(canvas) {
    const ctx = canvas.getContext('2d');
    let scale = 40;
    let ox = 0;
    let oy = 0;
    let w = 800;
    let h = 600;

    function resize() {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = Math.max(1, rect.width);
        h = Math.max(1, rect.height);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const s = Math.min(w / (WORLD.x1 - WORLD.x0), h / (WORLD.y1 - WORLD.y0));
        scale = s;
        ox = w / 2 - ((WORLD.x0 + WORLD.x1) / 2) * s;
        oy = h / 2 + ((WORLD.y0 + WORLD.y1) / 2) * s;
    }

    const sx = (x) => ox + x * scale;
    const sy = (y) => oy - y * scale;
    const toWorld = (px, py) => ({ x: (px - ox) / scale, y: (oy - py) / scale });

    function line(pts, style, width, dash = null, alpha = 1) {
        if (!pts || pts.length < 2) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(sx(pts[0].x), sy(pts[0].y));
        for (let i = 1; i < pts.length; i++) ctx.lineTo(sx(pts[i].x), sy(pts[i].y));
        ctx.stroke();
        ctx.restore();
    }

    function label(text, x, y, color, align = 'center', size = 10, alpha = 0.9) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `${size}px ${MONO}`;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        const pad = 3;
        const tw = ctx.measureText(text).width;
        ctx.fillStyle = PAPER;
        const bx = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
        ctx.fillRect(bx - pad, y - size / 2 - 2, tw + pad * 2, size + 4);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
        ctx.restore();
    }

    function paper() {
        ctx.fillStyle = PAPER;
        ctx.fillRect(0, 0, w, h);
    }

    function grid() {
        ctx.save();
        ctx.lineWidth = 1;
        for (let x = WORLD.x0; x <= WORLD.x1; x++) {
            ctx.strokeStyle = x % 5 === 0 ? GRID_MAJOR : GRID;
            ctx.beginPath();
            ctx.moveTo(sx(x), sy(WORLD.y0));
            ctx.lineTo(sx(x), sy(WORLD.y1));
            ctx.stroke();
        }
        for (let y = WORLD.y0; y <= WORLD.y1; y++) {
            ctx.strokeStyle = y % 5 === 0 ? GRID_MAJOR : GRID;
            ctx.beginPath();
            ctx.moveTo(sx(WORLD.x0), sy(y));
            ctx.lineTo(sx(WORLD.x1), sy(y));
            ctx.stroke();
        }
        ctx.strokeStyle = AXIS;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx(WORLD.x0), sy(0));
        ctx.lineTo(sx(WORLD.x1), sy(0));
        ctx.moveTo(sx(0), sy(WORLD.y0));
        ctx.lineTo(sx(0), sy(WORLD.y1));
        ctx.stroke();

        ctx.fillStyle = '#a2987f';
        ctx.font = `10px ${MONO}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (let x = -10; x <= 10; x += 5) {
            if (x === 0) continue;
            ctx.fillText(String(x), sx(x), sy(0) + 4);
        }
        ctx.textAlign = 'left';
        for (let y = -5; y <= 5; y += 5) {
            if (y === 0) continue;
            ctx.fillText(String(y), sx(0) + 5, sy(y) - 5);
        }
        ctx.restore();
    }

    function chip(text, x, y) {
        ctx.save();
        ctx.font = `9.5px ${MONO}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(text).width;
        const padX = 5;
        const hgt = 15;
        const bx = x - padX;
        const by = y - hgt / 2;
        ctx.fillStyle = INK;
        if (ctx.roundRect) {
            ctx.beginPath();
            ctx.roundRect(bx, by, tw + padX * 2, hgt, 3);
            ctx.fill();
        } else {
            ctx.fillRect(bx, by, tw + padX * 2, hgt);
        }
        ctx.fillStyle = PAPER;
        ctx.fillText(text, x, y + 0.5);
        ctx.restore();
    }

    function walls(segs) {
        for (const pass of [0, 1]) {
            for (const s of segs) {
                ctx.save();
                ctx.strokeStyle = pass === 0 ? PAPER : INK;
                ctx.lineWidth = pass === 0 ? Math.max(4.6, scale * 0.13) : Math.max(2.2, scale * 0.065);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(sx(s.a.x), sy(s.a.y));
                ctx.lineTo(sx(s.b.x), sy(s.b.y));
                ctx.stroke();
                ctx.restore();
            }
        }
        // one label per wall group, at its middle
        const seen = new Set();
        for (const s of segs) {
            if (!s.label || seen.has(s.label)) continue;
            seen.add(s.label);
        }
        const groups = new Map();
        for (const s of segs) {
            if (!s.label) continue;
            if (!groups.has(s.label)) groups.set(s.label, []);
            groups.get(s.label).push(s);
        }
        for (const [text, list] of groups) {
            const mid = list[Math.floor(list.length / 2)];
            chip(text, sx(mid.a.x) + 8, sy(mid.a.y) - 13);
        }
    }

    function roads(list, activeOwner) {
        for (const r of list) {
            const c = COLORS[r.owner];
            // A parry is a mirror: dashed, so it never reads as a road.
            const dash = r.mirror ? [7, 5] : null;
            line(r.pts, c, Math.max(1.8, scale * 0.055), dash, r.owner === activeOwner ? 0.46 : 0.34);
        }
        const seen = new Set();
        for (const r of list) {
            if (!r.eq) continue;
            // Two shots of the same family and shape land on top of each other, so
            // label the shape once instead of stacking the same equation three times.
            if (seen.has(r.eq)) continue;
            seen.add(r.eq);
            const p = r.pts[Math.floor(r.pts.length * 0.35)];
            if (!p) continue;
            // Lift the second side's label so two graphs running close together do not
            // print their equations on top of each other.
            const lift = r.owner === 1 ? 23 : 11;
            label(r.eq, sx(p.x), sy(p.y) - lift, COLORS[r.owner], 'center', 9.5, 0.62);
        }
    }

    function preview(trace, color, alpha = 0.85) {
        if (!trace) return;
        line(trace.path, color, Math.max(1.6, scale * 0.045), [5, 5], alpha);
        if (trace.hit) {
            const p = trace.hit.at;
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.9;
            ctx.beginPath();
            ctx.arc(sx(p.x), sy(p.y), Math.max(8, scale * 0.22), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            label(`−${trace.hit.dmg}`, sx(p.x), sy(p.y) - Math.max(16, scale * 0.4), color, 'center', 12, 0.95);
        }
        for (const m of trace.merges || []) {
            ctx.save();
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.9;
            ctx.lineWidth = 1.5;
            const r = Math.max(4, scale * 0.1);
            const cx = sx(m.at.x), cy = sy(m.at.y);
            ctx.beginPath();
            if (m.mirror) {
                ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy);
                ctx.closePath();
            } else {
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
            }
            ctx.stroke();
            ctx.restore();
        }
        const last = trace.path[trace.path.length - 1];
        if (last && trace.outOfInk) {
            ctx.save();
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.9;
            ctx.lineWidth = 2;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(sx(last.x), sy(last.y) - 11);
            ctx.lineTo(sx(last.x), sy(last.y) + 11);
            ctx.stroke();
            ctx.restore();
            label('out of ink', sx(last.x), sy(last.y) - 20, color, 'center', 10, 0.95);
        }
        if (last && !trace.hit) {
            ctx.save();
            ctx.strokeStyle = color;
            ctx.globalAlpha = 0.5;
            ctx.lineWidth = 1.4;
            const r = 4;
            ctx.beginPath();
            ctx.moveTo(sx(last.x) - r, sy(last.y) - r);
            ctx.lineTo(sx(last.x) + r, sy(last.y) + r);
            ctx.moveTo(sx(last.x) + r, sy(last.y) - r);
            ctx.lineTo(sx(last.x) - r, sy(last.y) + r);
            ctx.stroke();
            ctx.restore();
        }
    }

    function beam(trace, color, progress) {
        if (!trace) return;
        const path = trace.path;
        if (path.length < 2) return;
        const lens = [0];
        let total = 0;
        for (let i = 1; i < path.length; i++) {
            total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
            lens.push(total);
        }
        const target = total * Math.min(1, progress);
        const shown = [{ x: path[0].x, y: path[0].y }];
        for (let i = 1; i < path.length; i++) {
            if (lens[i] <= target) shown.push(path[i]);
            else {
                const t = (target - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]);
                shown.push({
                    x: path[i - 1].x + (path[i].x - path[i - 1].x) * t,
                    y: path[i - 1].y + (path[i].y - path[i - 1].y) * t,
                });
                break;
            }
        }
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 16;
        line(shown, color, Math.max(2.4, scale * 0.075), null, 1);
        ctx.restore();
        const head = shown[shown.length - 1];
        if (head && progress < 1) {
            ctx.save();
            ctx.fillStyle = color;
            ctx.shadowColor = color;
            ctx.shadowBlur = 18;
            ctx.beginPath();
            ctx.arc(sx(head.x), sy(head.y), Math.max(3, scale * 0.09), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    function bots(list) {
        list.forEach((b, i) => {
            const c = COLORS[i];
            const r = Math.max(9, scale * 0.34);
            ctx.save();
            ctx.beginPath();
            ctx.arc(sx(b.x), sy(b.y), r, 0, Math.PI * 2);
            ctx.fillStyle = c;
            ctx.globalAlpha = 0.14;
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.lineWidth = 2.2;
            ctx.strokeStyle = c;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(sx(b.x), sy(b.y), r * 0.34, 0, Math.PI * 2);
            ctx.fillStyle = c;
            ctx.fill();
            ctx.restore();
            label(i === 0 ? 'P1' : 'P2', sx(b.x), sy(b.y) + r + 11, c, 'center', 9.5, 0.7);
        });
    }

    function floats(list) {
        for (const f of list) {
            const t = f.life;
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, t));
            ctx.fillStyle = f.color;
            ctx.font = `600 ${Math.round(16 + (1 - t) * 4)}px ${MONO}`;
            ctx.textAlign = 'center';
            ctx.fillText(f.text, sx(f.x), sy(f.y) - (1 - t) * 26);
            ctx.restore();
        }
    }

    function hintText(text, color) {
        if (!text) return;
        ctx.save();
        ctx.font = `12px ${MONO}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.85;
        ctx.fillText(text, 18, h - 18);
        ctx.restore();
    }

    function draw(state) {
        paper();
        grid();
        walls(state.walls || []);
        roads(state.roads || [], state.activeSide);
        if (state.parryCurve) {
            line(state.parryCurve.pts, COLORS[state.defenderSide], Math.max(2, scale * 0.06), null, 0.55);
        }
        if (state.altPreview) {
            if (state.preview) preview(state.preview, COLORS[state.activeSide], 0.32);
            preview(state.altPreview, COLORS[state.defenderSide], 0.9);
        } else if (state.beam) {
            beam(state.beam.trace, COLORS[state.beam.owner], state.beam.progress);
        } else if (state.preview) {
            preview(state.preview, COLORS[state.activeSide], 0.8);
        }
        bots(state.bots || []);
        floats(state.floats || []);
        hintText(state.hintText, '#8d8574');
    }

    resize();
    return { resize, draw, toWorld, sx, sy, get scale() { return scale; } };
}
