// skyStars.js
// Location: js/game/effects/skyStars.js
//
// [oneSky] The night's own stars, one set of them, for every sky they are seen in on the way into the game:
//   the well's whirl (starSky.js drawSwirl), the constellations (starField.js, the scene's turning wheels), the road
//   (tutorialOrAdventure.js). So, going from one to the next, the stars are the same stars, where they were.
//
// The sky turns about a hub just above the top of the screen; each star keeps a radius and an angle about it, in one of
// three layers turning at their own rates (see starField.js for why). The layout comes from a fixed seed and the screen's
// size, so whoever builds it for the same screen gets the same stars. Nothing here needs Phaser.
//
//   skyStarLayout(W, H, { hubX, hubY, falloff })   -> { W, H, hx, hy, wedge, rad, layers: [{ key, speed, stars: [{ r, a, alpha, frame }] }] }
//                                                      speed: degrees a millisecond, at the scene's usual rate
//   skyStarAngle(layout, star, deg)                 the star's angle, its layer turned deg degrees (kept within the wedge)
//   drawSkyStars(g, layout, degs, { rot, cx, cy, alpha, sx, sy })
//                                                   onto a 2D canvas, as the scene draws them: degs, each layer's turn; rot,
//                                                   the whole view turned (degrees, about cx, cy, as the scene's camera turns
//                                                   it); sx, sy: the layout's units to the canvas's (1 when the same size)

import { quality } from '../systems/quality.js';
import { SKY_SPIN } from '../systems/nightPalette.js';

export const SKY_LAYERS = [
    // [oneNight] More, smaller stars, as the champion sky has them (was 560/760/180, crosses among them).
    { key:'bg',    n:1300, ms:180000, depth:3, frames:['s','s','s'], minA:0.12, maxA:0.42 },
    { key:'drift', n:1500, ms: 90000, depth:4, frames:['s','s','m'], minA:0.20, maxA:0.66 },
    { key:'fg',    n: 300, ms: 60000, depth:5, frames:['m','m','l'], minA:0.40, maxA:0.95 },
];
const DIM = 0.35;                                 // stars dim with radius, so the bottom of the frame falls away into the land
const STAR_RGB = '225,232,255';                   // (NIGHT.starCss)

const _sq = (typeof location !== 'undefined' && location.search) || '';
export const STAR_SCALE = (() => {
    const m = /[?&]stars=([0-9.]+)/.exec(_sq);
    return m ? Math.max(0.02, parseFloat(m[1]) || 1) : quality.get().stars;       // (?stars= wins; else the device's tier)
})();

/* The wedge of sky the screen occupies as seen from the hub, padded. Null when the hub is inside the screen: the whole circle. */
export function wedgeFor(hx, hy, W, H) {
    if (hx > 0 && hx < W && hy > 0 && hy < H) return null;
    const angs = [[0,0],[W,0],[0,H],[W,H]].map(([x,y]) => Math.atan2(y - hy, x - hx));
    let lo = Math.min(...angs), hi = Math.max(...angs);
    if (hi - lo > Math.PI) return null;
    const pad = 0.18;
    return { lo: lo - pad, hi: hi + pad };
}
export function radiiFor(hx, hy, W, H) {
    const corners = [[0,0],[W,0],[0,H],[W,H]];
    const d = ([x,y]) => Math.hypot(x - hx, y - hy);
    const nx = Math.max(0, Math.min(W, hx)), ny = Math.max(0, Math.min(H, hy));
    return { min: Math.hypot(nx - hx, ny - hy), max: Math.max(...corners.map(d)) };
}

function seeded(str) {                            // mulberry32, seeded from a string
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let s = h >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function skyStarLayout(W, H, { hubX = 0.5, hubY = -0.12, falloff = 1, rate = 1 } = {}) {
    const hx = W * hubX, hy = H * hubY, wedge = wedgeFor(hx, hy, W, H), rad = radiiFor(hx, hy, W, H);
    const rnd = seeded('oíche2025');
    const range = (a, b) => a + (b - a) * rnd();
    const layers = SKY_LAYERS.map(L => {
        const stars = [], count = Math.max(1, Math.round(L.n * STAR_SCALE));
        for (let i = 0; i < count; i++) {
            const u = rnd();
            const r = rad.min + (rad.max - rad.min) * Math.pow(u, falloff);
            const t = (r - rad.min) / Math.max(1, rad.max - rad.min);
            const a = wedge ? range(wedge.lo, wedge.hi) : range(-Math.PI, Math.PI);
            const frame = L.frames[Math.min(L.frames.length - 1, Math.floor(rnd() * L.frames.length))];
            const alpha = range(L.minA, L.maxA) * (1 - DIM * t);
            stars.push({ r, a, alpha, frame });
        }
        return { key: L.key, speed: SKY_SPIN * rate * 360 / L.ms, stars };
    });
    return { W, H, hx, hy, wedge, rad, layers };
}

export function skyStarAngle(layout, s, deg) {
    let a = s.a + deg * Math.PI / 180;
    const w = layout.wedge;
    if (w) { const span = w.hi - w.lo; a = w.lo + (((a - w.lo) % span) + span) % span; }
    return a;
}

export function drawSkyStars(g, layout, degs, { rot = 0, cx = layout.W / 2, cy = layout.H / 2, alpha = 1, sx = 1, sy = 1, trail = 0 } = {}) {
    if (alpha <= 0) return;
    const c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180), { hx, hy } = layout;
    // trail (degrees): turning fast, each is a short streak back along the way it came (the view a little less turned)
    const tc = Math.cos((rot + trail) * Math.PI / 180), ts = Math.sin((rot + trail) * Math.PI / 180), streak = trail > 0.3;
    const op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter';
    // (as the scene's star glyphs: s a 1px dot, m 2px, l 2px in a faint 4px halo; by brightness in a few passes, not one per star)
    const BANDS = 6;
    for (const frame of ['s', 'm', 'l']) {
        const size = frame === 's' ? 1 : 2, buckets = Array.from({ length: BANDS }, () => []);
        layout.layers.forEach((L, li) => {
            const deg = degs?.[li] || 0;
            for (const st of L.stars) {
                if (st.frame !== frame) continue;
                const a = skyStarAngle(layout, st, deg);
                const x0 = hx + Math.cos(a) * st.r, y0 = hy + Math.sin(a) * st.r, dx = x0 - cx, dy = y0 - cy;
                const x = cx + dx * c - dy * s, y = cy + dx * s + dy * c;
                const b = buckets[Math.min(BANDS - 1, Math.floor(st.alpha * BANDS))];
                b.push(x * sx, y * sy);
                if (streak) b.push((cx + dx * tc - dy * ts) * sx, (cy + dx * ts + dy * tc) * sy);
            }
        });
        if (streak) { g.lineCap = 'round'; buckets.forEach((pts, b) => {
            if (!pts.length) return;
            g.strokeStyle = `rgba(${STAR_RGB},${Math.min(1, (b + 0.5) / BANDS * alpha * 0.8).toFixed(3)})`; g.lineWidth = size; g.beginPath();
            for (let i = 0; i < pts.length; i += 4) { g.moveTo(pts[i + 2], pts[i + 3]); g.lineTo(pts[i], pts[i + 1]); }
            g.stroke();
        }); g.lineCap = 'butt'; continue; }
        buckets.forEach((pts, b) => {
            if (!pts.length) return;
            const A = Math.min(1, (b + 0.5) / BANDS * alpha);
            if (frame === 'l') { g.fillStyle = `rgba(${STAR_RGB},${(A * 0.28).toFixed(3)})`; for (let i = 0; i < pts.length; i += 2) g.fillRect(pts[i] - 1.5, pts[i + 1] - 1.5, 4, 4) }
            g.fillStyle = `rgba(${STAR_RGB},${A.toFixed(3)})`
            for (let i = 0; i < pts.length; i += 2) g.fillRect(pts[i] - 0.5, pts[i + 1] - 0.5, size, size)
        });
    }
    g.globalCompositeOperation = op;
}
