// eyes.js
// Location: js/game/ui/eyes.js
//
// The eyes' opening, for every waking and half-waking: two eyes, each a soft lid-shaped opening wider than the screen (their outer
// corners off its edges), overlapping in the middle, a little above the middle of the screen. Outside them it is not black, quite:
// a soft dark that fades out into the opening, the way the edge of sight is not seen so much as not there. The stew (ui/stew/),
// the dream's waking (ui/dream/) and the cabin's waking (tighFhearghais.js _openEyes) all draw with it.
//
//   cutEyes(g, W, H, open, opts)     cut the opening out of whatever is on g (a W x H canvas)
//   paintLids(g, W, H, open, opts)   the lids themselves: g cleared, the soft dark laid on, the opening cut out of it
//
//   open: how far open, as the half-height of each eye over the screen's height (0 shut; about 0.3 as far as a tired man opens
//   them; 1 or more and the dark is only in the corners)
//   opts: { dpr = 1, cy = 0.42 (the eyes' level, down the screen), soft = 28 (the blur of the edge, in CSS pixels),
//           dark = 'rgba(4,2,2,.93)' }

export function cutEyes(g, W, H, open, { dpr = 1, cy = 0.42, soft = 28 } = {}) {
  const h = H * open
  if (h < 0.5) return
  g.save()
  g.globalCompositeOperation = 'destination-out'
  if ('filter' in g) g.filter = `blur(${(soft * dpr).toFixed(1)}px)`
  g.fillStyle = '#000'
  const hw = W * 0.6, y = H * cy
  for (const [cxf, s] of [[0.24, 1], [0.76, -1]]) {                    // s: which way is in, toward the nose
    const cx = W * cxf, X = (k) => cx + s * k * hw
    g.beginPath(); g.moveTo(X(-1), y - h * 0.05)
    g.bezierCurveTo(X(-0.5), y - h * 1.32, X(0.4), y - h * 1.32, X(1), y + h * 0.12)            // the upper lid
    g.bezierCurveTo(X(0.45), y + h * 0.95, X(-0.45), y + h * 0.95, X(-1), y - h * 0.05)         // the lower
    g.closePath(); g.fill()
  }
  g.restore()
}

export function paintLids(g, W, H, open, { dpr = 1, cy = 0.42, soft = 28, dark = 'rgba(4,2,2,.93)' } = {}) {
  g.save()
  g.globalCompositeOperation = 'source-over'
  if ('filter' in g) g.filter = 'none'
  g.clearRect(0, 0, W, H)
  g.fillStyle = dark; g.fillRect(0, 0, W, H)
  g.restore()
  cutEyes(g, W, H, open, { dpr, cy, soft })
}
