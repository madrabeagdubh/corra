// js/game/ui/inventory/itemDefinitions.js
import Item from './item.js';
import { TILES } from '../../../../data/oryx-tiles.js'

/**
 * ITEM_DEFS
 * Slots 0-1: Hands (0=Right, 1=Left)
 * Slot 2: Armor (the body)
 * Slots 3-4: Head, Neck
 * Slots 5-24: The pack, 5 wide by 4 deep
 * Slot 25: Finger
 *
 * h: 2       the item stands two cells tall in the pack (bows, swords)
 * twoHanded  it fills the left hand too while held
 * defGa/En   the name with its article, for the sentences the pack speaks
 *            ("Tá an bogha agam."); defGaPl/EnPl for more than one
 *
 * itemGid: GID on oryx_16bit_fantasy_items_trans.png (from TILES constants)
 * spriteKey: fallback individual PNG texture key (legacy)
 */
export const ITEM_DEFS = {
  leather_armor: {
    id: 'leather_armor',
    defGa: 'an chathéide',
    defEn: 'the armour',
    spriteKey: 'item_leather_armor',
    itemGid: TILES.LEATHER_ARMOUR,          // 2564
    type: 'armor',
    subtype: 'chest',
    nameEn: 'Armor',
    nameGa: 'Caith éidigh',
    descEn: 'Fenian armour, \neach piece a marvel, \nwrought with the skill of millenia.\nThe helm beareth the etchings of knot and beast,\nsymbols of strength and cunning,\nwarding all ill fortune. \nWithin it, my brow finds sanctuary,\nprotected from the swords of my foes.\nBehold these mighty pauldrons!\nThis cuirass, to encase my chest with impenetrable strength.\nA fortress for my heart. \nThese greaves! unyielding in their purpose...',
    descGa: 'Caith éidigh na fíanna, \ngach píosa mar shárshaothar, \nscil an aimsir óg.\nAgus ar an clogaid, scríobhadh snaimanna ainmhithe \n comhartha neart comhartha cleasacht,\ncosaint i gcoinne gach mí-ádh.\nAgus é orm, tagann faoiseamh ar mo éadan\ncosaint é i gcoinne claimhte naimheadach\nThar mo ghuailainn, pauldróin móra.\nSeo an lúireach, a cheilteann mo chliabh le neart dochloíte.\nDún dom croí. \nJambeau! daingean ina gcuspóir...\n\n',
    stats: { defense: 3 },
    equipSlot: 'armor',
    allowedSlots: [2],
    actions: ['equip', 'drop', 'throw'],
    color: 0x8B4513
  },

  simple_bow: {
    id: 'simple_bow',
    h: 2,
    twoHanded: true,
    defGa: 'an bogha',
    defEn: 'the bow',
    spriteKey: 'item_simple_bow',
    itemGid: TILES.BOW,                      // 2482
    type: 'weapon',
    subtype: 'bow',
    nameEn: 'Bow',
    nameGa: 'Bogha',
    descEn: 'Behold the wooden bow! \nof yew-tree fair,\nCrafted by hands skilled in war\'s dire art,\nA weapon of old,\nof doom and destiny.',
    descGa: 'Féach an bogha adhmaid! \nd\'iúr ghlan,\nceaptha ag láimh i ndán an chogaidh,\narm an tsean-aimsir,\nde uafáis agus fáil.',
    stats: { attack: 4, range: 5 },
    equipSlot: 'rightHand',
    allowedSlots: [0],
    actions: ['equip', 'drop', 'throw'],
    color: 0x8B4513
  },

  // Training blade for the Skye practice green. PLACEHOLDER icon: the
  // Oryx short sword (its inventory texture is made from the item sheet
  // at runtime, see meleeBout.js ensureSwordIcon).
  wooden_sword: {
    id: 'wooden_sword',
    h: 2,
    defGa: 'an claíomh adhmaid',
    defEn: 'the wooden sword',
    spriteKey: 'item_wooden_sword',
    itemGid: TILES.SHORTSWORD,                // 2492
    type: 'weapon',
    subtype: 'sword',
    nameEn: 'Wooden sword',
    nameGa: 'Claíomh adhmaid',
    descEn: 'A practice blade of ash. It will not cut, but it will bruise.',
    descGa: 'Lann chleachtaidh fuinseoige. Ní ghearrfaidh sí, ach fágfaidh sí ball gorm.',
    stats: { attack: 1 },
    equipSlot: 'rightHand',
    allowedSlots: [0],
    actions: ['equip', 'drop'],
    color: 0xC8A060
  },

  arrows: {
    id: 'arrows',
    defGa: 'na saigheada',
    defEn: 'the arrows',
    spriteKey: 'item_arrows',
    itemGid: TILES.QUIVER_ARROWS_WHITE,      // 2444
    type: 'ammunition',
    subtype: 'arrow',
    nameEn: 'Arrows',
    nameGa: 'Saigheada',
    descEn: 'Behold the arrow of the Gael!\na harbinger of woe,\nWith a tip that gleams like the morning star,\nA shaft crafted by the hand of the skilled,\nIts fletching the feathers of the raven,\nDark as the storm-clouds gathering o\'er the plains,\nA draught of sorrow for the clans.',
    descGa: 'Féach ar tsaighead na nGael!\ntuar bás, brón.\na ceann mar réalt an maidin,\nó láimh cheardaí oilte a ghas,\na cleite de chleiteacha an fhithich,\ndorchadas scamaill stoirm na machairí intí,\ndeoch bhróin do na treabh í.',
    stackable: true,
    maxStack: 30,
    quantity: 30,
    allowedSlots: [],
    actions: ['drop', 'throw'],
    color: 0xA0522D
  },

  // dull wooden heads, for the faiche: they sting and score, they do not wound
  training_arrows: {
    id: 'training_arrows',
    defGa: 'na saigheada traenála',
    defEn: 'the training arrows',
    spriteKey: 'item_arrows',
    itemGid: TILES.QUIVER_ARROWS_WHITE,
    tint: 0xD9B779,
    type: 'ammunition',
    subtype: 'arrow',
    training: true,
    nameEn: 'Training Arrows',
    nameGa: 'Saigheada Traenála',
    descEn: 'Blunt wooden heads, for the practice field.',
    descGa: 'Ceann maol adhmaid, don fhaiche chleachtaidh.',
    stackable: true,
    maxStack: 30,
    quantity: 20,
    allowedSlots: [],
    actions: ['drop', 'throw'],
    color: 0xD9B779
  },

  healing_potion: {
    id: 'healing_potion',
    defGa: 'an deoch leighis',
    defEn: 'the healing potion',
    defGaPl: 'na deochanna leighis',
    defEnPl: 'the healing potions',
    spriteKey: 'item_healing_potion',
    itemGid: TILES.MEDIUM_RED_POTION,        // 2284
    type: 'consumable',
    subtype: 'potion',
    nameEn: 'Healing Potion',
    nameGa: 'Deoch Leighis',
    descEn: 'Drink ye of this potion, \nand let it flow as the river through the valley, \nbringing strength and peace! \nThe elixir restores vigor to limbs aching from the clash of swords.',
    descGa: 'Chaith síar an deoch laigheas seo!\nLig di sreabhadh ionat mar shruth na habhann trí ghleann na mbeo, \nag iompar neart agus síochána.',
    stats: { healAmount: 20 },
    stackable: true,
    maxStack: 10,
    quantity: 1,
    allowedSlots: [],
    actions: ['drink', 'drop', 'throw'],
    color: 0xFF0000
  },

  // from the well in the hall of the five streams: a salmon nudges one over to you where you stand on the step
  // (scenes/locations/cave/wellMirror.js). No more than three at a time; what they are for is still to come
  hazelnut: {
    id: 'hazelnut',
    defGa: 'an cnó coill',
    defEn: 'the hazelnut',
    defGaPl: 'na cnónna coill',
    defEnPl: 'the hazelnuts',
    art: 'hazelnut',                         // (no picture on the item sheet: itemArt.js draws one)
    type: 'consumable',
    subtype: 'nut',
    nameEn: 'Hazelnut',
    nameGa: 'Cnó Coill',
    descEn: 'A nut from the well. A salmon nudged it over to me.',
    descGa: 'Cnó ón tobar. Bradán a bhrúigh chugam é.',
    stackable: true,
    maxStack: 3,
    quantity: 1,
    allowedSlots: [],
    actions: ['eat', 'drop'],
    color: 0xB07A3A
  },

  // Fergus's old cloak, from its peg by his door: given the first time out (tighAmuigh.js). Worn outdoors and underground, off
  // in a place of hospitality; drawn on him by effects/brat.js. (The text is a draft.)
  brat: {
    id: 'brat',
    defGa: 'an brat',
    defEn: 'the cloak',
    art: 'brat',                             // (no picture on the item sheet: itemArt.js draws one)
    type: 'clothing',
    subtype: 'cloak',
    nameEn: 'Cloak',
    nameGa: 'Brat',
    descEn: "Fergus's old cloak. Undyed wool, fringed, with a hood.",
    descGa: 'Seanbhrat Fhearghais. Olann gan dath, le frainse agus cochall.',
    stats: {},
    equipSlot: 'cloak',
    allowedSlots: [26],
    actions: ['equip', 'drop'],
    color: 0x6E6455
  },

  currach: {
    id: 'currach',
    defGa: 'an curach',
    defEn: 'the currach',
    transient: true,          // only while afloat: boatSystem adds and removes it, and it is never saved
    spriteKey: 'boat',
    type: 'boat',
    nameGa: 'An Curach',
    nameEn: 'The Currach',
    descriptionGa: 'An curach a d\'iompair mé ó Albain. Adhmad agus seithe caorach. Tá sí creathánach ach seasmhach.',
    descriptionEn: 'The currach that carried me from Scotland. Wood and sheep hide. She trembles but holds.',
    stackable: false,
    quantity: 1,
    allowedSlots: [],
    actions: ['examine'],
    color: 0x8B4513
  }
};

// The garden's flowers, cut with the knife (effects/cutting.js) and picked up off the ground: one kind to a stack, for the
// jug on Fergus's table (ui/vase). Their pictures are the garden's own plants (itemArt.js 'blath:'). (The text is a draft.)
const FLOWER_ITEMS = [
  // [species, nameGa, defGa, nameEn]
  ['noinin',    'Nóinín mór',       'an nóinín mór',       'Ox-eye daisy'],
  ['buachalan', 'Buachalán buí',    'an buachalán buí',    'Ragwort'],
  ['crobhein',  'Crobh éin',        'an crobh éin',        "Bird's-foot trefoil"],
  ['mearacan',  'Méaracán gorm',    'an méaracán gorm',    'Harebell'],
  ['odhrach',   'Odhrach bhallach', 'an odhrach bhallach', "Devil's-bit scabious"],
  ['minscoth',  'Mínscoth',         'an mhínscoth',        'Knapweed'],
  ['lusmor',    'Lus mór',          'an lus mór',          'Foxglove'],
  ['iur',       'Craobh iúir',      'an chraobh iúir',     'Yew sprig'],           // (the back garden: under the yew, berries and all)
]
for (const [sp, nameGa, defGa, nameEn] of FLOWER_ITEMS) {
  ITEM_DEFS['blath_' + sp] = {
    id: 'blath_' + sp,
    defGa, defEn: 'the ' + nameEn.toLowerCase(),
    art: 'blath:' + sp,
    type: 'flower',
    subtype: sp,
    nameGa, nameEn,
    descEn: 'Cut in the garden.',
    descGa: 'Bainte sa ghairdín.',
    stackable: true,
    maxStack: 12,
    quantity: 1,
    allowedSlots: [],
    actions: ['drop'],
    color: 0xC8B070,
  }
}

export function createItem(itemId, quantity = null) {
  const def = ITEM_DEFS[itemId];
  if (!def) {
    console.error(`Item definition not found: ${itemId}`);
    return null;
  }
  const itemData = JSON.parse(JSON.stringify(def));
  if (quantity !== null) itemData.quantity = quantity;
  return new Item(itemData);
}

export function createStartingInventory() {
  return [
    createItem('simple_bow'),      // Slot 0 — rightHand
    null,                           // Slot 1 — leftHand
    createItem('leather_armor'),   // Slot 2 — armor
    null,                           // Slot 3
    null,                           // Slot 4
    createItem('healing_potion'),  // Slot 5
    createItem('arrows', 30),      // Slot 6
  ];
}

