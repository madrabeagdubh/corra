// cutting.js
// Location: js/game/effects/cutting.js
//
// The knife, in the garden. No blade is drawn: the knife is a small mark on the moon, and a tap on the moon cuts, a pale
// crescent swept through the air before him the way he faces. What grows on the three tiles there (the one ahead and the
// two beside it) is cut down: each plant falls over where it stood, a few leaves and petals flittering up off it and
// drifting down, and lies there till he steps onto it, when it goes into his pack (a flower: 'blath_<species>', stacked;
// itemDefinitions.js): the little flower shows on the moon, and floats up off it and fades. (No room: it shakes on the moon,
// and drops away; it stays on the ground.) No words. Cut ground stays cut, and what is left lying stays where it fell
// (GameState, per scene).
//
//   const knife = createCutting(scene, { onSwing })   the mark on the moon, the garden's cut tiles
//   knife.tap()                            from the scene's moon tap (after whatever owns the moon: a bout, a skip): cuts, and
//                                          says so (true); not with a weapon in his hand, a card on the moon, or him held still
//   onSwing({ tiles, dx, dy })             (optional) after each cut: the tiles it went through (a house: is anyone there?)
//   createCutting(scene, { cut: false })   only the mark: the knife is his, and stays sheathed here
//   (the mark steps aside while the moon shows something else: a door, a thing to look at)
//   knife.update(dt)                       from the scene's update (picking up)
//   knife.draw(ctx)                        from the scene's onPGRDrawComplete (the crescent, the leaves, the fallen)
//   knife.destroy()
//
// Only what has a place in the pack falls and waits to be picked up (a flower: blath_<species>); anything else cut (a herb,
// a weed) flies up in leaves and is gone. A thicket (vegetation.js thicket: bramble, bracken, gorse) is cut only where the
// scene clears them (clearsThickets(): the back garden, skye/gairdinCul.js), and then the scene is told (tileCut(c, r)),
// so the way is open; anywhere else the knife goes through the air above it. scene.canCut(c, r) false: not this tile.

import { GameState } from '../systems/gameState.js'
import { createItem, ITEM_DEFS } from '../ui/inventory/itemDefinitions.js'
import { saveInventory } from '../ui/inventory/inventoryStore.js'
import { itemArt } from '../ui/inventory/itemArt.js'

const COOLDOWN = 260                     // ms between cuts
const SWEEP = 110, FADE = 300            // the crescent: swept through, then gone
const LAND = 300                         // ms for a cut plant to fall
export const KNIFE_SVG = '<svg viewBox="0 0 24 24" width="46%" height="46%" style="transform:rotate(-38deg)"><path d="M4 12.6 L14.5 10.6 Q19.5 10.2 21 12 Q19.5 13.6 14.5 13.4 Z" fill="#120d06"/><path d="M5 12.5 L14.6 11.2 Q18.8 10.9 20 12 Q18.8 13 14.6 12.8 Z" fill="#e9e2cf"/><rect x="2.4" y="11" width="5.2" height="3" rx="1" fill="#120d06"/><rect x="2.9" y="11.4" width="4.4" height="2.2" rx="0.8" fill="#7a5131"/><rect x="7.3" y="10.6" width="1.2" height="3.8" rx="0.4" fill="#c9b27a"/></svg>'

export function createCutting(scene, { cut: cuts = true, onSwing = null } = {}) {
  const pgr = () => scene.perspectiveGround
  const ts = () => scene.tileSize ?? 48
  const KEY = `cut_${scene.scene?.key || 'here'}`
  const saved = GameState.getEncounterLayout?.(KEY) || {}
  const cut = new Set(saved.cut || [])
  const fallen = (saved.drops || []).map(([c, r, key, n, lx, ly]) => ({ c, r, key, n, lx, ly, t0: -1e9 }))
  const leaves = [], swings = [], lifted = []
  let lastCut = 0, dead = false
  const save = () => GameState.setEncounterLayout?.(KEY, { cut: [...cut], drops: fallen.map(f => [f.c, f.r, f.key, f.n, f.lx, f.ly]) })

  // the garden's plants learn which tiles are cut
  const veg = () => scene.vegetation
  const hook = () => { const v = veg(); if (cuts && v && v.cfg.cut !== isCut) { v._cutPrev = v.cfg.cut; v.cfg.cut = isCut } }
  const isCut = (c, r) => cut.has(c + ',' + r) || !!veg()?._cutPrev?.(c, r)
  hook()

  // the mark on the moon, and the moon's tap (a door, a card, a menu: theirs first)
  const hub = scene.joystick?._hubDom
  let mark = null
  if (hub) {
    mark = document.createElement('div')
    mark.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;border-radius:50%;pointer-events:none;opacity:0.9;transition:opacity 0.2s ease,filter 0.12s ease;'
    mark.innerHTML = KNIFE_SVG
    hub.appendChild(mark)
  }
  function tap() {
    if (!cuts || dead) return false
    if (scene._encounterPanel?._card || scene._menuHub?.isOpen?.() || scene.worldMenu?.isOpen) return false
    if (scene.narrativeInProgress || scene._hold || scene._locked || scene._swinging) return false
    if (scene.player?.inventory?.getEquippedItem?.('rightHand')) return false      // (a weapon in his hand: the moon is its)
    slash(); return true
  }

  // which way he faces, as the picture shows it
  const facing = () => {
    const g = pgr()
    if (!g) return [0, 1]
    if ((g._moveDir ?? 'ns') === 'ew') return [g._facingLeft ? -1 : 1, 0]
    return [0, g._facingAway ? -1 : 1]
  }
  const playerTile = () => [Math.floor(scene.player.logicalX / ts()), Math.floor(scene.player.logicalY / ts())]

  function slash() {
    const now = performance.now()
    if (dead || !scene.player || now - lastCut < COOLDOWN) return
    lastCut = now
    const [dx, dy] = facing(), [pc, pr] = playerTile()
    swings.push({ t0: now, dx, dy })
    if (mark) { mark.style.filter = 'brightness(1.8) drop-shadow(0 0 4px #f2e2a8)'; setTimeout(() => { if (mark) mark.style.filter = '' }, 140) }
    whoosh()
    let felled = 0
    const tiles = [0, -1, 1].map(k => [pc + dx - dy * k, pr + dy + dx * k])
    onSwing?.({ tiles, dx, dy })
    for (const [c, r] of tiles) {
      if (cut.has(c + ',' + r)) continue
      if (scene.canCut && !scene.canCut(c, r)) continue
      const plants = veg()?.plantsAt(c, r) || []
      if (!plants.length) continue
      const thick = plants.some(p => veg()?.species(p.key)?.thicket)
      if (thick && !scene.clearsThickets?.()) continue                  // a hedge: not here
      cut.add(c + ',' + r)
      const byKind = {}
      for (const p of plants) byKind[p.key] = (byKind[p.key] || 0) + 1
      let i = 0
      for (const [key, n] of Object.entries(byKind)) {
        const lx = (c + 0.3 + 0.4 * hash(c, r, i)) * ts(), ly = (r + 0.35 + 0.4 * hash(r, c, i + 7)) * ts()
        if (ITEM_DEFS['blath_' + key]) fallen.push({ c, r, key, n, lx, ly, t0: now + 40 * felled, side: (hash(c, r, i + 3) < 0.5 ? -1 : 1) * (dx || 1) })
        puff(key, lx, ly, now + 40 * felled, thick ? 2.2 : 1)
        i++; felled++
      }
      if (thick) scene.tileCut?.(c, r)
    }
    if (felled) { rustle(); save() }
  }

  // leaves and petals off a cut plant: up into the air, fluttering, and down
  function puff(key, lx, ly, t0, more = 1) {
    const sp = veg()?.species(key), pal = sp?.palette || ['#e8e0c0', '#c0b080', '#3e5a32', '#26401f']
    const n = Math.round((5 + Math.floor(hash(lx, ly) * 3)) * more)
    for (let i = 0; i < n && leaves.length < 90; i++) {
      const petal = i < 2
      leaves.push({
        lx, ly, t0, life: 650 + hash(lx, i) * 450,
        h: 0.15 + 0.35 * hash(ly, i),                 // how far up the plant it comes from (tiles)
        vx: (hash(i, lx) - 0.5) * 1.6, vy: -(1.4 + hash(i, ly) * 1.4),       // tiles a second
        ph: hash(lx + i, ly) * 6.28, col: petal ? pal[hash(i, i) < 0.5 ? 0 : 1] : pal[2 + (i % 2)], petal,
      })
    }
  }

  function update() {
    if (dead || !scene.player) return
    if (mark) { const o = scene._encounterPanel?._card ? '0' : '0.9'; if (mark.style.opacity !== o) mark.style.opacity = o }      // (the moon's for that, a moment)
    if (!cuts) return
    hook()
    const [pc, pr] = playerTile(), now = performance.now()
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i]
      if (f.c !== pc || f.r !== pr || now - f.t0 < LAND || f.full) continue
      const inv = scene.player.inventory
      const item = createItem('blath_' + f.key, f.n)
      if (!inv || !item) continue
      const at = inv.addItem(item)
      if (at === false) {                                   // no room: it stays, said once till he steps off
        f.full = true; setTimeout(() => { f.full = false }, 2000)
        onMoon(f.key, false)
        continue
      }
      fallen.splice(i, 1)
      lifted.push({ ...f, t0: now })
      pluck()
      onMoon(f.key, true)
      saveInventory(inv); save()
      if (scene.worldMenu?.isOpen) scene.worldMenu.refreshGridDisplay?.()
    }
  }
  function draw(ctx) {
    const g = pgr()
    if (dead || !g || !ctx) return
    const now = performance.now()
    const proj = (lx, ly) => g._projectLogical?.(lx, ly)
    const scaleAt = (ly) => g._scaleAtRow?.(ly / ts() + 0.5) || ts()
    ctx.save()
    ctx.imageSmoothingEnabled = false

    // the fallen: lying where they fell (falling, the first moments); picked up: lifted, and gone
    const v = veg()
    const drawPlant = (f, ang, a, lift = 0) => {
      const p = proj(f.lx, f.ly); if (!p) return
      const si = v?._keys.indexOf(f.key), spr = si >= 0 ? v.sprites?.[si]?.[0]?.[0] : null
      if (!spr) return
      const s = scaleAt(f.ly), k = (s * (v.cfg.heightTiles || 0.9)) / 28, w = spr.width * k, h = spr.height * k
      ctx.globalAlpha = a
      ctx.save(); ctx.translate(p.screenX, p.screenY - lift); ctx.rotate(ang); ctx.drawImage(spr, -w / 2, -h, w, h); ctx.restore()
    }
    for (const f of fallen) {
      const u = Math.min(1, Math.max(0, (now - f.t0) / LAND))
      if (u <= 0) { drawPlant(f, 0, 1); continue }
      drawPlant(f, (f.side || 1) * 1.45 * u * u, 1)            // over like a tree: slow, then all at once
    }
    for (let i = lifted.length - 1; i >= 0; i--) {
      const f = lifted[i], u = (now - f.t0) / 320
      if (u >= 1) { lifted.splice(i, 1); continue }
      drawPlant(f, (f.side || 1) * 1.45 * (1 - u), 1 - u, scaleAt(f.ly) * 0.5 * u)
    }

    // the leaves and petals, in the air
    for (let i = leaves.length - 1; i >= 0; i--) {
      const L = leaves[i], t = (now - L.t0) / 1000
      if (t < 0) continue
      if (t * 1000 > L.life) { leaves.splice(i, 1); continue }
      const p = proj(L.lx, L.ly); if (!p) continue
      const s = scaleAt(L.ly), fl = Math.sin(L.ph + t * 11)
      const x = p.screenX + (L.vx * t + 0.12 * fl * Math.min(1, t * 3)) * s
      const y = p.screenY - L.h * s + (L.vy * t + 2.6 * t * t) * s            // up, and down again, slowed (they flutter)
      const sz = Math.max(1, s * (L.petal ? 0.045 : 0.06))
      ctx.globalAlpha = Math.min(1, 1.6 * (1 - t * 1000 / L.life))
      ctx.fillStyle = L.col
      ctx.save(); ctx.translate(x, y); ctx.rotate(L.ph + t * 7); ctx.fillRect(-sz / 2, -sz * (0.3 + 0.35 * Math.abs(fl)), sz, sz * (0.6 + 0.7 * Math.abs(fl))); ctx.restore()
    }

    // the cut: a pale crescent swept round before him
    for (let i = swings.length - 1; i >= 0; i--) {
      const S = swings[i], t = now - S.t0
      if (t > FADE) { swings.splice(i, 1); continue }
      const P = proj(scene.player.logicalX, scene.player.logicalY); if (!P) continue
      const s = scaleAt(scene.player.logicalY), rx = s * 1.15, ry = rx * 0.42, cy = P.screenY - s * 0.35
      const mid = S.dx > 0 ? 0 : S.dx < 0 ? Math.PI : S.dy > 0 ? Math.PI / 2 : -Math.PI / 2
      const a0 = mid - 1.35, a1 = mid + 1.35, dir = S.dx < 0 || S.dy < 0 ? -1 : 1
      const tip = Math.min(1, t / SWEEP), tail = Math.min(tip, Math.max(0, (t - 70) / (FADE - 70)))      // (the tail catches the tip up as it fades)
      const A = (q) => dir > 0 ? a0 + (a1 - a0) * q : a1 - (a1 - a0) * q
      const fade = t < SWEEP ? 1 : 1 - (t - SWEEP) / (FADE - SWEEP)
      const N = 18, outer = [], inner = []
      for (let j = 0; j <= N; j++) {
        const q = tail + (tip - tail) * (j / N), a = A(q), th = Math.sin(Math.PI * j / N) * 0.26
        outer.push([P.screenX + Math.cos(a) * rx, cy + Math.sin(a) * ry])
        inner.push([P.screenX + Math.cos(a) * rx * (1 - th), cy + Math.sin(a) * ry * (1 - th)])
      }
      ctx.globalAlpha = 0.62 * fade * (S.dy < 0 ? 0.7 : 1)
      ctx.fillStyle = '#f5ecd2'
      ctx.beginPath(); outer.forEach(([x, y], j) => j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
      for (let j = N; j >= 0; j--) ctx.lineTo(inner[j][0], inner[j][1])
      ctx.closePath(); ctx.fill()
    }
    ctx.restore()
  }

  // the flower, on the moon: taken, it floats up off it and fades; no room, it shakes there and drops away
  let moonQ = 0
  function onMoon(key, taken) {
    const h = scene.joystick?._hubDom, art = itemArt('blath:' + key)
    if (!h || !art) return
    const r = h.getBoundingClientRect(), sz = r.width * 0.5
    if (!(sz > 0)) return
    const img = document.createElement('img')
    img.src = art.toDataURL(); img.alt = ''
    img.style.cssText = `position:fixed;left:${r.left + r.width / 2 - sz / 2}px;top:${r.top + r.height / 2 - sz / 2}px;width:${sz}px;height:${sz}px;image-rendering:pixelated;pointer-events:none;z-index:1000010;opacity:0;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6));`
    document.body.appendChild(img)
    const delay = 130 * moonQ++; setTimeout(() => { moonQ = Math.max(0, moonQ - 1) }, delay + 200)
    const frames = taken
      ? [{ opacity: 0, transform: 'translateY(0) scale(0.6)' }, { opacity: 1, transform: 'translateY(0) scale(1)', offset: 0.15 },
         { opacity: 1, transform: 'translateY(-10%) scale(1)', offset: 0.4 }, { opacity: 0, transform: `translateY(-${Math.round(sz * 1.4)}px) scale(0.9)` }]
      : [{ opacity: 0, transform: 'translate(0,0) rotate(0)' }, { opacity: 1, transform: 'translate(0,0) rotate(0)', offset: 0.12 },
         { transform: 'translate(-8%,0) rotate(-10deg)', offset: 0.24 }, { transform: 'translate(8%,0) rotate(10deg)', offset: 0.36 },
         { transform: 'translate(-6%,0) rotate(-7deg)', offset: 0.48 }, { opacity: 1, transform: 'translate(0,0) rotate(0)', offset: 0.58 },
         { opacity: 0, transform: `translate(0,${Math.round(sz * 0.9)}px) rotate(25deg)` }]
    const a = img.animate(frames, { duration: taken ? 1100 : 1000, delay, easing: 'ease-out', fill: 'both' })
    a.onfinish = () => img.remove()
    setTimeout(() => img.remove(), delay + 1500)          // (whatever happens)
  }

  // sounds (if the scene has the cabin's little synth: tighFhearghais.js _audio/_noise)
  const ac = () => scene._audio?.()
  function burst(ms, f0, f1, q, vol, delay = 0) {
    const c = ac(); if (!c || !scene._noise) return
    const t0 = c.currentTime + delay, src = scene._noise(c, ms), bp = c.createBiquadFilter(), g = c.createGain()
    bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + ms / 1000)
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000)
    src.connect(bp); bp.connect(g); g.connect(c.destination); src.start(t0); src.stop(t0 + ms / 1000 + 0.02)
  }
  const whoosh = () => burst(150, 700, 2600, 1.2, 0.16)
  const rustle = () => { burst(120, 2400, 1600, 0.8, 0.12, 0.03); burst(160, 3200, 2000, 0.9, 0.08, 0.09) }
  const pluck = () => { const c = ac(); if (c && scene._tone) scene._tone(c, 'triangle', 880, 660, c.currentTime, 0.12, 0.05) }

  function destroy() {
    dead = true
    mark?.remove(); mark = null
    const v = veg(); if (v && v.cfg.cut === isCut) v.cfg.cut = v._cutPrev || null
  }
  scene.events?.once?.('shutdown', destroy)

  return {
    slash, tap, update, draw, destroy, isCut,
    armed: () => !!cuts && !dead,                       // (in the hand: the moon is the knife's alone, skyeLook.js)
    alive: () => !dead,                                 // (gone with its scene: the scene object is kept, and makes another next time)
  }
}

function hash(a, b, c = 0) {
  let h = Math.imul((a * 1000) | 0, 374761393) + Math.imul((b * 1000) | 0, 668265263) + Math.imul(c | 0, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
