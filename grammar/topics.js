// Grammatica-onderwerpen voor het spel "Grammatica".
// Elk onderwerp heeft een eigen bestand met zinnen: grammar/<id>.json
// De zinnen zijn automatisch gemaakt (met Claude) en gecontroleerd met: npm run check
//
// explainer: korte uitleg die de docent aan het begin vertelt (alleen op het docentscherm).
// rules: de regel die bij het antwoord hoort; elke zin verwijst naar een van deze sleutels.

module.exports = [
  {
    id: 'tegenwoordige-tijd',
    name: 'Tegenwoordige tijd (ik werk, hij werkt)',
    group: 'Werkwoorden',
    level: 'A1',
    explainer: [
      'Ik: alleen de stam. Ik werk.',
      'Jij, u, hij, zij, het: stam + t. Hij werkt.',
      'Wij, jullie, zij (meer mensen): het hele werkwoord. Wij werken.',
      'Let op: staat jij of je achter het werkwoord, dan geen t. Werk jij hier?',
    ],
    rules: {
      ik: 'Bij ik gebruik je alleen de stam: werken → ik werk.',
      hij: 'Bij jij, u, hij, zij en het komt er een t achter de stam: werken → hij werkt.',
      inv: 'Staat jij of je achter het werkwoord? Dan geen t: Werk jij hier?',
      u: 'Bij u komt er altijd een t achter de stam, ook in een vraag: Woont u hier?',
      mv: 'Bij wij, jullie en zij (meer mensen) gebruik je het hele werkwoord: wij werken.',
      lang: 'Hoor je een lange klank? Schrijf twee klinkers: lopen → ik loop, hij loopt.',
      kort: 'Twee dezelfde medeklinkers aan het eind? Schrijf er één: bellen → ik bel.',
      vz: 'Een v of z aan het eind van de stam wordt f of s: leven → ik leef, lezen → ik lees.',
      t: 'Eindigt de stam al op t? Dan komt er geen extra t bij: zitten → hij zit.',
      d: 'Eindigt de stam op d? Bij hij komt er toch een t achter: worden → het wordt.',
    },
  },
  {
    id: 'zijn-en-hebben',
    name: 'Zijn en hebben',
    group: 'Werkwoorden',
    level: 'A1',
    explainer: [
      'zijn: ik ben, jij/u bent, hij/zij/het is, wij/jullie/zij zijn.',
      'hebben: ik heb, jij hebt, u hebt of heeft, hij/zij/het heeft, wij/jullie/zij hebben.',
      'Zijn en hebben zijn onregelmatig: leer ze uit je hoofd.',
      'In een vraag met jij: Ben jij moe? Heb jij tijd? (geen t)',
    ],
    rules: {
      zijn: 'zijn: ik ben, jij/u bent, hij/zij/het is, wij/jullie/zij zijn.',
      hebben: 'hebben: ik heb, jij hebt, u hebt of heeft, hij/zij/het heeft, wij/jullie/zij hebben.',
      inv: 'Staat jij of je achter het werkwoord? Dan geen t: Ben jij moe? Heb je tijd?',
    },
  },
  {
    id: 'modale-werkwoorden',
    name: 'Modale werkwoorden (kunnen, moeten, willen, mogen)',
    group: 'Werkwoorden',
    level: 'A1',
    explainer: [
      'kunnen: ik kan, jij kunt (of kan), hij kan, wij kunnen.',
      'willen: ik wil, jij wilt (of wil), hij wil, wij willen.',
      'moeten: ik moet, hij moet, wij moeten. mogen: ik mag, hij mag, wij mogen.',
      'Het tweede werkwoord staat aan het eind, heel: Ik kan goed zwemmen.',
    ],
    rules: {
      kunnen: 'kunnen: ik kan, jij/u kunt (jij kan mag ook), hij/zij kan, wij/jullie/zij kunnen.',
      willen: 'willen: ik wil, jij/u wilt (jij wil mag ook), hij/zij wil, wij/jullie/zij willen.',
      moeten: 'moeten: ik moet, jij/u moet, hij/zij moet, wij/jullie/zij moeten.',
      mogen: 'mogen: ik mag, jij/u mag, hij/zij mag, wij/jullie/zij mogen.',
      vraag: 'In een vraag met jij of je: geen t. Kun je komen? Wil je dansen?',
    },
  },
  {
    id: 'gebiedende-wijs',
    name: 'Gebiedende wijs (Kom binnen!)',
    group: 'Werkwoorden',
    level: 'A1',
    explainer: [
      'Je zegt wat iemand moet doen: de stam van het werkwoord, zonder ik of jij.',
      'komen → Kom binnen! lopen → Loop niet zo hard! (lange klank: twee klinkers)',
      'zijn is anders: Wees stil!',
      'Werkwoord als opstaan: het eerste deel gaat naar achter. Sta op!',
    ],
    rules: {
      stam: 'De gebiedende wijs is de stam van het werkwoord, zonder ik of jij: komen → Kom!',
      lang: 'Hoor je een lange klank? Schrijf twee klinkers: lopen → Loop!',
      kort: 'Twee dezelfde medeklinkers aan het eind? Schrijf er één: bellen → Bel!',
      vz: 'Een v of z aan het eind wordt f of s: schrijven → Schrijf!, lezen → Lees!',
      zijn: 'zijn is anders: Wees stil!',
      scheid: 'Bij een werkwoord als opstaan staat het eerste deel achteraan: opstaan → Sta op!',
    },
  },
  {
    id: 'toekomst-met-gaan',
    name: 'Toekomst met gaan (ik ga koken)',
    group: 'Werkwoorden',
    level: 'A1',
    explainer: [
      'Over later praten: gaan + het hele werkwoord aan het eind.',
      'Ik ga morgen koken. Wij gaan zaterdag verhuizen.',
      'gaan: ik ga, jij/u gaat, hij/zij/het gaat, wij/jullie/zij gaan.',
      'In een vraag met jij: Ga jij morgen sporten? (geen t)',
    ],
    rules: {
      gaan: 'gaan: ik ga, jij/u gaat, hij/zij/het gaat, wij/jullie/zij gaan. Het andere werkwoord staat heel aan het eind.',
      vraag: 'Staat jij of je achter gaan? Dan geen t: Ga jij morgen sporten?',
    },
  },
];
