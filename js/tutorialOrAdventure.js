// tutorialOrAdventure.js
//
// The champion's moment before the crossing. The night sky carries on from
// heroSelect, the champion dances to their own theme tune, and on choosing a
// road they stop, step forward and answer Amergin.

import { initReturnCrossing } from './game/scenes/returnCrossing.js';
import { initDawnCrossing }   from './game/scenes/dawnCrossing.js';
import { FONTS, COLORS, TYPE, SPACING, BUTTON, createDomButton } from './game/systems/gameTypography.js';
import { GameSettings }     from './game/settings/gameSettings.js';
import { GameState }        from './game/systems/gameState.js';
import { createMoonWidget } from './game/ui/moonWidget.js';
import { SKY } from './game/systems/nightPalette.js';
import { skyStarLayout, skyStarAngle, drawSkyStars } from './game/effects/skyStars.js';   // [oneSky]
import { hopMsForTuneKey, danceTransform, musicClockFor } from './game/effects/championDance.js';
import { getTuneKeyForChampion } from './game/systems/music/championTuneMapping.js';

const _state = {
    currentAmerginLine: null,
    initialized:        false,
};

// A player who has been over the water before (a hero saved, or a crossing finished) is RETURNING: starting a new campaign they are offered the road.
// A first-time player is not: the dawn crossing to Skye is simply what comes next (this page is the bridge; it goes on of its own, below).
const PLAYED_KEY = 'corra_played';
const markPlayed = () => { try { localStorage.setItem(PLAYED_KEY, '1'); } catch (e) {} };
const isReturning = () => {
    try { return !!localStorage.getItem(PLAYED_KEY) || GameState.listHeroes().length > 0; } catch (e) { return false; }
};

// First-time players skip this page: from the constellations straight into the dawn crossing (the sky fades out over it).
export function skipToCrossing(champion) {
    initDawnCrossing(champion, GameSettings.englishOpacity, () => {
        markPlayed();
        window.startGame
            ? window.startGame(champion, { startScene: 'skye_cladach' })
            : console.error('[TutorialOrAdventure] window.startGame not found!');
    });
}
export { isReturning };

export function setCurrentAmerginLine(line) {
    _state.currentAmerginLine = line;
}

// Same night as heroSelect (its exit veil and nebula are #00060f).
const NIGHT = '#00060f';

function _moonClearance() {
    const minDim   = Math.min(window.innerWidth, window.innerHeight);
    const moonR    = Math.max(24, Math.round(minDim * 0.055));
    const moonD    = moonR * 2;
    const pad      = 18;
    const wrapperH = moonD + pad * 2;
    return Math.round(102 + wrapperH / 2) + 8;
}

async function _getMusicPlayer() {
    try {
        const mod = await import('./heroSelect.js');
        return mod.getMusicPlayer?.() || null;
    } catch (e) {
        console.error('[TutorialOrAdventure] Music player lookup failed:', e);
        return null;
    }
}

// ---------------------------------------------
// NIGHT SKY — still stars that twinkle slowly
// ---------------------------------------------
// [oneSky] The night's own stars (skyStars.js), as the constellations left them: sky { rot, cx, cy, degs } is where that
// scene's sky stood when it ended (none: as it stands at rest). Still, as it was then; a few of the brighter stars breathe.
// ?onesky=0: the old scatter of its own.
function createNightSky(sky = null) {
    if (/[?&]onesky=0\b/.test(location.search)) return createOwnNightSky();
    const canvas = document.createElement('canvas');
    canvas.id = 'tutorialNightSky';
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:100000;pointer-events:none;';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const still = document.createElement('canvas'), sctx = still.getContext('2d');
    let w = 0, h = 0, dpr = 1, layout = null, breathers = [];
    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = window.innerWidth; h = window.innerHeight;
        canvas.width = still.width = Math.round(w * dpr); canvas.height = still.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const LW = sky?.W || w, LH = sky?.H || h;
        if (!layout || layout.W !== LW || layout.H !== LH) layout = skyStarLayout(LW, LH);
        sctx.setTransform(dpr, 0, 0, dpr, 0, 0); sctx.clearRect(0, 0, w, h);
        const opt = { rot: sky?.rot || 0, cx: sky?.cx ?? LW / 2, cy: sky?.cy ?? LH / 2, sx: w / LW, sy: h / LH, alpha: 0.8 };   // (a shade less: the scene's lighter night softened them)
        drawSkyStars(sctx, layout, sky?.degs || [0, 0, 0], opt);
        // the breathers: some of the brightest, where they are drawn
        const fg = layout.layers[layout.layers.length - 1], c = Math.cos(opt.rot * Math.PI / 180), sn = Math.sin(opt.rot * Math.PI / 180), deg = sky?.degs?.[layout.layers.length - 1] || 0;
        breathers = fg.stars.filter((_, i) => i % 5 === 0).map((st, i) => {
            const a = skyStarAngle(layout, st, deg); let x = layout.hx + Math.cos(a) * st.r, y = layout.hy + Math.sin(a) * st.r;
            const dx = x - opt.cx, dy = y - opt.cy; x = opt.cx + dx * c - dy * sn; y = opt.cy + dx * sn + dy * c;
            return { x: x * opt.sx, y: y * opt.sy, a: st.alpha, sp: 0.0006 + 0.0012 * ((i * 0.618) % 1), ph: i * 2.4 };
        });
    }
    resize();
    window.addEventListener('resize', resize);
    let rafId = null;
    function loop(now) {
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(still, 0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        for (const b of breathers) {
            const k = Math.max(0, Math.sin(now * b.sp + b.ph)); if (k < 0.05) continue;
            ctx.fillStyle = `rgba(${SKY.starRGB},${(b.a * 0.3 * k).toFixed(3)})`; ctx.fillRect(b.x - 0.5, b.y - 0.5, 2, 2);
        }
        ctx.globalCompositeOperation = 'source-over';
        rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
    return function stop() {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        window.removeEventListener('resize', resize);
        canvas.remove();
    };
}

function createOwnNightSky() {
    const canvas = document.createElement('canvas');
    canvas.id = 'tutorialNightSky';
    canvas.style.cssText = `
        position:fixed;inset:0;width:100%;height:100%;
        z-index:100000;pointer-events:none;
    `;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    // Stars live in 0..1 coordinates so a resize just redraws them in place.
    // [oneNight] small cold-white stars, many, as the champion sky's (was 170, some gold, larger)
    const stars = Array.from({ length: 520 }, () => ({
        x:      Math.random(),
        y:      Math.random(),
        r:      Math.random() < 0.85 ? 0.5 + Math.random() * 0.5 : 1 + Math.random() * 0.6,
        base:   Math.random() * 0.55 + 0.15,
        speed:  0.0004 + Math.random() * 0.0012,   // radians per ms
        offset: Math.random() * Math.PI * 2,
    }));

    let w = 0, h = 0;
    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = window.innerWidth; h = window.innerHeight;
        canvas.width  = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    let rafId = null;
    function loop(now) {
        ctx.clearRect(0, 0, w, h);
        for (const s of stars) {
            const a = s.base * (0.6 + 0.4 * Math.sin(now * s.speed + s.offset));
            ctx.fillStyle = `rgba(${SKY.starRGB},${a})`;
            ctx.fillRect(s.x * w - s.r, s.y * h - s.r, s.r * 2, s.r * 2);
        }
        rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    return function stop() {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        window.removeEventListener('resize', resize);
        canvas.remove();
    };
}

// ---------------------------------------------
// [heldSign] THE HERO'S SIGN — the champion's own constellation, in the sky over them
// ---------------------------------------------
// Drawn as the constellation scene draws a finished figure (its PAL_CALM lines, its lit stars). held: the sign as that
// scene left it on the screen ({ pts in CSS px, edges }): it starts there and settles into place over the name. With
// none (back from the sky, or the old card select), it is the champion's sign from the star sky, fading in in place.
// target() gives the box it settles into (CSS px).
const SIGN_FONT = 'Urchlo, Aonchlo, Georgia, serif';     // (starSky.js NAME_FONT: the champions' names in the sky)
function createHeroSign({ champion, held, target, holdMs, moveMs }) {
    const canvas = document.createElement('canvas');
    canvas.id = 'tutorialHeroSign';
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:100000;pointer-events:none;';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = window.innerWidth; h = window.innerHeight;
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    // the sign's own shape, y down, centred; from the held points if there are any
    let shape = null;
    if (held?.pts?.length >= 2) shape = { pts: held.pts, edges: held.edges };
    else import('./starSky.js').then(m => { const sg = m.championSign(champion); shape = { pts: sg.pts.map(([x, y]) => [x, -y]), edges: sg.edges }; })
        .catch(e => console.error('[TutorialOrAdventure] sign:', e));
    const fitted = () => {
        const P = shape.pts, xs = P.map(p => p[0]), ys = P.map(p => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        const b = target(), k = Math.min(b.w / ((x1 - x0) || 1e-6), b.h / ((y1 - y0) || 1e-6));
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        return P.map(([x, y]) => [b.x + (x - cx) * k, b.y + (y - cy) * k]);
    };

    const t0 = performance.now();
    const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
    let rafId = null;
    function loop(now) {
        ctx.clearRect(0, 0, w, h);
        if (shape) {
            const t = now - t0, to = fitted();
            const u = held ? ease((t - holdMs) / moveMs) : 1;
            const P = held ? shape.pts.map((p, i) => [p[0] + (to[i][0] - p[0]) * u, p[1] + (to[i][1] - p[1]) * u]) : to;
            ctx.globalAlpha = held ? 1 : Math.min(1, t / 900);
            ctx.lineCap = 'round';
            for (const [wd, col] of [[7.5, 'rgba(153,204,255,0.166)'], [2.5, 'rgba(221,238,255,0.92)']]) {
                ctx.lineWidth = wd; ctx.strokeStyle = col; ctx.beginPath();
                for (const [a, b] of shape.edges) { if (!P[a] || !P[b]) continue; ctx.moveTo(P[a][0], P[a][1]); ctx.lineTo(P[b][0], P[b][1]); }
                ctx.stroke();
            }
            // the stars: lit as the scene leaves them, and once settled a slow breath, each in its own time
            const br = held ? ease((t - holdMs - moveMs) / 1500) : 1;
            P.forEach(([x, y], i) => {
                const f = br * (0.5 + 0.5 * Math.sin(now * 0.0011 + i * 2.1));
                ctx.fillStyle = `rgba(187,221,255,${0.12 * f})`; ctx.beginPath(); ctx.arc(x, y, 6 + 3 * f, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = `rgba(207,224,244,${0.55 + 0.3 * f})`; ctx.beginPath(); ctx.arc(x, y, 2 + 0.4 * f, 0, Math.PI * 2); ctx.fill();
            });
            ctx.globalAlpha = 1;
        }
        rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    return function stop() {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        window.removeEventListener('resize', resize);
        canvas.remove();
    };
}

// ---------------------------------------------
// THE DANCE — one hop per beat of the champion's own tune
// ---------------------------------------------
function createDance(el, champion, musicPlayerPromise) {
    let rafId = null;
    let mp    = null;
    const hopMs = hopMsForTuneKey(getTuneKeyForChampion(champion));
    musicPlayerPromise.then(p => { mp = p; });

    function frame() {
        // The music's clock keeps landings on the beat; wall time otherwise.
        const ms = musicClockFor(mp) ?? performance.now();
        el.style.transform = danceTransform(ms, hopMs);
        rafId = requestAnimationFrame(frame);
    }

    return {
        start() { if (!rafId) rafId = requestAnimationFrame(frame); },
        stop()  { if (rafId) cancelAnimationFrame(rafId); rafId = null; },
    };
}

// ---------------------------------------------
// MAIN ENTRY POINT
// ---------------------------------------------
export function initTutorialOrAdventure(champion, sliderValue = 0.15, amerginLine = null, { held = null } = {}) {
    if (_state.initialized) return;
    _state.initialized = true;
    // the saved heroes' strip belongs to the front only: never at the road
    try { window.__heroSlots?.dismiss?.() } catch (e) {}
    for (const id of ['heroSlotsStrip', 'heroSlotsDim', 'heroSlotsFace', 'heroSlotsTitle']) document.getElementById(id)?.remove();
    let _responseRevealed = false;
    let _leaving = false;
    let _autoTimer = null;

    GameSettings.setEnglishOpacity(
        typeof sliderValue === 'number' ? sliderValue : GameSettings.englishOpacity
    );

    if (amerginLine) _state.currentAmerginLine = amerginLine;

    console.log('[TutorialOrAdventure] Initializing with champion:', champion.nameEn);

    const musicPlayerPromise = _getMusicPlayer();

    // Bring in the full ensemble for this scene.
    musicPlayerPromise.then(async mp => {
        try {
            if (!mp?.tracks) return;
            for (let i = 0; i < mp.tracks.length; i++) {
                if (mp.tracks[i] && !mp.tracks[i].active) await mp.toggleInstrument(i);
            }
        } catch (e) { console.error('[TutorialOrAdventure] Unmute error:', e); }
    });

    // Remove the old CSS dance if an earlier version left it behind.
    document.getElementById('tutorialBoogieStyle')?.remove();

    const blackBg = document.createElement('div');
    blackBg.id = 'tutorialBlackBg';
    blackBg.style.cssText = `
        position:fixed;inset:0;z-index:99999;pointer-events:none;
        background: linear-gradient(to bottom, ${SKY.top} 0%, ${SKY.mid} ${SKY.midAt * 100}%, ${SKY.bottom} 100%);   /* [oneNight] */
    `;
    document.body.appendChild(blackBg);

    let stopNightSky = createNightSky(held?.sky || null);   // [oneSky] the constellations' own stars, as they left them

    // [heldSign] The stages. Held: the night comes up over the constellation scene round the sign (SKY_IN), the sign
    // settles over where its name will be (HOLD, MOVE), the name comes, then the rest. Else all comes up together.
    const SKY_IN = 1600, HOLD = 1700, MOVE = 1500;
    const NAME_AT = held ? HOLD + MOVE : 500, REST_AT = held ? HOLD + MOVE + 900 : 0;
    if (held) {
        const nightSkyEl = document.getElementById('tutorialNightSky');
        for (const el of [blackBg, nightSkyEl]) { if (!el) continue; el.style.opacity = '0'; el.style.transition = `opacity ${SKY_IN}ms ease`; }
        requestAnimationFrame(() => requestAnimationFrame(() => { blackBg.style.opacity = '1'; if (nightSkyEl) nightSkyEl.style.opacity = '1'; }));
    }

    const uiContainer = document.createElement('div');
    uiContainer.id = 'championIntro';
    uiContainer.style.cssText = `
        position:fixed;inset:0;background:transparent;
        z-index:100001;display:flex;flex-direction:column;
        align-items:center;height:100%;
        box-sizing:border-box;overflow:hidden;
        opacity:0;transition:opacity 0.9s ease;
    `;

    // [heldSign] the top of the screen is the hero's sign's, with their name under it
    const signSpace = document.createElement('div');
    signSpace.style.cssText = `
        width:100%;height:27vh;flex-shrink:0;
        display:flex;align-items:flex-end;justify-content:center;
        box-sizing:border-box;padding-bottom:0.2rem;
    `;
    const nameEl = document.createElement('div');
    nameEl.textContent = champion.nameGa || '';
    nameEl.style.cssText = `
        font-family:${SIGN_FONT};font-size:2rem;line-height:1.2;letter-spacing:0.06em;
        color:#f2d58c;text-shadow:0 0 6px #e9c46a, 0 0 2px rgba(4,6,18,0.6);
        opacity:0;transition:opacity 1.1s ease;
    `;
    signSpace.appendChild(nameEl);
    const signBox = () => {                       // (the box the sign settles in: over the name, within the space)
        const r = signSpace.getBoundingClientRect(), n = nameEl.getBoundingClientRect();
        const top = r.top + Math.max(16, r.height * 0.08), bottom = (n.height ? n.top : r.bottom) - 22;
        const hh = Math.max(20, bottom - top), ww = Math.min(r.width * 0.62, Math.min(window.innerWidth, window.innerHeight) * 0.55);
        return { x: r.left + r.width / 2, y: top + hh / 2, w: ww, h: hh };
    };
    let stopHeroSign = createHeroSign({ champion, held, target: signBox, holdMs: HOLD, moveMs: MOVE });

    const textContainer = document.createElement('div');
    textContainer.style.cssText = `
        text-align:center;max-width:800px;width:100%;
        padding:0 1.5rem 0.5rem 1.5rem;
        margin-top:1.2rem;
        flex-shrink:0;box-sizing:border-box;
    `;

    const displayLine = _state.currentAmerginLine || {
        ga: 'Cé an té le nod slí na gcloch sléibhe?',
        en: 'Who knows the way of the mountain stones?',
    };

    const irishTextEl = document.createElement('div');
    irishTextEl.textContent = displayLine.ga;
    irishTextEl.style.cssText = `
        font-family:${TYPE.domBody.font};
        font-size:${TYPE.domBody.size};color:${COLORS.speaker};
        margin-bottom:0.5rem;line-height:${SPACING.irishLineHeight};
    `;
    textContainer.appendChild(irishTextEl);

    const championHolder = document.createElement('div');
    championHolder.style.cssText = `
        flex:1;width:100%;min-height:0;
        display:flex;flex-direction:column;
        justify-content:center;align-items:center;
        gap:1rem;
        overflow:visible;padding:0.5rem 1.5rem;box-sizing:border-box;
    `;

    const responseIrish = document.createElement('div');
    responseIrish.textContent = 'Cé murach mise.';
    responseIrish.style.cssText = `
        font-family:${TYPE.domBody.font};
        font-size:${TYPE.domBody.size};color:${COLORS.speaker};
        line-height:${SPACING.irishLineHeight};text-align:center;
        max-width:800px;width:100%;
        opacity:0;transition:opacity 0.6s ease;
        pointer-events:none;
        min-height:2.7rem;
    `;

    const responseEnglish = document.createElement('div');
    responseEnglish.textContent = 'Who, if not I.';
    responseEnglish.style.cssText = `
        font-family:${TYPE.domBodyEn.font};
        font-size:${TYPE.domBodyEn.size};color:${COLORS.english};
        opacity:0;transition:opacity 0.4s ease;
        line-height:${SPACING.englishLineHeight};
        pointer-events:none;
        text-align:center;max-width:800px;width:100%;
        min-height:2.1rem;
    `;

    textContainer.appendChild(responseIrish);
    textContainer.appendChild(responseEnglish);

    const championCanvas = document.createElement('canvas');
    championCanvas.style.cssText = `
        display:block !important;
        max-width:75%;max-height:20vh;
        object-fit:contain;
        image-rendering:pixelated;
        image-rendering:-moz-crisp-edges;
        image-rendering:crisp-edges;
        filter:drop-shadow(0 10px 20px rgba(0,0,0,0.5));
        transform-origin:bottom center;
        will-change:transform;
    `;
    championHolder.appendChild(championCanvas);

    const dance = createDance(championCanvas, champion, musicPlayerPromise);

    (async function loadSprite() {
        try {
            const atlas = await fetch('assets/champions/champions0.json').then(r => r.json());
            const sheet = await new Promise((res, rej) => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload  = () => res(img);
                img.onerror = rej;
                img.src = 'assets/champions/champions0.png';
            });
            const frameName = champion.spriteKey.endsWith('.png') ? champion.spriteKey : `${champion.spriteKey}.png`;
            const frame = atlas.textures[0].frames.find(f => f.filename === frameName);
            if (!frame) { console.error('[TutorialOrAdventure] Frame not found:', frameName); return; }
            championCanvas.width  = frame.frame.w;
            championCanvas.height = frame.frame.h;
            const c = championCanvas.getContext('2d');
            c.imageSmoothingEnabled = false;
            c.drawImage(sheet, frame.frame.x, frame.frame.y, frame.frame.w, frame.frame.h, 0, 0, frame.frame.w, frame.frame.h);
            if (!_leaving) dance.start();
        } catch (e) {
            console.error('[TutorialOrAdventure] Sprite load failed:', e);
        }
    })();

    // Stop dancing, face front, and take a step toward the player.
    function stepForward() {
        dance.stop();
        championCanvas.style.transition = 'transform 0.25s ease-out';
        championCanvas.style.transform  = 'translateY(0px) rotate(0deg) scale(1, 1)';
        return new Promise(resolve => setTimeout(() => {
            championCanvas.style.transition = 'transform 0.9s cubic-bezier(0.25, 0.8, 0.35, 1)';
            championCanvas.style.transform  = 'translateY(4vh) scale(1.3, 1.3)';
            setTimeout(resolve, 900);
        }, 300));
    }

    // Button stack: Training + Bog (the moon handles going back)
    const moonClear = _moonClearance();
    const bottomSection = document.createElement('div');
    bottomSection.style.cssText = `
        width:100%;max-width:800px;
        display:flex;flex-direction:column;
        gap:${BUTTON.gap}px;
        padding:1rem 1rem ${moonClear}px 1rem;
        box-sizing:border-box;flex-shrink:0;
        transition:opacity 0.6s ease;
    `;

    function cleanupHeroSelect() {
        import('./heroSelect.js').then(m => m.destroyMoonWidget?.()).catch(() => {});
        document.getElementById('heroSelect')?.remove();
        document.getElementById('heroSelectNebula')?.remove();
        document.getElementById('heroSelectExitVeil')?.remove();
        document.getElementById('global-stats-bar')?.remove();
        document.getElementById('statPopup')?.remove();
        document.getElementById('sunSliderStyle')?.remove();
        document.getElementById('statPopupStyle')?.remove();
    }

    async function showResponseAndProceed(callback) {
        if (_leaving) return;
        _leaving = true;

        // Nothing else may fire while we leave.
        moonWidget.setTapHandler(null);
        moonWidget.setLongPressHandler(null);
        bottomSection.style.opacity       = '0';
        bottomSection.style.pointerEvents = 'none';

        await stepForward();

        responseIrish.style.opacity   = '1';
        responseEnglish.style.opacity = String(GameSettings.englishOpacity);
        _responseRevealed = true;
        await new Promise(r => setTimeout(r, 1800));

        const mp = await musicPlayerPromise;
        try {
            if (mp?.tracks && mp.audioContext) {
                const t0 = mp.audioContext.currentTime;
                for (const track of mp.tracks) {
                    if (track?.active && track.gain) track.gain.gain.setTargetAtTime(0, t0, 0.6);
                }
            }
        } catch (e) { console.error('[TutorialOrAdventure] Music fade error:', e); }

        const blackOverlay = document.createElement('div');
        blackOverlay.style.cssText = `
            position:fixed;inset:0;background:#000;opacity:0;
            z-index:200000;transition:opacity 2s ease;pointer-events:none;
        `;
        document.body.appendChild(blackOverlay);
        requestAnimationFrame(() => {
            uiContainer.style.transition = 'opacity 1s ease';
            uiContainer.style.opacity    = '0';
            blackOverlay.style.opacity   = '1';
        });

        moonWidget.destroy();
        await new Promise(r => setTimeout(r, 2500));

        if (stopNightSky) { stopNightSky(); stopNightSky = null; }
        if (stopHeroSign) { stopHeroSign(); stopHeroSign = null; }
        blackOverlay.remove();
        blackBg.remove();
        uiContainer.remove();

        const gameContainer = document.getElementById('gameContainer');
        if (gameContainer) {
            gameContainer.style.display  = '';
            gameContainer.style.opacity  = '1';
            gameContainer.style.position = 'fixed';
            gameContainer.style.inset    = '0';
            gameContainer.style.zIndex   = '999999';
        }

        cleanupHeroSelect();
        _state.initialized = false;
        callback();
    }

    const goTraining = () => {
            showResponseAndProceed(() => {
                // Training = the Isle of Skye: the dawn crossing rows the
                // player over and they step off at the Skye jetty (the old
                // BowTutorial stays registered until Scathach's archery is
                // ported to the dún).
                initDawnCrossing(champion, GameSettings.englishOpacity, () => {
                    markPlayed();
                    window.startGame
                        ? window.startGame(champion, { startScene: 'skye_cladach' })
                        : console.error('[TutorialOrAdventure] window.startGame not found!');
                });
            });
    };
    const trainingBtn = createDomButton({
        ga: 'Oiliúint', en: 'Training',
        opacity: GameSettings.englishOpacity,
        onClick: goTraining,
    });

    const bogBtn = createDomButton({
        ga: 'An Portach', en: 'The Bog',
        opacity: GameSettings.englishOpacity,
        onClick: () => {
            showResponseAndProceed(() => {
                initReturnCrossing(champion, GameSettings.englishOpacity, () => {
                    markPlayed();
                    window.startGame
                        ? window.startGame(champion, { startScene: 'd3_sea' })
                        : console.error('[TutorialOrAdventure] window.startGame not found!');
                });
            });
        },
    });

    bottomSection.append(trainingBtn.el, bogBtn.el);

    // -- Moon widget — tap = go back to heroSelect ----------------------------
    const moonWidget = createMoonWidget({
        initialPhase : GameSettings.englishOpacity,
        showSlider   : false,
        corner       : 'bottom-center',
        onChange     : (phase) => {
            GameSettings.setEnglishOpacity(phase);
            _applyOpacity(phase);
        },
    });

    const _goBack = async () => {
        if (_leaving) return;
        _leaving = true;
        moonWidget.setTapHandler(null);
        moonWidget.setLongPressHandler(null);
        if (window.__frontBack) {        // [skyFront] back to the sky of champions (heroSelect.js startSkyFront)
            try { cleanup(); moonWidget.destroy(); } catch (e) {}
            window.__frontBack();
            return;
        }
        try {
            const mod = await import('./heroSelect.js');
            if (mod.muteSecondInstrument) await mod.muteSecondInstrument();
            cleanup();
            moonWidget.destroy();
            const hsc = document.getElementById('heroSelect');
            if (hsc) { hsc.style.opacity = '1'; hsc.style.pointerEvents = 'auto'; }
            if (mod.showHeroSelect) mod.showHeroSelect();
        } catch (e) {
            console.error('[TutorialOrAdventure] Back error:', e);
            cleanup();
        }
    };
    moonWidget.setTapHandler(_goBack);
    moonWidget.setLongPressHandler(_goBack);

    function _applyOpacity(opacity) {
        if (_responseRevealed) responseEnglish.style.opacity = String(opacity);
        trainingBtn.applyLanguage(opacity);
        bogBtn.applyLanguage(opacity);
    }

    _applyOpacity(GameSettings.englishOpacity);

    uiContainer.append(signSpace, textContainer, championHolder, bottomSection);
    document.body.appendChild(uiContainer);
    // [heldSign] the name when the sign has settled, then the question, the champion and the roads
    const rest = [textContainer, championHolder];
    if (REST_AT > 0) for (const el of rest) { el.style.opacity = '0'; el.style.transition = 'opacity 0.9s ease'; }
    bottomSection.style.opacity = '0'; bottomSection.style.pointerEvents = 'none';
    requestAnimationFrame(() => { uiContainer.style.opacity = '1'; });
    setTimeout(() => { nameEl.style.opacity = '1'; }, NAME_AT);
    setTimeout(() => {
        if (_leaving) return;
        for (const el of rest) el.style.opacity = '1';
        if (isReturning()) { bottomSection.style.opacity = '1'; bottomSection.style.pointerEvents = ''; }   // (a first-timer has no roads: below)
    }, REST_AT);

    // a first-time player has no road to choose: after a beat with the champion and the question, they step forward and answer, and the crossing begins
    if (!isReturning()) {
        bottomSection.style.opacity = '0'; bottomSection.style.pointerEvents = 'none';
        _autoTimer = setTimeout(() => { if (!_leaving) goTraining(); }, 3200);
    }

    function cleanup() {
        clearTimeout(_autoTimer);
        _state.initialized = false;
        dance.stop();
        if (stopNightSky) { stopNightSky(); stopNightSky = null; }
        if (stopHeroSign) { stopHeroSign(); stopHeroSign = null; }
        blackBg.remove();
        uiContainer.remove();
    }
}
