// Laadt de grammatica-onderwerpen en hun zinnen.
// Een zin in grammar/<id>.json is: [zin met ___, hint (bv. het hele werkwoord), goede antwoord(en) gescheiden door /, regel]
const fs = require('fs');
const path = require('path');
const topics = require('./topics');

const MIN_ITEMS = 40;
const MAX_WORDS = 12;

function loadTopic(t) {
  const file = path.join(__dirname, t.id + '.json');
  const items = JSON.parse(fs.readFileSync(file, 'utf8')).items.map(([s, hint, answers, rule]) => ({
    s, hint, answers: answers.split('/').map((a) => a.trim()).filter(Boolean), rule,
  }));
  return { ...t, items };
}

// Geeft een lijst met problemen terug (leeg = alles goed).
function check(list) {
  const problems = [];
  const ids = new Set();
  for (const t of list) {
    const where = (i) => `${t.id}, zin ${i + 1}`;
    if (ids.has(t.id)) problems.push(`${t.id}: dubbel onderwerp`);
    ids.add(t.id);
    for (const k of ['id', 'name', 'group', 'level']) if (!t[k]) problems.push(`${t.id}: ${k} ontbreekt`);
    if (!Array.isArray(t.explainer) || t.explainer.length < 2 || t.explainer.length > 5) problems.push(`${t.id}: uitleg moet 2 tot 5 regels hebben`);
    if (t.items.length < MIN_ITEMS) problems.push(`${t.id}: maar ${t.items.length} zinnen (minstens ${MIN_ITEMS})`);
    const seen = new Set();
    t.items.forEach((it, i) => {
      if (typeof it.s !== 'string' || it.s.split('___').length !== 2) problems.push(`${where(i)}: precies één ___ nodig`);
      if (!it.hint && !t.noHint) problems.push(`${where(i)}: hint ontbreekt`);
      if (!it.answers.length) problems.push(`${where(i)}: antwoord ontbreekt`);
      if (!t.rules || !t.rules[it.rule]) problems.push(`${where(i)}: regel "${it.rule}" bestaat niet`);
      const max = t.answerWords || 1;
      for (const a of it.answers) if (!/^[\p{L}'-]+( [\p{L}'-]+)*$/u.test(a) || a.split(' ').length > max) problems.push(`${where(i)}: antwoord "${a}" mag maximaal ${max} woord(en) hebben`);
      const words = it.s.replace('___', it.answers[0] || '').split(/\s+/).length;
      if (words > MAX_WORDS) problems.push(`${where(i)}: zin te lang (${words} woorden, max. ${MAX_WORDS})`);
      if (/^___/.test(it.s) && it.answers.some((a) => a[0] !== a[0].toUpperCase())) problems.push(`${where(i)}: zin begint met ___, dus het antwoord begint met een hoofdletter`);
      if (seen.has(it.s)) problems.push(`${where(i)}: dubbele zin`);
      seen.add(it.s);
    });
  }
  return problems;
}

function load() {
  return topics.map(loadTopic);
}

module.exports = { load, check };
