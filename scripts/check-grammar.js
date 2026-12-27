// Controleert alle grammaticazinnen. Start met: npm run check
const { load, check } = require('../grammar');
const articles = require('../grammar/articles');

let list, themes;
try {
  list = load();
  themes = articles.load();
} catch (e) {
  console.error('Een grammaticabestand kan niet gelezen worden: ' + e.message);
  process.exit(1);
}
const problems = [...check(list), ...articles.check(themes)];
for (const t of list) console.log(`${t.level} ${t.group} · ${t.name}: ${t.items.length} zinnen`);
for (const t of themes) console.log(`A1 De of het? · ${t.name}: ${t.words.length} woorden`);
if (problems.length) {
  console.error(`\n${problems.length} probleem/problemen gevonden:`);
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}
console.log('\nAlles in orde.');
