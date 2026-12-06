// stepMeter.js
// Location: js/game/ui/steps/stepMeter.js
//
// Strength, counted in steps. While the champion is too weak to fight, his hearts stay as they are and this is
// what he spends: a line (or lines) of little boxes along the top of the screen, one for each step he has left
// in him. Each tile he walks dims one, from the end. With the last few the boxes pulse and the world greys and
// blurs a little; at the last one he faints (onEmpty: the scene decides what that means).
//
// DOM, like the hearts (HPDisplay.js), so it sits over the game at any zoom.
//
//   const m = createStepMeter(scene, { budget, left, onEmpty })     (left: steps he still has, if fewer than budget: a trip
//                                                                    carried on from another scene)
//   m.tick()          every frame: counts his tile changes (a jump of more than one tile is being placed, not a step)
//   m.pause(on)       stop counting (cut-scenes, overlays): moves made while paused are not steps
//   m.left, m.budget
//   m.destroy(keepBlur = false)   fades out; keepBlur leaves the screen's blur for whoever takes over (a faint)

const PER_ROW = 20, LOW = 4
const STYLE_ID = 'step-meter-style'

export function createStepMeter(scene, { budget, left: leftAtStart = budget, onEmpty }) {
  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement('style')
    st.id = STYLE_ID
    st.textContent = `
      #step-meter { position:fixed; left:50%; top:calc(max(env(safe-area-inset-top, 0px), 30px) + 12px); transform:translateX(-50%);
        display:grid; gap:4px; pointer-events:none; z-index:1000003; opacity:0; transition:opacity 500ms ease-out }
      #step-meter.on { opacity:1 }
      #step-meter i { width:9px; height:9px; box-sizing:border-box; border:1px solid rgba(243,230,196,.85);
        background:rgba(243,230,196,.55); box-shadow:0 1px 2px rgba(0,0,0,.7); transition:opacity 420ms ease-in, background 420ms }
      #step-meter i.spent { opacity:.16; background:transparent }
      #step-meter i.going { background:#fff8e0; opacity:1; transition:none }
      #step-meter.low i:not(.spent) { animation:smPulse 900ms ease-in-out infinite; border-color:#e8b49a }
      @keyframes smPulse { 0%,100% { opacity:1 } 50% { opacity:.45 } }
    `
    document.head.appendChild(st)
  }
  document.getElementById('step-meter')?.remove()
  const el = document.createElement('div')
  el.id = 'step-meter'
  el.style.gridTemplateColumns = `repeat(${Math.min(budget, PER_ROW)}, 9px)`
  const boxes = []
  for (let i = 0; i < budget; i++) { const b = document.createElement('i'); el.appendChild(b); boxes.push(b) }
  document.body.appendChild(el)
  requestAnimationFrame(() => el.classList.add('on'))

  const ts = scene.tileSize || 48
  const tileOf = () => { const p = scene.player; return p ? [Math.floor(p.logicalX / ts), Math.floor(p.logicalY / ts)] : null }
  const box = document.getElementById('gameContainer') || scene.game.canvas
  let last = tileOf(), left = Math.max(0, Math.min(budget, leftAtStart)), paused = false, emptied = false, dead = false
  for (let i = left; i < budget; i++) boxes[i].classList.add('spent')      // (spent already, elsewhere)

  function weak() {                                       // the world greys and blurs as he tires
    const k = left >= LOW ? 0 : (LOW - left) / LOW
    box.style.transition = 'filter 600ms ease-out'
    box.style.filter = k ? `blur(${(k * 1.6).toFixed(2)}px) grayscale(${(k * 0.55).toFixed(2)})` : ''
    el.classList.toggle('low', left > 0 && left <= LOW)
  }
  function spend() {
    left = Math.max(0, left - 1)
    const b = boxes[left]
    if (b) { b.classList.add('going'); setTimeout(() => { b.classList.remove('going'); b.classList.add('spent') }, 90) }
    weak()
    if (left === 0 && !emptied) { emptied = true; onEmpty?.() }
  }
  function tick() {
    if (dead) return
    const t = tileOf()
    if (!t) return
    if (paused || !last) { last = t; return }
    const d = Math.abs(t[0] - last[0]) + Math.abs(t[1] - last[1])
    if (d === 1 && left > 0) spend()
    last = t
  }
  function destroy(keepBlur = false) {
    if (dead) return
    dead = true
    if (!keepBlur) { box.style.transition = 'filter 600ms ease-out'; box.style.filter = '' }
    el.classList.remove('on')
    setTimeout(() => el.remove(), 550)
  }
  weak()
  return {
    tick, destroy,
    pause(on) { paused = !!on; if (on) last = null },
    get left() { return left },
    get budget() { return budget },
  }
}
