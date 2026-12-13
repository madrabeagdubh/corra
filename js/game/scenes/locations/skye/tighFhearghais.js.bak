// tighFhearghais.js
// Location: js/game/scenes/locations/skye/tighFhearghais.js
//
// Tigh Fhearghais -- Fergus's cabin, where the champion wakes after the landing.
//
// An OFFICIAL map, like every other place: public/maps/skyeMaps/skye_tigh.json, drawn by the
// perspective ground (the walls are 'wallplane' buildings, the furniture and hearth 'cuboid'
// ones: effects/pgr/pgrBuildings.js; the painted textures are tighRoom.js -> public/assets/tigh/).
// So the hoop, the tap-to-path marker, the examine panel and the conversation cards are the
// game's own.
//
// The scripted morning (step 2):
//   the champion wakes (a slow blink); Fergus talks (conversation cards, at the reader's pace),
//   draws the curtain, throws the brooch onto the chest's lid and says his clothes are in the chest,
//   then leaves, closing the door. The champion gets up (in his shirt, the hoop not his yet).
//   The chest: the moonTile offers it, and the lid lifts on his clothes with the brooch pinned to the
//   brat, winking. The hoop fades in and is lit (the room dims round it): that is the brooch. Turning
//   it unpins it and spreads the brat, which is the pack: the chest's contents (his armour) lie in the
//   ground strip under the name of the chest. Putting the armour on is what dresses him; without it he
//   will not go out of the door. Once the pack is shut the brooch lifts from the chest and pins at his
//   shoulder, and the way out is lit. (One teaching of the pack, and the turn is how he gets into it.)
//
// ?script=0 skips the morning (the champion is up at once, hoop and all); ?eyes=0 skips the blink.
// ?zoom=1.4 comes in or out.
// Things are looked at from the moonTile: stand by one and a ? shows over the moon; tap it and the words
// come up as a caption (no dialogue, no blur, nothing locked).
//
// The dialogue is tools/dialogue/drafts/tighFhearghais*.dlg -> public/data/skye/tighFhearghais.js
// (two conversations: the light at the curtain; the rescue). What can be looked at is
// public/data/skye/skyeTigh.js.

import Phaser from 'phaser'
import SkyeScene from './skyeScene.js'
import PerspectiveGroundRenderer from '../../../effects/perspectiveGroundRenderer.js'
import { GameState } from '../../../systems/gameState.js'
import { brat } from '../../../effects/brat.js'
import { createItem } from '../../../ui/inventory/itemDefinitions.js'
import { saveInventory } from '../../../ui/inventory/inventoryStore.js'
import { GameSettings } from '../../../settings/gameSettings.js'
import { paintSolids } from './tighRoom.js'
import SkyeCaption from './skyeCaption.js'
import { setupTapOnly } from './skyeTapOnly.js'
import { checkLook, lookIcon, LOOK_KINDS } from './skyeLook.js'
import { KNIFE_SVG as KNIFE_ON_MOON } from '../../../effects/cutting.js'
import { openVase } from '../../../ui/vase/vaseToy.js'
import { readVase } from '../../../ui/vase/readings.js'
import { openStewFeeding } from '../../../ui/stew/stewFeeding.js'
import { openDreamWater } from '../../../ui/dream/dreamWater.js'
import { createStepMeter } from '../../../ui/steps/stepMeter.js'
import { figureBox, impactRing } from './dustDash.js'
import { INK } from '../../../ui/speakers.js'
import { hearthFire } from './skyeFx.js'
import { weather } from '../../../effects/weather.js'

const DATA_DIR = 'skye', DATA_KEY = 'tighFhearghais'
const TS = 48                                           // the map's tile, in logical px
const mid = (c) => c * TS + TS / 2
const STEP_MS = 300
const STRENGTH_KEY = 'tigh_strength', STRENGTH_GROW = 4      // his faints, kept in the save; each one is 4 more steps on every trip after it

const MAP = {
  floor: { x0: 2, x1: 7, y0: 3, y1: 10 },               // the room's cells (inclusive): 6 wide, 8 deep
  bed: [3, 5],                                          // where the champion wakes and stands up: beside the bed
  fearghas: [3, 5],                                       // he begins beside the bed, facing it
  window: [6, 3],                                       // the small window; Fergus stands below it
  door: [4, 10],                                        // the Oryx door tile, on the south edge
  clothes: [3, 6],                                      // by the chest at the foot of the bed
  throwFrom: [4, 8],                                    // where Fergus stands to toss the brooch: nearer the door
  chestTile: [2, 6],                                    // the chest itself (a blocked tile): looked at from the tile beside it
  block: [[2, 3], [3, 3], [7, 3], [4, 3], [5, 3], [2, 4], [2, 5], [6, 6], [7, 6], [2, 6]],  // the corners, woodpile, hearth, bed, table, chest
  chest: { col: 2.5, row: 6.65, up: 0.5 },              // where the brooch lies: on the cloak, on the chest's lid
}
const DOOR_OPEN = 138, DOOR_CLOSED = 137
const LID_OPEN = 0.95                                    // the chest's lid, up (radians from shut): leaning back, low enough to leave the bed in view
const HERO_SCALE = 0.98                                 // the champion (and Fergus) are big beside a low cottage's furniture
const FEARGHAS_SCALE = 1.5
const CAM_ROWS = 5
const FOCAL = 6
const HORIZON = 0.06
// What Fergus says when you wake here after Garbhán (garbhan.js): knocked out, or half drowned. PLACEHOLDERS: English in both fields.
const w2 = (s) => ({ ga: s, en: s })
const WAKE = {
  ko: [w2('There you are. Face down in the grass, and Garbhán\'s boots going the other way.'),
       w2('No shame in it. He has three years on you and no manners at all.'),
       w2('Hearts come back. Rest, eat, think about your feet. Then go and have another look at him.'),
       w2('He\'ll still be there. He always is.')],
  drowned: [w2('There you are. Half the loch came home with you.'),
            w2('Water is no friend to a man with a sword in his hand. Mind where he stands.'),
            w2('And mind where you stand. Rest. When you\'re ready, he\'ll still be there.')],
}
// ⚑ The second stew (_stewTwo): Fergus's lines and the champion's, PLACEHOLDERS for you to correct. who: 'f' Fergus, 'p' the champion.
const GARDEN_STEPS = 40                                // the garden trip, the first time: out of the door, a cut or two, and back
const TRIP_KEY = 'rec_trip', TABLE_KEY = 'rec_table'      // the trip out (perspectiveScene.js _outTrip: the steps go on outside); the flowers on the table
const FLOWER_INK = { noinin: ['#f4efdc', '#e2b83a'], buachalan: ['#e9c234', '#c99a1e'], crobhein: ['#eab22a', '#c2701c'], mearacan: ['#7d8fdc', '#5a66b8'],
  odhrach: ['#8b72c9', '#6a54a6'], minscoth: ['#b65aa4', '#8a3f7c'], lusmor: ['#c4529e', '#e8b6d6'], iur: ['#c8222c', '#1f3a22'] }
const DODGE = [                                        // the knife swung at him: he is out of the way, and says so (a draft)
  ['Seachain!', 'Mind yourself!'], ['Go réidh leis an scian sin.', 'Easy with that knife.'],
  ['Ní bláth mise.', "I'm no flower."], ['Sa ghairdín. Ní anseo.', 'In the garden. Not in here.'],
]
const STEW2_STEPS = 7                                   // the shortest there-and-back is 6 (bed to the table's west side, and back)
const STEW2 = { eat: [{ who: 'p', ga: 'Mmm.', en: 'Mmm.', ms: 1400 }] }          // (his words while eating; Fergus's are the recovery's nodes 8-11)
const PLAYER_INK = '#f5ecc9'
const ZOOM = 1.3                                        // a small room: come in close, so the champion is not a child in it

// The light in the room: a CSS filter on the two world canvases, with the hearth's glow over it.
// Waking is dark, the fire the only light; when the curtain is drawn the day comes in, but it is raining, so it is grey.
const LIGHT_DARK = 'brightness(0.34) contrast(1.08) saturate(0.85)'
const LIGHT_DAY  = 'brightness(1.14) contrast(0.95) saturate(0.62)'
const FIRE_LIT   = { dark: 0.85, day: 0.3, reach: 3.2 }   // the hearth's glow: strength (waking / curtain open), reach in tiles
const DAY_WASH   = { color: 0xb8a0d0, alpha: 0.2 }        // the cast over the room when the day is in: the violet-rose of the dawn (the garden and the yard go on in it, dawnLight.js)

// Looking at things in here: each is offered only from its own spot (px from the spot; a tile is 48). A thing on a blocked
// tile (the bed, the firewood) is looked at from the tile beside it. The clothes keep the island's wider reach.
const LOOK_RANGE = { default: 40, bed: 52, wood: 52 }

export class TighFhearghais extends SkyeScene {
  constructor() { super({ key: 'skye_tigh_fhearghais' }) }
  getMapKey() { return 'skye_tigh' }
  getSkyImage() { return null }
  getCloudShadows() { return false }
  getAmbient() { return 0x4a4038 }

  // Where the champion can walk: the floor, less the bed, table, chest, the hearth and the two cut corners.
  // (Not the map's wallMask: a mask cell is drawn as a tree trunk.) Nothing beyond the door tile either:
  // the wall is a wall.
  isColliding(x, y) {
    const c = Math.floor(x / TS), r = Math.floor(y / TS), f = MAP.floor
    if (c < f.x0 || c > f.x1 || r < f.y0 || r > f.y1) return true
    return MAP.block.some(([bc, br]) => bc === c && br === r)
  }

  // while the morning plays, a tap does nothing
  _onTapBeforePath() { return !this._locked && !this._spot && !this._hold }

  async create(data) {
    // walls rise above the horizon in here; the renderer's settings are put back when we leave
    PerspectiveGroundRenderer.CLIP_TOP_FRAC = 0
    const across = PerspectiveGroundRenderer.TILES_ACROSS, focal = PerspectiveGroundRenderer.FOCAL_LENGTH
    PerspectiveGroundRenderer._psDefault ??= PerspectiveGroundRenderer.PLAYER_SCALE
    this.events.once('shutdown', () => { PerspectiveGroundRenderer.PLAYER_SCALE = PerspectiveGroundRenderer._psDefault; this._teardown(across, focal); if (this._rainLock) { this._rainLock = false; weather.unlock() } })
    await super.create(data)
    const pgr = this.perspectiveGround
    if (!pgr || !this.player) return
    this._q = new URLSearchParams(location.search)
    PerspectiveGroundRenderer.PLAYER_SCALE = Number(this._q.get('ps')) || HERO_SCALE      // set after the await: an earlier shutdown must not undo it
    this._dead = false

    // anything outside the room's floor is darkness, not the clay's brown
    const tm = pgr.tintManager
    if (tm) {
      const orig = tm.getTint.bind(tm), f = MAP.floor
      tm.getTint = (g, x, y) => (g !== 197 && (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1)) ? { h: 28, s: 20, l: 3, alpha: 1 } : orig(g, x, y)
    }
    // come in by narrowing what the screen spans (the camera's own zoom would throw the follow off)
    const z = Number(this._q.get('zoom')) || ZOOM
    PerspectiveGroundRenderer.TILES_ACROSS = across / z
    PerspectiveGroundRenderer.FOCAL_LENGTH = Number(this._q.get('fl')) || FOCAL                // a wide lens: near things loom, far things shrink
    pgr._cameraRowOffset = Number(this._q.get('cam')) || CAM_ROWS            // the camera close behind us: the little room is deep, not a far-off box
    pgr._horizonYFrac = Number(this._q.get('hz')) || HORIZON
    pgr._lastCamX = null
    this._shadowEdges()

    // the pieces this scene changes
    this._bld = (id) => pgr._buildings.find(b => b.id === id)
    this._img = (src) => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = '/' + src })
    this._fearghas = (pgr._encounterFlags || []).find(f => f.visual?.gid === 9203)
    if (this._fearghas) {                                   // Fergus, as big as the champion
      const cs = Number(this._q.get('cs')) || FEARGHAS_SCALE
      this._fearghas.draw = (ctx, x, y, w, g) => { const cv = g._getTileCanvas(9203); if (cv) g._drawBillboard(ctx, cv, x, y, w * cs, 1.2) }
    }
    this._fire = hearthFire(this)                          // the little fire
    this._sleeper(true)
    this._caption = new SkyeCaption({ scene: this, color: PLAYER_INK })     // his own words, unless set otherwise (Fergus's: INK.fearghas)
    this._spent = {}
    this._loot()                                            // the pack, opened by the turn, shows the chest while the clothes are in it
    this._setTop('seat', 'assets/tigh/seatTopEmpty.png')   // the chest is shut: his clothes are inside, not on the lid
    for (const z of this.interactables) if (z.getData?.('type') === 'examine') z.setData('range', LOOK_RANGE[z.getData('id')] ?? LOOK_RANGE.default)

    this.player.setArmorVisible?.(false)                  // he sleeps in his shirt
    const done = GameState.hasNote('tigh_done')            // he has been out of the door: coming back, the morning is over
    if (data?.wake === 'garbhan' && this._fearghas) return this._wakeUp(data.how)      // carried home from the loch
    if (data?.wake === 'faint' && this._fearghas) return this._wakeFromGarden()       // fainted out in the garden: carried in to bed
    const scripted = (this._q.get('script') === '1' || (this._q.get('script') !== '0' && this._q.get('vase') !== '1' && !done)) && !!this._fearghas
    if (!scripted) {
      this._sleeper(false)
      if (done) {                                          // back inside: dressed, the clothes gone from the chest, the bed empty
        this.player.setArmorVisible?.(true)
        this._setTop('bed', 'assets/tigh/bedTopEmpty.png')
      }
      this._placePlayer(done ? [MAP.door[0], MAP.door[1] - 1] : MAP.bed)
      this._fearghasGone = true; this._hideFearghas()
      this._giveBrooch()
      this._dressed = true
      if (this._q.get('dream') === '1') { this._placePlayer([2, 6]); this.time.delayedCall(500, () => this._openDream(() => this._openEyes())) }     // ?script=0&dream=1: straight to the underwater dream
      if (this._q.get('stew') === '1') { this._placePlayer([2, 6]); this.time.delayedCall(500, () => this._stewLines().then(l => this._openStew(null, l))) }     // ?script=0&stew=1: straight to the feeding
      if (this._q.get('leine') === '1') { this._dressed = false; this._leineDev = true; this.player.setArmorVisible?.(false); this._mayGoOut = true }     // ?script=0&leine=1: in his léine, and free to go out (the brat goes on at the door)
      if (this._q.get('vase') === '1') { this._placePlayer([6, 7]); this.time.delayedCall(500, () => this._openVase()) }     // ?script=0&vase=1: straight to the vase (&flowers=N in the tray)
      if (this._q.get('stew2') === '1') {                  // ?script=0&stew2=1: the second stew (&fresh=1 forgets his faints)
        if (this._q.get('fresh') === '1') GameState.setEncounterLayout(STRENGTH_KEY, { faints: 0 })
        this._placePlayer(MAP.bed)
        this.time.delayedCall(500, () => this._stewTwo(async () => { await this.wait(1500); this._openEyes(() => { this._rise(); this.narrativeInProgress = false }) }))
      }
      if (this._q.get('steps')) {                          // ?script=0&steps=12: out of bed on 12 steps (and 4 more for each faint so far; &fresh=1 forgets them)
        if (this._q.get('fresh') === '1') GameState.setEncounterLayout(STRENGTH_KEY, { faints: 0 })
        this._placePlayer(MAP.bed)
        this.time.delayedCall(500, () => this._startTrip({ base: Number(this._q.get('steps')) || 12, retry: true,
          onHome: () => this._caption?.show('Ar ais arís.', 'Back again.', 2500) }))
      }
      return
    }
    this._stowArmour()                                      // his armour is in the chest until he puts it on
    // asleep: the bed holds him, so the player himself is not drawn
    this._locked = true
    this.narrativeInProgress = true
    pgr._playerHidden = true
    this._worldLight(LIGHT_DARK)                            // waking: dark, the hearth the only light
    this._makeFirelight()
    this._placePlayer(MAP.bed)
    this._lockBrooch()
    this._fearghas.tileX = MAP.fearghas[0]; this._fearghas.tileY = MAP.fearghas[1]
    this._fearghas.pose = { dy: 0, sy: 1, sx: -1 }            // turned to the bed (to the west)
    this._camBias = { x: -0.9 * TS, y: 0, k: 1 }            // the camera between him and the bed, so both are seen
    this._paintHead()
    // Two days on from the landing, the rain has eased to a drizzle. There is no sky to see in here, so it eases
    // over the morning, and is the director's again when he leaves (the shutdown below).
    if (!weather.locked) { weather.lock('drizzle', { fade: 45 }); this._rainLock = true }
    const old = this._q.get('script') === 'rescue'          // ?script=rescue: the old morning (the brooch at once)
    if (this._q.get('eyes') === '0') { document.getElementById('landfall-veil')?.remove(); this._fireUp(1); old ? this._run(false) : this._recover(this._q.get('phase') || 'morning') }
    else { if (this.entryData?.entryEdge === 'door') this._fireUp(1); old ? this._run(true) : this._recover(this._q.get('phase')) }      // (in at the door: the fire was lit when he went out)
    { const u = new URL(location.href)                     // (?phase, ?eyes: for this start only; in again at the door, the house goes on)
      if (u.searchParams.has('phase') || u.searchParams.has('eyes')) { u.searchParams.delete('phase'); u.searchParams.delete('eyes'); history.replaceState(history.state, '', u) } }      // the recovery: the dark, the first stew, the dream, the morning, the second stew                                  // the dream first: black, rain, the drowning; then the eyes open
  }

  // Knocked out or half drowned on the loch (garbhan.js, which holds the black over the screen): Fergus has carried
  // you home. You wake dressed, he has a few words, and then the door is yours.
  _wakeUp(how) {
    this._sleeper(false)
    this.player.setArmorVisible?.(true)
    this._setTop('bed', 'assets/tigh/bedTopEmpty.png')
    this._placePlayer(MAP.bed)
    this._fearghas.tileX = MAP.bed[0] + 1; this._fearghas.tileY = MAP.bed[1]
    this._fearghas.pose = { dy: 0, sy: 1, sx: -1 }
    this._giveBrooch()
    this._dressed = true
    this.joystick?.hideDirections?.()
    const lines = WAKE[how] || WAKE.ko
    this._openEyes(async () => {
      for (const l of lines) { if (this._dead) return; this._caption?.show(l.ga, l.en, 3400); await this.wait(3700) }
      if (!this._dead) this.joystick?.showDirections?.()
    })
  }

  _teardown(across, focal) {
    this._dead = true
    // (Phaser keeps this scene object between visits: what was true of the last visit must not carry into the next. The day
    // is let in again when he comes back in; left true, the room stayed in its night light.)
    this._dayIn = false; this._mayGoOut = false; this._vaseOpen = false; this._vasePending = false; this._hold = false; this._woke = false
    PerspectiveGroundRenderer.FOCAL_LENGTH = focal
    PerspectiveGroundRenderer.CLIP_TOP_FRAC = null
    PerspectiveGroundRenderer.TILES_ACROSS = across
    if (this.perspectiveGround) this.perspectiveGround._playerHidden = false
    for (const id of ['tigh-eyes', 'tigh-fade', 'tigh-dark']) document.getElementById(id)?.remove()
    this._meter?.destroy(); this._meter = null; this._trip = null
    try { this._rainHandle?.stop(300) } catch (_) {}; this._rainHandle = null
    const box = document.getElementById('gameContainer'); if (box) { box.style.filter = ''; box.style.transition = '' }
    this._brooch?.parts.forEach(o => o.destroy()); this._brooch = null
    this._clearChest(); this._endSpot(); this._lidG?.destroy(); this._lidG = null
    this._winkG?.destroy(); this._winkG = null; this._winkGl?.destroy(); this._winkGl = null
    if (this._hintOn) { this._hintOn = false; try { this.joystick?.highlight?.(null) } catch (_) {} }
    this._caption?.destroy(); this._caption = null
    this._day?.glow?.destroy(); this._day = null
    this._wash?.destroy(); this._wash = null
    this._firelight?.destroy(); this._firelight = null
    for (const el of [this.perspectiveGround?._groundCanvas, this.perspectiveGround?._objectCanvas]) if (el) { el.style.filter = ''; el.style.transition = '' }
    this._tapOff?.()
  }

  // A tap walks; a drag does nothing here (skyeTapOnly.js). Drawing a route is learned later, in the garden, with the dummy.
  _setupTapToPath() { this._tapOff = setupTapOnly(this) }

  // dark edges: the room fades to shadow at the sides, so the cut corners never show
  _shadowEdges() {
    const w = this.scale.width, h = this.scale.height
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const x = c.getContext('2d')
    x.translate(w / 2, h * 0.52); x.scale(1, h / w)         // an ellipse, wider than the screen is tall
    const g = x.createRadialGradient(0, 0, w * 0.16, 0, 0, w * 0.54)
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0.95)')
    x.fillStyle = g; x.fillRect(-2 * w, -2 * w, 4 * w, 4 * w)
    if (this.textures.exists('tigh_edges')) this.textures.remove('tigh_edges')
    this.textures.addCanvas('tigh_edges', c)
    this._edges = this.add.image(w / 2, h / 2, 'tigh_edges').setScrollFactor(0).setDepth(40)
  }

  // ── little helpers ─────────────────────────────────────────────────────────
  wait(ms) { return new Promise(r => this.time.delayedCall(ms, r)) }
  until(fn) { return new Promise(res => { const t = () => { if (this._dead || fn()) res(); else this.time.delayedCall(80, t) }; t() }) }
  _placePlayer([c, r]) { this.player.logicalX = mid(c); this.player.logicalY = mid(r); this.player.isMoving = false }
  _redraw() { if (this.perspectiveGround) this.perspectiveGround._lastCamX = null }
  // a screen point for a place in the room: tile column, row (the ground's own, so fractions are fine) and height in tiles
  _scr(col, row, up = 0) {
    const g = this.perspectiveGround
    return { x: g._colToScreenX(col, row), y: g._rowToScreenY(row) - up * g._scaleAtRow(row), s: g._scaleAtRow(row) }
  }

  // swap a box's top texture (the bed with and without its sleeper, the chest with and without the clothes)
  async _setTop(id, src) {
    const b = this._bld(id); if (!b) return
    b.topCanvas = await this._img(src); this._redraw()
  }
  _setDoor(gid) { this.mapData.layers[1][MAP.door[1]][MAP.door[0]] = gid; this._redraw(); this._doorSound(gid === DOOR_OPEN) }

  // ── sounds, made here (a creak, a latch, a thump): no files ───────────────
  _audio() { const c = this.sound?.context; if (c?.state === 'suspended') c.resume?.(); return c || null }
  _noise(c, ms) {
    const n = Math.floor(c.sampleRate * ms / 1000), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    const src = c.createBufferSource(); src.buffer = buf; return src
  }
  _tone(c, type, f0, f1, t0, dur, vol) {
    const o = c.createOscillator(), g = c.createGain(); o.type = type
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur)
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05)
  }
  _doorSound(open) {
    try {
      const c = this._audio(); if (!c) return
      const t = c.currentTime + 0.02
      const thump = (at, vol) => { this._tone(c, 'sine', 120, 38, at, 0.2, vol); const n = this._noise(c, 120), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 380; g.gain.setValueAtTime(vol * 0.5, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12); n.connect(f); f.connect(g); g.connect(c.destination); n.start(at) }
      const click = (at) => this._tone(c, 'square', 2100, 1500, at, 0.035, 0.05)
      if (open) {                                          // the latch, then a long hinge-creak, then the leaf comes to rest
        click(t); thump(t + 0.04, 0.25)
        const o = c.createOscillator(), g = c.createGain(), bp = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain()
        o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t + 0.12); o.frequency.linearRampToValueAtTime(190, t + 0.55); o.frequency.linearRampToValueAtTime(120, t + 0.95)
        lfo.frequency.value = 23; lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency)
        bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 5
        g.gain.setValueAtTime(0.0001, t + 0.12); g.gain.exponentialRampToValueAtTime(0.09, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0)
        o.connect(bp); bp.connect(g); g.connect(c.destination); o.start(t + 0.12); lfo.start(t + 0.12); o.stop(t + 1.05); lfo.stop(t + 1.05)
        thump(t + 1.0, 0.12)
      } else {                                             // swung to: a short creak, a heavy thump, the latch drops
        this._tone(c, 'sawtooth', 150, 90, t, 0.35, 0.05)
        thump(t + 0.32, 0.45); click(t + 0.42)
      }
    } catch (_) {}
  }

  // the sleeper: a head and four blanket steps on the bed (boxes of the map), shown while he sleeps
  _sleeper(show) { if (!this.perspectiveGround) return; for (const id of ['sl_pillow', 'sl_head', 'sl_n', 'sl_a', 'sl_b', 'sl_c', 'sl_d', 'sl_foot1', 'sl_foot2']) { const b = this._bld(id); if (b) b.hidden = !show } this._redraw() }
  // the box that is his head wears the hero's own sprite: its top face is the head and shoulders of his unarmoured frame
  _paintHead() {
    const pgr = this.perspectiveGround, b = this._bld('sl_head'), src = pgr?._playerCanvas
    if (!b || !src) { if (!this._dead && b) this.time.delayedCall(300, () => this._paintHead()); return }
    const w = src.width, h = src.height, px = src.getContext('2d').getImageData(0, 0, w, h).data
    let x0 = w, x1 = -1, y0 = h, y1 = -1
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    if (x1 < 0) return
    const bw = x1 - x0 + 1, bh = Math.round((y1 - y0 + 1) * 0.3)
    const c = document.createElement('canvas'); c.width = 14; c.height = 14
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false
    g.drawImage(src, x0 + bw * 0.22, y0, bw * 0.56, bh, 0, 0, 14, 14)      // just the head: his own sprite, on the box's face
    b.canvas = c; this._redraw()
    return
  }

  // Things to take or open, offered on the moonTile like everything else here. Each is one zone, made when it is
  // wanted and destroyed when it is done with (a content object would stay "collected" for good).
  _lookZone(id, tile, text) {
    this._dropZone(id)
    const [c, r] = tile
    const zone = this.add.zone(mid(c), mid(r), TS, TS)
    zone.setData('id', id); zone.setData('type', id)
    zone.setData('text', text)
    zone.setData('logicalX', mid(c)); zone.setData('logicalY', mid(r))
    zone.setData('range', 52)                              // from the tile beside it, not from across the room
    this.interactables.push(zone)
    ;(this._zones ||= {})[id] = zone
    return zone
  }
  _dropZone(id) {
    const z = this._zones?.[id]; if (!z) return
    const i = this.interactables.indexOf(z); if (i > -1) this.interactables.splice(i, 1)
    z.destroy(); delete this._zones[id]
  }

  // His armour is what he will put on. It leaves the pack for the chest as the morning begins (so a reload mid-morning
  // finds it back in the pack and does this again) and is back in the pack, and on him, when he has taken it out.
  _stowArmour() {
    if (GameState.hasNote('tigh_dressed')) return           // he put it on in an earlier visit
    const inv = this.player.inventory
    if (!inv) return
    for (let i = 0; i < inv.slots.length; i++) if (inv.slots[i]?.id === 'leather_armor') inv.removeItem(i)
    this._chestArmour = createItem('leather_armor')
    this.player.updateStatsFromEquipment?.()
    this.player.setArmorVisible?.(false)
  }

  // ── the chest: a lid that is up or down, a window of what is inside ───────────
  // The lid is a panel hinged along the chest's back edge, drawn over the room (this._lidA: its angle, null when it is
  // down and the box's own top shows). The window is the pack's own screen in loot mode (scene.lootMode: no pack, the
  // things lying in scene.droppedItems shown large): the same for a body, a barrel, a chest in a dungeon.
  _chestArt(open, full = true) {
    const b = this._bld('seat'); if (!b) return
    const S = (this._solids ||= paintSolids())
    if (open) { b.topCanvas = full ? S.seatTopOpen : S.seatTopOpenEmpty; if (this._lidA == null) this._lidA = LID_OPEN }
    this._redraw()
  }
  _lidPts(a) {
    const T = 0.46, c0 = 2.05, c1 = 2.95, r0 = 6.1, L = 0.8
    const r = r0 + L * Math.cos(a), up = T + L * Math.sin(a)
    return [this._scr(c0, r0, T), this._scr(c1, r0, T), this._scr(c1, r, up), this._scr(c0, r, up)]
  }
  _drawLid() {
    if (!this._lidG) { this._lidG = this.add.graphics().setScrollFactor(0).setDepth(52) }
    const g = this._lidG; g.clear()
    if (this._lidA == null || !this.perspectiveGround) return
    const k = this._roomLight(); if (k <= 0.02) return
    const sh = (c) => ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k)
    const a = this._lidA, [bl, br, fr, fl] = this._lidPts(a)
    const inner = a > 0.2                                    // lifted: the underside shows, dark; down: the top
    g.fillStyle(sh(inner ? 0x3a2412 : 0x7a5230), 1)
    g.fillPoints([bl, br, fr, fl].map(p => ({ x: p.x, y: p.y })), true)
    g.lineStyle(Math.max(1, bl.s * 0.05), sh(inner ? 0x24150a : 0x4a2e18), 1)
    for (const q of [0.33, 0.66]) { g.lineBetween(bl.x + (fl.x - bl.x) * q, bl.y + (fl.y - bl.y) * q, br.x + (fr.x - br.x) * q, br.y + (fr.y - br.y) * q) }
    g.lineStyle(Math.max(1, bl.s * 0.07), sh(0x1c1c20), 1)       // the iron bands
    for (const q of [0.14, 0.86]) { const x0 = bl.x + (br.x - bl.x) * q, x1 = fl.x + (fr.x - fl.x) * q; g.lineBetween(x0, bl.y, x1, fl.y) }
    g.lineStyle(Math.max(1, bl.s * 0.06), sh(0xb98a4a), 0.8); g.strokePoints([fl, fr].map(p => ({ x: p.x, y: p.y })), false)
  }
  _lidTo(a1, ms, ease) {
    return new Promise(res => this.tweens.addCounter({
      from: this._lidA ?? 0, to: a1, duration: ms, ease,
      onUpdate: t => { this._lidA = t.getValue() }, onComplete: res,
    }))
  }
  _creak() {
    try {
      const c = this._audio(); if (!c) return
      const t = c.currentTime
      this._tone(c, 'sawtooth', 190, 330, t, 0.5, 0.025); this._tone(c, 'sawtooth', 240, 150, t + 0.28, 0.3, 0.02)    // old hinges
    } catch (_) {}
  }
  _clank() {
    try {
      const c = this._audio(); if (!c) return
      const t = c.currentTime
      this._tone(c, 'square', 210, 120, t, 0.09, 0.05); this._tone(c, 'triangle', 1350, 900, t, 0.18, 0.04); this._tone(c, 'triangle', 2210, 1500, t + 0.01, 0.14, 0.025)
      const n = this._noise(c, 70), f = c.createBiquadFilter(), gn = c.createGain(); f.type = 'bandpass'; f.frequency.value = 900
      gn.gain.setValueAtTime(0.06, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); n.connect(f); f.connect(gn); gn.connect(c.destination); n.start(t)
    } catch (_) {}
  }
  async _liftLid() {
    this._creak(); this._lidA = 0; this._chestArt(true, true)
    await this._lidTo(LID_OPEN, 650, 'Quad.easeOut')
    await this.wait(300)
  }
  // how much light the room is in (the CSS filter on the world canvases is what dims it; this graphic is not under it)
  _roomLight() {
    if (document.getElementById('tigh-dark')) return 0
    const el = this.perspectiveGround?._groundCanvas
    const m = el && /brightness\(([\d.]+)\)/.exec(getComputedStyle(el).filter || '')
    return m ? Math.min(1, Number(m[1])) : 1
  }
  async _closeChest() {
    if (this._lidA == null) return
    await this._lidTo(0, 480, 'Bounce.easeOut')
    this._clank()
    this._lidA = null
    this._setTop('seat', 'assets/tigh/seatTopEmpty.png')
  }

  // pressed on the moonTile: the lid lifts on the clothes, the brooch pinned to the brat winks, and the hoop is lit.
  // The pack is not opened for him: turning the hoop is how he opens it (_loot makes it show the chest).
  async _openChest() {
    if (this._chestBusy) return
    this._chestBusy = true
    try {
      const hub = this._menuHub
      if (this._lidA == null) {
        this._creak(); this._lidA = 0; this._chestArt(true, !!this._chestArmour); await this._lidTo(LID_OPEN, 560, 'Quad.easeOut')
        this._chestLifted = true; this._onCloth = true       // the brooch is on the brat
        await this.wait(900)
        if (this._dead) return
        this._giveBrooch(true)                               // the hoop fades in: it is the brooch on the cloth
        await this.wait(1800)
        if (this._dead || this._dressed || hub?.isOpen?.() || this._spot) return
        this._spotlightHoop()
      } else if (!this._dressed && !hub?.isOpen?.() && !this._spot) {     // lifted already, and he has shut the pack: show the turn again
        if (this._packSeen) this.joystick?.autoTurn?.({ ms: 900 })
        else this._spotlightHoop()
      }
    } finally { this._chestBusy = false }
  }
  // While the clothes lie in the chest, the pack (however it is opened: the turn) shows them in the ground strip,
  // under the name of the chest. Wraps the hub's open so lootMode is set before the pack draws.
  _loot() {
    const hub = this._menuHub; if (!hub || hub._tighLoot) return
    hub._tighLoot = true
    const open = hub.open.bind(hub)
    hub.open = (...a) => {
      if (this._chestLifted && !this._dressed && this._chestArmour) { this._armLoot(); this._packSeen = true }
      return open(...a)
    }
  }
  _armLoot() {
    const item = this._chestArmour; if (!item) return
    const [c, r] = MAP.chestTile
    if (!this._ground) {
      this._ground = {
        active: true, justDropped: true,                    // (justDropped: walking over it does not pick it up)
        itemData: item, _logicalX: mid(c), _logicalY: mid(r),
        setPosition() {}, setScale() {},                   // (the scene moves and scales dropped things each frame: nothing is drawn for this one)
        destroy: () => { this._chestArmour = null; this._clearChest(); this._chestArt(true, false) },     // taken out of the chest: into the pack or onto him
      }
      ;(this.droppedItems ||= []).push(this._ground)
    }
    this.groundLabel = { ga: 'Sa chófra', en: 'in the chest' }
    this.lootMode = true
    GameSettings.lastMenuPanel = 'inventory'
  }
  _clearChest() {
    const i = this.droppedItems?.indexOf(this._ground) ?? -1; if (i > -1) this.droppedItems.splice(i, 1)
    if (this._ground) this._ground.active = false
    this._ground = null
    this.groundLabel = null
    this.lootMode = false
  }

  // He is dressed when the armour is on him, however it got there: the first the pack shows him, then the words.
  _dressTick() {
    if (this.lootMode && !this._menuHub?.isOpen?.()) this.lootMode = false      // the window is shut: the pack is the pack again
    if (!this._dressed && !this._locked && !this._leineDev && this.player.inventory?.getItem(2)?.type === 'armor') {      // (?leine=1 keeps him in his léine, armour or no)
      this._dressed = true
      this._wearPending = true
      try { GameState.addNote('tigh_dressed') } catch (_) {}
      this._chestArmour = null; this._clearChest(); this._dropZone('chest'); this._chestArt(true, false)
    }
    if (this._wearPending && !this._menuHub?.isOpen?.()) {       // after the window is closed
      this._wearPending = false
      this._caption?.show('Mo chuid éadaigh, tirim agus glan.', 'My clothes, dry and clean.', 3400)
      this.events.emit('tigh-wear', 'clothes')
      this._afterDressing()
    }
    this._spotTick()
  }

  // dressed: the brooch lifts out of the chest to his shoulder; then the way out (south) is lit
  async _afterDressing() {
    await this.wait(2600)
    if (this._dead) return
    if (this._brooch) return
    await this._broochToHim()
    if (this._dead) return
    await this.wait(1800)
    if (this._dead) return
    // (no _southHint() here now: before the brooch he has the four buttons, and they have taught him the way)
  }

  // The hoop is lit and the rest of the room dims; a spark runs round it. Turning it opens the pack (the brooch on the
  // brat in the chest); if he does not, after a while an arc runs round it. When the pack has been opened and shut, the room is his again.
  _spotlightHoop() {
    const root = document.getElementById('dpad-root'), r = root?.getBoundingClientRect()
    if (!r || !r.width || this._spot) return
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width * 0.46
    const dim = document.createElement('div')
    dim.id = 'tigh-spot'
    dim.style.cssText = `position:fixed;inset:0;z-index:1000003;pointer-events:none;opacity:0;transition:opacity 0.9s;background:radial-gradient(circle at ${cx}px ${cy}px,rgba(0,0,0,0) ${R * 1.0}px,rgba(0,0,0,0.6) ${R * 2.1}px)`
    const spark = document.createElement('div')
    spark.id = 'tigh-spark'
    spark.style.cssText = 'position:fixed;z-index:1000005;pointer-events:none;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#ffe8b0;box-shadow:0 0 10px 4px rgba(255,200,110,0.9),0 0 22px 8px rgba(255,170,70,0.5)'
    document.body.append(dim, spark)
    requestAnimationFrame(() => { dim.style.opacity = '1' })
    this._spot = { dim, spark, t0: performance.now(), cx, cy, R, tried: false, opened: false }
    if (this.player.pathQueue) this.player.pathQueue.length = 0        // (no walk already under way carries on)
    const loop = () => {
      const S = this._spot; if (!S || S.spark !== spark) return
      const a = (performance.now() - S.t0) / 650
      spark.style.left = `${S.cx + Math.cos(a) * S.R}px`; spark.style.top = `${S.cy + Math.sin(a) * S.R}px`
      spark.style.opacity = String(0.65 + 0.35 * Math.sin(a * 2.3))
      S.raf = requestAnimationFrame(loop)
    }
    loop()
  }
  _spotTick() {
    const S = this._spot; if (!S) return
    const open = !!this._menuHub?.isOpen?.()
    if (open && !S.opened) { S.opened = true; S.dim.style.opacity = '0'; S.spark.remove(); S.sweep?.remove() }
    else if (!open && S.opened) this._endSpot()                      // (the way out is lit once he is dressed and the brooch is pinned: _afterDressing)
    else if (!open && !S.tried && performance.now() - S.t0 > 9000) { S.tried = true; this._spotSweep(S) }
  }
  // a second prompt, for one who has not found it: a bright arc runs half way round the ring, over and over (the turn itself is his)
  _spotSweep(S) {
    if (!document.getElementById('tigh-sweep-css')) {
      const st = document.createElement('style'); st.id = 'tigh-sweep-css'
      st.textContent = '@keyframes tighSweep{0%{stroke-dashoffset:var(--a);opacity:0}15%{opacity:1}80%{opacity:1}100%{stroke-dashoffset:calc(var(--a) * -2.2);opacity:0}}'
      document.head.appendChild(st)
    }
    const NS = 'http://www.w3.org/2000/svg', R = S.R, pad = 20, L = Math.PI * R, a = L * 0.45
    const svg = document.createElementNS(NS, 'svg')
    svg.id = 'tigh-sweep'
    svg.setAttribute('width', 2 * R + pad * 2); svg.setAttribute('height', 2 * R + pad * 2)
    svg.style.cssText = `position:fixed;left:${S.cx - R - pad}px;top:${S.cy - R - pad}px;z-index:1000005;pointer-events:none;filter:drop-shadow(0 0 6px rgba(255,190,100,0.9))`
    const path = document.createElementNS(NS, 'path')
    path.setAttribute('d', `M ${R + pad} ${pad} A ${R} ${R} 0 0 1 ${R + pad} ${R * 2 + pad}`)
    path.setAttribute('fill', 'none'); path.setAttribute('stroke', '#ffe2a0'); path.setAttribute('stroke-width', '5'); path.setAttribute('stroke-linecap', 'round')
    path.setAttribute('stroke-dasharray', `${a} ${L * 3}`)
    path.style.cssText = `--a:${a}px;animation:tighSweep 2.2s ease-in-out infinite`
    svg.appendChild(path)
    document.body.appendChild(svg)
    S.sweep = svg
  }
  _endSpot() {
    const S = this._spot; this._spot = null; if (!S) return
    cancelAnimationFrame(S.raf); S.spark.remove(); S.dim.remove(); S.sweep?.remove()
  }
  // the dream after the second stew, the drowning (ui/dream/dreamWater.js): near the boat, sinking into the dark; the next morning follows
  _openDream(onDone, onWake = null) {
    if (this._dreamOpen || this._stewOpen || this._vaseOpen || this._dead) return
    this._dream = openDreamWater({ scene: this, onDone, onWake })      // sets this._dreamOpen while it is up (onWake: the eyes open on the room, out of the dream)
  }
  // the first stew, from the bed (ui/stew/stewFeeding.js): he feeds you, as medicine
  _openStew(onDone, lines = null) {
    if (this._stewOpen || this._vaseOpen || this._dead) return
    this._stew = openStewFeeding({ scene: this, onDone, lines })      // sets this._stewOpen while it is up (lines: _stewLines(), from the recovery's nodes 1-7)
  }
  // the vase on the table, seen close (ui/vase/vaseToy.js): a toy, with flowers from the garden to put in it
  _openVase() {
    if (this._vaseOpen || this._dead) return
    this._vase = openVase({ scene: this, flowers: Number(this._q.get('flowers')) || 3 })      // sets this._vaseOpen while it is up
  }

  // ── a trip out of bed, on what strength he has (ui/steps/stepMeter.js) ──
  // The boxes at the top are his steps. Out and back to `home` (beside the bed), having done what the trip is for
  // (goal), and he made it; run out on the way and he faints, wakes in bed, and has more strength the next time.
  // Strength is every faint so far: each one adds STRENGTH_GROW steps to every trip after it (it is his body that mends).
  //   this._startTrip({ base, home, goal, onHome, onFaint, retry })
  //     base: steps on the first try; goal(): true once the thing is done; onHome(): back in time;
  //     onFaint(): in bed, before the eyes open (Fergus puts what you carried on the table); retry: set out again on waking
  _faints() { return GameState.getEncounterLayout(STRENGTH_KEY)?.faints || 0 }
  playerPose() { return this._fall || super.playerPose() }          // (the faint's fall, while it plays)
  playerLeine() { return true }                                     // out of his armour, here he is in his léine (effects/leine.js)
  hospitality() { return true }                                     // Fergus's house: the brat comes off at the door
  // in from the yard with it on: swept off, held still while it is (carried in from the loch, or waking here: it is off already)
  _bratEnter() {
    const f = brat.enterScene(this)
    if (f === 'off' && this.entryData?.entryEdge === 'door') this.time.delayedCall(900, () => this._bratOff())
    else if (f === 'off') brat.takeOff()
  }
  playerFacing() { return this._faceOverride || super.playerFacing?.() || null }
  // in from the yard with the brat on: the pirouette the other way, and it comes up off his shoulders, for the peg
  _bratOff() {
    if (this._dead || this._bratting) return
    this._bratting = true; this._hold = true
    this.joystick?.reset?.()
    if (this.player?.pathQueue) this.player.pathQueue.length = 0
    let fired = false
    const done = () => { if (fired || this._dead) return; fired = true; this._bratting = false; this._hold = false }
    brat.putOff(Math.random() < 0.5 ? -1 : 1, done)
    this.time.delayedCall(2200, () => { if (!fired) { brat.takeOff(); done() } })          // (if it is not being drawn, it is off all the same)
  }
  // cloth through the air
  _swish(vol = 0.4) {
    const c = this._audio(); if (!c) return
    try { const t = c.currentTime, n = this._noise(c, 450), bp = c.createBiquadFilter(), g = c.createGain()
      bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(380, t); bp.frequency.exponentialRampToValueAtTime(1300, t + 0.16); bp.frequency.exponentialRampToValueAtTime(500, t + 0.4)
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42)
      n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t) } catch (_) {}
  }
  _startTrip(opts) {
    this._meter?.destroy()
    const budget = opts.budget || opts.base + STRENGTH_GROW * this._faints()
    this._trip = { ...opts, away: false }
    this._meter = createStepMeter(this, { budget, left: opts.left ?? budget, onEmpty: () => this._faint() })
    if (opts.garden) { this._tripLeft = this._meter.left; GameState.setEncounterLayout(TRIP_KEY, { budget, left: this._meter.left }) }      // (out of the door, it goes on)
  }
  _tripTick() {
    const m = this._meter, tr = this._trip
    if (!m || !tr || tr.fainting) return
    m.pause(this._locked || this._hold || this._vaseOpen || this._stewOpen || this._dreamOpen || this._spot)
    m.tick()
    if (tr.garden && m.left !== this._tripLeft) { this._tripLeft = m.left; GameState.setEncounterLayout(TRIP_KEY, { ...GameState.getEncounterLayout(TRIP_KEY), left: m.left }) }
    const p = this.player, c = Math.floor(p.logicalX / TS), r = Math.floor(p.logicalY / TS), home = tr.home || MAP.bed
    const atHome = c === home[0] && r === home[1]
    if (!atHome) tr.away = true
    else if (tr.away && !p.isMoving && m.left > 0 && (!tr.goal || tr.goal())) {          // home, in time, with it done
      this._meter = null; this._trip = null
      m.destroy()
      tr.onHome?.()
    }
  }
  async _faint() {
    const tr = this._trip
    if (!tr || tr.fainting) return
    tr.fainting = true
    this._hold = true; this.narrativeInProgress = true
    if (this.player?.pathQueue) this.player.pathQueue.length = 0          // no further: the step he is in is his last
    await this.until(() => !this.player?.isMoving)                // the last step lands
    if (this._dead) return
    this.joystick?.reset?.()
    const L = GameState.getEncounterLayout(STRENGTH_KEY) || {}
    GameState.setEncounterLayout(STRENGTH_KEY, { ...L, faints: (L.faints || 0) + 1 })
    // he goes over like a felled tree: the knees go, a sway, and down, pivoting on the feet
    const side = Math.random() < 0.5 ? -1 : 1, q = this._fall = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 }
    const tw = (props, ms, ease) => new Promise(res => this.tweens.add({ targets: q, ...props, duration: ms, ease, onComplete: res }))
    await tw({ sy: 0.9, rot: -side * 0.06 }, 260, 'Sine.easeOut')
    await tw({ sy: 0.96, rot: side * 0.14 }, 320, 'Sine.easeInOut')
    await tw({ sy: 1, rot: side * 1.5, dy: 0.04 }, 520, 'Cubic.easeIn')
    if (this._dead) return
    { const p = this.player, fb = figureBox(this, Math.floor(p.logicalX / TS), Math.floor(p.logicalY / TS))
      if (fb) impactRing(this, { ...fb, x: fb.x + side * fb.h * 0.5 }, 1, 520) }          // one quick ring, where the body lands
    const c = this._audio()
    if (c) try { const t = c.currentTime, n = this._noise(c, 260), lp = c.createBiquadFilter(), g = c.createGain()          // a soft thump
      lp.type = 'lowpass'; lp.frequency.value = 220; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
      n.connect(lp); lp.connect(g); g.connect(c.destination); n.start(t); this._tone(c, 'sine', 90, 45, t, 0.3, 0.25) } catch (_) {}
    await tw({ rot: side * 1.42 }, 100, 'Sine.easeOut'); await tw({ rot: side * 1.5 }, 130, 'Sine.easeIn')          // a small bounce
    // the world swims and goes out
    const box = document.getElementById('gameContainer') || this.game.canvas
    box.style.transition = 'filter 1400ms ease-in'; box.style.filter = 'blur(7px) grayscale(0.8)'
    const dark = document.createElement('div')
    dark.id = 'tigh-dark'
    dark.style.cssText = 'position:fixed;inset:0;background:#000;z-index:1000001;pointer-events:none;opacity:0;transition:opacity 1300ms ease-in'
    document.body.appendChild(dark)
    requestAnimationFrame(() => { dark.style.opacity = '1' })
    await this.wait(1500)                                    // (the thump is on impact, above)
    if (this._dead) return
    this._meter?.destroy(true); this._meter = null; this._trip = null
    // carried back to bed
    const pgr = this.perspectiveGround
    this._setTop('bed', 'assets/tigh/bedTop.png')
    this._fall = null
    this._sleeper(true)
    pgr._playerHidden = true
    this._placePlayer(MAP.bed)
    this._redraw()
    tr.onFaint?.()
    await this.wait(1200)
    if (this._dead) return
    this._openEyes(() => {
      this._setTop('bed', 'assets/tigh/bedTopEmpty.png')
      this._sleeper(false)
      pgr._playerHidden = false
      this._placePlayer(MAP.bed)
      this._redraw()
      ;(async () => {
        const go = await tr.onWake?.()                            // (a word from Fergus; false: no more trips, and whatever it began has the room)
        if (this._dead || go === false) return
        this._hold = false; this.narrativeInProgress = false
        if (tr.retry) { const { away, fainting, left, budget, ...again } = tr; this._startTrip(again) }
      })()
    })
  }

  // ── the second stew: left on the table. Is he well enough to fetch it himself? ──
  // Out of bed, to the table, eat (the moon shows the bowl), back to bed, on what strength he has (_startTrip). Fergus watches
  // from the window. His words are the recovery's nodes 8-11. onOver(): he is fed and asleep (the black is up).
  async _stewTwo(onOver) {
    this._ateStew = false; this._stewOnTable = true
    await this._tableTop(true)
    this._lookZone('stew', [6, 6], { ga: 'Stobhach', en: 'Stew' })
    const f = this._fearghas, byWindow = () => { if (f) { f.tileX = 6; f.tileY = 4; f.pose = { dy: 0, sy: 1, sx: -1 }; this._redraw() } }
    if (f) { this._fearghasGone = false; f.hidden = false; byWindow() }
    await this._rec(8)                                                 // "Are you well enough to fetch it yourself?"
    if (this._dead) return
    const over = async (n) => { await this._rec(n, true); await this._lieDown(); this._hold = false; this._stewOnTable = false; this._dropZone('stew'); onOver?.() }
    this._startTrip({
      base: STEW2_STEPS, retry: true, goal: () => this._ateStew,
      onHome: () => over(9),                                           // "Good. Sleep now."
      onFaint: () => { if (f) { f.tileX = MAP.bed[0] + 1; f.tileY = MAP.bed[1]; f.pose = { dy: 0, sy: 1, sx: -1 } } },        // he carried you: he is at the bedside
      onWake: async () => {
        if (this._ateStew) { await over(11); return false }           // "You ate it, at least.": that will do
        await this._rec(10, true)                                      // "Not yet, then."
        if (f && !this._dead) { await this._walk([6, 4]); byWindow() }
        return true
      },
    })
  }
  // a node of the recovery (encounter 2), with him held still while it is said
  async _rec(n, keepHold = false) {
    this._hold = true
    await this._talk(2, n)
    if (!keepHold) this._hold = false
    if (!this._locked) this._showPad()                                // (a card hides the four buttons: _lockBrooch)
  }
  // the recovery's lines, read from the data: a node's exchanges as lines, { who: 'p' | 'f', ga, en }
  async _recNode(n) {
    const { tighFhearghaisContent: C } = await import(/* @vite-ignore */ `/data/${DATA_DIR}/${DATA_KEY}.js`)
    return C.fixedEncounters[2]?.dialogues?.[n] || null
  }
  _nodeLines(node) {
    const out = [], sp = (s) => (s || '').split('\n')
    for (const e of node?.exchange || []) for (const [who, ga, en] of [['p', e.say, e.sayEn], ['f', e.replyGa, e.replyEn]]) {
      if (!ga && !en) continue
      const G = sp(ga), E = sp(en)
      for (let i = 0; i < Math.max(G.length, E.length); i++) out.push({ who, ga: G[i] || '', en: E[i] || '' })
    }
    return out
  }
  // the first stew's lines: nodes 1/3/5 as the spoon waits, 2/4/6 as it goes, 7 at the end (null: the stew's own, if not compiled in)
  async _stewLines() {
    const N = []
    for (let i = 1; i <= 7; i++) N.push(this._nodeLines(await this._recNode(i)))
    if (!N[0].length) return null
    return { before: [N[0], N[2], N[4]], after: [N[1], N[3], N[5]], end: N[6] }
  }

  // ── the recovery: a new game ──
  // The dark ("Lie still."), the first stew (fed, from the bed), the second dream, the morning (the curtain), the second stew
  // (fetch it yourself, on what strength you have); then, FOR NOW, the old morning's end: the brooch, the chest, and out.
  // Where it has got to is kept in notes, so a reload picks it up: rec_fed (the first stew), rec_stew2 (the second),
  // rec_knife (he has Fergus's knife: the garden), rec_garden (he brought flowers back: the vase), rec_vase (read: the next
  // morning he asks to begin; patience, or not), rec_insist (not: the brooch), rec_patient (one more day: the back garden,
  // gairdinCul.js), rec_back (back from it with something: the vase again), rec_vase2 (read: FOR NOW, the brooch).
  // ?phase=dark|dream|morning|knife|home|ask|out2|home2|brooch starts at one (?eyes=0: the morning).
  async _recover(phase) {
    GameState.removeNote('tigh_brooch')
    this._camBias = { x: 0, y: 0 }
    this._recovering = true
    const has = (n) => GameState.hasNote(n)
    phase ||= has('rec_vase2') || has('rec_insist') ? 'brooch' : has('rec_back') ? 'home2' : has('rec_patient') ? 'out2' : has('rec_vase') ? 'ask'
      : has('rec_garden') ? 'home' : has('rec_knife') ? 'up' : has('rec_stew2') ? 'knife' : has('rec_fed') ? 'dream' : 'dark'
    const black = () => {                                              // the dark the dream and the stew rise out of
      if (document.getElementById('tigh-dark')) return
      const d = document.createElement('div'); d.id = 'tigh-dark'
      d.style.cssText = 'position:absolute;inset:0;background:#000;z-index:9;pointer-events:none'
      ;(document.getElementById('gameContainer') || document.body).appendChild(d)
    }
    if (!this._rainHandle) this._rainHandle = this._cabinRain(2600)
    if (phase === 'dark') {
      black(); document.getElementById('landfall-veil')?.remove()
      await this.wait(3000); if (this._dead) return                   // the rain comes up in the dark
      await this._talk(2, 0); if (this._dead) return                  // the drowning; "Lie still."
      const lines = await this._stewLines()
      await new Promise(res => this._openStew(res, lines)); if (this._dead) return
      GameState.addNote('rec_fed')
      phase = 'dream'
    }
    if (phase === 'dream') {                                           // (fed, he sleeps; the dream is for later, after the second stew)
      black()
      await this.wait(2200); if (this._dead) return
      await new Promise(res => this._openEyes(res)); if (this._dead) return
      phase = 'morning'
    }
    if (phase === 'morning') {
      await this._morning(); if (this._dead) return                   // the window, the curtain: "the better part of two days"
      this._dayIn = true
      await this._walk([5, 6]); if (this._dead) return                // a bowl on the table
      await this._tableTop(true); await this.wait(500); if (this._dead) return
      await this._walk([6, 4]); if (this._dead) return                // and he stands by the window
      this._rise(); this._locked = false; this.narrativeInProgress = false; this._showPad()
      await new Promise(res => this._stewTwo(res)); if (this._dead) return
      GameState.addNote('rec_stew2')
      black()
      await new Promise(res => this._openDream(res, () => this._wakeToKnife())); if (this._dead) return     // asleep: the drowning, near the boat, and down; and the eyes open on the morning
      phase = 'knife'
    }
    if (phase === 'knife') { await this._knifeMorning(); return }         // the knife, and the garden: out of the door, and back
    if (phase === 'up') {
      const T = GameState.getEncounterLayout(TRIP_KEY)
      if (this.entryData?.entryEdge === 'door' && T?.left > 0) { await this._backFromGarden(T); return }      // in from the garden, on his feet
      this._upWithKnife(); return                                      // (a reload with the knife in hand: up, and off again on a fresh trip)
    }
    if (phase === 'home' || phase === 'home2') { await this._homeAfterGarden(); return }     // back with flowers, the vase not yet read: it waits on the table
    if (phase === 'ask') { await this._askMorning(); return }         // the morning after the vase: he asks to begin
    if (phase === 'out2') {                                            // the day of patience: the back garden, and in again at the door
      if (this.entryData?.entryEdge === 'door') await this._backFromBack(); else await this._upForBack()
      return
    }
    if (phase === 'brooch') await this._broochMorning()
  }

  // The third morning: he is up, and says he is well; he came to train. Fergus, by the window: he can barely stand, and
  // Fergus teaches no one now. But the vase is empty and the garden full: his knife is on the table. Bring him flowers, and
  // be back before he falls (recovery nodes 12, 13). Taking the knife (on the table's near end) puts it on the moon (the
  // garden: effects/cutting.js) and opens the door to him, in his léine (the brat goes on outside).
  async _knifeMorning() {
    if (!this._woke) { await this._knifeMorningRoom(); if (this._dead) return; await new Promise(res => this._openEyes(res)); if (this._dead) return }
    this._woke = false
    this._rise(); this._locked = false; this.narrativeInProgress = false; this._showPad()
    await this._rec(12); if (this._dead) return                       // "I am well." "You can barely stand." ... "Bring me flowers."
    this._lookZone('knife', [6, 6], { ga: 'Scian', en: 'Knife' })
    this._knifeOnTable = true
  }
  // the morning of the knife, made ready behind closed eyes: in bed, Fergus by the window, the knife on the table, the day in
  async _knifeMorningRoom() {
    const f = this._fearghas, pgr = this.perspectiveGround
    this._locked = true; this.narrativeInProgress = true; this._lockBrooch()
    this._setTop('bed', 'assets/tigh/bedTop.png'); this._sleeper(true); pgr._playerHidden = true; this._placePlayer(MAP.bed)
    if (f) { this._fearghasGone = false; f.hidden = false; f.tileX = 6; f.tileY = 4; f.pose = { dy: 0, sy: 1, sx: -1 } }       // by the window
    await this._tableTop('knife')
    if (!this._dayIn) { await this._openCurtain(1); this._dayIn = true }
  }
  // out of the dream straight into the morning (dreamWater.js onWake): the room made ready under the dream, and the dream's own eyes
  // open on it, blurred at first, the focus coming back
  async _wakeToKnife() {
    await this._knifeMorningRoom(); if (this._dead) return
    document.getElementById('tigh-dark')?.remove(); document.getElementById('landfall-veil')?.remove()
    this._fireUp(1)
    const box = document.getElementById('gameContainer') || this.game.canvas
    box.style.transition = 'none'; box.style.filter = 'blur(9px)'
    this.time.delayedCall(3200, () => { box.style.transition = 'filter 1800ms ease-out'; box.style.filter = 'blur(0px)' })      // (as the eyes open wide)
    this._woke = true
  }
  async _takeKnife() {
    if (!this._knifeOnTable || this._hold) return
    this._hold = true
    if (this.player?.pathQueue) this.player.pathQueue.length = 0
    this._dropZone('knife'); this._knifeOnTable = false
    await this._tableTop(false)
    GameState.addNote('got_knife'); GameState.addNote('rec_knife')
    this._knifeToMoon()
    this.time.delayedCall(1700, () => { if (!this._dead) this._knifeUp() })      // and there it stays, while it is his (perspectiveScene.js)
    await this._rec(13, true)                                          // "Mind the edge. Cut them low."
    this._mayGoOut = true
    this._hold = false
    this._gardenTrip()
  }
  // The garden trip: his steps, from here, out of the door and round the garden, and back in at the door with steps to
  // spare and flowers (_backFromGarden). Outside, the boxes go on dimming (perspectiveScene.js _outTrip); run out out there
  // and he faints, and wakes in bed (_wakeFromGarden); in here, the same as on the stew trip. left: carried on from outside.
  _gardenTrip(left = null) {
    const f = this._fearghas
    const T = left != null ? GameState.getEncounterLayout(TRIP_KEY) : null
    this._startTrip({
      base: GARDEN_STEPS, garden: true, retry: true, goal: () => false,              // (it ends at the door, not at the bed)
      ...(T ? { budget: T.budget, left } : {}),
      onFaint: () => { this._flowersToTable(); this._tableTop(false); if (f) { f.hidden = false; f.tileX = MAP.bed[0] + 1; f.tileY = MAP.bed[1]; f.pose = { dy: 0, sy: 1, sx: -1 } } },
      onWake: async () => { await this._rec(14, true); this._mayGoOut = true; return true },      // "You went down among the flowers..."
    })
  }
  // the knife swung near Fergus: if it would have caught him, he is a step out of its way (away from you), with a word
  knifeSwung({ tiles }) {
    const f = this._fearghas
    if (!f || f.hidden || this._fearghasGone || this._dodging) return
    if (!tiles.some(([c, r]) => c === f.tileX && r === f.tileY)) return
    this._dodging = true
    const p = [Math.floor(this.player.logicalX / TS), Math.floor(this.player.logicalY / TS)], hit = new Set(tiles.map(t => t.join(',')))
    let best = null, bd = -1
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const c = f.tileX + dx, r = f.tileY + dy
      if (!this._free(c, r) || hit.has(c + ',' + r) || (c === p[0] && r === p[1])) continue
      const d = Math.hypot(c - p[0], r - p[1]); if (d > bd) { bd = d; best = [c, r] }
    }
    const [ga, en] = DODGE[(this._dodges = (this._dodges ?? -1) + 1) % DODGE.length]
    this._caption?.setColor(INK.fearghas); this._caption?.show(ga, en, 2200)
    Promise.resolve(best ? this._step(f, best[0], best[1]) : null).then(() => { if (this._dead) return; f.pose = { dy: 0, sy: 1, sx: p[0] < f.tileX ? -1 : 1 }; this._redraw(); this._dodging = false })
  }
  // the flowers in his pack, onto the table (Fergus puts them there when he carries him in; he lays them there himself)
  _packFlowers() { return (this.player?.inventory?.slots || []).reduce((n, it) => n + (it?.type === 'flower' ? (it.quantity || 1) : 0), 0) }
  _tableFlowers() { return GameState.getEncounterLayout(TABLE_KEY)?.flowers || {} }
  _flowersToTable() {
    const inv = this.player?.inventory; if (!inv) return 0
    const pile = { ...this._tableFlowers() }
    let n = 0
    inv.slots.forEach((it, i) => { if (it?.type === 'flower') { pile[it.subtype] = (pile[it.subtype] || 0) + (it.quantity || 1); n += it.quantity || 1; inv.removeItem(i) } })
    if (n) { GameState.setEncounterLayout(TABLE_KEY, { flowers: pile }); saveInventory(inv) }
    return n
  }
  // in at the door, on the garden trip: with steps to spare and flowers, he has done it: the steps stop, the flowers go on the
  // table, Fergus has him put them in the vase (node 15), and reads it (_vaseReading); with none, "No flowers?", and the garden is
  // still there
  async _backFromGarden(T) {
    const f = this._fearghas
    if (f) { this._fearghasGone = false; f.hidden = false; f.tileX = 6; f.tileY = 4; f.pose = { dy: 0, sy: 1, sx: -1 } }       // by the window, where he watched
    this._sleeper(false); this.perspectiveGround._playerHidden = false
    this._setTop('bed', 'assets/tigh/bedTopEmpty.png')
    this._locked = false; this.narrativeInProgress = false               // (locked, the camera would take him to Fergus)
    this._placePlayer([MAP.door[0], MAP.door[1] - 1])                 // just in at the door
    this._tableTop(false)
    if (!this._dayIn) { this._dayIn = true; await this._openCurtain(1) }      // (the day is in: he left it so)
    await this.wait(400); await this.until(() => !this._bratting && !this._hold); if (this._dead) return
    this._showPad?.()
    if (!this._packFlowers() && !Object.keys(this._tableFlowers()).length) {
      await this._rec(16, true)                                        // "No flowers? The garden's still there."
      this._mayGoOut = true
      this._gardenTrip(T.left)
      return
    }
    this._flowersToTable(); await this._tableTop(false)
    GameState.setEncounterLayout(TRIP_KEY, { left: 0 })
    GameState.addNote('rec_garden')
    await this._rec(15, true)                                          // "Back. Leave them in the vase, and I'll show you something."
    if (this._dead) return
    this._vaseReading()
  }
  // The vase, with the flowers he brought (ui/vase/vaseToy.js): he puts them in it as he likes, and blows out the candle when he is
  // done; the smoke drifts over them, and Fergus reads them (ui/vase/readings.js), then: to bed (node 17), and the next morning,
  // the brooch. Closed before the candle is out, it waits on the table ("Not yet? It will keep.", node 18; the moon offers it).
  _vaseReading() {
    if (this._vaseOpen || this._dead) return
    const stock = { ...this._tableFlowers() }
    this._vasePending = false; this._dropZone('vase')
    this._hold = true
    if (this.player?.pathQueue) this.player.pathQueue.length = 0
    let read = false
    const v = this._vase = openVase({
      scene: this, stock, reading: true,
      onSmokeDone: async () => {
        if (read || this._dead) return
        read = true
        await this.wait(900); if (this._dead) return
        // what the flowers say, and then "Enough of that. To bed with you." (node 17): one passage of Fergus's, in the scrolling text.
        // (The readings are in English for now: shown as the main line until they have their Irish.)
        const said = readVase(v.flowers, v._view.readingOrder()).map(l => l.ga ? { ...l, speaker: 'fearghas' } : { ga: l.en, en: '', speaker: 'fearghas' })
        const end = this._nodeLines(await this._recNode(17)).map(l => ({ ...l, speaker: 'fearghas' }))
        await v.speak([...said, ...(end.length ? end : [{ ga: 'Codladh anois.', en: 'Sleep now.', speaker: 'fearghas' }])])
        v.close()
      },
      onClose: async () => {
        if (this._dead) return
        if (!read) {                                                   // not yet: it waits on the table
          this._hold = false; this._vasePending = true
          this._lookZone('vase', [6, 6], { ga: 'Vása', en: 'Vase' })
          await this._rec(18)                                          // "Not yet? It will keep."
          return
        }
        const second = GameState.hasNote('rec_back')                  // (the second vase: after the back garden)
        GameState.addNote(second ? 'rec_vase2' : 'rec_vase')
        await this._tableTop(false)
        this._hold = false
        await this._toMorning(second ? () => this._broochMorning() : () => this._askMorning())
      },
    })
    if (!v) this._hold = false
  }
  // after the garden (a reload, or in again at the door): the flowers on the table, Fergus by the window, the door his
  async _homeAfterGarden() {
    const f = this._fearghas, pgr = this.perspectiveGround, door = this.entryData?.entryEdge === 'door'
    if (f) { this._fearghasGone = false; f.hidden = false; f.tileX = 6; f.tileY = 4; f.pose = { dy: 0, sy: 1, sx: -1 } }
    document.getElementById('landfall-veil')?.remove()
    this._tableTop(false)
    if (door) {
      this._setTop('bed', 'assets/tigh/bedTopEmpty.png'); this._sleeper(false); pgr._playerHidden = false
      this._locked = false; this.narrativeInProgress = false
      this._placePlayer([MAP.door[0], MAP.door[1] - 1])
    }
    if (!this._dayIn) { this._dayIn = true; await this._openCurtain(1) }
    if (this._dead) return
    if (door) this._showPad?.()
    else { this._getUp(); this._rise() }
    this._mayGoOut = true
    await this.wait(700); if (this._dead) return
    this._vaseReading()                                    // the flowers are on the table: to the vase with them (the moon is the knife's, so no zone)
  }
  // fainted in the garden: carried in, and in bed; his flowers on the table; Fergus by him as he wakes. Then up, and again.
  async _wakeFromGarden() {
    const pgr = this.perspectiveGround, f = this._fearghas
    if (!document.getElementById('tigh-dark')) {
      const d = document.createElement('div'); d.id = 'tigh-dark'
      d.style.cssText = 'position:fixed;inset:0;background:#000;z-index:1000001;pointer-events:none'
      document.body.appendChild(d)
    }
    document.getElementById('landfall-veil')?.remove()
    this._recovering = true; this._mayGoOut = false
    this._stowArmour?.(); this.player.setArmorVisible?.(false)
    this._locked = true; this.narrativeInProgress = true; this._hold = true
    this._setTop('bed', 'assets/tigh/bedTop.png'); this._sleeper(true); pgr._playerHidden = true; this._placePlayer(MAP.bed)
    if (f) { this._fearghasGone = false; f.hidden = false; f.tileX = MAP.bed[0] + 1; f.tileY = MAP.bed[1]; f.pose = { dy: 0, sy: 1, sx: -1 } }
    this._flowersToTable(); await this._tableTop(false)
    if (!this._rainHandle) this._rainHandle = this._cabinRain?.(2600)
    if (!this._dayIn) { this._dayIn = true; await this._openCurtain(1) }
    await this.wait(1400); if (this._dead) return
    this._openEyes(async () => {
      this._setTop('bed', 'assets/tigh/bedTopEmpty.png'); this._sleeper(false); pgr._playerHidden = false; this._placePlayer(MAP.bed); this._redraw()
      this._rise?.(); this._locked = false; this.narrativeInProgress = false; this._showPad?.()
      await this._rec(14, true); if (this._dead) return               // "You went down among the flowers..."
      this._mayGoOut = true; this._hold = false
      this._gardenTrip()
    })
  }
  // to bed: a fade, and the next morning (next: what it brings; after the first vase, he asks to begin; FOR NOW, after the
  // second, the brooch)
  async _toMorning(next) {
    const d = document.createElement('div'); d.id = 'tigh-dark'
    d.style.cssText = 'position:absolute;inset:0;background:#000;z-index:9;pointer-events:none;opacity:0;transition:opacity 0.9s ease'
    ;(document.getElementById('gameContainer') || document.body).appendChild(d)
    requestAnimationFrame(() => { d.style.opacity = '1' })
    await this.wait(1400); if (this._dead) return
    d.remove()
    await next()
  }

  // The morning after the vase: he is up, and asks to begin (node 19). Fergus, by the window: one more day (node 20), and the
  // choice is his. Insist: Fergus gives him the brooch there and then (_broochGiving). Be patient: the back garden has gone
  // wild; cut a path to the yew, and count the strokes (gairdinCul.js); the door is his.
  async _askMorning() {
    const f = this._fearghas, pgr = this.perspectiveGround
    this._locked = true; this.narrativeInProgress = true; this._lockBrooch()
    this._setTop('bed', 'assets/tigh/bedTop.png'); this._sleeper(true); pgr._playerHidden = true; this._placePlayer(MAP.bed)
    if (f) { this._fearghasGone = false; f.hidden = false; f.tileX = 6; f.tileY = 4; f.pose = { dy: 0, sy: 1, sx: -1 } }       // by the window
    this._tableTop(false)
    if (!this._dayIn) { await this._openCurtain(1); this._dayIn = true }
    await new Promise(res => this._openEyes(res)); if (this._dead) return
    this._rise(); this._locked = false; this.narrativeInProgress = false; this._showPad()
    await this._rec(19); if (this._dead) return                       // "I'm stronger today. Let me begin." "Stronger than yesterday. Not strong."
    await this._rec(20, true); if (this._dead) return                 // "Give it one more day." I'm ready now / I'll be patient
    if (GameState.hasNote('rec_insist')) { await this._broochGiving(true); return }
    GameState.addNote('rec_patient')                                    // (the option says so; if the card went some other way, patience)
    this._hold = false; this._mayGoOut = true
  }
  // a reload on the day of patience: up by the bed, Fergus by the window, the door his
  async _upForBack() {
    const f = this._fearghas
    if (f) { this._fearghasGone = false; f.hidden = false; f.tileX = 6; f.tileY = 4; f.pose = { dy: 0, sy: 1, sx: -1 } }
    this._tableTop(false)
    document.getElementById('landfall-veil')?.remove()
    if (!this._dayIn) { this._dayIn = true; await this._openCurtain(1) }
    if (this._dead) return
    this._getUp(); this._rise()
    this._mayGoOut = true
  }
  // in at the door on the day of patience: with nothing, "Nothing? It's all still out there." (node 22), and out again if he
  // likes; with something, yesterday's flowers go from the vase and his go on the table, a word from Fergus (the yew: node 21;
  // no yew: node 23), and the vase again (_vaseReading: the second)
  async _backFromBack() {
    const f = this._fearghas, pgr = this.perspectiveGround
    if (f) { this._fearghasGone = false; f.hidden = false; f.tileX = 6; f.tileY = 4; f.pose = { dy: 0, sy: 1, sx: -1 } }
    this._sleeper(false); pgr._playerHidden = false
    this._setTop('bed', 'assets/tigh/bedTopEmpty.png')
    this._locked = false; this.narrativeInProgress = false
    this._placePlayer([MAP.door[0], MAP.door[1] - 1])
    this._tableTop(false)
    if (!this._dayIn) { this._dayIn = true; await this._openCurtain(1) }
    await this.wait(400); await this.until(() => !this._bratting && !this._hold); if (this._dead) return
    this._showPad?.()
    if (!this._packFlowers()) { await this._rec(22); this._mayGoOut = true; return }
    const yew = (this.player?.inventory?.slots || []).some(it => it?.id === 'blath_iur')
    GameState.setEncounterLayout(TABLE_KEY, { flowers: {} })                // (yesterday's are thrown out: the vase is his again)
    GameState.setEncounterLayout('vase_table', [])
    this._flowersToTable(); await this._tableTop(false)
    GameState.addNote('rec_back')
    await this._rec(yew ? 21 : 23, true)                                // "You went to the yew." / "The vase is empty. Fill it."
    if (this._dead) return
    this._vaseReading()
  }
  // a reload with the knife already his: up by the bed, the door open to him
  async _upWithKnife() {
    const f = this._fearghas
    if (f) { this._fearghasGone = false; f.hidden = false; f.tileX = 6; f.tileY = 4; f.pose = { dy: 0, sy: 1, sx: -1 } }
    this._tableTop(false)
    document.getElementById('landfall-veil')?.remove()
    if (!this._dayIn) { this._dayIn = true; await this._openCurtain(1) }
    if (this._dead) return
    this._getUp(); this._rise()
    this._mayGoOut = true
    this._gardenTrip()
  }
  // the knife, onto the moon: it shows there a moment (in the garden it stays: effects/cutting.js)
  _knifeToMoon() {
    const h = this.joystick?._hubDom; if (!h) return
    const r = h.getBoundingClientRect(); if (!(r.width > 0)) return
    const el = document.createElement('div')
    el.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:1000010;`
    el.innerHTML = KNIFE_ON_MOON
    document.body.appendChild(el)
    const a = el.animate([{ opacity: 0, transform: 'translateY(30%) scale(0.7)' }, { opacity: 1, transform: 'translateY(0) scale(1.15)', offset: 0.25 },
      { opacity: 1, transform: 'scale(1)', offset: 0.7 }, { opacity: 0, transform: 'scale(1)' }], { duration: 1800, easing: 'ease-out', fill: 'both' })
    a.onfinish = () => el.remove(); setTimeout(() => el.remove(), 2400)
  }
  // FOR NOW (until the garden is built): the morning after the second stew is the old morning's end. He wakes; Fergus lifts
  // the chest's lid, throws the brooch into it (tighFhearghaisRescue.dlg nodes 3 and 4), and goes out. The chest is his.
  async _broochMorning() {
    const f = this._fearghas, pgr = this.perspectiveGround
    this._locked = true; this.narrativeInProgress = true; this._lockBrooch()
    this._setTop('bed', 'assets/tigh/bedTop.png'); this._sleeper(true); pgr._playerHidden = true; this._placePlayer(MAP.bed)
    if (f) { this._fearghasGone = false; f.hidden = false; f.tileX = MAP.bed[0] + 1; f.tileY = MAP.bed[1]; f.pose = { dy: 0, sy: 1, sx: -1 } }
    this._tableTop(false)
    if (!this._dayIn) { await this._openCurtain(1); this._dayIn = true }          // (a reload: the day is already in)
    await new Promise(res => this._openEyes(res)); if (this._dead) return
    await this._broochGiving()
  }
  // Fergus lifts the chest's lid, throws the brooch into it, and goes out. up: he is on his feet already (he insisted), and is
  // held while it happens, where he stands
  async _broochGiving(up = false) {
    const f = this._fearghas
    if (up) { this._hold = true; this.narrativeInProgress = true; if (this.player?.pathQueue) this.player.pathQueue.length = 0 }
    if (GameState.hasNote('got_knife')) {                 // first, his knife back: it was lent for the garden (and the moon is the moon again)
      GameState.removeNote('got_knife'); this._knife?.destroy(); this._knife = null
      this._caption?.setColor(INK.fearghas); this._caption?.show('Mo scian, más é do thoil é.', 'My knife, if you please.', 2600)
      await this.wait(1300); if (this._dead) return
    }
    await this._walk([MAP.chestTile[0] + 1, MAP.chestTile[1]]); if (this._dead) return
    await this._liftLid(); if (this._dead) return
    await this._walk(MAP.throwFrom); if (this._dead) return
    await this._talk(1, 3); if (this._dead) return                   // "Students wear the brooch of Skye."
    await this._throwBrooch(); if (this._dead) return
    await this._talk(1, 4); if (this._dead) return                   // "This one is for you"; no cattle; the path of the blade
    await this._walk([MAP.door[0], MAP.door[1] - 1]); if (this._dead) return
    this._setDoor(DOOR_OPEN)
    await this.wait(1600); if (this._dead) return
    await this._walk(MAP.door)
    f.hidden = true
    const z = this.interactables.findIndex(o => o.getData?.('id') === 'fearghas')
    if (z > -1) { this.interactables[z].destroy(); this.interactables.splice(z, 1) }
    await this.wait(250)
    this._setDoor(DOOR_CLOSED)
    this._rainHandle?.stop(4000)
    await this.wait(1300)
    this._recovering = false
    if (up) this._hold = false
    this._getUp(up)
  }
  async _eatStew() {
    if (!this._stewOnTable || this._hold || this._ateStew) return
    this._hold = true
    if (this.player?.pathQueue) this.player.pathQueue.length = 0
    this._slurp()
    this._dropZone('stew')
    await this._tableTop(false)
    this._stewOnTable = false; this._ateStew = true
    await this._lines(STEW2.eat)
    this._hold = false
  }
  // the table's top, with the bowl on it or without
  async _tableTop(stew) {
    const b = this._bld('table'); if (!b) return
    const top = await this._img('assets/tigh/tableTop.png')
    const pile = Object.entries(this._tableFlowers()).filter(([, n]) => n > 0)
    if (!stew && !pile.length) { b.topCanvas = top; this._redraw(); return }
    const c = document.createElement('canvas'); c.width = top.width; c.height = top.height
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false
    g.drawImage(top, 0, 0)
    if (pile.length) {                                                 // the flowers he brought, laid in a bunch: stems to the east, heads west
      let k = 0
      for (const [key, n] of pile) for (let i = 0; i < Math.min(n, 4) && k < 14; i++, k++) {
        const [a, b2] = FLOWER_INK[key] || ['#e8e0c0', '#c0b080'], y = 16 + (k % 5), x = 23 + ((k * 3) % 7) - (k % 2)
        g.fillStyle = '#3f6a34'; g.fillRect(x + 2, y, 9 - (k % 3), 1)
        g.fillStyle = a; g.fillRect(x, y - 1, 2, 2); g.fillStyle = b2; g.fillRect(x + (k % 2), y - (k % 2), 1, 1)
      }
      if (!stew) { b.topCanvas = c; this._redraw(); return }
    }
    if (stew === 'knife') {                                            // (or his knife, there: a horn handle, a bright edge)
      const px = (x, y, w, col) => { g.fillStyle = col; g.fillRect(x, y, w, 1) }
      px(7, 15, 4, '#2a1a0e'); px(7, 14, 4, '#7a5131'); px(8, 14, 2, '#94673f'); px(11, 13, 1, '#c9b27a'); px(11, 14, 1, '#c9b27a')
      px(12, 13, 7, '#8f8a80'); px(12, 14, 6, '#dcd6c6'); px(18, 14, 1, '#b9b3a3'); px(12, 15, 6, '#3b352c')
      b.topCanvas = c; this._redraw(); return
    }
    const bowl = await this._img('assets/tigh/prop_stew.png')
    g.drawImage(bowl, 6, 10)                                           // on the near west end, where he will stand
    b.topCanvas = c; this._redraw()
  }
  // two quick slurps (made, not recorded)
  _slurp() {
    const c = this._audio(); if (!c) return
    try {
      for (const at of [0, 0.42]) {
        const t = c.currentTime + at, n = this._noise(c, 320), bp = c.createBiquadFilter(), g = c.createGain()
        bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(1700, t + 0.28)
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
        n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t)
      }
    } catch (_) {}
  }
  // lines as captions, one after another: { who: 'f' | 'p', ga, en, ms }
  async _lines(list) {
    for (const l of list) {
      if (this._dead) return
      const ms = l.ms || 3000
      this._caption?.setColor(l.who === 'p' ? PLAYER_INK : INK.fearghas)
      this._caption?.show(l.ga, l.en, ms)
      await this.wait(ms + 300)
    }
  }
  // into bed, and the eyes close (the black stays until whatever comes next takes it: _openEyes, or a dream)
  async _lieDown() {
    const dark = document.createElement('div')
    dark.id = 'tigh-dark'
    dark.style.cssText = 'position:fixed;inset:0;background:#000;z-index:1000001;pointer-events:none;opacity:0;transition:opacity 1400ms ease-in'
    document.body.appendChild(dark)
    requestAnimationFrame(() => { dark.style.opacity = '1' })
    await this.wait(1500)
    if (this._dead) return
    this._setTop('bed', 'assets/tigh/bedTop.png'); this._sleeper(true)
    this.perspectiveGround._playerHidden = true
    this._placePlayer(MAP.bed); this._redraw()
  }
  // up out of bed (after _openEyes)
  _rise() {
    this._setTop('bed', 'assets/tigh/bedTopEmpty.png'); this._sleeper(false)
    this.perspectiveGround._playerHidden = false
    this._placePlayer(MAP.bed); this._redraw()
  }

  // ── looking at things (skyeLook.js): the moonTile offers a ? (the chest); a tap shows the words as a caption, or does the thing ──
  checkProximityInteractions() {                          // nothing happens by itself here: it is offered, not forced
    if (!this.player || this._locked || this._hold || this._dead || !this._spent || this._vaseOpen || this._stewOpen || this._dreamOpen) return
    if (this._walkIntoDoor()) return                              // the door, once he is dressed: walk into it (undressed, he says he will not)
    checkLook(this, {
      types: this._spot ? [] : [...(this._recovering || this._dressed ? ['examine'] : ['chest']), ...(this._stewOnTable ? ['stew'] : []), ...(this._knifeOnTable ? ['knife'] : []), ...(this._vasePending ? ['vase'] : [])],      // the chest: nothing else is offered until he is dressed (nothing while the hoop is shown)
      icon: (id) => lookIcon(LOOK_KINDS[id] || 'look'),
      onLook: (id) => {
        if (id === 'chest') { this._openChest(); return true }
        if (id === 'stew') { this._eatStew(); return true }
        if (id === 'knife') { this._takeKnife(); return true }
        if (id === 'vase') { this._vaseReading(); return true }
        return false
      },
    })
  }

  // the room's lighting is a CSS filter on the two world canvases; the English line's ink is chosen by sampling those
  // canvases, and a sample cannot see a filter. This says how much the filter changes what is seen (textContrast gain).
  inkGain() {
    if (document.getElementById('tigh-dark')) return 0                // the dream's black sheet: all dark, whatever is under it
    const el = this.perspectiveGround?._groundCanvas
    const m = el && /brightness\(([\d.]+)\)/.exec(getComputedStyle(el).filter || '')
    return m ? Math.pow(Number(m[1]), 2.2) : 1                        // (brightness scales sRGB; luminance goes as its 2.2 power)
  }

  // the door is used by walking into it: standing on its tile is the way out (nothing is offered on the moonTile)
  _walkIntoDoor() {
    if (this._exiting || !this.player) return false
    const c = Math.floor(this.player.logicalX / TS), r = Math.floor(this.player.logicalY / TS)
    if (c !== MAP.door[0] || r !== MAP.door[1]) { this._refused = false; return false }
    if (!this._dressed && this._mayGoOut) { const door = this._doorZones?.[0]?.getData?.('door'); if (door) this._triggerDoor(door); return true }      // in his léine: out (the brat goes on outside, tighAmuigh.js)
    if (!this._dressed) {                                  // he will not go out in his shirt
      if (!this._refused) { this._refused = true; this._caption?.show('Ní rachaidh mé amach i mo léine.', "I'll not go out in my shirt.", 3200) }
      return false
    }
    const door = this._doorZones?.[0]?.getData?.('door')
    if (!door) return false
    this._triggerDoor(door)
    return true
  }

  // KEPT, NOT USED (the four buttons teach the walking now): the hoop's south arc pulses until he takes a step that way.
  // Call _southHint() once the hoop is his and the way out is wanted; _southHintTick() (in update) puts it out.
  _southHint() {
    const j = this.joystick
    if (!j?.highlight) return
    this.time.delayedCall(1300, () => {                               // after the brooch has flown in and flared
      if (this._dead || !this.player) return
      this._hintRow = Math.floor(this.player.logicalY / TS)
      this._hintOn = true; j.highlight('down', 1)
    })
  }
  _southHintTick() {
    if (!this._hintOn) return
    if (Math.floor(this.player.logicalY / TS) > this._hintRow) { this._hintOn = false; this.joystick?.highlight?.(null) }
  }

  // out of the door: the morning is over for good, and the way is lit
  _triggerDoor(door) {
    if (this._exiting) return
    try { if (!(this._recovering && GameState.hasNote('rec_knife'))) GameState.addNote('tigh_done') } catch (_) {}      // (out to the garden, in the recovery: not over yet)
    this._setDoor(DOOR_OPEN)                              // it swings open (and sounds) as he goes
    super._triggerDoor(door)
  }

  // no tilt-shift blur in here, indoors or in talk: the room is already close (a dimming under the words stays)
  getTiltShift() {
    const t = super.getTiltShift()
    return { ...t, combat: { ...t.combat, farBlur: 0, nearBlur: 0, vignette: 0 }, dialogue: { ...t.dialogue, farBlur: 0, nearBlur: 0, vignette: 0 } }
  }

  // ── the hoop is Fergus's brooch: it is not the champion's until it is pinned on ──────
  _lockBrooch() {
    const j = this.joystick
    if (!j || this._hoopGiven) return
    j.showDirections = () => {}
    j.hideDirections()
  }
  // Before the hoop is his, the way round is the four buttons round the moon, from the moment he has risen (_getUp).
  _showPad() {
    const j = this.joystick
    if (!j || this._hoopGiven) return
    delete j.showDirections                               // (_lockBrooch's nothing: the buttons are shown now)
    j.setControls?.('buttons')
    j.showDirections()
  }
  _giveBrooch(first = false) {                            // first: the hoop has just become his (not a return to the room)
    const j = this.joystick
    this._hoopGiven = true
    if (first) GameState.addNote('rec_brooch')            // (out of doors too, the hoop now: perspectiveScene.js _padTillBrooch)
    if (!j) return
    j.setControls?.('brooch')                             // the buttons give way to the hoop
    delete j.showDirections
    if (j._canvas) j._canvas.style.transition = 'opacity 1.6s ease'
    j.showDirections()
  }

  // ── Fergus on the floor ────────────────────────────────────────────────────
  // cells, 8 ways, no cutting a corner; the room's own collision decides what is free
  _free(c, r) { return !this.isColliding(mid(c), mid(r)) }
  _route(from, to) {
    const key = (c, r) => c + ',' + r, prev = new Map([[key(...from), null]]), q = [from]
    const ok = (c, r) => this._free(c, r) || (c === to[0] && r === to[1])
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
    for (let i = 0; i < q.length; i++) {
      const [c, r] = q[i]
      if (c === to[0] && r === to[1]) break
      for (const [dx, dy] of D) {
        const nc = c + dx, nr = r + dy
        if (!ok(nc, nr) || prev.has(key(nc, nr))) continue
        if (dx && dy && !(ok(c + dx, r) && ok(c, r + dy))) continue
        prev.set(key(nc, nr), [c, r]); q.push([nc, nr])
      }
    }
    if (!prev.has(key(...to))) return []
    const path = []
    for (let n = to; n && !(n[0] === from[0] && n[1] === from[1]); n = prev.get(key(...n))) path.unshift(n)
    return path
  }
  async _walk(to) {
    const f = this._fearghas
    for (const [c, r] of this._route([f.tileX, f.tileY], to)) { if (this._dead) return; await this._step(f, c, r) }
    f.pose = null; this._redraw()
  }
  // one hopping step, as the real player's: a little squash and stretch, locked to the grid
  _step(f, c, r) {
    return new Promise(res => {
      const dx = c - f.tileX, dy = r - f.tileY
      f.tileX = c; f.tileY = r
      f.offset = [-dx, -dy]                                 // at once: until the tween's first frame he would otherwise show on the new tile
      this.tweens.addCounter({
        from: 0, to: 1, duration: STEP_MS,
        onUpdate: t => {
          const v = t.getValue(), a = Math.sin(Math.PI * v)
          f.offset = [-dx * (1 - v), -dy * (1 - v)]
          f.pose = { dy: -0.16 * a, sy: 1 + 0.08 * a, sx: (dy === 0 && dx < 0 ? -1 : 1) * (1 - 0.04 * a) }
          this._redraw()
        },
        onComplete: () => { f.offset = [0, 0]; this._redraw(); res() },      // (the pose is kept: it is cleared when the walk is over, so he does not un-mirror between tiles)
      })
    })
  }

  // ── a conversation of the game's own: the card is the reader's ─────────────
  // cue: an action the scene starts the moment the card opens; it plays under the words, and we wait for both
  async _talk(which, from = 0, cue = null) {
    const panel = this._encounterPanel
    const { tighFhearghaisContent } = await import(/* @vite-ignore */ `/data/${DATA_DIR}/${DATA_KEY}.js`)
    const enc = tighFhearghaisContent.fixedEncounters[which]
    const stateKey = 'tigh.' + enc.id
    const f = this._fearghas
    const d = { type: 'fixed_encounter', tuneKey: 'fearghas', stateKey, dialogues: enc.dialogues, portrait: enc.portrait, logicalX: mid(f.tileX), logicalY: mid(f.tileY) }
    const zone = { getData: k => d[k], setData() {} }
    GameState.setNPCProgress(stateKey, from)                // from: the node to begin at
    panel._card = { id: 'fixed:' + enc.id, visual: enc.visual }
    panel._active = zone
    panel._openPanel()
    const acting = cue ? Promise.resolve().then(cue).catch(e => console.warn('[tigh] cue failed', e)) : null
    // Safety net. If a card has gone and the next never comes (the chrome standing with nothing on it), show the
    // next one ourselves rather than wait on a swipe at an empty field.
    const tp = this.textPanel
    let idle = 0
    while (!this._dead && panel._isOpen) {
      await this.wait(200)
      idle = (!tp.isVisible && !tp.isFading && !panel._chainTimer) ? idle + 200 : 0
      if (idle >= 1500) { idle = 0; console.warn('[tigh] dialogue stalled: showing the next card'); panel._reopenDialogue(zone) }
    }
    if (acting) await acting                              // (the card may close before the action ends)
    this._lockBrooch()                                    // the panel gives the hoop back: not yet
  }

  // ── soft rain, heard from indoors (no file: filtered noise, like the creaks and latches) ─────────
  // Brown noise rolled off to a hush, with the odd drop on the sill. Swells in over fadeMs; stop(ms) fades it out.
  _cabinRain(fadeMs = 2500, level = 0.07) {
    const c = this._audio(); if (!c) return { stop() {} }
    const n = c.sampleRate * 3, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 220
    const lp = c.createBiquadFilter(); lp.type = 'lowpass';  lp.frequency.value = 1500    // indoors: the high hiss is shut out
    const g = c.createGain(), t = c.currentTime
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + fadeMs / 1000)
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(c.destination); src.start()
    let alive = true
    const drip = () => {
      if (!alive || this._dead) return
      try { this._tone(c, 'sine', 1400 + Math.random() * 600, 700, c.currentTime, 0.05, 0.012) } catch (_) {}
      this.time.delayedCall(700 + Math.random() * 1800, drip)
    }
    this.time.delayedCall(1500, drip)
    return {
      stop: (ms = 3000) => {
        alive = false
        try {
          const now = c.currentTime
          g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), now)
          g.gain.exponentialRampToValueAtTime(0.0001, now + ms / 1000); src.stop(now + ms / 1000 + 0.1)
        } catch (_) {}
      },
    }
  }

  // ── the dream: black, soft rain, the drowning and "Lie still"; then the eyes open on the rest ────
  // The black is a DOM sheet UNDER the Phaser canvas (z 9: the ground layers are 2-3, the canvas 10), so the cards
  // show on it. _openEyes lays its own black over everything and removes this one, so there is no seam.
  // It goes INSIDE #gameContainer: in the real game that is a fixed layer at z 999999 (tutorialOrAdventure.js), and a
  // sheet on <body> at z 9 lies beneath the whole of it -- the world showed through the "dark".
  async _dream() {
    const dark = document.createElement('div')
    dark.id = 'tigh-dark'
    dark.style.cssText = 'position:absolute;inset:0;background:#000;z-index:9;pointer-events:none'
    ;(document.getElementById('gameContainer') || document.body).appendChild(dark)
    document.getElementById('landfall-veil')?.remove()     // the landfall's black (over everything) hands over to this
    this._rainHandle = this._cabinRain(2600)
    await this.wait(3000)                                   // the rain comes up in the dark
    if (this._dead) return
    await this._talk(1, 0)                                  // the drowning; "Lie still."
    if (this._dead) return
    await new Promise(res => this._openEyes(res))           // the eyes open
    if (this._dead) return
    await this._talk(1, 1)                                  // "I was drowning" / "Thou art weary, nothing more."
    if (this._dead) return
    await this._morning()                                   // the window, the curtain, "the better part of two days"
    if (this._dead) return
    await this._walk(MAP.fearghas)                            // back to the bedside
    if (this._dead) return
    await this._talk(1, 2)                                  // "Where is this place?" / "Thou art my guest. I am Fergus."
    if (this._dead) return
    await this._walk([MAP.chestTile[0] + 1, MAP.chestTile[1]])    // he goes to the chest at the bed's foot, and lifts the lid
    if (this._dead) return
    await this._liftLid()
    if (this._dead) return
    await this._walk(MAP.throwFrom)                         // back towards the door: a longer throw, seen side-on
    if (this._dead) return
    await this._talk(1, 3)                                  // "Students of Skye wear the brooch. This one is for you."
    if (this._dead) return
    await this._throwBrooch()                               // ...and he tosses it into the open chest; the lid falls shut
    if (this._dead) return
    await this._talk(1, 4)                                  // "Thy clothes are in the chest"; no cattle, no silver; "...the path of the blade,"
  }

  // he crosses to the window and draws the curtain as the line about the two days opens
  async _morning() {
    await this._walk([MAP.window[0], MAP.window[1] + 1])
    if (this._dead) return
    await this._talk(0, 0, () => this._openCurtain(2200))
    await this.wait(900)
  }

  // ── the morning ────────────────────────────────────────────────────────────
  async _run(dream = false) {
    GameState.removeNote('tigh_brooch')
    this._camBias = { x: 0, y: 0 }
    if (dream) await this._dream()                        // (the window, the curtain and the brooch all happen in the talk)
    else { await this.wait(700); if (!this._dead) await this._morning() }
    if (this._dead) return

    await this._walk([MAP.door[0], MAP.door[1] - 1])      // to the door, and open it
    this._setDoor(DOOR_OPEN)
    await this.wait(700)
    if (dream) await this._talk(1, 5)                     // at the door: "Is that not why all Gaelic Chieftains come to Skye?"
    if (this._dead) return
    await this.wait(900)                                  // ...and the pause

    await this._walk(MAP.door)                            // out, and the door shut behind him
    this._fearghas.hidden = true
    const z = this.interactables.findIndex(o => o.getData?.('id') === 'fearghas')
    if (z > -1) { this.interactables[z].destroy(); this.interactables.splice(z, 1) }
    await this.wait(250)
    this._setDoor(DOOR_CLOSED)
    this._rainHandle?.stop(4000)
    await this.wait(1300)

    this._getUp()
  }

  // the curtain is drawn: it goes from shut to open, and the day comes into the room
  async _openCurtain(ms) {
    const b = this._bld('curtain'); if (!b) return
    const [shut, open] = await Promise.all([this._img('assets/tigh/curtain8Closed.png'), this._img('assets/tigh/curtain8Open.png')])
    const c = document.createElement('canvas'); c.width = shut.width; c.height = shut.height
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false
    b.canvas = c
    this._daylight(ms)
    await new Promise(res => this.tweens.addCounter({
      from: 0, to: 1, duration: ms, ease: 'Sine.easeInOut',
      onUpdate: t => { const v = t.getValue(); x.clearRect(0, 0, c.width, c.height); x.globalAlpha = 1 - v; x.drawImage(shut, 0, 0); x.globalAlpha = v; x.drawImage(open, 0, 0); this._redraw() },
      onComplete: () => { b.canvas = open; this._redraw(); res() },
    }))
  }

  // The curtain is drawn and the day comes in, a grey one (it is raining): the room brightens a little and loses its
  // colour (a filter on the two world canvases), a faint cool cast settles over it, the dark edges draw back, and a pale
  // light lies across the floor from the little window, its mullions barely there.
  _daylight(ms) {
    const pgr = this.perspectiveGround
    this._worldLight(LIGHT_DAY, ms)
    this._wash = this.add.rectangle(this.scale.width / 2, this.scale.height / 2, this.scale.width, this.scale.height, DAY_WASH.color, 0).setScrollFactor(0).setDepth(37)
    this.tweens.add({ targets: this._wash, alpha: DAY_WASH.alpha, duration: ms, ease: 'Sine.easeInOut' })
    if (this._edges) this.tweens.add({ targets: this._edges, alpha: 0.28, scale: 1.45, duration: ms, ease: 'Sine.easeInOut' })
    const glow = this.add.graphics().setScrollFactor(0).setDepth(39)
    this._day = { glow, k: 0 }
    this.tweens.add({ targets: this._day, k: 1, duration: ms * 1.2, ease: 'Sine.easeInOut' })
  }
  // the light on the two world canvases (ms: ease to it; 0: at once)
  _worldLight(filter, ms = 0) {
    const pgr = this.perspectiveGround
    for (const el of [pgr?._groundCanvas, pgr?._objectCanvas]) if (el) { el.style.transition = ms ? `filter ${ms}ms ease-in-out` : 'none'; el.style.filter = filter }
  }
  // the hearth's light on the room: one warm additive glow, flickering, drawn over the dark world
  _makeFirelight() {
    const c = document.createElement('canvas'); c.width = c.height = 256
    const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128)
    g.addColorStop(0, 'rgba(255,170,80,0.9)'); g.addColorStop(0.35, 'rgba(255,120,40,0.45)'); g.addColorStop(1, 'rgba(255,90,20,0)')
    x.fillStyle = g; x.fillRect(0, 0, 256, 256)
    if (this.textures.exists('tigh_firelight')) this.textures.remove('tigh_firelight')
    this.textures.addCanvas('tigh_firelight', c)
    this._firelight = this.add.image(0, 0, 'tigh_firelight').setScrollFactor(0).setDepth(38).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)
    this._fireOn = false; this._fireK = 0                 // hidden until the eyes open (_fireUp)
  }
  // the hearth shows with the eyes (until then the screen is black, and so is the fire)
  _fireUp(ms = 900) {
    if (this._fireOn) return
    this._fireOn = true; this._fireK = 0
    this.tweens.addCounter({ from: 0, to: 1, duration: ms, ease: 'Sine.easeOut', onUpdate: t => { this._fireK = t.getValue() } })
  }
  _drawFirelight(time) {
    const f = this._firelight; if (!f) return
    if (!this._fireOn) { f.setVisible(false); return }
    f.setVisible(true)
    const p = this._scr(5.0, 3.5, 0.66)                   // the logs (skyeFx hearthFire's defaults)
    if (!p || !(p.s > 0) || !isFinite(p.x) || !isFinite(p.y)) return
    const k = this._day?.k ?? 0                           // 0 in the dark .. 1 with the curtain open
    const flick = 0.82 + (0.1 * Math.sin(time * 0.013) + 0.08 * Math.sin(time * 0.041 + 1.3)) * (1 - k)   // the flicker settles as the day comes in
    f.setPosition(p.x, p.y).setScale((FIRE_LIT.reach * 2 * p.s / 256) * flick).setAlpha((FIRE_LIT.dark + (FIRE_LIT.day - FIRE_LIT.dark) * k) * flick * this._fireK)
  }

  // the window light: a quad from the window on the back wall, down across the floor, in four panes (the mullions are the gaps)
  _drawSun() {
    const D = this._day; if (!D) return
    const g = D.glow; g.clear()
    if (D.k < 0.02) return
    const P = (col, row, up) => this._scr(col, row, up)
    // wall quad (the window, lit) and floor quad (where the light falls)
    const wall = [[6.42, 3, 1.7], [6.92, 3, 1.7], [6.92, 3, 1.04], [6.42, 3, 1.04]]
    const floor = [[6.1, 3.15, 0], [6.95, 3.15, 0], [5.3, 6.6, 0], [3.75, 6.6, 0]]
    const lerp = (a, b, t) => a + (b - a) * t
    const paneQuad = (q, i, j, n, m, gap) => {
      const pt = (u, v) => {                              // bilinear on the quad: u across, v from the near edge to the far
        const top = [lerp(q[0][0], q[1][0], u), lerp(q[0][1], q[1][1], u), lerp(q[0][2], q[1][2], u)]
        const bot = [lerp(q[3][0], q[2][0], u), lerp(q[3][1], q[2][1], u), lerp(q[3][2], q[2][2], u)]
        return P(lerp(top[0], bot[0], v), lerp(top[1], bot[1], v), lerp(top[2], bot[2], v))
      }
      const u0 = i / n + gap, u1 = (i + 1) / n - gap, v0 = j / m + gap, v1 = (j + 1) / m - gap
      return [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)]
    }
    const fill = (pts, col, a) => { g.fillStyle(col, a); g.fillPoints(pts, true) }
    // The light on the floor goes under the table, not over it: what the table hides of it (its outline on the screen: the hull of
    // its eight corners) is cut out of each pane before it is painted.
    const hull = this._hullOf([[6, 6, 0], [8, 6, 0], [8, 7, 0], [6, 7, 0], [6, 6, 0.92], [8, 6, 0.92], [8, 7, 0.92], [6, 7, 0.92]].map(([c, r, u]) => P(c, r, u)))
    const lit = (pts, col, a) => { for (const piece of this._minus(pts, hull)) if (piece.length > 2) fill(piece, col, a) }
    for (const [q, n, m, gap] of [[floor, 2, 2, 0.035]]) {
      lit(paneQuad(floor, 0, 0, 1, 1, -0.06), 0xf2d6e0, 0.06 * D.k)       // a soft spread behind the panes
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) lit(paneQuad(q, i, j, n, m, gap), 0xf4dce6, 0.14 * D.k)
    }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) fill(paneQuad(wall, i, j, 2, 2, 0.03), 0xfbe6ec, 0.44 * D.k)   // the window itself, pale and rose
  }

  // screen-space geometry for the window light: the convex hull of some points, and a convex polygon less a convex hull (as
  // convex pieces: for each edge of the hull, the part outside it and inside all the edges before it)
  _hullOf(ps) {
    const p = ps.filter(q => q && isFinite(q.x) && isFinite(q.y)).map(q => ({ x: q.x, y: q.y })).sort((a, b) => a.x - b.x || a.y - b.y)
    if (p.length < 3) return []
    const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), lo = [], up = []
    for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
    for (const q of [...p].reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
    return lo.slice(0, -1).concat(up.slice(0, -1))
  }
  _minus(poly, hull) {
    if (!poly?.length || hull.length < 3) return [poly]
    const side = (a, b, q) => (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)      // > 0: inside (the hull runs that way round)
    const clip = (pts, a, b, keepIn) => {
      const out = []
      for (let i = 0; i < pts.length; i++) {
        const P0 = pts[i], P1 = pts[(i + 1) % pts.length], s0 = side(a, b, P0), s1 = side(a, b, P1)
        const in0 = keepIn ? s0 >= 0 : s0 < 0, in1 = keepIn ? s1 >= 0 : s1 < 0
        if (in0) out.push(P0)
        if (in0 !== in1) { const k = s0 / (s0 - s1); out.push({ x: P0.x + (P1.x - P0.x) * k, y: P0.y + (P1.y - P0.y) * k }) }
      }
      return out
    }
    const pieces = []
    let rest = poly.map(q => ({ x: q.x, y: q.y }))
    for (let i = 0; i < hull.length && rest.length > 2; i++) {
      const a = hull[i], b = hull[(i + 1) % hull.length]
      pieces.push(clip(rest, a, b, false))
      rest = clip(rest, a, b, true)
    }
    return pieces
  }

  // On the hearth's low step he stands up on it (the step is 0.17 of a tile high: see the PGR's playerLiftTiles), rising as he
  // steps onto it from the floor in front.
  playerLiftTiles() {
    const p = this.player; if (!p) return null
    const x = p.logicalX / TS, y = p.logicalY / TS
    if (x < 3.68 || x > 6.32 || y < 3.9) return null
    const k = Math.max(0, Math.min(1, (5.0 - y) / 0.5))
    return k > 0 ? 0.17 * k : null
  }

  // The brooch: a small bronze square, tossed from Fergus's hand across the room onto the clothes on the
  // chest (a low underarm throw), spinning and glinting. It stays there, pinned to them, winking now and then.
  // He tosses it at the chest. It strikes the inside of the open lid, which is knocked shut, and the brooch drops in under it.
  async _throwBrooch() {
    const f = this._fearghas
    const mk = () => {
      const edge = this.add.rectangle(0, 0, 8, 8, 0x3d2210).setScrollFactor(0).setDepth(60)
      const gem = this.add.rectangle(0, 0, 5, 5, 0xc27a34).setScrollFactor(0).setDepth(61)
      const glint = this.add.graphics().setScrollFactor(0).setDepth(62).setBlendMode(Phaser.BlendModes.ADD)
      return { edge, gem, glint, parts: [edge, gem, glint] }
    }
    const B = this._brooch = mk()
    const put = (x, y, rot) => { B.edge.setPosition(x, y).setRotation(rot); B.gem.setPosition(x, y).setRotation(rot) }
    const start = () => this._scr(f.tileX + 0.5, f.tileY + 0.5, 0.95)
    const hit = () => { const a = this._lidA ?? LID_OPEN, L = 0.8 * 0.6; return this._scr(2.5, 6.1 + L * Math.cos(a), 0.46 + L * Math.sin(a)) }     // the inside of the lid, high up it
    const inside = () => this._scr(2.5, 6.5, 0.42)
    this._camPoint = { x: (f.tileX + 0.5 + 2.5) / 2 * TS, y: (f.tileY + 0.5 + 6.4) / 2 * TS }      // the camera between his hand and the chest: the whole flight is seen
    B.edge.setVisible(false); B.gem.setVisible(false)
    await this.wait(350)                                   // the words appear, then it leaves his hand
    B.edge.setVisible(true); B.gem.setVisible(true)
    await new Promise(res => this.tweens.addCounter({
      from: 0, to: 1, duration: 950, ease: 'Linear',
      onUpdate: t => {
        const v = t.getValue(), a = start(), b = hit()
        const x = a.x + (b.x - a.x) * v, y = a.y + (b.y - a.y) * v - 0.9 * ((a.s + b.s) / 2) * 4 * v * (1 - v)
        const rot = v * Math.PI * 7
        put(x, y, rot)
        B.glint.clear(); const g = Math.pow(Math.max(0, Math.sin(rot * 2)), 10)
        if (g > 0.05) this._cross(B.glint, x, y, g, 7)
      },
      onComplete: res,
    }))
    B.glint.clear()
    try { const c = this._audio(); if (c) this._tone(c, 'triangle', 1900, 1200, c.currentTime, 0.12, 0.05) } catch (_) {}   // it strikes the wood
    const h0 = hit()
    const lid = this._lidTo(0, 520, 'Bounce.easeOut')      // the lid is knocked down...
    await new Promise(res => this.tweens.addCounter({      // ...and the brooch falls in
      from: 0, to: 1, duration: 300, ease: 'Quad.easeIn',
      onUpdate: t => { const v = t.getValue(), b = inside(); put(h0.x + (b.x - h0.x) * v * 0.6, h0.y + (b.y - h0.y) * v, 0.4 + v * 2) },
      onComplete: res,
    }))
    B.parts.forEach(o => o.destroy()); this._brooch = null
    await lid
    this._clank()
    this._lidA = null
    this._setTop('seat', 'assets/tigh/seatTopEmpty.png')   // shut: the clothes and the brooch are inside
    this._broochIn = true
    await this.wait(700)
    this._camPoint = null
  }

  _cross(g, x, y, a, k = 5) {
    g.fillStyle(0xffd8a8, a)
    g.fillRect(x - k, y - 0.5, k * 2, 1); g.fillRect(x - 0.5, y - k, 1, k * 2)
    g.fillStyle(0xffffff, a * 0.6); g.fillCircle(x, y, k * 0.4)
  }

  hasContinuousAnimation() { return true }                // the fire never stands still

  // Fergus has gone out ahead of us: every flag of his (the map can hold a second one) and his card
  _hideFearghas() {
    for (const f of this.perspectiveGround?._encounterFlags || []) if (f.visual?.gid === 9203) f.hidden = true
    const z = (this.interactables || []).filter(o => o.getData?.('type') === 'fixed_encounter')
    for (const o of z) { const i = this.interactables.indexOf(o); if (i > -1) this.interactables.splice(i, 1); o.destroy?.() }
  }

  update(time, delta) {
    if (this._spot && this.joystick) this.joystick.force = 0      // the hoop is being shown: he stays put (only the force is held at 0, so the ring still turns)
    if ((this._vaseOpen || this._stewOpen || this._dreamOpen || this._hold) && this.joystick) this.joystick.force = 0      // at the vase: he stays put
    super.update(time, delta)
    if (!this.perspectiveGround || this._dead) return
    if (this._fearghasGone) this._hideFearghas()
    if (this._locked) {
      this.joystick?.reset?.()
      const f = this._fearghas                              // the camera goes with Fergus while he has the room
      if (f && !f.hidden) {
        const cb = this._camBias || { x: 0, y: 0 }
        let tx = mid(f.tileX) + (f.offset?.[0] || 0) * TS + cb.x, ty = mid(f.tileY) + (f.offset?.[1] || 0) * TS + cb.y
        if (this._camPoint) { tx = this._camPoint.x; ty = this._camPoint.y }
        const F = this._focus ||= { x: tx, y: ty }
        const k = Math.min(1, delta / 260); F.x += (tx - F.x) * k; F.y += (ty - F.y) * k
        this.player.logicalX = F.x; this.player.logicalY = F.y
      }
    }
    this._drawSun()
    this._drawFirelight(time)
    this._southHintTick()
    this._dressTick()
    this._drawLid()
    this._wink(time)
    this._tripTick()
  }
  // the brooch on the brat in the open chest: a small bronze square that winks now and then (until it lifts out to him)
  _wink(time) {
    if (!this._winkG) { this._winkG = this.add.graphics().setScrollFactor(0).setDepth(53); this._winkGl = this.add.graphics().setScrollFactor(0).setDepth(54).setBlendMode(Phaser.BlendModes.ADD) }
    const g = this._winkG, gl = this._winkGl; g.clear(); gl.clear()
    if (!this._onCloth || this._lidA == null || this._brooch || !this.perspectiveGround) return
    const p = this._scr(2.5, 6.5, 0.42), k = Math.max(0.15, this._roomLight())
    const sh = (c) => ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k)
    g.fillStyle(sh(0x3d2210), 1); g.fillRect(p.x - 4, p.y - 4, 8, 8)
    g.fillStyle(sh(0xc27a34), 1); g.fillRect(p.x - 2.5, p.y - 2.5, 5, 5)
    const a = Math.pow(Math.max(0, Math.sin(time / 520)), 14)       // a wink every three seconds or so
    if (a > 0.05) this._cross(gl, p.x, p.y, a, 7)
  }

  // ── getting up, and getting dressed ────────────────────────────────────────
  _getUp(where = false) {                                 // where: he is up already: leave him where he stands
    const pgr = this.perspectiveGround
    this._setTop('bed', 'assets/tigh/bedTopEmpty.png')
    this._sleeper(false)
    pgr._playerHidden = false
    if (!where) this._placePlayer(MAP.bed)
    this._locked = false
    this.narrativeInProgress = false
    this._redraw()
    if (!this._dressed) this._lookZone('chest', MAP.chestTile, { ga: 'An cófra', en: 'The chest' })     // his clothes, and the brooch, are in it
    this._showPad()                                       // up, and no brooch yet: the four buttons
  }

  // the brooch lifts out of the chest to him, flares, and the hoop comes in; the lid swings down behind it
  async _broochToHim() {
    this._broochIn = false; this._onCloth = false
    const mk = () => {
      const edge = this.add.rectangle(0, 0, 8, 8, 0x3d2210).setScrollFactor(0).setDepth(60)
      const gem = this.add.rectangle(0, 0, 5, 5, 0xc27a34).setScrollFactor(0).setDepth(61)
      const glint = this.add.graphics().setScrollFactor(0).setDepth(62).setBlendMode(Phaser.BlendModes.ADD)
      return { edge, gem, glint, parts: [edge, gem, glint] }
    }
    const B = this._brooch = mk()
    const from = this._scr(2.5, 6.5, 0.42)
    const me = () => {
      const p = this.perspectiveGround._projectLogical(this.player.logicalX, this.player.logicalY, true)
      return p ? { x: p.screenX, y: p.screenY - p.scale * TS * 1.3 } : from
    }
    setTimeout(() => { if (!this._dead) this._closeChest() }, 350)
    await new Promise(res => this.tweens.addCounter({
      from: 0, to: 1, duration: 900, ease: 'Sine.easeInOut',
      onUpdate: t => {
        const v = t.getValue(), m = me()
        const x = from.x + (m.x - from.x) * v, y = from.y + (m.y - from.y) * v - 40 * (this.perspectiveGround._scaleAtRow(6) || 1) / 4 * Math.sin(Math.PI * v)
        B.edge.setPosition(x, y).setRotation(v * 6); B.gem.setPosition(x, y).setRotation(v * 6)
        B.glint.clear(); this._cross(B.glint, x, y, 0.5 + 0.5 * Math.sin(v * 30), 7)
      },
      onComplete: res,
    }))
    if (this._dead) return
    B.glint.clear()
    this.tweens.add({ targets: [B.edge, B.gem], scale: 2.6, alpha: 0, duration: 650, ease: 'Sine.easeOut',
      onComplete: () => { B.parts.forEach(o => o.destroy()); if (this._brooch === B) this._brooch = null } })
    this._giveBrooch(true)
    this._caption?.show('Agus dealg. Is dalta anois mé, is dócha!', 'And a brooch. A student now, I suppose!', 4800)
  }

  // ── waking: an eyelid, opened a little, shut, opened again ─────────────────
  // An SVG with an almond-shaped hole in a black sheet, its edge blurred, redrawn as the slit grows.
  // The first things the champion sees are blurred; the focus returns.
  _openEyes(done) {
    document.getElementById('tigh-eyes')?.remove()
    const NS = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(NS, 'svg')
    svg.id = 'tigh-eyes'
    svg.setAttribute('style', 'position:fixed;inset:0;width:100vw;height:100vh;z-index:1000002;pointer-events:none;filter:blur(4px)')
    const path = document.createElementNS(NS, 'path')
    path.setAttribute('fill', '#000'); path.setAttribute('fill-rule', 'evenodd')
    svg.appendChild(path)
    document.body.appendChild(svg)
    const box = document.getElementById('gameContainer') || this.game.canvas
    box.style.transition = 'none'; box.style.filter = 'blur(9px)'

    const draw = (h) => {                                 // h: the slit's half-height in px
      const W = window.innerWidth, H = window.innerHeight, cy = H * 0.48, m = 60
      const outer = `M${-m},${-m} H${W + m} V${H + m} H${-m} Z`
      const hole = h < 0.5 ? '' : ` M${-m},${cy} Q${W / 2},${cy - 2 * h} ${W + m},${cy} Q${W / 2},${cy + 2 * h} ${-m},${cy} Z`
      path.setAttribute('d', outer + hole)
    }
    draw(0)
    document.getElementById('landfall-veil')?.remove()    // the eyelid is black too: no seam
    document.getElementById('tigh-dark')?.remove()        // (the dream's black, under the cards: this svg is over it)
    this._fireUp()                                        // ...and the hearth shows with the eyes

    const H = window.innerHeight
    const beats = [                                       // [half-height, ms, ease, then wait]: quick as a blink
      [H * 0.035, 260, 'Sine.easeOut', 40],
      [0,         150, 'Sine.easeIn',  170],
      [H * 0.10,  240, 'Sine.easeOut', 30],
      [0,         140, 'Sine.easeIn',  0],
    ]
    let cur = 0, i = 0
    const finish = () => {
      const veil = document.createElement('div')          // black for a beat; then the world fades in, the focus returning
      veil.id = 'tigh-fade'
      veil.style.cssText = 'position:fixed;inset:0;background:#000;z-index:1000002;pointer-events:none;opacity:1'
      document.body.appendChild(veil)
      svg.remove()
      this.time.delayedCall(450, () => {
        box.style.transition = 'filter 800ms ease-out'; box.style.filter = 'blur(0px)'
        veil.style.transition = 'opacity 650ms ease-in'; veil.style.opacity = '0'
        this.time.delayedCall(800, () => { veil.remove(); done?.() })
      })
    }
    const next = () => {
      if (i >= beats.length) { finish(); return }
      const [to, ms, ease, wait] = beats[i++], from = cur
      this.tweens.addCounter({
        from, to, duration: ms, ease,
        onUpdate: t => { cur = t.getValue(); draw(cur) },
        onComplete: () => { cur = to; draw(cur); this.time.delayedCall(wait, next) },
      })
    }
    this.time.delayedCall(350, next)                      // a moment of black first
  }
}
