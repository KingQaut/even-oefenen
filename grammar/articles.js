// De of het?: laadt de woorden per thema uit de-het.json.
// Neem geen woorden op die allebei kunnen hebben (bv. de/het matras).
const fs = require('fs');
const path = require('path');

const MIN_PER_ARTICLE = 10;
const EXPLAINER = [
  'Kleine woorden met -je zijn altijd het: het meisje, het kopje.',
  'Meervoud is altijd de: het huis, de huizen.',
  'Mensen zijn meestal de: de man, de docent. Maar: het kind.',
  'Voor andere woorden is er vaak geen regel. Leer het woord samen met de of het.',
];

// Elk thema heeft words: [[woord, 'de' of 'het'], ...]. Het eerste thema bevat alle woorden.
function load() {
  const { themes } = JSON.parse(fs.readFileSync(path.join(__dirname, 'de-het.json'), 'utf8'));
  const list = themes.map((t) => ({
    id: t.id, name: t.name,
    words: [...t.de.map((w) => [w, 'de']), ...t.het.map((w) => [w, 'het'])],
  }));
  return [{ id: 'alles', name: 'Alles door elkaar', words: list.flatMap((t) => t.words) }, ...list];
}

function check(list) {
  const problems = [];
  const seen = new Set();
  for (const [w] of list[0].words) {
    if (!/^\p{Ll}[\p{Ll}'-]*$/u.test(w)) problems.push(`de of het: "${w}" moet één woord met kleine letters zijn`);
    if (seen.has(w)) problems.push(`de of het: "${w}" staat er dubbel in`);
    seen.add(w);
  }
  for (const t of list) {
    for (const art of ['de', 'het']) {
      const n = t.words.filter(([, a]) => a === art).length;
      if (n < MIN_PER_ARTICLE) problems.push(`de of het, ${t.name}: maar ${n} ${art}-woorden (minstens ${MIN_PER_ARTICLE})`);
    }
  }
  return problems;
}

module.exports = { load, check, EXPLAINER };
