// itemArt.js
// Location: js/game/ui/inventory/itemArt.js
//
// Small pictures for items that have none on the item sheet, drawn once on a 16 px canvas in the sheet's own manner
// (an item definition's `art`; inventoryView.js asks for it when there's no itemGid picture or texture).

import { flowerIcon } from '../../effects/vegetation.js'

const made = new Map()

const ART = {
  // the brat, folded: grey-brown wool, its hood lying on top, the fringe along the bottom
  brat() {
    const c = document.createElement('canvas'); c.width = c.height = 16
    const g = c.getContext('2d')
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1) }
    const rows = [[3, 12], [2, 13], [2, 13], [2, 13], [2, 13], [2, 13], [2, 13], [3, 12]]
    rows.forEach(([a, b], i) => { for (let x = a; x <= b; x++) px(x, i + 6, (x + i) % 4 < 2 ? '#6e6455' : '#62594b') })        // the folds
    for (let x = 3; x <= 12; x++) { px(x, 9, '#4a4339'); px(x, 13, '#8c826f') }                                                   // a fold's edge
    for (let x = 3; x <= 12; x += 2) px(x, 14, '#9a8f7a')                                                                           // the fringe
    const hood = [[6, 9], [5, 10], [4, 11], [4, 11]]
    hood.forEach(([a, b], i) => { for (let x = a; x <= b; x++) px(x, i + 2, '#6e6455') })                                         // the hood, on top
    for (let x = 6; x <= 9; x++) px(x, 4, '#3b352c'); px(5, 3, '#8c826f'); px(4, 4, '#8c826f')
    return c
  },
  // a hazelnut: the brown shell, rounder at the bottom, its pale scar on top, a little light on one side
  hazelnut() {
    const c = document.createElement('canvas'); c.width = c.height = 16
    const g = c.getContext('2d')
    const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1) }
    const rows = [[6, 9], [5, 10], [4, 11], [4, 11], [3, 12], [3, 12], [3, 12], [3, 12], [4, 11], [4, 11], [5, 10], [6, 9]]
    rows.forEach(([a, b], i) => { for (let x = a; x <= b; x++) px(x, i + 3, '#8a5a2b') })
    rows.forEach(([a, b], i) => { px(a, i + 3, '#5e3a18'); px(b, i + 3, '#5e3a18') })
    for (let x = 6; x <= 9; x++) px(x, 14, '#5e3a18')
    for (let x = 5; x <= 10; x++) { px(x, 3, '#d8c49a'); px(x, 4, x > 5 && x < 10 ? '#c4ab7c' : '#8a5a2b') }      // the scar where it sat in its husk
    px(7, 2, '#5e3a18'); px(8, 2, '#5e3a18')                                                                    // the tip
    for (const [x, y] of [[5, 7], [5, 8], [6, 6], [5, 9]]) px(x, y, '#b07a3a')                                   // the light on it
    for (const [x, y] of [[10, 10], [9, 12], [10, 11]]) px(x, y, '#6e4420')
    return c
  },
}

export function itemArt(name) {
  if (typeof name === 'string' && name.startsWith('blath:')) return flowerArt(name.slice(6))
  if (!ART[name]) return null
  if (!made.has(name)) made.set(name, ART[name]())
  return made.get(name)
}

// a cut flower: the garden's own plant (vegetation.js), stood in the middle of a 16 px square
function flowerArt(key) {
  const name = 'blath:' + key
  if (made.has(name)) return made.get(name)
  const spr = flowerIcon(key)
  if (!spr) return null
  // cropped to the plant itself (the baked sprite has room for swaying), and made as big as fits, in whole pixels
  const d = spr.getContext('2d').getImageData(0, 0, spr.width, spr.height).data
  let x0 = spr.width, y0 = spr.height, x1 = -1, y1 = -1
  for (let y = 0; y < spr.height; y++) for (let x = 0; x < spr.width; x++) if (d[(y * spr.width + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  if (x1 < 0) return null
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1
  const k = Math.max(1, Math.floor(Math.min(15 / bw, 15 / bh))), K = Math.min(k, 15 / bw, 15 / bh) >= 1 ? k : Math.min(15 / bw, 15 / bh)
  const c = document.createElement('canvas'); c.width = c.height = 16
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false
  const w = Math.round(bw * K), h = Math.round(bh * K)
  g.drawImage(spr, x0, y0, bw, bh, Math.round((16 - w) / 2), 15 - h, w, h)
  made.set(name, c)
  return c
}
