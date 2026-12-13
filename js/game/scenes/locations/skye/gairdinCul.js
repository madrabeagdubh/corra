// gairdinCul.js
// Location: js/game/scenes/locations/skye/gairdinCul.js
//
// Fergus's back garden (an Gairdín Cúil): round the gable from the yard (tighAmuigh.js), between the cottage and the lake.
// It was a garden once. By the house, his herb beds, gone wild (nettle, mint, sorrel among the flowers); then three broken
// dry-stone walls with a few wrong turns between them, their gaps choked with bramble and bracken; and at the far end, in a
// deepening shade, an old yew by the water, and past it two standing stones with a third across them, and nothing behind
// them but the lake. Yet.
//
// The thickets (mapData.hedgeMask, drawn by Vegetation: BACK_SPECIES driseog and raithneach) stop him till he cuts them
// with Fergus's knife (effects/cutting.js: clearsThickets, tileCut); what he has cut stays cut. The two walls nearest the
// yew can only be got through that way. Under the yew its low boughs grow, and a cut sprig falls like a flower: the yew
// sprig, berries and all (blath_iur), for the vase.
//
// On the day Fergus sends him out here (the recovery: tighFhearghais.js, "count your strokes as you go"), each stroke of the
// knife is counted in his own voice, in Irish, where his words always show (SkyeCaption): a haon to a deich, and again.
// No counting once he is Fergus's student (rec_brooch).
//
// An official map: public/maps/skyeMaps/skye_gairdin_cul.json (its walls and bushes are the yard's own textures, the yew is
// public/assets/tigh/outYew.png; mapData.plan is the plan it was built from, one letter a tile, read here for what grows where).
// The south edge goes back to the yard, by the gable. ?scene=skye_gairdin_cul (&knife=1: with the knife).

import SkyeScene from './skyeScene.js'
import PerspectiveGroundRenderer from '../../../effects/perspectiveGroundRenderer.js'
import SkyeCaption, { SPEAKER } from './skyeCaption.js'
import { DawnLight } from './dawnLight.js'
import { checkLook } from './skyeLook.js'
import { setupTapOnly } from './skyeTapOnly.js'
import { GameState } from '../../../systems/gameState.js'

const ACROSS = 4.8, HORIZON = 0.22, CAMROWS = 7, HERO_SCALE = 1.1          // (the yard's: the two are one place)
const COUNT = ['a haon', 'a dó', 'a trí', 'a ceathair', 'a cúig', 'a sé', 'a seacht', 'a hocht', 'a naoi', 'a deich']
const SHADE_FROM = 14, SHADE_TO = 3, SHADE_MAX = 0.5          // the shade: none south of row 14, deepest by the yew and the stones

// what grows: the meadow's flowers by the house and in the walls; the herbs in their beds; in the shade, wild garlic, wood
// sorrel and foxglove; in the middle room (where nobody goes) foxglove and harebell; the yew's boughs under the yew; the thickets
const MEADOW = ['noinin', 'buachalan', 'crobhein', 'mearacan', 'odhrach', 'minscoth', 'lusmor']
const KEYS = [...MEADOW, 'driseog', 'raithneach', 'iur', 'neantog', 'miontas', 'samhadh', 'creamh', 'seamsog']
const I = (...ks) => ks.map(k => KEYS.indexOf(k))
const GROWS = {
  B: I('driseog'), F: I('raithneach'), y: I('iur'), h: I('neantog', 'miontas', 'samhadh'), edge: I('driseog', 'raithneach'),
  shade: I('creamh', 'seamsog', 'lusmor'), dim: I('creamh', 'seamsog', 'mearacan', 'lusmor'), room: I('lusmor', 'mearacan'), meadow: I(...MEADOW),
}
const THICK = new Set(['driseog', 'raithneach', 'iur'])
const rand = (c, r, k) => Math.abs(Math.sin(c * 12.9898 + r * 78.233 + k * 7.31) * 43758.5453) % 1

export class GairdinCul extends SkyeScene {
  constructor() { super({ key: 'skye_gairdin_cul' }) }
  getMapKey() { return 'skye_gairdin_cul' }
  getAmbient() { return 0x8f8a7c }

  async create(data) {
    await super.create(data)
    if (!this.player) return
    const q = new URLSearchParams(location.search), R = PerspectiveGroundRenderer
    R._psDefault ??= R.PLAYER_SCALE
    R._taDefault ??= R.TILES_ACROSS; R._hzDefault ??= R.HORIZON_Y_FRAC; R._camDefault ??= R.CAMERA_ROW_OFFSET
    R.CAMERA_ROW_OFFSET = Number(q.get('cam')) || CAMROWS
    R.HORIZON_Y_FRAC = Number(q.get('hz')) || HORIZON
    R.PLAYER_SCALE = Number(q.get('ps')) || HERO_SCALE
    R.TILES_ACROSS = Number(q.get('across')) || ACROSS
    if (this.perspectiveGround) { this.perspectiveGround._cameraRowOffset = R.CAMERA_ROW_OFFSET; this.perspectiveGround._horizonYFrac = R.HORIZON_Y_FRAC; this.perspectiveGround._lastCamX = null }
    this._caption = new SkyeCaption({ scene: this, color: SPEAKER.player })     // his own words: the count
    this.events.once('shutdown', () => { R.PLAYER_SCALE = R._psDefault; R.TILES_ACROSS = R._taDefault; R.HORIZON_Y_FRAC = R._hzDefault; R.CAMERA_ROW_OFFSET = R._camDefault; this._caption?.destroy(); this._caption = null; this._tapOff?.() })
    this._light = new DawnLight(this)
    this._light.set(1, true)
    this.events.once('shutdown', () => { this._light?.destroy(); this._light = null })
    // what he cut on another visit is still cut: the way through stays open
    for (const k of GameState.getEncounterLayout?.(`cut_${this.scene.key}`)?.cut || []) { const [c, r] = k.split(',').map(Number); this.tileCut(c, r) }
    if (q.get('leine') === '1') this.player.setArmorVisible?.(false)
    this.cameras.main.fadeIn(350, 0, 0, 0)
  }

  _setupTapToPath() { this._tapOff = setupTapOnly(this, { view: true }) }      // (tap to walk, and pinch and pan to look)
  playerLeine() { return true }                          // (as in the yard: in his léine, the brat over it)
  hasContinuousAnimation() { return true }

  // ── the knife here: the thickets give way to it, and on the day Fergus asked, each stroke is counted ──
  clearsThickets() { return true }
  canCut(c, r) { return !this.mapData?.blockMask?.[r]?.[c] }            // (the bushes beyond the walls are not the garden's)
  tileCut(c, r) { const h = this.mapData?.hedgeMask; if (h?.[r]?.[c]) h[r][c] = 0 }
  knifeSwung() {
    if (GameState.hasNote('rec_brooch') || !this._caption) return
    const i = this._strokes = ((this._strokes ?? -1) + 1) % COUNT.length
    this._caption.setColor(SPEAKER.player)
    this._caption.show(COUNT[i], '', 1100)
  }

  onPGRDrawComplete(ctx) {
    const pgr = this.perspectiveGround
    if (!pgr || this._dead) return
    this._knife?.draw(ctx)
    this._shade(ctx, pgr)
  }
  // the shade, deepening northward: a band over each row, darker the further from the house; above the farthest, the same
  _shade(ctx, g) {
    if (!g._rowToScreenY) return
    const W = g._sw || ctx.canvas.width
    const a = (r) => { const u = Math.max(0, Math.min(1, (SHADE_FROM - r) / (SHADE_FROM - SHADE_TO))); return SHADE_MAX * u * u * (3 - 2 * u) }
    let top = null, last = 0
    ctx.save()
    for (let r = SHADE_FROM; r >= -12; r--) {
      const y0 = g._rowToScreenY(r + 1), y1 = g._rowToScreenY(r)
      if (y0 == null || y1 == null) break
      const al = a(r + 0.5); last = al; top = Math.min(y0, y1)
      if (al < 0.004) continue
      ctx.fillStyle = `rgba(6,14,10,${al.toFixed(3)})`
      ctx.fillRect(0, top, W, Math.abs(y0 - y1) + 1)
    }
    if (top != null && top > 0 && last > 0.004) { ctx.fillStyle = `rgba(6,14,10,${(last * 0.7).toFixed(3)})`; ctx.fillRect(0, 0, W, top) }
    ctx.restore()
  }

  checkProximityInteractions() {
    if (this._dead || !this.player) return
    checkLook(this)
  }

  // ── what grows where (Vegetation: speciesAt picks the kind, allowAt how thick) ──
  _plan(c, r) { return this.mapData?.plan?.[r]?.[c] || 'X' }
  _growsAt(c, r) {
    const ch = this._plan(c, r)
    if (GROWS[ch]) return GROWS[ch]
    if (ch === '.') {
      if (r >= 15 && r <= 19 && c >= 10 && c <= 14) return GROWS.room
      return r <= 9 ? GROWS.shade : r <= 13 ? GROWS.dim : GROWS.meadow
    }
    if (ch === 'X') {                                                   // hard by the garden, the outside is thicket too
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ('BFhy.W'.includes(this._plan(c + dc, r + dr))) return GROWS.edge
    }
    return []
  }
  getVegetation() {
    const grid = new Map()
    const at = (c, r) => { const k = c + r * 1000; if (!grid.has(k)) grid.set(k, this._growsAt(c, r)); return grid.get(k) }
    const done = new Set(GameState.getEncounterLayout?.(`cut_${this.scene.key}`)?.cut || [])     // cut is cut, knife or no knife
    return {
      species: KEYS,
      cut: (c, r) => done.has(c + ',' + r),
      density: 1, perTile: 3, clumpBias: 0, scaleJitter: 0.35, onGround: true,
      isWater: (c, r) => this._plan(c, r) === '~',
      wetnessAt: () => 0.5,
      speciesAt: at,
      allowAt: (key, c, r) => {
        if (THICK.has(key)) return true
        const ch = this._plan(c, r), u = rand(c, r, key.length)
        if (ch === 'h') return u < 0.7
        if (r >= 15 && r <= 19 && c >= 10 && c <= 14) return u < 0.6
        return u < (r <= 13 ? 0.3 : 0.35)
      },
    }
  }
}
