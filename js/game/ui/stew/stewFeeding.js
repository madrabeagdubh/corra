// stewFeeding.js
// Location: js/game/ui/stew/stewFeeding.js
//
// The first stew, seen from the bed: openStewFeeding({ scene, onDone }). The player is too weak to hold a bowl, so Fergus holds it to
// their lips, as medicine. Three sips, slowly. A close view, half asleep: two heavy eyes that cannot open all the way, each its own field
// of view, overlapping; a doubled image; the blue hood of him leaning over, in big dim pixels, too close to see whole (his face at the
// edge, the glint of his brooch); a wooden bowl of stew in his hands, brought to your lips and tipped. The slurps are made here, not recorded. What is said
// goes up the screen in the game's scrolling text (ui/scrollingTextPlayer.js), a passage at a time: each is off the top before
// the bowl moves on (a swipe hurries it), so the bowl and the blinks come between them. The lines are marked below for you
// to correct.
//
// It is painted at 112 pixels across and scaled up, like the vase. Nothing here keeps rules; onDone({ skipped, spoonfuls }) is the hand-back.
// Dev: ?scene=skye_tigh_fhearghais&script=0&stew=1

import { SoundBoard } from '../../systems/soundBoard.js'
import { ScrollingTextPlayer } from '../scrollingTextPlayer.js'
import { paintLids } from '../eyes.js'

const HOOD = '/assets/npcs/fearghus.png', HOOD_CROP = [21, 3, 30, 61], HOOD_BROOCH = [18.6, 16.5]      // his sprite: all of him from the hood down, and where the brooch is in that (unturned)

const LW = 112
const R = Math.round

// ⚑ his lines, for you to correct. { ga, en }: a line with no ga is English only.
const LINES = {
  before: [{ ga: 'Oscail do bhéal.', en: 'Open up.' }, { en: 'Another. Don\'t look at it. Just swallow.' }, { ga: 'Ceann eile.', en: 'One more.' }],
  after: [{ ga: 'Go mall.', en: 'Slowly. It won\'t run away.' }, { en: 'There. That\'s the nettles. You\'ll live.' }, { ga: 'Maith thú.', en: 'Good. There\'s no marrow in it, you\'ll forgive me.' }],
  coax: { en: 'Come on. It\'s getting cold.' },
  end: { ga: 'Codail anois.', en: 'Sleep now.' },
}

const CSS = `
#sf-root { position: fixed; inset: 0; z-index: 1000010; background: #060403; touch-action: none; user-select: none; -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent; opacity: 1; transition: opacity .6s ease; }
#sf-root.off { opacity: 0; }
#sf-root canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#sf-root .sf-x { position: absolute; top: max(10px, env(safe-area-inset-top)); right: 10px; width: 44px; height: 44px; border-radius: 10px;
  border: 1px solid rgba(236,230,216,.22); background: rgba(10,8,7,.35); color: #ece6d8; display: flex; align-items: center; justify-content: center; }
#sf-root .sf-x svg { width: 22px; height: 22px; }
`

// ── sounds, made here ───────────────────────────────────────────────────────────────────────────────────────
let OWN = null
function ctxOf(scene) {
  let c = SoundBoard.ctx?.(scene)
  if (!c) { if (!OWN) { try { OWN = new (window.AudioContext || window.webkitAudioContext)() } catch (_) { return null } } c = OWN; if (c.state === 'suspended') c.resume().catch(() => {}) }
  return c
}
function noise(c, dur) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s }
function slurp(c) {                                                                  // a long drink: three wet pulls, rising and falling, a little wobble; then two gulps
  const t0 = c.currentTime + 0.02
  for (const [dt, len, f0, f1, amp] of [[0, 0.44, 380, 1400, 0.45], [0.48, 0.4, 440, 1600, 0.38], [0.9, 0.36, 500, 1700, 0.3]]) {
    const t = t0 + dt, n = noise(c, len + 0.05), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain()
    bp.type = 'bandpass'; bp.Q.value = 5; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + len * 0.45); bp.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + len)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.07); g.gain.setValueAtTime(amp, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    lfo.frequency.value = 19 + dt * 6; lg.gain.value = 0.25; lfo.connect(lg); lg.connect(g.gain)
    n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + len + 0.05); lfo.start(t); lfo.stop(t + len + 0.05)
  }
  for (const [dt, f0, amp] of [[1.34, 150, 0.4], [1.62, 130, 0.28]]) {
    const t = t0 + dt, o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.42, t + 0.14)
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(amp, t + 0.03); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(og); og.connect(c.destination); o.start(t); o.stop(t + 0.22)
  }
}
function cough(c) {
  const t = c.currentTime + 0.02
  for (const [dt, len] of [[0, 0.09], [0.16, 0.12]]) {
    const n = noise(c, len), bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 1.2
    g.gain.setValueAtTime(0.0001, t + dt); g.gain.exponentialRampToValueAtTime(0.55, t + dt + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + len)
    n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t + dt); n.stop(t + dt + len)
  }
}
function sigh(c) {
  const t = c.currentTime + 0.02, n = noise(c, 1.4), lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(300, t + 1.2)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3)
  n.connect(lp); lp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + 1.4)
}

// lines (optional): { before: [[line, ...] x3], after: [[line, ...] x3], end: [line, ...] }, each line { who: 'f' | 'p', ga, en }:
// a spoonful's lines go up together; the champion's ('p') in his colour, Fergus's in his. Without it, LINES.
export function openStewFeeding({ scene = null, onDone = null, parent = document.body, lines = null } = {}) {
  const L = lines || { before: LINES.before.map(l => [l]), after: LINES.after.map(l => [l]), end: [LINES.end] }
  if (document.getElementById('sf-root')) return null
  if (!document.getElementById('sf-style')) { const s = document.createElement('style'); s.id = 'sf-style'; s.textContent = CSS; document.head.appendChild(s) }
  const root = document.createElement('div'); root.id = 'sf-root'; parent.appendChild(root)
  const cv = document.createElement('canvas'); root.appendChild(cv); const ctx = cv.getContext('2d')
  const lo = document.createElement('canvas'), g = lo.getContext('2d')
  const bx = document.createElement('button'); bx.className = 'sf-x'; bx.setAttribute('aria-label', 'Skip')
  bx.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'      // (not shown: it is not skipped)
  const mk = document.createElement('canvas'), mg = mk.getContext('2d')          // the eyelids, cut out of the dark on their own canvas
  const fc = document.createElement('canvas'), fg = fc.getContext('2d')          // Fergus, lit, before he is laid in
  const hood = new Image(); hood.src = HOOD

  let W = 0, H = 0, dpr = 1, LH = 242, closed = false, raf = 0, last = performance.now(), result = { skipped: false, spoonfuls: 0 }
  const fit = () => { W = innerWidth; H = innerHeight; dpr = Math.min(2.5, devicePixelRatio || 1); cv.width = mk.width = Math.round(W * dpr); cv.height = mk.height = Math.round(H * dpr); LH = Math.max(150, R(LW * H / W)); lo.width = fc.width = LW; lo.height = fc.height = LH }
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(R(x), R(y), w, h) }
  const rnd = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s) }
  const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u) }      // (held to 0..1: unheld, the stew's level ran wild before and after each drink)
  const lerp = (a, b, u) => a + (b - a) * u

  // ── the story of it ───────────────────────────────────────────────────────────────────────────────────
  // wait → rise → hover (until his words are well up the screen) → feed (down, a pause at the lips, in) → away → after (his remark) →
  // … three times → end (his last words) → close (the eyes shut; done once the words are off the top)
  let ph = { name: 'wait', t0: performance.now() }, n = 0, warm = 0, flash = 0, blink = { t0: -9999 }
  const go = (name, t) => { ph = { name, t0: t, said: false } }
  // the words: a passage of scrolling text each time he speaks
  const players = [], speakerOf = (l) => l.who === 'p' ? 'player' : 'fearghas'
  let beat = null
  const clearance = () => { const hub = scene?.joystick?._hubDom?.getBoundingClientRect?.(); return hub ? Math.max(0, innerHeight - hub.top + 8) : Math.round(innerHeight * 0.16) }
  function talk(list) {
    const lines = (list || []).map(l => l.ga ? { ga: l.ga, en: l.en || '', speaker: speakerOf(l) } : { ga: l.en || '', en: '', speaker: speakerOf(l) }).filter(l => l.ga)
    const b = beat = { pl: null, done: !lines.length }
    if (b.done) return
    b.pl = new ScrollingTextPlayer({ lines, container: root, bottomClearancePx: clearance(),
      getMoonPhase: () => scene?._encounterPanel?._moonWidget?.getPhase?.() ?? 0.5,
      onComplete: () => { b.done = true; b.pl = null } })
    players.push(b); b.pl.start()
  }
  const heard = () => !beat || beat.done                                         // his words are off the top: he goes on
  // The bowl, in three dimensions, seen from the bed: metres from between your eyes, x to your right, y toward the top of your head,
  // z out from your face. You are propped on the pillow, looking down along yourself a little, so the world's up is UP and what is
  // below eye level shows its inside. He holds the bowl in both hands: it comes up from his lap into view, stew in it, steaming; he
  // waits; brings it to your lips, the rim filling the bottom of the picture; tips it toward you (the stew stays level, and runs to
  // the near side); you drink; he tips it back and lowers it. Three times, a little less in it each time. Seen through a lens of F
  // pixels in the painted picture, its centre a little below eye level.
  const F = 100
  const proj = (p) => { const z = Math.max(0.025, p[2]); return [LW / 2 + F * p[0] / z, LH * 0.47 - F * p[1] / z, z] }
  const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
  const mix = (A, B, u) => [lerp(A[0], B[0], u), lerp(A[1], B[1], u), lerp(A[2], B[2], u)]
  const UP = norm([0, 0.898, -0.44])
  const START = [0.05, -0.3, 0.5], LOW = [0.04, -0.12, 0.4], HOLD = [0.012, 0, 0.28], LIPS = [0, -0.03, 0.13]
  const LEVEL = Math.atan2(UP[1], UP[2]), TIPPED = LEVEL + 0.62          // how its opening leans (turned about your x): level, open to UP; tipped toward your mouth
  const BR = 0.075, BD = 0.05                                 // the bowl: the rim's radius, its depth
  const RISE_MS = 2800, FEED_MS = 5600, AWAY_MS = 3000
  let bowl = { p: START, phi: LEVEL, a: 0, level: 1, from: START }
  function place(t) {
    const age = t - ph.t0, sway = [Math.sin(t * 0.0009) * 0.005, Math.cos(t * 0.0008) * 0.004, Math.sin(t * 0.0006) * 0.008]
    if (ph.name === 'rise') { bowl.p = mix(bowl.from, HOLD, ease(Math.min(1, age / RISE_MS))); bowl.phi = LEVEL; bowl.a = Math.max(bowl.a, ease(Math.min(1, age / 1600))) }
    else if (ph.name === 'hover') { bowl.p = add(HOLD, sway); bowl.phi = LEVEL; bowl.a = 1 }
    else if (ph.name === 'feed') {                                                  // to the lips; tipped; held while you drink; tipped back
      const u = Math.min(1, age / FEED_MS)
      if (u < 0.35) { const v = ease(u / 0.35); bowl.p = add(mix(HOLD, LIPS, v), sway, 1 - v); bowl.phi = LEVEL }
      else if (u < 0.5) { bowl.p = LIPS; bowl.phi = lerp(LEVEL, TIPPED, ease((u - 0.35) / 0.15)) }
      else if (u < 0.82) { bowl.p = add(LIPS, [0, Math.sin(t * 0.004) * 0.0015, 0]); bowl.phi = TIPPED + Math.sin(t * 0.003) * 0.03 }
      if (ph.l0 != null) bowl.level = lerp(ph.l0, ph.l1, ease((u - 0.52) / 0.3))          // (going down as you drink)
      else { bowl.p = LIPS; bowl.phi = lerp(TIPPED, LEVEL, ease((u - 0.82) / 0.18)) }
      bowl.a = 1
    }
    else if (ph.name === 'away') { bowl.p = mix(LIPS, LOW, ease(Math.min(1, age / AWAY_MS))); bowl.phi = LEVEL; bowl.a = 1; bowl.from = LOW }
    else if (ph.name === 'after') { bowl.p = add(LOW, sway, 0.5); bowl.phi = LEVEL }
    else if (ph.name === 'end' || ph.name === 'close') { bowl.p = mix(LOW, START, ease(Math.min(1, age / 2400))); bowl.a = Math.max(0, bowl.a - 0.01) }
    else { bowl.p = START; bowl.a = 0 }
  }
  // The bowl does all of it by itself, as Fergus's best effort; the reader can only read (and swipe the words on). The slurp as you drink.
  function step(t) {
    const age = t - ph.t0
    if (ph.name === 'wait' && age > 1400) { go('rise', t); talk(L.before[n]) }
    else if (ph.name === 'rise' && age > RISE_MS + 200) go('hover', t)
    else if (ph.name === 'hover' && age > 900 && heard()) { go('feed', t); ph.l0 = bowl.level; ph.l1 = [1, 0.7, 0.42, 0.18][n + 1] }
    else if (ph.name === 'feed' && !ph.drunk && age > FEED_MS * 0.52) {
      ph.drunk = true; n++; result.spoonfuls = n
      const c = ctxOf(scene); if (c) { slurp(c); if (n === 2) setTimeout(() => cough(c), 1700); if (n === 3) setTimeout(() => sigh(c), 1900) }
    } else if (ph.name === 'feed' && age > FEED_MS + 300) {
      warm = Math.min(1, n / 3); flash = 1; blink.t0 = t
      go('away', t)
    } else if (ph.name === 'away') {
      if (!ph.said && age > 900) { ph.said = true; talk(L.after[n - 1]) }
      if (age > AWAY_MS) go('after', t)
    }
    else if (ph.name === 'after' && age > 600 && heard()) {
      if (n < 3) { go('rise', t); talk(L.before[n]) }
      else { go('end', t); talk(L.end) }
    } else if (ph.name === 'end' && heard()) go('close', t)
    else if (ph.name === 'close' && age > 2300) finish()
  }

  // ── painting ────────────────────────────────────────────────────────────────────────────────────────────
  function paintRoom(t) {
    const gr = g.createLinearGradient(0, 0, 0, LH); gr.addColorStop(0, '#0e0907'); gr.addColorStop(0.5, '#21160e'); gr.addColorStop(1, '#130c08'); g.fillStyle = gr; g.fillRect(0, 0, LW, LH)
    for (let i = 0; i < 4; i++) {                                                   // roof beams, seen from the bed, running away from you
      const x0 = 8 + i * 30, vx = 56, y0 = LH * 0.5
      g.fillStyle = '#2a190e'; g.beginPath(); g.moveTo(vx + (x0 - vx) * 0.15, 0); g.lineTo(vx + (x0 + 7 - vx) * 0.15, 0); g.lineTo(x0 + 9, y0); g.lineTo(x0 - 2, y0); g.fill()
      g.fillStyle = '#4a2c18'; g.fillRect(R(x0 - 2), R(y0 - 1), 11, 1)
    }
    for (let i = 0; i < 70; i++) px(rnd(i) * LW, rnd(i + 50) * LH * 0.55, 1 + R(rnd(i + 9) * 3), 1, 'rgba(60,38,20,.35)')            // thatch
    g.globalCompositeOperation = 'lighter'
    const fl = 0.85 + 0.15 * Math.sin(t * 0.013) * Math.sin(t * 0.031)
    let r = g.createRadialGradient(-6, LH * 0.5, 2, -6, LH * 0.5, 80); r.addColorStop(0, `rgba(255,140,50,${0.34 * fl})`); r.addColorStop(1, 'rgba(255,110,30,0)'); g.fillStyle = r; g.fillRect(0, 0, LW, LH)
    g.globalCompositeOperation = 'source-over'
  }
  function paintFergus(t) {                                                       // leaning in over you from the upper right, too close to be seen whole
    if (!hood.complete || !hood.naturalWidth) return
    // in big plain pixels, as he is in the world, only nearer: no blur. Turned so the brooch is toward the middle, just above the bowl;
    // his face up at the edge of the eyes' opening. Dim: the fire touches only his near side.
    const [cx, cy, cw, ch] = HOOD_CROP, S = 5, ox = 21 + R(Math.sin(t * 0.0004)), oy = 20 + R(Math.sin(t * 0.0003 + 1) * 0.8)
    fg.clearRect(0, 0, LW, LH); fg.globalCompositeOperation = 'source-over'; fg.imageSmoothingEnabled = false
    fg.save(); fg.translate(ox + cw * S, oy); fg.scale(-1, 1); fg.drawImage(hood, cx, cy, cw, ch, 0, 0, cw * S, ch * S); fg.restore()
    fg.globalCompositeOperation = 'source-atop'
    const lit = fg.createLinearGradient(ox, 0, ox + cw * S, 0); lit.addColorStop(0, 'rgba(110,58,24,.55)'); lit.addColorStop(0.35, 'rgba(8,8,20,.72)'); lit.addColorStop(1, 'rgba(2,2,6,.86)')
    fg.fillStyle = lit; fg.fillRect(0, 0, LW, LH); fg.globalCompositeOperation = 'source-over'
    g.drawImage(fc, 0, 0)
    const bx = R(ox + (cw - HOOD_BROOCH[0]) * S), by = R(oy + HOOD_BROOCH[1] * S), tw = 0.5 + 0.5 * Math.max(0, Math.sin(t * 0.0021) * Math.sin(t * 0.0013 + 1))
    g.fillStyle = `rgba(255,214,90,${(0.55 * tw).toFixed(3)})`; g.fillRect(bx - 1, by - 1, 3, 3)        // the brooch, catching the fire now and then
    g.fillStyle = `rgba(255,240,170,${(0.7 * tw).toFixed(3)})`; g.fillRect(bx, by - 1, 1, 1)
  }
  // the bowl drawn from its 3D shape: its body (the outline of the rim and the foot together), lit from the fire on your left; then,
  // where you can see in, the inside, and the stew, level whatever the bowl does, clipped to the rim; the rim's lip; his hands round it;
  // and the steam
  const hull2 = (ps) => {
    const p = ps.map(q => ({ x: q[0], y: q[1] })).sort((a, b) => a.x - b.x || a.y - b.y)
    if (p.length < 3) return p.map(q => [q.x, q.y])
    const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), lo = [], up = []
    for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
    for (const q of [...p].reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
    return lo.slice(0, -1).concat(up.slice(0, -1)).map(q => [q.x, q.y])
  }
  const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath() }
  // a box: centre, its three axes (unit vectors), half its size along each, its colour [r, g, b]. The faces toward you, far ones first,
  // each shaded by how it faces the fire (on your left) and you.
  const LIGHT = norm([-0.75, 0.25, -0.6])
  function box(c, ax, hs, rgb) {
    const faces = []
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const nrm = ax[i].map(x => x * s), fcn = add(c, nrm, hs[i])
      if (dot(nrm, fcn) >= 0) continue                                               // (facing away from you)
      const [j, k] = [0, 1, 2].filter(q => q !== i), pts = []
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(proj(add(add(fcn, ax[j], a * hs[j]), ax[k], b * hs[k])))
      faces.push({ z: fcn[2], pts, sh: 0.42 + 0.58 * Math.max(0, dot(nrm, LIGHT)) })
    }
    faces.sort((a, b) => b.z - a.z)
    for (const f of faces) { g.fillStyle = `rgb(${rgb.map(x => R(x * f.sh)).join(',')})`; poly(f.pts); g.fill() }
  }
  function paintBowl(t) {
    if (bowl.a < 0.02) return
    const C = bowl.p, w = [0, Math.sin(bowl.phi), Math.cos(bowl.phi)]             // w: the way the bowl opens
    const u = [1, 0, 0]                                                              // u: across it, left to right (it only ever tips toward you)
    const circ = (c, nrm, r, n = 40) => { const a = norm(cross(nrm, [1, 0, 0])), b = cross(nrm, a), out = []; for (let i = 0; i < n; i++) { const th = i / n * Math.PI * 2; out.push(proj(add(add(c, a, r * Math.cos(th)), b, r * Math.sin(th)))) } return out }
    const rim = circ(C, w, BR), foot = circ(add(C, w, -BD), w, BR * 0.55), belly = circ(add(C, w, -BD * 0.55), w, BR * 0.9)
    const cen = proj(C), r = F * BR / Math.max(0.025, C[2])
    const inside = dot(w, norm([-C[0], -C[1], -C[2]])) > 0
    g.save(); g.globalAlpha = bowl.a
    // his hands, either side of it, and his arms back to him on your right, where he sits: blocks, as he is (white hands, navy sleeves)
    const wv = cross(u, w), AD = norm([0.55, -0.05, 0.45])
    const hands = [-1, 1].map(s => ({ c: add(add(C, u, s * (BR + 0.012)), w, -BD * 0.35) }))
    for (const { c } of hands) { const sc = add(c, AD, 0.125), sb = norm(cross(AD, UP)); box(sc, [AD, sb, cross(AD, sb)], [0.105, 0.022, 0.022], [30, 42, 90]) }      // the sleeves, behind it
    const body = hull2([...rim, ...belly, ...foot])
    const bg = g.createLinearGradient(cen[0] - r, 0, cen[0] + r, 0); bg.addColorStop(0, '#8a5a32'); bg.addColorStop(0.35, '#5a3920'); bg.addColorStop(1, '#22140a')
    g.fillStyle = bg; poly(body); g.fill()                                           // the turned wood of it, the fire on its left
    if (inside) {
      g.fillStyle = '#3a2414'; poly(rim); g.fill()                                   // its inside, in its own shadow
      g.save(); poly(rim); g.clip()
      const ig = g.createLinearGradient(cen[0] - r, 0, cen[0] + r, 0); ig.addColorStop(0, 'rgba(0,0,0,.35)'); ig.addColorStop(0.6, 'rgba(150,96,52,.35)'); ig.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = ig; g.fillRect(cen[0] - r * 1.2, cen[1] - r * 1.2, r * 2.4, r * 2.4)          // (the far wall lit, the near one dark)
      // The stew: its surface is level (square to UP) whatever the bowl does, at the height its depth puts it above the lowest point
      // inside the bowl (the inside taken as a paraboloid: BD deep at the middle, 0 at the rim). Its edge is where that level meets the
      // inside: found along rays out from near the lowest point, out to the rim at most (there, at your lips, it is at the rim).
      const fill = 0.14 + 0.66 * bowl.level
      if (fill > 0.02) {
        const pa = [1, 0, 0], pb = cross(w, pa)                                       // the rim's plane: across, and toward its far side
        const at = (x, y) => add(add(add(C, pa, x), pb, y), w, -BD * (1 - (x * x + y * y) / (BR * BR)))
        const hOf = (x, y) => dot(at(x, y), UP)
        const ga = dot(pa, UP), gb = dot(pb, UP), gl = Math.hypot(ga, gb), wu = Math.max(0.2, dot(w, UP))
        const rs = Math.min(BR * 0.85, gl * BR * BR / (2 * BD * wu)), dxn = gl > 1e-4 ? -ga / gl : 0, dyn = gl > 1e-4 ? -gb / gl : 0
        const hMin = hOf(dxn * rs, dyn * rs), hL = hMin + BD * fill
        const qx = dxn * rs * 0.7, qy = dyn * rs * 0.7
        if (hOf(qx, qy) < hL) {
          const surf = []
          for (let i = 0; i < 36; i++) {
            const th = i / 36 * Math.PI * 2, dx = Math.cos(th), dy = Math.sin(th)
            const bq = qx * dx + qy * dy, smax = -bq + Math.sqrt(Math.max(0, bq * bq - (qx * qx + qy * qy - BR * BR)))      // out to the rim
            let s = smax, prev = 0
            for (let k = 1; k <= 12; k++) { const sk = smax * k / 12; if (hOf(qx + dx * sk, qy + dy * sk) > hL) { let a = prev, b = sk; for (let j = 0; j < 6; j++) { const m = (a + b) / 2; if (hOf(qx + dx * m, qy + dy * m) > hL) b = m; else a = m } s = (a + b) / 2; break } prev = sk }
            const x = qx + dx * s, y = qy + dy * s, p0 = at(x, y), lift = hL - dot(p0, UP)        // (at the rim, up to the level)
            surf.push(proj(add(p0, UP, Math.max(0, lift))))
          }
          const sc = surf.reduce((a, q) => [a[0] + q[0] / surf.length, a[1] + q[1] / surf.length], [0, 0])
          g.fillStyle = '#4a5826'; poly(surf); g.fill()
          g.fillStyle = '#65752f'; poly(surf.map(q => [lerp(sc[0], q[0], 0.62), lerp(sc[1], q[1], 0.62)])); g.fill()
          for (let i = 0; i < 22; i++) { const q = surf[(i * 7) % surf.length], d = 0.15 + 0.7 * rnd(i + 21); px(lerp(sc[0], q[0], d), lerp(sc[1], q[1], d), Math.max(1, R(r * 0.05)), Math.max(1, R(r * 0.035)), i % 4 ? '#93a653' : (i % 3 ? '#d6b04e' : '#2f3a18')) }
          g.fillStyle = 'rgba(255,190,120,.35)'; g.fillRect(R(sc[0] - r * 0.3), R(sc[1] - r * 0.05), Math.max(1, R(r * 0.18)), 1)          // the fire, on the stew
        }
      }
      g.restore()
    }
    g.strokeStyle = '#a7774a'; g.lineWidth = Math.max(1, r * 0.06); poly(rim); g.stroke()          // the lip
    g.strokeStyle = 'rgba(255,160,80,.5)'; g.lineWidth = Math.max(0.8, r * 0.05)                    // the fire on its near (left) edge
    g.beginPath(); let on = false
    for (let i = 0; i <= rim.length; i++) { const q = rim[i % rim.length], lit = q[0] < cen[0] - r * 0.3; if (lit && !on) { g.moveTo(q[0], q[1]); on = true } else if (lit) g.lineTo(q[0], q[1]); else on = false }
    g.stroke()
    for (const { c } of hands) box(c, [u, w, wv], [0.016, 0.02, 0.018], [226, 220, 208])                // his hands, holding it
    if (bowl.level > 0.02 && (ph.name === 'rise' || ph.name === 'hover' || ph.name === 'after')) {        // steam, rising off it
      for (let i = 0; i < 7; i++) { const k = (t * 0.00035 + i * 0.15) % 1, q = proj(add(add(C, u, (i - 3) * 0.014 + Math.sin(k * 6 + i) * 0.006), UP, k * 0.09))
        g.fillStyle = `rgba(232,228,218,${(0.2 * (1 - k)).toFixed(2)})`; g.fillRect(R(q[0]), R(q[1]), Math.max(1, R(r * 0.05)), Math.max(1, R(r * 0.14))) }
    }
    g.restore()
  }

  // The eyes: two of them, each its own blurred opening, wider than the screen (their outer corners off its edges), overlapping in the
  // middle; they blink together. A natural lid: the upper fuller than the lower, the inner corners a little lower. Too heavy to open
  // far, and closing as he is put to sleep.
  function slit() {
    const t = performance.now(), age = t - ph.t0
    const lid = (lag) => {
      const tt = t - lag, since = tt - blink.t0, bl = since > 0 && since < 520 ? Math.sin(since / 520 * Math.PI) : 0, nb = (tt % 6200) < 340 ? Math.sin((tt % 6200) / 340 * Math.PI) : 0
      let open = 0.29 + 0.02 * Math.sin(tt * 0.0009) - 0.03 * Math.max(0, Math.sin(tt * 0.00031 + 1)) - 0.035 * warm
      open *= 1 - Math.max(bl, nb * 0.85)
      if (ph.name === 'wait') open *= ease(Math.min(1, age / 1400))
      if (ph.name === 'close') open *= 1 - ease(Math.min(1, age / 2000))
      return Math.max(0, open)
    }
    paintLids(mg, mk.width, mk.height, lid(0), { dpr })                             // (ui/eyes.js: as in every waking)
    ctx.drawImage(mk, 0, 0)
  }
  function frame(t) {
    if (closed) return
    const dt = Math.min(64, t - last); last = t
    step(t); place(t); flash = Math.max(0, flash - dt / 700)
    g.imageSmoothingEnabled = false
    paintRoom(t); paintFergus(t); paintBowl(t)
    const bright = 0.64 + 0.22 * warm + 0.16 * flash; g.fillStyle = `rgba(0,0,0,${(1 - bright).toFixed(3)})`; g.fillRect(0, 0, LW, LH)          // dim, and warmer with each spoonful
    g.globalCompositeOperation = 'lighter'
    const wr = g.createRadialGradient(56, LH * 0.9, 2, 56, LH * 0.9, 70); wr.addColorStop(0, `rgba(255,170,80,${(0.1 + 0.28 * warm + 0.3 * flash).toFixed(3)})`); wr.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = wr; g.fillRect(0, 0, LW, LH)
    g.globalCompositeOperation = 'source-over'
    g.globalAlpha = 0.24; g.drawImage(lo, Math.round(Math.sin(t * 0.0013) * 2), Math.round(Math.cos(t * 0.0009) * 1.5)); g.globalAlpha = 1               // the second image of a swimming head
    ctx.imageSmoothingEnabled = false; ctx.drawImage(lo, 0, 0, LW, LH, 0, 0, cv.width, cv.height)
    slit()
    const v = ctx.createRadialGradient(cv.width / 2, cv.height * 0.5, cv.height * 0.18, cv.width / 2, cv.height * 0.5, cv.height * 0.72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(4,2,2,.35)'); ctx.fillStyle = v; ctx.fillRect(0, 0, cv.width, cv.height)
    raf = requestAnimationFrame(frame)
  }

  root.addEventListener('pointerdown', () => ctxOf(scene))                       // (a touch wakes the sound, where it was asleep)
  const onResize = () => fit(); addEventListener('resize', onResize)
  function finish() {
    if (closed) return
    closed = true; removeEventListener('resize', onResize); cancelAnimationFrame(raf); players.forEach(b => b.pl?.destroy())
    root.classList.add('off'); setTimeout(() => root.remove(), 650)
    if (scene) { scene._stewOpen = false; scene.events?.off?.('shutdown', finish); scene.joystick?.restoreMoon?.(); scene.joystick?.showDirections?.() }
    onDone?.(result)
  }
  bx.onclick = () => { result.skipped = true; finish() }
  if (scene) { scene._stewOpen = true; scene.joystick?.hideDirections?.(); scene.joystick?.elevateMoon?.(1000012); scene.events?.once?.('shutdown', finish) }
  fit(); raf = requestAnimationFrame(frame)
  return { close: finish, get spoonfuls() { return n }, get phase() { return ph.name } }
}
