// Tiny synthesised sound. No files, no loading.

let ctx = null;
let enabled = true;

function ac() {
    if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
}

function tone({ freq = 220, type = 'sine', dur = 0.18, gain = 0.08, slide = 0, delay = 0 }) {
    if (!enabled) return;
    const a = ac();
    if (!a) return;
    const t0 = a.currentTime + delay;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.22, gain = 0.06, delay = 0, filter = 900 }) {
    if (!enabled) return;
    const a = ac();
    if (!a) return;
    const t0 = a.currentTime + delay;
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const bp = a.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = filter;
    bp.Q.value = 0.8;
    const g = a.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp).connect(g).connect(a.destination);
    src.start(t0);
}

export const sound = {
    setEnabled(v) { enabled = v; },
    isEnabled() { return enabled; },
    tick() { tone({ freq: 520, type: 'sine', dur: 0.05, gain: 0.025 }); },
    fire() { noise({ dur: 0.3, gain: 0.07, filter: 1400 }); tone({ freq: 180, type: 'triangle', dur: 0.22, gain: 0.05, slide: 240 }); },
    merge() { tone({ freq: 660, type: 'sine', dur: 0.09, gain: 0.05 }); tone({ freq: 990, type: 'sine', dur: 0.09, gain: 0.03, delay: 0.05 }); },
    hit() { noise({ dur: 0.26, gain: 0.11, filter: 320 }); tone({ freq: 90, type: 'sine', dur: 0.24, gain: 0.08, slide: -40 }); },
    wall() { noise({ dur: 0.1, gain: 0.05, filter: 600 }); },
    round() { [440, 554, 659].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.3, gain: 0.05, delay: i * 0.08 })); },
};
