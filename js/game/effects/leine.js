// leine.js
// Location: js/game/effects/leine.js
//
// The léine: a champion out of his armour wears one, not his small-clothes. Made from his own front-facing sprite, as the back view
// is (backView.js): everything from the shoulders to the knees (arms and all, but the hands) becomes belted linen, keeping the
// figure's own light and shade; the gap between the thighs is filled, the hem flares a little at the knee. Head, hands and shins
// stay his own. A scene asks for it: scene.playerLeine() -> true (PGR then draws the léine whenever he is unarmoured there).
//
//   figureMetrics(imageData) -> { cx, top, headL, headR, shoulderY, armL, armR, shoulderL, shoulderR, legsY, hemY, bottom, w, h }   (frame pixels)
//   mirrorMetrics(m)         -> the same, for the mirrored (back) view
//   leineCanvas(canvas)      -> a new canvas: him in a léine
//   (both read the sprite as it is; nothing is cached here: PGR keeps the results per frame key)

const LINEN = [206, 194, 160], BELT = [92, 64, 44]

export function figureMetrics({ width: w, height: h, data: d }) {
  const I = (x, y) => (y * w + x) * 4
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[I(x, y) + 3] > 20
  const span = (y) => { let a = -1, b = -1; for (let x = 0; x < w; x++) if (op(x, y)) { if (a < 0) a = x; b = x } return a < 0 ? null : [a, b] }
  let top = 0; while (top < h && !span(top)) top++
  let bottom = h - 1; while (bottom > top && !span(bottom)) bottom--
  if (top >= h) return null
  // the head: its width over its first rows; the shoulders, where the width jumps
  const hw = Math.max(1, ...[0, 1, 2].map(k => { const s = span(top + k); return s ? s[1] - s[0] + 1 : 0 }))
  const wid = (y) => { const s = span(y); return s ? s[1] - s[0] + 1 : 0 }
  let shoulderY = top + 4                                            // (a head is at least four rows; long hair can make it look wide early)
  for (let y = top + 4; y < bottom - 1; y++) if (wid(y) >= hw + 4 && wid(y + 1) >= hw + 4) { shoulderY = y; break }
  const ss = span(shoulderY) || [0, w - 1]
  const cx = Math.round((ss[0] + ss[1]) / 2)
  // where the legs part: the first row well below the shoulders with nothing at the middle
  let legsY = Math.round(shoulderY + (bottom - shoulderY) * 0.55)
  for (let y = Math.round(shoulderY + (bottom - shoulderY) * 0.35); y < bottom; y++) if (!op(cx, y) && !op(cx - 1, y) && !op(cx + 1, y)) { legsY = y; break }
  const hemY = Math.min(bottom - 2, legsY + Math.round((bottom - legsY) * 0.45))
  const hs = span(top + 2) || span(top) || [cx - 2, cx + 2]           // the head's sides (for a hood)
  let armL = cx - ss[0], armR = ss[1] - cx                            // how far out his arms reach, each side (a cloak hangs outside them)
  for (let y = shoulderY + 1; y < legsY; y++) { const s = span(y); if (s) { armL = Math.max(armL, cx - s[0]); armR = Math.max(armR, s[1] - cx) } }
  return { cx, top, headL: hs[0], headR: hs[1], shoulderY, shoulderL: ss[0], shoulderR: ss[1], armL, armR, legsY, hemY, bottom, w, h }
}

export function mirrorMetrics(m) {
  if (!m) return m
  return { ...m, cx: m.w - 1 - m.cx, shoulderL: m.w - 1 - m.shoulderR, shoulderR: m.w - 1 - m.shoulderL, headL: m.w - 1 - m.headR, headR: m.w - 1 - m.headL, armL: m.armR, armR: m.armL }
}

export function leineCanvas(src) {
  const c = document.createElement('canvas')
  c.width = src.width; c.height = src.height
  const g = c.getContext('2d')
  g.imageSmoothingEnabled = false
  g.drawImage(src, 0, 0)
  const id = g.getImageData(0, 0, c.width, c.height)
  const m = figureMetrics(id)
  if (!m) return c
  const { width: w, data: d } = id, I = (x, y) => (y * w + x) * 4
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < id.height && d[I(x, y) + 3] > 20
  const runs = (y) => { const r = []; let a = -1; for (let x = 0; x <= w; x++) { const o = x < w && op(x, y); if (o && a < 0) a = x; if (!o && a >= 0) { r.push([a, x - 1]); a = -1 } } return r }
  // the hands: the last two rows of each arm (a run beside the torso, not touching the middle)
  const hand = new Set()
  const lowest = { L: -1, R: -1 }
  for (let y = m.shoulderY + 1; y < m.legsY; y++) for (const [a, b] of runs(y)) {
    if (a <= m.cx && b >= m.cx) continue
    const side = b < m.cx ? 'L' : 'R'; lowest[side] = Math.max(lowest[side], y)
  }
  for (const side of ['L', 'R']) for (let y = lowest[side] - 1; y <= lowest[side]; y++) if (y > m.shoulderY + 2) for (const [a, b] of runs(y)) {
    if (a <= m.cx && b >= m.cx) continue
    if ((b < m.cx) === (side === 'L')) for (let x = a; x <= b; x++) hand.add(y * w + x)
  }
  const out = new Uint8ClampedArray(d)
  const set = (x, y, rgb, a = 255) => { const k = I(x, y); out[k] = rgb[0]; out[k + 1] = rgb[1]; out[k + 2] = rgb[2]; out[k + 3] = a }
  const shade = (k) => { const l = (0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]) / 255; const s = Math.max(0.7, Math.min(1.12, 0.92 + (l - 0.62) * 0.6)); return LINEN.map(v => Math.round(v * s)) }
  const cloth = new Set()
  for (let y = m.shoulderY; y <= m.hemY; y++) for (let x = 0; x < w; x++) {
    if (!op(x, y) || hand.has(y * w + x)) continue
    set(x, y, shade(I(x, y))); cloth.add(y * w + x)
  }
  // between the thighs, and a little flare at the hem
  for (let y = m.legsY; y <= m.hemY; y++) {
    const rs = runs(y); if (rs.length < 2) continue
    let li = -1; for (let i = 0; i < rs.length; i++) if (rs[i][1] < m.cx) li = i
    const ri = rs.findIndex(r => r[0] > m.cx)
    if (li < 0 || ri < 0) continue
    for (let x = rs[li][1] + 1; x < rs[ri][0]; x++) { set(x, y, LINEN.map(v => Math.round(v * 0.86))); cloth.add(y * w + x) }
    if (y >= m.hemY - 1) for (const x of [rs[li][0] - 1, rs[ri][1] + 1]) if (x >= 0 && x < w && !op(x, y)) { set(x, y, LINEN.map(v => Math.round(v * 0.8))); cloth.add(y * w + x) }
  }
  // the belt, at the waist
  const by = Math.max(m.shoulderY + 3, m.legsY - 2)
  for (const [a, b] of runs(by)) if (a <= m.cx && b >= m.cx) for (let x = a; x <= b; x++) set(x, by, BELT)
  // its edge, a shade darker, so the shape reads
  const isCloth = (x, y) => cloth.has(y * w + x)
  for (const k of cloth) {
    const x = k % w, y = (k - x) / w
    if (y === by) continue
    const edge = [[1, 0], [-1, 0], [0, 1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X < 0 || X >= w || Y >= id.height || out[I(X, Y) + 3] < 20 })
    if (edge && isCloth(x, y)) { const j = I(x, y); out[j] = Math.round(out[j] * 0.8); out[j + 1] = Math.round(out[j + 1] * 0.8); out[j + 2] = Math.round(out[j + 2] * 0.8) }
  }
  id.data.set(out)
  g.putImageData(id, 0, 0)
  return c
}
