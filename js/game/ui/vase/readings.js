// readings.js
// Location: js/game/ui/vase/readings.js
//
// Fergus reads the arrangement, once the candle is out (vaseToy.js, in the story: tighFhearghais.js). A party trick to him, and
// he is good at it. What he says follows from what is in the vase, and only from that: a line about the foxglove comes only when
// there is foxglove, a line about leaning west only when they lean west. Where more than one would do, the arrangement itself
// chooses (the same vase gets the same reading). Plain English for now: the Irish comes later.
//
//   readVase(flowers, order) -> [{ ga, en }, ...]     flowers: the vase's ({ sp: { id }, X, Y, Z }); order: the smoke's reading order
//
// A reading: how many (one line); the kind he read first, and perhaps the second (a line each); then one thing about how
// they stand (which way they lean, the tallest, how many kinds, odd or even); and an end.

const COUNT = [
  [1, 1, ['One stem. You know your own mind, or you stopped looking.', 'A single flower. Somebody will ask you for one thing, and only one.']],
  [2, 3, ['A few, and room between them. You leave space for what is coming.', 'Not many. You took what you could carry, and that is wisdom, of a sort.']],
  [4, 7, ['A fair handful. You took what the garden offered, and no more.', 'A good fistful. Enough to be generous with, not enough to be a fool with.']],
  [8, 99, ['A great armful. Greedy, or generous. We will see which.', 'You stripped half the garden. Somebody owes you, or you owe them.']],
]

const KIND = {
  noinin: ['The daisy: the day\'s eye. Someone will look at you plainly soon. Let them.',
    'Daisies first. Small honest things. A letter, perhaps. Or a debt paid back.'],
  buachalan: ['Ragwort. The cattle will not touch it, and the good people ride it by night. A journey, then, and not by the road.',
    'Ragwort, yellow as a miser. Money will pass through your hands. Mind it does not stick.'],
  crobhein: ['Bird\'s-foot trefoil. Small comforts are coming. You will be glad of them, and ashamed of how glad.',
    'The bird\'s-foot. Somebody small is following you. Look down now and then.'],
  mearacan: ['The harebell, the fairy thimble. Something small is listening. Mind what you promise.',
    'Harebells. A sad song in a strange house. You will remember the tune and not the words.'],
  odhrach: ['Devil\'s-bit. The devil bit the root off it out of spite, for the good it does. You will be envied for a kindness.',
    'Scabious. An old wound will itch. Do not scratch it in company.'],
  minscoth: ['Knapweed: hard heads. A stubborn week. Your own, or someone\'s you must bear.',
    'Knapweed. A quarrel over nothing. You will win it, and wish you had not.'],
  lusmor: ['The foxglove. The great herb. It mends a heart and it stops one. A strong cure is near you. Handle it gently.',
    'Foxglove: the fairies\' gloves. Someone is going to give you something that is not theirs to give.'],
  feochadan: ['A thistle. You brought a thistle into my house. Brave, or a fool. Both, probably.',
    'The thistle. Someone will try to hold you, and wish they had not.'],
  iur: ['Yew. The oldest thing in my garden. It will be standing when this house is a heap of stones. Something old has noticed you. Be civil to it.',
    'The yew. Sweet red flesh, and a seed inside that stops the heart. A gift with a death folded in it. Someone will offer you one. Look inside before you thank them.'],
}

const LEAN = {
  west: 'They lean west, toward the sea. You are not done with the water.',
  east: 'They lean east, to the mainland. Home is on your mind, more than you let on.',
}
const SHAPE = {
  oneKind: 'All the one kind. A single mind. Good in a soldier. Hard on the people at home.',
  manyKinds: 'Every colour the garden had. A crowded road ahead, and every one on it wants a word with you.',
  tall: (name) => `The ${name} stands highest. It has the last word, as the tallest always does.`,
  even: 'An even number. Things will balance, in the end. Not soon.',
  odd: 'An odd number. Something is left over. Keep it.',
}
const NAME = { noinin: 'daisy', buachalan: 'ragwort', crobhein: 'trefoil', mearacan: 'harebell', odhrach: 'scabious', minscoth: 'knapweed', lusmor: 'foxglove', feochadan: 'thistle', iur: 'yew' }

const END = [
  'That is all the candle has to say. It is only smoke.',
  'There. Make of it what you like. I make very little.',
  'Smoke and flowers. Do not tell Scáthach I do this.',
]

function hashOf(flowers) {
  let h = 2166136261
  for (const f of flowers) for (const v of [f.sp.id.charCodeAt(0), f.sp.id.length, Math.round(f.X), Math.round(f.Y), Math.round(f.Z)]) { h ^= v & 0xff; h = Math.imul(h, 16777619) }
  return h >>> 0
}

export function readVase(flowers, order = null) {
  const fl = (flowers || []).filter(f => !f.leaving)
  if (!fl.length) return [{ ga: '', en: 'Nothing in it. An empty vase is a reading too. Rest.' }]
  const h = hashOf(fl), pick = (arr, k = 0) => arr[(h >>> (k * 3)) % arr.length]
  const n = fl.length, out = []
  for (const [a, b, lines] of COUNT) if (n >= a && n <= b) { out.push(pick(lines, 0)); break }
  const kinds = []
  for (const f of (order && order.length ? order : fl)) { const id = f.sp?.id ?? f; if (!kinds.includes(id)) kinds.push(id) }
  if (KIND[kinds[0]]) out.push(pick(KIND[kinds[0]], 1))
  if (kinds.length > 1 && KIND[kinds[1]] && n >= 4) out.push(pick(KIND[kinds[1]], 2))
  if (kinds.includes('iur') && !out.some(l => KIND.iur.includes(l))) out.push(pick(KIND.iur, 5))      // the yew is never passed over
  // one thing about how they stand
  const mx = fl.reduce((s, f) => s + f.X, 0) / n, tallest = fl.reduce((a, f) => (f.Y > a.Y ? f : a), fl[0])
  const shapes = []
  if (mx < -6) shapes.push(LEAN.west); else if (mx > 6) shapes.push(LEAN.east)
  if (kinds.length === 1 && n > 1) shapes.push(SHAPE.oneKind)
  if (kinds.length >= 5) shapes.push(SHAPE.manyKinds)
  if (n >= 3 && tallest.sp.id !== kinds[0] && NAME[tallest.sp.id]) shapes.push(SHAPE.tall(NAME[tallest.sp.id]))
  if (!shapes.length) shapes.push(n % 2 ? SHAPE.odd : SHAPE.even)
  out.push(pick(shapes, 3))
  out.push(pick(END, 4))
  return out.map(en => ({ ga: '', en }))
}
