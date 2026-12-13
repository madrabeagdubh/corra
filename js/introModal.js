import Phaser from 'phaser';
import { FONTS, COLORS, TYPE } from './game/systems/gameTypography.js';
import { allTunes } from './game/systems/music/allTunes.js';
import * as abcjs from 'abcjs';
import { champions } from '../data/champions.js';
import { TradSessionPlayer } from './game/systems/music/tradSessionPlayerScheduled.js';
import { getTuneKeyForChampion } from './game/systems/music/championTuneMapping.js';
import { levelTunes } from './game/systems/music/levelTunes.js';
import { triggerMurmuration } from './game/effects/murmuration.js';
import { ScrollingTextPlayer } from './game/ui/scrollingTextPlayer.js';
import { constellationTexts } from '../data/constellationTexts.js';
import { describeChampion } from './starSky.js';

/* [heroWords] A line in constellationTexts.js can speak of the hero, the champion chosen in the star sky:
     gaBan / enBan   the line as it goes for a woman (without them, ga / en serve for both)
     {ainm}          the champion's name, as the stars spell it (Fionn); {gairm} the name in address (a Fhinn)
     {laoch} {hero}  what kind of champion, as the star sky said it: laoch crua / banlaoch chrua; a hardy hero / heroine
                     ({Laoch} {Hero}: the same with a capital, to begin a line)
   With no champion (?afterdial, straight into the scene), a line that needs a name is left out, and the hero is a man. */
function heroWords(lines, hero) {
    const fem = (hero?.pronouns?.ga?.subject || 'sé') === 'sí';
    const ep = hero ? describeChampion(hero).epithet : { ga: fem ? 'Banlaoch' : 'Laoch', en: fem ? 'A heroine' : 'A hero' };
    const lo = s => s.charAt(0).toLowerCase() + s.slice(1), up = s => s.charAt(0).toUpperCase() + s.slice(1);
    const T = { ainm: hero?.nameGa, gairm: hero?.vocativeGa, laoch: lo(ep.ga), Laoch: up(ep.ga), hero: lo(ep.en), Hero: up(ep.en) };
    const sub = s => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (k in T && T[k] != null) ? T[k] : m);
    return lines
        .filter(l => hero || !/\{(ainm|gairm)\}/.test(`${l.ga} ${l.en} ${l.gaBan ?? ''} ${l.enBan ?? ''}`))
        .map(l => ({ ...l, ga: sub(fem && l.gaBan != null ? l.gaBan : l.ga), en: sub(fem && l.enBan != null ? l.enBan : l.en) }));
}
import { createMoonWidget, getMoonBottomOffset } from './game/ui/moonWidget.js';
import { runOghamDial } from './introOghamDial.js';
import { quality } from './game/systems/quality.js';
import { createDomButton } from './game/systems/gameTypography.js';
import { paintSkyGradient, SKY, NIGHT, SKY_SPIN } from './game/systems/nightPalette.js';
import { createNightScape } from './game/effects/nightScape.js';
import IntroLevelScene from './game/scenes/locations/bog/introLevel.js';   // [introLevel v4]
import { createStarField } from './game/effects/starField.js';
import { requestFullscreenWithFade, resetFullscreenState, isScreenObscured } from './game/ui/fullscreenFade.js';
import { armToastFog, clearToastFog } from './game/ui/toastFog.js';
import { createIntroDrone } from './game/systems/music/introDrone.js';   // [introDrone]




var _audioUnlocked  = false;

(function warmupMusicSystem() {
    setTimeout(function() {
        try {
            const AC  = window.AudioContext || window.webkitAudioContext;
            const tmp = new AC();
            abcjs.parseOnly('X:1\nT:Test\nM:4/4\nL:1/8\nK:C\nCDEF GABc|');
            setTimeout(() => tmp.close(), 100);
        } catch (e) { console.warn('[ConstellationScene] Music warmup:', e); }
    }, 0);
})();

var _preloadedAssets = {
    spriteSheet: null, atlasData: null, validChampions: null,
    firstChampionCanvas: null, randomStartIndex: null,
};
var _prewarmedPlayer = null;

var _heroAssetsReady = (function preloadHeroSelectAssets() {
    const img = new Image();
    img.src   = 'assets/champions/champions-with-kit.png';
    return new Promise((resolve) => {
        img.onload = () => {
            _preloadedAssets.spriteSheet = img;
            fetch('assets/champions/champions0.json')
                .then(r => r.json())
                .then(data => {
                    _preloadedAssets.atlasData      = data;
                    _preloadedAssets.validChampions = champions.filter(c => c && c.spriteKey && c.stats);
                    const idx   = Math.floor(Math.random() * _preloadedAssets.validChampions.length);
                    _preloadedAssets.randomStartIndex = idx;
                    const champ = _preloadedAssets.validChampions[idx];
                    const fname = champ.spriteKey.endsWith('.png') ? champ.spriteKey : champ.spriteKey + '.png';
                    const fd    = data.textures[0].frames.find(f => f.filename === fname);
                    if (fd) {
                        const cv = document.createElement('canvas');
                        cv.width = fd.frame.w; cv.height = fd.frame.h;
                        cv.getContext('2d').drawImage(
                            img, fd.frame.x, fd.frame.y, fd.frame.w, fd.frame.h,
                            0, 0, fd.frame.w, fd.frame.h
                        );
                        _preloadedAssets.firstChampionCanvas = cv;
                    }
                    try {
                        const tuneKey = getTuneKeyForChampion(champ);
                        if (tuneKey) {
                            _prewarmedPlayer = new TradSessionPlayer();
                            _prewarmedPlayer.loadTune(tuneKey);
                        }
                    } catch(e) { console.warn('[ConstellationScene] Music pre-warm failed:', e); }
                    resolve();
                })
                .catch(e => { console.warn('[ConstellationScene] Asset preload failed:', e); resolve(); });
        };
        img.onerror = () => resolve();
    });
})();

export function getPrewarmedPlayer() { return _prewarmedPlayer; }
export function waitForHeroAssets()  { return _heroAssetsReady; }
export function getPreloadedAssets() { return _preloadedAssets; }
export function isAudioUnlocked()    { return _audioUnlocked; }
export function unlockAudio()        { _unlockAudio(); }   // heroSlots: a tap on a saved hero is a first gesture too

/* Take the running intro down in place, before the dial has had a first touch: a saved
   hero was chosen from the strip over it (heroSlots.js) and the game starts from there.
   True if it is down; false (nothing touched, or a partial teardown the caller should
   answer with a reload) if it could not be. */
export function abortIntro() {
    if (_frontAbort) {                                  // [skyFront] the moon and the star sky (starSky.js) are what is up
        const f = _frontAbort; _frontAbort = null;
        try { f(); return true; } catch (e) { console.warn('[skyFront] abort failed:', e); return false; }
    }
    const s = _activeIntro;
    if (!s || s._built || s._aborted) return false;
    _activeIntro = null;
    try { s.abortIntro(); return true; }
    catch (e) { console.warn('[ConstellationScene] abortIntro failed:', e); return false; }
}

function _unlockAudio() {
    if (_audioUnlocked) return;
    try {
        const AC  = window.AudioContext || window.webkitAudioContext;
        const tmp = new AC();
        if (tmp.state === 'suspended') tmp.resume();
        const buf = tmp.createBuffer(1, 1, 22050);
        const src = tmp.createBufferSource();
        src.buffer = buf; src.connect(tmp.destination); src.start(0);
        _audioUnlocked = true;
        setTimeout(() => tmp.close(), 100);
    } catch (e) { console.warn('[ConstellationScene] Audio unlock:', e); }
}

var _sceneInitialized = false;
var _frontAbort = null;    // [skyFront] how to take the star sky front down, for a saved hero chosen over it (heroSlots.js)
export function registerFrontAbort(fn) { _frontAbort = fn || null; }
var _activeIntro = null;   // the ConstellationScene while its dial waits for a first touch (see abortIntro)

// [introLevel v4] The live-rendered ground is the main version now (was ?level=1,
// a spike gated behind that param while the procedural pipeline was being proven
// out against the old painted plates). Permanently on; fps/horizon/dolly stay
// URL-tunable dev knobs (see IntroLevelScene's constructor), just off by default.
const LEVEL_ON = true;
/* opts (the star sky front, heroSelect.js): dialSeen -- start past the ogham dial, as ?afterdial does; heroSign -- the
   chosen champion's sign (starSky.js championSign), drawn as the last constellation, the hero, in place of the authored
   one; onReady -- called once the scene's sky and constellations are up, so the front can hand over to it;
   arriveSpin -- come in whirling, as out of the well's water, the whirl slowing to rest on the hound (the first
   constellation), whose stars then twinkle up; arriveWait -- a function giving a promise: the whirl starts when it
   resolves (the front, as it begins to fade into the scene). */
export function initConstellationScene(onComplete, startPhase, opts = {}) {
    if (_sceneInitialized) return;
    _sceneInitialized = true;
    resetFullscreenState();
    document.fonts.load('1.8rem Urchlo').catch(() => {});
    document.fonts.load('1.8rem Aonchlo').catch(() => {});
    const game = new Phaser.Game({
        type: Phaser.AUTO, width: window.innerWidth, height: window.innerHeight,
        backgroundColor: NIGHT.baseCss, parent: 'gameContainer',
        // [introLevel v4] ?level=1: the level scene lives in THIS game (the main game does not
        // exist until the intro has ended).
        scene: LEVEL_ON ? [ConstellationScene, IntroLevelScene] : [ConstellationScene],
        scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
        input: { touch: true },
        // a weak phone is not asked for sixty frames a second of stars and figures (systems/quality.js); ?introfps=N tries a number
        fps: { limit: (() => { const m = /[?&]introfps=(\d+)/.exec(location.search); return m ? +m[1] : quality.get().fps })() },
    });
    window.introGame = game;     // (console / tests)
    // dev: ?afterdial=0.15 goes straight to the constellations, as if the poem had been read and the English set to that opacity
    const _ad = /[?&]afterdial=([0-9.]+)/.exec(location.search);
    if (_ad) { game.registry.set('dialSeen', true); startPhase = parseFloat(_ad[1]); }
    if (opts.dialSeen) game.registry.set('dialSeen', true);
    game.registry.set('heroSign', opts.heroSign || null);
    game.registry.set('hero', opts.hero || null);      // [heroWords] the champion chosen, for the druid's words
    game.registry.set('holdSign', opts.holdSign || null);   // [heldSign] () => bool or a promise of one: end on the hero's sign, held for the road
    game.registry.set('onReady', opts.onReady || null);
    game.registry.set('arriveSpin', !!opts.arriveSpin);
    game.registry.set('arriveWait', opts.arriveWait || null);
    // [oneSky] skyFollow(getter): given, once the sky is up, a function telling where this scene's stars are now ({ rot, degs, cx,
    // cy, waiting }: the view's turn in degrees and the middle it turns round, the star wheels' turns, still waiting to arrive);
    // arriveState(): { degs } the star wheels to arrive with, where the front's whirl has them
    game.registry.set('skyFollow', opts.skyFollow || null);
    game.registry.set('arriveState', opts.arriveState || null);
    game.registry.set('onComplete', onComplete);
    game.registry.set('startPhase', startPhase);
    return game;
}

const CONSTELLATION_DATA = [
{ id: 'naomhog', starOffsets: [
        { lx:  1.37, ly: -0.10 }, { lx:  0.55, ly:  0.37 }, { lx:  0.13, ly: -0.07 },
        { lx: -0.64, ly: -0.02 }, { lx: -1.40, ly: -0.38 },
    ], connections: [
        { from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 3 }, { from: 3, to: 4 },
    ]},
    // [conReach] The Boar side-on, wider than tall (it was a tall diagonal, whose lowest
    // stars sat on the text band): snout and tusk right, bristled back, a leg fore and aft.
    { id: 'torc', starOffsets: [
        { lx:  1.40, ly:  0.10 },   // 0 snout
        { lx:  1.12, ly:  0.38 },   // 1 tusk
        { lx:  0.82, ly: -0.28 },   // 2 brow
        { lx:  0.18, ly: -0.58 },   // 3 bristles, high on the shoulders
        { lx: -0.48, ly: -0.46 },   // 4 back
        { lx: -1.18, ly: -0.18 },   // 5 rump
        { lx: -1.02, ly:  0.56 },   // 6 hind leg
        { lx:  0.42, ly:  0.52 },   // 7 foreleg
    ], connections: [
        { from: 0, to: 1 }, { from: 0, to: 2 }, { from: 2, to: 3 },
        { from: 3, to: 4 }, { from: 4, to: 5 }, { from: 5, to: 6 }, { from: 2, to: 7 },
    ]},
    { id: 'cuirt', starOffsets: [
        { lx: -1.30, ly:  0.40 }, { lx: -0.85, ly: -0.55 }, { lx: -0.30, ly: -1.10 },
        { lx:  0.00, ly: -1.35 }, { lx:  0.30, ly: -1.10 }, { lx:  0.85, ly: -0.55 },
        { lx:  1.30, ly:  0.40 },
    ], connections: [
        { from: 0, to: 1 }, { from: 1, to: 2 }, { from: 2, to: 3 },
        { from: 3, to: 4 }, { from: 4, to: 5 }, { from: 5, to: 6 },
    ]},
    { id: 'draoi', starOffsets: [
        { lx:  0.42, ly:  1.13 }, { lx:  1.05, ly:  1.23 }, { lx: -0.46, ly:  0.19 },
        { lx: -0.06, ly: -1.15 }, { lx: -0.96, ly: -1.40 },
    ], connections: [
        { from: 0, to: 1 }, { from: 0, to: 2 }, { from: 2, to: 3 }, { from: 3, to: 4 },
    ]},
    { id: 'laoch', starOffsets: [
        { lx:  0.78, ly: -1.45 }, { lx:  0.21, ly: -1.03 }, { lx: -0.33, ly: -0.79 },
        { lx:  0.71, ly:  0.00 }, { lx: -0.74, ly:  0.11 }, { lx: -0.64, ly:  1.05 },
    ], connections: [
        { from: 0, to: 1 }, { from: 1, to: 2 }, { from: 1, to: 3 },
        { from: 2, to: 4 }, { from: 4, to: 5 },
    ]},
];

const SPIRAL_A = 550, SPIRAL_B = 0.9, SPIRAL_STEP = 1.45;   // the old spiral layout (unused)
// [skyChoreo] THE SKY, AUTHORED. Where each constellation sits, in constellation-sizes from
// the sky's centre (x right, y down; one size = the `usable` span in buildConstellations,
// about two thirds of the screen's width on a phone, a third of its height). Anywhere is fine
// as long as no two are closer than SKY_MIN_GAP -- checked at start-up, with a warning.
const SKY_LAYOUT = {
    naomhog:    [ 0.0,  0.0],   // the curragh: straight ahead, where the poem left us (the first constellation now)
    torc:       [ 0.0,  1.4],   // the boar: straight below the curragh -- it rises into view beneath it
    cuirt:      [-3.0,  2.0],   // Tethra's court: far west, low, near the land
    draoi:      [-0.6, -2.1],   // the druid: overhead
    laoch:      [ 3.4,  1.0],   // the hero
};
const SKY_MIN_GAP = 1.2;
// [conReach] A constellation sits CON_SCREEN_Y down the screen (panCameraTo's H*0.32 offset)
// and its wider side spans the `usable` size; its height is capped at CON_V_FRAC of that, so
// the lowest stars (plus their touch radius) stay clear of the text band below. The band's
// top edge is floored to match (see _druidQueenBandGeometry).
const CON_SCREEN_Y = 0.18;
const CON_V_FRAC   = 0.8;
const CON_USABLE   = 0.68;   // of min(W, H): as in buildConstellations
const CON_HIT      = 0.09;   // of min(W, H): as in hitR()

// How the view travels TO each constellation. ms / ease: timing. arc: sideways bulge of the
// path as a fraction of its length (the old wheeling swoop; negative bulges the other way).
// via: points to pass through on the way, in the same units as SKY_LAYOUT. wheel: extra
// degrees of star-wheel spin on top of what the sideways motion gives. Anything left out
// takes SKY_MOVE_DEFAULT.
const SKY_MOVE_DEFAULT = { ms: 3000, ease: 'Cubic.easeInOut', arc: 0.28, via: null, wheel: 0 };
const SKY_MOVES = {
    naomhog:    { ms: 3200, ease: 'Cubic.easeInOut', arc:  0.30, wheel:  14 },   // "And at sea?"
    torc:       { ms: 2600, ease: 'Cubic.easeInOut', arc: -0.08, wheel:   0 },   // the boar rises beneath
    cuirt:      { ms: 4200, ease: 'Quad.easeInOut',  arc:  0.18 },               // a heavy descent
    draoi:      { ms: 4800, ease: 'Sine.easeInOut',  arc:  0.20 },               // [plainPan] one long move
    laoch:      { ms: 3600, ease: 'Cubic.easeInOut', arc: -0.25, wheel:  12 },   // the long sweep to the hero
};
// Star-wheel degrees per px of sideways travel (the old sweep's rate).
const SKY_WHEEL_PER_PX = 0.018;

const TRAIL_SMOOTH = 0.28, TRAIL_MAX = 70;
const LINE_LINGER_MS = 7600;
// The pace of the text after a constellation: it must not make a player wait. It comes in already part-way up its band, fades in quickly and
// scrolls a little faster than the default (30 px/s). Tune here.
const CON_TEXT = { speed: 38, preScroll: 0.40, fadeMs: 350 };
const CON_FLASH_MS = 520;     // the figure's flash when its last line is drawn
const RIPPLE_MS = 900, RIPPLE_MAX_R = 55, RIPPLE_ALPHA = 0.75;
/* [starHint] The idle hint: a shooting star that traces a real stroke. */
const HINT_LAST_INDEX = 0;      // hint runs for constellations 0..this (0 = the first only)
const HINT_FIRST_MS  = 6000;    // idle before the streak
const HINT_REPEAT_MS = 14000;   // between streaks while the player is still idle
const HINT_RETRY_MS  = 9000;    // after a stroke that didn't finish the constellation
const HINT_MAX_STARS = 3;       // stars shown: 3 = two legs, "one, to the next, to the next"
const HINT_SPEED     = 0.18;    // world px per ms along a leg
const HINT_LEG_MIN_MS = 550, HINT_LEG_MAX_MS = 1000;
const HINT_TAIL_PX   = 70;

// ── Moon rest position ────────────────────────────────────────────────────────
// Fixed px from the bottom edge of the screen after swipe.
// This is the only value you need to tune — consistent across all window sizes.
const MOON_REST_FROM_BOTTOM = 120;

/* [dread] Cúirt Fhomhóir: where the queen turns from anger to fear. The lines go
   red and the connection tone goes wrong. DREAD_LINES / DREAD_SOUND switch each
   half off independently. */
const DREAD_ID = 'cuirt';
const DREAD_LINES = true, DREAD_SOUND = true;
// The calm palette is exactly what used to be hard-coded in drawScene(), the
// ripple loop and the trail, so every other constellation looks as it did.
const PAL_CALM  = { glow:0x99ccff, core:0xddeeff, ripple:0x99ddff, ripple2:0xddeeff,
                    trailGlow:0x99ccff, trailMid:0xddeeff, trailHead:0xffffff };
const PAL_DREAD = { glow:0xb01414, core:0xff4536, ripple:0xff5a48, ripple2:0xffb0a0,
                    trailGlow:0xb01414, trailMid:0xff5a48, trailHead:0xffd8d0 };
/* The connection tone. DREAD_CHIME_OCT multiplies the constellation's sfx root
   (41.2Hz for cuirt) up to about E4, and it is that high on purpose: a phone
   speaker gives up somewhere below ~250Hz, and a dread tone with no body left
   would just be a click. Each join starts DREAD_STEP_SEMITONES lower than the
   last; the whole cluster then sinks DREAD_DROOP_CENTS as it decays. */
const DREAD_CHIME_OCT = 8, DREAD_STEP_SEMITONES = 1;
const DREAD_CHIME_S = 2.4, DREAD_DROOP_CENTS = 60, DREAD_TREMOLO_HZ = 5.5;
// root, minor second, tritone, octave, minor ninth, tritone above the octave
const CALM_CHORD  = [[1,0],[1.5,1],[2,2],[2.381,3],[3,4],[4,5]];
const DREAD_CHORD = [[1,0],[1.0595,1],[1.4142,2],[2,3],[2.1189,4],[2.8284,5]];

const AMERGIN_LINES = [
    { ga: 'Cé an té le nod slí na gcloch sléibhe?', en: 'Who knows the way of the mountain stones?' },
    { ga: 'Cé gair aois na gealaí?',                en: 'Who foretells the ages of the moon?' },
    { ga: 'Cá dú dul faoi na gréine?',              en: 'Who knows where the sun rests?' },
    { ga: 'Cé beir buar ó thigh Teathra?',          en: 'Who can raid the house of Teathra?' },
    { ga: 'Cé buar Teathra le gean?',               en: 'Who can charm the sunless king?' },
];

/* n1-top@3x.png is blue-dominant, and a Phaser tint only multiplies — it can
   darken the blue but never add green. So the image is redrawn once through a
   Canvas2D filter, which can rotate the hue, and registered as its own texture.
   index.html's loader applies the same filter string to the same asset.
   If the browser has no ctx.filter the original is used unchanged: the scene
   stays purple rather than breaking. */
function _nightNebula(scene, img) {
    const KEY = 'nebulaNight';
    if (scene.textures.exists(KEY)) return KEY;
    try {
        const cv = document.createElement('canvas');
        cv.width = img.width; cv.height = img.height;
        const c = cv.getContext('2d');
        if (typeof c.filter === 'undefined') return img;
        c.filter = NIGHT.nebulaFilter;
        c.drawImage(img, 0, 0);
        scene.textures.addCanvas(KEY, cv);
        return KEY;
    } catch (e) {
        console.warn('[ConstellationScene] Nebula recolour failed:', e);
        return img;
    }
}

// [wheelsEase] How long the star wheels take to wind down once the poem has ended.
// [skyFront] The arrival out of the well (arriveSpin): how far round the view starts, in degrees; how fast the star
// wheels race at first (times their usual speed); how long the whirl takes to come to rest (Cubic ease-out: fastest at
// first, ~3*ARRIVE_DEG/ARRIVE_MS degrees a millisecond, matching the water's whirl as the sky fades into it).
const ARRIVE_DEG = 120, ARRIVE_WHEELS = 30, ARRIVE_MS = 2600;
// [skyFront] The landing: the whirl stops with the hound at the sight (mid-screen, where the well's whirl was centred) and
// the land out of view; a beat (ARRIVE_BEAT_MS) and the view tilts down (ARRIVE_TILT of the screen) as the land rises
// into the foot of the frame (from ARRIVE_LAND_VH below), over ARRIVE_LAND_MS; the moon tile comes up with the land
// (ARRIVE_TILE_AT through the tilt), and the hound's stars twinkle up once all is still.
const ARRIVE_TILT = 0.22, ARRIVE_LAND_VH = 36, ARRIVE_BEAT_MS = 500, ARRIVE_LAND_MS = 2600, ARRIVE_TILE_AT = 0.55;
// (the land: the level's ground canvases, its haze and light, and the figures over it, moved together by the CSS
// `translate` property, which leaves their own transforms alone. Not the level's screen-space layers -- its vignette
// above all, which, moved, showed its top edge as a faint band going up the screen)
const LAND_SEL = ['#pgr-ground', '#pgr-objects', '#pgr-mountain-img', '#pgr-light', '#pgr-intro-fog', '#steep-face-overlay', '[data-nightscape]'];
function landDown(on, animate) {
    if (!document.getElementById('land-arrive-css')) {
        const st = document.createElement('style'); st.id = 'land-arrive-css';
        st.textContent = LAND_SEL.map(q => `body.land-arrive ${q}`).join(',') + `{transition:translate ${ARRIVE_LAND_MS}ms cubic-bezier(.65,0,.35,1) !important}\n` +
            LAND_SEL.map(q => `body.land-down ${q}`).join(',') + `{translate:0 ${ARRIVE_LAND_VH}vh}\n` +
            // (the moon's glow on the land, whose moon tile is not up yet: it comes up with the tile)
            `body.land-down #intro-moon-glow{filter:opacity(0)}\nbody.land-arrive #intro-moon-glow{transition:filter 1.4s ease ${Math.round(ARRIVE_LAND_MS * ARRIVE_TILE_AT)}ms !important}`;
        document.head.appendChild(st);
    }
    document.body.classList.toggle('land-arrive', !!animate);
    document.body.classList.toggle('land-down', !!on);
}
const WHEELS_EASE_MS = (() => {
    const m = /[?&]wheelsEase=([0-9]+)/.exec((typeof location !== 'undefined' && location.search) || '');
    return m ? parseInt(m[1], 10) : 5500;   // ?wheelsEase=0 gives back the old abrupt stop
})();
// The harp's load (soundfont parsing and decoding) is main-thread work in bursts, so it waits
// until the wheels' speed has fallen below this fraction of full.
const HARP_KICK_AT = 0.1;

export class ConstellationScene extends Phaser.Scene {
    constructor() {
        super({ key: 'ConstellationScene' });
        this.currentIndex = 0;
        this.canInteract  = false;
        this.isDrawing  = false;
        this.strokeHits = [];
        this.trailPts   = [];
        this.smoothX = 0; this.smoothY = 0;
        this.audioContext = null;
        this.worldG = null; this.trailG = null;
        this.ripples = []; this.constellations = [];
        this.pulseTimer = null; this.pulseIdx = 0;
        this.worldCX = 0; this.worldCY = 0;
        this.moonPhase       = 0.05;
        this._moonWidget     = null;
        this._moonSwipeDone  = false;
        this._moonFinalTopPx = null;
        this._skipMenuOpen   = false;
        this.moonOverlay     = null;
        this.irishOverlayEl  = null;
        this.englishEl       = null;
        this._textPlayer       = null;
        this._completionPlayer = null;
        this._harpStarted      = false;
        this._darkImageEl      = null;
        this._shadowHillEl     = null;
        this.spinAngle         = 0;
    }

    get W() { return this.scale.width; }
    get H() { return this.scale.height; }

    // ── ScrollingTextPlayer clearance ─────────────────────────────────────────
    _stpClearance() {
        const minDim   = Math.min(window.innerWidth, window.innerHeight);
        const moonR    = Math.max(24, Math.round(minDim * 0.055));
        const moonD    = moonR * 2;
        const pad      = 18;
        const wrapperH = moonD + pad * 2;
        return Math.round(102 + wrapperH / 2) + 8;
    }

    preload() {
        this.load.image('shadowHill', './assets/shadowHill.png');
        this.load.image('naomhog', './assets/naomhog.png');
        this.load.image('cuirt',   './assets/cuirt.png');
    }

    create() {
        /* The sky goes up first and the dial is played over it. create()
           decides; _buildSky() and _build() construct.

           This used to call this.scene.restart() once the poem finished, which
           was far too blunt: a restart re-runs preload(), so the image loader
           tripped over keys it already had ("Failed to process file: naomhog"),
           and update() had already been running against a scene that create()
           had returned from without building anything. All that was wanted was
           to defer the second half of create().

           Then the dial ran over an opaque backdrop and revealed index.html's
           loader starfield at the pull-back, and this scene built wheels of its
           own on top of THAT — three starfields, two of them swapped in front of
           the player. The sky is built once, here, and never replaced. */
        armToastFog();   // grey fog over Chrome's fullscreen toast -- see toastFog.js
        this._buildSky();
        // [introLevel v4] SPIKE: ?level=1 puts a real level under the sky, in place of the
        // painted plates. Dev-only; see js/game/scenes/locations/bog/introLevel.js.
        if (LEVEL_ON && !this.scene.isActive('intro_level')) {
            if (this.scene.get('intro_level')) {
                this.scene.launch('intro_level');
                this.events.once('shutdown', () => { try { this.scene.stop('intro_level'); } catch (e) {} });
            } else {
                console.error('[introLevel] scene is not registered in the intro game');
                const d = document.createElement('div');
                d.style.cssText = 'position:fixed;left:6px;top:6px;z-index:2147483646;font:12px monospace;color:#f88;background:rgba(0,0,0,.6);padding:3px 7px;';
                d.textContent = 'introLevel: scene NOT registered in the intro game';
                document.body.appendChild(d);
            }
        }
        if (!this.registry.get('dialSeen')) {
            this.registry.set('dialSeen', true);
            _activeIntro = this;
            runOghamDial({
                parent: 'gameContainer',
                showThrough: true,
                // The dial does not own the land; it only says where its moon is
                // and when the camera starts to move.
                onPhase   : (phase, cx, cy, d) => this._nightScape?.setMoon(cx, cy, phase, d),
                onPullBack: (ms, target)       => this._nightScape?.pullBack(ms, target),
                // The dolly rides the poem, so the land recedes as it is read.
                onProgress : (u)               => { this._nightScape?.setProgress(u); this._drone?.progress(u); },   // [introDrone] the poem steers the drone
                // The fullscreen request this same touch triggers below can
                // cover the screen for the better part of a second. Without
                // this, the poem's clock keeps running behind that overlay
                // and line 0 loses most of its visible time to a black
                // screen before the player has even seen it once.
                isObscured : ()                => isScreenObscured(),
                onAbortable : (fn)             => { this._abortDial = fn; },
                // Ask for fullscreen on the dial's own first touch, not whatever
                // later touch first reaches the Phaser canvas -- by then the moon
                // widget's rest position has already been computed against the
                // smaller, chrome-included viewport, and fullscreen's resize
                // visibly shifts everything anchored to the screen edges.
                onFirstTouch: () => {
                    console.log('[ConstellationScene] onFirstTouch fired -- requesting fullscreen');
                    this._warmDrone();   // [introDrone] the build-up begins with the poem
                    requestFullscreenWithFade(); _unlockAudio();
                },
            })
                .then(phase => { if (this._aborted) return;
                    this._dialPhase = phase; this._build(); })
                .catch(() => { if (!this._aborted) this._build(); });     // never strand the player
            return;
        }
        this._build();
    }

    /* Everything the dial needs to be standing in front of, and nothing else.
       Runs before the poem; _build() must not repeat it. */
    _buildSky() {
        if (this._skyBuilt) return;
        this._skyBuilt = true;
        const wSize = 5000;
        this._wSize  = wSize;
        this.worldCX = wSize / 2; this.worldCY = wSize / 2;
        this.cameras.main.setBackgroundColor(NIGHT.baseCss);
        this.cameras.main.setBounds(0, 0, wSize, wSize);
        // [oneNight] behind the gradient, the night's middle colour: what shows at the corners if the view is turned far
        // (the arrival out of the well turns it a third of the way round)
        this.cameras.main.setBackgroundColor(SKY.mid);
        // [oneNight] the sky's gradient behind everything, fixed to the screen, as the champion sky has it
        const _paintGrad = () => {
            if (this.textures.exists('skyGradient')) this.textures.remove('skyGradient');
            const t = this.textures.createCanvas('skyGradient', 4, 512); paintSkyGradient(t.getContext(), 4, 512); t.refresh();
            if (this._skyGrad) this._skyGrad.setTexture('skyGradient');
            else this._skyGrad = this.add.image(0, 0, 'skyGradient').setOrigin(0.5).setScrollFactor(0).setDepth(0);
            this._place();
        };
        // (oversized and centred: the camera tilts a little as the sky turns, and no corner may show)
        this._place = () => { this._skyGrad?.setPosition(this.W / 2, this.H / 2).setDisplaySize(this.W * 1.5, this.H * 1.25); };
        _paintGrad();
        this.scale.on('resize', () => { try { this._place(); } catch (e) {} });
        /* Live polar stars about a hub above the top edge — see
           js/game/effects/starField.js for why the baked wheels had to go. The
           handles expose `.angle` in degrees, which is the whole of what
           updateSpin() and panCameraTo() ever wanted from a RenderTexture. */
        this._starField = createStarField(this);
        [this._bgWheelRt, this._driftWheelRt, this._fgWheelRt] = this._starField.layers;
        [this._bgWheelSpeed, this._driftWheelSpeed, this._fgWheelSpeed] = this._starField.speeds;
        this.drawNebula(wSize);
        /* The land goes up with the sky, before the dial, and outlives it. The
           dial cannot own this: handOff() removes its root. */
        this._nightScape = createNightScape({ parent: document.body });
    }

    _build() {
        this._built = true;
        this.initAudio();
        this._onComplete = this.registry.get('onComplete') || null;
        // Seeded by the ogham dial when it has run: the player already set this,
        // and starting from 0.05 would silently undo their choice.
        // Read HERE and not in the constructor — this.registry does not exist
        // until the scene has been added to the manager.
        // From the dial we just awaited, or from the registry if the scene
        // was started with one.
        const _seed = (typeof this._dialPhase === 'number')
            ? this._dialPhase : this.registry.get('startPhase');
        if (typeof _seed === 'number') this.moonPhase = _seed;
        // The dial ran, so it has already shown the poem, taken the first
        // touch (unlocking audio) and left its moon at the widget's rest
        // position. This scene must not replay the opening.
        this._dialRan = (typeof _seed === 'number');
        this._frozenAmerginLine = null;
        // The sky is already up — _buildSky() ran before the dial did.
        const wSize = this._wSize;
        this.worldG  = this.add.graphics().setDepth(10);
        this.rippleG = this.add.graphics().setDepth(11);
        this.trailG  = this.add.graphics().setScrollFactor(0).setDepth(13);
        this.uiCamera = this.cameras.add(0, 0, this.W, this.H)
            .setName('ui').setBackgroundColor('rgba(0,0,0,0)');
        this.uiCamera.ignore(this.children.list.filter(o => o.depth !== 22));
        this.cameras.main.ignore(this.children.list.filter(o => o.depth === 22));
        this.buildConstellations(wSize);
        const c0 = this.constellations[0];
        this.cameras.main.setScroll(c0.wcx - this.W / 2, c0.wcy - this.H / 2 - this.H * 0.38);
        this.worldG.setAlpha(0);
        // iOS Safari: without touch-action:none a finger drag on the canvas is taken for a page pan / edge
        // gesture and cancelled, so the stars could be touched but never joined. (The moon works: its own
        // listeners preventDefault.)
        try {
            const cv = this.game.canvas, host = cv.parentElement
            for (const el of [cv, host, document.body]) if (el) { el.style.touchAction = 'none'; el.style.webkitUserSelect = 'none'; el.style.userSelect = 'none'; el.style.webkitTouchCallout = 'none' }
        } catch (_) {}
        // iOS: the toolbars collapse (and fullscreen toggles) without a reliable resize event, so Phaser can be left
        // with the canvas's OLD position and every touch lands a toolbar's height from where the finger is: the stars
        // are touched but never hit. Re-measure before Phaser reads each touch (window capture runs first).
        try {
            const remeasure = () => { try { this.scale.updateBounds() } catch (_) {} }
            window.addEventListener('touchstart', remeasure, { capture: true, passive: true })
            window.addEventListener('pointerdown', remeasure, { capture: true, passive: true })
            window.addEventListener('orientationchange', () => setTimeout(() => { try { this.scale.refresh() } catch (_) {} }, 300))
            if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { try { this.scale.refresh() } catch (_) {} })
            this.events.once('shutdown', () => { window.removeEventListener('touchstart', remeasure, true); window.removeEventListener('pointerdown', remeasure, true) })
            if (new URLSearchParams(location.search).has('touchdebug')) {      // ?touchdebug=1: a red dot where Phaser thinks you touched, a ring round each star's hit area
                const g = this.add.graphics().setDepth(100000)
                const R = this.hitR()
                this.input.on('pointerdown', p => {
                    g.clear(); g.fillStyle(0xff2020, 0.9).fillCircle(p.worldX, p.worldY, 10)
                    g.lineStyle(2, 0x40ff40, 0.9)
                    for (const c of this.constellations || []) for (const st of c.stars || []) g.strokeCircle(st.wx, st.wy, R)
                })
                this.input.on('pointermove', p => { if (p.isDown) g.fillStyle(0xff2020, 0.6).fillCircle(p.worldX, p.worldY, 5) })
            }
        } catch (_) {}
        this.input.on('pointerdown', this.onPointerDown, this);
        this.input.on('pointermove', this.onPointerMove, this);
        this.input.on('pointerup',   this.onPointerUp,   this);
        const fsHandler = () => {
            requestFullscreenWithFade(); _unlockAudio();
            this.game.canvas.removeEventListener('pointerdown', fsHandler);
            this.game.canvas.removeEventListener('touchstart',  fsHandler);
        };
        this.game.canvas.addEventListener('pointerdown', fsHandler, { once: true, passive: true });
        this.game.canvas.addEventListener('touchstart',  fsHandler, { once: true, passive: true });
        this.buildMoonOverlay();
        // [skyFront] the front waits on this to hand over (see initConstellationScene)
        const _follow = this.registry.get('skyFollow');   // [oneSky]
        if (_follow) { this.registry.set('skyFollow', null); try { _follow(() => this._skyNow()); } catch (e) { console.warn('[oneSky] follow:', e); } }
        const _ready = this.registry.get('onReady');
        if (_ready) { this.registry.set('onReady', null); this.time.delayedCall(150, () => { try { _ready(); } catch (e) { console.warn('[skyFront] onReady:', e); } }); }

        /* The single shadowHill plate is gone. It was one flat image at
           z-index 99999 with the druid and queen painted into it, so it could
           take neither its own scale factor in the pull-back nor its own
           moonlight. nightScape.js carries it as layers instead — see
           midHeadland.png in that file's table. */
        this._syncNightScape(this.moonPhase);
    }

    // ── Dark image ────────────────────────────────────────────────────────────
    _showDarkImage(id) {
        this._hideDarkImage(true);
        const W = this.W, H = this.H;
        const el = document.createElement('img');
        el.src = `assets/stars/${id}.png`;
        el.onerror = () => { el.src = 'assets/sc01.png'; };
        el.style.cssText = [
            'position:fixed;width:auto;',
            `max-height:${Math.round(H * 0.50)}px;max-width:${Math.round(W * 0.70)}px;`,
            'left:50%;top:45%;transform:translate(-50%,-50%) scale(2);',
            'pointer-events:none;z-index:99993;opacity:0;',
            'transition:opacity 1.2s ease-out;mix-blend-mode:screen;',
        ].join('');
        document.body.appendChild(el);
        this._darkImageEl = el;
        requestAnimationFrame(() => { if (el.parentNode) el.style.opacity = '0.65'; });
    }
    _hideDarkImage(immediate = false) {
        const el = this._darkImageEl; if (!el) return;
        this._darkImageEl = null;
        if (immediate) { el.remove(); return; }
        el.style.transition = 'opacity 0.9s ease-out'; el.style.opacity = '0';
        setTimeout(() => el.remove(), 950);
    }

    // ── Moon overlay ──────────────────────────────────────────────────────────
    buildMoonOverlay() {
        const H = this.H;

        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;pointer-events:none;';
        this.moonOverlay = overlay;

        // The dial's poem has replaced the looping Amergin line. Kept behind
        // the flag so the scene still stands alone without the dial.
        let currentLyricIndex = Math.floor(Math.random() * AMERGIN_LINES.length);
        // The dial's poem has replaced the looping Amergin line. With the dial,
        // the overlay starts empty and is reused by the constellation texts.
        // Two jobs, one variable, and they came apart when the dial took
        // over the opening. `line` is what this overlay DISPLAYS;
        // _frozenAmerginLine is the question carried to the champion screen,
        // whose 'Cé murach mise.' only answers a 'Cé...?'. The dial's poem
        // replaces the display and nothing else.
        let line = this._dialRan ? { ga: '', en: '' }
                                 : AMERGIN_LINES[currentLyricIndex];
        this._frozenAmerginLine = AMERGIN_LINES[currentLyricIndex];

        const irishEl = document.createElement('div');
        irishEl.textContent = line.ga;
        irishEl.style.cssText = [
            `font-family:Aonchlo, serif;font-size:${TYPE.domBody.size};`,`color:${COLORS.irish};text-align:center;`,
            'text-shadow:0 0 18px rgba(0,0,0,0.9);padding:0 6%;',
            'pointer-events:none;opacity:1;transition:opacity 0.8s ease-in-out;',
            'position:absolute;left:0;right:0;',
            `top:${Math.round(H * 0.12)}px;`,
        ].join('');
        this.irishOverlayEl = irishEl;

        const enEl = document.createElement('div');
        enEl.textContent = line.en;
        enEl.style.cssText = [
            `font-family:${FONTS.english};font-size:${TYPE.domBodyEn.size};`,
            `color:${COLORS.druid};text-align:center;`,
            'text-shadow:0 0 12px rgba(0,0,0,0.9);padding:0 6%;',
            `pointer-events:none;opacity:${this.moonPhase};transition:opacity 0.5s ease;`,
            'position:absolute;left:0;right:0;',
            `top:${Math.round(H * 0.22)}px;`,
        ].join('');
        this.englishEl = enEl;

        this._lyricInterval = setInterval(() => {
            if (this._moonSwipeDone) return;
            if (this._dialRan) return;
            currentLyricIndex = (currentLyricIndex + 1) % AMERGIN_LINES.length;
            line = AMERGIN_LINES[currentLyricIndex];
            this._frozenAmerginLine = line;
            irishEl.style.opacity = '0'; enEl.style.opacity = '0';
            setTimeout(() => {
                irishEl.textContent   = line.ga;
                enEl.textContent      = line.en;
                irishEl.style.opacity = '1';
                enEl.style.opacity    = String(this.moonPhase || 0.05);
            }, 800);
        }, 10000);

        overlay.appendChild(irishEl);
        overlay.appendChild(enEl);
        document.body.appendChild(overlay);

        this._moonWidget = createMoonWidget({
            initialPhase : this.moonPhase,
            showSlider   : false,
            corner       : 'bottom-center',
            onChange     : (phase) => {
                this.moonPhase = phase;
                enEl.style.opacity = String(phase);
                this._syncNightScape(phase);

                if (!this._moonSwipeDone && !this._dialRan && phase > 0.25)   /* [enCurve] past a half moon */ {
                    this._moonSwipeDone = true;
                    clearInterval(this._lyricInterval);
                    requestFullscreenWithFade();
                    _unlockAudio();
                    this._driftMoonToBottom();
                    this.settleMoon();
                }
            },
        });

        // Position moon at 35vh to start
    
const wrapper = this._moonWidget.element;
// The level scene clears the flowers from behind the moon (see introLevel.js _trackMoon), and
// that scene has no reference to this widget -- so it finds the element by this tag.
if (wrapper) wrapper.dataset.introMoon = '1';
if (wrapper) {
    const earlyUnlock = () => {
        requestFullscreenWithFade();
        _unlockAudio();
        wrapper.removeEventListener('pointerdown', earlyUnlock);
    };
    wrapper.addEventListener('pointerdown', earlyUnlock, { passive: true });
}
        /* The dial has said the poem, taken the first touch and left its moon at
           rest. Everything the swipe used to do still has to happen — it was
           the only caller of settleMoon(), which pans the camera and then runs
           _startPostSettleSequence(): the druid's speech and the constellation
           texts. Skipping the branch skipped the trigger too, which is why the
           scene sat on the Amergin line. */
        if (this._dialRan) this._beginAfterDial();

        if (wrapper) {
            const moonD    = this._moonWidget.moonD;
            const pad      = 18;
            const wrapperH = moonD + pad * 2;

            // Fixed distance from bottom edge — tune MOON_REST_FROM_BOTTOM above.
            this._moonFinalTopPx = H - wrapperH - MOON_REST_FROM_BOTTOM;

            if (this._dialRan) {
                // With the dial, the moon is ALREADY at rest — its pull-back
                // landed on this exact spot, so there's no drift animation to
                // protect here (unlike the swipe path below). Anchor to the
                // bottom edge directly instead of freezing an absolute top
                // pixel computed from H: if fullscreen engages LATER — not
                // during the dial, but afterward, via the widget's own
                // earlyUnlock tap, the canvas fallback, or the restore button
                // — a frozen top pixel would strand the widget once the
                // viewport grows taller. Same class of bug already fixed for
                // the druid/queen band's text spacing.
                wrapper.style.top    = 'auto';
                wrapper.style.bottom = MOON_REST_FROM_BOTTOM + 'px';
            } else {
                // Starting at 35vh for the drift-down ANIMATION below.
                // _driftMoonToBottom() switches this to bottom-anchoring once
                // that animation completes, so it ends up resize-safe too —
                // just not before the drift has had its moment.
                wrapper.style.bottom = 'auto';
                wrapper.style.top    = Math.round(H * 0.35) + 'px';
            }
            wrapper.style.left      = '50%';
            wrapper.style.transform = 'translateX(-50%)';
            wrapper.style.transition = 'none';
            // [skyFront] arriving out of the well, the moon tile is not there yet: it comes up a beat after the whirl
            // has come to rest (settleMoon)
            if (this.registry.get('arriveSpin')) { wrapper.style.opacity = '0'; wrapper.style.pointerEvents = 'none'; }
        }

        this._moonWidget.setLongPressHandler(() => {
            if (!this._moonSwipeDone) return;
            this._openSkipMenu();
        });

        this._moonWidget.setLongPressProgressHandler((p) => {
            if (!this._moonSwipeDone || !this._menuPreview) return;
            if (p <= 0.12) return;
            this._menuPreview.style.display = 'block';
            this._menuPreview.style.opacity = String(
                Math.min(((p - 0.12) * 1.15), 0.6).toFixed(3)
            );
        });

        this._menuPreview = document.createElement('div');
        this._menuPreview.style.cssText = [
            'position:fixed;inset:0;',
            'background:rgba(8,6,2,0.6);',
            'z-index:1000001;',
            'pointer-events:none;',
            'display:none;opacity:0;',
            'transition:opacity 0.3s ease;',
        ].join('');
        document.body.appendChild(this._menuPreview);
    }

    // ── _driftMoonToBottom ────────────────────────────────────────────────────
   _driftMoonToBottom() {
    const wrapper = this._moonWidget?.element;
    if (!wrapper) return;
    const finalTopPx = this._moonFinalTopPx ?? Math.round(this.H * 0.55);

    wrapper.style.transition = 'top 2.5s ease-in-out';
    void wrapper.offsetHeight;
    wrapper.style.top = Math.round(finalTopPx) + 'px';

    // After drift completes, switch to bottom-anchoring so it stays
    // correct if the window resizes or goes fullscreen
    setTimeout(() => {
        const el = this._moonWidget?.element;
        if (!el) return;
        el.style.transition = 'none';
        el.style.top        = 'auto';
        el.style.bottom     = MOON_REST_FROM_BOTTOM + 'px';
    }, 2600);
} 

    /* What the moon swipe used to do, minus what the dial already did.

       No _driftMoonToBottom(): the moon is already at its rest position,
       placed there by the dial's pull-back. Drifting it again would move a
       moon the player has just watched arrive. */
    _beginAfterDial() {
        if (this._afterDialDone) return;
        this._afterDialDone = true;
        this._moonSwipeDone = true;
        if (this._lyricInterval) { clearInterval(this._lyricInterval); this._lyricInterval = null; }
        // One frame's grace so the moon widget is laid out before the pan.
        setTimeout(() => this.settleMoon(), 0);
    }

    /* The dial reported the moon's screen position itself while the poem ran.
       Once the widget exists it is the thing the player is dragging, so the
       light follows it from wherever it actually sits. */
    _syncNightScape(phase) {
        if (!this._nightScape) return;
        const el = this._moonWidget?.element;
        if (el) {
            const r = el.getBoundingClientRect();
            this._nightScape.setMoon(r.left + r.width / 2, r.top + r.height / 2,
                                     phase, this._moonWidget.moonD);
        } else {
            this._nightScape.setMoon(undefined, undefined, phase);
        }
    }

    // ── settleMoon ────────────────────────────────────────────────────────────
    settleMoon() {
        // Audio context warms up here (cheap, silent) so the first star touch
        // doesn't also pay setup cost -- but actually starting playback
        // still waits for that touch (see onPointerDown()), so the music
        // genuinely starts because the player reached for a star, not
        // automatically once the poem ends.
        this._initAudioContext();
        this._startDrone();   // [introDrone] the run-up to the tune begins now
        // The slow part (fetching soundfont samples over the network) starts
        // now too, well ahead of time, so it's normally long finished by the
        // time the player reaches a star -- see the note on _prepareHarp()
        // for why loading and starting are split like this.
        // [wheelsEase] The soundfont parsing and decoding in the harp's load is main-thread work.
        // It used to hide behind a sky that had just stopped; with the sky winding down it
        // showed as stutter in the stars. So it waits until they are nearly still (see
        // _easeWheelsToStill), and _startHarpOnSwipe starts it itself if the player is faster.
        const arrive = this.registry.get('arriveSpin');   // [skyFront]
        if (!arrive && !(this._dialRan && WHEELS_EASE_MS > 0)) this._kickHarpPrep();
        // The sky still stills here, same moment as before: freezing it at
        // the first star touch instead reads as the player's own touch
        // having broken something (tried and reverted once already -- see
        // the note in _startHarpOnSwipe()). Decoupled from the harp actually
        // starting, which no longer happens at this point.
        // [wheelsEase] After the dial the sky has been turning behind the poem the whole
        // time, so let it wind down rather than stop dead. With no dial, stop at once.
        if (arrive) { /* (the arrival below winds the wheels down itself) */ }
        else if (this._dialRan) this._easeWheelsToStill(); else this._bgWheelsPaused = true;

        /* Stilling the wheels makes the pan read as a deliberate camera move —
           but only when they were not already established. After the dial they
           have been turning behind the ogham for the whole poem, and a 1400ms
           freeze here lands a dead stop on the frame the player is watching the
           moon settle onto. One continuous night means one continuous turn. */
        if (!this._dialRan && !arrive) this._bgWheelsPaused = true;
        this.spinAngle = 0;
        this.cameras.main.setAngle(0);

        const c0            = this.constellations[0];
        const targetScrollX = c0.wcx - this.W / 2;
        const targetScrollY = c0.wcy - this.H / 2;
        const finalScrollY  = targetScrollY + this.H * 0.22;
        const panStartY     = finalScrollY - this.H * 0.35;

        /* [skyFront] Arriving out of the well's water: the view comes in whirling the way the water whirled (the whole
           view turning round the hound's place, the star wheels racing) and slows, as the heavy sky does, to rest with the
           hound at the sight; then its stars twinkle up, one by one, the first the player will join. */
        if (arrive) {
            const cam = this.cameras.main, k = { t: 0 }, tiltFrom = finalScrollY - this.H * ARRIVE_TILT;
            cam.setScroll(targetScrollX, tiltFrom); cam.setOrigin(0.5, 0.5);      // (the hound mid-screen, the land below)
            landDown(true, false);
            this._wheelsEasing = true; this._bgWheelsPaused = true;
            this.spinAngle = ARRIVE_DEG; cam.setAngle(ARRIVE_DEG); this._bgWheelsSpeedMult = ARRIVE_WHEELS;
            // (it waits, still, under the front's water, until the front begins to fade into it; or 8s at most)
            const wait = this.registry.get('arriveWait');
            const go = () => { if (this._arriveGone) return; this._arriveGone = true; this._bgWheelsPaused = false;
                try { const st = this.registry.get('arriveState')?.(); if (st?.degs) this._starField.layers.forEach((L, i) => { if (st.degs[i] != null) L.angle = st.degs[i]; }); this._starField.render(); } catch (e) { }   // [oneSky] the wheels where the whirl has them
                this.tweens.add({
                targets: k, t: 1, duration: ARRIVE_MS, ease: 'Cubic.easeOut',
                onUpdate: () => { const v = 1 - k.t; this.spinAngle = ARRIVE_DEG * v; cam.setAngle(this.spinAngle); this._bgWheelsSpeedMult = ARRIVE_WHEELS * v * v; },
                onComplete: () => {
                    this.spinAngle = 0; cam.setAngle(0); this._wheelsEasing = false; this._bgWheelsPaused = true; this._bgWheelsSpeedMult = 1;
                    this._kickHarpPrep();
                    // the landing: a beat, then the view tilts down and the land comes up into the frame
                    this.time.delayedCall(ARRIVE_BEAT_MS, () => {
                        if (this._aborted) return;
                        landDown(false, true);
                        this._firstWords = true; this.showWaitingTexts(this.constellations[0], () => {});   // [firstWords] the druid speaks as the land rises, before the first constellation is touched
                        const tk = { t: 0 }; let tileUp = false;
                        this.tweens.add({ targets: tk, t: 1, duration: ARRIVE_LAND_MS, ease: 'Cubic.easeInOut',
                            onUpdate: () => {
                                cam.scrollY = tiltFrom + (finalScrollY - tiltFrom) * tk.t;
                                if (!tileUp && tk.t >= ARRIVE_TILE_AT) { tileUp = true;   // (the moon tile, with the land)
                                    const el = this._moonWidget?.element; if (el) {
                                        el.style.transition = 'opacity 1.4s ease'; el.style.opacity = '1'; el.style.pointerEvents = '';
                                        setTimeout(() => { if (el.style.transition.startsWith('opacity')) el.style.transition = 'none'; }, 1500);
                                    } }
                            },
                            onComplete: () => {
                                cam.scrollY = finalScrollY; cam.setOrigin(0.5, 0.28);
                                landDown(false, false);
                                this._twinkleIn(c0);
                                this._startPostSettleSequence(finalScrollY);
                            },
                        });
                    });
                },
            }); };
            Promise.resolve(wait ? wait() : null).then(go); setTimeout(go, 8000);
        } else {
        this.cameras.main.setScroll(targetScrollX, panStartY);

        const panProg = { t: 0 };
        this.tweens.add({
            targets: panProg, t: 1, duration: 1400, ease: 'Cubic.easeInOut',
            onUpdate: () => {
                this.cameras.main.scrollY = panStartY + (finalScrollY - panStartY) * panProg.t;
            },
            onComplete: () => { this._startPostSettleSequence(finalScrollY); },
        });
        }

        // Delay Amergin text fade until after moon drift completes (~2600ms)
        setTimeout(() => {
            [this.irishOverlayEl, this.englishEl].forEach(el => {
                if (el) { el.style.transition = 'opacity 1.2s ease'; el.style.opacity = '0'; }
            });
            setTimeout(() => {
                if (this.moonOverlay) { this.moonOverlay.remove(); this.moonOverlay = null; }
            }, 1400);
        }, 2200);
    }

    /* [skyFront] A last shiver as the whirl comes to rest: we are still, in a way, looking through at a reflection of something far away. The whole view
       heaves like water struck from beneath (zoom, tilt and, where the renderer has it, a lens that bulges and pinches), dying away over two seconds. */
    _reflectWobble(cam, c) {
        try {
            let barrel = null
            try { if (this.game.renderer.type === Phaser.WEBGL && cam.postFX) barrel = cam.postFX.addBarrel(1) } catch (e) { barrel = null }
            const k = { t: 0 }
            this.tweens.add({ targets: k, t: 1, duration: 2300, ease: 'Linear',
                onUpdate: () => {
                    const e = Math.exp(-2.6 * k.t), w = Math.sin(k.t * 21)
                    cam.setZoom(1 + 0.11 * e * w); cam.setAngle(3.4 * e * Math.sin(k.t * 13 + 1))
                    if (barrel) barrel.amount = 1 + 0.75 * e * Math.sin(k.t * 21 + 0.6)
                },
                onComplete: () => { cam.setZoom(1); cam.setAngle(0); try { if (barrel) cam.postFX.remove(barrel) } catch (e) { } } })
        } catch (e) { console.warn('[introModal] wobble:', e) }
    }

    // ── _startPostSettleSequence ──────────────────────────────────────────────
    /* [skyFront] The hound's stars, one by one, a soft light swelling on each and settling to a glow, as the
       constellation itself fades in under them (_startPostSettleSequence). */
    _twinkleIn(c) {
        if (!c) return;
        c.stars.forEach((st, i) => {
            const r = Math.max(6, Math.min(this.W, this.H) * 0.022);
            const glow = this.add.circle(st.wx, st.wy, r, NIGHT.starHex, 1).setDepth(11).setAlpha(0).setScale(0.3).setBlendMode(Phaser.BlendModes.ADD);
            if (this.uiCamera) this.uiCamera.ignore(glow);
            this.tweens.add({ targets: glow, alpha: { from: 0, to: 0.9 }, scale: { from: 0.3, to: 1.4 }, delay: 120 + i * 190, duration: 420, ease: 'Sine.easeOut',
                onComplete: () => this.tweens.add({ targets: glow, alpha: 0, scale: 0.6, duration: 1400, ease: 'Sine.easeIn', onComplete: () => glow.destroy() }) });
        });
    }

    _startPostSettleSequence(baseScrollY) {
        this.tweens.add({
            targets: this.worldG, alpha: 1, duration: 1200, ease: 'Sine.easeIn',
            // This used to check "did the harp actually start" here and
            // un-freeze the sky if not, on the assumption that harp-starting
            // followed settleMoon() almost immediately -- so "hasn't started
            // yet" reliably meant "audio was blocked or refused". Now that
            // starting the harp deliberately waits for the player's first
            // star touch (see onPointerDown()), "hasn't started yet" is the
            // normal waiting-for-the-player state, not a failure, and this
            // check would un-freeze the sky within about a second of it
            // settling — well before the player has done anything. The sky
            // is meant to stay still through this whole phase regardless of
            // when (or whether) the music itself gets going.
            onComplete: () => {
                const driftBase = this.cameras.main.scrollY;
                const driftProg = { t: 0 };
                this._moonDriftTween = this.tweens.add({
                    targets: driftProg, t: 1, duration: 480000, ease: 'Linear',
                    onUpdate: () => {
                        this.cameras.main.scrollY = driftBase + driftProg.t * (this.H * 0.14);
                    },
                });
                this.startSequencePulse();
            },
        });
    }

    // ── Skip menu ─────────────────────────────────────────────────────────────
    _openSkipMenu() {
        if (this._skipMenuOpen) return;
        this._skipMenuOpen = true;

        const backdrop = this._menuPreview;
        backdrop.style.pointerEvents = 'all';
        backdrop.style.opacity       = '0.7';

        const card = document.createElement('div');
        card.style.cssText = [
            'position:fixed;top:50%;left:50%;',
            'transform:translate(-50%,-50%);',
            'background:rgba(4,8,20,0.96);',
            'border:1px solid rgba(212,175,55,0.35);',
            'border-radius:18px;padding:2rem 1.5rem 1.5rem;',
            'width:min(340px,85vw);',
            'display:flex;flex-direction:column;gap:1rem;align-items:center;',
            'z-index:1000002;',
            'box-shadow:0 8px 40px rgba(0,0,0,0.8);',
            'opacity:0;transition:opacity 0.25s ease;',
        ].join('');
        document.body.appendChild(card);
        this._skipMenuCard = card;
        requestAnimationFrame(() => { card.style.opacity = '1'; });

        const skipBtn = createDomButton({
            ga: 'Scip', en: 'Skip', opacity: this.moonPhase,
            onClick: () => {
                this._closeSkipMenu();
                this.time.delayedCall(300, () => this.onAllComplete());
            },
        });
        skipBtn.el.style.width = '100%';

        card.appendChild(skipBtn.el);

        this._moonWidget.setTapHandler(() => { this._closeSkipMenu(); });

        let touchStartY = 0;
        const onTouchStart = (e) => { touchStartY = e.touches[0].clientY; };
        const onTouchEnd   = (e) => {
            if (touchStartY - e.changedTouches[0].clientY > 40) this._closeSkipMenu();
        };
        backdrop.addEventListener('touchstart', onTouchStart, { passive: true });
        backdrop.addEventListener('touchend',   onTouchEnd,   { passive: true });
        this._skipMenuBackdropHandlers = { onTouchStart, onTouchEnd };
    }

    _closeSkipMenu() {
        if (!this._skipMenuOpen) return;
        this._skipMenuOpen = false;
        this._moonWidget.setTapHandler(null);

        const backdrop = this._menuPreview;
        backdrop.style.opacity       = '0';
        backdrop.style.pointerEvents = 'none';
        setTimeout(() => { backdrop.style.display = 'none'; }, 320);

        if (this._skipMenuBackdropHandlers) {
            backdrop.removeEventListener('touchstart', this._skipMenuBackdropHandlers.onTouchStart);
            backdrop.removeEventListener('touchend',   this._skipMenuBackdropHandlers.onTouchEnd);
            this._skipMenuBackdropHandlers = null;
        }

        if (this._skipMenuCard) {
            this._skipMenuCard.style.opacity = '0';
            setTimeout(() => {
                if (this._skipMenuCard?.parentNode) this._skipMenuCard.remove();
                this._skipMenuCard = null;
            }, 280);
        }
    }

    // ── Spin ──────────────────────────────────────────────────────────────────
    _kickHarpPrep() {   // [wheelsEase]
        if (!this._harpPrepPromise) this._harpPrepPromise = this._prepareHarp();
    }

    _easeWheelsToStill() {   // [wheelsEase]
        if (WHEELS_EASE_MS <= 0) { this._bgWheelsPaused = true; return; }   // [wheelsEase] ?wheelsEase=0: the old abrupt stop
        if (this._bgWheelsPaused || this._wheelsEasing) return;
        this._wheelsEasing = true;
        this._bgWheelsSpeedMult = 1;
        const k = { v: 1 };
        // v falls 1 -> 0 as (1 - p)^2: friction, ending with no speed left to lose.
        this.tweens.add({
            targets: k, v: 0, duration: WHEELS_EASE_MS, ease: 'Quad.easeOut',
            onUpdate: () => {
                this._bgWheelsSpeedMult = k.v;
                if (k.v < HARP_KICK_AT) this._kickHarpPrep();   // idempotent
            },
            onComplete: () => {
                this._wheelsEasing = false;
                this._bgWheelsPaused = true;
                this._bgWheelsSpeedMult = 1;
            },
        });
    }

    updateSpin(delta) {
        if (this._bgWheelsPaused) return;
        const dt = delta * (this._bgWheelsSpeedMult ?? 1);
        if (this._bgWheelRt)    this._bgWheelRt.angle    += this._bgWheelSpeed    * dt;
        if (this._driftWheelRt) this._driftWheelRt.angle += this._driftWheelSpeed * dt;
        if (this._fgWheelRt)    this._fgWheelRt.angle    += this._fgWheelSpeed    * dt;
        /* The camera's own tilt waits for the scene proper. settleMoon() snaps
           this angle back to 0, and a poem's worth of drift would make that snap
           a visible lurch at the handoff. The wheels turn regardless — that is
           the part the player sees behind the ogham. */
        if (!this._built) return;
        if (this._wheelsEasing) return;   // [wheelsEase] the camera must not tilt while the sky winds down
        const camDeg = this._driftWheelSpeed * dt;
        this.spinAngle = (this.spinAngle || 0) + camDeg;
        this.cameras.main.setOrigin(0.5, 0.28);
        this.cameras.main.setAngle(this.spinAngle);
    }

    drawNebula(wSize) {
        const S  = Math.round(Math.max(this.W, this.H) * 1.5);
        const rt = this.add.renderTexture(0, 0, S, S)
            .setScrollFactor(0).setDepth(2).setAlpha(NIGHT.nebulaAlpha)
            .setOrigin(0.5).setPosition(this.W / 2, this.H / 2)
            .setBlendMode(Phaser.BlendModes.ADD);
        this._nebulaWheelRt    = rt;
        this._nebulaWheelSpeed = -360 / 120000;
        // A slow, subtle hue drift -- one object, simple HSV->RGB math once per
        // frame, not a re-bake of the texture. Kept desaturated (0.25) so it
        // reads as a gentle breathing shift, not a rainbow cycle.
        this.tweens.addCounter({
            from: 0, to: 360, duration: 70000, repeat: -1,
            onUpdate: (tw) => {
                const c = Phaser.Display.Color.HSVToRGB(tw.getValue() / 360, 0.25, 1);
                rt.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
            },
        });
        const paintNebula = (img) => {
            rt.clear();
            if (img) {
                const scale = Math.max(S / img.width, S / img.height);
                const src   = _nightNebula(this, img);
                rt.draw(src, (S - img.width * scale) / 2, (S - img.height * scale) / 2);
            } else {
                const fg = this.make.graphics({ add: false });
                for (const g of NIGHT.nebulaBlobs) { fg.fillGradientStyle(g.c1,g.c1,g.c2,g.c2,0.7,0.7,0,0); fg.fillCircle(S*g.x,S*g.y,S*g.r); }
                rt.draw(fg, 0, 0); fg.destroy();
            }
        };
        if (this.textures.exists('nebula')) {
            paintNebula(this.textures.get('nebula').getSourceImage());
        } else {
            this.load.image('nebula', 'assets/n1-top@3x.png');
            this.load.once('complete', () => paintNebula(this.textures.get('nebula').getSourceImage()));
            this.load.start();
        }
    }

    /* DEAD as of the polar starfield — kept as the way back if live drawing
       turns out to cost frames on real hardware. Nothing calls this. */
    drawStaticBackground(wSize) {
        const W = this.W, H = this.H;
        const S = Math.round(Math.max(W, H) * 1.5);
        const makeWheel = (seed, layers, speed, depth) => {
            const rt  = this.add.renderTexture(0, 0, S, S)
                .setScrollFactor(0).setDepth(depth).setOrigin(0.5)
                .setPosition(W / 2, H / 2).setBlendMode(Phaser.BlendModes.ADD);
            const tmp = this.make.graphics({ add: false });
            const rng = new Phaser.Math.RandomDataGenerator([seed]);
            for (const l of layers) {
                for (let i = 0; i < l.n; i++) {
                    const x = rng.realInRange(0, S), y = rng.realInRange(0, S);
                    const r = rng.realInRange(l.minR, l.maxR), a = rng.realInRange(l.minA, l.maxA);
                    tmp.fillStyle(NIGHT.starHex, a);
                    if (r < 1.2) { tmp.fillRect(Math.floor(x), Math.floor(y), 2, 2); }
                    else {
                        const arm = Math.round(r);
                        tmp.fillRect(Math.floor(x-arm), Math.floor(y), arm*2+1, 1);
                        tmp.fillRect(Math.floor(x), Math.floor(y-arm), 1, arm*2+1);
                    }
                }
            }
            rt.draw(tmp, 0, 0); tmp.destroy();
            return { rt, speed };
        };
        const bg = makeWheel('oíche2025', [
            { n:600, minR:0.6, maxR:1.0, minA:0.08, maxA:0.18 },
            { n:200, minR:1.0, maxR:1.5, minA:0.12, maxA:0.24 },
            { n:60,  minR:1.4, maxR:2.0, minA:0.16, maxA:0.30 },
        ], SKY_SPIN * 360/180000, 3);
        this._bgWheelRt = bg.rt; this._bgWheelSpeed = bg.speed;
        const dr = makeWheel('réaltaí2', [
            { n:1800, minR:0.6, maxR:1.1, minA:0.15, maxA:0.38 },
            { n:600,  minR:1.0, maxR:1.6, minA:0.22, maxA:0.50 },
            { n:150,  minR:1.4, maxR:2.2, minA:0.28, maxA:0.58 },
        ], SKY_SPIN * 360/90000, 4);
        this._driftWheelRt = dr.rt; this._driftWheelSpeed = dr.speed;
        const fg = makeWheel('réaltaí3', [
            { n:180, minR:1.0, maxR:2.0, minA:0.28, maxA:0.55 },
            { n:60,  minR:1.8, maxR:3.0, minA:0.38, maxA:0.65 },
            { n:20,  minR:2.5, maxR:4.0, minA:0.45, maxA:0.75 },
        ], SKY_SPIN * 360/60000, 5);
        this._fgWheelRt = fg.rt; this._fgWheelSpeed = fg.speed;
    }

    /* [skyFront] With a champion chosen in the star sky, the last constellation (the hero) is their own sign, as it lay
       in the water when they were chosen (y down), in place of the authored figure. */
    _constellationData() {
        const sign = this.registry.get('heroSign');
        if (!sign || !sign.pts || sign.pts.length < 2) return CONSTELLATION_DATA;
        const P = sign.pts.map(p => [p[0], -p[1]]);
        const xs = P.map(p => p[0]), ys = P.map(p => p[1]), span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
        const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2, k = 2.8 / span;
        const starOffsets = P.map(([x, y]) => ({ lx: (x - cx) * k, ly: (y - cy) * k }));
        const connections = sign.edges.map(([a, b]) => ({ from: a, to: b }));
        return CONSTELLATION_DATA.map(d => d.id === 'laoch' ? { ...d, starOffsets, connections, sign: true } : d);
    }

    buildConstellations(wSize) {
        const CONSTELLATION_DATA = this._constellationData();
        const usable = Math.min(this.W, this.H) * 0.68;
        // [skyChoreo] Authored positions (SKY_LAYOUT). The land's pan maps the sky's full
        // horizontal reach onto the valley's pan range, so remember that reach.
        this._skyUnit = usable;
        let reach = 0;
        for (const d of CONSTELLATION_DATA) reach = Math.max(reach, Math.abs((SKY_LAYOUT[d.id] || [0, 0])[0]));
        this._skyHalfSpan = Math.max(1, reach * usable);
        const ids = CONSTELLATION_DATA.map(d => d.id);
        for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
            const a = SKY_LAYOUT[ids[i]] || [0, 0], b = SKY_LAYOUT[ids[j]] || [0, 0];
            const g = Math.hypot(a[0] - b[0], a[1] - b[1]);
            if (g < SKY_MIN_GAP) console.warn(`[sky] ${ids[i]} and ${ids[j]} are only ${g.toFixed(2)} apart (min ${SKY_MIN_GAP})`);
        }
        this.constellations = CONSTELLATION_DATA.map((data, idx) => {
            const at    = SKY_LAYOUT[data.id] || [0, 0];
            const wcx   = this.worldCX + at[0] * usable;
            const wcy   = this.worldCY + at[1] * usable;
            let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
            for (const o of data.starOffsets) {
                minX=Math.min(minX,o.lx); maxX=Math.max(maxX,o.lx);
                minY=Math.min(minY,o.ly); maxY=Math.max(maxY,o.ly);
            }
            // [conReach] Wide ones fill `usable` across; tall ones are capped lower.
            const scale = Math.min(usable / ((maxX-minX)||0.01), usable * CON_V_FRAC / ((maxY-minY)||0.01));
            const ocx=(minX+maxX)/2, ocy=(minY+maxY)/2;
            const stars = data.starOffsets.map((o,i) => ({
                index:i, wx:wcx+(o.lx-ocx)*scale, wy:wcy+(o.ly-ocy)*scale,
                brightness:1.0, lit:false, completed:false,
            }));
            const connections = data.connections.map(c => ({
                from:c.from, to:c.to, completed:false, completedAt:null,
            }));
            return { id:data.id, wcx, wcy, stars, connections, completed:false, sign: !!data.sign };
        });
    }

    panCameraTo(idx, animate=true) {
        this._hideDarkImage(false);
        this.currentIndex = idx;
        const panNow = this.time.now;
        { const nc = this.constellations[idx]; if (nc && nc._appearAt === undefined) nc._appearAt = animate ? panNow : -1e9; }   // [appear]
        for (const c of this.constellations) {
            if (c.completed) for (const cn of c.connections) {
                if (cn.completedAt !== null && cn.panStartTime === undefined) cn.panStartTime = panNow;
            }
        }
        const c = this.constellations[idx]; if (!c) return;
        const tx = c.wcx - this.W/2, ty = c.wcy - this.H/2 + this.H*0.32; // was 0.22 -- pushed further up to clear the druid/queen text band below
        if (!animate) { this.cameras.main.setScroll(tx, ty); return; }
        if (this._moonDriftTween) { this._moonDriftTween.stop(); this._moonDriftTween = null; }
        // [skyChoreo] The path: from here, through any authored waypoints, to the target, as
        // camera scroll positions. One waypoint-free move is a quadratic swoop with a sideways
        // bulge (arc); with waypoints it is a smooth curve through all of them, paced by length.
        const M = { ...SKY_MOVE_DEFAULT, ...(SKY_MOVES[c.id] || {}) };
        const cam = this.cameras.main;
        const sx = cam.scrollX, sy = cam.scrollY;
        const u = this._skyUnit || 1;
        const toScroll = ([vx, vy]) => [this.worldCX + vx * u - this.W/2, this.worldCY + vy * u - this.H/2 + this.H*0.32];
        const pts = [[sx, sy], ...((M.via || []).map(toScroll)), [tx, ty]];
        let pathAt;
        if (pts.length === 2) {
            const dx = tx - sx, dy = ty - sy, dist = Math.hypot(dx, dy) || 1;
            const arcH = dist * M.arc, mx = (sx + tx)/2 - dy/dist*arcH, my = (sy + ty)/2 + dx/dist*arcH;
            pathAt = (t) => { const it = 1 - t; return [it*it*sx + 2*it*t*mx + t*t*tx, it*it*sy + 2*it*t*my + t*t*ty]; };
        } else {
            const P = [pts[0], ...pts, pts[pts.length - 1]];
            const lens = []; let total = 0;
            for (let i = 0; i + 1 < pts.length; i++) { const l = Math.hypot(pts[i+1][0]-pts[i][0], pts[i+1][1]-pts[i][1]) || 1; lens.push(l); total += l; }
            pathAt = (t) => {
                let d = t * total, i = 0;
                while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
                const f = Math.min(1, d / lens[i]), f2 = f*f, f3 = f2*f;
                const p0 = P[i], p1 = P[i+1], p2 = P[i+2], p3 = P[i+3];
                return [0, 1].map(k => 0.5 * ((2*p1[k]) + (-p0[k] + p2[k])*f + (2*p0[k] - 5*p1[k] + 4*p2[k] - p3[k])*f2 + (-p0[k] + 3*p1[k] - 3*p2[k] + p3[k])*f3));
            };
        }
        const prog = { t: 0 };
        this.tweens.killTweensOf(cam); this.tweens.killTweensOf(prog);
        const bgL=[
            {rt:this._bgWheelRt,    depth:0.25},
            {rt:this._driftWheelRt, depth:0.45},
            {rt:this._fgWheelRt,    depth:0.65},
        ].filter(l=>l.rt);
        const startAngles=bgL.map(l=>l.rt.angle), startCamAngle=this.spinAngle||0;
        this._bgWheelsPaused=true;
        // The land looks where the view looks: its pan follows the view's horizontal position
        // along the whole path (the sky's full reach = the valley's pan range, -1..1). The
        // star wheels follow the same sideways motion, the same way (their hub is above the
        // screen, so a clockwise turn carries the stars below it left, with the constellations
        // when the view moves right), plus any authored extra spin.
        const landAt = (scrollX) => Math.max(-1, Math.min(1,
            (scrollX + this.W/2 - this.worldCX) / (this._skyHalfSpan || 1)));
        this.tweens.add({ targets: prog, t: 1, duration: M.ms, ease: M.ease,
            onUpdate: () => {
                const t = prog.t, [x, y] = pathAt(t);
                cam.scrollX = x; cam.scrollY = y;
                const turn = (x - sx) * SKY_WHEEL_PER_PX + M.wheel * t;
                bgL.forEach((l, i) => { l.rt.angle = startAngles[i] + turn * l.depth; });
                this.spinAngle = startCamAngle * (1 - t); cam.setAngle(this.spinAngle);
                this._landPan = landAt(x);
                this._nightScape?.setPan(this._landPan);
            },
            onComplete: () => {
                this.spinAngle = 0; cam.setAngle(0); this._bgWheelsPaused = false; this._setBgWheelPaused(true);
                const newBase = cam.scrollY, dp = { t: 0 };
                this._moonDriftTween = this.tweens.add({ targets: dp, t: 1, duration: 480000, ease: 'Linear',
                    onUpdate: () => { if (this.canInteract) cam.scrollY = newBase + dp.t*(this.H*0.14); },
                });
            },
        });
    }

    // ── Druid/queen text band ────────────────────────────────────────────────
    // So the druid/queen dialogue carried across the early constellations
    // (constellationTexts.js's waiting/completion pairs) reads as a
    // continuation of the same reading area the ogham dial's poem used, not
    // a different element replacing it. The `transform` makes this the
    // containing block for the position:fixed ScrollingTextPlayer overlay
    // placed inside it (CSS spec: an ancestor with a non-none transform
    // becomes the containing block for any position:fixed descendant), so
    // that overlay's own inset:0 clips to THIS band instead of the full
    // viewport -- no changes needed to ScrollingTextPlayer's DOM/CSS itself.
    // Sits in the middle third rather than #ogd-read's top band: the ogham
    // dial had empty sky up there, but a live constellation's stars land
    // around H*0.18 down the screen (see panCameraTo()'s H*0.32 offset) and
    // are tappable gameplay, not background -- copying the dial's band
    // exactly ran text straight through them. bandTop/bandHeight are
    // computed fresh each call from current window dimensions (cheap: two
    // multiplications and a min()), so they stay correct across resizes
    // instead of being fixed once at creation time.
    //
    // The bottom edge is a hard floor, not a guess: it's derived from the
    // SAME moon-clearance math _stpClearance() already uses elsewhere, so
    // the band is provably clear of the moon widget on any screen size --
    // if the desired height wouldn't fit above that floor, it's clamped
    // down to whatever actually does.
    _druidQueenBandGeometry() {
        const H = window.innerHeight;
        const desiredTop    = H * 0.25;   // starting point -- retune if needed
        const desiredHeight = H * 0.46;   // a little taller than the dial's 34vh
        const safeBottom    = H - this._stpClearance() - 50;   // 24px buffer above the moon zone
        // [conReach] Never start above the lowest a star can sit, plus its touch radius and
        // a small gap -- otherwise a touch meant for a star drags the text instead.
        const minDim    = Math.min(window.innerWidth, H);
        const starFloor = H * CON_SCREEN_Y + minDim * CON_USABLE * CON_V_FRAC / 2 + minDim * CON_HIT + 8;
        const height = Math.max(0, Math.min(desiredHeight, safeBottom - Math.max(desiredTop, starFloor)));
        const top    = safeBottom - height;
        return { top, height };
    }

    _druidQueenBand() {
        if (!this._dqBandEl) {
            const el = document.createElement('div');
            el.id = 'druid-queen-text-band';
            // Per-pixel fade at the top edge -- not a JS opacity fade on the text
            // itself (see patch_scrolling_text_top_fade_remove.py for why that
            // didn't work: it faded whole wrapped pairs as one block). A CSS
            // mask fades whatever is actually painted in that strip, regardless
            // of how it's grouped into DOM elements, so only the sliver of a
            // line nearest the edge ever dims.
            const EDGE_FADE_PCT = 14;   // % of the band's own height
            el.style.cssText = [
                'position:fixed;left:0;right:0;overflow:hidden;z-index:7;',
                'pointer-events:none;transform:translateZ(0);',
                // Both edges: lines fade in at the bottom as they fade out at the top. The band
                // used to fade only its top, so text left softly and arrived with a hard edge.
                `mask-image:linear-gradient(to bottom, transparent 0%, black ${EDGE_FADE_PCT}%, black ${100 - EDGE_FADE_PCT}%, transparent 100%);`,
                `-webkit-mask-image:linear-gradient(to bottom, transparent 0%, black ${EDGE_FADE_PCT}%, black ${100 - EDGE_FADE_PCT}%, transparent 100%);`,
            ].join('');
            document.body.appendChild(el);
            this._dqBandEl = el;
        }
        const { top, height } = this._druidQueenBandGeometry();
        this._dqBandEl.style.top    = top + 'px';
        this._dqBandEl.style.height = height + 'px';
        return this._dqBandEl;
    }

    _druidQueenBandHeight() {
        return this._druidQueenBandGeometry().height;
    }

    showWaitingTexts(c, onComplete) {
        if (this._textPlayer) { this._textPlayer.destroy(); this._textPlayer=null; }
        const texts=constellationTexts[c.id];
        const lines=(texts&&texts.waiting&&texts.waiting.length)?heroWords(texts.waiting, this.registry.get('hero')):null;   // [heroWords]
        if (!lines) { if (onComplete) onComplete(); return; }
        this._textPlayer = new ScrollingTextPlayer({
            lines,
            getMoonPhase:      () => this.moonPhase,
            onComplete:        onComplete || (() => {}),
            container:         this._druidQueenBand(),
            viewportHeight:    this._druidQueenBandHeight(),
            bottomClearancePx: 0,
            scrollSpeed: CON_TEXT.speed, preScroll: CON_TEXT.preScroll, fadeInMs: CON_TEXT.fadeMs,
        });
        this._textPlayer.start();
    }

    hideWaitingTexts(onComplete) {
        if (this._textPlayer) { this._textPlayer.destroy(); this._textPlayer=null; }
        if (onComplete) onComplete();
    }

    startSequencePulse(pulseDelay=0) {
        if (this.pulseTimer) { this.pulseTimer.remove(); this.pulseTimer=null; }
        this.pulseIdx=0; this._interactionStarted=true; this.canInteract=true;
        /* Nothing is said before the first constellation. The poem has just
           ended on "and lay their secrets bare before thy servant"; the druid
           and queen then wait in a still sky for the player to begin. Later
           constellations narrate as usual. */
        if (this.currentIndex > 0 || !this._firstWords)
            this.showWaitingTexts(this.constellations[this.currentIndex], ()=>{});
        // [appear] the pulse and the hint wait until the view has arrived (the words do not)
        const _at = this.currentIndex;
        const _go = () => { if (this.currentIndex !== _at || this.constellations[_at].completed || this._aborted) return; this.runPulseStep(); this._armHint(HINT_FIRST_MS); };
        if (pulseDelay > 0) this.time.delayedCall(pulseDelay, _go); else _go();
    }

    runPulseStep() {
        const c=this.constellations[this.currentIndex];
        if (!c||c.completed||!this.canInteract) return;
        const seq=this.getStarSeq(c); if (!seq.length) return;
        const star=c.stars[seq[this.pulseIdx%seq.length]]; if (!star) return;
        this.tweens.killTweensOf(star);
        this.tweens.add({ targets:star, brightness:2.4, duration:300, ease:'Sine.easeOut', yoyo:true,
            onComplete:()=>{star.brightness=1;} });
        this.pulseIdx++;
        const atEnd=this.pulseIdx%seq.length===0;
        this.pulseTimer=this.time.delayedCall(atEnd?1800:500,()=>this.runPulseStep());
    }

    /* ── [starHint] the idle hint ───────────────────────────────────────────
       A shooting star that does what the player is supposed to do. Silent;
       runs alongside runPulseStep(), which it does not touch. */
    _armHint(ms) {
        if (this.currentIndex > HINT_LAST_INDEX) return;   // taught once; that's enough
        if (this._hintTimer) { this._hintTimer.remove(); this._hintTimer = null; }
        if (this._hintTween) return;     // one is running; it re-arms itself when done
        this._hintTimer = this.time.delayedCall(ms, () => this._playStarHint());
    }

    _cancelHint() {
        if (this._hintTimer) { this._hintTimer.remove(); this._hintTimer = null; }
        if (this._hintTween) { this._hintTween.stop(); this._hintTween = null; }
        if (this._hintG) {
            const g = this._hintG; this._hintG = null;
            this.tweens.killTweensOf(g);
            this.tweens.add({ targets: g, alpha: 0, duration: 250, onComplete: () => g.destroy() });
        }
    }

    // Up to HINT_MAX_STARS stars along a chain of PENDING connections, each leg
    // starting where the last ended -- a stroke evaluateStroke() would accept.
    // Every pending connection is tried as the opening leg, in both directions,
    // and the longest chain wins: the first connection in the data can be a dead
    // end (draoi's is), which would otherwise show a single leg.
    _hintPath(c) {
        const pending = c.connections.filter(cn => !cn.completed);
        let best = [];
        for (let s = 0; s < pending.length && best.length < HINT_MAX_STARS; s++) {
            for (const [a, b] of [[pending[s].from, pending[s].to], [pending[s].to, pending[s].from]]) {
                const path = [a, b], used = new Set([s]);
                while (path.length < HINT_MAX_STARS) {
                    const end = path[path.length - 1];
                    const i = pending.findIndex((cn, k) => !used.has(k) &&
                        ((cn.from === end && !path.includes(cn.to)) ||
                         (cn.to === end && !path.includes(cn.from))));
                    if (i < 0) break;
                    used.add(i);
                    path.push(pending[i].from === end ? pending[i].to : pending[i].from);
                }
                if (path.length > best.length) best = path;
                if (best.length >= HINT_MAX_STARS) break;
            }
        }
        return best.map(i => c.stars[i]).filter(Boolean);
    }

    _playStarHint() {
        this._hintTimer = null;
        const c = this.constellations[this.currentIndex];
        if (!c || c.completed || !this.canInteract || this.isDrawing || this._hintTween) return;
        if (this._skipMenuOpen) { this._armHint(3000); return; }
        const path = this._hintPath(c);
        if (path.length < 2) return;

        const legs = []; let total = 0;
        for (let i = 0; i < path.length - 1; i++) {
            const a = path[i], b = path[i + 1];
            const len = Math.hypot(b.wx - a.wx, b.wy - a.wy);
            const dur = Phaser.Math.Clamp(len / HINT_SPEED, HINT_LEG_MIN_MS, HINT_LEG_MAX_MS);
            legs.push({ a, b, len, dur, t0: total }); total += dur;
        }

        // World space, so it rides the camera's drift. Made after _build(), so
        // the UI camera must be told to ignore it or it is drawn twice.
        const g = this.add.graphics().setDepth(12).setBlendMode(Phaser.BlendModes.ADD);
        this.uiCamera?.ignore(g);
        this._hintG = g;

        const flare = star => {
            this.spawnRipple(star.wx, star.wy);
            this.tweens.killTweensOf(star);
            this.tweens.add({ targets: star, brightness: 2.4, duration: 300, ease: 'Sine.easeOut',
                yoyo: true, onComplete: () => { star.brightness = 1; } });
        };
        // The line laid behind the head, in the same two-pass glow the real
        // connections use but fainter -- a suggestion, not a completed line.
        const seg = (a, b) => {
            g.lineStyle(4.5, 0x99ccff, 0.10); g.lineBetween(a.wx, a.wy, b.wx, b.wy);
            g.lineStyle(1.4, 0xddeeff, 0.32); g.lineBetween(a.wx, a.wy, b.wx, b.wy);
        };
        const draw = (li, u, head) => {
            g.clear();
            for (let i = 0; i < li; i++) seg(legs[i].a, legs[i].b);
            const L = legs[li];
            const hx = L.a.wx + (L.b.wx - L.a.wx) * u, hy = L.a.wy + (L.b.wy - L.a.wy) * u;
            seg(L.a, { wx: hx, wy: hy });
            if (!head) return;
            const dx = (L.b.wx - L.a.wx) / L.len, dy = (L.b.wy - L.a.wy) / L.len;
            const tail = Math.min(HINT_TAIL_PX, u * L.len), N = 6;
            for (let k = 0; k < N; k++) {
                const f = 1 - k / N;
                g.lineStyle(0.6 + 2.4 * f, NIGHT.starHex, 0.9 * f);
                g.lineBetween(hx - dx * tail * k / N,       hy - dy * tail * k / N,
                              hx - dx * tail * (k + 1) / N, hy - dy * tail * (k + 1) / N);
            }
            g.fillStyle(NIGHT.starHex, 0.22); g.fillCircle(hx, hy, 7);
            g.fillStyle(NIGHT.starHex, 1);    g.fillCircle(hx, hy, 2.4);
        };

        let arrived = 0;
        flare(path[0]);
        const prog = { ms: 0 };
        this._hintTween = this.tweens.add({
            targets: prog, ms: total, duration: total, ease: 'Linear',
            onUpdate: () => {
                const ms = prog.ms;
                while (arrived + 1 < path.length && ms >= legs[arrived].t0 + legs[arrived].dur) {
                    arrived++; flare(path[arrived]);
                }
                let li = legs.findIndex(L => ms < L.t0 + L.dur);
                if (li < 0) li = legs.length - 1;
                draw(li, Math.min(1, (ms - legs[li].t0) / legs[li].dur), true);
            },
            onComplete: () => {
                this._hintTween = null;
                // The head is gone; the line it laid stays a moment, then fades.
                draw(legs.length - 1, 1, false);
                this.tweens.add({ targets: g, alpha: 0, duration: 1400, delay: 500, ease: 'Sine.easeIn',
                    onComplete: () => { g.destroy(); if (this._hintG === g) this._hintG = null; } });
                this._armHint(HINT_REPEAT_MS);
            },
        });
    }

    getStarSeq(c) {
        const pending=c.connections.filter(cn=>!cn.completed); if (!pending.length) return [];
        const seen=new Set(), seq=[];
        for (const cn of pending) {
            if (!seen.has(cn.from)){seen.add(cn.from);seq.push(cn.from);}
            if (!seen.has(cn.to))  {seen.add(cn.to);  seq.push(cn.to);  }
        }
        return seq;
    }

    hitR() { return Math.min(this.W,this.H)*0.09; }

    screenToRotated(sx,sy) {
        const cx=this.W/2, cy=this.H*0.28;
        const rad=Phaser.Math.DegToRad(this.spinAngle||0);
        const cos=Math.cos(rad), sin=Math.sin(rad), dx=sx-cx, dy=sy-cy;
        return { x:cx+dx*cos+dy*sin, y:cy-dx*sin+dy*cos };
    }

    onPointerDown(pointer) {
        requestFullscreenWithFade(); _unlockAudio();
        if (!this.canInteract) return;
        const c=this.constellations[this.currentIndex]; if (!c||c.completed) return;
        const hr2=this.hitR()**2;
        for (const star of c.stars) {
            const dx=pointer.worldX-star.wx, dy=pointer.worldY-star.wy;
            if (dx*dx+dy*dy<hr2) {
                this.isDrawing=true; this.strokeHits=[star];
                this.smoothX=pointer.x; this.smoothY=pointer.y;
                this.trailPts=[this.screenToRotated(pointer.x,pointer.y)];
                star.lit=true; this.tweens.killTweensOf(star); star.brightness=2.0;
                // [introDrone] The tune no longer begins on the touch: it begins
                // on the first JOIN (see onPointerMove), so that the touch itself
                // only leans the drone in, and the join is the release.
                if (this._drone) this._drone.tension(true);
                // Belt and braces: the wheels are normally already stilled by
                // settleMoon(), well before this point. This only matters if
                // a path reaches the stars without that having run.
                this.spawnRipple(star.wx,star.wy); this._setBgWheelPaused(true);
                this._cancelHint();   // [starHint] they're doing it themselves
                break;
            }
        }
    }

    onPointerMove(pointer) {
        if (!this.isDrawing) return;
        this.smoothX+=(pointer.x-this.smoothX)*TRAIL_SMOOTH;
        this.smoothY+=(pointer.y-this.smoothY)*TRAIL_SMOOTH;
        const last=this.trailPts[this.trailPts.length-1];
        const rp=this.screenToRotated(this.smoothX,this.smoothY);
        if ((rp.x-last.x)**2+(rp.y-last.y)**2>=2) {
            this.trailPts.push(rp);
            if (this.trailPts.length>TRAIL_MAX) this.trailPts.shift();
        }
        const c=this.constellations[this.currentIndex]; if (!c) return;
        const hr2=this.hitR()**2;
        for (const star of c.stars) {
            if (star.lit) continue;
            const dx=pointer.worldX-star.wx, dy=pointer.worldY-star.wy;
            if (dx*dx+dy*dy<hr2) {
                star.lit=true; this.strokeHits.push(star);
                this.tweens.killTweensOf(star); star.brightness=2.0; this.spawnRipple(star.wx,star.wy);
                if (this.strokeHits.length>=2) {
                    const prev=this.strokeHits[this.strokeHits.length-2], a=prev.index, b=star.index;
                    if (c.connections.find(cn=>!cn.completed&&((cn.from===a&&cn.to===b)||(cn.from===b&&cn.to===a))))
                        { this._playConnectionChime(); this._startHarpOnSwipe(); }   // [introDrone] the tune enters on the first join
                }
            }
        }
    }

    onPointerUp() {
        if (!this.isDrawing) return;
        this.isDrawing=false; this.trailPts=[]; this.trailG.clear();
        if (this._drone && !this._harpStarted) this._drone.tension(false);   // [introDrone]
        const c=this.constellations[this.currentIndex];
        if (c) this.evaluateStroke(c);
        // [starHint] still not done? show them again after a while.
        if (c && !c.completed) this._armHint(HINT_RETRY_MS);
        for (const star of (c?c.stars:[])) {
            star.lit=false;
            if (!c||!c.completed) { this.tweens.killTweensOf(star); star.brightness=1; }
        }
        this.strokeHits=[];
    }

    evaluateStroke(c) {
        const hits=this.strokeHits.map(s=>s.index); if (hits.length<2){this.rejectStroke(c);return;}
        let anyMatched=false;
        for (let i=0;i<hits.length-1;i++) {
            const a=hits[i], b=hits[i+1];
            const conn=c.connections.find(cn=>!cn.completed&&((cn.from===a&&cn.to===b)||(cn.from===b&&cn.to===a)));
            if (conn){conn.completed=true;anyMatched=true;}
        }
        if (!anyMatched){this.rejectStroke(c);return;}
        if (c.connections.every(cn=>cn.completed)){
            const now2=this.time.now;
            for (const cn of c.connections) cn.completedAt=now2;
            this.onConstellationComplete(c);
        }
    }

    rejectStroke(c) {
        for (const star of c.stars) {
            this.tweens.killTweensOf(star);
            this.tweens.add({ targets:star, brightness:0.2, duration:200, ease:'Sine.easeInOut',
                yoyo:true, repeat:1, onComplete:()=>{star.brightness=1;} });
        }
    }

    /* The figure is finished: say so, at once, with everything we have. The stars flare one after another along it, each with a ripple, the lines
       flash, and a phone buzzes. (The chord is played by the caller; the picture and the text follow within a fraction of a second.) */
    _celebrate(c) {
        c.stars.forEach((s, i) => {
            this.time.delayedCall(i * 70, () => {
                this.spawnRipple(s.wx, s.wy);
                this.tweens.killTweensOf(s);
                this.tweens.add({ targets: s, brightness: 3.2, duration: 200, yoyo: true, ease: 'Sine.easeOut', onComplete: () => { s.brightness = 1; } });
            });
        });
        try { if (navigator.vibrate) navigator.vibrate([22, 40, 60]); } catch (e) {}
    }

    onConstellationComplete(c) {
        c.completed=true; this.canInteract=false;
        if (this.pulseTimer) this.pulseTimer.remove();
        this._cancelHint();   // [starHint]
        for (const star of c.stars){star.completed=true;this.tweens.killTweensOf(star);}
        this.playCompletionChord();
        if (c.id==='draoi') triggerMurmuration(this.audioContext);
        this._celebrate(c);
        if (!c.sign) this.time.delayedCall(250,()=>this._showDarkImage(c.id));   // [skyFront] (no authored picture over a champion's own sign)
        const texts=constellationTexts[c.id];
        const completion=texts&&texts.completion?heroWords(texts.completion, this.registry.get('hero')):[];   // [heroWords]
        this.hideWaitingTexts(()=>{
            if (!completion.length){this.time.delayedCall(600,()=>this.onAllComplete());return;}
            this.time.delayedCall(150,()=>{
                if (this._completionPlayer){this._completionPlayer.destroy();this._completionPlayer=null;}
                this._completionPlayer = new ScrollingTextPlayer({
                    lines:             completion,
                    getMoonPhase:      () => this.moonPhase,
                    container:         this._druidQueenBand(),
                    viewportHeight:    this._druidQueenBandHeight(),
                    bottomClearancePx: 0,
                    scrollSpeed: CON_TEXT.speed, preScroll: CON_TEXT.preScroll, fadeInMs: CON_TEXT.fadeMs,
                    onComplete: () => {
                        this._completionPlayer=null;
                        this.time.delayedCall(200,()=>{
                            this.currentIndex++;
                            if (this.currentIndex<this.constellations.length){
                                this.panCameraTo(this.currentIndex,true);
                                const _mv={...SKY_MOVE_DEFAULT,...(SKY_MOVES[this.constellations[this.currentIndex].id]||{})};
                                this.time.delayedCall(800,()=>this.startSequencePulse(Math.max(0,_mv.ms-800)));
                            } else { this.onAllComplete(); }
                        });
                    },
                });
                this._completionPlayer.start();
            });
        });
    }

    /* A saved hero was chosen from the strip (heroSlots.js) while the dial is still
       waiting for its first touch. onAllComplete's tail, run from outside and without
       going on to the hero select. Each step stands alone: a failure in one does not
       stop the rest. */
    abortIntro() {
        if (this._aborted) return;
        this._aborted = true;
        try { if (this._abortDial) this._abortDial(); } catch (e) {}
        try { this._destroyAllTextPlayers(); } catch (e) {}
        try { this._stopAllAudio(); } catch (e) {}
        try { this._closeSkipMenu(); } catch (e) {}
        try { if (this._nightScape) { this._nightScape.destroy(); this._nightScape = null; } } catch (e) {}
        try { if (this._starField) { this._starField.destroy(); this._starField = null; this._bgWheelRt = this._driftWheelRt = this._fgWheelRt = null; } } catch (e) {}
        try { this.shutdown(); } catch (e) {}
        try { if (this._moonWidget) { this._moonWidget.destroy(); this._moonWidget = null; } } catch (e) {}
        try { this.scene.stop('intro_level'); } catch (e) {}
        try { landDown(false, false); } catch (e) {}
        try { clearToastFog(); } catch (e) {}
        const canvas = this.game.canvas;
        this.game.destroy(true);
        if (canvas) canvas.remove();
        const gc = document.getElementById('gameContainer');
        if (gc) gc.style.display = 'none';
    }

    _destroyAllTextPlayers() {
        if (this._textPlayer)       {try{this._textPlayer.destroy();}catch(e){}       this._textPlayer=null;}
        if (this._completionPlayer) {try{this._completionPlayer.destroy();}catch(e){} this._completionPlayer=null;}
        document.querySelectorAll('[data-stp]').forEach(el=>el.remove());
        document.querySelectorAll('.stp-overlay,.stp-container,.scrolling-text-player').forEach(el=>el.remove());
    }

    onAllComplete() {
        this._destroyAllTextPlayers();
        this._stopAllAudio();
        this._closeSkipMenu();
        // [heldSign] Going on to the road (tutorialOrAdventure.js), the scene does not fade to dark: the road comes up over
        // it with the hero's sign drawn where it lies on the screen now, so the sign stays while all else changes round it.
        const held = this._heldSign(), ask = this.registry.get('holdSign');
        if (held && ask) {
            Promise.resolve().then(ask).then(ok => ok ? this._holdOnSign(held) : this._fadeToEnd(), () => this._fadeToEnd());
            return;
        }
        this._fadeToEnd();
    }

    _fadeToEnd() {
        this.cameras.main.fadeOut(1800,10,5,40);
        this.cameras.main.once('camerafadeoutcomplete',()=>{
            this.shutdown();
            if (this._moonWidget){this._moonWidget.destroy();this._moonWidget=null;}
            if (this._onComplete) this._onComplete(this.moonPhase, this._frozenAmerginLine);
            this._endGame();
        });
    }

    _endGame() {
        const canvas=this.game.canvas;
        try { this.scene.stop('intro_level'); } catch (e) {}   // [introLevel v4] before its DOM canvases are orphaned
        clearToastFog();   // in case fullscreen never happened
        this.game.destroy(true); canvas.remove();
        const gc=document.getElementById('gameContainer');
        if (gc) gc.style.display='none';
    }

    /* [oneSky] Where this scene's stars are now, for the front's whirl to follow and the road to go on with: the view's turn
       (degrees, as the camera turns the screen-fixed stars), the middle it turns round, each star wheel's turn (skyStars.js). */
    _skyNow() {
        if (!this._starField || !this.cameras?.main) return null;
        const cam = this.cameras.main, m = cam.matrix;
        return { rot: Math.atan2(m.b, m.a) * 180 / Math.PI, cx: cam.x + cam.width * cam.originX, cy: cam.y + cam.height * cam.originY,
                 degs: this._starField.layers.map(L => L.angle), W: this.scale.width, H: this.scale.height,
                 waiting: !!this.registry.get('arriveSpin') && !this._arriveGone };
    }

    /* [heldSign] The hero's finished sign as it is on the screen now: { pts: [[x, y] in CSS px], edges }; null if none. */
    _heldSign() {
        const c = this.constellations?.find(k => k.sign && k.completed);
        if (!c || !this.game?.canvas) return null;
        const cam = this.cameras.main, z = cam.zoom || 1, W = cam.width, H = cam.height;
        const r = this.game.canvas.getBoundingClientRect(), kx = r.width / (this.scale.width || W), ky = r.height / (this.scale.height || H);
        const pts = c.stars.map(st => [r.left + ((st.wx - cam.scrollX - W / 2) * z + W / 2) * kx, r.top + ((st.wy - cam.scrollY - H / 2) * z + H / 2) * ky]);
        return { pts, edges: c.connections.map(k => [k.from, k.to]) };
    }

    /* [heldSign] Hand over to the road with the sign held: the road is built at once and fades in over the scene; the
       scene goes once it is covered. */
    _holdOnSign(held) {
        if (this._moonWidget) { this._moonWidget.destroy(); this._moonWidget = null; }   // (the road brings its own moon)
        landDown(true, true);   // [oneSky] the land sinks away as we look up into the same sky
        try { if (this._onComplete) this._onComplete(this.moonPhase, this._frozenAmerginLine, { sign: held, sky: this._skyNow() }); }
        catch (e) { console.error('[heldSign] road:', e); }
        setTimeout(() => { try { this.shutdown(); } catch (e) {} this._endGame(); }, 2200);
    }

    shutdown() {
        if (this._lyricInterval) clearInterval(this._lyricInterval);
        this._destroyAllTextPlayers();
        this._stopAllAudio();
        this._closeSkipMenu();
        if (this.moonOverlay)  {this.moonOverlay.remove();  this.moonOverlay=null;}
        if (this._dqBandEl)    {this._dqBandEl.remove();    this._dqBandEl=null;}
        if (this._menuPreview?.parentNode){this._menuPreview.remove();this._menuPreview=null;}
        if (this._shadowHillEl?.parentNode){this._shadowHillEl.remove();this._shadowHillEl=null;}
        if (this._nightScape){this._nightScape.destroy();this._nightScape=null;}
        try { landDown(false, false); } catch (e) {}
        if (this._starField){this._starField.destroy();this._starField=null;
                             this._bgWheelRt=this._driftWheelRt=this._fgWheelRt=null;}
        this._hideDarkImage(true);
    }

    // ── Audio ─────────────────────────────────────────────────────────────────
    initAudio() {
        this.audioContext=this.audioContext||null; this._masterGain=this._masterGain||null; this._sfxGain=this._sfxGain||null;   // [introDrone] the first touch may already have made these: do not orphan them
        this._harpPlayer=null; this._harpStarted=false; this._harpSilentStarted=false;
        this._harpPrepared=false; this._harpPrepPromise=null;
        this._drone=this._drone||null;   // [introDrone] the one built during the poem is THE drone
    }

    _initAudioContext() {
        if (this.audioContext) return;
        try {
            const AC=window.AudioContext||window.webkitAudioContext;
            this.audioContext=new AC();
            this._masterGain=this.audioContext.createGain(); this._masterGain.gain.value=1.0;
            this._masterGain.connect(this.audioContext.destination);
            this._sfxGain=this.audioContext.createGain(); this._sfxGain.gain.value=0.6;
            this._sfxGain.connect(this._masterGain);
        } catch(e){console.warn('[audio] _initAudioContext:',e);}
    }

    _getSfxRoot(i) {
        return [65.41,73.42,55.00,49.00,41.20,73.42,65.41,55.00,43.65,49.00,73.42][Math.min(i,10)];
    }

    /* The slow part -- loadTune() fetches soundfont samples from a remote CDN
       (paulrosen.github.io / gleitz.github.io), which can easily be hundreds
       of milliseconds to a few seconds, especially uncached. Splitting this
       out and calling it early (see settleMoon()) means that cost is paid
       automatically, hidden inside the pan/settle sequence, rather than
       showing up as a gap between the player's first star touch and any
       sound actually starting. This does NOT call play() -- starting
       playback here would begin the tune's own clock immediately, and by
       the time the player actually touched a star some seconds later, the
       audible portion would already have advanced past its opening notes.
       Loading is silent regardless of timing; starting playback is not, so
       only starting playback needs to wait for the touch. */
    async _prepareHarp() {
        if (this._harpPrepared) return;
        this._harpPrepared = true;
        try {
            const player = new TradSessionPlayer();
            allTunes['myLaganLove'] = levelTunes.myLaganLove;

            const loaded = await player.loadTune('myLaganLove');
            if (!loaded) { console.warn('[audio] Harp load failed'); return; }

            if (player.tracks[1]) { player.tracks[1].gain.gain.value = 0; player.tracks[1].active = false; }
            if (player.tracks[2]) { player.tracks[2].gain.gain.value = 0; player.tracks[2].active = false; }

            player.engine.masterGain.gain.value = 0.0001;
            this._harpPlayer = player;
        } catch(e) { console.warn('[audio] _prepareHarp error:', e); }
    }

  async _startHarpOnSwipe() {
    if (this._harpSilentStarted) return;
    this._harpSilentStarted = true;
    this._harpStarted = true;
    try {
        // Stop prewarmed champion theme -- held until the actual gesture
        // rather than moved into _prepareHarp(), so whatever was playing
        // during the poem carries on right up until the harp genuinely
        // starts instead of leaving an early silent gap.
        if (_prewarmedPlayer) {
            try { await _prewarmedPlayer.stop(); } catch(e) {}
            _prewarmedPlayer = null;
        }

        // Normally already resolved by now -- loading started well before
        // this touch, during settleMoon(). Only waits for real if the
        // player reached a star unusually fast.
        this._kickHarpPrep();   // [wheelsEase] a no-op if it has already begun
        if (this._harpPrepPromise) await this._harpPrepPromise;
        const player = this._harpPlayer;
        if (!player) { console.warn('[audio] Harp not available'); return; }

        await player.play();

        const ac = player.audioContext;
        if (ac && ac.state === 'suspended') await ac.resume();

        /* 2.5s used to live here. On automatic, pre-touch playback that read
           as music gradually arriving; on a deliberate touch it read as two
           separate problems at once -- a delay before anything is audible,
           and, once audible, already well past the tune's own opening notes
           (play() started the tune's clock immediately; the long ramp just
           kept it inaudible while that clock ran). 60ms is enough to avoid
           an audible click on the initial ramp and nothing more -- the
           point is for this to sound like it started because of the touch,
           at the touch, from the beginning. */
        const mg = player.engine.masterGain, now = ac.currentTime;
        mg.gain.cancelScheduledValues(now);
        mg.gain.setValueAtTime(0.0001, now);
        mg.gain.exponentialRampToValueAtTime(0.85, now + 0.06);
        if (this._drone) this._drone.release();   // [introDrone] the release

        /* The sky freeze that used to live here (set the moment the harp
           actually started) moved to settleMoon(), which now runs
           unconditionally and well before this does -- see the note there.
           Freezing it here instead, at the first star touch, is exactly what
           made the player's opening move look like they had stopped the
           heavens by accident; that's the whole reason this got split. */

    } catch(e) { console.warn('[audio] _startHarpOnSwipe error:', e); }
} 

    _warmDrone() {   // [introDrone] called on every touch the dial sees, so it is safe to repeat
        try {
            this._initAudioContext();
            if (!this.audioContext) return;
            if (this.audioContext.state==='suspended') this.audioContext.resume();
            if (!this._drone && this._sfxGain) {
                this._drone = createIntroDrone(this.audioContext, this._sfxGain);
                this._drone.begin();
            }
        } catch(e) { console.warn('[audio] _warmDrone:', e); }
    }

    _startDrone() {   // [introDrone]
        if (this._drone) { this._drone.progress(1, 1.3); return; }   // [introDrone] already building through the poem: bring it home
        if (!this.audioContext || !this._sfxGain) return;
        try {
            if (this.audioContext.state==='suspended') this.audioContext.resume();
            this._drone = createIntroDrone(this.audioContext, this._sfxGain);
            this._drone.start();
        } catch(e) { console.warn('[audio] _startDrone:', e); this._drone = null; }
    }

    _stopAllAudio() {
        try { if (this._drone) { this._drone.stop(); this._drone = null; } } catch(e) {}   // [introDrone]
        try{if(this._harpPlayer){this._harpPlayer.stop().catch(()=>{});this._harpPlayer=null;}}catch(e){}
    }

    playCompletionChord() {
        const ac=this.audioContext; if (!ac||!this._sfxGain) return;
        try {
            if (ac.state==='suspended') ac.resume();
            const now=ac.currentTime, chordAt=now+0.15, root=this._getSfxRoot(this.currentIndex);
            const mg=ac.createGain(); mg.connect(this._sfxGain);
            mg.gain.setValueAtTime(0.45,chordAt); mg.gain.exponentialRampToValueAtTime(0.001,chordAt+6.0);
            const del=ac.createDelay(0.8); del.delayTime.value=0.32;
            const dg=ac.createGain(); dg.gain.value=0.18; mg.connect(del); del.connect(dg); dg.connect(mg);
            (DREAD_SOUND&&this._isDread()?DREAD_CHORD:CALM_CHORD).forEach(([ratio,i])=>{   // [dread]
                const freq=root*ratio, s=chordAt+i*0.07, g=ac.createGain(); g.connect(mg);
                const o1=ac.createOscillator(); o1.type='triangle'; o1.frequency.value=freq; o1.connect(g);
                const o2=ac.createOscillator(); o2.type='sine'; o2.frequency.value=freq;
                const g2=ac.createGain(); g2.gain.value=0.4; o2.connect(g2); g2.connect(g);
                g.gain.setValueAtTime(0,s); g.gain.linearRampToValueAtTime(0.9,s+0.015);
                g.gain.exponentialRampToValueAtTime(0.001,s+5.5);
                o1.start(s);o1.stop(s+5.6); o2.start(s);o2.stop(s+5.6);
            });
        } catch(e){console.warn('[audio] playCompletionChord:',e);}
    }

    // [dread] Which palette to draw with. `c` defaults to the constellation being played.
    _pal(c) {
        c = c || this.constellations?.[this.currentIndex];
        return (DREAD_LINES && c && c.id === DREAD_ID) ? PAL_DREAD : PAL_CALM;
    }
    _isDread() { return this.constellations?.[this.currentIndex]?.id === DREAD_ID; }

    /* [dread] The connection tone for Cúirt Fhomhóir. Not a bell but a cluster: the
       root, a semitone above it (the two beat against each other, a rough,
       wavering interference), and a tritone above that, with the same cold
       inharmonic partial the ordinary chime has. A slow tremolo and a pitch that
       sinks as it decays. Each join starts a semitone lower than the one before,
       counted from how many connections are already made, so the six of them
       creep downward together. The tremolo sits on a stage BEFORE the envelope
       so it can never leak past the decay as a hum. */
    _playDreadChime() {
        const ac=this.audioContext; if (!ac||!this._sfxGain) return;
        try {
            if (ac.state==='suspended') ac.resume();
            const c=this.constellations[this.currentIndex];
            const k=c?c.connections.filter(cn=>cn.completed).length:0;
            const f=this._getSfxRoot(this.currentIndex||0)*DREAD_CHIME_OCT*Math.pow(2,-k*DREAD_STEP_SEMITONES/12);
            const now=ac.currentTime, end=now+DREAD_CHIME_S;
            const droop=Math.pow(2,-DREAD_DROOP_CENTS/1200);
            const env=ac.createGain(); env.connect(this._sfxGain);
            env.gain.setValueAtTime(0,now);
            env.gain.linearRampToValueAtTime(0.42,now+0.012);
            env.gain.exponentialRampToValueAtTime(0.001,end);
            const trem=ac.createGain(); trem.gain.value=0.7; trem.connect(env);
            const lfo=ac.createOscillator(), lfoG=ac.createGain();
            lfo.frequency.value=DREAD_TREMOLO_HZ; lfoG.gain.value=0.3;
            lfo.connect(lfoG); lfoG.connect(trem.gain);
            lfo.start(now); lfo.stop(end+0.05);
            [[1,0.55],[Math.pow(2,1/12),0.30],[Math.SQRT2,0.40],[2.756,0.10]].forEach(([ratio,level])=>{
                const o=ac.createOscillator(), g=ac.createGain();
                o.type='sine';
                o.frequency.setValueAtTime(f*ratio,now);
                o.frequency.exponentialRampToValueAtTime(f*ratio*droop,end);
                g.gain.value=level; o.connect(g); g.connect(trem);
                o.start(now); o.stop(end+0.05);
            });
        } catch(e){console.warn('[audio] _playDreadChime:',e);}
    }

    _playConnectionChime() {
        const ac=this.audioContext; if (!ac||!this._sfxGain) return;
        if (DREAD_SOUND && this._isDread()) { this._playDreadChime(); return; }   // [dread]
        try {
            if (ac.state==='suspended') ac.resume();
            const root=this._getSfxRoot(this.currentIndex||0);
            this._chimeIndex=((this._chimeIndex||0)+1)%4;
            const freq=root*[2,3,4,2.381][this._chimeIndex]*2, now=ac.currentTime;
            const g=ac.createGain(); g.connect(this._sfxGain);
            const o1=ac.createOscillator(); o1.type='sine'; o1.frequency.value=freq; o1.connect(g);
            const o2=ac.createOscillator(); o2.type='sine'; o2.frequency.value=freq*2.756;
            const g2=ac.createGain(); g2.gain.value=0.15; o2.connect(g2); g2.connect(g);
            g.gain.setValueAtTime(0,now); g.gain.linearRampToValueAtTime(0.5,now+0.008);
            g.gain.exponentialRampToValueAtTime(0.001,now+1.8);
            o1.start(now);o1.stop(now+1.9); o2.start(now);o2.stop(now+1.9);
        } catch(e){console.warn('[audio] _playConnectionChime:',e);}
    }

    _setBgWheelPaused(paused) {
        if (paused&&!this._interactionStarted) return;
        if (paused&&this._wheelsEasing) return;   // [wheelsEase] let the wind-down finish
        this._bgWheelsPaused=paused;
    }

    spawnRipple(wx,wy){this.ripples.push({wx,wy,startTime:this.time.now,pal:this._pal()});}

    drawScene() {
        this.worldG.clear();
        const now=this.time.now, camX=this.cameras.main.scrollX, camY=this.cameras.main.scrollY;
        const cullD=Math.max(this.W,this.H)*1.5;

        for (const c of this.constellations) {
            if (Math.hypot(c.wcx-(camX+this.W/2),c.wcy-(camY+this.H/2))>cullD) continue;
            const isActive=this.constellations[this.currentIndex]===c&&!c.completed;
            // [appear] a constellation not yet reached is not drawn at all; it fades in as the view sets out for it
            let ap=1;
            if (!c.completed && this.constellations.indexOf(c)>0) { ap=c._appearAt===undefined?0:Math.min(1,(now-c._appearAt)/1800); ap=ap*ap*(3-2*ap); }
            if (ap<=0) continue;
            for (const conn of c.connections) {
                if (!conn.completed) continue;
                const a=c.stars[conn.from], b=c.stars[conn.to];
                let alpha, width;
                if (conn.completedAt===null||!conn.panStartTime){
                    alpha=0.92;width=2.5;
                    const since=conn.completedAt==null?1e9:now-conn.completedAt;      // the flash when the figure is finished
                    if (since<CON_FLASH_MS){const k=1-since/CON_FLASH_MS; width+=4*k; alpha=1;}
                }
                else {
                    const age=now-conn.panStartTime, t=Math.min(age/LINE_LINGER_MS,1);
                    const ease=t<0.7?1:1-((t-0.7)/0.3)**2;
                    alpha=0.12+ease*0.80; width=0.7+ease*1.8;
                }
                const pal=this._pal(c);   // [dread]
                this.worldG.lineStyle(width*3,pal.glow,alpha*0.18); this.worldG.lineBetween(a.wx,a.wy,b.wx,b.wy);
                this.worldG.lineStyle(width,pal.core,alpha);         this.worldG.lineBetween(a.wx,a.wy,b.wx,b.wy);
            }
            for (const star of c.stars) {
                if (star.completed)  {
                    const f=Math.max(0,(star.brightness||1)-1);          // a finished star stays lit, and flares when the figure is done
                    if (f>0) {this.worldG.fillStyle(0xbbddff,Math.min(0.35,0.12*f));this.worldG.fillCircle(star.wx,star.wy,6+f*5);}
                    this.worldG.fillStyle(0xcfe0f4,Math.min(1,0.55+f*0.2));this.worldG.fillCircle(star.wx,star.wy,2.0+f*0.8);
                }
                else if (isActive)   {this.drawActiveStar(star.wx,star.wy,star.brightness,ap);}
                else                 {this.worldG.fillStyle(0x6677aa,0.20*ap);this.worldG.fillCircle(star.wx,star.wy,1.8);}
            }
        }

        this.rippleG.clear();
        this.ripples=this.ripples.filter(rp=>{
            const t=(now-rp.startTime)/RIPPLE_MS; if(t>=1)return false;
            const ease=1-(1-t)**2, r=RIPPLE_MAX_R*ease, alpha=RIPPLE_ALPHA*(1-t);
            const rpal=rp.pal||PAL_CALM;   // [dread]
            this.rippleG.lineStyle(4,rpal.ripple,alpha*0.28); this.rippleG.strokeCircle(rp.wx,rp.wy,r*1.18);
            this.rippleG.lineStyle(1.5,rpal.ripple2,alpha);    this.rippleG.strokeCircle(rp.wx,rp.wy,r);
            return true;
        });

        if (this.isDrawing&&this.trailPts.length>=2) {
            this.trailG.clear();
            const pts=this.trailPts, n=pts.length, smooth=[pts[0]];
            for (let i=1;i<n;i++) {
                const p0=pts[Math.max(i-2,0)],p1=pts[i-1],p2=pts[i],p3=pts[Math.min(i+1,n-1)];
                smooth.push({x:0.5*(p1.x+p2.x)+0.125*(-p0.x+p1.x-p2.x+p3.x),y:0.5*(p1.y+p2.y)+0.125*(-p0.y+p1.y-p2.y+p3.y)});
                smooth.push(p2);
            }
            const tp=this._pal();   // [dread]
            for (let i=1;i<smooth.length;i++) {
                const t=i/(smooth.length-1),t2=t*t,p1=smooth[i-1],p2=smooth[i];
                if(t2*14>0.3){this.trailG.lineStyle(14*t2,tp.trailGlow,0.08*t);this.trailG.lineBetween(p1.x,p1.y,p2.x,p2.y);}
                if(t2*4>0.3) {this.trailG.lineStyle(4*t2, tp.trailMid,0.35*t);this.trailG.lineBetween(p1.x,p1.y,p2.x,p2.y);}
                this.trailG.lineStyle(t,tp.trailHead,0.9*t); this.trailG.lineBetween(p1.x,p1.y,p2.x,p2.y);
            }
        }
    }

    drawActiveStar(wx,wy,br,k=1) {
        const cl=Math.min(br,2.5),coreR=2.0+cl*0.85,spike=coreR*(3.0+cl*0.8);
        const alpha=(0.6+Math.min(cl-1,1)*0.4)*k,sw=Math.max(0.7,cl*0.5);
        this.worldG.fillStyle(0xbbddff,alpha*0.14); this.worldG.fillCircle(wx,wy,coreR*3.5);
        this.worldG.lineStyle(sw,0xffffff,alpha*0.5);
        this.worldG.lineBetween(wx-spike,wy,wx+spike,wy); this.worldG.lineBetween(wx,wy-spike,wx,wy+spike);
        this.worldG.fillStyle(0xffffff,alpha); this.worldG.fillCircle(wx,wy,coreR);
    }

    update(time, delta) {
        // Phaser drives update() from the moment the scene is active. The sky
        // now exists throughout the dial and must keep turning behind it; the
        // constellations do not exist until _build() has run.
        if (!this._skyBuilt) return;
        this.updateSpin(delta);
        // Bobs keep their positions between frames; the angles do not.
        // ?noStars — see patch_perf_probe.py
        if(!/[?&]noStars\b/.test(location.search)) {
            this._starField?.render();
            // Twinkle can't ride render()'s "still sky costs nothing" early-out
            // (it needs alpha to change even while not rotating), so it's paused
            // the same way rotation already is -- during the harp performance,
            // this keeps that moment a genuinely still sky rather than a
            // non-rotating one that still flickers.
            if (!this._bgWheelsPaused) this._starField?.twinkle();
        }
        if (!this._built) return;
        this.drawScene();
    }
}

