// brat.js
// Location: js/game/effects/brat.js
//
// The brat: Fergus's old cloak, undyed grey-brown wool, fringed, with its hood. One piece of cloth, closed round the champion's
// shoulders and arms, pinned at his throat with a thorn, and open below it in a V: his léine shows down the front, and between his
// legs the inside of the back of it. Over armour it is worn open, unpinned, its hood down on his shoulders, so the armour shows.
// With his sword out, it is flung back off his sword shoulder (and falls back when he puts it away). It is an item ('brat', in the
// inventory's cloak slot): equipped, he wears it outdoors and underground, and takes it off in a place of hospitality (a scene whose
// hospitality() is true: Fergus's cabin, the hall), with the flourishes at the door. PGR draws it with him, through
// drawWeaponOverlay: what is behind him in 'behind', what is in front in 'front'.
//
// The cloth is a sheet round him: its top edge goes round his neck and shoulders, its hem round his calves, and each strip of it is
// drawn behind him or in front of him by where it is round him (seen from behind, the other way about). So it can turn round him.
//
// Putting it on, his signature move, the pirouette: he carries it out folded over his arm; his hand flings it out by the collar as he
// turns, the cloak flying from it, and brings the collar round onto his shoulders; the hem flies out after him (the faster it turns,
// the higher and wider), swings back, and settles with a ripple; the hood comes up as it lands, and the thorn pins it. Taking it off: unpinned, and the turn the other way carries it off him (brat.offStyle: 'swept',
// 'flung' or 'caught'). Walking: the hem trails, lifts when he hurries, stirs in the wind outdoors, and swings out when he turns;
// walking side-on (east or west) the cloak turns a quarter round him, its opening to the way he goes and its hood in profile.
// It is drawn at his own pixel size, so it is pixels, as he is.
//
//   brat.enterScene(scene)    as a scene begins: 'on' (out of a place of hospitality: put it on), 'off' (into one: take it off),
//                             or null (as it was); the scene plays the flourish (perspectiveScene.js _bratEnter)
//   brat.putOn(side)          on, with the pirouette (side: which way he turns, 1 or -1)
//   brat.putOff(side, done)   off: unpinned and turned off him (offStyle); done() when it is off
//   brat.takeOff()            off at once (hung on the peg)
//   brat.draw(pgr, x, y, tileW, phase)   from drawWeaponOverlay; phase 'behind' | 'front'

const P = Math.PI, N = 9                                                       // N: springs along the hem (walking)
const WOOL = '#6e6455', WOOL_SH = '#62594b', WOOL_DK = '#4a4339', WOOL_LT = '#8c826f', SHADE = '#3b352c', FRINGE = '#9a8f7a', THORN = '#d9cfae'
const REST_GAP = 0.26 * P                                                      // half the opening at the hem, in front
const SETTLE = 1300                                                            // the ripple, dying away after it lands

const ease = (u) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u)
const ring = (u, f = 9, d = 5) => u <= 0 ? 1 : Math.exp(-d * u) * Math.cos(f * u)          // 1 → 0, overshooting (u in seconds)
const seg = (t, a, b) => ease((t - a) / (b - a))
const lerp = (a, b, u) => a + (b - a) * u
const nearSide = (a) => {                                                     // the nearest angle to a where his hand rests at his side, a little in front
  let best = 0, bd = 1e9
  for (const base of [0.68 * P, -0.68 * P]) { const k = Math.round((a - base) / (2 * P)), c = base + 2 * P * k; if (Math.abs(c - a) < bd) { bd = Math.abs(c - a); best = c } }
  return best
}
// Taking it off. Each: how long; rot(t), how far round him it has turned (the hem trails it, and flies out with its speed); and the rest
// of it at t: gt (the collar open at the throat: unpinned), cr (the collar let go of his shoulders: 0 on them, 1 flying with the hem),
// cty (the collar lifted), ga (the collar gathered into his hand), ang/reach/drop (where his hand is: round him, how far out, how low),
// hg (the hem gathered into a fold over his arm), dx (away to the side), alpha, and the hood (up, dy, behind his head, gone).
const OFF = {
  // unpinned, and swept off him one-handed in the turn: his hand takes the collar out from his shoulder, the cloak flying from it like
  // a banner, then brings it in to his side, where it falls into a fold over his arm
  swept: {
    end: 1750,
    rot: (t) => keyAt([[0, 0], [180, 0.12 * P], [900, -1.75 * P], [1150, -1.92 * P]], t)[0],
    at(t, rot) {
      const ga = seg(t, 300, 650), home = seg(t, 900, 1150)
      return { gt: 0.22 * P * seg(t, 0, 180), ga, ang: lerp(rot - 0.5 * P, nearSide(rot - 0.5 * P), home), reach: ga * (1 - 0.8 * home), drop: home,
        hg: seg(t, 950, 1200), alpha: 1 - seg(t, 1500, 1750), hood: { up: 1 - seg(t, 300, 520), behind: t > 300, gone: ga > 0.6 } }
    },
  },
  // unpinned, and spun off: faster and faster, until it flies off his shoulders, a disc, and on across the room to the peg
  flung: {
    end: 1150,
    rot: (t) => t < 180 ? 0.12 * P * ease(t / 180) : t < 700 ? 0.12 * P - 1.92 * P * ((t - 180) / 520) ** 2 : -1.8 * P - 23.2 * (t - 700) / 1000,
    at(t) {
      const r = Math.min(1, Math.max(0, (t - 650) / 400)) ** 2
      return { gt: 0.22 * P * seg(t, 0, 180), cr: r, cty: -16 * r, dx: 26 * seg(t, 750, 1150), alpha: 1 - seg(t, 850, 1150), hood: { up: 1, dy: -16 * r, behind: r > 0.02 } }
    },
  },
  // unpinned, spun off his shoulders, and caught by a corner as it flies; it swings down into a fold over his arm
  caught: {
    end: 1750,
    rot: (t) => { if (t < 700) return OFF.flung.rot(t); const d = Math.min(0.3, (t - 700) / 1000); return -1.8 * P - 23.2 * (d - d * d / 0.6) },
    at(t, rot) {
      const r = 0.6 * seg(t, 650, 900), ga = seg(t, 850, 1050), home = seg(t, 950, 1150)
      return { gt: 0.22 * P * seg(t, 0, 180), cr: r, cty: -8 * r, ga, ang: lerp(rot - 0.5 * P, nearSide(rot - 0.5 * P), home), reach: ga * (1 - 0.8 * home), drop: home,
        hg: seg(t, 1000, 1250), alpha: 1 - seg(t, 1500, 1750), hood: { up: 1 - seg(t, 650, 900), dy: -8 * r, behind: t > 650, gone: ga > 0.35 } }
    },
  },
}

// Putting it on (fields as for OFF): off his arm, flung out by the collar, round him in the turn, and onto his shoulders
// (the dev URL can tune the throw: &bend=0.3 how far he bends first, &jerk=0.22 how far he jerks back, &turn=0 to keep his body
// facing you while the cloak goes round)
const TQ = new URLSearchParams(typeof location !== 'undefined' ? location.search : '')
const BEND = Number(TQ.get('bend')) || 0.3, JERK = Number(TQ.get('jerk')) || 0.22, TURN = TQ.get('turn') !== '0'
const ON = {
  end: 1400,
  keys: [[0, 0], [140, -0.1 * P], [220, 0.1 * P], [1000, 2.05 * P], [1200, 1.85 * P], [1400, 2 * P]],      // (a little back as he bends; then the jerk starts the turn)
  rot: (t) => keyAt(ON.keys, t)[0],
  at(t, rot) {
    const out = seg(t, 140, 300), on = seg(t, 700, 1000)                        // (on his arm till the jerk of his body throws it out: bodyLean)
    return { gt: 0.22 * P * (1 - seg(t, 1050, 1250)), ga: 1 - on, ang: lerp(nearSide(0.5 * P), rot + 0.5 * P, out), reach: lerp(0.2, 1, out), drop: 1 - out,
      hg: 1 - seg(t, 140, 280), alpha: seg(t, 0, 40), hood: { up: seg(t, 900, 1150), behind: t < 1150, gone: t < 850 } }
  },
}

function keyAt(keys, t) {
  if (t <= keys[0][0]) return keys[0].slice(1)
  if (t >= keys[keys.length - 1][0]) return keys[keys.length - 1].slice(1)
  let i = 0; while (t > keys[i + 1][0]) i++
  const [t0, ...a] = keys[i], [t1, ...b] = keys[i + 1], u = ease((t - t0) / (t1 - t0))
  return a.map((v, j) => v + (b[j] - v) * u)
}

class Brat {
  constructor() {
    this.o = Array.from({ length: N }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }))
    this.back = null; this.front = null; this.prev = null; this.view = null; this.t = performance.now(); this.anim = null
    this.V = 0; this.Vv = 0                                                    // how far round him the whole cloak is turned to the camera (side-on: -PI/2)
    this.offStyle = 'swept'
    this.cm = 0; this.cmv = 0                                                  // his sword out: 1, the cloak flung back off his sword shoulder
    this.armoured = false
    this.on = false; this.eqWas = null; this.lastHosp = undefined
  }
  equipped(scene) { return scene?.player?.inventory?.getEquippedItem?.('cloak')?.subtype === 'cloak' }
  worn(pgr) {
    if (this.scene && pgr.scene !== this.scene) return false                  // (the scene he has just left, fading out: it is with him in the new one)
    const eq = this.equipped(pgr.scene)
    if (eq !== this.eqWas) { this.eqWas = eq; this.on = eq && !pgr.scene?.hospitality?.(); this.anim = null }      // put on, or taken off, in the pack
    return eq && this.on
  }
  enterScene(scene) {
    const hosp = !!scene?.hospitality?.(), eq = this.equipped(scene), prev = this.lastHosp
    this.lastHosp = hosp; this.eqWas = eq; this.anim = null; this.scene = scene
    if (eq && prev === true && !hosp) { this.on = false; return 'on' }        // out of the door: it goes on, on the step
    if (eq && prev === false && hosp) { this.on = true; return 'off' }        // in at the door: it comes off
    this.on = eq && !hosp
    return null
  }
  putOn(side = 1) {
    this.on = true
    this.anim = { dir: 'on', side, t0: performance.now() }
    this.o.forEach(q => { q.x = q.y = q.vx = q.vy = 0 })
  }
  putOff(side = 1, done = null) {
    if (!this.on) { done?.(); return }
    this.anim = { dir: 'off', side, t0: performance.now(), done, style: OFF[this.offStyle] ? this.offStyle : 'swept' }
  }
  takeOff() { this.on = false; this.anim = null }
  // His body in the pirouette's first moment, the impetus of the throw: he bends away from the side it is to fly out to, the cloak
  // gathered on his arm, a little down into his knees; jerks the other way, throwing it out; and comes upright, swaying once. As
  // { rot (radians, about his feet), sy }, or null when there is none (pgrPlayerBoat.js leans the sprite, and this cloth with it).
  bodyLean(pgr) {
    const A = this.anim
    if (!A || A.dir !== 'on') return null
    const t = performance.now() - A.t0, s = A.side * (pgr._facingLeft ? -1 : 1) * (pgr._facingAway ? -1 : 1)      // s: the side of the screen it flies out to
    let r, sy
    if (t < 140) { const u = ease(t / 140); r = -BEND * u; sy = 1 - 0.08 * u }                                  // quick: down and away
    else if (t < 220) { const u = ease((t - 140) / 80); r = lerp(-BEND, JERK, u); sy = lerp(0.92, 1.05, u) }      // and the jerk, the throw
    else if (t < 900) { const u = (t - 220) / 1000; r = JERK * ring(u, 11, 6); sy = 1 + 0.05 * ring(u, 11, 8) }
    else return null
    return { rot: r * s, sy }
  }
  // which way his body faces in the pirouette, turning with the cloak (radians round him, in his own picture's terms: 0 to us, PI away,
  // -PI/2 to his right as drawn): pgrPlayerBoat.js turns the sprite by it, narrowing it side-on and showing his back. null: not turning.
  bodyTurn() {
    const A = this.anim
    if (!TURN || !A || A.dir !== 'on') return null
    const t = performance.now() - A.t0
    return t < ON.end ? A.side * ON.rot(t) : null
  }

  // the walking springs (when no move is playing)
  _step(pgr, dt) {
    const p = pgr._player, ts = pgr.scene?.tileSize || 48
    const left = !!pgr._facingLeft, away = !!pgr._facingAway
    const mirror = (left ? -1 : 1) * (away ? -1 : 1)                           // which way screen-right is, in the picture's own pixels
    let vx = 0, vy = 0
    if (p && this.prev) {
      const dx = (p.logicalX - this.prev.x) / ts, dy = (p.logicalY - this.prev.y) / ts
      if (Math.abs(dx) + Math.abs(dy) < 2) { vx = dx / dt; vy = dy / dt }      // (more than two tiles at once is being placed, not walking)
    }
    if (p) this.prev = { x: p.logicalX, y: p.logicalY }
    const side = !away && pgr._moveDir === 'ew' && !this.anim                  // walking side-on (or stood, after)
    const view = (left ? 1 : 0) + (away ? 2 : 0) + (side ? 4 : 0)
    if (this.view !== null && view !== this.view) {
      this.o.forEach((q, i) => {                                               // he turns: it swings out
        const u = i / (N - 1) * 2 - 1
        q.vx += (view & 1 ? -1 : 1) * (60 + 40 * u); q.vy -= 30 + 25 * Math.abs(u)
      })
      if ((view & 1) !== (this.view & 1) && (view & 4) && (this.view & 4)) this.V = -this.V          // right about: it swings round across his front
    }
    this.view = view
    const Vt = side ? -P / 2 : 0                                               // (the picture is flipped for west: in its own pixels he always faces right)
    this.Vv += (-90 * (this.V - Vt) - 11 * this.Vv) * dt; this.V += this.Vv * dt
    const pose = pgr.scene?.weaponPose?.(), sword = pgr.scene?.player?.inventory?.getEquippedItem?.('rightHand')?.subtype === 'sword'
    const cT = sword && pose && typeof pose === 'object' && !this.anim ? 1 : 0          // (a sword out, being drawn or held)
    this.cmv += (-170 * (this.cm - cT) - 14 * this.cmv) * dt; this.cm += this.cmv * dt          // flung back with a flick (it overshoots, and swings)
    if (this.anim) { this.o.forEach(q => { q.x = q.y = q.vx = q.vy = 0 }); return }
    const now = performance.now() / 1000, wind = pgr.scene?.bratWind ?? 1, speed = Math.hypot(vx, vy)
    this.o.forEach((q, i) => {
      const u = i / (N - 1) * 2 - 1, reach = 0.5 + 0.5 * Math.abs(u)
      const tx = Math.max(-9, Math.min(9, -vx * mirror * 5 * reach)) + wind * Math.sin(now * 1.3 + i * 0.8) * 0.9 * reach
      const ty = -Math.min(7, speed * 2 + Math.abs(vy) * 1.3) * (0.6 + 0.4 * reach) + wind * Math.sin(now * 0.9 + i * 1.3) * 0.5
      q.vx += (-52 * (q.x - tx) - 6.2 * q.vx) * dt; q.vy += (-52 * (q.y - ty) - 6.2 * q.vy) * dt
      q.x += q.vx * dt; q.y += q.vy * dt
    })
  }

  // where the cloth is now: { a0, a1 (its collar, round him: 0 behind him, ±PI at his throat), h0, h1 (its hem), rx, lift, ty, rot,
  // wave } and the hood { up, dy }, from the move playing (or at rest). Returns null when it has come off.
  _state(now) {
    const A = this.anim
    const rest = { a0: -P, a1: P, h0: -(P - REST_GAP), h1: P - REST_GAP, rx: 1, lift: 0, ty: 0, rot: 0, wave: null, hood: { up: 1, dy: 0 } }
    if (!A) return rest
    const t = now - A.t0, s = A.side
    const turn = (keys, tt) => {
      const [rot, gt, gh] = keyAt(keys, tt).map((v, j) => j === 0 ? v * s : v)
      const vel = (keyAt(keys, tt + 16)[0] - keyAt(keys, tt - 16)[0]) / 0.032, sp = Math.min(1, Math.abs(vel) / 13)
      const hemRot = keyAt(keys, Math.max(0, tt - 90 - 60 * sp))[0] * s
      return { rot, gt, gh, hemRot, lift: 0.5 * ease(sp * 1.3) + 0.38 * sp ** 5, rx: 1 + 1.9 * ease(sp) }
    }
    if (A.dir === 'on') {
      if (t > ON.end + SETTLE) { this.anim = null; return rest }
      const tt = Math.min(t, ON.end), rot = ON.rot(tt), vel = (ON.rot(tt + 16) - ON.rot(tt - 16)) / 0.032, sp = Math.min(1, Math.abs(vel) / 13)
      const hemRot = ON.rot(Math.max(0, tt - 90 - 60 * sp)), X = ON.at(tt, rot), gt = X.gt, gh = REST_GAP + gt * 0.5, u = (t - ON.end) / 1000
      const wave = u > 0 ? { r: 0.08 * Math.exp(-3 * u) * Math.sin(10 * u), y: (v) => 1.3 * Math.exp(-2.6 * u) * Math.sin(12 * u - 7 * v) } : null
      return { a0: s * rot - (P - gt), a1: s * rot + (P - gt), h0: s * hemRot - (P - gh), h1: s * hemRot + (P - gh),
        rx: 1 + 1.9 * ease(sp), lift: 0.5 * ease(sp * 1.3) + 0.38 * sp ** 5, ty: 0, rot: s * rot, wave, alpha: X.alpha, hg: X.hg,
        hand: X.ga > 0 ? { amt: X.ga, ang: s * X.ang, reach: X.reach, drop: X.drop } : null, hood: X.hood, unpinned: gt > 0.03 * P }
    }
    // off: unpinned, and the turn carries it off him
    const M = OFF[A.style], tt = Math.min(t, M.end)
    if (t >= M.end) return null
    const rot = M.rot(tt), vel = (M.rot(tt + 16) - M.rot(tt - 16)) / 0.032, sp = Math.min(1, Math.abs(vel) / 13)
    const hemRot = M.rot(Math.max(0, tt - 90 - 60 * sp)), X = M.at(tt, rot), gt = X.gt || 0, gh = REST_GAP + gt * 0.5
    const hd = X.hood || {}
    return { a0: s * rot - (P - gt), a1: s * rot + (P - gt), h0: s * hemRot - (P - gh), h1: s * hemRot + (P - gh),
      rx: 1 + 1.9 * ease(sp), lift: 0.5 * ease(sp * 1.3) + 0.38 * sp ** 5, ty: 0, rot: s * rot, wave: null,
      cr: X.cr || 0, cty: X.cty || 0, dx: (X.dx || 0) * s, alpha: X.alpha ?? 1, hg: X.hg || 0,
      hand: X.ga ? { amt: X.ga, ang: s * X.ang, reach: X.reach, drop: X.drop } : null,
      hood: { up: hd.up ?? 1, dy: hd.dy || 0, behind: !!hd.behind, gone: !!hd.gone }, unpinned: gt > 0.03 * P }
  }

  // the two layers, at his own pixel size, on canvases with room round him (the cloth flies out past his sprite)
  _paint(m, S, away) {
    const { w, h } = m, PX = Math.round(w * 0.5), PY = Math.round(h * 0.7), CW = w + 2 * PX, CH = h + PY
    for (const k of ['back', 'front']) if (!this[k] || this[k].width !== CW || this[k].height !== CH) { this[k] = document.createElement('canvas'); this[k].width = CW; this[k].height = CH }
    this.pad = [PX, PY]
    const gb = this.back.getContext('2d'), gf = this.front.getContext('2d')
    for (const g of [gb, gf]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.translate(PX, PY) }
    const cx = m.cx, sY = m.shoulderY, arm = Math.max(m.armL ?? 0, m.armR ?? 0)
    const sh = Math.max((m.shoulderR - m.shoulderL) / 2 + 1.5, arm + 1), R0 = Math.max(((cx - m.shoulderL) * 1.4 + 1) * 1.1, arm + 2.5)
    const hemRest = m.hemY + (m.bottom - m.hemY) * 0.55
    const flip = away ? -1 : 1                                                 // seen from behind, what was in front of him is behind
    const inFront = (d) => d * flip > 0.02

    const mail = this.armoured, cm = this.cm
    if (mail) {                                                                 // over armour: open at the throat, and wider below
      const hd = S.hand ? 1 - S.hand.amt : 1
      S = { ...S, a0: S.a0 + 0.12 * P * hd, a1: S.a1 - 0.12 * P * hd, h0: S.h0 + 0.12 * P * hd, h1: S.h1 - 0.12 * P * hd, unpinned: true }
    }
    if (Math.abs(cm) > 0.002) {                                                // his sword out: its front edge flung back round behind his sword shoulder
      S = { ...S, a1: S.a1 + (0.3 * P - S.a1) * cm, h1: S.h1 + (0.18 * P - S.h1) * cm }
    }
    const V = this.anim ? 0 : this.V                                           // turned to the camera (side-on: -PI/2, opening to his right)
    const k = -Math.sin(V)                                                     // 1: in profile, facing right; 0: facing us
    const body = (a) => 1 - 0.25 * Math.cos(a - V) ** 2                         // he is wider than he is deep: narrower seen side-on
    const dx = S.dx || 0

    // the hood: up over his head (up 0: fallen back to his neck); dy: carried with the cloth; from the front his face looks out of it,
    // in profile out of its side; behind: it has slipped behind his head (coming off)
    const hood = (layer) => {
      const H = S.hood, dy = H.dy || 0, up = H.up ?? 1
      if (H.gone) return
      if (mail) {                                                              // down: lying in a roll at the back of his neck, round with the cloak
        if (S.hand && S.hand.amt > 0.35) return
        const a = V + S.rot, d = -Math.cos(a), g = inFront(d) ? gf : gb
        if ((layer === 'front') !== (g === gf)) return
        const rx = Math.max(3, (m.headR - m.headL) / 2 + 2), x = cx + 0.55 * sh * Math.sin(a) + dx
        g.fillStyle = WOOL_SH; g.beginPath(); g.ellipse(x, sY - 1.5 + dy, rx + 0.5, 3.2, 0, 0, 2 * P); g.fill()
        g.fillStyle = WOOL; g.beginPath(); g.ellipse(x, sY - 3 + dy, rx - 0.5, 1.6, 0, 0, 2 * P); g.fill()
        return
      }
      const front = !away && dy === 0 && !H.behind && up >= 1 && Math.cos(S.rot) > 0.6     // (turned away from us mid-pirouette, its face is round the side)
      const g = layer === 'front' ? gf : gb
      if ((layer === 'front') !== (front || (away && !H.behind))) return
      const hl = Math.min(m.headL, cx - 2) - 2 - 1.5 * Math.max(0, k), hr = Math.max(m.headR, cx + 2) + 2 + 1.5 * Math.max(0, -k)
      const ht = sY - 1 + (m.top - 3 - (sY - 1)) * Math.max(0, up)
      g.save(); g.translate(dx, dy)
      g.fillStyle = WOOL; g.beginPath(); g.moveTo(cx - sh * 0.8, sY + 3); g.lineTo(hl - 1, sY - 1); g.lineTo(hl, ht + 4)
      g.quadraticCurveTo(hl + 0.5, ht, cx - 2 * k, ht - 1); g.quadraticCurveTo(hr - 0.5, ht, hr, ht + 4); g.lineTo(hr + 1, sY - 1); g.lineTo(cx + sh * 0.8, sY + 3); g.lineTo(cx, sY + 4); g.closePath(); g.fill()
      if (ht < sY - 4) {
        g.fillStyle = WOOL_LT; g.fillRect(Math.round(hl), Math.round(ht + 3), 1, Math.max(1, Math.round(sY - ht - 4)))
        g.fillStyle = SHADE; g.fillRect(Math.round(hr - 1), Math.round(ht + 3), 1, Math.max(1, Math.round(sY - ht - 4)))
      }
      if (front) {
        const rx0 = Math.max(1.6, (m.headR - m.headL) / 2 - 0.4), rx = rx0 * (1 - 0.4 * Math.abs(k)), ry = (sY - m.top) / 2 - 0.5
        const fx = cx + 0.5 + k * rx0 * 0.9, fy = (m.top + sY) / 2 + 1
        g.fillStyle = SHADE; g.beginPath(); g.ellipse(fx, fy, rx + 1, ry + 1, 0, 0, 2 * P); g.fill()
        g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(fx, fy, rx, ry, 0, 0, 2 * P); g.fill(); g.globalCompositeOperation = 'source-over'
        this._shadow = { x: Math.round(fx - rx), y: Math.round(fy - ry), w: Math.round(rx * 2), h: 2 }
      } else if (away) { g.fillStyle = SHADE; g.fillRect(Math.round(cx), Math.round(ht + 1), 1, Math.round(sY - ht + 2)) }      // the seam down the back of it
      g.restore()
    }
    this._shadow = null
    hood('back')

    // the sheet
    const n = 24, cols = [], tilt = 0.12 + 0.34 * Math.min(1, Math.max(0, S.lift) * 2) * (1 - ease((S.lift - 0.62) / 0.24))
    const cr = S.cr || 0, cty = S.cty || 0, hg = S.hg || 0
    let hand = null
    if (S.hand) {                                                              // his hand, holding the collar gathered
      const Hd = S.hand, gr = sh + (arm + 6 - sh) * Hd.reach
      hand = { amt: Hd.amt, x: cx + gr * Math.sin(Hd.ang), y: sY + 1 + 2 * Hd.reach * (1 - Hd.drop) + Hd.drop * (m.legsY - sY) * 0.55, d: -Math.cos(Hd.ang) }
    }
    const foldL = (hemRest - sY) * 0.55
    for (let j = 0; j <= n; j++) {
      const v = j / n, ta = S.a0 + V + (S.a1 - S.a0) * v, ha = S.h0 + V + (S.h1 - S.h0) * v, r = R0 * S.rx * (1 + (S.wave ? S.wave.r : 0)) * body(ha)
      const dt = -Math.cos(ta), dh = -Math.cos(ha)
      const sp = v * (N - 1), i0 = Math.floor(sp), i1 = Math.min(N - 1, i0 + 1), f = sp - i0          // the walking springs, along the hem
      const ox = this.o[i0].x * (1 - f) + this.o[i1].x * f, oy = this.o[i0].y * (1 - f) + this.o[i1].y * f
      const tr = lerp(sh * body(ta), r * 0.85, cr)                             // the collar: on his shoulders, or let go, flying out with the hem
      const c = {
        tx: cx + tr * Math.sin(ta), ty: sY + 0.5 + S.ty + cty + dt * 1.2 + Math.abs(Math.sin(ta - V)) * 2.5 * (1 - cr) + dt * r * tilt * cr,
        hx: cx + r * Math.sin(ha) + ox, hy: hemRest - S.lift * (hemRest - (sY + 2)) + S.ty + cty * 0.5 + dh * r * tilt + (S.wave ? S.wave.y(v) : 0) + oy,
        d: (dt + dh) / 2,
      }
      if (hand) {                                                              // gathered into his hand; then the hem falls into a fold over his arm
        const across = (v - 0.5) * 4 * hg                                      // folded, it lies across his forearm
        c.tx = lerp(c.tx, hand.x + across, hand.amt); c.ty = lerp(c.ty, hand.y, hand.amt); c.d = lerp(c.d, hand.d, hand.amt)
        c.hx = lerp(c.hx, hand.x + (v - 0.5) * 8, hg); c.hy = lerp(c.hy, hand.y + foldL * (0.75 + 0.25 * Math.sin(v * P)), hg)
      }
      c.tx += dx; c.hx += dx
      cols.push(c)
    }
    for (let j = 0; j < n; j++) {
      const p = cols[j], q = cols[j + 1], d = (p.d + q.d) / 2, g = inFront(d) ? gf : gb
      const pleat = (j % 6) < 3                                                // pleats in light and shade: they go round with it
      g.fillStyle = inFront(d) ? (pleat ? WOOL : WOOL_SH) : (d * flip < -0.4 && !away ? WOOL_DK : (pleat ? WOOL : WOOL_SH))      // the inside of the back, darker, through the opening
      g.beginPath(); g.moveTo(p.tx, p.ty); g.lineTo(q.tx, q.ty); g.lineTo(q.hx, q.hy); g.lineTo(p.hx, p.hy); g.closePath(); g.fill()
      g.fillStyle = FRINGE; g.fillRect(Math.round(p.hx), Math.round(p.hy), 1, 1)
    }
    for (const c of [cols[0], cols[n]]) if (inFront(c.d)) { gf.strokeStyle = WOOL_LT; gf.lineWidth = 1; gf.beginPath(); gf.moveTo(c.tx, c.ty); gf.lineTo(c.hx, c.hy); gf.stroke() }     // its front edges
    hood('front')
    if (!away && !S.unpinned && S.ty === 0 && Math.abs(S.a1 - S.a0 - 2 * P) < 0.1 && Math.cos(S.rot) > 0.6 && Math.cos(V) > -0.1) {      // the thorn that pins it
      gf.fillStyle = THORN; gf.fillRect(Math.round(cx - sh * 0.8 * Math.sin(V) - (k > 0.5 ? 1 : 0)), sY + 1, 1, 2)
    }
    this.alpha = S.alpha ?? 1

    for (const [c, g] of [[this.back, gb], [this.front, gf]]) {                // pixels, not smudges: every pixel either cloth or nothing
      g.setTransform(1, 0, 0, 1, 0, 0)
      const id = g.getImageData(0, 0, CW, CH), d = id.data
      for (let k = 3; k < d.length; k += 4) d[k] = d[k] >= 110 ? 255 : 0
      g.putImageData(id, 0, 0)
    }
    if (this._shadow) { const q = this._shadow; gf.fillStyle = 'rgba(20,16,12,.55)'; gf.fillRect(PX + q.x, PY + q.y, q.w, q.h) }     // the hood's shadow on his brow
  }

  draw(pgr, x, y, tileW, phase) {
    if (!this.worn(pgr) || pgr._playerHidden || pgr._boatActive) return
    const away = !!pgr._facingAway && !!pgr._playerBackCanvas
    const m = away ? pgr._figMetricsBack : pgr._figMetrics
    const wh = pgr._figWH
    if (!m || !wh) return
    const now = performance.now()
    this.armoured = !pgr._playerLeine && !/unarmored/.test(pgr._playerFrameKey || '')
    if (phase === 'behind') {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.t) / 1000)); this.t = now
      this._step(pgr, dt)
      const S = this._state(now)
      if (!S) { const done = this.anim?.done; this.takeOff(); done?.(); return }          // off, and away to the peg
      this._paint(m, S, away)
    }
    const cv = phase === 'behind' ? this.back : this.front
    if (!cv || !this.pad) return
    const ctx = pgr._oCtx, [W, H] = wh, wp = pgr._wpn
    ctx.save()
    ctx.translate(x, y)
    if (wp) { if (wp.rot) ctx.rotate(wp.rot); ctx.translate(wp.dx, wp.dy) }
    ctx.transform((wp?.sx ?? 1) * (pgr._facingLeft ? -1 : 1), wp?.lean ?? 0, 0, wp?.sy ?? 1, 0, 0)          // (as his body: its step stretches and leans him)
    ctx.imageSmoothingEnabled = false
    if (this.alpha < 1) ctx.globalAlpha *= Math.max(0, this.alpha)
    const [PX, PY] = this.pad, sx = W / m.w, sy = H / m.h
    ctx.drawImage(cv, -W / 2 - PX * sx, -H - PY * sy, W + 2 * PX * sx, H + PY * sy)
    ctx.restore()
  }
}

export const brat = new Brat()
