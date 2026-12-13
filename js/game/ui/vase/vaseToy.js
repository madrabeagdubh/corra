// vaseToy.js
// Location: js/game/ui/vase/vaseToy.js
//
// The vase on Fergus's table, seen close, full screen: openVase({ scene, onClose }). A stoneware jug in the
// firelight, and below it a tray of what grows in the garden. Nothing here keeps rules; it is a toy.
//
//   drag a flower from the tray   set it in the vase (let go over the vase, or anywhere above the tray)
//   drag a flower in the vase     arrange it: the stem bends from the jug's mouth to wherever the head is put
//   drag one back to the tray     take it out again
//   tap a flower                  its chord, and its name
//   run a finger through them     (on the wall) each head it brushes rings its chord
//   turn the table                drag along the table: the jug and its flowers turn, and what was behind comes forward
//   tap the jug                   the bouquet plays its chords, left to right: how it is arranged is the tune
//
// Every flower has its own chord, all in D dorian, so any bunch sounds well together. No words but a flower's name
// when it is touched (the English under it as the moon allows).
//
// It is a small 3D scene painted at 112 pixels across and scaled up, as the rest of the game is: each flower stands at its own
// place in space (built of small cubes that turn with the table), a single candle on the table lights them from its side and throws their shadows on
// the wall, and the table turns. Nothing is a system of its own; it is all drawn here. The arrangement is kept in
// GameState's layouts under 'vase_table'. The garden's flowers are the ones in vegetation.js; the thistle is the
// vase's own.
//
// Opened in the cabin with ?scene=skye_tigh_fhearghais&script=0&vase=1  (&flowers=N: how many of each in the tray, 3).
//
// In the story (tighFhearghais.js): stock { kind: n } is what he brought from the garden (only those kinds in the tray, at
// most four dots each); reading: true, and the candle out is the end: no "light it again", and onSmokeDone(order) is when
// Fergus reads it: vase.speak(lines) puts his words over the scene, one after another (each { ga, en }), and resolves.

import { SPECIES, MEADOW_SPECIES, BACK_SPECIES } from '../../effects/vegetation.js'
import { ScrollingTextPlayer } from '../scrollingTextPlayer.js'
import { GameState } from '../../systems/gameState.js'
import { GameSettings } from '../../settings/gameSettings.js'
import { FONTS } from '../../systems/gameTypography.js'
import { SoundBoard } from '../../systems/soundBoard.js'
import { createBreath } from './breath.js'
import { createMoth } from './moth.js'

const SAVE_KEY = 'vase_table'
const LW = 112                                          // the painting is this many pixels across
const MAXF = 24                                         // the most the vase will hold (it is a toy; less is more, as Fergus says)
const R = Math.round
const HS = 1.25                                          // the heads in the jug are painted this much larger than the tray's

// ── the flowers: [tray order]. form is how the head is painted; chord is what it rings ─────────────────────────
const THISTLE = { name: 'Thistle', irish: 'Feochadán', h: 0.6, stiffness: 1.0, amplitude: 1.2, palette: ['#A862BC', '#733E8C', '#4C6B3A', '#2F4A2A'] }
const mk = (id, src, form, chord, extra = {}) => ({ ...src, id, form, chord, ...extra })       // (the garden's own 'form' is for its plant renderer, not this painter)
const FLOWERS = [
  mk('noinin',     MEADOW_SPECIES.noinin,     'daisy',    'C'),
  mk('buachalan',  SPECIES.buachalan,         'ragwort',  'Gsus2'),
  mk('crobhein',   MEADOW_SPECIES.crobhein,   'trefoil',  'G'),
  mk('mearacan',   MEADOW_SPECIES.mearacan,   'harebell', 'Em'),
  mk('odhrach',    MEADOW_SPECIES.odhrach,    'scabious', 'Dm'),
  mk('minscoth',   MEADOW_SPECIES.minscoth,   'knapweed', 'Am'),
  mk('feochadan',  THISTLE,                   'thistle',  'Dsus2'),
  mk('lusmor',     SPECIES.lusmor,            'foxglove', 'F', { iconScale: 0.62, iconY: 1 }),
  mk('iur',        BACK_SPECIES.iur,          'yew',      'Bdim'),          // (a sprig from the back garden's yew, the red arils on it)
]
const BY_ID = Object.fromEntries(FLOWERS.map(f => [f.id, f]))
const PULL = 6                                         // how far past its reach a head is pulled to come out (the tall foxglove cannot be pulled much further than this)
const reachOf = (sp) => 26 + 60 * sp.h                  // how far the head can be put from the jug's mouth

// ── the chords: D dorian (D E F G A B C), voiced open, low to high (MIDI) ───────────────────────────────────────
const CHORDS = {
  C: [48, 55, 60, 64], G: [55, 62, 67, 71], Gsus2: [55, 62, 67, 69], Em: [52, 59, 64, 67],
  Dm: [50, 57, 62, 65], Am: [57, 60, 64, 69], Dsus2: [50, 57, 62, 64], F: [53, 60, 65, 69],
  Bdim: [47, 53, 59, 62],                                                     // the yew: the mode's one unquiet chord
}

// ── a plucked string (Karplus-Strong), rendered once per note ───────────────────────────────────────────────────
const BUFS = new Map(), MASTERS = new WeakMap()
let OWN_CTX = null
function audioCtx(scene) {
  let c = SoundBoard.ctx(scene)
  if (!c) {
    if (!OWN_CTX) { try { OWN_CTX = new (window.AudioContext || window.webkitAudioContext)() } catch (_) { return null } }
    c = OWN_CTX; if (c.state === 'suspended') c.resume().catch(() => {})
  }
  return c
}
function pluck(ctx, midi) {
  const key = ctx.sampleRate + ':' + midi
  if (BUFS.has(key)) return BUFS.get(key)
  const f = 440 * Math.pow(2, (midi - 69) / 12), sr = ctx.sampleRate, n = Math.floor(sr * 2.4), N = Math.max(2, Math.round(sr / f))
  const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), line = new Float32Array(N)
  let seed = midi * 9301 + 49297, last = 0
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280 * 2 - 1
  for (let i = 0; i < N; i++) { last = last * 0.55 + rnd() * 0.45; line[i] = last }          // a soft pluck, not a click
  const decay = 0.9985 - Math.min(0.0012, f / 600000)
  let idx = 0, peak = 0
  for (let i = 0; i < n; i++) {
    const cur = line[idx], nxt = line[(idx + 1) % N]
    line[idx] = (cur + nxt) * 0.5 * decay; idx = (idx + 1) % N
    d[i] = cur; if (Math.abs(cur) > peak) peak = Math.abs(cur)
  }
  const k = peak ? 0.9 / peak : 1, fade = Math.floor(sr * 0.35)
  for (let i = 0; i < n; i++) d[i] *= k * (i > n - fade ? (n - i) / fade : 1)
  BUFS.set(key, buf); return buf
}
function strum(scene, chord, vel = 1, spread = 0.03) {
  const ctx = audioCtx(scene); if (!ctx) return
  let m = MASTERS.get(ctx)
  if (!m) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter()
    g.gain.value = 0.6; lp.type = 'lowpass'; lp.frequency.value = 3200
    g.connect(lp); lp.connect(ctx.destination); MASTERS.set(ctx, m = g)
  }
  const t0 = ctx.currentTime + 0.01
  CHORDS[chord].forEach((midi, i) => {
    const src = ctx.createBufferSource(), g = ctx.createGain()
    src.buffer = pluck(ctx, midi); g.gain.value = 0.24 * vel * (1 - i * 0.07)
    src.connect(g); g.connect(m); src.start(t0 + i * spread)
  })
}

// ── painting, in pixels ────────────────────────────────────────────────────────────────────────────────────
const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(R(x), R(y), w, h) }
const disc = (g, x, y, r, c) => { g.fillStyle = c; x = R(x); y = R(y); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.5) g.fillRect(x + i, y + j, 1, 1) }
const line = (g, x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(R(x0 + (x1 - x0) * i / n), R(y0 + (y1 - y0) * i / n), 1, 1) }
const ring = (g, x, y, rad, n, c, rot = 0) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; g.fillRect(R(x + Math.cos(a) * rad), R(y + Math.sin(a) * rad * 0.9), 1, 1) } }

const HEADS = {
  daisy(g, x, y, s, P) {
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; line(g, x + Math.cos(a) * 2.3 * s, y + Math.sin(a) * 2 * s, x + Math.cos(a) * 5.8 * s, y + Math.sin(a) * 4.9 * s, P[0]) }
    disc(g, x, y, Math.max(1, R(2 * s)), P[1]); px(g, x, y, 1, 1, '#b99a2a')
  },
  ragwort(g, x, y, s, P) {
    for (const [dx, dy] of [[-4, 2], [4, 2], [0, 0], [-2, -3.5], [3, -3.5]]) { ring(g, x + dx * s, y + dy * s, 2.4 * s, 7, P[0]); px(g, x + dx * s, y + dy * s, 1, 1, P[1]) }
  },
  trefoil(g, x, y, s, P) {
    for (const [dx, dy] of [[-4, 1], [-2, -2], [1, -3], [4, -1], [0, 0], [3, 2], [-3, 3]]) { px(g, x + dx * s, y + dy * s, 2, 2, P[0]); px(g, x + dx * s, y + dy * s + 1, 1, 1, P[1]) }
  },
  harebell(g, x, y, s, P) {
    const bell = (bx, by) => {
      px(g, bx - 1, by, 3, 2, P[0]); px(g, bx - 2, by + 2, 5, 1, P[0]); px(g, bx - 2, by + 3, 1, 1, P[0]); px(g, bx, by + 3, 1, 1, P[0]); px(g, bx + 2, by + 3, 1, 1, P[0])
      px(g, bx - 1, by + 2, 1, 1, P[1]); px(g, bx + 1, by + 1, 1, 2, P[1])
    }
    for (const [dx, dy] of [[-5, 1], [0, -2], [5, 2]]) { line(g, x, y - 1, x + dx * s, y + dy * s - 1, P[2]); bell(R(x + dx * s), R(y + dy * s)) }
  },
  scabious(g, x, y, s, P) {
    disc(g, x, y, R(5 * s), P[1]); disc(g, x, y - 1 * s, R(4 * s), P[0])
    for (let i = 0; i < 10; i++) { const a = i * 2.4, r = (i % 3 + 1) * 1.2 * s; px(g, x + Math.cos(a) * r, y - 1 + Math.sin(a) * r * 0.8, 1, 1, '#dcd2fa') }
  },
  knapweed(g, x, y, s, P) {
    disc(g, x, y + 2 * s, R(3 * s), P[3]); px(g, x - 1, y + 1, 3, 1, '#5b6b45')
    for (let i = -5; i <= 5; i++) line(g, x, y, x + i * s, y - (5.5 - Math.abs(i) * 0.4) * s, i % 2 ? P[0] : P[1])
    px(g, x, y - 1, 1, 1, '#d9a5d0')
  },
  thistle(g, x, y, s, P) {
    disc(g, x, y + 2.5 * s, R(3.6 * s), P[2]); for (const [dx, dy] of [[-2, 1], [2, 1], [0, 3], [-3, 3], [3, 3], [0, 0]]) px(g, x + dx * s, y + 2 + dy * s, 1, 1, '#8aa46a')
    for (let i = -5; i <= 5; i++) line(g, x, y, x + i * 1.1 * s, y - (7 - Math.abs(i) * 0.45) * s, i % 2 ? P[0] : P[1])
  },
  yew(g, x, y, s, P) {                                   // a twig, its needles in two flat rows, and red cups hanging under it
    for (let i = -6; i <= 6; i++) {
      const tx = x + i * s, ty = y + Math.abs(i) * 0.22 * s, o = i & 1
      px(g, tx, ty, 1, 1, '#4a2a18')
      px(g, tx, ty - 1 - o, 1, 1, P[2]); px(g, tx, ty + 1 + o, 1, 1, P[3])
      if (o) px(g, tx, ty - 2, 1, 1, P[3])
    }
    for (const [dx, dy] of [[-3, 3], [2, 4], [5, 2]]) {
      const cx = x + dx * s, cy = y + dy * s
      px(g, cx - 1, cy, 3, 2, P[0]); px(g, cx, cy, 1, 1, '#2a0a10'); px(g, cx - 1, cy + 1, 1, 1, '#8e1420')
    }
  },
  foxglove(g, x, y, s, P) {
    for (let i = 0; i < 8; i++) {
      const yy = y + i * 3.6 * s, xx = x + (i % 2 ? 2.4 : -2.4) * s * (0.5 + i * 0.1), w = i < 2 ? 0 : i < 4 ? 1 : 2
      if (!w) { px(g, xx, yy, 1, 1, P[1]); continue }
      px(g, xx - w, yy, w * 2 + 1, 2, P[0]); px(g, xx - w - 1, yy + 2, w * 2 + 3, 1, P[0]); px(g, xx, yy + 2, 1, 1, P[1])
    }
  },
}
function paintHead(g, sp, x, y, s = 1) { HEADS[sp.form](g, R(x), R(y), s, sp.palette) }

// ── the open screen ────────────────────────────────────────────────────────────────────────────────────────
const CSS = `
#vt-root { position: fixed; inset: 0; z-index: 1000010; background: #0a0807; touch-action: none; user-select: none; -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent; opacity: 0; transition: opacity .35s ease; }
#vt-root.on { opacity: 1; }
#vt-root .vt-words { position: absolute; left: 7%; right: 7%; top: calc(max(10px, env(safe-area-inset-top)) + 62px); text-align: center; pointer-events: none;
  opacity: 0; transition: opacity .45s ease; color: #f1e4c2; text-shadow: 0 1px 3px #000, 0 0 12px rgba(0,0,0,.8); font-family: Georgia, 'Times New Roman', serif; }
#vt-root .vt-words.on { opacity: 1; }
#vt-root .vt-words b { display: block; font-weight: 400; font-size: 21px; line-height: 1.25; margin-bottom: 4px; }
#vt-root .vt-words span { display: block; font-size: 15px; line-height: 1.35; opacity: .78; font-style: italic; }
#vt-root .vt-words span.only { font-size: 18px; opacity: .95; font-style: normal; }
#vt-root canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#vt-root .vt-x { position: absolute; top: max(10px, env(safe-area-inset-top)); right: 10px; width: 44px; height: 44px; border-radius: 10px;
  border: 1px solid rgba(236,230,216,.22); background: rgba(10,8,7,.35); color: #ece6d8; display: flex; align-items: center; justify-content: center; }
#vt-root .vt-x svg { width: 22px; height: 22px; }
#vt-root .vt-ask { position: absolute; left: 50%; top: 38%; transform: translate(-50%, -50%); width: min(82vw, 340px); box-sizing: border-box; padding: 18px 18px 14px;
  background: rgba(20,14,9,.92); border: 1px solid rgba(214,178,122,.4); border-radius: 12px; color: #efe6d2; text-align: center; font-family: Georgia, serif; }
#vt-root .vt-ask p { margin: 0 0 10px; font-size: 17px; line-height: 1.35; } #vt-root .vt-ask p.s { font-size: 14px; opacity: .75; }
#vt-root .vt-ask button { margin: 4px; padding: 10px 14px; border-radius: 9px; border: 1px solid rgba(214,178,122,.5); background: rgba(214,178,122,.14); color: #efe6d2; font: inherit; font-size: 15px; }
`

export function openVase({ scene = null, onClose = null, parent = document.body, flowers: perKind = 3, vessel = null, onSmokeDone = null, stock = null, reading = false } = {}) {
  if (document.getElementById('vt-root')) return null
  if (!document.getElementById('vt-style')) { const s = document.createElement('style'); s.id = 'vt-style'; s.textContent = CSS; document.head.appendChild(s) }
  const root = document.createElement('div'); root.id = 'vt-root'; parent.appendChild(root)
  const cv = document.createElement('canvas'); root.appendChild(cv)
  const ctx = cv.getContext('2d')
  const VESSEL = (vessel || new URLSearchParams(location.search).get('vessel')) === 'clay' ? 'clay' : 'crystal'
  const lo = document.createElement('canvas'), g = lo.getContext('2d')
  const bx = document.createElement('button'); bx.className = 'vt-x'; bx.setAttribute('aria-label', 'Close')       // (not for a reading: the candle is the way out)
  bx.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  if (!reading) root.appendChild(bx)

  // ── the room, as a little 3D scene (painted pixels) ─────────────────────────────────────────────────────────
  // World: X to the right, Y up, Z toward you; the origin is the middle of the jug's mouth. The camera turns about the jug
  // (yaw) and looks down on it a little. A flower is a sprite that always faces you, set at its own place in space: nearer
  // ones hide farther ones, and the candle's light falls on whichever side faces it.
  let W = 0, H = 0, dpr = 1, LH = 242
  const cx = LW / 2 + 10, VH = 46, WD = 46, PS = 0.0045, YAWMAX = Infinity, PMIN = 0.14, PMAX = 0.8
  const KX0 = -24, KZ0 = 34, FLAME = 16       // (to the right of the jug: the bottom centre is the moon's)
  let KX = KX0, KZ = KZ0                    // the candle: on the table, to the right and in front
  let baseY = 0, mouthY = 0, trayY = 0, topLimit = 0
  let pitch = 0.42, pitchBase = 0.42, pitchTarget = 0.42, yawBase = 0, yawVel = 0, yawTarget = 0, yaw = 0, C = 1, SN = 0, flick = 0
  let edge = { y0: 0, x0: cx, slope: 0 }                // where the table meets the wall, on screen
  let lv = { x: 1, z: 0 }                               // the way the candle lies from the jug, as seen
  const lay = document.createElement('canvas'), lg = lay.getContext('2d')
  const shd = document.createElement('canvas'), sg = shd.getContext('2d')
  function fit() {
    W = innerWidth; H = innerHeight; dpr = Math.min(2.5, devicePixelRatio || 1)
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    LH = Math.max(150, R(LW * H / W)); lo.width = lay.width = shd.width = LW; lo.height = lay.height = shd.height = LH
    baseY = R(LH * 0.745); mouthY = baseY - VH; trayY = R(LH * 0.9); topLimit = R(LH * 0.2)
  }
  const proj = (X, Y, Z) => { const xr = X * C + Z * SN, zr = -X * SN + Z * C, s = 1 + zr * PS; return { x: cx + xr * s, y: mouthY - Y * s + zr * pitch, s, zr } }
  const projT = (X, Y, Z) => { const s = 1 + Z * PS; return { x: cx + X * s, y: mouthY - Y * s + Z * pitch, s, zr: Z } }          // the table's own frame: it does not turn
  const unproj = (sx, sy, zr) => { const s = 1 + zr * PS, xr = (sx - cx) / s; return { X: xr * C - zr * SN, Y: (mouthY - sy + zr * pitch) / s, Z: xr * SN + zr * C } }
  const edgeAt = (x) => edge.y0 + edge.slope * (x - edge.x0)

  // ── what is in the jug ──────────────────────────────────────────────────────────────────────────────────
  const flowers = []                                    // { sp, X, Y, Z, k, bx, bz, phase, bob, held, hx, hy, hs, zr }  (the head, in the world)
  const left = {}; for (const f of FLOWERS) left[f.id] = stock ? (stock[f.id] || 0) : perKind
  const ZK = [0, -12, 10, -6, 14, -14, 4, 8, -3]        // how far in front of (+) or behind (-) the jug each new flower first stands
  const baseXZ = (k) => { const a = k * 2.4, r = 1.2 + (k % 3) * 1.3; return [Math.cos(a) * r, Math.sin(a) * r] }      // where its stem leaves the mouth
  function moveTo(f, sx, sy, zr) {                      // put the head where the finger is, in the plane facing you through it
    sx = Math.max(8, Math.min(LW - 8, sx)); sy = Math.max(topLimit, sy)
    const u = unproj(sx, sy, zr); let X = u.X, Y = Math.max(7, u.Y), Z = u.Z
    const dx = X - f.bx, dz = Z - f.bz, d = Math.hypot(dx, Y, dz), L = reachOf(f.sp); f.over = Math.max(0, d - L)
    if (d > L) { const q = L / d; X = f.bx + dx * q; Y = Math.max(7, Y * q); Z = f.bz + dz * q }
    f.X = X; f.Y = Y; f.Z = Z
  }
  const fadeOf = (f) => Math.max(0, 1 - (performance.now() - f.leaving) / 650)          // a flower taken out freezes where it was let go, and fades
  const save = () => { if (GameState._state) GameState.setEncounterLayout(SAVE_KEY, flowers.filter(f => !f.leaving).map(f => ({ id: f.sp.id, x: +f.X.toFixed(1), y: +f.Y.toFixed(1), z: +f.Z.toFixed(1) }))) }
  function put(sp, sx, sy, quiet = false, world = null) {
    const used = new Set(flowers.map(f => f.k)); let k = 0; while (used.has(k)) k++
    const [bx, bz] = baseXZ(k)
    const f = { sp, X: 0, Y: 20, Z: 0, k, bx, bz, phase: Math.random() * 6.28, bob: 0, held: false, agit: 0, hx: sx, hy: sy, hs: 1, zr: 0 }
    if (world) { const Z = world.Z == null ? ZK[k % ZK.length] : world.Z, q = proj(world.X, world.Y, Z); moveTo(f, q.x, q.y, q.zr) }
    else moveTo(f, sx, sy, ZK[k % ZK.length])
    flowers.push(f); left[sp.id]--
    if (!quiet) { chime(f); name(sp); save() }
    return f
  }
  const saved = GameState._state ? GameState.getEncounterLayout(SAVE_KEY) : null
  let loadedSaved = false
  function restore() {
    if (loadedSaved || !saved) return; loadedSaved = true
    for (const s of saved) {
      const sp = BY_ID[s.id]; if (!sp || left[sp.id] <= 0 || flowers.length >= MAXF) continue
      put(sp, 0, 0, true, s.z === undefined ? { X: s.x, Y: -s.y, Z: null } : { X: s.x, Y: s.y, Z: s.z })       // (older saves had no depth)
    }
  }

  // ── sound, glints, the name ─────────────────────────────────────────────────────────────────────────────
  const motes = []
  let cap = null
  const timers = []
  let lastChime = 0
  function chime(f, vel = 1) {
    lastChime = performance.now()
    strum(scene, f.sp.chord, vel); f.bob = 1; f.agit = 1
    for (let i = 0; i < 7; i++) motes.push({ x: f.hx + (Math.random() - 0.5) * 8, y: f.hy + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 0.25, vy: -0.15 - Math.random() * 0.3, life: 1, c: f.sp.palette[0] })
  }
  const name = (sp) => { cap = { sp, t0: performance.now() } }
  function playAll() {
    const order = flowers.slice().sort((a, b) => a.hx - b.hx)
    order.forEach((f, i) => timers.push(setTimeout(() => { if (!closed) { chime(f, 0.85); name(f.sp) } }, i * 260)))
  }

  // ── touch ────────────────────────────────────────────────────────────────────────────────────────────
  const slotAt = (x, y) => (y >= trayY ? Math.min(FLOWERS.length - 1, Math.floor(x / (LW / FLOWERS.length))) : -1)
  const hitF = (f, x, y) => f.sp.form === 'foxglove' ? Math.abs(x - f.hx) <= 8 * f.hs && y >= f.hy - 3 && y <= f.hy + 27 * HS * f.hs : Math.hypot(x - f.hx, y - f.hy) <= 8.5 * HS * f.hs
  const flowerAt = (x, y) => { let best = null; for (const f of flowers) if (!f.leaving && hitF(f, x, y) && (!best || f.zr > best.zr)) best = f; return best }     // the nearest one wins
  const inJug = (x, y) => Math.abs(x - cx) <= 15 && y >= mouthY + 2 && y <= baseY
  let drag = null
  const at = (e) => ({ x: e.clientX * LW / W, y: e.clientY * LH / H })
  cv.addEventListener('pointerdown', e => {
    if (drag) return
    cv.setPointerCapture?.(e.pointerId); audioCtx(scene); breath.resume()
    const p = at(e), f = flowerAt(p.x, p.y)
    if (f) { f.held = true; drag = { kind: 'move', f, zr: f.zr, ox: f.hx - p.x, oy: f.hy - p.y, p0: p, moved: false }; return }
    if (p.x >= candleBox.x0 && p.x <= candleBox.x1 && p.y >= candleBox.y0 && p.y <= candleBox.y1) { drag = { kind: 'candle', t0: performance.now(), tl: performance.now(), last: p, p0: p, moved: false, hold: false }; return }
    const si = slotAt(p.x, p.y)
    if (si >= 0) { if (left[FLOWERS[si].id] > 0) drag = { kind: 'new', sp: FLOWERS[si], p }; return }
    if (inJug(p.x, p.y)) { drag = { kind: 'jug', p0: p, moved: false }; return }
    if (p.y > edgeAt(p.x) + 1) { drag = { kind: 'turn', x0: p.x, y0: yawTarget, yy: p.y, p0: pitchTarget }; return }        // the table is a turntable
    drag = { kind: 'sweep', last: p, hit: new Set() }                                              // the wall: run a finger through the heads
  })
  cv.addEventListener('pointermove', e => {
    if (!drag) return
    const p = at(e)
    if (drag.kind === 'move') {
      if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) > 2.5) drag.moved = true
      moveTo(drag.f, p.x + drag.ox, p.y + drag.oy, drag.zr)
    } else if (drag.kind === 'candle') {
      const now = performance.now(), sp = Math.hypot(p.x - drag.last.x, p.y - drag.last.y) / Math.max(1, now - drag.tl)
      if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) > 3) drag.moved = true
      if (cand.state === 'lit' && Math.hypot(p.x - candleBox.fx, p.y - candleBox.fy) < 22 && sp > 0.05) { cand.gust = Math.max(cand.gust, Math.min(1, 0.05 + sp * 2.4)); cand.acc += Math.max(0, Math.min(0.55, (sp - 0.12) * 2.5)) }      // a swipe through the flame: any movement gutters it; only a brisk swipe or two puts it out
      drag.last = p; drag.tl = now
    } else if (drag.kind === 'new') drag.p = p
    else if (drag.kind === 'turn') { yawTarget = Math.max(-YAWMAX, Math.min(YAWMAX, drag.y0 + (p.x - drag.x0) * 0.018)); pitchTarget = Math.max(PMIN, Math.min(PMAX, drag.p0 + (p.y - drag.yy) * 0.012)) }
    else if (drag.kind === 'jug') { if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) > 2.5) drag = { kind: 'turn', x0: p.x, y0: yawTarget, yy: p.y, p0: pitchTarget } }
    else {
      const l = drag.last, steps = Math.max(1, R(Math.hypot(p.x - l.x, p.y - l.y) / 3))
      for (let s = 1; s <= steps; s++) {
        const sx = l.x + (p.x - l.x) * s / steps, sy = l.y + (p.y - l.y) * s / steps
        for (const f of flowers) if (!drag.hit.has(f) && hitF(f, sx, sy)) { drag.hit.add(f); chime(f, 0.7); f.bob = 1.4 }
      }
      drag.last = p
    }
  })
  const up = (e) => {
    if (!drag) return
    const p = at(e), d = drag; drag = null
    if (d.kind === 'move') {
      d.f.held = false
      if (d.moved && (p.y >= trayY - 2 || d.f.over > PULL)) { d.f.leaving = performance.now(); left[d.f.sp.id]++; save() }          // it stays a moment, and fades
      else { chime(d.f); name(d.f.sp); if (d.moved) save() }
    } else if (d.kind === 'new') {
      if (p.y < trayY - 2 && flowers.length < MAXF) put(d.sp, p.x, p.y - 12)
    } else if (d.kind === 'jug') playAll()
    else if (d.kind === 'candle') { if (!d.moved && performance.now() - d.t0 < 260) candleTap() }
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)

  // ── painting the room ───────────────────────────────────────────────────────────────────────────────────
  const rnd2 = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s) }
  function paintBackdrop() {                            // the wall, the table, and the line between them, which leans as the table turns
    const e0 = projT(0, -VH, -WD), e1 = projT(40, -VH, -WD), e2 = projT(-40, -VH, -WD)
    edge = { y0: e0.y, x0: e0.x, slope: (e1.y - e2.y) / (e1.x - e2.x) }
    const grad = g.createLinearGradient(0, 0, 0, e0.y + 24); grad.addColorStop(0, '#120e0b'); grad.addColorStop(1, '#2b2018')
    g.fillStyle = grad; g.fillRect(0, 0, LW, LH)
    for (let i = 0; i < 40; i++) px(g, rnd2(i) * LW, rnd2(i + 99) * e0.y, 2 + R(rnd2(i + 7) * 5), 1, 'rgba(255,240,210,.035)')         // limewash, mottled
    for (let x = 0; x < LW; x++) {
      const ey = R(edgeAt(x)); px(g, x, ey, 1, Math.max(0, LH - ey), '#3a281a'); px(g, x, ey - 1, 1, 1, '#6b4a2c'); px(g, x, ey, 1, 1, '#8a6238')
    }
    for (let i = 1; i < 10; i++) {                                                  // planks, running along the table
      const q = projT(0, -VH, -WD + i * 16)
      for (let x = 0; x < LW; x++) {
        const y = R(q.y + edge.slope * (x - q.x)); if (y < 0 || y >= LH - 1) continue
        px(g, x, y, 1, 1, i % 2 ? '#2a1c11' : '#1f150c'); px(g, x, y + 1, 1, 1, 'rgba(255,220,170,.06)')
        if (rnd2(i * 31 + x) > 0.93) px(g, x, y + 3, 3, 1, 'rgba(20,12,6,.35)')
      }
    }
  }

  // the candle's light as it falls: a direction (it is nearly at hand, but this is plenty), the shadows it throws on wall and table
  function lightDir() { const x = -KX0 / KZ0 * 0.85 + 0.035 * flick, y = -0.1, z = -0.85, n = Math.hypot(x, y, z); return { x: x / n, y: y / n, z: z / n } }
  function shadowOf(X, Y, Z, d) {                       // where a point's shadow lands: on the wall behind, or on the table if that comes first
    return shadowT(X * C + Z * SN, Y, -X * SN + Z * C, d)                           // a point in the vase's frame, carried over to the table's
  }
  function shadowT(X, Y, Z, d) {                        // the same, for a point already in the table's frame (the wall and the table do not turn)
    let t = (-WD - Z) / d.z, wy = Y + d.y * t
    if (wy < -VH) { t = (-VH - Y) / d.y; return projT(X + d.x * t, -VH, Z + d.z * t) }
    return projT(X + d.x * t, wy, -WD)
  }
  const bez = (B, Cc, Hh, t) => { const u = 1 - t; return { x: u * u * B.x + 2 * u * t * Cc.x + t * t * Hh.x, y: u * u * B.y + 2 * u * t * Cc.y + t * t * Hh.y, z: u * u * B.z + 2 * u * t * Cc.z + t * t * Hh.z } }
  const stemPts = (f, H3) => {
    const B = { x: f.bx, y: 0, z: f.bz }, Cc = { x: B.x + (H3.x - B.x) * 0.2, y: H3.y * 0.65, z: B.z + (H3.z - B.z) * 0.2 }
    const n = Math.max(6, R(Math.hypot(H3.x - B.x, H3.y, H3.z - B.z) * 0.8)); const out = []
    for (let i = 0; i <= n; i++) { const w = bez(B, Cc, H3, i / n); out.push(proj(w.x, w.y, w.z)) }
    return out
  }
  function paintShadows() {
    const d = lightDir(), jh = Math.hypot(d.x, d.z), jp = { x: -d.z / jh, z: d.x / jh }          // the vase is round: its shadow does not depend on how it is turned
    sg.clearRect(0, 0, LW, LH); sg.fillStyle = '#000'; sg.strokeStyle = '#000'; sg.lineCap = 'round'; sg.lineJoin = 'round'
    sg.globalAlpha = VESSEL === 'crystal' ? 0.4 : 1
    sg.beginPath()                                                                  // the jug
    const N = 12; for (let i = 0; i <= N; i++) { const t = i / N, p = shadowT(-halfW(t) * jp.x, -t * VH, -halfW(t) * jp.z, d); i ? sg.lineTo(p.x, p.y) : sg.moveTo(p.x, p.y) }
    for (let i = N; i >= 0; i--) { const t = i / N, p = shadowT(halfW(t) * jp.x, -t * VH, halfW(t) * jp.z, d); sg.lineTo(p.x, p.y) }
    sg.fill(); sg.globalAlpha = 1
    for (const f of flowers) {
      if (f.leaving && fadeOf(f) < 0.5) continue                                   // its shadow goes with it
      const H3 = { x: f.dx, y: f.dy, z: f.Z }
      const B = { x: f.bx, y: 0, z: f.bz }, Cc = { x: B.x + (H3.x - B.x) * 0.2, y: H3.y * 0.65, z: B.z + (H3.z - B.z) * 0.2 }
      sg.lineWidth = 1.6; sg.beginPath()
      for (let i = 0; i <= 10; i++) { const w = bez(B, Cc, H3, i / 10), p = shadowOf(w.x, w.y, w.z, d); i ? sg.lineTo(p.x, p.y) : sg.moveTo(p.x, p.y) }
      sg.stroke()
      const h = shadowOf(H3.x, H3.y, H3.z, d), r = 4.6 * HS * h.s
      if (f.sp.form === 'foxglove') { sg.lineWidth = 4 * h.s; sg.beginPath(); sg.moveTo(h.x, h.y); sg.lineTo(h.x, h.y + 24 * HS * h.s); sg.stroke() }
      else { sg.beginPath(); sg.arc(h.x, h.y, r, 0, 6.3); sg.fill() }
    }
    g.save(); g.globalAlpha = 0.34; g.drawImage(shd, 0, 0)                           // soft: the shadow once, and its edges a little fainter
    g.globalAlpha = 0.11; for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(shd, ox, oy)
    g.restore()
  }

  // the jug: stoneware, lit from the side the candle is on, and the fire a little from the left
  const PROFILES = {
    clay: [[0, 6.5], [0.06, 5.2], [0.22, 4.6], [0.38, 7], [0.55, 12.5], [0.7, 14.2], [0.85, 12.5], [0.96, 9], [1, 8.5]],
    crystal: [[0, 9.5], [0.06, 10], [0.16, 8.7], [0.32, 8.1], [0.52, 10.6], [0.72, 12], [0.86, 11.4], [0.93, 10.2], [1, 10.2]],      // a flared lip, a waist, a belly, a heavy foot
  }
  const PROFILE = PROFILES[VESSEL]
  const halfW = (t) => { for (let i = 1; i < PROFILE.length; i++) if (t <= PROFILE[i][0]) { const [t0, w0] = PROFILE[i - 1], [t1, w1] = PROFILE[i]; return w0 + (w1 - w0) * (t - t0) / (t1 - t0) } return PROFILE[PROFILE.length - 1][1] }
  const GLAZE = ['#2a1d10', '#5e4528', '#7e5d36', '#a8814f', '#d6b27a']              // shade to light
  function jugLight(u) {
    const nz = Math.sqrt(Math.max(0, 1 - u * u))
    return Math.min(1, Math.max(0, u * lv.x + nz * lv.z) * 0.95 + Math.max(0, -u * 0.8 + nz * 0.6) * 0.22)
  }
  function paintJug() {
    for (let y = 1; y <= VH; y++) {
      const t = y / VH, w = halfW(t), band = (t > 0.58 && t < 0.62) || (t > 0.8 && t < 0.83)
      for (let x = -Math.ceil(w); x <= Math.ceil(w); x++) {
        const u = x / w; if (Math.abs(u) > 1) continue
        const lit = jugLight(u)
        let s = 0.25 + 3.5 * lit + (Math.abs(u) > 0.9 ? -0.6 : 0)
        if (band) s -= 1.1; if (lit > 0.8 && t > 0.42 && t < 0.74) s += 0.7
        g.fillStyle = GLAZE[Math.max(0, Math.min(4, R(s)))]; g.fillRect(R(cx + x), mouthY + y, 1, 1)
      }
    }
  }
  function paintMouth(front) {                          // an ellipse: its dark inside and far rim go behind the stems, the near rim in front of them
    for (let j = -3; j <= 3; j++) for (let i = -8; i <= 8; i++) {
      const e = i * i / (6.8 * 6.8) + j * j / (3.2 * 3.2); if (e > 1) continue
      const rim = e > 0.5
      if (front ? !(rim && j >= 1) : (rim && j >= 1)) continue
      g.fillStyle = rim ? GLAZE[Math.max(1, Math.min(4, R(1 + 3 * jugLight(Math.max(-1, Math.min(1, i / 6.8))))))] : (j < 0 ? '#120a05' : '#1c120a')
      g.fillRect(cx + i, mouthY + j, 1, 1)
    }
  }

  // ── a flower, built of little cubes ─────────────────────────────────────────────────────────────────────────
  // The head is a few dozen cubes in its own frame (u right, v up, w out of its face), tipped up a little and turned to face outward
  // from the jug. Each cube takes the candle's light by how squarely it faces it, so as the table turns you see a daisy's edge and
  // its back, and the dark side of a thistle. The stem is a curve of single pixels with a lit side and a dark one.
  const VS = 2                                            // a cube is this many units across
  const MODELS = new Map()
  const TILT = { daisy: 0.65, ragwort: 0.5, trefoil: 0.35 }
  const rgbOf = (() => { const m = new Map(); return (h) => { let v = m.get(h); if (!v) { const s = h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h, n = parseInt(s.slice(1), 16); v = [n >> 16 & 255, n >> 8 & 255, n & 255]; m.set(h, v) } return v } })()
  const shade = (h, lit) => { const c = rgbOf(h); return `rgb(${Math.min(255, c[0] * (0.56 + 0.62 * lit) + 30 * lit) | 0},${Math.min(255, c[1] * (0.56 + 0.58 * lit) + 14 * lit) | 0},${Math.min(255, c[2] * (0.64 + 0.5 * lit)) | 0})` }
  function buildModel(sp) {
    const P = sp.palette, out = [], seen = new Set()
    const add = (i, j, k, c, nx, ny, nz) => {
      const key = i + ',' + j + ',' + k; if (seen.has(key)) return; seen.add(key)
      const n = Math.hypot(nx, ny, nz) || 1; out.push({ u: i * VS, v: j * VS, w: k * VS, c, nx: nx / n, ny: ny / n, nz: nz / n })
    }
    switch (sp.form) {
      case 'daisy':
        add(0, 0, 1, '#b99a2a', 0, 0, 1); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(i, j, 1, P[1], i * 0.3, j * 0.3, 1)
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) add(i, j, 0, P[0], i * 0.2, j * 0.2, 1)
        for (let n = 0; n < 16; n++) { const a = n / 16 * 6.283; for (const r of (n % 2 ? [3] : [2, 3])) { const i = R(Math.cos(a) * r), j = R(Math.sin(a) * r); add(i, j, 0, P[0], i * 0.25, j * 0.25, 1) } }
        break
      case 'ragwort':
        for (const [ci, cj] of [[-2, -1], [2, -1], [0, 0], [-1, 2], [2, 2]]) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = 0; k <= 1; k++) if (i * i + j * j + k * k <= 2) add(ci + i, cj + j, k, (!i && !j && k) ? P[1] : P[0], i, j, k + 0.3)
        break
      case 'trefoil':
        for (const [i, j] of [[-2, 0], [-1, 1], [0, 2], [2, 1], [0, 0], [1, -1], [-2, -1]]) { const k = (i + j) & 1; add(i, j, k, P[0], i, j, 1); add(i, j - 1, k, P[1], i, j - 1, 1) }
        break
      case 'harebell':
        for (const [bi, bj] of [[-3, 0], [0, 1], [3, -1]]) {
          for (let s = 0; s <= 3; s++) add(R(bi * s / 3), R(bj * s / 3) + (s ? 0 : 0), 0, P[2], 0, 1, 0)
          for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) if (Math.abs(i) + Math.abs(k) <= 1) add(bi + i, bj - 1, k, P[0], i, 0.5, k)
          for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { const d = i * i + k * k; if (d >= 2 && d <= 4) add(bi + i, bj - 2, k, P[0], i, 0.2, k); if (d >= 4 && d <= 5) add(bi + i, bj - 3, k, (!(i & 1) && !(k & 1)) ? P[0] : P[1], i, -0.3, k) }
        }
        break
      case 'scabious':
        for (let i = -3; i <= 3; i++) for (let j = -2; j <= 3; j++) for (let k = -3; k <= 3; k++) { const d = i * i + j * j + k * k; if (d >= 5 && d <= 10) add(i, j, k, ((i * 7 + j * 13 + k * 5) & 7) === 0 ? '#dcd2fa' : (j >= 0 ? P[0] : P[1]), i, j, k) }
        break
      case 'knapweed': case 'thistle': {
        const big = sp.form === 'thistle', rb = big ? 5 : 4, ht = big ? 4 : 3
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (i * i + j * j + k * k <= rb) add(i, j - 2, k, (big && ((i + j + k) & 3) === 0) ? '#8aa46a' : (big ? P[2] : P[3]), i, j, k)
        for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { const d = i * i + k * k; if (d > 5) continue; const h = ht - R(d / (big ? 1.6 : 2.2)); for (let jj = 0; jj <= h; jj++) add(i, jj, k, (jj === h && !big && !d) ? '#d9a5d0' : ((i + k + jj) & 1 ? P[0] : P[1]), i * 0.7, 1, k * 0.7) }
        break
      }
      case 'foxglove':
        add(0, 0, 0, P[1], 0, 1, 0)
        for (let n = 1; n <= 9; n++) {
          const a = n * 2.4, ci = R(Math.cos(a) * 1.3), ck = R(Math.sin(a) * 1.3), j = -n
          if (n < 3) { add(ci, j, ck, P[1], Math.cos(a), 0.5, Math.sin(a)); continue }
          add(ci, j, ck, P[0], Math.cos(a), 0.3, Math.sin(a)); add(ci, j - 1, ck, P[0], Math.cos(a), 0, Math.sin(a))
          add(R(ci + Math.cos(a)), j - 1, R(ck + Math.sin(a)), P[0], Math.cos(a), -0.2, Math.sin(a)); if (n >= 5) add(R(ci + Math.cos(a)), j - 2, R(ck + Math.sin(a)), P[1], Math.cos(a), -0.6, Math.sin(a))
        }
        break
      default: add(0, 0, 0, P[0], 0, 1, 0)
    }
    return out
  }
  function addHead(f, list) {
    let m = MODELS.get(f.sp.id); if (!m) MODELS.set(f.sp.id, m = buildModel(f.sp))
    const tl = TILT[f.sp.form] || 0, ct = Math.cos(tl), st = Math.sin(tl), ca = Math.cos(f.ang), sa = Math.sin(f.ang)
    const fy = -VH + FLAME, fl = 0.93 + 0.07 * flick
    for (const v of m) {
      const y1 = v.v * ct + v.w * st, z1 = -v.v * st + v.w * ct
      const X = f.dx + v.u * ca + z1 * sa, Y = f.dy + y1, Z = f.Z - v.u * sa + z1 * ca
      const ny1 = v.ny * ct + v.nz * st, nz1 = -v.ny * st + v.nz * ct, nx = v.nx * ca + nz1 * sa, nz = -v.nx * sa + nz1 * ca
      const lx = KX - X, ly = fy - Y, lz = KZ - Z, d = Math.hypot(lx, ly, lz) || 1
      const lit = Math.min(1, Math.max(0, ((nx * lx + ny1 * ly + nz * lz) / d + 0.35) / 1.35) * Math.max(0.4, Math.min(1, 1.35 - d / 120)) * fl * (0.3 + 0.7 * flameK) + (f.glow || 0) * 0.6)
      const q = proj(X, Y, Z)
      list.push({ z: q.zr, x: q.x, y: q.y, w: 2, h: 2, c: shade(v.c, lit), hl: lit > 0.55 ? shade(v.c, Math.min(1, lit + 0.3)) : null, a: f.leaving ? fadeOf(f) : f.over > PULL ? 0.45 : 1 })     // pulled far enough to come out, it goes faint: let go and it fades away
    }
  }
  function addStem(f, list, inside) {
    const P = f.sp.palette, H3 = { x: f.dx, y: f.dy, z: f.Z }, fa = f.leaving ? fadeOf(f) : 1
    const B = { x: f.bx, y: 0, z: f.bz }, Cc = { x: B.x + (H3.x - B.x) * 0.2, y: H3.y * 0.65, z: B.z + (H3.z - B.z) * 0.2 }
    const n = Math.max(6, R(Math.hypot(H3.x - B.x, H3.y, H3.z - B.z) * 0.8)), sgn = lv.x >= 0 ? 1 : -1
    const k = Math.max(0.3, Math.min(1, 1.25 - Math.hypot(KX - f.dx, KZ - f.Z) / 110)) * (0.93 + 0.07 * flick) * (0.3 + 0.7 * flameK) + (f.glow || 0) * 0.5
    const dark = shade(P[3], k * 0.6), lite = shade(P[2], k)
    for (let i = 0; i <= n; i++) {
      const w = bez(B, Cc, H3, i / n), q = proj(w.x, w.y, w.z)
      list.push({ z: q.zr - 0.01, x: q.x - sgn, y: q.y, w: 1, h: 1, c: dark, a: fa }, { z: q.zr, x: q.x, y: q.y, w: 1, h: 1, c: lite, a: fa })
      if (i === R(n * 0.32) || i === R(n * 0.55)) {
        const ph = f.phase + (i < n / 2 ? 0 : 2.6)
        for (let m = 1; m <= 3; m++) { const lq = proj(w.x + Math.cos(ph) * m * 2.3, w.y + m * 0.9 - m * m * 0.35, w.z + Math.sin(ph) * m * 2.3); list.push({ z: lq.zr, x: lq.x, y: lq.y, w: 2, h: 1, c: shade(m === 3 ? P[3] : P[2], k * 0.9), a: fa }) }
      }
    }
    if (inside) for (let i = 0; i <= 10; i++) {                                     // in the glass, the stem carries on down to the bottom
      const t = i / 10, q = proj(f.bx * (2.4 - 1.4 * t), -VH + 7 + (VH - 7) * t, f.bz * (2.4 - 1.4 * t))
      inside.push({ z: q.zr, x: q.x, y: q.y, w: 1, h: 1, c: shade(P[2], 0.5), a: fa }, { z: q.zr - 0.01, x: q.x - sgn, y: q.y, w: 1, h: 1, c: shade(P[3], 0.3), a: fa })
    }
  }
  const zs = (a, b) => a.z - b.z
  function drawList(list, cb, flame) {
    list.sort(zs)
    for (const it of list) {
      if (it.candle) { paintCandle(cb, flame); continue }
      const x = R(it.x) - (it.w >> 1), y = R(it.y) - (it.h >> 1)
      if (it.a < 1) g.globalAlpha = it.a
      g.fillStyle = it.c; g.fillRect(x, y, it.w, it.h)
      if (it.hl) { g.fillStyle = it.hl; g.fillRect(x, y, 1, 1) }
      if (it.a < 1) g.globalAlpha = 1
    }
  }

  // ── the crystal vase: cut glass, half full of water ─────────────────────────────────────────────────────────
  // Seen through, not painted over: a faint body behind the stems, the stems, then the front of the glass over them, so the
  // stems show through it, greener where they are under the water. Ten cut faces run around it; they stay where they are as the
  // table turns, so the glints slide from one to the next.
  const WL = 0.2, NF = 10
  const ER = () => pitch                                                             // a circle on the table is an ellipse exactly this flat: the same as everything else is projected (rim, foot, water)
  const SAMP = 150
  // The wall of the glass is a cylinder, so at a column x its near side runs from the front of the rim (below the rim's centre) down to the
  // front of the foot, and its far side from the back of the rim (above it) down to the back of the foot. Both are walked in steps of
  // height, one pixel column at a time; the inside of the far wall is seen through the open top, and the near wall only begins where
  // the rim does. fn(x, t, u, row, rows, tPrev) paints a run of rows.
  function eachWall(front, fn) {
    const er = ER()
    for (let x = -14; x <= 14; x++) {
      let lastRow = null, tp = 0
      for (let i = 0; i <= SAMP; i++) {
        const t = i / SAMP, w = halfW(t); if (Math.abs(x) > w) { lastRow = null; continue }
        const u = x / w, row = R(t * VH + (front ? 1 : -1) * er * w * Math.sqrt(1 - u * u))
        if (lastRow === null) { fn(x, t, u, row, 1, t); lastRow = row; tp = t; continue }
        if (row > lastRow) { fn(x, t, u, lastRow + 1, row - lastRow, tp); lastRow = row; tp = t }
      }
    }
  }
  function glassRim(front, mr) {
    const er = ER(), seen = new Set()
    for (const [r, aF, aB] of [[mr, 0.85, 0.35], [mr - 1.3, 0.34, 0.16]]) {              // the lip, and its inner edge: that is what makes it read as open
      for (let i = 0; i < 160; i++) {
        const a = i / 160 * 6.283, s = Math.sin(a); if ((s > 0) !== front) continue
        const x = R(cx + Math.cos(a) * r), y = R(mouthY + s * r * er), key = x * 4096 + y; if (seen.has(key)) continue; seen.add(key)
        g.fillStyle = front ? `rgba(238,251,255,${aF})` : `rgba(200,230,240,${aB})`; g.fillRect(x, y, 1, 1)
      }
    }
  }
  function glassBack() {
    const er = ER(), wb = halfW(1)
    const top = {}, bot = {}                                                        // the water's volume: from the back edge of its surface to the front of the foot
    eachWall(false, (x, t, u, row, n) => { g.fillStyle = t > WL ? 'rgba(66,128,126,.28)' : 'rgba(150,190,200,.09)'; g.fillRect(cx + x, mouthY + row, 1, n); if (t >= WL && top[x] === undefined) top[x] = row })     // the inside of the far wall, seen through the open top
    eachWall(true, (x, t, u, row, n) => { bot[x] = row + n - 1 })
    g.fillStyle = 'rgba(54,118,116,.2)'; for (const x in top) if (bot[x] > top[x]) g.fillRect(cx + Number(x), mouthY + top[x], 1, bot[x] - top[x])
    const wy = mouthY + R(WL * VH), ww = halfW(WL); g.fillStyle = 'rgba(150,215,210,.2)'                                   // the water's surface: a disc, seen at the same slant
    for (let j = -R(ww * er) - 1; j <= R(ww * er) + 1; j++) for (let i = -R(ww); i <= R(ww); i++) if ((i / ww) ** 2 + (j / Math.max(0.01, ww * er)) ** 2 <= 1) g.fillRect(cx + i, wy + j, 1, 1)
    g.fillStyle = 'rgba(200,230,240,.3)'                                            // the far side of the foot, seen through
    for (let x = -Math.ceil(wb); x <= Math.ceil(wb); x++) { const ub = Math.min(1, Math.abs(x) / wb); g.fillRect(cx + x, R(mouthY + VH - wb * er * Math.sqrt(1 - ub * ub)), 1, 1) }
    glassRim(false, halfW(0) + 0.3)
  }
  function glassFront() {
    const NA = 6.2832 / NF
    eachWall(true, (x, t, u, row, n, tp) => {
      const e = Math.abs(u), ph = (Math.asin(Math.max(-1, Math.min(1, u))) - yaw) / NA, fid = Math.floor(ph), fr = ph - fid
      const ac = (fid + 0.5) * NA + yaw, fl = Math.max(0, Math.sin(ac) * lv.x + Math.cos(ac) * lv.z) * (0.15 + 0.85 * Math.min(1, flameK))
      const ring = (t > 0.46 && t < 0.48) || (t > 0.63 && t < 0.64), foot = t > 0.9, wl = tp < WL && t >= WL, lip = t >= 1 - 1.5 / SAMP
      g.fillStyle = `rgba(205,232,240,${(0.05 + 0.5 * e * e * e + fl * 0.16 + (foot ? 0.2 : 0)).toFixed(3)})`; g.fillRect(cx + x, mouthY + row, 1, n)
      if (fl > 0.25) { g.fillStyle = `rgba(255,222,165,${(0.14 * fl).toFixed(3)})`; g.fillRect(cx + x, mouthY + row, 1, n) }
      else if (fl < 0.05) { g.fillStyle = 'rgba(8,16,24,.14)'; g.fillRect(cx + x, mouthY + row, 1, n) }
      if (fr < 0.1) { g.fillStyle = `rgba(255,255,255,${(0.3 + 0.25 * fl).toFixed(3)})`; g.fillRect(cx + x, mouthY + row, 1, n) }
      if (ring) { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(cx + x, mouthY + row, 1, n) }
      if (wl) { g.fillStyle = 'rgba(232,250,255,.55)'; g.fillRect(cx + x, mouthY + row, 1, 1) }                            // the water line: an arc, as it is
      if (lip) { g.fillStyle = 'rgba(238,251,255,.7)'; g.fillRect(cx + x, mouthY + row + n - 1, 1, 1) }                   // the near edge of the foot, round like the rim
    })
    const us = Math.max(-0.8, Math.min(0.8, lv.x * 0.85)), sp = (0.7 + 0.3 * (0.5 + 0.5 * flick)) * flameK, er = ER(), k = Math.sqrt(1 - us * us)    // where the flame is mirrored in the glass: along the wall, so it curves with it
    for (let y = R(VH * 0.12); y <= R(VH * 0.78); y++) { const t = y / VH, w = halfW(t), xx = R(cx + us * w), yy = mouthY + R(y + er * w * k); g.fillStyle = `rgba(255,248,232,${(0.6 * sp).toFixed(3)})`; g.fillRect(xx, yy, 1, 1); g.fillStyle = `rgba(255,240,210,${(0.22 * sp).toFixed(3)})`; g.fillRect(xx + (us > 0 ? -1 : 1), yy, 1, 1) }
  }
  // the candle: a short fat stub in a brass dish, with a flame you can read from across the room. flameK is how strongly it burns:
  // 1 is full, lower is guttering (shorter, leaning, dimmer), 0 is out.
  let flameK = 1
  function paintCandle(b, flame) {
    const r = Math.max(1, b.s), bx = R(b.x), by = R(b.y)
    const blk = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
    for (let j = -2; j <= 2; j++) for (let i = -8; i <= 8; i++) if ((i / 8) ** 2 + (j / 2.3) ** 2 <= 1) blk(bx + i, by + j, 1, 1, j < 0 ? '#d2a64a' : j === 0 ? '#a8832f' : '#6e5220')        // the dish
    blk(bx - 7, by + 3, 15, 1, 'rgba(0,0,0,.35)')
    blk(bx - 11, by - 2, 3, 1, '#c99a3e'); blk(bx - 12, by - 1, 1, 2, '#c99a3e'); blk(bx - 11, by + 1, 3, 1, '#8a6a2a'); blk(bx - 9, by - 1, 1, 2, '#8a6a2a')     // its ring handle
    blk(bx - 4, by - 5, 9, 4, '#b68a35'); blk(bx - 4, by - 5, 2, 4, '#e3bd62'); blk(bx + 3, by - 5, 2, 4, '#7a5a22'); blk(bx - 4, by - 5, 9, 1, '#e8c76e')        // the cup
    const top = by - 5 - 7                                                                                                                                   // the stub
    blk(bx - 3, top, 7, 7, '#e6dcba'); blk(bx - 3, top, 2, 7, '#f6efd2'); blk(bx + 2, top, 2, 7, '#b9ad85'); blk(bx - 2, top, 5, 1, '#fff6dc'); blk(bx + 1, top + 1, 1, 3, '#e6dcba')
    const wick = top - 1; blk(bx, wick, 1, 1, '#2a1a0c')
    if (flameK <= 0.02) { if (cand.ember > 0) { g.fillStyle = `rgba(255,${R(90 + 80 * cand.ember)},40,${cand.ember.toFixed(2)})`; g.fillRect(bx, wick, 1, 1); g.fillStyle = `rgba(255,150,60,${(cand.ember * 0.4).toFixed(2)})`; g.fillRect(bx - 1, wick, 3, 1) } return }
    const nw = performance.now(), st = Math.min(1, cand.sm * 5), dn = Math.sin(nw * 0.047) * 0.55 + Math.sin(nw * 0.083 + 1.7) * 0.45 + Math.sin(nw * 0.021 + 0.6) * 0.5          // how hard it is being blown, and its dance
    const H = Math.max(3, R(11 * r * flameK * (1 - 0.22 * st * (0.5 + 0.5 * Math.sin(nw * 0.061 + 2.1))))), lean = (flick * 0.9 * flameK - cand.sm * 4.5 + dn * st * 3.4 + (1 - flameK) * 1.8 * (Math.sin(nw * 0.02) * 0.5 + 0.5)), W = [3, 5, 5, 5, 4, 4, 3, 2, 1]
    for (let i = 0; i < H; i++) {
      const f = i / H, w = W[Math.min(8, Math.floor(f * 9))], x = bx + R(lean * f * f * 2), y = wick - 1 - i
      blk(x - (w >> 1), y, w, 1, '#f08a2a')
      if (w >= 3 && f < 0.9) blk(x - ((w - 2) >> 1), y, w - 2, 1, '#ffd36a')
      if (f < 0.65) blk(x - (w >= 5 ? 0 : 0), y, 1, 1, '#fff7dc')
      if (f < 0.4 && w >= 5) blk(x - 1, y, 3, 1, '#fff1c0')
    }
    blk(bx, wick - 1, 1, 1, '#7a93ff')
  }
  // ── the candle, as the way of saying "I'm done" ─────────────────────────────────────────────────────────────
  // Breath (the microphone) or a finger held by the flame blows on it. A light breath makes it gutter and it recovers; a firm one,
  // held a moment, puts it out. Then smoke leaves the wick and travels over the flowers in the order Fergus will read them, and
  // each one brightens as it passes.
  const breath = createBreath()
  const DEBUG = new URLSearchParams(location.search).get('breathdebug') === '1'
  const cand = { state: 'lit', listening: false, until: 0, acc: 0, sm: 0, gust: 0, ember: 0 }
  let mode = null; try { mode = localStorage.getItem('vase_breath') } catch (_) {}                // 'mic' | 'finger'
  let smoke = null, hint = null, ask = null
  let candleBox = { x0: 0, y0: 0, x1: 0, y1: 0, fx: 0, fy: 0 }
  const say = (text, ms = 3200) => { hint = { text, t0: performance.now(), ms } }

  function readingOrder() {                                                         // the most-stemmed kind first; then the tallest; then the nearest the middle
    const by = {}; for (const f of flowers) (by[f.sp.id] = by[f.sp.id] || []).push(f)
    const kinds = Object.keys(by).map(id => ({ id, n: by[id].length, h: Math.max(...by[id].map(f => f.Y)), c: Math.min(...by[id].map(f => Math.hypot(f.X, f.Z))) }))
    kinds.sort((a, b) => b.n - a.n || b.h - a.h || a.c - b.c)
    return kinds.flatMap(k => by[k.id].slice().sort((a, b) => b.Y - a.Y))
  }
  function crSpline(P, per = 7) {                                                   // Catmull-Rom through the points
    const out = []
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t, q = (u0, u1, u2, u3) => 0.5 * (2 * u1 + (-u0 + u2) * t + (2 * u0 - 5 * u1 + 4 * u2 - u3) * t2 + (-u0 + 3 * u1 - 3 * u2 + u3) * t3)
        out.push({ x: q(a.x, b.x, c.x, d.x), y: q(a.y, b.y, c.y, d.y), z: q(a.z, b.z, c.z, d.z), seg: i })
      }
    }
    out.push({ ...P[P.length - 1], seg: P.length - 1 }); return out
  }
  function startSmoke() {
    const order = readingOrder(), P = [{ x: KX, y: -VH + 18, z: KZ }, { x: KX - 9, y: -VH + 34, z: KZ - 4 }, { x: 10, y: 16, z: 14 }], visit = []
    const via = order.length > 3 ? [order[0], order[order.length >> 1], order[order.length - 1]] : order         // it only drifts past a few of them
    via.forEach((f, i) => {
      const s = i % 2 ? 1 : -1, base = P.length
      P.push({ x: f.dx - 8 * s, y: f.dy - 3, z: f.Z + 3 }, { x: f.dx, y: f.dy + 5, z: f.Z + 2 * s }, { x: f.dx + 8 * s, y: f.dy - 1, z: f.Z - 3 })
      visit.push({ f, seg: base + 1, done: false })
    })
    const pts = crSpline(P); let L = 0; const cum = [0]
    for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z); cum.push(L) }
    visit.forEach(v => { v.d = cum[pts.findIndex(p => p.seg >= v.seg)] })
    smoke = { pts, cum, L, d: 0, speed: Math.max(22, L / 10), parts: [], visit, order, finished: false }
  }
  // ── smoke ───────────────────────────────────────────────────────────────────────────────────────────────────────
  // Soft puffs, not pixels: each is a blurred sprite, born tight and a little warm, spreading and softening as it ages, carried on a slow
  // swirling flow with a curl of its own, so a thread from the wick coils and a stream over the flowers loosens into haze. They live in the
  // world, so they stay put as the table turns; they are drawn at full resolution over the painted picture.
  const puffs = []
  const SPRITE = (rgb, soft) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32), q = (a) => `rgba(${rgb},${a})`
    for (let i = 0; i <= 12; i++) { const o = i / 12, c = soft ? 2.2 : 3; gr.addColorStop(o, q(i === 12 ? 0 : Math.exp(-(o * c) * (o * c)).toFixed(3))) }; x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c }
  const SPR = { tight: SPRITE('214,210,224', false), warm: SPRITE('255,224,186', false), soft: SPRITE('196,196,212', true) }
  const WICK = () => ({ x: KX, y: -VH + FLAME - 3, z: KZ })
  function emit(x, y, z, o = {}) {
    if (puffs.length > 460) return
    const sw = o.swirl ?? 1
    puffs.push({ x: x * C + z * SN, y, z: -x * SN + z * C, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, born: performance.now(), life: o.life || 4000, s0: o.s0 || 2, s1: o.s1 || 11, a0: o.a0 || 0.14, rise: o.rise ?? 9,
      ph: Math.random() * 6.28, sa: Math.random() * 6.28, sw: (Math.random() < 0.5 ? -1 : 1) * (0.002 + Math.random() * 0.003) * sw, sr: (3 + Math.random() * 5) * sw, warm: o.warm || 0 })
  }
  function emitWisp(t, dt, rate, a0) {                                              // a thin thread from the wick: tight, quick to curl
    let n = rate * dt / 16.7; while (n > 0) { if (Math.random() < Math.min(1, n)) { const w = WICK(); emit(w.x + (Math.random() - 0.5), w.y, w.z + (Math.random() - 0.5), { life: 3600 + Math.random() * 1800, s0: 1.2, s1: 7 + Math.random() * 3, a0, rise: 11, warm: 0.5, swirl: 1.4 }) } n -= 1 }
  }
  function updatePuffs(dt, t) {
    const d = dt / 1000
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i], age = t - p.born, k = age / p.life
      if (k >= 1) { puffs.splice(i, 1); continue }
      const fx = Math.sin(p.y * 0.11 + t * 0.0009 + p.ph) * 9 + Math.cos(p.z * 0.09 - t * 0.0007) * 5
      const fz = Math.cos(p.x * 0.1 + t * 0.0008 + p.ph * 1.3) * 9 + Math.sin(p.y * 0.08 + t * 0.0006) * 5
      const fy = p.rise * (0.8 + 0.4 * Math.sin(p.x * 0.07 + p.z * 0.06 + t * 0.0006)) * (1 - 0.5 * k)
      p.sa += p.sw * dt; const cr = p.sr * Math.min(1, k * 3) * (1 - 0.6 * k)           // its own curl, opening out as it rises
      const m = Math.min(1, dt * 0.003)
      p.vx += (fx * 0.55 + Math.cos(p.sa) * cr - p.vx) * m; p.vz += (fz * 0.55 + Math.sin(p.sa) * cr - p.vz) * m; p.vy += (fy - p.vy) * m
      p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d
    }
  }
  function drawPuffs(t) {
    if (!puffs.length) return
    const sc = cv.width / LW
    ctx.save(); ctx.imageSmoothingEnabled = true
    for (const p of puffs) {
      const k = (t - p.born) / p.life, q = projT(p.x, p.y, p.z)
      if (q.x < -40 || q.x > LW + 40 || q.y < -40 || q.y > LH + 40) continue
      const r = (p.s0 + (p.s1 - p.s0) * Math.sqrt(k)) * sc * q.s, a = p.a0 * (k < 0.1 ? k / 0.1 : 1) * Math.pow(1 - k, 1.4), m = Math.min(1, Math.max(0, (k - 0.15) / 0.5))
      const tight = (p.warm > 0.01 && k < 0.18) ? SPR.warm : SPR.tight
      if (m < 1) { ctx.globalAlpha = a * (1 - m); ctx.drawImage(tight, q.x * sc - r, q.y * sc - r, 2 * r, 2 * r) }
      if (m > 0) { ctx.globalAlpha = a * m; ctx.drawImage(SPR.soft, q.x * sc - r * 1.25, q.y * sc - r * 1.25, 2.5 * r, 2.5 * r) }                // older: bigger, softer: the blur grows
    }
    ctx.restore()
  }
  const pathAt = (d) => {
    const { pts, cum } = smoke; let lo = 0, hi = cum.length - 1
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m }
    const t = cum[hi] > cum[lo] ? (d - cum[lo]) / (cum[hi] - cum[lo]) : 0, a = pts[lo], b = pts[hi]
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }
  }
  // ── ribbons ─────────────────────────────────────────────────────────────────────────────────────────────────────
  // The thread of smoke from a wick, and the stream laid over the flowers, are ribbons: a row of points left behind a moving source, each
  // one carried up and sideways on a wave that grows with its age (straight at the wick, then a slow S, then folding over and tangling),
  // all sharing the same phases so that neighbours move together and the line twines instead of scattering. The ribbon between the points
  // is wide where it faces you and thin where it turns edge-on (it twists as it goes), with a pale sheet between bright edges, which
  // is how smoke looks lit from one side.
  const mkStream = (o) => ({ pts: [], acc: 0, n: 0, ph: [0, 1, 2, 3, 4].map(() => Math.random() * 6.28), ...o })
  const STR = {
    wisp: mkStream({ rise: 8, amp: 9, hw: 1.3, life: 9000, gap: 38, wx: 1.2 }),
    gutter: mkStream({ rise: 10, amp: 7, hw: 0.9, life: 3400, gap: 45, wx: -1.6 }),
    read: mkStream({ rise: 8.5, amp: 12, hw: 3.2, life: 3600, gap: 40, wx: 3 }),
  }
  function feed(st, dt, x, y, z, a) {                                                 // points are born at the source, as the time passes
    st.acc = Math.min(st.acc + dt, st.gap * 4); const now = performance.now()
    while (st.acc >= st.gap) { st.acc -= st.gap; st.pts.push({ x0: x * C + z * SN, y0: y, z0: -x * SN + z * C, born: now - st.acc, a, tw: st.n++ * 0.2 + st.ph[0] }) }
  }
  function streamPos(st, p, age, t) {
    const a = age / 1000, k = Math.min(1, age / st.life), A = st.amp * Math.pow(k, 0.8), T = st.amp * 0.8 * k * k * k, h = st.ph, d = t * 0.00035          // d: a slow dance in the whole
    return { x: p.x0 + A * Math.sin(a * 1.35 + h[0] + d) + T * Math.sin(a * 3.1 + h[1] - d * 2) + st.wx * a, z: p.z0 + A * 0.8 * Math.cos(a * 1.2 + h[2] + d) + T * Math.cos(a * 2.7 + h[3]), y: p.y0 + st.rise * a * (1 + 0.25 * k) + 0.12 * T * Math.sin(a * 2.2 + h[4]) }          // always up: the wobble is too small to overcome the rise
  }
  function drawStreams(t) {                                                         // (ribbons: lit from one side, cooling and fading as they rise)
    const sc = cv.width / LW
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    for (const key in STR) {
      const st = STR[key]; while (st.pts.length && t - st.pts[0].born > st.life) st.pts.shift()
      const n = st.pts.length; if (n < 3) continue
      const X = new Array(n), Y = new Array(n), F = new Array(n), HW = new Array(n), K = new Array(n), NX = new Array(n), NY = new Array(n)
      for (let i = 0; i < n; i++) {
        const p = st.pts[i], age = Math.max(0, t - p.born), k = age / st.life, w = streamPos(st, p, age, t), q = projT(w.x, w.y, w.z)
        X[i] = q.x * sc; Y[i] = q.y * sc; K[i] = k
        F[i] = p.a * (k < 0.1 ? k / 0.1 : 1) * Math.pow(Math.max(0, 1 - k), 2.5)
        HW[i] = st.hw * sc * q.s * (0.18 + 0.82 * Math.abs(Math.sin(p.tw + age * 0.0009))) * (1 + 1.0 * k) * (1 - 0.9 * Math.min(1, Math.max(0, (k - 0.45) / 0.55)) ** 2)          // and thins to a point at its tail
      }
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), tx = X[b] - X[a], ty = Y[b] - Y[a], l = Math.hypot(tx, ty) || 1; NX[i] = -ty / l; NY[i] = tx / l }
      const mixc = (k, a, b) => Math.round(a + (b - a) * Math.min(1, k * 1.4))
      for (let i = 0; i < n - 1; i += 3) {
        const j = Math.min(n - 1, i + 3), m = (i + j) >> 1, a = (F[i] + F[j]) / 2; if (a < 0.008) continue
        const k = (K[i] + K[j]) / 2, r = mixc(k, 250, 150), gg = mixc(k, 238, 162), b = mixc(k, 224, 186)             // warm where it is young, cool and grey as it climbs
        ctx.strokeStyle = `rgba(${r - 40},${gg - 40},${b - 20},${(a * 0.08).toFixed(3)})`; ctx.lineWidth = (HW[i] * 2 + 3 * sc) * (1 + 2 * k)                // the haze about it
        ctx.beginPath(); for (let q = i; q <= j; q++) q === i ? ctx.moveTo(X[q], Y[q]) : ctx.lineTo(X[q], Y[q]); ctx.stroke()
        const lx = X[m] + NX[m] * HW[m], ly = Y[m] + NY[m] * HW[m], rx = X[m] - NX[m] * HW[m], ry = Y[m] - NY[m] * HW[m]
        const gr = ctx.createLinearGradient(lx, ly, rx, ry)                                                          // across the ribbon: bright on the lit edge, thin and dark in the middle, faint on the far edge
        gr.addColorStop(0, `rgba(${r},${gg},${b},${(a * 0.5).toFixed(3)})`); gr.addColorStop(0.45, `rgba(${r - 60},${gg - 56},${b - 40},${(a * 0.1).toFixed(3)})`); gr.addColorStop(1, `rgba(${r - 30},${gg - 30},${b - 20},${(a * 0.2).toFixed(3)})`)
        ctx.fillStyle = gr; ctx.beginPath()
        for (let q = i; q <= j; q++) ctx.lineTo(X[q] + NX[q] * HW[q], Y[q] + NY[q] * HW[q])
        for (let q = j; q >= i; q--) ctx.lineTo(X[q] - NX[q] * HW[q], Y[q] - NY[q] * HW[q])
        ctx.fill()
        ctx.lineWidth = Math.max(1, dpr * (1.1 - 0.6 * k))
        for (const [sd, al] of [[1, 0.5], [-1, 0.18]]) { ctx.strokeStyle = `rgba(${r},${gg},${b},${(a * al * Math.pow(Math.max(0, 1 - k), 1.6)).toFixed(3)})`; ctx.beginPath(); for (let q = i; q <= j; q++) { const x = X[q] + sd * NX[q] * HW[q], y = Y[q] + sd * NY[q] * HW[q]; q === i ? ctx.moveTo(x, y) : ctx.lineTo(x, y) } ctx.stroke() }
      }
    }
    ctx.restore()
  }
  function blowOut() {
    if (cand.state !== 'lit') return
    cand.state = 'out'; cand.listening = false; cand.ember = 1; breath.stop(); hint = null
    startSmoke(); smoke.t0 = cand.outAt = performance.now(); cand.wisp = performance.now() + 9000
    const w = WICK(); for (let i = 0; i < 8; i++) emit(w.x + (Math.random() - 0.5) * 2, w.y + Math.random() * 3, w.z, { vx: (Math.random() - 0.3) * 14, vy: 6 + Math.random() * 10, vz: (Math.random() - 0.5) * 8, life: 2000 + Math.random() * 1200, s0: 2, s1: 9 + Math.random() * 5, a0: 0.15, warm: 1, swirl: 1.2 })
  }
  function relight() { cand.state = 'lit'; cand.acc = 0; cand.sm = 0; cand.gust = 0; cand.wisp = 0; smoke = null; hint = null; listen() }
  function updateCandle(dt, t) {
    if (cand.listening) { if (t > cand.until) { cand.listening = false; breath.stop() } }
    let s = cand.listening ? breath.read() : 0
    if (Math.abs(yawVel) > 0.00012 || t - lastChime < 500) s = 0                       // the phone's own sounds are not a breath
    if (drag?.kind === 'candle' && drag.hold) s = Math.max(s, Math.min(1, 0.1 + (t - drag.t0 - 250) / 1100))      // a finger held by the flame: a breath that starts soft and grows
    cand.gust *= Math.pow(0.985, dt / 16.7); s = Math.max(s, cand.gust)
    if (cand.state === 'lit') {
      cand.sm += (s - cand.sm) * Math.min(1, dt * (s > cand.sm ? 0.03 : 0.012))                 // quick to feel a puff, slow to let go of it
      if (s > 0.6) cand.acc += (s - 0.6) / 0.4 * dt / 450; else if (s < 0.45) cand.acc = Math.max(0, cand.acc - dt / 1200)           // going out takes a firm breath, held
      const gu = Math.min(1, Math.max(0, (cand.sm - 0.02) / 0.25)), target = Math.max(0.1, 1 - 0.8 * gu * gu * (3 - 2 * gu) - 0.25 * cand.acc)      // the slightest puff makes it gutter
      flameK += (target - flameK) * Math.min(1, dt * (target < flameK ? 0.03 : 0.008))              // it dips fast and struggles back slowly
      if (cand.acc >= 1) blowOut()
      { const w = WICK(); if (flameK < 0.8) feed(STR.gutter, dt, w.x, w.y + 4, w.z, (1 - flameK) * 0.8); else STR.gutter.acc = 0 }        // a guttering flame smokes a little
    } else flameK = Math.max(0, flameK - dt / 250)
    cand.ember = Math.max(0, cand.ember - dt / 2200)
    for (const f of flowers) f.glow = (f.glow || 0) * Math.pow(0.985, dt / 16.7)
    if (smoke) {
      if (!smoke.finished) {
        smoke.d = Math.min(smoke.L, smoke.d + smoke.speed * dt / 1000)
        // (the smoke touches no flower and rings no chord: it only drifts across)
                { const w = pathAt(smoke.d); smoke.ymax = Math.max(smoke.ymax ?? -1e9, w.y); feed(STR.read, dt, w.x, smoke.ymax, w.z, 1); if (Math.random() < dt / 16.7 * 0.12) emit(w.x, smoke.ymax, w.z, { life: 3400, s0: 3, s1: 9, a0: 0.05, rise: 3, swirl: 0.6 }) }      // a ribbon laid behind the head of the smoke as it goes, with a little haze
        if (smoke.d >= smoke.L) { smoke.finished = true; smoke.doneAt = t }
            }
      if (!smoke.announced && t - smoke.t0 > 2600) { smoke.announced = true; if (!reading) say('Tap the candle to light it again.', 4500); onSmokeDone?.(smoke.order.map(f => f.sp.id)) }      // not waited for: the smoke is only for looking at
    }
    updatePuffs(dt, t)
  }
  function drawSmoke(t) {
    return
    for (const p of smoke.parts) {
      const age = t - p.born, k = age / p.life, w = pathAt(Math.max(0, p.d))
      const q = proj(w.x + Math.sin(age * 0.003 + p.ph) * (1 + 3 * k), w.y + age * 0.007, w.z + Math.cos(age * 0.0027 + p.ph) * (1 + 3 * k))
      g.fillStyle = `rgba(214,208,222,${(0.5 * (1 - k) * (k < 0.1 ? k * 10 : 1)).toFixed(3)})`
      const sz = k < 0.45 ? 2 : 1; g.fillRect(R(q.x), R(q.y), sz, sz)
    }
  }
  function askCard() {                                                                // once, in the story's voice: may the vase listen for a breath?
    return new Promise(res => {
      const d = document.createElement('div'); d.className = 'vt-ask'
      d.innerHTML = '<p>The candle will go out if you blow on it.</p><p class="s">Your phone can feel your breath through its microphone. Nothing is recorded or kept. Or you can hold a finger by the flame instead.</p><div><button data-m="mic">Use my breath</button><button data-m="finger">Use my finger</button></div>'
      d.addEventListener('pointerdown', e => e.stopPropagation()); d.addEventListener('click', e => { const m = e.target?.dataset?.m; if (!m) return; d.remove(); ask = null; res(m) })
      root.appendChild(d); ask = d
    })
  }
  async function listen() {                                                         // the candle is always listening, once the vase is open
    if (closed || cand.state !== 'lit' || cand.listening) return
    const r = await breath.start()                                                 // (the browser asks the person's leave, once, by itself)
    if (closed) { breath.stop(); return }
    if (r === 'ok') { cand.listening = true; cand.until = Infinity; say('Blow on the candle when you are ready.', 5000) }
    else say('Hold a finger by the flame, and blow.', 4500)                       // no microphone: a finger held by the flame, or swiped through it, still does it
  }
  async function candleTap() {
    if (cand.state === 'out') { if (performance.now() - (cand.outAt || 0) > 2600) relight(); return }
    if (!cand.listening) listen()                                                  // (a tap still wakes it, if it somehow is not)
  }

  function paintLight(flame) {                          // the candle's glow, a pool of it on the table, and the fire's glow at the left
    const fl = (0.9 + flick * 0.1) * flameK
    g.globalCompositeOperation = 'lighter'
    let r = g.createRadialGradient(0, LH * 0.62, 4, 0, LH * 0.62, LH * 0.62); r.addColorStop(0, `rgba(255,150,60,${0.1 * fl})`); r.addColorStop(1, 'rgba(255,120,40,0)')
    g.fillStyle = r; g.fillRect(0, 0, LW, LH)
    r = g.createRadialGradient(flame.x, flame.y, 1, flame.x, flame.y, 64); r.addColorStop(0, `rgba(255,205,120,${0.3 * fl})`); r.addColorStop(1, 'rgba(255,170,70,0)')
    g.fillStyle = r; g.fillRect(0, 0, LW, LH)
    g.save(); const tb = proj(KX, -VH, KZ); g.translate(tb.x, tb.y); g.scale(1, pitch)
    r = g.createRadialGradient(0, 0, 2, 0, 0, 70); r.addColorStop(0, `rgba(255,190,100,${0.22 * fl})`); r.addColorStop(1, 'rgba(255,170,70,0)')
    g.fillStyle = r; g.fillRect(-80, -80, 160, 160); g.restore()
    if (VESSEL === 'crystal') {                                                     // the glass gathers the flame and lays it on the table, away from the candle
      const d = lightDir(), cc = projT(d.x * 20, -VH, d.z * 20), sh = (0.7 + 0.3 * (0.5 + 0.5 * flick)) * flameK
      g.save(); g.translate(cc.x, cc.y); g.scale(1, pitch)
      r = g.createRadialGradient(0, 0, 0, 0, 0, 11); r.addColorStop(0, `rgba(255,236,190,${0.55 * sh})`); r.addColorStop(0.5, `rgba(255,200,120,${0.22 * sh})`); r.addColorStop(1, 'rgba(255,170,70,0)')
      g.fillStyle = r; g.fillRect(-12, -12, 24, 24); g.restore()
    }
    g.globalCompositeOperation = 'source-over'
  }
  function paintTray() {
    px(g, 0, trayY, LW, LH - trayY, '#1d130b'); px(g, 0, trayY, LW, 1, '#6b4a2c'); px(g, 0, trayY + 1, LW, 1, '#3c2a18')
    const sw = LW / FLOWERS.length
    FLOWERS.forEach((sp, i) => {
      const n = left[sp.id], x = (i + 0.5) * sw, dots = stock ? Math.min(4, stock[sp.id] || 0) : perKind
      if (stock && !stock[sp.id]) return                                            // (none of these brought in)
      g.globalAlpha = n > 0 ? 1 : 0.22
      paintHead(g, sp, x, trayY + 8 + (sp.iconY || 0), sp.iconScale || 0.72)
      g.globalAlpha = 1
      for (let k = 0; k < dots; k++) px(g, x - (dots * 3 - 2) / 2 + k * 3, trayY + 20, 2, 1, k < n ? sp.palette[0] : '#3a2a1a')
    })
  }

  // ── a frame ──────────────────────────────────────────────────────────────────────────────────────────
  // ── the sound of a heavy vase turned on a wooden table: low, gritty, in step with how fast it is turning ──────────
  let grind = null
  function grindStart() {
    try {
      const c = SoundBoard.ctx?.(scene); if (!c) return null
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let b = 0
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = 0.96 * b + 0.04 * w; d[i] = w * 0.5 + b * 3.2 }
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 0.8
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500
      const gain = c.createGain(); gain.gain.value = 0
      src.connect(bp); bp.connect(lp); lp.connect(gain); gain.connect(c.destination); src.start()
      return { c, src, bp, gain }
    } catch (_) { return null }
  }
  function grindTick(dt) {
    const sp = Math.abs(yawVel) * 1000                                                // radians a second
    if (!grind) { if (sp < 0.12) return; grind = grindStart(); if (!grind) { grind = false; return } }
    if (!grind) return
    const now = grind.c.currentTime, grit = 0.65 + 0.7 * Math.random()
    grind.gain.gain.setTargetAtTime(Math.min(0.1, sp * 0.055) * grit * (sp < 0.12 ? 0 : 1), now, 0.035)
    grind.bp.frequency.setTargetAtTime(260 + Math.min(900, sp * 380), now, 0.05)
  }
  function grindStop() { try { grind?.gain?.gain?.setTargetAtTime(0, grind.c.currentTime, 0.02); setTimeout(() => { try { grind?.src?.stop() } catch (_) {} grind = null }, 200) } catch (_) {} }
  // ── a flame struggling: a fluttering hiss with little crackles, louder the nearer it comes to going out, and a small puff at the end ──
  let gut = null
  function gutStart() {
    try {
      const c = SoundBoard.ctx?.(scene); if (!c) return null
      const len = c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.7; const gW = c.createGain(); gW.gain.value = 0          // the breathy flutter
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600; const gC = c.createGain(); gC.gain.value = 0                         // the crackles
      src.connect(bp); bp.connect(gW); gW.connect(c.destination); src.connect(hp); hp.connect(gC); gC.connect(c.destination); src.start()
      return { c, src, bp, gW, gC }
    } catch (_) { return null }
  }
  function gutTick(t) {
    let near = 0, puff = 0
    if (cand.state === 'lit' && flameK < 0.97) near = Math.min(1, 0.55 * (1 - flameK) / 0.9 + 0.45 * cand.acc)          // how close it is to going out
    else if (cand.state === 'out' && t - (cand.outAt || 0) < 180) puff = 1
    if (!near && !puff && !gut) return
    if (!gut) { gut = gutStart(); if (!gut) { gut = false; return } }
    if (!gut) return
    const now = gut.c.currentTime, fl = 0.55 + 0.45 * Math.sin(t * 0.021) * Math.sin(t * 0.0137 + 1)
    const w = puff ? 0.16 : near * near * 0.07 * (0.35 + 0.65 * Math.abs(fl)) + near * 0.006
    const c = puff ? 0.04 : (Math.random() < 0.18 + 0.5 * near ? Math.pow(Math.random(), 2) * near * 0.09 : 0)
    gut.gW.gain.setTargetAtTime(w, now, puff ? 0.01 : 0.03); gut.gC.gain.setTargetAtTime(c, now, 0.006)
    gut.bp.frequency.setTargetAtTime(700 + 900 * near + 500 * Math.random(), now, 0.04)
  }
  function gutStop() { try { gut?.gW?.gain?.setTargetAtTime(0, gut.c.currentTime, 0.02); gut?.gC?.gain?.setTargetAtTime(0, gut.c.currentTime, 0.02); setTimeout(() => { try { gut?.src?.stop() } catch (_) {} gut = null }, 200) } catch (_) {} }
  // ── the moth (moth.js): round the flame, and its shadow huge on the wall ──────────────────────────────────────
  // It brushes the flame now and then (a little gutter, never enough to put it out), and ticks against the wall or the table.
  const moth = createMoth({ WD, VH,
    brush: (k) => { if (cand.state === 'lit') cand.gust = Math.max(cand.gust, 0.1 * k) },
    tick: () => { try {
      const c = SoundBoard.ctx?.(scene); if (!c) return
      const n = Math.round(c.sampleRate * 0.012), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0)
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3)
      const src = c.createBufferSource(); src.buffer = b
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200 + Math.random() * 1500; bp.Q.value = 2
      const gn = c.createGain(); gn.gain.value = 0.035
      src.connect(bp); bp.connect(gn); gn.connect(c.destination); src.start()
    } catch (_) {} } })
  const mothLight = () => ({ x: KX0 + flick * 0.5, y: -VH + FLAME, z: KZ0 })          // the flame, in the table's frame (it does not turn)

  let last = performance.now(), closed = false, raf = 0
  function frame(t) {
    if (closed) return
    const dt = Math.min(64, t - last); last = t
    g.imageSmoothingEnabled = false
    flick = (Math.sin(t * 0.013) * 0.6 + Math.sin(t * 0.031) * 0.4) * (1 + 1.6 * Math.min(1, cand.sm * 5)) + Math.sin(t * 0.07) * 0.5 * Math.min(1, cand.sm * 5)          // it flickers harder when blown
    { const a = (yawTarget - yawBase) * 0.000064 - yawVel * 0.0125; yawVel += a * dt; yawBase += yawVel * dt; if (Math.abs(yawTarget - yawBase) < 0.0004 && Math.abs(yawVel) < 0.00002) { yawBase = yawTarget; yawVel = 0 } }      // it has weight: it takes up the turn slowly, carries on a little, and settles
    pitchBase += (pitchTarget - pitchBase) * Math.min(1, dt * 0.012); pitch = pitchBase
    yaw = yawBase                                                                    // the table comes to rest where it is left
    C = Math.cos(yaw); SN = Math.sin(yaw)
    KX = KX0 * C - KZ0 * SN; KZ = KX0 * SN + KZ0 * C                                 // the candle stays where it stands on the table; in the vase's frame it goes round the other way
    grindTick(dt); gutTick(t)
    { const xr = KX * C + KZ * SN, zr = -KX * SN + KZ * C, n = Math.hypot(xr, zr) || 1; lv = { x: xr / n, z: zr / n } }
    for (let i = flowers.length - 1; i >= 0; i--) if (flowers[i].leaving && performance.now() - flowers[i].leaving > 650) flowers.splice(i, 1)          // faded: gone
    for (const f of flowers) {                                                       // where each head is, now
      f.bob *= Math.pow(0.965, dt / 16.7)
      const lenK = Math.max(0.2, f.Y / 60), sp = f.sp
      f.agit = f.held ? 1 : f.agit * Math.pow(0.994, dt / 16.7); if (f.agit < 0.02) f.agit = 0      // they sway when disturbed, then settle and keep still
      let sway = f.held ? 0 : Math.sin(t * 0.0011 * (0.6 + sp.stiffness * 0.4) + f.phase) * (0.6 + sp.amplitude * 0.5) * lenK * f.agit
      sway += Math.sin(t * 0.022) * f.bob * 2.2 * lenK
      f.dx = f.X + sway; f.dy = f.Y + (f.held ? 1 : 0)
      if (Math.hypot(f.dx, f.Z) > 5) f.ang = Math.atan2(f.dx, f.Z); else f.ang = f.ang || 0
      const q = proj(f.dx, f.dy, f.Z); f.hx = q.x; f.hy = q.y; f.hs = q.s; f.zr = q.zr
    }
    updateCandle(dt, t)
    moth?.update(dt, t, mothLight(), flameK)
    if (drag?.kind === 'candle' && !drag.hold && t - drag.t0 > 250 && !drag.moved && cand.state === 'lit') drag.hold = true      // held by the flame: that is blowing, too
    const fp = proj(KX, -VH + FLAME, KZ), flame = { x: fp.x, y: fp.y }, cb = proj(KX, -VH, KZ)
    candleBox = { x0: cb.x - 16, x1: cb.x + 16, y0: flame.y - 14, y1: cb.y + 5, fx: flame.x, fy: flame.y }

    paintBackdrop()
    paintShadows()
    moth?.paintShadow(g, projT, mothLight(), flameK)
    g.globalCompositeOperation = 'multiply'                                          // the room is dark but for the candle
    const am = g.createRadialGradient(flame.x, flame.y, 2, flame.x, flame.y, 170)
    const mx = (a, b) => R(a + (b - a) * Math.min(1, flameK))                            // the room dims as the flame does
    am.addColorStop(0, `rgb(${mx(104, 255)},${mx(100, 238)},${mx(124, 205)})`); am.addColorStop(0.4, `rgb(${mx(78, 188)},${mx(74, 160)},${mx(98, 128)})`); am.addColorStop(1, `rgb(${mx(44, 64)},${mx(42, 56)},${mx(60, 76)})`)
    g.fillStyle = am; g.fillRect(0, 0, LW, LH); g.globalCompositeOperation = 'source-over'
    const crystal = VESSEL === 'crystal', list = [], inside = []
    for (const f of flowers) { addHead(f, list); addStem(f, list, crystal ? inside : null) }
    const candleFirst = cb.zr < 0
    if (candleFirst) paintCandle(cb, flame)
    if (crystal) { glassBack(); drawList(inside); glassFront() } else { paintJug(); paintMouth(false) }
    if (!candleFirst) list.push({ z: cb.zr, candle: true })
    moth?.addTo(list, projT, mothLight(), flameK)
    drawList(list, cb, flame)
    if (crystal) glassRim(true, halfW(0) + 0.3); else paintMouth(true)
    drawSmoke(t)
    if (drag?.kind === 'new') { const p = drag.p, x = Math.max(6, Math.min(LW - 6, p.x)), y = p.y - 12; line(g, x, y, x + 1, y + 13, drag.sp.palette[2]); paintHead(g, drag.sp, x, y, HS) }
    paintLight(flame)
    paintTray()
    for (let i = motes.length - 1; i >= 0; i--) { const m = motes[i]; m.x += m.vx * dt / 16.7; m.y += m.vy * dt / 16.7; m.life -= dt / 900; if (m.life <= 0) { motes.splice(i, 1); continue } g.globalAlpha = m.life; px(g, m.x, m.y, 1, 1, m.c); g.globalAlpha = 1 }

    ctx.imageSmoothingEnabled = false
    ctx.drawImage(lo, 0, 0, LW, LH, 0, 0, cv.width, cv.height)
    drawStreams(t)
    drawPuffs(t)
    const v = ctx.createRadialGradient(cv.width / 2, cv.height * 0.55, cv.height * 0.25, cv.width / 2, cv.height * 0.55, cv.height * 0.75)
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(6,4,3,.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, cv.width, cv.height)
    if (hint) {
      const age = t - hint.t0, a = (age < 200 ? age / 200 : age > hint.ms ? Math.max(0, 1 - (age - hint.ms) / 500) : 1)
      if (hint && age > hint.ms + 500) hint = null
      else if (a > 0) { const s = Math.min(W, H) * dpr; ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = '#efe6d2'; ctx.globalAlpha = a * 0.85; ctx.font = `${R(s * 0.04)}px ${FONTS.english}`; ctx.fillText(hint.text, cv.width / 2, cv.height * 0.2); ctx.restore() }
    }
    if (DEBUG) { const d = breath.debug; ctx.save(); ctx.fillStyle = '#9f9'; ctx.font = `${R(14 * dpr)}px monospace`; ctx.fillText(`rms ${d.rms.toFixed(3)} base ${d.base.toFixed(3)} x${d.ratio.toFixed(1)} flat ${d.flat.toFixed(2)} s ${d.s.toFixed(2)} acc ${cand.acc.toFixed(2)} fk ${flameK.toFixed(2)}`, 8 * dpr, 70 * dpr); ctx.restore() }
    if (cap) {                                                                         // a flower's name: Irish, and the English under it as the moon allows
      const age = t - cap.t0, a = age < 160 ? age / 160 : age > 2500 ? Math.max(0, 1 - (age - 2500) / 600) : 1
      if (a <= 0 && age > 2500) cap = null
      else {
        const s = Math.min(W, H) * dpr
        ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = '#efe6d2'
        ctx.globalAlpha = a; ctx.font = `${R(s * 0.085)}px ${FONTS.irish}`; ctx.fillText(cap.sp.irish, cv.width / 2, cv.height * 0.12)
        const en = GameSettings.englishOpacity ?? 0.15
        if (en > 0.01) { ctx.globalAlpha = a * en; ctx.font = `${R(s * 0.036)}px ${FONTS.english}`; ctx.fillText(cap.sp.name, cv.width / 2, cv.height * 0.12 + s * 0.065) }
        ctx.restore()
      }
    }
    raf = requestAnimationFrame(frame)
  }

  // ── open, close ──────────────────────────────────────────────────────────────────────────────────────
  const onResize = () => { fit(); for (const f of flowers) moveTo(f, f.hx, f.hy, f.zr) }
  addEventListener('resize', onResize)
  function close() {
    if (closed) return
    closed = true; removeEventListener('resize', onResize); cancelAnimationFrame(raf); timers.forEach(clearTimeout); breath.stop(); ask?.remove(); grindStop(); gutStop(); player?.destroy(); player = null
    root.classList.remove('on'); setTimeout(() => root.remove(), 350)
    if (scene) { scene._vaseOpen = false; scene.events?.off?.('shutdown', close); scene.joystick?.restoreMoon?.(); scene.joystick?.showDirections?.() }
    onClose?.()
  }
  bx.onclick = close
  // Fergus's words, all of them at once, in the game's scrolling text (ui/scrollingTextPlayer.js): up from above the moon, off
  // the top; a swipe scrolls them on (or back), and once the last is off the top, the promise resolves. lines: { ga, en, speaker }
  let player = null
  function speak(lines) {
    return new Promise(res => {
      if (closed || !lines?.length) return res()
      player?.destroy()
      const hub = scene?.joystick?._hubDom?.getBoundingClientRect?.()
      const clear = hub ? Math.max(0, innerHeight - hub.top + 8) : Math.round(innerHeight * 0.16)
      player = new ScrollingTextPlayer({
        lines, container: root, bottomClearancePx: clear,
        getMoonPhase: () => scene?._encounterPanel?._moonWidget?.getPhase?.() ?? 0.5,
        onComplete: () => { player?.destroy(); player = null; res() },
      })
      player.start()
    })
  }
  if (scene) { scene._vaseOpen = true; scene.joystick?.hideDirections?.(); scene.joystick?.elevateMoon?.(1000012) /* the moon where it always is, over the vase */; scene.events?.once?.('shutdown', close) }
  fit(); restore(); requestAnimationFrame(() => root.classList.add('on')); raf = requestAnimationFrame(frame)
  timers.push(setTimeout(listen, 900))
  return { close, speak, flowers, left, get cap() { return cap }, _view: { get mouthY() { return mouthY }, get trayY() { return trayY }, get LH() { return LH }, get yaw() { return yaw }, get yawTarget() { return yawTarget }, get flameK() { return flameK }, get cand() { return cand }, get smoke() { return smoke }, blowOut, relight, readingOrder, put, putWorld: (id, X, Y, Z) => { const sp = BY_ID[id], q = proj(X, Y, Z); return put(sp, q.x, q.y, true, { X, Y, Z }) }, playAll, chime } }
}
