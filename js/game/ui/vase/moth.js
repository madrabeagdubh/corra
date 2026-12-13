// moth.js
// Location: js/game/ui/vase/moth.js
//
// The moth at Fergus's candle (vaseToy.js). It lives in the table's own frame (X right, Y up, Z toward you; the wall is
// Z = -WD, the table top Y = -VH), which does not turn with the vase, so it stays with the candle as the vase is turned.
//
// How it goes about it, as moths at a flame do:
//   orbit    loops round the flame, never quite steady: the radius and height wander, the turn now one way, now the other,
//            and little jinks every fraction of a second
//   dart     straight in at the flame, a brush that makes it gutter, and flung out again
//   rest     off to the wall or the table to sit, wings folded, a twitch now and then; then up again
//   leave    the candle out (or near out), it wanders off left, toward the fire's glow, and is gone; it comes back
//            a while after the candle is lit again
//
// What it throws: the candle is a point of light very near it, so its shadow, cast on the wall behind or the table, is far
// bigger than it is and wheels and flutters huge across the limewash, softer the bigger it is. It is drawn itself as a few
// pixels: lit warm on the side toward the flame, dark when the flame is behind it, the thin edges of its wings glowing then.
//
//   const moth = createMoth({ WD, VH, brush, tick })    brush(k): it touched the flame (k 0..1); tick(): it knocked something
//   moth.update(dt, t, L, flameK)      L: the flame, { x, y, z } in the table's frame; flameK: how strongly it burns
//   moth.paintShadow(g, projT, L, flameK)
//   moth.addTo(list, projT, L, flameK) its pixels, for the scene's own depth-sorted list ({ z, x, y, w, h, c, a })
//   moth.state                          (for looking at: { p, mode })
// ?moth=0 has no moth.

const R = Math.round
const rnd = (a, b) => a + Math.random() * (b - a)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function createMoth({ WD = 46, VH = 46, brush = () => {}, tick = () => {} } = {}) {
  if (new URLSearchParams(location.search).get('moth') === '0') return null
  const p = { x: -24 + rnd(-8, 8), y: -VH + 26, z: 30 + rnd(-6, 6) }, v = { x: 0, y: 0, z: 0 }
  const o = { th: rnd(0, 6.28), w: rnd(2.5, 5) * (Math.random() < 0.5 ? -1 : 1), r: 8, rT: 8, h: 1, hT: 1 }
  let mode = 'orbit', until = 0, nextJink = 0, flap = rnd(0, 6.28), restSpot = null, lastRest = -1e9
  let dartTo = null, darts = 0, brushed = false, litSince = 0, twitch = 0, alpha = 1, heading = 0, t0 = null, restUntil = 0

  function pick(t, L, flameK) {                       // what next, once an orbit has run its time
    const u = Math.random()
    if (u < 0.3) { mode = 'dart'; darts = 1 + (Math.random() < 0.4 ? 1 : 0); aimDart(L); until = t + 700; return }
    if (u < 0.55 && t - lastRest > 9000) {
      mode = 'rest'; restSpot = null; until = t + 9000
      const wall = Math.random() < 0.6
      restSpot = wall ? { x: L.x + rnd(-16, 20), y: -VH + rnd(10, 38), z: -WD + 0.5, wall: true }
                      : { x: L.x + (Math.random() < 0.5 ? -1 : 1) * rnd(7, 16), y: -VH + 0.4, z: L.z + rnd(-10, 4), wall: false }
      return
    }
    mode = 'orbit'; until = t + rnd(2500, 7000)
    if (Math.random() < 0.5) o.w = -o.w
    o.w = Math.sign(o.w) * rnd(2.2, 6); o.rT = rnd(3.5, 12); o.hT = Math.random() < 0.75 ? rnd(-4, 4) : rnd(4, 10)
  }
  function aimDart(L) {
    const a = rnd(0, 6.28); dartTo = { x: L.x + Math.cos(a) * 1.2, y: L.y + rnd(-1, 2.5), z: L.z + Math.sin(a) * 1.2 }; brushed = false
  }

  function update(dt, t, L, flameK) {
    if (t0 === null) { t0 = t; until = t + rnd(2000, 5000) }
    const s = Math.min(0.05, dt / 1000)
    flap += dt * 0.001 * 6.283 * (mode === 'rest' && restSpot?.at ? 0 : rnd(17, 25))
    // the candle out: away toward the fire; lit again a while, back in from the left
    if (flameK < 0.25 && mode !== 'leave' && mode !== 'away') { mode = 'leave'; restSpot = null }
    if (mode === 'away') {
      if (flameK > 0.8) { litSince ||= t; if (t - litSince > 2600) { p.x = -78; p.y = -VH + rnd(18, 40); p.z = rnd(0, 30); v.x = 30; v.y = 0; v.z = 0; mode = 'orbit'; until = t + rnd(3000, 6000); alpha = 1 } }
      else litSince = 0
      return
    }
    let T = null, K = 40, D = 7, jink = 1
    if (mode === 'leave') {
      T = { x: -95, y: -VH + 30, z: 0 }; K = 8; D = 3
      if (p.x < -72) { mode = 'away'; litSince = 0; return }
    } else if (mode === 'orbit') {
      if (flameK < 0.6) { o.rT = Math.max(o.rT, 13) }                        // a guttering flame unsettles it
      o.th += o.w * s; o.r += (o.rT - o.r) * s * 1.5; o.h += (o.hT - o.h) * s * 1.2
      T = { x: L.x + o.r * Math.cos(o.th), y: L.y + o.h + 2 * Math.sin(o.th * 2.3), z: L.z - 0.35 * o.r + o.r * 0.85 * Math.sin(o.th) }      // (a little to the wall side of it: that is where it throws its shadow)
      if (t > until) pick(t, L, flameK)
    } else if (mode === 'dart') {
      T = dartTo; K = 95; D = 9; jink = 0.4
      const d = Math.hypot(p.x - L.x, p.y - L.y, p.z - L.z)
      if (!brushed && d < 2.6) { brushed = true; brush(0.6 + 0.4 * Math.random()) }
      if (brushed || t > until) {                                             // flung off, and maybe in again
        const a = rnd(0, 6.28); v.x += Math.cos(a) * 55; v.z += Math.sin(a) * 55; v.y += rnd(10, 40)
        if (--darts > 0) { aimDart(L); until = t + 900 } else { mode = 'orbit'; until = t + rnd(2000, 5000); o.rT = rnd(8, 15) }
      }
    } else if (mode === 'rest') {
      if (!restSpot.at) {
        T = restSpot; K = 22; D = 6; jink = 0.5
        if (Math.hypot(p.x - restSpot.x, p.y - restSpot.y, p.z - restSpot.z) < 1.3) { restSpot.at = t; restUntil = t + rnd(2500, 7500); p.x = restSpot.x; p.y = restSpot.y; p.z = restSpot.z; v.x = v.y = v.z = 0; tick() }
        else if (t > until) { mode = 'orbit'; until = t + 3000 }
      } else {
        if (Math.random() < dt / 1400) twitch = 160                         // a shiver of the wings, now and then
        twitch = Math.max(0, twitch - dt)
        if (t > restUntil) {                                                   // up again, off the wall or the table
          lastRest = t; mode = 'orbit'; until = t + rnd(3000, 6000)
          if (restSpot.wall) { v.z = 35; v.y = 12 } else { v.y = 40 }
          v.x += rnd(-15, 15); restSpot = null
        }
        return
      }
    }
    // steer for the point: a spring, with the jinks that make a moth a moth
    v.x += ((T.x - p.x) * K - v.x * D) * s; v.y += ((T.y - p.y) * K - v.y * D) * s; v.z += ((T.z - p.z) * K - v.z * D) * s
    if (t > nextJink) { nextJink = t + rnd(50, 140); const m = rnd(15, 55) * jink; v.x += rnd(-1, 1) * m; v.y += rnd(-1, 1) * m * 0.8; v.z += rnd(-1, 1) * m }
    const sp = Math.hypot(v.x, v.y, v.z), MAX = mode === 'dart' ? 90 : 70
    if (sp > MAX) { v.x *= MAX / sp; v.y *= MAX / sp; v.z *= MAX / sp }
    p.x += v.x * s; p.y += v.y * s; p.z += v.z * s
    // what it cannot fly through: the wall, the table, the vase (round, at the origin), the flame's heart
    if (p.z < -WD + 0.5) { p.z = -WD + 0.5; if (v.z < -12) tick(); v.z = Math.abs(v.z) * 0.4 }
    if (p.y < -VH + 0.4) { p.y = -VH + 0.4; if (v.y < -12) tick(); v.y = Math.abs(v.y) * 0.4 }
    if (p.y > 30) v.y -= 200 * s
    { const rr = Math.hypot(p.x, p.z); if (rr < 19 && p.y < 6) { p.x *= 19 / rr; p.z *= 19 / rr; v.x += p.x / rr * 20; v.z += p.z / rr * 20 } }
    { const dx = p.x - L.x, dy = p.y - L.y, dz = p.z - L.z, d = Math.hypot(dx, dy, dz); if (d < 1.1 && d > 0) { p.x = L.x + dx / d * 1.1; p.y = L.y + dy / d * 1.1; p.z = L.z + dz / d * 1.1 } }
    if (Math.hypot(v.x, v.z) > 4) heading = Math.atan2(v.z, v.x)
  }

  // its outline, in the table's frame: the body, and each wing as a little triangle, raised or lowered by the beat
  function shape() {
    const hx = Math.cos(heading), hz = Math.sin(heading), lx = -hz, lz = hx          // along it; across it
    const at = restSpot?.at, wall = at && restSpot.wall
    let up, span
    if (at) { up = 0; span = twitch > 0 ? 0.9 + 0.5 * Math.sin(twitch * 0.08) : 0.75 }    // folded, a delta, on its perch
    else { const b = Math.sin(flap); up = b * 1.1; span = 1.3 * (0.75 + 0.25 * Math.abs(Math.cos(flap))) }
    if (wall) {                                                                          // on the wall: flat against it, head up
      return { body: [[p.x, p.y + 0.6, p.z], [p.x, p.y - 0.5, p.z]],
               wings: [[[p.x, p.y + 0.5, p.z], [p.x - span, p.y - 0.6, p.z], [p.x, p.y - 0.4, p.z]], [[p.x, p.y + 0.5, p.z], [p.x + span, p.y - 0.6, p.z], [p.x, p.y - 0.4, p.z]]] }
    }
    const f = [p.x + hx * 0.6, p.y, p.z + hz * 0.6], b = [p.x - hx * 0.5, p.y, p.z - hz * 0.5]
    const wing = (sg) => [f, [p.x + sg * lx * span - hx * 0.35, p.y + up, p.z + sg * lz * span - hz * 0.35], b]
    return { body: [f, b], wings: [wing(1), wing(-1)] }
  }

  // where a point's shadow lands, cast from the flame: the wall behind or the table, whichever the ray meets first
  function cast(L, P) {
    const dx = P[0] - L.x, dy = P[1] - L.y, dz = P[2] - L.z
    let t = Infinity
    if (dz < -1e-3) t = Math.min(t, (-WD - L.z) / dz)
    if (dy < -1e-3) t = Math.min(t, (-VH - L.y) / dy)
    if (!isFinite(t) || t <= 1) return null
    return { x: L.x + dx * t, y: L.y + dy * t, z: L.z + dz * t, t }
  }
  const sc = document.createElement('canvas'), sg = sc.getContext('2d')
  function paintShadow(g, projT, L, flameK) {
    if (mode === 'away' || flameK < 0.05) return
    const W = g.canvas.width, H = g.canvas.height
    if (sc.width !== W || sc.height !== H) { sc.width = W; sc.height = H }
    const c = cast(L, [p.x, p.y, p.z]); if (!c || c.t > 32) return
    const sh = shape(), poly = (pts) => { const q = pts.map(P => cast(L, P)); if (q.some(x => !x)) return null; return q.map(x => projT(x.x, x.y, x.z)) }
    sg.clearRect(0, 0, W, H); sg.fillStyle = '#000'; sg.strokeStyle = '#000'; sg.lineJoin = 'round'
    for (const w of sh.wings) { const q = poly(w); if (!q) continue; sg.beginPath(); q.forEach((e, i) => i ? sg.lineTo(e.x, e.y) : sg.moveTo(e.x, e.y)); sg.closePath(); sg.fill() }
    { const q = poly(sh.body); if (q) { sg.lineWidth = Math.max(1, 0.5 * c.t * 0.5); sg.beginPath(); sg.moveTo(q[0].x, q[0].y); sg.lineTo(q[1].x, q[1].y); sg.stroke() } }
    // the nearer the flame, the bigger and the fainter and softer
    const a = flameK * Math.min(0.95, 3.4 / Math.sqrt(c.t)) * (c.t > 22 ? Math.max(0, 1 - (c.t - 22) / 10) : 1)
    const blur = Math.min(3, 0.18 * (c.t - 1))
    g.save()
    if (blur < 0.5) { g.globalAlpha = a; g.drawImage(sc, 0, 0) }
    else { const n = 6; g.globalAlpha = a * 0.7; g.drawImage(sc, 0, 0); for (let i = 0; i < n; i++) { const an = i / n * 6.283; g.globalAlpha = a * 0.12; g.drawImage(sc, Math.cos(an) * blur, Math.sin(an) * blur) } }
    g.restore()
  }

  // itself: a few pixels, lit on the side toward the flame
  const mix = (c0, c1, k) => `rgb(${R(c0[0] + (c1[0] - c0[0]) * k)},${R(c0[1] + (c1[1] - c0[1]) * k)},${R(c0[2] + (c1[2] - c0[2]) * k)})`
  const DARK = [34, 28, 22], WARM = [236, 210, 150]
  function addTo(list, projT, L, flameK) {
    if (mode === 'away') return
    const d = Math.hypot(p.x - L.x, p.y - L.y, p.z - L.z) || 1
    const lightK = Math.max(0.12, flameK * clamp(1.5 - d / 34, 0.12, 1))
    const face = clamp(0.5 + 0.5 * (L.z - p.z) / d, 0, 1)                          // 1: we see the side the flame is on
    const col = mix(DARK, WARM, lightK * (0.22 + 0.78 * face))
    const sh = shape(), q0 = projT(p.x, p.y, p.z)
    const out = [{ z: q0.zr, x: q0.x, y: q0.y, w: 1, h: 1, c: col, a: alpha }]
    const rim = face < 0.4 && lightK > 0.5 && !restSpot?.at                           // the flame behind it: its wing edges glow
    for (const w of sh.wings) {
      const tip = projT(...w[1]), mx = (q0.x + tip.x) / 2, my = (q0.y + tip.y) / 2
      out.push({ z: q0.zr, x: mx, y: my, w: 1, h: 1, c: col, a: alpha * 0.9 })
      out.push({ z: q0.zr, x: tip.x, y: tip.y, w: 1, h: 1, c: rim ? '#ffe2a0' : col, a: alpha * (rim ? 0.85 : 0.6) })
    }
    const seen = new Set()
    for (const it of out) { const k = R(it.x) + ',' + R(it.y); if (seen.has(k)) continue; seen.add(k); list.push(it) }
  }

  return { update, paintShadow, addTo, get state() { return { p: { ...p }, mode, resting: !!restSpot?.at } } }
}
