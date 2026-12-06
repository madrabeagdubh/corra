// tighFhearghais.js
// Location: public/data/skye/tighFhearghais.js
//
// Fergus's cabin (js/game/scenes/locations/skye/tighFhearghais.js, tighPlay.js). Two conversations, both his, both
// read at the player's own pace, with the room's own doings (the brooch is thrown, he draws the curtain) between:
//   0  at the window, as he draws the curtain: "thou hast slept the better part of two days"
//   1  the rescue, played first, in the dark (tighFhearghais.js _dream): the drowning, "I am Fergus",
//      "the mark of a student of Dún Scáthach" (the brooch is thrown), the path of the blade
//
// The dialogues arrays are generated from
//   tools/dialogue/drafts/tighFhearghais.dlg         (encounter 0)
//   tools/dialogue/drafts/tighFhearghaisRescue.dlg   (encounter 1)
//   tools/dialogue/drafts/tighFhearghaisRecovery.dlg (encounter 2: the recovery -- the dark, the stews)
// Do not hand-edit them: edit the drafts and recompile, e.g.
//   node tools/dialogue/compile.mjs tools/dialogue/drafts/tighFhearghais.dlg
// Keep `dialogues` the last field of each speaker.
//
// ── NOTES (set by the dialogue, watched by the scene) ──────────────────────
//   tigh_brooch    -- he throws the brooch

export const tighFhearghaisContent = {
  objects: [],
  npcs:    [],
  fixedEncounters: [
    {
      id: 'fearghas',
      x: 0, y: 0, radius: 1,
      visual:   { gid: 9203, flat: false },
      portrait: '/assets/npcs/othran.png',
      dialogues: [

        // ── node 0 — the light ────────────────────────────────────
        {
          ga: 'Chodail tú dhá lá nach mór.',
          en: 'Thou hast slept the better part of two days,',
        },

      ],
    },
    {
      id: 'fearghas_rescue',
      x: 0, y: 0, radius: 1,
      visual:   { gid: 9203, flat: false },
      portrait: '/assets/npcs/othran.png',
      dialogues: [

        // ── node 0 — in the dark ──────────────────────────────────
        {
          exchange: [
            {
              say: 'Ag bá!\nTá mé i ngreim ag an uisce dubh,\nlíonann sé mo scornach.',
              sayEn: 'Drowning!\nI am in the grip of black water,\nIt fills my throat.',
              replyGa: 'Bí socair.',
              replyEn: 'Lie still.',
            },
          ],
        },

        // ── node 1 — half-woken ───────────────────────────────────
        {
          exchange: [
            {
              say: 'Bhí mé ag bá.\nBhí mé báite gan amhras.',
              sayEn: 'I was drowning.\nI drowned! I know it.',
              replyGa: 'Ní raibh ann ach tromluí.\nTá tú slán.',
              replyEn: 'It was just a nightmare.\nYou are safe.',
            },
          ],
        },

        // ── node 2 — where is this place ──────────────────────────
        {
          exchange: [
            {
              say: 'Cé tú féin?',
              sayEn: 'Who are you?',
              replyGa: 'Fearghas is ainm dom\nMo aoi thú',
              replyEn: 'Fergus is my name\nYou are my guest',
            },
          ],
        },

        // ── node 3 — the mark ─────────────────────────────────────
        {
          exchange: [
            {
              replyGa: 'Tá do chuid éadaigh sa chófra ag bun do leapa\nChaitheann daltaí dealg an Cheo',
              replyEn: 'Thy clothes are in the chest at the foot of thy bed\nStudents wear the brooch of Skye',
            },
          ],
        },

        // ── node 4 — the chest, and the path of the blade ─────────
        {
          exchange: [
            {
              replyGa: 'Duitse an ceann seo',
              replyEn: 'This one is for you',
            },
            {
              say: 'Ach níor thugas eallach\nná tiarnas breá airgid',
              sayEn: 'But I brought no cattle\nnor fine tribute of silver',
              replyGa: 'Is cuma\ncois trá\nleathbáite\nan fharraige fós ag sileadh uait\nDeanadh do chás\nCuirfidh mé ar bhóthar an chlaímh thú',
              replyEn: 'Doesn\'t matter\nupon the shore\nhalf-drowned\nthe sea still running from thee\nThy case was made\nI will set thee on the path of the blade',
            },
          ],
        },

        // ── node 5 — at the door ──────────────────────────────────
        {
          exchange: [
            {
              replyGa: 'Sin a mheallann Taoisigh Ghaelacha go Ceo.',
              replyEn: 'That\'s what lures you chiefs to Skye.',
            },
          ],
        },

      ],
    },
    {
      id: 'fearghas_recovery',
      x: 0, y: 0, radius: 1,
      visual:   { gid: 9203, flat: false },
      portrait: '/assets/npcs/othran.png',
      dialogues: [

        // ── node 0 — in the dark ──────────────────────────────────
        {
          exchange: [
            {
              say: 'Ag bá!\nTá mé i ngreim ag an uisce dubh,\nlíonann sé mo scornach.',
              sayEn: 'Drowning!\nI am in the grip of black water,\nIt fills my throat.',
              replyGa: 'Bí socair.',
              replyEn: 'Lie still.',
            },
          ],
        },

        // ── node 1 — the first spoonful: the drowning ─────────────
        {
          exchange: [
            {
              say: 'Bhí mé ag bá.',
              sayEn: 'I was drowning.',
              replyGa: 'Ní raibh ann ach tromluí.\nTá tú slán.\nOscail do bhéal.',
              replyEn: 'It was just a nightmare.\nYou are safe.\nOpen up.',
            },
          ],
        },

        // ── node 2 — after it ─────────────────────────────────────
        {
          exchange: [
            {
              replyGa: 'Go mall.\nNí rithfidh sé uait.',
              replyEn: 'Slowly.\nIt won\'t run away.',
            },
          ],
        },

        // ── node 3 — the second spoonful: who he is ───────────────
        {
          exchange: [
            {
              say: 'Cé tú féin?',
              sayEn: 'Who are you?',
              replyGa: 'Fearghas is ainm dom.\nMo aoi thú.\nCeann eile.',
              replyEn: 'Fergus is my name.\nYou are my guest.\nAnother.',
            },
          ],
        },

        // ── node 4 — after it ─────────────────────────────────────
        {
          exchange: [
            {
              replyGa: 'Sin é. Sin iad na neantóga.\nMairfidh tú.',
              replyEn: 'There. That\'s the nettles.\nYou\'ll live.',
            },
          ],
        },

        // ── node 5 — the third spoonful: why he came (Fergus has already guessed) 
        {
          exchange: [
            {
              say: 'Tháinig mé go Ceo chun an claíomh a fhoghlaim...\nó Scáthach.',
              sayEn: 'I came to Skye to learn the sword...\nfrom Scáthach.',
              replyGa: 'Sin a mheallann Taoisigh Ghaelacha go Ceo.\nCeann eile.',
              replyEn: 'That\'s what lures you chiefs to Skye.\nOne more.',
            },
          ],
        },

        // ── node 6 — after it ─────────────────────────────────────
        {
          exchange: [
            {
              replyGa: 'Maith thú.\nNíl smior ann. Maith dom é.',
              replyEn: 'Good.\nThere\'s no marrow in it. You\'ll forgive me.',
            },
          ],
        },

        // ── node 7 — the end of it ────────────────────────────────
        {
          exchange: [
            {
              replyGa: 'Codail anois.',
              replyEn: 'Sleep now.',
            },
          ],
        },

        // ── node 8 — the second stew: the bowl on the table ───────
        {
          exchange: [
            {
              replyGa: 'Tá do chuid ar an mbord.\nAn bhfuil tú láidir go leor lena fháil tú féin?\nIth é, agus ar ais sa leaba leat.',
              replyEn: 'Your bowl is on the table.\nAre you well enough to fetch it yourself?\nEat it, and back to bed with you.',
            },
          ],
        },

        // ── node 9 — back in bed in time ──────────────────────────
        {
          exchange: [
            {
              replyGa: 'Maith thú.\nCodail anois.',
              replyEn: 'Good.\nSleep now.',
            },
          ],
        },

        // ── node 10 — fainted on the way ──────────────────────────
        {
          exchange: [
            {
              replyGa: 'Ní fós, mar sin.\nFanfaidh sé leat.',
              replyEn: 'Not yet, then.\nIt will wait for you.',
            },
          ],
        },

        // ── node 11 — ate it, then fainted on the way back ────────
        {
          exchange: [
            {
              replyGa: 'D\'ith tú é, ar a laghad.\nCodail anois.',
              replyEn: 'You ate it, at least.\nSleep now.',
            },
          ],
        },

        // ── node 12 — the third morning: he is well, he came to train 
        {
          exchange: [
            {
              say: 'Tá mé go maith anois.',
              sayEn: 'I am well now.',
              replyGa: 'Is ar éigean is féidir leat seasamh.',
              replyEn: 'You can barely stand.',
            },
            {
              say: 'Tháinig mé anseo chun traenáil. Chun an claíomh a fhoghlaim.',
              sayEn: 'I came here to train. To learn the sword.',
              replyGa: 'Tá a fhios agam cad chuige ar tháinig tú.\nNí mhúinim éinne anois.',
              replyEn: 'I know why you came.\nI teach no one now.',
            },
            {
              say: 'Rachaidh mé suas go dún Scáthach, mar sin.',
              sayEn: 'Then I\'ll go up to Scáthach\'s fort.',
              replyGa: 'Ní bhainfeá an geata amach.\nTá an vása folamh. Tá an gairdín lán.\nSin í mo scian. Tabhair chugam bláthanna.\nAgus bí ar ais sula dtitfidh tú.',
              replyEn: 'You\'d not reach the gate.\nThe vase is empty. The garden is full.\nThere\'s my knife. Bring me flowers.\nAnd be back before you fall.',
            },
          ],
        },

        // ── node 13 — he takes the knife ──────────────────────────
        {
          exchange: [
            {
              replyGa: 'Seachain an faobhar.\nGearr íseal iad.',
              replyEn: 'Mind the edge.\nCut them low.',
            },
          ],
        },

        // ── node 14 — the garden trip: he fainted out there; he wakes in bed 
        {
          exchange: [
            {
              replyGa: 'Thit tú i measc na mbláthanna.\nTá do bhláthanna ar an mbord.\nLig do scíth tamall. Ansin bain triail eile as.',
              replyEn: 'You went down among the flowers.\nYour flowers are on the table.\nRest a while. Then go again.',
            },
          ],
        },

        // ── node 15 — the garden trip: back in time, with flowers: into the vase 
        {
          exchange: [
            {
              replyGa: 'Tá tú ar ais.\nFág sa vása iad, agus taispeánfaidh mé rud éigin duit.',
              replyEn: 'You\'re back.\nPut them in the vase, and I\'ll show you something.',
            },
          ],
        },

        // ── node 16 — the garden trip: back, with none ────────────
        {
          exchange: [
            {
              replyGa: 'Gan bláth ar bith?\nTá an gairdín ann fós.',
              replyEn: 'No flowers?\nThe garden\'s still there.',
            },
          ],
        },

        // ── node 17 — the vase read: to bed ───────────────────────
        {
          exchange: [
            {
              replyGa: 'Is leor sin. Isteach sa leaba leat.',
              replyEn: 'Enough of that. To bed with you.',
            },
          ],
        },

        // ── node 18 — the vase closed before the candle was out ───
        {
          exchange: [
            {
              replyGa: 'Ní fós? Fanfaidh sé.',
              replyEn: 'Not yet? It will keep.',
            },
          ],
        },

        // ── node 19 — the morning after the vase: he asks to begin 
        {
          exchange: [
            {
              say: 'Tá mé níos láidre inniu. Lig dom tosú.',
              sayEn: 'I\'m stronger today. Let me begin.',
              replyGa: 'Níos láidre ná inné. Ní láidir.',
              replyEn: 'Stronger than yesterday. Not strong.',
            },
          ],
        },

        // ── node 20 — one more day? (his choice) ──────────────────
        {
          hold: true,
          ga: 'Tabhair lá eile dó.',
          en: 'Give it one more day.',
          options: [
            {
              note: 'rec_insist',
              last: true,
              ga: 'Tá mé réidh anois.',
              en: 'I\'m ready now.',
              say: 'Tháinig mé anseo chun traenáil, ní chun luí sa leaba.',
              sayEn: 'I came here to train, not to lie in bed.',
              replyGa: 'Ceanndána. Is rud é sin, is dócha.',
              replyEn: 'Stubborn. That\'s something, I suppose.',
            },
            {
              note: 'rec_patient',
              last: true,
              ga: 'Beidh foighne agam.',
              en: 'I\'ll be patient.',
              say: 'Lá amháin eile, mar sin.',
              sayEn: 'One more day, then.',
              replyGa: 'Go maith. Déan rud éigin fónta, mar sin.\nTá an gairdín cúil imithe fiáin. Gearr cosán chuig an iúr dom.\nAgus comhair do bhuillí agus tú ag gearradh. Coinníonn sé an anáil socair.',
              replyEn: 'Good. Then make yourself useful.\nThe back garden has gone wild. Cut me a path to the yew.\nAnd count your strokes as you go. It steadies the breath.',
            },
          ],
        },

        // ── node 21 — the back garden: in at the door with a yew sprig 
        {
          exchange: [
            {
              replyGa: 'Chuaigh tú chomh fada leis an iúr.\nCuir sa vása é leis an gcuid eile. Feicfimid cad a deir sé.',
              replyEn: 'You went as far as the yew.\nPut it in the vase with the rest. We\'ll see what it says.',
            },
          ],
        },

        // ── node 22 — the back garden: in at the door with nothing 
        {
          exchange: [
            {
              replyGa: 'Faic? Tá sé ar fad amuigh ansin fós.',
              replyEn: 'Nothing? It\'s all still out there.',
            },
          ],
        },

        // ── node 23 — the back garden: in at the door with flowers, no yew 
        {
          exchange: [
            {
              replyGa: 'Tá an vása folamh. Líon é.',
              replyEn: 'The vase is empty. Fill it.',
            },
          ],
        },

      ],
    },
  ],
}
