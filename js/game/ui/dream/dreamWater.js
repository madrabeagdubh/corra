// dreamWater.js
// Location: js/game/ui/dream/dreamWater.js
//
// The dream after the second stew: openDreamWater({ scene, onDone }). The drowning, remembered as something almost peaceful, and sleep.
// It opens just under the surface: its underside bright and rippling above, the hull of a boat on it, seen from below, so strange from that
// angle that it is not recognisable (the view of the drowning champion). Then the strength goes: it slips up and away, the water darkens,
// the dark closes in from the edges, and he sinks into it; a gasp, and black (about thirteen seconds), so that the scene's own waking (the
// slit of the eyes opening, _openEyes) can follow, the next morning. Or, given onWake: no black. As he sinks, onWake() is called (the
// scene makes its morning underneath, and says when it is ready); then, at the gasp, the eyes open on it: a flutter or two and then
// wide, the room showing through the opening while the water goes on round it, and fading.
//
// It is painted at 112 pixels across and scaled up, like the vase and the stew. All the sounds are made here.
// Dev: ?scene=skye_tigh_fhearghais&script=0&dream=1

import { SoundBoard } from '../../systems/soundBoard.js'

const LW = 112
const R = Math.round
const A = 1600, B = 3400, C = 11000, E = 13500          // fade in, near the surface | the hull above, a while | sinking: it slips away, the dark closes in | the gasp | black, then done: the scene's own waking follows  (ms)

const CSS = `
#dw-root { position: fixed; inset: 0; z-index: 1000010; background: #04101a; touch-action: none; user-select: none; -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent; opacity: 1; transition: opacity .8s ease; }
#dw-root.off { opacity: 0; }
#dw-root canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#dw-root .dw-x { position: absolute; top: max(10px, env(safe-area-inset-top)); right: 10px; width: 44px; height: 44px; border-radius: 10px;
  border: 1px solid rgba(220,240,250,.22); background: rgba(4,14,22,.35); color: #dcecf5; display: flex; align-items: center; justify-content: center; }
#dw-root .dw-x svg { width: 22px; height: 22px; }
`

let OWN = null
function ctxOf(scene) {
  let c = SoundBoard.ctx?.(scene)
  if (!c) { if (!OWN) { try { OWN = new (window.AudioContext || window.webkitAudioContext)() } catch (_) { return null } } c = OWN }
  if (c.state === 'suspended') c.resume().catch(() => {})
  return c
}
function noiseBuf(c, dur) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = l * 6 } return b }     // brownish

export function openDreamWater({ scene = null, onDone = null, parent = document.body, onWake = null } = {}) {
  if (document.getElementById('dw-root')) return null
  if (!document.getElementById('dw-style')) { const s = document.createElement('style'); s.id = 'dw-style'; s.textContent = CSS; document.head.appendChild(s) }
  const root = document.createElement('div'); root.id = 'dw-root'; parent.appendChild(root)
  const cv = document.createElement('canvas'); root.appendChild(cv); const ctx = cv.getContext('2d')
  const lo = document.createElement('canvas'), g = lo.getContext('2d')
  const bx = document.createElement('button'); bx.className = 'dw-x'; bx.setAttribute('aria-label', 'Skip')
  bx.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'      // (not shown: a dream is not skipped)

  let p2 = 0, lastCam = 0, W = 0, H = 0, dpr = 1, LH = 242, closed = false, raf = 0, last = performance.now(), t0 = performance.now(), result = { skipped: false }
  const fit = () => { W = innerWidth; H = innerHeight; dpr = Math.min(2.5, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); LH = Math.max(150, R(LW * H / W)); lo.width = LW; lo.height = LH }
  const rnd = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s) }
  const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u) }
  const lerp = (a, b, u) => a + (b - a) * u

  // ── sound ─────────────────────────────────────────────────────────────────────────────────────────────
  const c = ctxOf(scene), keep = []; let gAmb = null, gWh = null, nextBubble = 1200, gasped = false
  if (c) {
    const nb = noiseBuf(c, 4)
    const amb = c.createBufferSource(); amb.buffer = nb; amb.loop = true
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; gAmb = c.createGain(); gAmb.gain.value = 0
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 160; lfo.connect(lg); lg.connect(lp.frequency)
    amb.connect(lp); lp.connect(gAmb); gAmb.connect(c.destination); gAmb.gain.linearRampToValueAtTime(0.5, c.currentTime + 1.5); amb.start(); lfo.start()
    const dr = c.createOscillator(), dg = c.createGain(); dr.type = 'sine'; dr.frequency.value = 55; dg.gain.value = 0.035; const tr = c.createOscillator(), tg = c.createGain(); tr.frequency.value = 0.2; tg.gain.value = 0.02; tr.connect(tg); tg.connect(dg.gain)
    dr.connect(dg); dg.connect(c.destination); dr.start(); tr.start()
    const wh = c.createBufferSource(); wh.buffer = nb; wh.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.7; gWh = c.createGain(); gWh.gain.value = 0
    wh.connect(bp); bp.connect(gWh); gWh.connect(c.destination); wh.start()
    keep.push(amb, lfo, dr, tr, wh)
  }
  function bubble() {
    if (!c) return
    const t = c.currentTime, o = c.createOscillator(), g2 = c.createGain(), f = 260 + Math.random() * 420
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.07)
    g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.05, t + 0.01); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); o.connect(g2); g2.connect(c.destination); o.start(t); o.stop(t + 0.1)
  }
  function gasp() {
    if (!c) return
    const t = c.currentTime
    gAmb?.gain.cancelScheduledValues(t); gAmb?.gain.linearRampToValueAtTime(0, t + 0.12); gWh?.gain.cancelScheduledValues(t); gWh?.gain.linearRampToValueAtTime(0, t + 0.1)
    const n = c.createBufferSource(); n.buffer = noiseBuf(c, 0.7); const bp = c.createBiquadFilter(), g2 = c.createGain(); bp.type = 'bandpass'; bp.Q.value = 1.4
    bp.frequency.setValueAtTime(400, t + 0.02); bp.frequency.exponentialRampToValueAtTime(1900, t + 0.38)
    g2.gain.setValueAtTime(0.0001, t + 0.02); g2.gain.exponentialRampToValueAtTime(0.7, t + 0.3); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    n.connect(bp); bp.connect(g2); g2.connect(c.destination); n.start(t + 0.02); n.stop(t + 0.7)
    for (const [dt, amp] of [[0.85, 0.5], [1.07, 0.38], [1.9, 0.45], [2.14, 0.33]]) {                      // the heart, double-beating, settling
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(75, t + dt); o.frequency.exponentialRampToValueAtTime(38, t + dt + 0.14)
      og.gain.setValueAtTime(0.0001, t + dt); og.gain.exponentialRampToValueAtTime(amp, t + dt + 0.02); og.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.2); o.connect(og); og.connect(c.destination); o.start(t + dt); o.stop(t + dt + 0.22)
    }
  }
  function silence() { try { keep.forEach(s => s.stop()) } catch (_) {} }

  // ── painting ──────────────────────────────────────────────────────────────────────────────────────────
  // No turning. Grey-green water fades in over the whole screen, abstract and blurred; then the view sinks, slowly, and the underside of the
  // surface is above: not waves seen from the side, but the bright rippling ceiling of the water, with the hull of a curragh on it, seen from
  // below, dark and ribbed, wobbling with the ripples. Then the sinking, the gasp, and black: the cabin's own waking takes over from there.
  let black = 0
  // the eyes opening, after the gasp (onWake): [ms, half-height as a fraction of the screen]; a flutter, another, and open
  const wake = { asked: false, ready: false, t0: null }, WAKE_MS = 3100
  const LIDS = [[0, 0], [260, 0.035], [410, 0], [580, 0], [820, 0.1], [960, 0], [1150, 0], [2900, 0.95]]
  const lids = (ms) => { for (let i = 1; i < LIDS.length; i++) if (ms < LIDS[i][0]) { const [a, ha] = LIDS[i - 1], [b, hb] = LIDS[i]; return lerp(ha, hb, 0.5 - 0.5 * Math.cos(Math.PI * (ms - a) / (b - a))) } return LIDS[LIDS.length - 1][1] }
  const bubbles = []
  for (let i = 0; i < 22; i++) bubbles.push({ x: rnd(i) * LW, y: rnd(i + 5) * LH * 1.2, s: rnd(i + 9) * 0.8 + 0.4, ph: rnd(i + 20) * 6.28 })
  const sgn = Math.sign
  function paintCeiling(t, cb) {                                                  // the underside of the surface: bright, with slow cells of light and shade
    const fade = 30
    for (let y = 0; y < cb; y += 3) {
      const a = Math.min(1, (cb - y) / fade)
      g.fillStyle = `rgba(214,228,232,${(0.96 * a).toFixed(3)})`; g.fillRect(0, y, LW, 3)
      for (let x = 0; x < LW; x += 3) {
        const f = Math.sin(x * 0.11 + y * 0.07 + t * 0.0011) + Math.sin(x * 0.05 - y * 0.13 - t * 0.0008) + Math.sin((x + y) * 0.09 + t * 0.0015)
        if (f > 1.0) { g.fillStyle = `rgba(255,255,255,${(0.5 * a * Math.min(1, f - 1)).toFixed(3)})`; g.fillRect(x, y, 3, 3) }
        else if (f < -1.0) { g.fillStyle = `rgba(112,140,150,${(0.4 * a * Math.min(1, -1 - f)).toFixed(3)})`; g.fillRect(x, y, 3, 3) }
      }
    }
  }
  // The curragh from below, plainly a boat: long and narrow, its bow drawn to a lifted point, the stern squarer; tarred canvas
  // over laths, the keel strip down the middle and the ribs across it, light catching the gunwales. Just the hull. The ripples
  // only sway it.
  function paintHull(t, hx, hy, k) {
    const LX = 38 * k, LY = 6.5 * k, N = 40
    const half = (u) => u >= 0 ? LY * (1 - Math.pow(u, 2.1)) * (1 - 0.1 * u) : LY * (1 - Math.pow(-u, 4.5))   // bow (u > 0) fine, stern blunt
    const edge = (s) => { const pts = []; for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N; pts.push([u * LX, s * half(u)]) } return pts }
    const top = edge(-1), bot = edge(1).reverse()
    const outline = () => { g.beginPath(); top.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); bot.forEach(([x, y]) => g.lineTo(x, y)); g.closePath() }
    g.save(); g.translate(hx, hy); g.rotate(-0.1 + Math.sin(t * 0.0006) * 0.025); g.translate(Math.sin(t * 0.0019) * 0.8, 0)
    g.fillStyle = 'rgba(235,246,248,.32)'; g.save(); g.scale(1.06, 1.35); outline(); g.fill(); g.restore()     // the light round its edge
    g.fillStyle = '#0b1317'; outline(); g.fill()
    g.save(); outline(); g.clip()
    const sh = g.createLinearGradient(0, -LY, 0, LY); sh.addColorStop(0, 'rgba(120,145,152,.45)'); sh.addColorStop(0.3, 'rgba(40,58,64,.15)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(0.7, 'rgba(40,58,64,.15)'); sh.addColorStop(1, 'rgba(120,145,152,.45)')
    g.fillStyle = sh; g.fillRect(-LX, -LY, LX * 2, LY * 2)                                                      // round-bellied: pale towards the gunwales
    g.strokeStyle = 'rgba(78,100,108,.55)'; g.lineWidth = 1
    for (let i = 1; i < 15; i++) { const u = -0.94 + i * 0.13, x = u * LX, w = half(u); g.beginPath(); g.moveTo(x + 1.2 * k, -w); g.quadraticCurveTo(x - 1.4 * k, 0, x + 1.2 * k, w); g.stroke() }   // the ribs
    g.strokeStyle = 'rgba(150,172,178,.6)'; g.lineWidth = Math.max(1, 1.1 * k); g.beginPath(); g.moveTo(-LX * 0.98, 0); g.lineTo(LX * 0.97, 0); g.stroke()       // the keel strip
    g.restore()
    g.strokeStyle = 'rgba(205,222,226,.55)'; g.lineWidth = 1; g.beginPath(); top.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke()    // the gunwales, catching the light
    g.beginPath(); edge(1).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke()
    g.restore()
  }
  function paintWater(t, cam, hk) {
    const cb = lerp(-34, LH * 0.3, cam), dark2 = 0.5 * p2
    const gr = g.createLinearGradient(0, cb, 0, cb + LH * 1.35)
    gr.addColorStop(0, '#a9bcc2'); gr.addColorStop(0.12, '#7f9aa4'); gr.addColorStop(0.4, '#425d6a'); gr.addColorStop(0.8, '#1b2f3b'); gr.addColorStop(1, '#0b1820')
    g.fillStyle = gr; g.fillRect(0, 0, LW, LH)
    g.globalCompositeOperation = 'lighter'
    const sh = g.createLinearGradient(0, cb, 0, cb + LH * 1.1); sh.addColorStop(0, 'rgba(190,208,214,.15)'); sh.addColorStop(1, 'rgba(190,208,214,0)'); g.fillStyle = sh
    for (let k = -3; k <= 6; k++) {                                                                                       // soft shafts of light, wide and far apart
      const x = k * 20 + Math.sin(t * 0.00035 + k * 1.7) * 8, w = 5 + 3 * Math.sin(k * 2.3 + t * 0.0006)
      g.beginPath(); g.moveTo(x - w, cb); g.lineTo(x + w, cb); g.lineTo(x * 1.5 + w * 4, cb + LH * 1.1); g.lineTo(x * 1.5 - w * 4, cb + LH * 1.1); g.fill()
    }
    for (let i = 0; i < 6; i++) {                                                                                         // slow haze, drifting at different depths
      const cx = ((rnd(i + 40) * LW * 1.6 + t * 0.003 * (0.4 + rnd(i + 50))) % (LW * 1.6)) - LW * 0.3, cy = LH * (0.1 + rnd(i + 60) * 0.9), rr = 38 + rnd(i + 70) * 34
      const hz = g.createRadialGradient(cx, cy, 0, cx, cy, rr); hz.addColorStop(0, 'rgba(120,150,160,.10)'); hz.addColorStop(1, 'rgba(120,150,160,0)'); g.fillStyle = hz; g.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr)
    }
    g.globalCompositeOperation = 'source-over'
    if (cb > 0) { paintCeiling(t, cb); paintHull(t, LW / 2 - 3 + Math.sin(t * 0.0004) * 3, cb * 0.5, hk) }
    const camShift = cam * LH * 0.7
    for (let L = 0; L < 3; L++) {                                                                                         // marine snow, in three depths so the sinking reads
      const n = [44, 22, 8][L], f = [0.5, 1, 1.7][L], sz = [1, 1, 3][L], al = [0.2, 0.26, 0.13][L]
      for (let i = 0; i < n; i++) {
        const x = rnd(i + L * 100) * LW + Math.sin(t * 0.0006 * f + i) * 2, span = LH * 1.3
        const y = ((rnd(i + L * 100 + 3) * span + t * 0.003 * f + camShift * f) % span + span) % span - LH * 0.1
        g.fillStyle = `rgba(205,222,228,${al})`; g.fillRect(R(x), R(y), sz, sz)
      }
    }
    for (const b of bubbles) { const bxp = b.x + Math.sin(t * 0.002 + b.ph) * 3; g.fillStyle = 'rgba(225,238,242,.4)'; g.fillRect(R(bxp), R(b.y), b.s > 0.9 ? 2 : 1, b.s > 0.9 ? 2 : 1) }
    g.fillStyle = `rgba(4,12,18,${Math.min(0.95, 0.38 * (1 - cam) + dark2).toFixed(3)})`; g.fillRect(0, 0, LW, LH)       // deeper and darker as the strength goes
  }

  function frame(t) {
    if (closed) return
    const dt = Math.min(64, t - last); last = t; const el = t - t0
    const sink = ease((el - B) / (C - B - 400)); p2 = ease((el - B - 3000) / (C - B - 2600))      // (sinking first; the dark comes after)
    const cam = 1 - sink, fade = ease(el / A), gasping = el >= C
    const hk = (0.3 + 0.95 * cam) * (1 - 0.35 * p2) * (1 + 0.035 * Math.sin(el * 0.0042) * (1 - sink))       // the hull close above, rising and falling; then it slips away
    const speed = Math.max(0, (cam - lastCam) / Math.max(1, dt) * 1000); lastCam = cam
    for (const b of bubbles) { b.y -= (6 + b.s * 10) * dt / 1000; if (b.y < -4) { b.y = LH + Math.random() * 20; b.x = Math.random() * LW } }
    if (gWh && c) gWh.gain.value = Math.min(0.1, speed * 0.5)
    if (el > nextBubble && el < C) { bubble(); nextBubble = el + 500 + Math.random() * 1100 }
    if (gasping && !gasped) { gasped = true; gasp() }
    black = Math.max(ease((el - C - 250) / 1100), 0.85 * ease((el - C + 900) / 1500))      // (the dark has nearly closed already as he goes)
    if (onWake) {                                                                    // waking into the morning, not into black
      black = Math.min(black, 0.3)                                                 // (the water stays, dim, round the edges)
      if (!wake.asked && el > C - 1800) { wake.asked = true; Promise.resolve().then(onWake).catch(() => {}).then(() => { wake.ready = true }) }
      if (wake.t0 == null && wake.ready && el > C + 200) { wake.t0 = el; root.style.background = 'transparent' }
    }

    g.imageSmoothingEnabled = true
    paintWater(t, cam, hk)
    g.fillStyle = `rgba(4,10,14,${(1 - fade).toFixed(3)})`; g.fillRect(0, 0, LW, LH)                                          // it fades in over everything
    if (black > 0) { g.fillStyle = `rgba(0,0,0,${black.toFixed(3)})`; g.fillRect(0, 0, LW, LH) }
    ctx.imageSmoothingEnabled = true
    const blur = 2.2 * dpr, canBlur = 'filter' in ctx
    if (canBlur) ctx.filter = `blur(${blur.toFixed(1)}px)`
    ctx.drawImage(lo, 0, 0, LW, LH, 0, 0, cv.width, cv.height)
    if (canBlur) ctx.filter = 'none'
    const v = ctx.createRadialGradient(cv.width / 2, cv.height * 0.5, cv.height * 0.2 * (1 - 0.85 * p2), cv.width / 2, cv.height * 0.5, cv.height * (0.72 - 0.3 * p2)); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(1,4,7,${(0.5 + (onWake ? 0.2 : 0.5) * p2).toFixed(2)})`); ctx.fillStyle = v; ctx.fillRect(0, 0, cv.width, cv.height)
    if (wake.t0 != null) {                                                           // the eyes open on the room: cut out of the dream
      const we = el - wake.t0, h = lids(we) * cv.height, cy = cv.height * 0.48, m = 60 * dpr
      if (h > 0.5) {
        ctx.save(); ctx.globalCompositeOperation = 'destination-out'; if (canBlur) ctx.filter = `blur(${(10 * dpr).toFixed(1)}px)`
        ctx.beginPath(); ctx.moveTo(-m, cy); ctx.quadraticCurveTo(cv.width / 2, cy - 2 * h, cv.width + m, cy); ctx.quadraticCurveTo(cv.width / 2, cy + 2 * h, -m, cy); ctx.closePath(); ctx.fill()
        ctx.restore()
      }
      root.style.opacity = String(1 - ease((we - 1900) / 1100))                       // the water round the edges goes too
      if (we > WAKE_MS) { finish(); return }
    } else if (el > E && !onWake) { finish(); return }
    else if (el > E + 6000) { finish(); return }                                     // (a scene that never said it was ready)
    raf = requestAnimationFrame(frame)
  }

  const onResize = () => fit(); addEventListener('resize', onResize)
  cv.addEventListener('pointerdown', () => ctxOf(scene))
  function finish() {
    if (closed) return
    closed = true; removeEventListener('resize', onResize); cancelAnimationFrame(raf); silence()
    root.classList.add('off'); setTimeout(() => root.remove(), 850)
    if (scene) { scene._dreamOpen = false; scene.events?.off?.('shutdown', finish); scene.joystick?.showDirections?.() }
    onDone?.(result)
  }
  bx.onclick = () => { result.skipped = true; finish() }      // (kept for a caller that shows it; the dream itself does not)
  if (scene) { scene._dreamOpen = true; scene.joystick?.hideDirections?.(); scene.events?.once?.('shutdown', finish) }
  fit(); raf = requestAnimationFrame(frame)
  return { close: finish, get elapsed() { return performance.now() - t0 } }
}
