// skye_gen.mjs
// Generates the five Isle of Skye training-ground maps into
// public/maps/skyeMaps/. PLACEHOLDER TERRAIN: enough shape to read each
// place and walk the whole island; every map will get its own proper
// pass later.
//
//          skye_dun          dome of rock, sea behind it to the north
//             |
//        skye_droichead      gorge band of sea, 3-wide bridge across
//             |
//        skye_machaire ---- skye_faiche
//             |
//         skye_cladach       strand + sea along the south
//
// Exits run the full width of each edge wherever both sides are standable
// (see the build section at the bottom); entries mirror the
// bog maps' convention (arrive 3 tiles in, position carried from source).
// pathDist gives the trails PGR's mud tint.
//
// Deterministic (seeded) -- reruns produce identical maps.
//
// Usage:  node tools/map-editor/generators/skye_gen.mjs

import { writeFileSync, mkdirSync } from 'fs'
import { createNoise2D } from 'simplex-noise'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'
import { readFileSync } from 'fs'

const __dirname  = dirname(fileURLToPath(import.meta.url))
const OUTPUT_DIR = resolve(__dirname, '../../../public/maps/skyeMaps')

// The kata live in a browser ES module; node treats this repo's .js as
// CommonJS, so load it from its source text instead.
const { LAR, BOARD_R, onBoard, inlay } = await import('data:text/javascript,' +
  encodeURIComponent(readFileSync(resolve(__dirname, '../../../public/data/skye/kata.js'), 'utf8')))

const W = 36, H = 36
const MID = 18
const GRASS = [839, 840], STRAND = 731, SEA = 1625

const LEGEND = { '0': 'overlay', '731': 'waterside', '839': 'grass', '840': 'grass', '1625': 'water',
                 '44': 'bramble', '45': 'bramble', '46': 'bramble', '47': 'bramble', '48': 'bramble',
                 '154': 'stone', '155': 'stone', '156': 'stone' }

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

const grid = (w, h, f) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => f(x, y)))

// ── exits / entries ─────────────────────────────────────────────────────────
const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' }


// Arrival rules (every map, every edge): 3 tiles in, same row/column as
// crossed -- the generator only makes exits where that tile is standable.
const ENTRIES = {
  north: { y: 3,     xFromSource: true },
  south: { y: H - 4, xFromSource: true },
  west:  { x: 3,     yFromSource: true },
  east:  { x: W - 4, yFromSource: true },
}

// ── trails -> pathDist ──────────────────────────────────────────────────────
const EDGE_PT = { north: [MID, 0], south: [MID, H - 1], west: [0, MID], east: [W - 1, MID] }

function segDist(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

function pathDistFor(points, falloff = 3) {
  return grid(W, H, (x, y) => {
    let d = Infinity
    for (const [a, b] of points) d = Math.min(d, segDist(x, y, a, b))
    return +Math.min(1, d / falloff).toFixed(3)
  })
}

// ── per-map terrain ─────────────────────────────────────────────────────────
// Each returns { tile(x,y) -> gid, height(vx,vy) -> number, trail: [[a,b],...], spawn? }

// Skye's north coast: ragged. coastRecess(x) = how many rows of the faiche's
// north edge fall away at column x (0 = a headland reaching the map edge, up to
// ~4 = a deep cove). The faiche carries the cliff down to the sea; the vista map
// picks it up at row 36, so the two meet without a step. Plain sines, not the
// per-map noise, so both maps see the same coast.
const COAST_DROP = 1.3                       // cliff height: land -> sea level (the vista's SEA_LVL)
const coastRecess = x => {
  const w = (k, o) => 0.5 + 0.5 * Math.sin(x * k + o)
  const t = Math.max(0, Math.min(1, (Math.abs(x - 18.5) - 8) / 6))
  const env = 1 + 1.1 * t * t * (3 - 2 * t)            // deeper coves on the flanks: the dais and drills need the middle
  return Math.max(0, env * (5.2 * (0.45 * w(0.23, 4.0) + 0.3 * w(0.51, 0.8) + 0.25 * w(1.07, 2.1)) - 1.6))
}
// cliff below the coast; where the coast reaches the map edge, a grassy knoll rises instead
const coastH = (x, y) => {
  const r = coastRecess(x)
  const knoll = 0.8 * Math.max(0, 1 - r / 0.6) * Math.max(0, 1 - y / 3)
  return -Math.min(COAST_DROP, Math.max(0, r - y) * 1.1) + knoll
}

// ── the cladach, at two tides ───────────────────────────────────────────────
// 'high' (arrival): the sea has climbed HIGH_TIERS tiers of the harbour wall.
//   With 1 it stands at the foot of the second riser: the quay, the first
//   riser and the first terrace (rows 25-29) are under water, and the jetty
//   reaches in over them to the second stair. With 2 it is one stair further.
// 'low'  (after the training): the sea has drawn back to row 30, the quay
//   and strand lie bare, and the jetty stands at its low level.
// skye_cladach.json is the high map, skye_cladach_ebb.json the low one;
// skyeCladach.js picks between them. Both share the layout below, and the
// drowned ground keeps its real shape (it is only made unwalkable, and the
// scene paints the sea over it -- skye/tideWater.js).
const HIGH_TIERS = 1
const cladach = (tide) => ({
    // west, off the headland top (rows 16-20): Uathach's kata garden
    exits: { north: 'skye_loch', west: 'skye_gairdin' },
    // At the foot of the headland; jetty and boat behind (south).
    spawn: { x: MID, y: 28 },
    build(n, rng) {
      const HIGH = tide === 'high'
      // ── Layout (keep in sync with skye/skyeCladach.js) ────────────────
      //   rows 30+   sea; row 29 strand (high tide: sea up to row 25/23)
      //   jetty (18-19, 30-33; high tide from the waterline), boat (34)
      //   rows 27-28 the foot of the headland, rocky quay (flooded at high tide)
      //   THE WALL   three stone risers (rows 26, 24, 22) with one-row
      //              terraces between (25, 23). Every riser tile is solid
      //              (blockMask) except ONE per riser -- the hidden stair,
      //              drawn identically to the rest: only his calls find it.
      //                gaps: (17,26)  (19,24)  (16,22)
      //   rows 0-21 the headland top, open ground running north to the
      //              loch. Fergus waits at (18,23).
      const LV = [0.1, 1.1, 2.1, 3.1]              // foot, terrace 1, terrace 2, top
      const GAPS = { 26: 17, 24: 19, 22: 16 }      // riser row -> stair column
      const FLOOD_ROW = HIGH_TIERS === 1 ? 25 : 23          // first drowned row
      const LIFT = LV[HIGH_TIERS] + 0.2            // the high sea's surface, above the low sea
      const JETTY = HIGH
        ? { x0: 18, x1: 19, y0: FLOOD_ROW, y1: 33, deckH: 0.28 + LIFT }
        : { x0: 18, x1: 19, y0: 30, y1: 33, deckH: 0.28 }
      const SEA_TOP = HIGH ? FLOOD_ROW : 30
      const inBox = (b, x, y) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1
      const flooded = (x, y) => HIGH && y >= FLOOD_ROW && y <= 29 && !inBox(JETTY, x, y)

      // Tile height by class. Risers belong to the level BELOW them; the
      // vertex rule below lifts their north edge, making each riser a
      // half-step slope (0.5): stone to look at, climbable where open.
      const tileH = (x, y) => {
        x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, y))
        if (y >= 29) return 0
        if (y >= 26) return LV[0]
        if (y >= 24) return LV[1]
        if (y >= 22) return LV[2]
        return LV[3]                                 // the top, all the way north
      }
      // the ground as it really is, jetty or no jetty
      const dryH = (x, y) => {
        if (y >= 30) return 0
        const h = Math.max(tileH(x - 1, y - 1), tileH(x, y - 1), tileH(x - 1, y), tileH(x, y))
        return h + (y >= 29 ? 0 : (n(x * 0.3, y * 0.3) + 1) * 0.02)
      }
      // the open sea's own level: at high tide the sea TILES stand at the surface, so
      // the jetty is only its deck's height above them (not a tall cliff of grass)
      const seaH = HIGH ? LIFT : 0

      return {
        tile: (x, y) => {
          // walkable; the deck is drawn over it. (The head row is sea underneath: a raised
          // grass tile there would show a tall green front face below the deck.)
          if (inBox(JETTY, x, y)) return y === JETTY.y1 ? SEA : GRASS[0]
          if (y >= 30) return SEA
          if (y === 29) return STRAND
          return null
        },
        overlay: () => 0,
        // vertex = the highest tile touching it (+ a whisper of noise)
        height: (x, y) => {
          // (the last two deck rows are the boat's and blocked: a raised vertex under the
          // sea tiles there would keep them from drawing)
          if (inBox({ ...JETTY, x1: JETTY.x1 + 1, y1: JETTY.y1 - 1 }, x, y)) return JETTY.deckH
          return y >= 30 ? seaH : dryH(x, y)
        },
        trail: [[[16, 21], [MID, 0]]],
        trailFalloff: 1.5,
        extra: {
          // solid: every riser tile but the stair, and the wall's two ends
          // (so its narrow ledges don't lead off the map sideways); the
          // drowned ground; but never the jetty, which crosses the first
          // riser like a gangplank
          blockMask: grid(W, H, (x, y) =>
            (inBox(JETTY, x, y) ? y >= JETTY.y1 - 1 :                   // the head (two rows) is the boat's
              (flooded(x, y) || (y in GAPS && x !== GAPS[y]) ||
               (y >= 22 && y <= 26 && (x === 0 || x === W - 1)))) ? 1 : 0),
          // the wall, its terraces and its foot read as bare rock (the
          // risers also get SteepFaceRenderer's stone texture on top)
          stoneTint: grid(W, H, (x, y) =>
            (y >= 22 && y <= 28 && !inBox(JETTY, x, y)) ? 1 : 0),
          // Dressed as harbour stonework by skye/harbourWall.js
          wall: { risers: [26, 24, 22], ledges: [25, 23], quay: [27, 28], gaps: GAPS },
          jetty: { ...JETTY, seaH },                      // seaH: the water's level the posts stand in
          boat: { x: 18.9, y: 34.4, width: 2.3, lift: HIGH ? LIFT : 0 },
          // the tide: skye/tideWater.js paints the sea's surface from these.
          // `dry` is the ground without the jetty's raised vertices, so the
          // drowned stonework isn't skewed by them.
          tide: { state: tide, lift: HIGH ? LIFT : 0, seaTop: SEA_TOP, quay: [27, 28], strand: 29,
                  ...(HIGH ? { dry: grid(W + 1, H + 1, (x, y) => +dryH(x, y).toFixed(3)) } : {}) },
        },
      }
    },
})

// ── the lake country (skye_loch, skye_machaire) ─────────────────────────────
const smooth01 = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const gauss = (x, y, cx, cy, s, p) => p * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s))
// distance (tiles) from every tile to the nearest tile where isW is true
const distTo = (isW) => {
  const pts = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isW(x, y)) pts.push([x, y])
  return grid(W, H, (x, y) => { let d = 99; for (const [a, b] of pts) d = Math.min(d, Math.hypot(a - x, b - y)); return d })
}
// Dot `count` things over the map: random tiles that `ok(x, y)` accepts, no two closer than `gap`
// (and none closer than `avoidGap` to the points in `avoid`).
function scatterTiles(rng, count, gap, ok, avoid = [], avoidGap = gap) {
  const out = []
  for (let tries = 0; tries < 6000 && out.length < count; tries++) {
    const x = 1 + Math.floor(rng() * (W - 2)), y = 1 + Math.floor(rng() * (H - 2))
    if (!ok(x, y)) continue
    if (out.some(([a, b]) => Math.hypot(a - x, b - y) < gap) || avoid.some(([a, b]) => Math.hypot(a - x, b - y) < avoidGap)) continue
    out.push([x, y])
  }
  return out
}
const MAPS = {
  skye_cladach: cladach('high'),

  skye_gairdin: {
    exits: { east: 'skye_cladach' },
    spawn: { x: 30, y: 18 },
    extraEntries: { northwest: { x: 5, y: 6 } },    // from Fergus's yard (its south exit): dry ground by the lake, the path starts here
    extraExits: { northwest: { tiles: [[3, 3], [4, 3], [5, 3], [6, 3]], destination: 'skye_tigh_amuigh', entryPoint: 'south' } },    // and back up it to the yard, where the path ends in the corner
    vista: 'skye_gairdin_n',    // the lake's far shore and the hills behind it, drawn beyond row 0, never entered
    build(n) {
      // ── Fergus's training ground (skye/skyeGairdin.js) ────────────────
      // A raised plateau of beaten earth, so the rain never floods it, with
      // the board of stones at its heart (kata.js: the step drills use it).
      // North of it the land falls to the shore of a lake: rows 0-3 or so
      // are water (not walkable), and the lake runs on into the distance
      // (the far backdrop, painted by the scene). Fergus waits at the
      // plateau's north edge (LEDGE_AT in faicheCourse.js) looking out over
      // the water. A path comes in from the north-west corner, along the
      // shore, and climbs onto the plateau from the west.
      //   the board    a round floor of stones, inlaid as a sun wheel (kata.js)
      //   the plateau  flat, radius R_TOP from the lár, then a firm bank down
      //   the field    open ground, wildflowers beyond FLORA_FROM
      //   the shore    water in the north rows, an uneven edge
      // Every slope stays well under the 0.6 climb limit.
      const cx = LAR[0] + 0.5, cy = LAR[1] + 0.5
      const smooth = (a, b, r) => { const t = Math.max(0, Math.min(1, (r - a) / (b - a))); return t * t * (3 - 2 * t) }
      const PLAT = 1.0, FIELD = 0.36, R_TOP = 11.5, R_BANK = 3.4
      const stones = []
      const R = Math.ceil(BOARD_R)
      for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++)
          if (onBoard(dx, dy)) stones.push([LAR[0] + dx, LAR[1] + dy, inlay(dx, dy)])
      // the lake: a C of water that we only ever see parts of. Along the north edge from column 7 eastward (the
      // north-west corner is land, running on north to Fergus's cottage: the vista), a lobe reaching down the west
      // side to row 7 (the path from the corner goes round its foot), and a bay down the north-east. skye_gairdin_n
      // carries on from row 0: keep its west bank (column 7.5 at the edge) in step with this.
      const shoreRows = x => Math.max(1.05, 1.1 + 1.5 * smooth(8, 14, x) + 0.5 * n(x * 0.23, 3.1))
      const inLake = (x, y) => {
        const cx = x + 0.5, cy = y + 0.5
        if (cx >= 7.5 && cy < shoreRows(cx)) return true                                            // the north strip
        if ((((cx - 11) / 4.2) ** 2 + ((cy - 3) / 4.4) ** 2) + 0.12 * n(x * 0.3, y * 0.3) < 1) return true     // the west lobe
        return (((cx - 33.5) / 6.5) ** 2 + ((cy - 3) / 8.5) ** 2) + 0.1 * n(x * 0.3 + 7, y * 0.3) < 1         // the north-east bay
      }
      const wet = grid(W, H, (x, y) => inLake(x, y))
      const D = distTo((x, y) => wet[y][x])
      return {
        tile: (x, y) => wet[y][x] ? SEA : null,
        overlay: () => 0,
        height: (x, y) => {
          // a vertex is water if any tile touching it is; the land eases down to it over the shore's first tiles
          const touch = [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].filter(([tx, ty]) => tx >= 0 && ty >= 0 && tx < W && ty < H)
          if (touch.some(([tx, ty]) => wet[ty][tx])) return 0
          const d = touch.reduce((a, [tx, ty]) => a + D[ty][tx], 0) / touch.length
          const r = Math.hypot(x - cx, y - cy)
          const land = FIELD + (PLAT - FIELD) * (1 - smooth(R_TOP, R_TOP + R_BANK, r))
          return (land + (r > 9 ? (n(x * 0.2, y * 0.2) + 1) * 0.02 : 0)) * smooth(0.6, 4.4, d)
        },
        // the shore path from the north-west corner, then the way in from the harbour (east)
        trail: [[[5, 3], [5.5, 9]], [[5.5, 9], [7.5, 14]], [[7.5, 14], [LAR[0] - BOARD_R - 1, LAR[1]]],
                [[W - 1, LAR[1]], [LAR[0] + BOARD_R + 1, LAR[1]]]],
        trailFalloff: 1.2,
        extra: {
          stones,                                   // [x, y, colour]
          lar: LAR,
          boardR: BOARD_R,
          // weathered standing stones: two on the plateau's rim, one out on the bank
          standingStones: [[11, 10], [27, 12], [31, 26]],
          // flat stones laid through the marsh along the shore path (flagstones in the grass, no ring on the water)
          marshStones: [[5, 8], [5, 10], [6, 11], [6, 13], [7, 14], [8, 16]],
          // wildflowers and gorse grow on the open field, beyond this radius (tiles)
          floraFrom: 15.2,
        },
      }
    },
  },

  skye_loch: {
    exits: { north: 'skye_machaire', south: 'skye_cladach' },
    spawn: { x: MID, y: 27 },
    build(n, rng) {
      // ── Layout (keep in sync with skye/skyeLoch.js and skye/garbhan.js) ─
      //   rows 26-35  the south shore: a bowl's rim of hillocks and gorse; you arrive from the cladach
      //   THE LAKE    water right across the map at its waist (no walking round it), the lowest ground
      //   THE ISLAND  an oval of dry ground in the middle, about 13 x 9: Garbhán's
      //               (mapData.garbhanHome). Flowers gather at its two ends, away from the traffic,
      //               thickest at the east, round a shattered standing stone (mapData.standingStones)
      //   two straight lines of stepping stones (column 18), south shore -> island -> north shore
      //   rows 0-5    the north shore, hillocks all round; the exit to the machaire
      // Water is LOCH (1679): walkable for the d-pad (step off a stone and you are
      // in -- skyeLoch.js dunks you, and in Garbhán's fight you drown) but blocked
      // for the pathfinder, so a tapped route only ever lands on stones.
      const LOCH = 1679
      const lakeD = (x, y) => Math.hypot((x + 0.5 - 18) / 19.5, (y + 0.5 - 15.5) / 10.2) + 0.09 * n(x * 0.17, y * 0.17) + 0.05 * n(x * 0.43 + 9, y * 0.43)
      const islD = (x, y) => Math.hypot((x + 0.5 - 18) / 6.9, (y + 0.5 - 15.5) / 4.5) + 0.14 * n(x * 0.3 + 3, y * 0.3 - 2) + 0.07 * n(x * 0.7, y * 0.7)
      const lake = grid(W, H, (x, y) => lakeD(x, y) < 1 && islD(x, y) >= 1)             // water, stones included
      const HOME = [18, 14]
      // tidy the island's edge: no one-tile islets, no pools inside it (the stone column is left alone)
      for (let pass = 0; pass < 2; pass++) for (let y = 7; y <= 24; y++) for (let x = 2; x < W - 2; x++) {
        if (Math.abs(x - 18) <= 1) continue
        const dry = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([a, b]) => !lake[b][a]).length
        if (!lake[y][x] && dry <= 1 && lakeD(x, y) < 1) lake[y][x] = true
        else if (lake[y][x] && dry >= 3 && islD(x, y) < 1.3) lake[y][x] = false
      }

      // The stones: a straight line of them (one tile wide, so the d-pad can always cross) over each stretch
      // of open water at column 18, on the south and on the north side of the island.
      const stoneSet = new Set()
      const crossing = (yFar, yNear) => {                 // the water rows from the shore side (yFar) to the island side (yNear)
        const step = yNear > yFar ? 1 : -1
        for (let y = yFar; ; y += step) { stoneSet.add(`18,${y}`); if (y === yNear) break }
      }
      let yS = H - 1; while (!lake[yS][18]) yS--          // the lowest water at column 18: the south shore's edge
      let yI = yS;     while (lake[yI][18]) yI--          // up from it, the first dry ground: the island's south edge
      let yIn = yI;    while (!lake[yIn][18]) yIn--       // up across the island, the first water again
      let yN = yIn;    while (lake[yN][18]) yN--          // and the north shore
      crossing(yS, yI + 1)
      crossing(yN + 1, yIn)
      const isStone = (x, y) => stoneSet.has(`${x},${y}`)
      const STONES = [...stoneSet].map(s => s.split(',').map(Number)).filter(([x, y]) => lake[y]?.[x]).sort((a, b) => a[1] - b[1] || a[0] - b[0])
      const wet = (x, y) => !!lake[y]?.[x] && !isStone(x, y)                                // open water

      const D = distTo((x, y) => lake[y][x])               // tiles from the water, for the slope of the banks and the planting
      const stoneD = distTo((x, y) => isStone(x, y))
      const landD = distTo((x, y) => !lake[y][x])          // tiles from dry ground, for the water

      // Gorse (hedgeMask, drawn by Vegetation), the island's flowers and its ruined stone
      const corridor = (x, y) => Math.abs(x - 18) <= 2 && (y <= 7 || y >= 24)               // the way in and out stays open
      const landOk = (x, y) => !lake[y][x] && y >= 4 && y <= 31 && !corridor(x, y) && stoneD[y][x] > 2
      const onIsland = (x, y) => !lake[y][x] && islD(x, y) < 1.15 && y >= 8 && y <= 23
      const gorseAt = scatterTiles(rng, 12, 5, (x, y) => landOk(x, y) && !onIsland(x, y) && D[y][x] >= 2 && D[y][x] <= 11)
      const hedge = grid(W, H, (x, y) => {
        if (lake[y][x] || y < 4 || y > 31 || corridor(x, y)) return 0
        return gorseAt.some(([gx, gy], i) => Math.hypot(gx - x, (gy - y) * 1.2) < 1.15 + 0.6 * ((i * 7 % 5) / 4)) ? 1 : 0
      })
      // Flowers on the island: scarce along the fairway (x = 18, where everyone walks), thick toward the
      // two ends, thickest at the east. 0 = not the island (the ordinary planting).
      const bed = grid(W, H, (x, y) => {
        if (lake[y][x] || islD(x, y) >= 1.15 || y < 8 || y > 23) return 0
        const far = smooth01(2, 6, Math.abs(x - 18)) * (x > 18 ? 1 : 0.65)
        return Math.round((0.12 + 0.88 * far) * 100) / 100
      })
      // The ruin: a shattered standing stone in the east end's thick of flowers, a tile in from the water
      let SX = 18, SY = 15; for (let x = 18; x < W; x++) if (!lake[SY][x] && D[SY][x] >= 2) SX = x
      const STANDING = [[SX, SY, 2]]                                                          // x, y, style (2: shattered, overgrown)

      // A bowl: the water is the lowest ground and the land climbs from it, with hillocks round the rim.
      const hillocks = []
      for (let tries = 0; tries < 400 && hillocks.length < 11; tries++) {
        const x = 1 + rng() * (W - 2), y = 1 + rng() * (H - 2)
        if (lakeD(x, y) < 1.5 || (Math.abs(x - 18) < 4.5 && (y < 9 || y > 22)) || hillocks.some(([a, b]) => Math.hypot(a - x, b - y) < 6)) continue
        hillocks.push([x, y, 2 + rng() * 1.6, 0.35 + rng() * 0.45])
      }
      // The camera sits low and behind you, so high ground near the south edge would stand up over the water in
      // front of you: the rim climbs round the sides and the far (north) end, and stays low across the south.
      const rimW = y => 1 - 0.72 * smooth01(25, 32, y)
      const hills = (x, y) => (gauss(x, y, 4, 4, 5, 0.7) + gauss(x, y, 32, 3, 4.5, 0.6) + gauss(x, y, 3, 31, 5, 0.55) + gauss(x, y, 32, 31, 4.5, 0.7) +
                               hillocks.reduce((a, [hx, hy, hs, hp]) => a + gauss(x, y, hx, hy, hs, hp), 0)) * smooth01(0, 5, y) * smooth01(0, 5, H - y)
      return {
        tile: (x, y) => lake[y][x] ? LOCH : null,
        overlay: () => 0,
        height: (x, y) => {
          // a vertex is water if any tile touching it is open water; stones stand a little proud of it
          const touch = [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].filter(([tx, ty]) => tx >= 0 && ty >= 0 && tx < W && ty < H)
          if (touch.some(([tx, ty]) => wet(tx, ty))) return touch.some(([tx, ty]) => isStone(tx, ty)) ? 0.12 : 0
          if (touch.some(([tx, ty]) => isStone(tx, ty))) return 0.12
          const d = touch.reduce((a, [tx, ty]) => a + D[ty][tx], 0) / touch.length
          const dome = 0.2 * Math.max(0, 1 - islD(x, y)) * (d > 1 ? 1 : 0)                     // the island rises a little in the middle
          return 0.1 + (0.06 * Math.min(d, 10) + hills(x, y)) * rimW(y) + dome + (n(x * 0.2, y * 0.2) + 1) * 0.03
        },
        trail: [[[MID, 35], [MID, yS + 1]], [[MID, yI], [MID, yIn + 1]], [[MID, yN], [MID, 0]]],
        trailFalloff: 1.3,
        extra: {
          stones: STONES,
          standingStones: STANDING,
          blockMask: grid(W, H, (x, y) => STANDING.some(([sx, sy]) => sx === x && sy === y) ? 1 : 0),
          hedgeMask: hedge,
          flowerBed: bed,
          garbhanHome: HOME,
        },
      }
    },
  },

  skye_machaire: {
    exits: { south: 'skye_loch', east: 'skye_faiche' },
    vista: 'skye_farraige_w',    // the north is the sea now: islets and ships, drawn beyond row 0, never entered
    build(n, rng) {
      // ── The machaire: a meadow valley (keep in sync with skye/skyeMaps.js) ─
      //   in from the loch's north shore (south edge), climbing east to the green
      //   (east edge, as high as the green's own ground); a drove-road between, in a
      //   valley: hillocks all round it, gorse on the slopes.
      // south edge -> bend -> east edge; the corners rounded off so it is one curving road
      const chaikin = (pts, k) => { for (let i = 0; i < k; i++) { const o = [pts[0]]; for (let j = 0; j + 1 < pts.length; j++) { const [a, b] = [pts[j], pts[j + 1]]; o.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]) } o.push(pts[pts.length - 1]); pts = o } return pts }
      // a quadratic sweep: straight up the middle from the loch, then bending right in one long curve to the green
      const ROAD = Array.from({ length: 41 }, (_, i) => { const t = i / 40, u = 1 - t; return [u * u * MID + 2 * u * t * MID + t * t * (W - 1), u * u * (H - 1) + 2 * u * t * 17 + t * t * 18.5] })
      const road = grid(W, H, (x, y) => { let d = 99; for (let i = 0; i + 1 < ROAD.length; i++) d = Math.min(d, segDist(x, y, ROAD[i], ROAD[i + 1])); return d })
      const rise = x => 0.6 * smooth01(18, W - 1, x)                              // the green's ground is higher
      const hillocks = []
      for (let tries = 0; tries < 600 && hillocks.length < 16; tries++) {
        const x = 1 + rng() * (W - 2), y = 3 + rng() * (H - 6)
        if (road[Math.floor(y)][Math.floor(x)] < 4.5 || hillocks.some(([a, b]) => Math.hypot(a - x, b - y) < 5)) continue
        hillocks.push([x, y, 2.2 + rng() * 1.8, 0.35 + rng() * 0.45])
      }
      const hills = (x, y) => gauss(x, y, 6, 8, 6, 0.7) + gauss(x, y, 29, 6, 5, 0.6) + gauss(x, y, 7, 28, 5, 0.45) + gauss(x, y, 30, 30, 4, 0.4) +
                              hillocks.reduce((a, [hx, hy, hs, hp]) => a + gauss(x, y, hx, hy, hs, hp), 0)
      const keep = (x, y) => road[y][x] > 3.6 && y >= 4 && y <= 31 && x >= 1 && x <= 33 && !(x >= 12 && x <= 24 && y >= 13 && y <= 25)   // the bend, and the open ground ahead of it, stay clear: the road reads as turning, not as running into a bush
      const gorseAt = scatterTiles(rng, 12, 5, (x, y) => keep(x, y) && road[y][x] > 4.2)
      const hedge = grid(W, H, (x, y) => y < 4 || y > 31 || road[y][x] <= 3.6 || (x >= 12 && x <= 24 && y >= 13 && y <= 25) ? 0
        : gorseAt.some(([gx, gy], i) => Math.hypot(gx - x, (gy - y) * 1.2) < 1.2 + 0.6 * ((i * 7 % 5) / 4)) ? 1 : 0)
      return {
        tile: () => null,
        // the land falls away to the north coast (the same coast as the green's: coastH), and the
        // vista skye_farraige_w picks it up at the lip, so the two meet without a step
        height: (x, y) => coastH(x, y) + smooth01(0, 5, y) * (0.12 + rise(x) * smooth01(0, 10, x) + (0.05 * Math.min(road[Math.min(H - 1, y)][Math.min(W - 1, x)], 9) + hills(x, y)) * smooth01(0, 6, H - y) * (1 - 0.6 * smooth01(24, 32, y)) * smooth01(0, 5, y) * smooth01(2, 8, road[Math.min(H - 1, y)][Math.min(W - 1, x)]) + (n(x * 0.12, y * 0.12) + 1) * 0.06),
        // the one road: no branch north (there is no map there; the sea is)
        trail: ROAD.slice(0, -1).map((p, i) => [p, ROAD[i + 1]]),
        trailFalloff: 1.6,
        extra: {
          hedgeMask: hedge,
          blockMask: grid(W, H, (x, y) => y + 0.5 < coastRecess(x + 0.5) ? 1 : 0),          // the coves are cliff
          stoneTint: grid(W, H, (x, y) => y + 0.5 < coastRecess(x + 0.5) + 1.2 ? 0.7 : 0),
        },
      }
    },
  },

  skye_faiche: {
    exits: { west: 'skye_machaire' },
    vista: 'skye_farraige',      // drawn beyond row 0, never entered
    build(n) {
      // ── The practice green (keep in sync with skye/faicheGrounds.js) ──
      //   THE RING    one marked circle of worn ground: drills and bouts
      //               both. The students stand in a loose ring round it.
      //   THE DAIS    a raised wooden platform to the north, for the teacher
      //               to address the green from. Its edges are solid
      //               (blockMask) but for one stair, front and centre.
      //               faicheGrounds.js dresses it in planks.
      //   RACKS       weapon racks either side of the dais
      //   DUMMIES     straw-stuffed posts along the east side
      //   BANNERS     on poles round the ring, on the diagonals
      const RING    = { cx: 18.5, cy: 19.5, r: 7 }        // tile units; centre = middle of tile (18,19)
      const DAIS    = { x0: 15, x1: 21, y0: 6, y1: 8, h: 1.0 }
      const STAIR   = [18, 9]
      const RACKS   = [[12, 8], [24, 8]]                 // flanking the dais
      const DUMMIES = [[31, 16], [31, 19], [31, 22]]
      const BANNERS = [[12, 13], [25, 13], [12, 26], [25, 26]]
      const inBox = (b, x, y) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1
      const ring = { x0: DAIS.x0 - 1, x1: DAIS.x1 + 1, y0: DAIS.y0 - 1, y1: DAIS.y1 + 1 }
      const onRing = (x, y) => inBox(ring, x, y) && !inBox(DAIS, x, y)
      const isStair = (x, y) => x === STAIR[0] && y === STAIR[1]
      // tile heights; a vertex takes the highest tile touching it, so the
      // ring round the dais becomes its slope (boarded over), and the stair
      // tile one slope from the deck to the ground: half the height on
      // average, so a climb of half a step either side of it
      const tileH = (x, y) => inBox(DAIS, x, y) ? DAIS.h : 0
      const props = [...RACKS, ...DUMMIES, ...BANNERS]
      const isProp = (x, y) => props.some(([px, py]) => px === x && py === y)
      // the ring: worn bare inside, and a little more so round its edge
      const ringWear = (x, y) => {
        const d = Math.hypot(x + 0.5 - RING.cx, y + 0.5 - RING.cy)
        return d > RING.r ? 1 : d > RING.r - 1 ? 0.25 : 0.5
      }
      const trail = [[EDGE_PT.west, [Math.floor(RING.cx - RING.r), MID]]]
      // The back lawn runs flat to the map's north edge. Beyond it the renderer
      // draws the vista map (skye_farraige): a low sea, islets and highland
      // ranges seen from a high camera. Nothing to build here but the green.
      const vertexH = (x, y) => {
        const h = Math.max(tileH(x - 1, y - 1), tileH(x, y - 1), tileH(x - 1, y), tileH(x, y))
        return h + (n(x * 0.1, y * 0.1) + 1) * 0.03 + coastH(x, y)
      }
      return {
        tile: () => null,
        height: vertexH,
        trail,
        extra: {
          // the trail from the west, and the ring's worn ground
          pathDist: (() => {
            const t = pathDistFor(trail)
            return t.map((row, y) => row.map((v, x) => Math.min(v, ringWear(x, y))))
          })(),
          // the coves are cliff: not walkable
          blockMask: grid(W, H, (x, y) => ((onRing(x, y) && !isStair(x, y)) || isProp(x, y) || y + 0.5 < coastRecess(x + 0.5)) ? 1 : 0),
          // the cliffs read as rock where they're steep
          stoneTint: grid(W, H, (x, y) => {
            const hs = [vertexH(x, y), vertexH(x + 1, y), vertexH(x, y + 1), vertexH(x + 1, y + 1)]
            const steep = Math.max(...hs) - Math.min(...hs)
            return steep > 0.7 ? 1 : steep > 0.45 ? 0.5 : 0
          }),
          faiche: { ring: RING, dais: DAIS, stair: STAIR, racks: RACKS, dummies: DUMMIES, banners: BANNERS },
        },
      }
    },
  },

  // Never entered: the faiche's north view (map.vista). The renderer draws it
  // beyond the faiche's row 0, up to ~45 rows deep, hazing it toward the horizon.
  // Local row 35 is nearest the faiche, row 0 farthest. Heights are absolute,
  // and the faiche's land is 0: the sea sits BELOW it (-SEA_LVL), so from the
  // high camera you look down over the lip to the water. Features taller than
  // ~2 skip the haze, which is what lets the far highlands stand out.
  skye_farraige: {
    exits: {},
    vista: true,
    build(n) {
      const SEA_LVL = 1.3
      const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
      const ISLETS = [[7, 6.5, 1.8, 1.1], [17, 3.5, 2.0, 1.2], [29, 6, 1.6, 0.9], [12, 1.4, 1.4, 0.8]]  // x, y, r, h above the sea: a few, mid-distance. Keep them >4 tiles from x=0 and x=36: past the edges the preview mirrors the map, which cuts and reflects an island
      // Rounded, hill-shaped islands: wide and low, a steep shore and a broad crown
      // (t^0.55), not a cone. Radii are stretched so each island spans enough tiles to read as
      // a hill rather than a few facets.
      const islet = (x, y) => Math.max(0, ...ISLETS.map(([ix, iy, r, h]) => {
        const R = r * 1.4
        const t = 1 - ((x - ix) ** 2 + ((y - iy) * 1.7) ** 2) / (R * R)
        return t > 0 ? 1.9 * h * Math.pow(t, 0.55) * (0.8 + 0.4 * (n(x * 0.4, y * 0.4) + 1) / 2) : 0
      }))
      // The training headland: a long, flat-topped promontory across the water, where the host
      // drills (js/game/effects/farHost.js). Its footprint is a flat, boxy superellipse; the host's field
      // sits well inside the flat top. Keep FAR_HOST in skyeFaiche.js in step with these numbers.
      const HL = { cx: 18, cy: 19.5, rx: 13.8, ry: 11, top: 1.8 }   // top: height above the sea
      // South of its centre the headland narrows to a neck (half-width rx -> 55%) and runs on to the
      // faiche's lip, so it is one piece of land with the faiche: no strip of water between.
      const headland = (x, y) => {
        const rxy = y > HL.cy ? HL.rx * (1 - 0.45 * smooth(27.5, 34, y)) : HL.rx
        const ex = Math.abs(x - HL.cx) / rxy, ey = y > HL.cy ? 0 : Math.abs(y - HL.cy) / HL.ry
        const d = Math.pow(Math.pow(ex, 8) + Math.pow(ey, 8), 1 / 8) + 0.05 * n(x * 0.5 + 40, y * 0.5)
        return HL.top * smooth(1.0, 0.84, d)
      }
      const land = (x, y) => Math.max(islet(x, y), headland(x, y))
      // the headland's absolute height: flat on top, easing down to the faiche's own lip height over its last rows
      const landAbs = (x, y) => {
        const hl = headland(x, y), il = islet(x, y)
        if (hl < il || hl <= 0) return -SEA_LVL + Math.max(hl, il)
        const w = smooth(30, 35, y), frac = Math.min(1, hl / HL.top)
        return (-SEA_LVL + hl) * (1 - w) + (-SEA_LVL + frac * (coastH(x, 0) + SEA_LVL)) * w
      }
      // (the far coast and mountains are drawn in screen space: pgrFarBackdrop.js)
      // the lip down from the faiche: starts at whatever height the faiche's coast leaves at row 36
      const slope = (x, y) => { const lip = coastH(x, 0), t = Math.min(1, Math.max(0, (36 - y) / 2.5)); return lip + (-SEA_LVL - lip) * t * t * (3 - 2 * t) }
      const vh = (x, y) => (y >= 34 ? Math.max(slope(x, y), landAbs(x, y)) : landAbs(x, y)) + (n(x * 0.3, y * 0.3) + 1) * 0.02
      return {
        tile: (x, y) => (y >= 34 || [[0, 0], [1, 0], [0, 1], [1, 1]].some(([dx, dy]) => land(x + dx, y + dy) > 0.18)) ? null : 0,
        height: vh,
        trail: [[EDGE_PT.south, [MID, MID]]],
        extra: {
          headland: HL,
          // Explicit [h, s, l] per tile for the preview (tintGrid): the island palette, taken from
          // the walkable lawn (hue 85-112, sat 22-30, light 28-45) and its worn earth (hue ~30).
          //   waterline: dark seaweed olive  ->  brown earth  ->  muted green crown
          tintGrid: grid(W, H, (x, y) => {
            if (y >= 34 && land(x, y) <= 0.18) return [30, 28, 27]
            const vs = [vh(x, y), vh(x + 1, y), vh(x, y + 1), vh(x + 1, y + 1)].map(v => v + SEA_LVL)
            const up = vs.reduce((a, b) => a + b, 0) / 4
            if (Math.max(...vs) < 0.05) return null                       // open sea
            const k = (n(x * 0.9 + 5, y * 0.9) + 1) / 2                     // 0..1 patchiness
            const weed  = [68 + 14 * k, 24, 19 + 4 * k]                     // seaweed-slick rock at the waterline
            const earth = [30 + 8 * k, 30, 28 + 5 * k]                      // brown earth
            const turf  = [88 + 20 * k, 26, 31 + 5 * k]                     // muted green, as the lawn
            const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
            return mixc(mixc(weed, earth, smooth(0.08, 0.35, up)), turf, smooth(0.7, 1.15, up))
          }),
        },
      }
    },
  },

  skye_droichead: {
    exits: { north: 'skye_dun', south: 'skye_machaire' },
    build(n) {
      const GORGE_TOP = 15, GORGE_BOT = 19          // tile rows of the gorge
      const onBridge = x => x >= MID - 1 && x <= MID + 1
      return {
        tile: (x, y) => (y >= GORGE_TOP && y <= GORGE_BOT && !onBridge(x)) ? SEA : null,
        height: (x, y) => {
          // vertex rows strictly inside the gorge drop to sea level, except
          // under the bridge deck (vertex cols MID-1..MID+2)
          const inGorge  = y > GORGE_TOP && y <= GORGE_BOT
          const underDeck = x >= MID - 1 && x <= MID + 2
          if (inGorge && !underDeck) return 0
          return 0.8 + (n(x * 0.15, y * 0.15) + 1) * 0.05
        },
        trail: [[EDGE_PT.south, EDGE_PT.north]],
      }
    },
  },

  skye_dun: {
    exits: { south: 'skye_droichead' },
    build(n) {
      const cx = MID, cy = 16, SIGMA = 6, PEAK = 1.6
      return {
        tile: (x, y) => y <= 4 ? SEA : null,
        height: (x, y) => {
          if (y <= 4) return 0
          const g = PEAK * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * SIGMA * SIGMA))
          return 0.8 + g + (n(x * 0.2, y * 0.2) + 1) * 0.04
        },
        trail: [[EDGE_PT.south, [cx, cy]]],
      }
    },
  },

  skye_cladach_ebb: cladach('low'),

  // Never entered: the machaire's north view (map.vista) -- open water to the Dal Riata coast, a scatter of
  // islets, near and far. (The ships that sail it are drawn by js/game/effects/farShips.js; the far mountains
  // by pgrFarBackdrop.js.) Same conventions as skye_farraige: local row 35 is nearest the machaire.
  skye_farraige_w: {
    exits: {},
    vista: true,
    build(n) {
      const SEA_LVL = 1.3
      const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
      // x, y, r, h above the sea. Kept >4 tiles from x=0 and x=36 (the preview mirrors past the edges), and
      // open water right out from the machaire's coast (nothing nearer than row ~19): a sparse ridge of small bare-rock
      // islets (h < 0.7), then a few green islands further out.
      const ISLETS = [[20, 19, 1.0, 0.3], [9, 17.5, 0.8, 0.28], [27, 14.5, 1.1, 0.32], [15, 10.5, 1.2, 0.34], [30, 6.5, 1.2, 0.36], [7, 7, 1.1, 0.3], [22, 3.5, 1.3, 0.38]]
      const islet = (x, y) => Math.max(0, ...ISLETS.map(([ix, iy, r, h]) => {
        const R = r * 1.4
        const t = 1 - ((x - ix) ** 2 + ((y - iy) * 1.7) ** 2) / (R * R)
        return t > 0 ? 1.9 * h * Math.pow(t, 0.55) * (0.8 + 0.4 * (n(x * 0.4, y * 0.4) + 1) / 2) : 0
      }))
      const landAbs = (x, y) => -SEA_LVL + islet(x, y)
      const slope = (x, y) => { const lip = coastH(x, 0), t = Math.min(1, Math.max(0, (36 - y) / 2.5)); return lip + (-SEA_LVL - lip) * t * t * (3 - 2 * t) }
      const vh = (x, y) => (y >= 34 ? Math.max(slope(x, y), landAbs(x, y)) : landAbs(x, y)) + (n(x * 0.3, y * 0.3) + 1) * 0.02
      return {
        tile: (x, y) => (y >= 34 || [[0, 0], [1, 0], [0, 1], [1, 1]].some(([dx, dy]) => islet(x + dx, y + dy) > 0.18)) ? null : 0,
        height: vh,
        trail: [[EDGE_PT.south, [MID, MID]]],
        extra: {
          ships: [[12, -30, 1], [27, -20, -1], [19.5, -46, 1]],    // (x, row, heading) -- see farShips.js; open water, well out
          tintGrid: grid(W, H, (x, y) => {
            if (y >= 34 && islet(x, y) <= 0.18) return [30, 28, 27]
            const vs = [vh(x, y), vh(x + 1, y), vh(x, y + 1), vh(x + 1, y + 1)].map(v => v + SEA_LVL)
            const up = vs.reduce((a, b) => a + b, 0) / 4
            if (Math.max(...vs) < 0.05) return null
            const k = (n(x * 0.9 + 5, y * 0.9) + 1) / 2
            const weed  = [68 + 14 * k, 24, 19 + 4 * k]
            const earth = [30 + 8 * k, 30, 28 + 5 * k]
            const turf  = [88 + 20 * k, 26, 31 + 5 * k]
            const rock  = [32 + 10 * k, 7, 30 + 9 * k]                       // bare grey rock, weed-slick at the waterline
            const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
            const low = ISLETS.some(([ix, iy, r, h]) => h < 0.7 && Math.hypot(x + 0.5 - ix, (y + 0.5 - iy) * 1.7) < r * 1.6)
            if (low) return mixc(weed, rock, smooth(0.05, 0.3, up))
            return mixc(mixc(weed, earth, smooth(0.08, 0.35, up)), turf, smooth(0.7, 1.15, up))
          }),
        },
      }
    },
  },

  // Never entered: the garden's north view (map.vista). Local row 35 is nearest the garden, row 0 farthest;
  // heights are absolute, the lake's surface is 0 (the garden's own water rows are 0 too), so the two meet
  // without a step. Open water is tile 0 (nothing drawn: the far backdrop's still water shows, the scene paints
  // it); land is grass, tinted per tile. West: the bank the path comes down, with the cottage on it (drawn by
  // skye/gairdinFar.js, near, in the background). Far side: low shore, then hills rising behind it. East: a
  // bank closing the lake in. Beyond the hills the scene's far backdrop shows the sea.
  skye_gairdin_n: {
    exits: {},
    vista: true,
    build(n) {
      const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
      const FIELD = 0.36                                           // the garden's own field height
      const vv = y => H - y                                        // tiles north of the garden's edge, at a row's south edge
      const wb = v => 7.5 + 4.5 * smooth(5, 17, v)                 // the west bank
      const eb = v => 38 - 9 * smooth(3, 15, v)                    // the east bank
      const fs = x => 14.5 + 5.5 * smooth(0, 1, Math.abs(x - 19) / 15) + 1.4 * n(x * 0.2, 4.4)   // the far shore
      const land = (x, y) => { const v = vv(y + 0.5), cx = x + 0.5; return cx < wb(v) || cx > eb(v) || v > fs(cx) }
      const wet = grid(W, H, (x, y) => !land(x, y))
      const D = distTo((x, y) => wet[y][x])
      const hills = (x, v) => gauss(x, v, 14, 31, 5.5, 2.3) + gauss(x, v, 29, 34, 4.5, 2.7) + gauss(x, v, 5, 27, 4, 1.5) +
                              gauss(x, v, 33, 22, 3.5, 1.3) + gauss(x, v, 22, 24, 3.2, 0.8) + gauss(x, v, 3, 12, 4, 0.7)
      const vh = (x, y) => {
        const touch = [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].filter(([tx, ty]) => tx >= 0 && ty >= 0 && tx < W && ty < H)
        if (touch.some(([tx, ty]) => wet[ty][tx])) return 0
        const d = touch.reduce((a, [tx, ty]) => a + D[ty][tx], 0) / touch.length
        const v = vv(y)
        const up = (hills(x, v) + 0.1 * Math.max(0, d - 3)) * smooth(0, 5, v) * smooth(1, 4, d)
        return FIELD * smooth(0.6, 4.4, d) + up + (n(x * 0.3, y * 0.3) + 1) * 0.02
      }
      return {
        tile: (x, y) => wet[y][x] ? 0 : null,
        height: vh,
        trail: [],
        extra: {
          cottage: { x: 3.3, row: 28 },                            // local tile: Fergus's cottage, on the west bank (gairdinFar.js)
          tintGrid: grid(W, H, (x, y) => {
            if (wet[y][x]) return null
            const h = (vh(x, y) + vh(x + 1, y) + vh(x, y + 1) + vh(x + 1, y + 1)) / 4
            const k = (n(x * 0.12 + 5, y * 0.12) + 1) / 2                      // slow patches, not tile by tile (the grid shows through otherwise)
            const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
            const marsh = [76 + 8 * k, 22, 25 + 2 * k], turf = [94 + 10 * k, 23, 34 + 3 * k], heath = [99 + 6 * k, 16, 40 + 3 * k]
            return mixc(mixc(marsh, turf, smooth(0.15, 0.6, h)), heath, smooth(1.2, 2.4, h))
          }),
        },
      }
    },
  },
}

// ── build ───────────────────────────────────────────────────────────────────
// Two passes. First every map's terrain; then the exits, which need both
// sides of each edge: an edge tile is an exit only where you can stand on
// it AND on the tile you'd arrive at next door. So exits run the full width
// of an edge, broken only where something physically blocks the way
// (cliff, wall, sea) -- no hunting for a narrow corridor.
mkdirSync(OUTPUT_DIR, { recursive: true })

const built = {}
Object.entries(MAPS).forEach(([name, def], i) => {
  const rng   = mulberry32(0x5C1A + i * 101)
  const noise = createNoise2D(rng)
  const t     = def.build(noise, rng)
  built[name] = {
    def, t,
    layer0: grid(W, H, (x, y) => t.tile(x, y) ?? GRASS[rng() < 0.5 ? 0 : 1]),
    layer1: grid(W, H, (x, y) => t.overlay?.(x, y) ?? 0),
    heightMap: grid(W + 1, H + 1, (x, y) => +t.height(x, y).toFixed(4)),
  }
})

// Standable: not sea, not a loch pool, not solid rock or hedge.
const NOT_STANDABLE = new Set([SEA, 1679])
function standable(m, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return false
  if (NOT_STANDABLE.has(m.layer0[y][x])) return false
  const ex = m.t.extra || {}
  return !ex.blockMask?.[y]?.[x] && !ex.hedgeMask?.[y]?.[x]
}

// The edge tile, and the tile next door it leads to, for position i.
const EDGE = {
  north: i => [[i, 0], [i, H - 1]],
  south: i => [[i, H - 1], [i, 0]],
  west:  i => [[0, i], [W - 1, i]],
  east:  i => [[W - 1, i], [0, i]],
}
// Where an arrival lands, three tiles in from the edge it came through.
const LAND = {
  north: i => [i, 3],     south: i => [i, H - 4],
  west:  i => [3, i],     east:  i => [W - 4, i],
}

for (const [name, m] of Object.entries(built)) {
  const exits = {}, entries = {}
  const openCols = new Set(), openRows = new Set()
  for (const [dir, dest] of Object.entries(m.def.exits)) {
    const d = built[dest]
    const tiles = []
    for (let i = 1; i < (dir === 'north' || dir === 'south' ? W : H) - 1; i++) {
      const [[ax, ay], [bx, by]] = EDGE[dir](i)
      const [lx, ly] = LAND[OPPOSITE[dir]](i)
      if (standable(m, ax, ay) && d && standable(d, bx, by) && standable(d, lx, ly)) {
        tiles.push([ax, ay])
        ;(dir === 'north' || dir === 'south' ? openCols : openRows).add(i)
      }
    }
    if (!tiles.length) console.warn(`[skye_gen] ${name}: no crossable tiles on the ${dir} edge`)
    exits[dir] = { tiles, destination: dest, entryPoint: OPPOSITE[dir] }
  }
  // Arrivals keep the row/column they crossed at (see LAND).
  if (m.def.vista !== true) for (const dir of ['north', 'south', 'east', 'west']) entries[dir] = ENTRIES[dir]
  Object.assign(entries, m.def.extraEntries)
  Object.assign(exits, m.def.extraExits)          // (exits that are not a whole edge: a corner, a gap)

  const t = m.t
  const map = {
    name, width: W, height: H,
    layers: [m.layer0, m.layer1],
    heightMap: m.heightMap, legend: LEGEND,
    spawns: { player: m.def.spawn ?? { x: MID, y: MID } },
    exits, entries,
    ...(typeof m.def.vista === 'string' ? { vista: m.def.vista } : {}),
    pathDist: pathDistFor(t.trail, t.trailFalloff),
    ...(t.extra || {}),
    border: { openCols: [...openCols].sort((a, b) => a - b), openRows: [...openRows].sort((a, b) => a - b) },
  }
  writeFileSync(resolve(OUTPUT_DIR, `${name}.json`), JSON.stringify(map))
  console.log(`[skye_gen] ${name}.json  exits: ` +
    Object.entries(exits).map(([k, v]) => `${k} (${v.tiles.length} tiles)`).join(', '))
}
