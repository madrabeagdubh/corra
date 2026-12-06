// Joystick.js
//
// The brooch: an 8-directional movement control drawn as a penannular
// brooch (dealg), with the moon widget set in its centre. All elements are
// position:fixed DOM -- no Phaser game objects -- so _reposition() can
// realign everything after fullscreen changes, scene transitions, or the
// browser bar showing/hiding.
//
//   THE HOOP     a thin ring, open at the upper right (the gap), its two ends
//                flattened into small enamelled plates.
//   THE PIN      fixed on the diagonal, its head (the stone) at the upper
//                right, in the gap, its point out toward the lower left.
//   THE RING     stays fastened while you steer (it no longer swings round to
//                follow the direction of travel). It turns only under a
//                circling finger: turn it half round, the gap carried down to
//                the pin's head, and the pin comes free,
//                which opens the menu (config.onRingRelease; see TURN TO RELEASE).
//   THE STONE    the pin's jewelled head, on the hoop. It lights (cyan) when
//                there's something to interact with, and a tap on it then
//                does what tapping the portrait on the moon does.
//   THE MOON     the centre jewel: the moon widget, exactly as before.
//
// Touch: a press anywhere on the brooch picks the direction from its ANGLE
// round the centre -- the drawing is only a marker. Cardinals get 60°,
// diagonals the 30° between. Slide round the ring to change direction
// without lifting. Once steering, the finger can wander off the brooch and
// still steer. The stone claims a press only while lit, and a press that
// starts on it and slides becomes steering, so no direction is ever lost.
//
// TURN TO RELEASE: slide a finger round the ring in one direction (SPIN_ENTER
// degrees) and steering lets go while the hoop turns with the finger -- a press
// waits PEND_MS before it steers, to see (PEND_NE_MS on the pin's side); the gap carried round to the pin's
// point (a half turn, from a thumb set opposite the gap) lifts the pin and
// calls onRingRelease(). The gap is kept
// opposite the finger as it turns, so the turning is seen. Let go early and
// the hoop turns back. Only where onRingRelease is given, and not
// while the ring is the moon's (a sword drawn: ringGestures).
//
// Centre hub (moon) interactions -- unchanged:
//   - Swipe left/right       → onSwipe(dx)
//   - Long press             → onLongPress()
//   - Long press in progress → onLongPressProgress(0..1)
//   - Long press cancelled   → onLongPressCancel()
//   - Short tap              → onTap()
//
// Phaser integration -- unchanged:
//   - this.force and this.angle are set while a direction is held
//     (angle in degrees: 0 right, 90 down, 180 left, -90 up; diagonals ±45/±135)
//   - baseLocationScene reads these each frame to move the player
//   - reset() clears force/angle
//
// New public API:
//   - setStone(lit, onTap)   light/unlight the stone; onTap runs when it's tapped
//   - setMetal('bronze'|'silver'|'gold')

// Geometry, in units of the control radius R (config.radius).
const G = {
  HUB:    0.52,   // moon hub radius (the old d-pad's was 0.48)
  RING:   0.82,   // hoop centre line
  BAND:   0.075,  // hoop thickness
  GAP:    22,     // half-angle of the opening, degrees
  GAP_AT: 315,    // where the opening is: upper right (the pin's head in it; its point at the lower left)
  HEAD:   0.94,   // how far out the pin's head stands (a little proud of the hoop and its enamel ends)
  PIN:    0.058,  // pin shaft width
  TIP:    1.18,   // how far past the centre the pin's point reaches
  STONE:  0.15,   // stone radius
  DRAW:   1.25,   // the drawing canvas's half-size (the pin's point overhangs)
  DEAD:   0.30,   // while steering, ignore angle changes this close to the centre
}
const SPIN_ENTER = 30    // degrees of turning round the ring before it stops steering and turns the hoop (the ring starts to show it before that)
const SPIN_WINDOW = 2500 // ms: the turning must come within this
const PEND_MS = 80       // a press on the ring waits this long before it steers, to see if it is a turn
const PEND_NE_MS = 260   // ... and longer on the pin's side (the upper right, STONE_AT's sector): a hand taking hold of the pin
                         // to turn the hoop has time to begin turning before a step is taken. A tap there still steps (on lifting)
                         // and a hold there steers once this has passed.
const SPIN_MIN = 150     // degrees: the least turning that frees the pin (whatever the thumb's start)
const PIN_MS = 750       // the pin's lift, and the stone's light, after the release
const STONE_AT = 315                     // upper right; the pin's head rests here (in the gap at rest; its point is at the lower left)
const DIR_DEG  = { right: 0, down: 90, left: 180, up: 270 }

const METALS = {
  bronze: { dark: '#24140a', base: '#7a4a22', light: '#b8834e', enamel: '#8e1f22' },      // old, dull, worn brown
  silver: { dark: '#2e3237', base: '#a3aab1', light: '#f4f6f8', enamel: '#2f5fa8' },
  gold:   { dark: '#5e3f04', base: '#e9bb36', light: '#fff3bb', enamel: '#1d4fa0', amber: '#b8651a', fancy: true },   // the Tara brooch's kind: an engraved hoop, amber in its ends, now and then a slow gleam
}
const GOLD_GLOW = '245,208,96'
const SHEEN_EVERY = 40000, SHEEN_MS = 2500  // a fancy (gold) brooch: a soft gleam runs round the hoop this often, taking this long
const CYAN_GLOW = '0,220,255'

const rad = a => a * Math.PI / 180

export default class Joystick {
  constructor(scene, config) {
    this.scene  = scene
    this.radius = config.radius || 60
    this.baseX  = config.x
    this.baseY  = config.y
    this._centred = Math.abs(config.x - scene.scale.width / 2) < 1      // made at the middle of the screen: it stays at the middle when the screen changes size

    this.force = 0
    this.angle = 0

    this._onTap               = config.onTap               ?? null
    this._onLongPress         = config.onLongPress          ?? null
    this._onLongPressProgress = config.onLongPressProgress  ?? null
    this._onLongPressCancel   = config.onLongPressCancel    ?? null
    // Fires on every press end, whether or not the long press completed.
    // _onLongPressCancel deliberately does NOT fire after a completed long
    // press -- right for a cancellation, but it leaves anything driven by press
    // PROGRESS with no way to know the finger has lifted.
    this._onPressEnd          = config.onPressEnd            ?? null
    this._onSwipe             = config.onSwipe              ?? null
    // The moon: a press starting (for anything timed off it, e.g. a
    // charged blow), and a vertical swipe -- 'up' or 'down', once per
    // press. A press locks to one axis as it starts moving, so a
    // vertical swipe never nudges the language slider and vice versa.
    // onPressEnd now gets { dragged } -- true if the press swiped.
    this._onPressStart        = config.onPressStart         ?? null
    this._onSwipeVertical     = config.onSwipeVertical      ?? null
    this._dashReady           = config.dashReady            ?? null     // () => true while a held press may be flicked into the dash
    this._onDashSwipe         = config.onDashSwipe          ?? null     // (deg) the flick: 0 right, 90 down
    this._ringGestures        = config.ringGestures         ?? null     // () => true: swipes on the ring are the moon's gestures
    this._onRingDrag          = config.onRingDrag           ?? null     // (pointerId) a drag from above the brooch onto it: swallow it
    this._onRingRelease       = config.onRingRelease        ?? null     // () the hoop turned a full round: the pin is free (the menu)

    const R = this.radius

    // Hub diameter
    const hubD = Math.round(R * G.HUB) * 2

    // Brooch state
    this._metal      = METALS.bronze
    this._dirDeg     = null       // held direction, 0..360 (0 right, 90 down), or null
    this._ringRot    = 0          // how far the hoop has turned from fastened, degrees
    this._ringVel    = 0          // ... and how fast it is springing (once the pin is free)
    this._open       = 0          // +-180 once the pin is free and the hoop has sprung open, until the finger lifts
    this._spin       = null       // { last, acc, t0, on, dir }: a finger circling the ring (TURN TO RELEASE)
    this._pinT       = -1e9       // when the pin last came free
    this._auto       = null       // { t0, ms, dir }: the hoop turning by itself (autoTurn)
    this._hint       = null       // { deg, strength } from highlight()
    this._charge     = 0          // long-press progress 0..1
    this._stoneLit   = false
    this._stoneTap   = null
    this._badgeGlow  = false
    this._dirsHidden = false
    this._ringHidden = false
    this._dirty      = true

    // Remove stale elements from previous scene
    ;['dpad-root', 'dpad-moon-hub', 'dpad-fs-icon'].forEach(id => {
      const el = document.getElementById(id)
      if (el) el.parentNode?.removeChild(el)
    })

    const phaserCanvas = scene.game.canvas

    // -- Root container -------------------------------------------------------
    // All brooch elements live inside this fixed div (2R square).
    // _reposition() moves this div to the correct position.
    this._root = document.createElement('div')
    this._root.id = 'dpad-root'
    this._root.style.cssText = [
      'position:fixed;',
      'left:0;top:0;',
      `width:${R * 2}px;`,
      `height:${R * 2}px;`,
      'z-index:1000004;',
      'pointer-events:none;',
      'opacity:0;',                           // start hidden
      'transition:opacity 0.3s ease;',        // fade in
    ].join('')
    document.body.appendChild(this._root)

    // -- The drawing ----------------------------------------------------------
    // Larger than the root so the pin's point can overhang; never takes input.
    const E = Math.round(R * G.DRAW)
    this._drawHalf = E
    this._canvas = document.createElement('canvas')
    this._canvas.style.cssText = [
      'position:absolute;',
      `left:${R - E}px;top:${R - E}px;`,
      `width:${E * 2}px;height:${E * 2}px;`,
      'pointer-events:none;',
      'transition:opacity 0.2s ease;',
    ].join('')
    this._root.appendChild(this._canvas)
    this._sizeCanvas()

    // -- The touch pad --------------------------------------------------------
    // A circle the size of the brooch. The moon hub sits on top of it and
    // takes its own presses; everything else lands here.
    this._pad = document.createElement('div')
    this._pad.style.cssText = [
      'position:absolute;left:0;top:0;',
      `width:${R * 2}px;height:${R * 2}px;`,
      'border-radius:50%;',
      'pointer-events:all;',
      'touch-action:none;',
      'z-index:1;',
    ].join('')
    this._root.appendChild(this._pad)
    this._bindPad()
    this._bindAbove()

    // -- Moon hub -------------------------------------------------------------
    this._hubDom = document.createElement('div')
    this._hubDom.id = 'dpad-moon-hub'
    this._hubDom.style.cssText = [
      'position:absolute;',
      `width:${hubD}px;height:${hubD}px;`,
      `left:${(R - hubD / 2).toFixed(1)}px;`,
      `top:${(R - hubD / 2).toFixed(1)}px;`,
      'border-radius:50%;',
      'pointer-events:none;',
      'border:1.5px solid rgba(212,175,55,0.7);',
      'background:url(assets/ciorcal-glass-bg.png) center/cover no-repeat;',
      'z-index:2;',
    ].join('')
    this._root.appendChild(this._hubDom)

    // Moon canvas inside hub
    this._moonCanvas = document.createElement('canvas')
    this._moonCanvas.width  = hubD
    this._moonCanvas.height = hubD
    this._moonCanvas.style.cssText = [
      `width:${hubD}px;height:${hubD}px;`,
      'transform:rotate(160deg);',
      'display:block;',
      'touch-action:none;',
      'pointer-events:all;',
      'border-radius:50%;',
    ].join('')
    this._hubDom.appendChild(this._moonCanvas)
    this._makeCloseMark()
    this._makeButtons()

    // -- Fullscreen icon ------------------------------------------------------
    // Separate body-level element so its position:fixed is viewport-relative
    const fsSize = 36
    this._fsIcon = document.createElement('div')
    this._fsIcon.id = 'dpad-fs-icon'
    this._fsIcon.style.cssText = [
      'position:fixed;',
      'left:0;top:0;',
      `width:${fsSize}px;height:${fsSize}px;`,
      'display:flex;align-items:center;justify-content:center;',
      'font-size:18px;',
      'color:rgba(212,175,55,0.9);',
      'pointer-events:all;',
      'cursor:pointer;',
      'z-index:1000006;',
      'opacity:0;',                       // start hidden
      'transition:opacity 0.3s ease;',    // fade in
    ].join('')
    // (no glyph of its own: the corners on the moonTile are drawn by ui/fullscreenButton.js; this stays as a tap target)
    this._fsIcon.addEventListener('pointerup', (e) => {
      e.stopPropagation()
      this._fsIcon.style.display = 'none'
      this._requestFullscreen()
    })
    document.body.appendChild(this._fsIcon)

    if (document.fullscreenElement || document.webkitFullscreenElement) {
      this._fsIcon.style.display = 'none'
    }

    // -- Reposition -----------------------------------------------------------
    // Anchors the root div so its centre matches bx horizontally,
    // and its bottom touches the top of the status bar vertically.
    // Everything inside root (drawing, pad, hub) automatically follows.
    const _reposition = () => {
      const r          = phaserCanvas.getBoundingClientRect()
      // (with Phaser's RESIZE the canvas is always drawn 1:1; measured mid-resize, before Phaser has caught up, it would not seem so)
      const sx         = scene.scale.scaleMode === (globalThis.Phaser?.Scale?.RESIZE ?? 5) ? 1 : r.width / phaserCanvas.width

      // Horizontal centre follows bx (or the middle of the canvas, if that is where it was made)
      const px         = this._centred ? r.left + r.width / 2 : r.left + this.baseX * sx

      // Vertical: bottom of the root (height R*2) touches the status bar top
      const statusBar  = document.getElementById('status-bar')
      const statusRect = statusBar?.getBoundingClientRect()
      const rootH      = R * 2 * sx
      const rootW      = R * 2 * sx
      const py         = statusRect
        ? statusRect.top - rootH
        : r.bottom - rootH - 42

      // Scale the root to match canvas scale
      this._root.style.width     = `${rootW.toFixed(1)}px`
      this._root.style.height    = `${rootH.toFixed(1)}px`
      this._root.style.left      = `${(px - rootW / 2).toFixed(1)}px`
      this._root.style.top       = `${py.toFixed(1)}px`
      this._root.style.transform = `scale(${sx.toFixed(4)})`
      this._root.style.transformOrigin = 'top left'

      // fsIcon: centred on hub, which is at root centre
      const fs = 36
      if (this._fsIcon) {
        this._fsIcon.style.left = `${(px - fs / 2).toFixed(1)}px`
        this._fsIcon.style.top  = `${(py + rootH / 2 - fs / 2).toFixed(1)}px`
      }

      if (this._root.style.opacity === '0') {
        requestAnimationFrame(() => {
          this._root.style.opacity = '1'
          // Only show fsIcon if not in fullscreen
          const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement)
          if (this._fsIcon && !isFs) this._fsIcon.style.opacity = '1'
        })
      }
      this._dirty = true
      // A raised moon (elevateMoon, over an overlay) is fixed in pixels where the hub was; it goes back into the root for a moment
      // to be measured where the hub is now, and up again. (Not one put elsewhere on purpose: { at }.)
      if (this._hubElevated && !this._hubAt && !this._reElevating) {
        this._reElevating = true
        const z = Number(this._hubDom.style.zIndex) || 2000001
        this.restoreMoon(); this.elevateMoon(z)
        this._reElevating = false
      }
    }
    this._reposition = _reposition

    setTimeout(_reposition, 300)
    setTimeout(_reposition, 600)

    this._onFsChange = () => {
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement)
      this._fsIcon.style.display = isFs ? 'none' : 'flex'
      if (!isFs && this._root.style.opacity !== '0') this._fsIcon.style.opacity = '1'   // [fsBack] it may never have been faded in
      setTimeout(_reposition, 300)
      setTimeout(_reposition, 600)
    }
    document.addEventListener('fullscreenchange',       this._onFsChange)
    document.addEventListener('webkitfullscreenchange', this._onFsChange)
    // ...and when the window changes size (a phone turned, the browser's bars, a split screen): the canvas is refitted after a moment
    // (Phaser's own 'resize', once the canvas has been refitted to the new size)
    this._onWinResize = () => {
      if (!this._root.isConnected) { scene.scale.off('resize', this._onWinResize); removeEventListener('resize', this._onWinResize); return }      // (a newer joystick took over)
      requestAnimationFrame(_reposition)
      setTimeout(_reposition, 300)
    }
    scene.scale.on('resize', this._onWinResize)
    addEventListener('resize', this._onWinResize)

    // -- Moon hub interactions ------------------------------------------------
    this._hubSwipeStartX    = 0
    this._hubSwipeStartT    = 0
    this._hubDragging       = false
    this._longPressTimer    = null
    this._longPressInterval = null
    this._longPressFired    = false
    const LONG_PRESS_MS     = 700

    this._moonCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      e.stopPropagation()
      this._moonCanvas.setPointerCapture(e.pointerId)
      this._hubSwipeStartX = e.clientX
      this._hubSwipeStartT = performance.now()
      this._hubDragging    = false
      this._longPressFired = false
      this._hubX0 = e.clientX; this._hubY0 = e.clientY
      this._hubAxis = null; this._hubVFired = false; this._hubDashFired = false
      if (this._onPressStart) this._onPressStart()

      this._longPressInterval = setInterval(() => {
        if (this._hubDragging) return
        const elapsed  = performance.now() - this._hubSwipeStartT
        if (elapsed < 80) return
        const progress = Math.min((elapsed - 80) / (LONG_PRESS_MS - 80), 1.0)
        if (this._onLongPressProgress) this._onLongPressProgress(progress)
      }, 16)

      this._longPressTimer = setTimeout(() => {
        this._longPressFired = true
        if (this._longPressInterval) {
          clearInterval(this._longPressInterval)
          this._longPressInterval = null
        }
        if (this._onLongPress) this._onLongPress()
      }, LONG_PRESS_MS)
    }, { passive: false })

    this._moonCanvas.addEventListener('pointermove', (e) => {
      if (performance.now() - this._hubSwipeStartT < 50) return
      if (this._onDashSwipe && !this._hubDashFired && this._dashReady?.()) {              // held full, and flicked: the dash
        const mx = e.clientX - this._hubX0, my = e.clientY - this._hubY0
        if (Math.hypot(mx, my) >= 24) {
          this._hubDashFired = true; this._hubDragging = true; this._hubVFired = true; this._hubAxis = this._hubAxis || 'v'
          if (this._longPressTimer)    { clearTimeout(this._longPressTimer);   this._longPressTimer   = null }
          if (this._longPressInterval) { clearInterval(this._longPressInterval); this._longPressInterval = null }
          this._onDashSwipe(Math.atan2(my, mx) * 180 / Math.PI)
          return
        }
      }
      if (this._hubDashFired) return
      if (!this._hubAxis) {
        const mx = e.clientX - this._hubX0, my = e.clientY - this._hubY0
        if (Math.hypot(mx, my) < 8) return
        this._hubAxis = Math.abs(my) > Math.abs(mx) ? 'v' : 'h'
      }
      if (this._hubAxis === 'v') {
        const my = e.clientY - this._hubY0
        if (!this._hubDragging && Math.abs(my) < 18) return          // a slip of the thumb is still a press
        if (this._longPressTimer)    { clearTimeout(this._longPressTimer);   this._longPressTimer   = null }
        if (this._longPressInterval) { clearInterval(this._longPressInterval); this._longPressInterval = null }
        if (!this._hubDragging) { this._hubDragging = true; if (this._onLongPressCancel) this._onLongPressCancel() }
        if (!this._hubVFired && Math.abs(my) >= 18) {
          this._hubVFired = true
          if (this._onSwipeVertical) this._onSwipeVertical(my < 0 ? 'up' : 'down')
        }
        return
      }
      const dx = e.clientX - this._hubSwipeStartX
      if (Math.abs(dx) > 20) {                                    // a real swipe, not a thumb settling
        if (this._longPressTimer)    { clearTimeout(this._longPressTimer);   this._longPressTimer   = null }
        if (this._longPressInterval) { clearInterval(this._longPressInterval); this._longPressInterval = null }
        this._hubDragging = true
        if (this._onSwipe) this._onSwipe(dx)
        this._hubSwipeStartX = e.clientX
      }
    }, { passive: true })

    this._moonCanvas.addEventListener('pointerup', (e) => {
      e.preventDefault()
      if (this._longPressTimer)    { clearTimeout(this._longPressTimer);   this._longPressTimer   = null }
      if (this._longPressInterval) { clearInterval(this._longPressInterval); this._longPressInterval = null }
      this._moonCanvas.releasePointerCapture(e.pointerId)

      const dt = performance.now() - this._hubSwipeStartT
      const dx = Math.abs(e.clientX - this._hubSwipeStartX)

      if (!this._longPressFired && !this._hubDragging && dt < 700 && dx < 12) {
        if (this._onLongPressCancel) this._onLongPressCancel()
        if (this._onTap) this._onTap()
      } else if (!this._longPressFired) {
        if (this._onLongPressCancel) this._onLongPressCancel()
      }
      if (this._onPressEnd) this._onPressEnd({ dragged: this._hubDragging })

      this._hubDragging    = false
      this._longPressFired = false
    }, { passive: false })

    this._moonCanvas.addEventListener('pointercancel', () => {
      if (this._longPressTimer)    { clearTimeout(this._longPressTimer);   this._longPressTimer   = null }
      if (this._longPressInterval) { clearInterval(this._longPressInterval); this._longPressInterval = null }
      if (this._onLongPressCancel) this._onLongPressCancel()
      if (this._onPressEnd) this._onPressEnd({ dragged: true })
      this._hubDragging    = false
      this._longPressFired = false
    })

    // -- Render loop ----------------------------------------------------------
    // Draws only when something changed or is animating (pin easing, pulses).
    this._raf = null
    const tick = (t) => {
      // A new Joystick removes the old one's elements by id without calling
      // destroy(); stop drawing once ours are gone.
      if (!this._root.isConnected) { this._raf = null; return }
      this._raf = requestAnimationFrame(tick)
      this._now = t
      if (this._dirty || this._animating()) this._draw()
    }
    this._raf = requestAnimationFrame(tick)
  }

  // -- Touch pad -------------------------------------------------------------
  // Where a pointer is, relative to the brooch's centre, in units of R.
  // Uses the pad's on-screen rect, so the root's scale is accounted for.
  _local(e) {
    const b = this._pad.getBoundingClientRect()
    const r = b.width / 2
    const x = (e.clientX - (b.left + r)) / r
    const y = (e.clientY - (b.top + r)) / r
    return { x, y, d: Math.hypot(x, y) }
  }

  // The direction (0..360, 0 right, 90 down) for a point: cardinals ±30°,
  // diagonals the 30° between.
  _sector(x, y) {
    let a = Math.atan2(y, x) * 180 / Math.PI
    if (a < 0) a += 360
    for (const c of [0, 90, 180, 270, 360]) if (Math.abs(a - c) <= 30) return c % 360
    return Math.round((a - 45) / 90) * 90 + 45
  }

  _onStone(x, y) {
    const sx = Math.cos(rad(STONE_AT)) * G.HEAD, sy = Math.sin(rad(STONE_AT)) * G.HEAD
    return Math.hypot(x - sx, y - sy) < G.STONE * 1.8
  }

  // A drag that starts on the ground just above the brooch and comes down onto it is the swipe down too
  // (sheathe), when the ring gestures are on. The scene is told, so the drag is not also a route or a tap.
  _bindAbove() {
    let tr = null
    const down = (e) => {
      tr = null
      if (!this._ringGestures?.() || !this._onSwipeVertical || this._root.contains(e.target)) return
      const b = this._pad.getBoundingClientRect(), R = b.width / 2, cx = b.left + R, cy = b.top + R
      if (e.clientY < cy - R * 0.9 && e.clientY > cy - R * 2.8 && Math.abs(e.clientX - cx) < R * 1.6) tr = { id: e.pointerId, y0: e.clientY, cx, cy, R }
    }
    const move = (e) => {
      if (!tr || e.pointerId !== tr.id) return
      if (Math.hypot(e.clientX - tr.cx, e.clientY - tr.cy) <= tr.R * 1.05 && e.clientY - tr.y0 > tr.R * 0.35) {
        const id = tr.id; tr = null
        this._onRingDrag?.(id)
        this._onSwipeVertical('down')
      }
    }
    const up = () => { tr = null }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    this._unbindAbove = () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
    }
  }

  _bindPad() {
    const pad = this._pad
    this._padMode = null          // 'dir' | 'stone' | 'pend' (waiting to see if it is a gesture) | 'gesture'
    this._padDown = null
    this._padLast = null

    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      e.stopPropagation()
      pad.setPointerCapture(e.pointerId)
      const p = this._local(e)
      if (this._stoneLit && this._stoneTap && this._onStone(p.x, p.y)) {
        this._padMode = 'stone'
        this._padDown = { x: e.clientX, y: e.clientY }
        return
      }
      // while something owns the moon, an up/down swipe from anywhere on the ring is its gesture:
      // wait a moment to see which this is before steering
      if (this._ringGestures?.() && this._onSwipeVertical) {
        this._pendSpin = false
        this._padMode = 'pend'
        this._padDown = { x: e.clientX, y: e.clientY }
        this._padLast = { x: p.x, y: p.y }
        clearTimeout(this._padPendT)
        this._padPendT = setTimeout(() => this._padCommit(), 70)
        return
      }
      if (this._onRingRelease) {          // it might be a turn of the hoop: wait a moment before steering
        this._padMode = 'pend'; this._pendSpin = true
        this._padDown = { x: e.clientX, y: e.clientY }
        this._padLast = { x: p.x, y: p.y }
        this._spin = this._newSpin(p)
        clearTimeout(this._padPendT)
        this._padPendT = setTimeout(() => this._padCommit(), this._sector(p.x, p.y) === STONE_AT ? PEND_NE_MS : PEND_MS)
        return
      }
      this._padMode = 'dir'
      this._spin = null
      this._setDir(this._sector(p.x, p.y))
    }, { passive: false })

    pad.addEventListener('pointermove', (e) => {
      if (!this._padMode) return
      const p = this._local(e)
      if (this._padMode === 'gesture' || this._padMode === 'spent') return
      if (this._padMode === 'spin') { this._turn(p); return }
      if (this._padMode === 'pend' && this._pendSpin) {
        this._padLast = { x: p.x, y: p.y }
        if (p.d >= G.DEAD && this._watchTurn(p)) { clearTimeout(this._padPendT); this._padPendT = null }
        return
      }
      if (this._padMode === 'pend') {
        const dx = e.clientX - this._padDown.x, dy = e.clientY - this._padDown.y
        this._padLast = { x: p.x, y: p.y }
        if (Math.abs(dy) >= 18 && Math.abs(dy) > Math.abs(dx) * 1.4) {
          clearTimeout(this._padPendT); this._padPendT = null
          this._padMode = 'gesture'
          this._onSwipeVertical(dy < 0 ? 'up' : 'down')
        } else if (Math.hypot(dx, dy) >= 12) this._padCommit()
        return
      }
      // A press that starts on the lit stone but slides becomes steering.
      if (this._padMode === 'stone') {
        if (Math.hypot(e.clientX - this._padDown.x, e.clientY - this._padDown.y) < 10) return
        this._padMode = 'dir'
      }
      if (p.d < G.DEAD) return           // too near the centre to read an angle
      if (this._onRingRelease && !this._ringGestures?.() && this._watchTurn(p)) return
      this._setDir(this._sector(p.x, p.y))
    })

    const end = () => {
      if (this._padMode === 'stone') this._stoneTap?.()
      if (this._padMode === 'pend') {                       // a quick tap on the ring: one step
        this._padCommit()
        this._padMode = null
        this._spin = null; this._pendSpin = false; this._open = 0
        setTimeout(() => { if (!this._padMode) this._setDir(null) }, 90)
        return
      }
      this._padMode = null
      this._spin = null; this._pendSpin = false; this._open = 0
      clearTimeout(this._padPendT); this._padPendT = null
      this._setDir(null)
    }
    pad.addEventListener('pointerup', end)
    pad.addEventListener('pointercancel', end)
    pad.addEventListener('lostpointercapture', () => { if (this._padMode) end() })
  }
  // TURN TO RELEASE. The finger's angle round the centre, and how far it has turned. Two tallies:
  //   tot  the net turn since the press began, either way, never reset: it carries the hoop on screen and frees the pin
  //        (however slowly it was turned, and whichever way)
  //   acc  turning one way within SPIN_WINDOW: when it reaches SPIN_ENTER the turn takes over from steering
  _newSpin(p) {
    const a = Math.atan2(p.y, p.x) * 180 / Math.PI
    return { last: a, a0: a, tot: 0, acc: 0, t0: performance.now(), on: false }
  }
  _turnBy(p) {
    const s = this._spin, a = Math.atan2(p.y, p.x) * 180 / Math.PI
    let d = a - s.last; if (d > 180) d -= 360; else if (d < -180) d += 360
    s.last = a
    s.tot += d
    return d
  }
  // while steering: has this become a turn of the hoop? (true: yes, steering lets go)
  _watchTurn(p) {
    const now = performance.now()
    if (!this._spin) { this._spin = this._newSpin(p); return false }
    const s = this._spin, d = this._turnBy(p)
    if (!d) return false
    if (this._free()) return true
    if (s.acc && Math.sign(d) !== Math.sign(s.acc)) { s.acc = 0; s.t0 = now }          // turned back: start again
    if (!s.acc || now - s.t0 > SPIN_WINDOW) { s.acc = 0; s.t0 = now }                    // too slow to be a turn: it is steering
    s.acc += d
    if (Math.abs(s.acc) < SPIN_ENTER) return false
    s.on = true
    this._padMode = 'spin'
    this._setDir(null)                                                                    // the feet let go
    try { navigator.vibrate?.(8) } catch (_) {}
    this._dirty = true
    return true
  }
  _turn(p) {
    if (p.d < G.DEAD) return
    this._turnBy(p)
    this._free()
    this._dirty = true
  }
  // Has the gap (kept opposite the finger) been carried to the needle's point? Then the pin is free.
  _free() {
    const s = this._spin
    if (!s || !s.tot) return false
    const dir = Math.sign(s.tot)
    const d0 = ((dir * (s.a0 + 180 - G.GAP_AT)) % 360 + 360) % 360                       // how far round the gap already is, this way
    const need = Math.max(SPIN_MIN, d0 <= 180 ? 180 - d0 : 540 - d0)
    if (Math.abs(s.tot) < need) return false
    this._padMode = 'spent'
    this._open = dir * 180; this._ringVel = 0                                              // the hoop springs open, whichever way it was turned
    this._spin = null
    this._pinT = performance.now()
    try { navigator.vibrate?.([20, 40, 30]) } catch (_) {}
    this._dirty = true
    this._onRingRelease?.()
    return true
  }

  // it was not a gesture: steer, from where the finger is now
  _padCommit() {
    clearTimeout(this._padPendT); this._padPendT = null
    if (this._padMode !== 'pend') return
    this._padMode = 'dir'
    const q = this._padLast
    if (q) this._setDir(this._sector(q.x, q.y))
  }

  _setDir(deg) {
    if (deg === this._dirDeg) return
    this._dirDeg = deg
    if (deg === null) {
      this.force = 0
      this.angle = 0
    } else {
      this.force = this.radius
      this.angle = deg > 180 ? deg - 360 : deg     // keep the old -90..180 convention
    }
    this._dirty = true
  }

  // -- Drawing ---------------------------------------------------------------
  _sizeCanvas() {
    const dpr = window.devicePixelRatio || 1
    const px  = this._drawHalf * 2
    this._canvas.width  = Math.round(px * dpr)
    this._canvas.height = Math.round(px * dpr)
    this._ctx = this._canvas.getContext('2d')
    this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  // Where the hoop should be turned to: fastened (0), or as far round as a circling finger has taken it.
  _ringTarget() {
    if (this._open) return this._open
    if (this._auto) {                                                     // turning by itself: eased, a half round
      const k = Math.min(1, (performance.now() - this._auto.t0) / this._auto.ms)
      return this._auto.dir * 180 * (k * k * (3 - 2 * k))
    }
    const s = this._spin
    return s && Math.abs(s.tot) >= 6 ? s.a0 + 180 - G.GAP_AT + s.tot : 0          // the gap sits opposite the finger
  }

  _animating() {
    const off = Math.abs(this._ringTarget() - this._ringRot)
    return off > 0.3 || Math.abs(this._ringVel) > 0.05 || !!this._auto || !!this._hint || this._stoneLit || this._badgeGlow || this._charge > 0 || (this._now || 0) - this._pinT < PIN_MS ||
      (!!this._metal.fancy && ((this._now || 0) % SHEEN_EVERY) < SHEEN_MS + 60)
  }

  _draw() {
    this._dirty = false
    const ctx = this._ctx, E = this._drawHalf, R = this.radius, m = this._metal
    const t = this._now || 0
    ctx.clearRect(0, 0, E * 2, E * 2)
    ctx.save()
    ctx.translate(E, E)

    // turn the hoop toward its target: briskly while held, gently back to fastened
    const d = this._ringTarget() - this._ringRot
    const dtf = Math.min(2.5, (t - (this._lastT || t)) / 16.7); this._lastT = t
    if (this._open) {                                                    // sprung open: a little overshoot, settling
      this._ringVel += (d * 0.2 - this._ringVel * 0.42) * dtf
      this._ringRot += this._ringVel * dtf
    } else {
      this._ringVel = 0
      this._ringRot += d * (this._ringTarget() !== 0 ? 0.5 : 0.12)
    }
    const gapAt = G.GAP_AT + this._ringRot

    // the hoop and its two ends
    this._arc(ctx, G.RING * R, gapAt + G.GAP, gapAt - G.GAP + 360, G.BAND * R * (m.fancy ? 1.3 : 1), m)
    if (m.fancy) this._fancy(ctx, R, gapAt, t, m)
    const end = m.fancy ? this._plate : this._terminal
    end.call(this, ctx, R, gapAt + G.GAP, -1, m)
    end.call(this, ctx, R, gapAt - G.GAP,  1, m)

    // long-press charge: gold runs round the hoop from one end to the other
    if (this._charge > 0) {
      const a0 = gapAt + G.GAP, span = 360 - 2 * G.GAP
      const k = Math.min(1, this._charge * 1.4)
      this._glow(ctx, R, a0, a0 + span * this._charge, `rgba(${GOLD_GLOW},${(0.35 + 0.6 * k).toFixed(3)})`)
    }
    // the step drill's called direction
    if (this._hint) {
      const pulse = 0.5 + 0.5 * Math.sin(t / 180)
      const a = this._hint.strength * (0.35 + 0.55 * pulse)
      this._glow(ctx, R, this._hint.deg - 20, this._hint.deg + 20, `rgba(${GOLD_GLOW},${a.toFixed(3)})`)
    }
    // the held direction
    if (this._dirDeg !== null) {
      this._glow(ctx, R, this._dirDeg - 20, this._dirDeg + 20, `rgba(${GOLD_GLOW},0.9)`)
    }

    // the pin comes free: lifted out along its own line and set back, the stone alight
    const kp = (t - this._pinT) / PIN_MS, free = kp >= 0 && kp < 1 ? Math.sin(Math.PI * kp) : 0
    ctx.save(); ctx.translate(Math.cos(rad(STONE_AT)) * R * 0.3 * free, Math.sin(rad(STONE_AT)) * R * 0.3 * free)
    this._pin(ctx, R, STONE_AT, m)
    this._stone(ctx, R, m, t, free > 0.05)
    ctx.restore()

    // thin metal bezel round the moon hub (the hub itself is DOM, on top)
    ctx.beginPath(); ctx.arc(0, 0, G.HUB * R + 2.5, 0, Math.PI * 2)
    ctx.fillStyle = m.base; ctx.fill()
    ctx.strokeStyle = m.dark; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()
  }

  _arc(ctx, r, a0, a1, w, m) {
    ctx.lineCap = 'butt'
    ctx.beginPath(); ctx.arc(0, 0, r, rad(a0), rad(a1)); ctx.strokeStyle = m.dark; ctx.lineWidth = w + 1.6; ctx.stroke()
    ctx.beginPath(); ctx.arc(0, 0, r, rad(a0), rad(a1)); ctx.strokeStyle = m.base; ctx.lineWidth = w; ctx.stroke()
    ctx.beginPath(); ctx.arc(0, 0, r - w * 0.18, rad(a0), rad(a1)); ctx.strokeStyle = m.light
    ctx.lineWidth = Math.max(0.8, w * 0.28); ctx.stroke()
  }

  // A fancy brooch (the gold), after the Tara brooch: a broad hoop engraved with two fine lines and a running band of
  // lozenges between them; and now and then (SHEEN_EVERY) a soft gleam passing slowly round it, from one end to the other.
  _fancy(ctx, R, gapAt, t, m) {
    const r = G.RING * R, w = G.BAND * R * 1.3, a0 = gapAt + G.GAP, span = 360 - 2 * G.GAP
    ctx.save()
    ctx.strokeStyle = m.dark; ctx.globalAlpha = 0.65; ctx.lineWidth = Math.max(0.6, w * 0.12)
    for (const o of [-0.34, 0.34]) { ctx.beginPath(); ctx.arc(0, 0, r + o * w, rad(a0 + 5), rad(a0 + span - 5)); ctx.stroke() }
    ctx.fillStyle = m.dark; ctx.globalAlpha = 0.7
    for (let a = a0 + 9; a < a0 + span - 6; a += 9) {
      ctx.save(); ctx.rotate(rad(a)); ctx.translate(r, 0); ctx.rotate(Math.PI / 2)
      ctx.beginPath(); ctx.moveTo(w * 0.24, 0); ctx.lineTo(0, w * 0.17); ctx.lineTo(-w * 0.24, 0); ctx.lineTo(0, -w * 0.17); ctx.closePath(); ctx.fill()
      ctx.restore()
    }
    ctx.globalAlpha = 1
    const k = (t % SHEEN_EVERY) / SHEEN_MS
    if (k < 1) {
      const e = k * k * (3 - 2 * k), at = a0 + span * e, a = Math.sin(Math.PI * k)
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'
      ctx.shadowColor = 'rgba(255,246,214,0.6)'; ctx.shadowBlur = 6
      ctx.beginPath(); ctx.arc(0, 0, r, rad(Math.max(a0, at - 24)), rad(Math.min(a0 + span, at + 4)))
      ctx.strokeStyle = `rgba(255,248,222,${(0.4 * a).toFixed(3)})`; ctx.lineWidth = w * 0.8; ctx.stroke()
    }
    ctx.restore()
  }

  // The gold's end: a flat plate, square-cut, its border engraved, an amber stud set in it.
  _plate(ctx, R, a, dir, m) {
    const w = G.BAND * R * 1.3
    ctx.save(); ctx.rotate(rad(a)); ctx.translate(G.RING * R, 0)
    ctx.beginPath()
    ctx.moveTo(-w * 0.5, -dir * w * 0.15); ctx.lineTo(-w * 1.3, dir * w * 1.1); ctx.lineTo(-w * 1.3, dir * w * 2.7)
    ctx.lineTo(w * 1.3, dir * w * 2.7); ctx.lineTo(w * 1.3, dir * w * 1.1); ctx.lineTo(w * 0.5, -dir * w * 0.15); ctx.closePath()
    ctx.fillStyle = m.base; ctx.fill(); ctx.strokeStyle = m.dark; ctx.lineWidth = 1; ctx.stroke()
    ctx.globalAlpha = 0.6; ctx.lineWidth = Math.max(0.6, w * 0.1)
    ctx.strokeRect(-w * 1.0, dir > 0 ? w * 1.3 : -w * 2.45, w * 2.0, w * 1.15)
    ctx.globalAlpha = 1
    ctx.beginPath(); ctx.arc(0, dir * w * 1.88, w * 0.55, 0, Math.PI * 2)
    ctx.fillStyle = m.amber || m.enamel; ctx.fill(); ctx.strokeStyle = m.dark; ctx.lineWidth = 0.8; ctx.stroke()
    ctx.beginPath(); ctx.arc(-w * 0.15, dir * w * 1.88 - w * 0.15, w * 0.18, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,220,170,0.85)'; ctx.fill()
    ctx.restore()
  }

  _glow(ctx, R, a0, a1, colour) {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.shadowColor = colour; ctx.shadowBlur = 10
    ctx.beginPath(); ctx.arc(0, 0, G.RING * R, rad(a0), rad(a1))
    ctx.strokeStyle = colour; ctx.lineWidth = G.BAND * R * 1.6; ctx.stroke()
    ctx.restore()
  }

  // A flattened, flared end plate with a drop of enamel -- a brooch's end,
  // not a torc's round buffer. `dir` (+1/-1) is which way it flares.
  _terminal(ctx, R, a, dir, m) {
    const w = G.BAND * R
    ctx.save(); ctx.rotate(rad(a)); ctx.translate(G.RING * R, 0)
    ctx.beginPath()
    ctx.moveTo(-w * 0.55, -dir * w * 0.2)
    ctx.lineTo(-w * 1.25, dir * w * 1.9)
    ctx.quadraticCurveTo(0, dir * w * 2.5, w * 1.25, dir * w * 1.9)
    ctx.lineTo(w * 0.55, -dir * w * 0.2)
    ctx.closePath()
    ctx.fillStyle = m.base; ctx.fill(); ctx.strokeStyle = m.dark; ctx.lineWidth = 1; ctx.stroke()
    ctx.beginPath(); ctx.ellipse(0, dir * w * 1.35, w * 0.62, w * 0.55, 0, 0, Math.PI * 2)
    ctx.fillStyle = m.enamel; ctx.fill(); ctx.strokeStyle = m.dark; ctx.lineWidth = 0.8; ctx.stroke()
    ctx.restore()
  }

  // Head looped over the hoop at `ha`; shaft across behind the moon; point
  // out past the far side.
  _pin(ctx, R, ha, m) {
    const hx = Math.cos(rad(ha)) * G.HEAD * R, hy = Math.sin(rad(ha)) * G.HEAD * R
    const ta = ha + 180
    const tx = Math.cos(rad(ta)) * G.TIP * R, ty = Math.sin(rad(ta)) * G.TIP * R
    const w = G.PIN * R
    const len = Math.hypot(tx - hx, ty - hy)
    const ux = (tx - hx) / len, uy = (ty - hy) / len
    const nx = -uy * w / 2, ny = ux * w / 2
    const sx = hx + ux * w * 1.2, sy = hy + uy * w * 1.2
    ctx.beginPath()
    ctx.moveTo(sx + nx, sy + ny)
    ctx.lineTo(tx - ux * w * 3 + nx * 0.8, ty - uy * w * 3 + ny * 0.8)
    ctx.lineTo(tx, ty)
    ctx.lineTo(tx - ux * w * 3 - nx * 0.8, ty - uy * w * 3 - ny * 0.8)
    ctx.lineTo(sx - nx, sy - ny)
    ctx.closePath()
    const g = ctx.createLinearGradient(sx + nx, sy + ny, sx - nx, sy - ny)
    g.addColorStop(0, m.light); g.addColorStop(0.5, m.base); g.addColorStop(1, m.dark)
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = m.dark; ctx.lineWidth = 1; ctx.stroke()
    // collar where the shaft leaves the loop
    ctx.beginPath()
    ctx.moveTo(sx + nx * 1.6 + ux * 2, sy + ny * 1.6 + uy * 2)
    ctx.lineTo(sx - nx * 1.6 + ux * 2, sy - ny * 1.6 + uy * 2)
    ctx.strokeStyle = m.dark; ctx.lineWidth = 3; ctx.stroke()
    ctx.strokeStyle = m.light; ctx.lineWidth = 1.4; ctx.stroke()
    // head: a loop wrapped round the hoop
    ctx.beginPath(); ctx.arc(hx, hy, G.BAND * R * 1.35, 0, Math.PI * 2)
    ctx.strokeStyle = m.dark; ctx.lineWidth = 3.4; ctx.stroke()
    ctx.strokeStyle = m.light; ctx.lineWidth = 1.6; ctx.stroke()
  }

  _stone(ctx, R, m, t, free = false) {
    const x = Math.cos(rad(STONE_AT)) * G.HEAD * R, y = Math.sin(rad(STONE_AT)) * G.HEAD * R
    const cr = G.STONE * R, lit = this._stoneLit || this._badgeGlow || free
    if (lit) {
      const k = 0.55 + 0.45 * Math.sin(t / 260)
      ctx.save(); ctx.shadowColor = `rgba(${CYAN_GLOW},${k.toFixed(3)})`; ctx.shadowBlur = 8 + 12 * k
      ctx.beginPath(); ctx.arc(x, y, cr * 1.1, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(${CYAN_GLOW},${(0.5 * k).toFixed(3)})`; ctx.fill(); ctx.restore()
    }
    ctx.beginPath(); ctx.arc(x, y, cr, 0, Math.PI * 2); ctx.fillStyle = m.base; ctx.fill()
    ctx.strokeStyle = m.dark; ctx.lineWidth = 1; ctx.stroke()
    const sr = cr * 0.72
    const g = ctx.createRadialGradient(x - sr * 0.35, y - sr * 0.35, sr * 0.1, x, y, sr)
    if (lit) { g.addColorStop(0, '#e6fdff'); g.addColorStop(0.4, '#39d4f0'); g.addColorStop(1, '#063a4a') }
    else     { g.addColorStop(0, '#6f8a93'); g.addColorStop(0.5, '#23414b'); g.addColorStop(1, '#081a20') }
    ctx.beginPath(); ctx.arc(x, y, sr, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill()
  }

  // -- Fullscreen -----------------------------------------------------------
  _requestFullscreen() {
    const el = document.documentElement
    try {
      if (el.requestFullscreen)            el.requestFullscreen()
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen()
    } catch (e) {}
  }

  // -- Glows ------------------------------------------------------------------
  // Long-press progress on the moon (menu charge), 0..1.
  drawChargeGlow(progress) {
    this._charge = Math.max(0, progress || 0)
    this._dirty = true
  }

  // A badge prompt is active (e.g. disembark). Lights the stone. 1 on, 0 off.
  drawBadgeGlow(progress) {
    this._badgeGlow = (progress || 0) > 0
    this._dirty = true
  }

  // -- The stone ----------------------------------------------------------------
  // Lit while there's something to interact with; onTap runs when it's tapped.
  setStone(lit, onTap = null) {
    this._stoneLit = !!lit
    this._stoneTap = lit ? onTap : null
    this._dirty = true
  }

  setMetal(name) {
    this._metal = METALS[name] || METALS.bronze
    this._dirty = true
  }

  // -- Moon canvas access ---------------------------------------------------
  getMoonCanvas() { return this._moonCanvas }
  getMoonRadius() { return Math.round(this.radius * 0.27) }

  // Temporarily lifts the moon hub (backing + canvas) out of _root's normal
  // stacking context so it can render and take input ABOVE another high
  // z-index overlay (corraHarp.js's harp overlay, z-index:2000000), while
  // staying the exact same widget instance. Call hideDirections() alongside
  // this if the brooch shouldn't show through as well.
  elevateMoon(zIndex = 2000001, at = null) {      // at: { left, top } (px) to put it elsewhere while raised; default, where it is
    if (!this._hubDom || this._hubElevated) return
    const rect = this._hubDom.getBoundingClientRect()
    this._hubPrevStyle = {
      position: this._hubDom.style.position,
      left:     this._hubDom.style.left,
      top:      this._hubDom.style.top,
      zIndex:   this._hubDom.style.zIndex,
      parent:   this._hubDom.parentNode,
      next:     this._hubDom.nextSibling,
    }
    document.body.appendChild(this._hubDom)      // out of _root while raised: _root's transform makes it the frame 'fixed' is measured in, and its own z-index would keep the hub under any overlay
    this._hubDom.style.position = 'fixed'
    this._hubDom.style.left     = `${at?.left ?? rect.left}px`
    this._hubDom.style.top      = `${at?.top ?? rect.top}px`
    this._hubDom.style.width    = `${rect.width}px`
    this._hubDom.style.height   = `${rect.height}px`
    this._hubDom.style.zIndex   = String(zIndex)
    this._hubElevated = true
    this._hubAt = at
  }

  // Reverts elevateMoon(), handing the hub back to _reposition().
  restoreMoon() {
    if (!this._hubDom || !this._hubElevated) return
    const prev = this._hubPrevStyle || {}
    if (prev.parent) prev.parent.insertBefore(this._hubDom, prev.next?.parentNode === prev.parent ? prev.next : null)          // back into _root
    this._hubDom.style.position = prev.position || 'absolute'
    this._hubDom.style.left     = prev.left     || ''
    this._hubDom.style.top      = prev.top      || ''
    this._hubDom.style.zIndex   = prev.zIndex   || '2'
    this._hubDom.style.width    = ''
    this._hubDom.style.height   = ''
    this._hubElevated  = false
    this._hubPrevStyle = null
    this._hubAt = null
    this._reposition?.()
  }

  // -- The four buttons ----------------------------------------------------------
  // Before the brooch is his, the way round is the old d-pad: four square buttons round the moon. setControls('buttons')
  // swaps the hoop for them, and setControls('brooch') puts the hoop back (it is the default). While the buttons are
  // up the hoop's touch pad is off, so there is nothing to turn.
  _makeButtons() {
    const R = this.radius, size = 40, off = R * G.HUB + size / 2 + 4
    const ARROW = { up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7' }
    const AT = { up: [0, -off], down: [0, off], left: [-off, 0], right: [off, 0] }
    this._controls  = 'brooch'
    this._btnActive = null
    this._btns = Object.keys(ARROW).map(dir => {
      const b = document.createElement('div')
      b._dir = dir
      b.style.cssText = [
        'position:absolute;z-index:3;box-sizing:border-box;',
        `width:${size}px;height:${size}px;`,
        `left:${(R + AT[dir][0] - size / 2).toFixed(1)}px;top:${(R + AT[dir][1] - size / 2).toFixed(1)}px;`,
        'display:flex;align-items:center;justify-content:center;border-radius:8px;',
        'background:rgba(8,8,8,0.82);border:1px solid rgba(212,175,55,0.55);',
        'touch-action:none;pointer-events:none;opacity:0;transition:opacity 0.25s ease;',
      ].join('')
      b.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="rgba(212,175,55,0.9)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${ARROW[dir]}"/></svg>`
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture?.(e.pointerId); this._pressBtn(b) })
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => this._releaseBtn(b))
      this._root.appendChild(b)
      return b
    })
  }
  _pressBtn(b) {
    if (this._btnActive && this._btnActive !== b) this._releaseBtn(this._btnActive)
    this._btnActive = b
    b.style.background = 'rgba(20,18,8,0.98)'; b.style.borderColor = 'rgba(245,208,96,1)'
    this._setDir(DIR_DEG[b._dir])
  }
  _releaseBtn(b) {
    if (this._btnActive !== b) return
    this._btnActive = null
    b.style.background = 'rgba(8,8,8,0.82)'; b.style.borderColor = 'rgba(212,175,55,0.55)'
    this._setDir(null)
  }
  // 'brooch' (the hoop, the default) or 'buttons' (the four square buttons, before the brooch is his)
  setControls(mode) {
    const m = mode === 'buttons' ? 'buttons' : 'brooch'
    if (this._controls === m) return
    this._controls = m
    this.reset()
    this._applyVisibility()
    this._dirty = true
  }

  // -- A close mark on the moon ----------------------------------------------------
  // The pack lights an X on the moon while it is open and nothing is being looked at: the moon is its way out.
  _makeCloseMark() {
    const m = document.createElement('div')
    m.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;border-radius:50%;pointer-events:none;opacity:0;transition:opacity 0.16s ease;background:rgba(6,5,3,0.28);'
    m.innerHTML = '<svg viewBox="0 0 24 24" width="62%" height="62%" fill="none" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" stroke="#120d06" stroke-width="5.6"/><path d="M6 6l12 12M18 6L6 18" stroke="#f2e2a8" stroke-width="2.6"/></svg>'
    this._hubDom.appendChild(m)
    this._closeMark = m
  }
  setCloseMark(on) {
    if (this._closeMark) this._closeMark.style.opacity = on ? '1' : '0'
    const fs = document.getElementById('pgr-fullscreen-btn')                   // (its brackets would sit over the X, and take the tap)
    if (fs) fs.style.visibility = on ? 'hidden' : ''
  }

  // -- Public API -----------------------------------------------------------
  reset() {
    this.force = 0
    this.angle = 0
    this._padMode = null
    if (this._btnActive) this._releaseBtn(this._btnActive)
    this._setDir(null)
  }

  hideRing() {
    this._ringHidden = true
    this._applyVisibility()
  }

  showRing() {
    this._ringHidden = false
    this._applyVisibility()
  }

  _applyVisibility() {
    const buttons = this._controls === 'buttons'
    this._canvas.style.opacity = (this._ringHidden || this._dirsHidden || buttons) ? '0' : '1'
    this._pad.style.pointerEvents = (this._dirsHidden || buttons) ? 'none' : 'all'
    const on = buttons && !this._dirsHidden && !this._ringHidden
    for (const b of this._btns || []) { b.style.opacity = on ? '1' : '0'; b.style.pointerEvents = on ? 'all' : 'none' }
  }

  // -- Tutorial highlight ------------------------------------------------------
  // highlight('up'|'down'|'left'|'right', strength 0..1) makes that part of
  // the hoop pulse gold; highlight(null) clears it. Independent of the held
  // direction's glow, so it survives the player actually pressing it.
  highlight(dir, strength = 1) {
    const on = dir && DIR_DEG[dir] !== undefined && strength > 0
    this._hint = on ? { deg: DIR_DEG[dir], strength: Math.min(1, strength) } : null
    this._dirty = true
  }

  // The hoop turns a half round by itself, the pin comes free, and onRingRelease runs (the menu): what a finger
  // does, shown once. A scene uses it to teach the turn without a word. Does nothing while a finger is on the ring.
  // Returns false if it could not start.
  autoTurn({ ms = 1000, dir = 1 } = {}) {
    if (this._padMode || this._auto || this._open) return false
    this._auto = { t0: performance.now(), ms, dir }
    this._dirty = true
    const done = () => {
      if (!this._auto) return
      const a = this._auto
      if (performance.now() - a.t0 < a.ms) { requestAnimationFrame(done); return }
      this._auto = null
      this._open = a.dir * 180; this._ringVel = 0                       // sprung open, as after a finger's turn
      this._pinT = performance.now()
      try { navigator.vibrate?.([20, 40, 30]) } catch (_) {}
      this._dirty = true
      this._onRingRelease?.()
      setTimeout(() => { if (!this._padMode) { this._open = 0; this._dirty = true } }, 700)   // no finger to hold it: it closes again
    }
    requestAnimationFrame(done)
    return true
  }

  // The whole brooch goes, and stops taking touches, leaving the moon alone
  // in its hub. (All eight directions: a tap aimed at a dialogue button
  // must not walk the player across the map.)
  hideDirections() {
    this._dirsHidden = true
    this._applyVisibility()
    this.reset?.()
  }

  showDirections() {
    this._dirsHidden = false
    this._applyVisibility()
  }

  destroy() {
    if (this._raf) cancelAnimationFrame(this._raf)
    if (this._longPressTimer)    clearTimeout(this._longPressTimer)
    if (this._longPressInterval) clearInterval(this._longPressInterval)
    if (this._onFsChange) {
      document.removeEventListener('fullscreenchange',       this._onFsChange)
      document.removeEventListener('webkitfullscreenchange', this._onFsChange)
    }
    if (this._onWinResize) { this.scene?.scale?.off?.('resize', this._onWinResize); removeEventListener('resize', this._onWinResize) }
    this._unbindAbove?.()
    if (this._root?.parentNode)   this._root.parentNode.removeChild(this._root)
    if (this._fsIcon?.parentNode) this._fsIcon.parentNode.removeChild(this._fsIcon)
  }
}

