// speakers.js
// Location: js/game/ui/speakers.js
//
// WHO IS SPEAKING, AND IN WHAT COLOUR. One colour per speaker for their Irish
// line, the same wherever they speak: a dialogue card (textPanel), a caption
// over the action (SkyeCaption), a lesson. The English beneath stays neutral:
// it is the translation layer, not a voice.
//
//   inkFor('fearghas')        -> '#a6e0b9'   (null for a speaker with no colour of their own)
//   speakerOf(zone)         -> 'fearghas'    an encounter zone's speaker: its data 'speaker',
//                                          else its id ('fearghas_rescue' -> 'fearghas'), else its sprite
//   inkForZone(zone)        -> the colour; INK.npc for someone with none of their own; null when no one speaks (a sign)
//
// To give someone a colour: add them to INK (and, if their encounters are
// known by sprite, to BY_GID). Everyone's is a pastel, and none comes near the player's cream-gold: you should
// know the champion's voice from anyone else's at a glance (a gap of 25 or more in CIE Lab from INK.player).

export const INK = {
  fearghas:   '#a6e0b9',   // pastel mint: the Warden of the garden, steady and plain-spoken
  uathach:  '#f4b8a8',   // pastel coral: quick, bright, a little fierce
  narrator: '#d8e8f0',   // pale blue-white: the voice that is no one (hints, the sea crossings)
  player:   '#f5ecc9',   // pale cream-gold: the champion, in cards and captions alike
  npc:      '#d9c8f0',   // pastel lilac: anyone else who speaks and has no colour of their own
}

// encounters known by their sprite (Skye's figures: skyeScene SKYE_GID)
const BY_GID = { 9203: 'fearghas', 9201: 'uathach' }

export const inkFor = name => (name && INK[name]) || null

export function speakerOf(zone) {
  try {
    const named = zone?.getData?.('speaker')
    if (named) return named
    const id = String(zone?.getData?.('id') || '')
    const byId = Object.keys(INK).find(k => id === k || id.startsWith(k + '_'))
    if (byId) return byId
    const gid = zone?.getData?.('visual')?.gid ?? zone?.getData?.('flagVisual')?.gid
    return BY_GID[gid] || null
  } catch (_) { return null }
}

export const inkForZone = zone => { const who = speakerOf(zone); return who ? (inkFor(who) || INK.npc) : null }
