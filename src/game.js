// Game state, turn flow and screen wiring.

import { ARENA_IDS, arenaById, allWallSegs } from './arenas.js';
import { sampleCurve, FAMILIES, pointAt } from './curves.js';
import { trace, BOT_RADIUS } from './trace.js';
import { createBoard, COLORS } from './draw.js';
import { sound } from './audio.js';

const SHOT_INK = 44;
const LINE_INK = 56;
const PARRY_INK = 18;
const MAX_HP = 100;
const PARRY_CHARGES = 2;
const ROAD_CAP = 3;

const canvas = document.getElementById('board');
const board = createBoard(canvas);

const el = {
    roundLabel: document.getElementById('roundLabel'),
    turnLabel: document.getElementById('turnLabel'),
    inkWrap: document.querySelector('.ink'),
    hpA: document.getElementById('hpA'),
    hpB: document.getElementById('hpB'),
    hpNumA: document.getElementById('hpNumA'),
    hpNumB: document.getElementById('hpNumB'),
    parriesA: document.getElementById('parriesA'),
    parriesB: document.getElementById('parriesB'),
    sideA: document.getElementById('sideA'),
    sideB: document.getElementById('sideB'),
    turn: document.getElementById('turnBanner'),
    families: document.getElementById('families'),
    eq: document.getElementById('eqLine'),
    inkFill: document.getElementById('inkFill'),
    inkText: document.getElementById('inkText'),
    actions: document.getElementById('actions'),
    hint: document.getElementById('hint'),
    titleScreen: document.getElementById('titleScreen'),
    helpScreen: document.getElementById('helpScreen'),
    endScreen: document.getElementById('endScreen'),
    endKicker: document.getElementById('endKicker'),
    endTitle: document.getElementById('endTitle'),
    endBody: document.getElementById('endBody'),
    endScore: document.getElementById('endScore'),
    endNext: document.getElementById('endNext'),
    endMenu: document.getElementById('endMenu'),
};

const state = {
    mode: 'match',
    arena: arenaById('shelf'),
    walls: [],
    bots: [],
    round: 1,
    scores: [0, 0],
    hp: [MAX_HP, MAX_HP],
    turn: 0,
    parries: [PARRY_CHARGES, PARRY_CHARGES],
    roads: [],
    phase: 'idle',
    family: 'parabola',
    plot: null,
    plotCurve: null,
    preview: null,
    parry: null,
    parryCurve: null,
    parryPreview: null,
    beam: null,
    floats: [],
    sound: true,
    bag: [],
    hintText: '',
    nextId: 1,
};

let drag = null;
let raf = null;
let bannerTimer = null;

function defenderSide() { return 1 - state.turn; }

function pickArena() {
    if (!state.bag.length) {
        state.bag = ARENA_IDS.slice();
        for (let i = state.bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [state.bag[i], state.bag[j]] = [state.bag[j], state.bag[i]];
        }
    }
    return arenaById(state.bag.pop());
}

function makeCurve({ owner, family, anchor, crest, ink }) {
    const base = { id: 'c' + state.nextId++, owner, family, anchor, crest, ink };
    const sampled = sampleCurve(base, ink);
    return { ...base, pts: sampled.pts, eq: sampled.eq, total: sampled.total, truncated: sampled.truncated };
}

function curveForTrace(c) {
    return { id: c.id, owner: c.owner, pts: c.pts, mirror: !!c.mirror };
}

function traceNow(shot, extraRoads = []) {
    const roads = state.roads.map(curveForTrace).concat(extraRoads.map(curveForTrace));
    return trace({
        shot: { id: shot.id, owner: shot.owner, pts: shot.pts, ink: shot.ink, mirror: !!shot.mirror },
        roads,
        walls: state.walls,
        bots: state.bots,
    });
}

/* ---------------- round + turn flow ---------------- */

function startMatch(mode) {
    state.mode = mode;
    state.scores = [0, 0];
    state.round = 1;
    state.bag = [];
    el.titleScreen.classList.add('hidden');
    el.endScreen.classList.add('hidden');
    newRound();
}

function newRound() {
    state.arena = state.mode === 'practice' ? arenaById('open') : pickArena();
    state.walls = allWallSegs(state.arena);
    state.bots = state.arena.spawns.map((s) => ({ x: s.x, y: s.y, r: BOT_RADIUS }));
    state.hp = [MAX_HP, MAX_HP];
    state.parries = [PARRY_CHARGES, PARRY_CHARGES];
    state.roads = [];
    state.turn = 0;
    state.floats = [];
    beginTurn(true);
}

function beginTurn(announce = false) {
    state.phase = 'plot';
    state.plot = null;
    state.plotCurve = null;
    state.preview = null;
    state.parry = null;
    state.parryCurve = null;
    state.parryPreview = null;
    state.beam = null;
    state.hintText = '';
    if (announce) {
        const name = state.mode === 'practice' ? 'Practice range' : `Round ${state.round} · ${state.arena.name}`;
        banner(name);
    }
    syncUI();
    render();
}

function banner(text) {
    el.turn.textContent = text;
    el.turn.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el.turn.classList.remove('show'), 2200);
}

function inkFor(family) {
    return family === 'line' ? LINE_INK : SHOT_INK;
}

function setPlot(crest) {
    const anchor = state.bots[state.turn];
    const curve = makeCurve({
        owner: state.turn,
        family: state.family,
        anchor: { x: anchor.x, y: anchor.y },
        crest,
        ink: inkFor(state.family),
    });
    state.plot = { family: state.family, crest };
    state.plotCurve = curve;
    state.preview = traceNow(curve);
    syncUI();
    render();
}

function setParry(anchor, crest) {
    const curve = makeCurve({
        owner: defenderSide(),
        family: state.family,
        anchor,
        crest,
        ink: PARRY_INK,
        mirror: true,
    });
    state.parry = { family: state.family, anchor, crest };
    state.parryCurve = curve;
    state.parryPreview = traceNow(state.plotCurve, [curve]);
    syncUI();
    render();
}

function fire() {
    if (!state.plotCurve || state.phase !== 'plot') return;
    sound.fire();
    if (state.mode === 'practice') {
        resolve(null);
        return;
    }
    state.phase = 'parry';
    state.hintText = '';
    syncUI();
    render();
}

function layParry() {
    if (state.phase !== 'parry' || !state.parryCurve) return;
    if (state.parries[defenderSide()] <= 0) return;
    resolve(state.parryCurve);
}

function letLand() {
    if (state.phase !== 'parry') return;
    resolve(null);
}

function resolve(parryCurve) {
    state.phase = 'resolve';
    const final = parryCurve ? traceNow(state.plotCurve, [parryCurve]) : state.preview;
    state.beam = { trace: final, owner: state.turn, progress: 0 };
    state.parryPreview = null;
    state.preview = null;
    state.hintText = '';
    syncUI();
    animateBeam(final, parryCurve);
}

let beamStart = 0;
let beamDur = 900;
let mergeFlags = [];

function animateBeam(finalTrace, parryCurve) {
    state.beam = { trace: finalTrace, owner: state.turn, progress: 0 };
    mergeFlags = (finalTrace.merges || []).map(() => false);
    const total = Math.max(2, finalTrace.traveled || 2);
    beamDur = Math.min(1700, Math.max(520, total * 40));
    beamStart = performance.now();
    const step = (now) => {
        const p = Math.min(1, (now - beamStart) / beamDur);
        state.beam.progress = p;
        const dist = p * total;
        (finalTrace.merges || []).forEach((m, i) => {
            if (!mergeFlags[i] && mergeDistance(finalTrace, i) <= dist) {
                mergeFlags[i] = true;
                sound.merge();
            }
        });
        render();
        if (p < 1) raf = requestAnimationFrame(step);
        else { raf = null; afterBeam(finalTrace, parryCurve); }
    };
    raf = requestAnimationFrame(step);
}

function mergeDistance(finalTrace, i) {
    // approximate: distance along the path to the i-th merge point
    const path = finalTrace.path;
    const m = finalTrace.merges[i];
    let acc = 0;
    for (let k = 1; k < path.length; k++) {
        acc += Math.hypot(path[k].x - path[k - 1].x, path[k].y - path[k - 1].y);
        if (Math.hypot(path[k].x - m.at.x, path[k].y - m.at.y) < 0.4) return acc;
    }
    return 0;
}

function afterBeam(finalTrace, parryCurve) {
    state.beam = null;

    if (parryCurve) state.parries[defenderSide()] -= 1;

    if (finalTrace.hit) {
        const b = finalTrace.hit.bot;
        const dmg = finalTrace.hit.dmg;
        if (state.mode !== 'practice') {
            state.hp[b] = Math.max(0, state.hp[b] - dmg);
            state.floats.push({
                x: finalTrace.hit.at.x,
                y: finalTrace.hit.at.y,
                text: '−' + dmg,
                color: COLORS[b],
                life: 1,
            });
        }
        sound.hit();
        shake();
    } else if (finalTrace.stopped === 'wall') {
        sound.wall();
    }

    // the graph the shot actually travelled becomes a road
    const used = Math.max(0.6, Math.min(finalTrace.shotUsed, state.plotCurve.total));
    const shotPts = sliceByArc(state.plotCurve.pts, used);
    if (shotPts.length > 2) {
        pushRoad({
            owner: state.plotCurve.owner,
            family: state.plotCurve.family,
            anchor: state.plotCurve.anchor,
            crest: state.plotCurve.crest,
            pts: shotPts,
            eq: state.plotCurve.eq,
        });
    }
    if (parryCurve) {
        pushRoad({
            owner: parryCurve.owner,
            family: parryCurve.family,
            anchor: parryCurve.anchor,
            crest: parryCurve.crest,
            pts: parryCurve.pts,
            eq: parryCurve.eq,
            mirror: true,
        });
    }

    syncUI();
    render();

    const dead = state.hp.map((h) => h <= 0);
    if (state.mode !== 'practice' && dead[0] !== dead[1]) {
        setTimeout(() => endRound(dead[0] ? 1 : 0), 620);
        return;
    }
    if (state.mode !== 'practice' && dead[0] && dead[1]) {
        setTimeout(() => endRound(state.turn === 0 ? 1 : 0), 620);
        return;
    }

    setTimeout(() => {
        if (state.mode === 'practice') {
            state.phase = 'plot';
            state.plot = null;
            state.plotCurve = null;
            state.preview = null;
            syncUI();
            render();
        } else {
            state.turn = defenderSide();
            beginTurn();
        }
    }, 560);
}

function pushRoad(road) {
    state.roads.push({ id: 'r' + state.nextId++, ...road });
    const mine = state.roads.filter((r) => r.owner === road.owner);
    if (mine.length > ROAD_CAP) {
        const oldest = mine[0];
        state.roads = state.roads.filter((r) => r !== oldest);
    }
}

function sliceByArc(pts, s) {
    const out = [];
    for (const p of pts) {
        if (p.s <= s) out.push({ x: p.x, y: p.y });
        else break;
    }
    if (out.length >= 2) {
        const last = pts.find((p) => p.s > s);
        if (last) {
            const prev = out[out.length - 1];
            const t = (s - (prev.s || 0)) / Math.max(1e-6, last.s - (prev.s || 0));
            out.push({ x: prev.x + (last.x - prev.x) * t, y: prev.y + (last.y - prev.y) * t });
        }
    }
    return out;
}

function endRound(winner) {
    state.phase = 'roundEnd';
    state.scores[winner] += 1;
    sound.round();
    const matchOver = state.scores[winner] >= 2;
    el.endKicker.textContent = matchOver ? 'match over' : `round ${state.round} over`;
    el.endTitle.textContent = `Player ${winner + 1} takes ${matchOver ? 'the match' : 'the round'}`;
    el.endBody.textContent = matchOver
        ? `Two rounds to one side. ${state.arena.name} closed it out.`
        : `${state.arena.name} is done. Next round picks a fresh plane.`;
    el.endScore.innerHTML = `<span class="a">${state.scores[0]}</span><span>·</span><span class="b">${state.scores[1]}</span>`;
    el.endNext.textContent = matchOver ? 'Play again' : 'Next round';
    el.endNext.dataset.mode = matchOver ? 'restart' : 'next';
    el.endScreen.classList.remove('hidden');
    render();
}

/* ---------------- rendering ---------------- */

function render() {
    board.draw({
        walls: state.walls,
        roads: state.roads,
        bots: state.bots,
        activeSide: state.turn,
        defenderSide: defenderSide(),
        preview: state.parryPreview ? state.preview : state.preview,
        altPreview: state.parryPreview,
        parryCurve: state.parryCurve,
        beam: state.beam,
        floats: state.floats,
        hintText: state.hintText,
        outOfInk: !!(state.phase === 'plot' && state.plotCurve && state.plotCurve.truncated
            && state.preview && !state.preview.hit && !state.beam),
    });
}

let shakeUntil = 0;
function shake() { shakeUntil = performance.now() + 260; }

function tickFloats() {
    const now = performance.now();
    if (state.floats.length) {
        state.floats = state.floats.filter((f) => f.life > 0);
        for (const f of state.floats) f.life -= 0.03;
    }
    if (state.floats.length || now < shakeUntil) {
        render();
        requestAnimationFrame(tickFloats);
    }
}

/* ---------------- UI sync ---------------- */

function syncUI() {
    const hpA = Math.max(0, state.hp[0]);
    const hpB = Math.max(0, state.hp[1]);
    el.hpA.style.width = (100 * hpA) / MAX_HP + '%';
    el.hpB.style.width = (100 * hpB) / MAX_HP + '%';
    el.hpNumA.textContent = hpA;
    el.hpNumB.textContent = hpB;

    const pips = (n) => Array.from({ length: PARRY_CHARGES }, (_, i) =>
        `<i class="${i < n ? '' : 'spent'}"></i>`).join('');
    el.parriesA.innerHTML = pips(state.parries[0]);
    el.parriesB.innerHTML = pips(state.parries[1]);

    el.sideA.classList.toggle('active', state.turn === 0 && state.phase !== 'roundEnd');
    el.sideB.classList.toggle('active', state.turn === 1 && state.phase !== 'roundEnd');

    el.roundLabel.textContent = state.mode === 'practice'
        ? 'practice'
        : `${state.arena.name} · round ${state.round} · ${state.scores[0]}–${state.scores[1]}`;

    const whoNow = state.phase === 'parry' ? defenderSide() : state.turn;
    el.turnLabel.textContent = state.mode === 'practice'
        ? (state.phase === 'resolve' ? 'resolving' : 'practice: plot a shot')
        : state.phase === 'plot' ? `Player ${whoNow + 1} to plot`
        : state.phase === 'parry' ? `Player ${whoNow + 1} to parry`
        : state.phase === 'resolve' ? 'resolving'
        : '';
    el.turnLabel.style.color = COLORS[whoNow];

    el.families.innerHTML = FAMILIES.map((f) =>
        `<button class="chip" data-family="${f.id}" aria-pressed="${state.family === f.id}" title="${f.hint}">${f.label}</button>`
    ).join('');
    el.families.querySelectorAll('.chip').forEach((b) => {
        b.addEventListener('click', () => {
            state.family = b.dataset.family;
            sound.tick();
            if (state.phase === 'plot' && state.plot) setPlot(state.plot.crest);
            else if (state.phase === 'parry' && state.parry) setParry(state.parry.anchor, state.parry.crest);
            else { syncUI(); }
        });
    });

    const active = state.phase === 'parry' ? state.parryCurve : state.plotCurve;
    if (active) {
        el.eq.textContent = active.eq;
        const used = active.total || 0;
        const cap = active.ink;
        el.inkFill.style.width = Math.min(100, (100 * used) / cap) + '%';
        // Only warn when the beam died short of what it was aimed at: a shot that ran
        // out of ink before it could hit anything. A parry that uses its whole allowance
        // is a full length parry, not an error.
        const fellShort = state.phase === 'plot'
            && !!active.truncated
            && !(state.preview && state.preview.hit);
        el.inkText.textContent = fellShort ? `${used.toFixed(1)} / ${cap} · out of ink` : `${used.toFixed(1)} / ${cap}`;
        if (el.inkWrap) el.inkWrap.classList.toggle('spent', fellShort);
    } else {
        el.eq.textContent = state.phase === 'plot' ? 'drag on the plane' : '';
        if (el.inkWrap) el.inkWrap.classList.remove('spent');
        el.inkFill.style.width = '0%';
        el.inkText.textContent = `0 / ${state.phase === 'parry' ? PARRY_INK : inkFor(state.family)}`;
    }

    if (state.phase === 'plot') {
        const ready = !!state.plotCurve;
        el.actions.innerHTML = `<button class="primary" id="fireBtn" ${ready ? '' : 'disabled'}>Fire</button>`;
        const b = document.getElementById('fireBtn');
        if (b) b.addEventListener('click', fire);
        const who = state.mode === 'practice' ? 'Practice' : `Player ${state.turn + 1}`;
        el.hint.textContent = `${who}: drag on the plane. The curve runs from your bot through your pointer.`;
    } else if (state.phase === 'parry') {
        const left = state.parries[defenderSide()];
        const catches = state.parryPreview && state.parryPreview.merges.length > 0;
        const armed = !!state.parryCurve && left > 0;
        const verb = !state.parryCurve ? 'Parry' : catches ? 'Parry' : 'Lay it anyway';
        el.actions.innerHTML = `
            <button class="primary" id="parryBtn" ${armed ? '' : 'disabled'}>
                ${verb} · ${left} left
            </button>
            <button class="ghost" id="landBtn">Let it land</button>`;
        const pb = document.getElementById('parryBtn');
        const lb = document.getElementById('landBtn');
        if (pb) pb.addEventListener('click', layParry);
        if (lb) lb.addEventListener('click', letLand);
        el.hint.textContent = state.parryCurve
            ? (catches
                ? 'The beam takes your curve. Fire it back or send it anywhere.'
                : 'No catch: this crosses too steeply. Move it or let the shot land.')
            : `Player ${defenderSide() + 1}: press and drag to lay a curve across the path, or let it land.`;
    } else if (state.phase === 'resolve') {
        el.actions.innerHTML = '';
        el.hint.textContent = 'Resolving.';
    } else {
        el.actions.innerHTML = '';
        el.hint.textContent = '';
    }
}

/* ---------------- input ---------------- */

canvas.addEventListener('pointerdown', (e) => {
    if (state.phase === 'plot') {
        canvas.setPointerCapture(e.pointerId);
        const p = board.toWorld(e.offsetX, e.offsetY);
        drag = { kind: 'plot', anchor: { ...state.bots[state.turn] } };
        setPlot(p);
        sound.tick();
    } else if (state.phase === 'parry') {
        canvas.setPointerCapture(e.pointerId);
        const p = board.toWorld(e.offsetX, e.offsetY);
        drag = { kind: 'parry', anchor: p };
        setParry(p, { x: p.x + 1, y: p.y });
    }
});

canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = board.toWorld(e.offsetX, e.offsetY);
    if (drag.kind === 'plot') setPlot(p);
    else setParry(drag.anchor, p);
});

canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('pointercancel', () => { drag = null; });

document.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '4') {
        const f = FAMILIES[Number(e.key) - 1];
        if (f) {
            state.family = f.id;
            if (state.phase === 'plot' && state.plot) setPlot(state.plot.crest);
            else if (state.phase === 'parry' && state.parry) setParry(state.parry.anchor, state.parry.crest);
            else syncUI();
        }
    }
    if ((e.key === ' ' || e.key === 'Enter') && state.phase === 'plot' && state.plotCurve) {
        e.preventDefault();
        fire();
    }
    if (e.key === 'Escape') {
        el.helpScreen.classList.add('hidden');
    }
});

window.addEventListener('resize', () => {
    board.resize();
    render();
});

/* ---------------- screens ---------------- */

document.getElementById('startMatch').addEventListener('click', () => startMatch('match'));
document.getElementById('startPractice').addEventListener('click', () => startMatch('practice'));
document.getElementById('helpBtn').addEventListener('click', () => el.helpScreen.classList.remove('hidden'));
document.getElementById('helpClose').addEventListener('click', () => el.helpScreen.classList.add('hidden'));

const soundBtn = document.getElementById('soundBtn');
soundBtn.addEventListener('click', () => {
    state.sound = !state.sound;
    sound.setEnabled(state.sound);
    soundBtn.textContent = state.sound ? 'Sound on' : 'Sound off';
    soundBtn.setAttribute('aria-pressed', String(state.sound));
});

el.endNext.addEventListener('click', () => {
    el.endScreen.classList.add('hidden');
    if (el.endNext.dataset.mode === 'restart') {
        startMatch(state.mode);
    } else {
        state.round += 1;
        newRound();
    }
});

el.endMenu.addEventListener('click', () => {
    el.endScreen.classList.add('hidden');
    el.titleScreen.classList.remove('hidden');
    state.phase = 'idle';
    state.walls = [];
    state.roads = [];
    state.bots = [];
    state.preview = null;
    state.beam = null;
    render();
});

/* ---------------- boot ---------------- */

state.arena = arenaById('open');
state.walls = allWallSegs(state.arena);
state.bots = state.arena.spawns.map((s) => ({ x: s.x, y: s.y, r: BOT_RADIUS }));
syncUI();
render();
requestAnimationFrame(tickFloats);
