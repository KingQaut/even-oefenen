// Even Oefenen - kleine spelserver zonder afhankelijkheden.
// Start: node server.js   (poort via PORT, standaard 3000)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const grammar = require('./grammar');
const articles = require('./grammar/articles');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_PLAYERS = 30;
// Een open pagina vraagt elke seconde de stand op. Is een speler langer stil, dan mag
// dezelfde naam opnieuw meedoen (bv. op een andere telefoon of in een andere browser).
const AWAY_MS = 10 * 1000;
const MAX_HEADLINES = 40;

const rooms = new Map();

// Grammatica: onderwerpen en zinnen (zie grammar/). Fouten staan in het log; controleer met: npm run check
const GRAMMAR = grammar.load();
const ARTICLES = articles.load();
const grammarProblems = [...grammar.check(GRAMMAR), ...articles.check(ARTICLES)];
if (grammarProblems.length) console.error('Let op, problemen in de grammaticazinnen:\n - ' + grammarProblems.join('\n - '));
const GRAMMAR_BY_ID = new Map(GRAMMAR.map((t) => [t.id, t]));
const MIN_SENTENCES = 3;
const MAX_SENTENCES = 10;

// De of het?: iedereen speelt tegelijk en in eigen tempo, tot de tijd om is.
const RACE_SECONDS = [30, 60, 90];
const RACE_COUNTDOWN_MS = 4000;   // 3, 2, 1 op alle telefoons
const RACE_GRACE_MS = 2500;       // de laatste tikken mogen iets later binnenkomen
const RACE_DECK = 150;            // meer woorden dan iemand in 90 seconden haalt

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/docent': ['teacher.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/qrcode.js': ['qrcode.js', 'text/javascript; charset=utf-8'],
};

// Nieuwsbronnen (RSS). Aanpassen kan met de omgevingsvariabele NEWS_FEEDS:
// een JSON-object in dezelfde vorm, bv. {"eigen":{"label":"Mijn bron","url":"https://..."}}
let FEEDS = {
  jeugd: { label: 'NOS Jeugdjournaal (makkelijk)', url: 'https://feeds.nos.nl/jeugdjournaal' },
  algemeen: { label: 'NOS Nieuws', url: 'https://feeds.nos.nl/nosnieuwsalgemeen' },
  binnenland: { label: 'NOS Binnenland', url: 'https://feeds.nos.nl/nosnieuwsbinnenland' },
  buitenland: { label: 'NOS Buitenland', url: 'https://feeds.nos.nl/nosnieuwsbuitenland' },
  sport: { label: 'NOS Sport', url: 'https://feeds.nos.nl/nossportalgemeen' },
  cultuur: { label: 'NOS Cultuur en media', url: 'https://feeds.nos.nl/nosnieuwscultuurenmedia' },
  tech: { label: 'NOS Tech', url: 'https://feeds.nos.nl/nosnieuwstech' },
};
if (process.env.NEWS_FEEDS) {
  try { FEEDS = JSON.parse(process.env.NEWS_FEEDS); } catch { console.error('NEWS_FEEDS is geen geldige JSON; standaardbronnen gebruikt.'); }
}
const NEWS_CACHE_MS = 10 * 60 * 1000;
const newsCache = new Map(); // key -> {at, items}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}
function tagText(block, tag) {
  const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!m) return '';
  const raw = m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  // Twee keer decoderen vangt dubbel gecodeerde feeds op; daarna eventuele HTML weghalen.
  return decode(decode(raw).replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}
function parseFeed(xml) {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  const seen = new Set();
  const items = [];
  for (const b of blocks) {
    const title = tagText(b, 'title').slice(0, 200);
    if (!title || seen.has(title)) continue;
    seen.add(title);
    let link = tagText(b, 'link');
    if (!link) link = decode((b.match(/<link[^>]*\shref=["']([^"']+)["']/i) || [])[1] || '');
    items.push({ title, link: /^https?:\/\//i.test(link) ? link : '' });
    if (items.length >= 40) break;
  }
  return items;
}
async function getNews(key) {
  const hit = newsCache.get(key);
  if (hit && Date.now() - hit.at < NEWS_CACHE_MS) return hit.items;
  const r = await fetch(FEEDS[key].url, {
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'classroom-headline-game/1.0', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const items = parseFeed((await r.text()).slice(0, 2000000));
  if (!items.length) throw new Error('geen koppen gevonden');
  newsCache.set(key, { at: Date.now(), items });
  return items;
}

const EDGE =/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u;
// Telefoons typen vaak een krul-apostrof (foto’s); die telt als een gewone apostrof (foto's).
const norm = (s) => String(s).replace(/[‘’ʼ`´]/g, "'").trim().toLowerCase().match(EDGE)[2];

function newCode() {
  const abc = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += abc[crypto.randomInt(abc.length)];
    if (!rooms.has(c)) return c;
  }
}

function buildHeadline(h) {
  if (!h || typeof h.text !== 'string') return null;
  const words = h.text.trim().slice(0, 200).split(/\s+/).filter(Boolean);
  const i = Number(h.hidden);
  if (!Number.isInteger(i) || i < 0 || i >= words.length) return null;
  const [, pre, core, post] = words[i].match(EDGE);
  if (!core) return null;
  const rest = words.slice(i + 1).join(' ');
  return {
    before: (i > 0 ? words.slice(0, i).join(' ') + ' ' : '') + pre,
    word: core,
    after: post + (rest ? ' ' + rest : ''),
    plain: h.plain === true,
    link: typeof h.link === 'string' && /^https?:\/\//i.test(h.link) ? h.link.slice(0, 500) : '',
  };
}

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// De woorden van een speler, elk in een eigen volgorde. Wie laat binnenkomt, krijgt ze alsnog.
function raceOf(room, p) {
  if (!p.race || p.race.id !== room.race.id) {
    const deck = [];
    while (deck.length < RACE_DECK) {
      const next = shuffle(room.race.words);
      if (deck.length && next[0] === deck[deck.length - 1]) next.reverse();
      deck.push(...next);
    }
    p.race = { id: room.race.id, deck: deck.slice(0, RACE_DECK), taps: '' };  // taps: 'd' of 'h' per woord
  }
  return p.race;
}

function raceScore({ deck, taps }) {
  const wrong = new Map();
  let right = 0;
  [...taps].forEach((t, i) => {
    if (deck[i][1][0] === t) right++;
    else wrong.set(deck[i][0], deck[i][1]);
  });
  return { right, total: taps.length, wrong: [...wrong].map(([word, article]) => ({ word, article })) };
}

function raceView(room, pid) {
  const now = Date.now();
  const r = { id: room.race.id, name: room.topic.name, startsIn: Math.max(0, room.race.startsAt - now), left: Math.max(0, room.race.endsAt - now), seconds: room.race.seconds };
  if (pid) {
    const mine = raceOf(room, room.players.get(pid));
    if (room.phase === 'race') return { ...r, deck: mine.deck, taps: mine.taps };
    return { ...r, score: raceScore(mine) };
  }
  if (room.phase === 'race') return r;
  // Uitslag voor de docent: alleen de top 3 met naam, en de moeilijkste woorden van de klas.
  const scores = [];
  const words = new Map();
  for (const p of room.players.values()) {
    const mine = raceOf(room, p);
    const s = raceScore(mine);
    if (s.total) scores.push({ name: p.name, right: s.right, total: s.total });
    [...mine.taps].forEach((t, i) => {
      const [word, article] = mine.deck[i];
      const w = words.get(word) || { word, article, wrong: 0, total: 0 };
      w.total++;
      if (article[0] !== t) w.wrong++;
      words.set(word, w);
    });
  }
  scores.sort((a, b) => b.right - a.right || a.total - b.total);
  return {
    ...r,
    top: scores.filter((s) => s.right).slice(0, 3),
    right: scores.reduce((n, s) => n + s.right, 0),
    total: scores.reduce((n, s) => n + s.total, 0),
    hard: [...words.values()].filter((w) => w.wrong).sort((a, b) => b.wrong - a.wrong || b.wrong / b.total - a.wrong / a.total).slice(0, 8),
  };
}

// Een grammaticaronde: willekeurige zinnen uit het gekozen onderwerp.
function buildGrammar(topicId, count) {
  const t = GRAMMAR_BY_ID.get(String(topicId));
  if (!t) return null;
  const n = Math.min(MAX_SENTENCES, Math.max(MIN_SENTENCES, Number(count) || 5));
  return shuffle(t.items).slice(0, n).map((it) => {
    const [before, after] = it.s.split('___');
    return {
      before, after, word: it.answers[0], accept: it.answers.map(norm),
      hint: it.hint, prompt: (t.prompt || 'Vul de goede vorm van "{hint}" in').replace('{hint}', it.hint), rule: t.rules[it.rule] || '', plain: true, link: '',
    };
  });
}

// Is dit antwoord goed? Bij grammatica kunnen meer antwoorden goed zijn (bv. kunt/kan).
const isRight = (h, key) => (h.accept ? h.accept.includes(key) : key === norm(h.word));

function groupsFor(room) {
  const h = room.headlines[room.idx];
  const map = new Map();
  for (const [pid, ans] of room.answers) {
    const p = room.players.get(pid);
    if (!p) continue;
    const key = norm(ans);
    if (!map.has(key)) {
      const right = isRight(h, key);
      map.set(key, { key, text: key === norm(h.word) ? h.word : ans, names: [], correct: right, ok: room.approved.has(key) });
    }
    map.get(key).names.push(p.name);
  }
  return [...map.values()].sort((a, b) => b.correct - a.correct || b.names.length - a.names.length);
}

function view(room, pid) {
  const s = {
    code: room.code,
    phase: room.phase,
    players: [...room.players].map(([id, p]) => ({ name: p.name, answered: room.answers.has(id) })),
    idx: room.idx,
    total: room.headlines.length,
    game: room.game,
  };
  // De uitleg bij het onderwerp is alleen voor de docent.
  if (!pid && room.topic) s.topic = { name: room.topic.name, level: room.topic.level, explainer: room.topic.explainer };
  if (room.phase === 'race' || room.phase === 'score') {
    s.race = raceView(room, pid);
    if (!pid) s.players = [...room.players.values()].map((p) => ({ name: p.name, count: raceOf(room, p).taps.length }));
  }
  const h = room.headlines[room.idx];
  if (h && (room.phase === 'answer' || room.phase === 'reveal')) {
    s.headline = { before: h.before, after: h.after, plain: h.plain };
    if (h.hint) s.headline.hint = h.hint;
    if (h.prompt) s.headline.prompt = h.prompt;
    if (room.phase === 'reveal') {
      s.headline.word = h.word;
      s.headline.link = h.link;
      if (h.rule) s.headline.rule = h.rule;
      // Bij grammatica ziet alleen de docent alle antwoorden; een student ziet alleen zijn eigen antwoord.
      if (!pid || room.game !== 'grammar') s.groups = groupsFor(room);
    }
  }
  if (pid) {
    const answer = room.answers.get(pid) || '';
    s.me = { name: room.players.get(pid).name, answer };
    if (room.phase === 'reveal') {
      const key = norm(answer);
      s.me.result = !answer ? 'none' : isRight(h, key) ? 'correct' : room.approved.has(key) ? 'ok' : 'other';
    }
  }
  return s;
}

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve) => {
    let buf = '';
    req.on('data', (c) => {
      buf += c;
      if (buf.length > 50000) req.destroy();
    });
    req.on('end', () => {
      try { resolve(JSON.parse(buf || '{}') || {}); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

function hostAction(room, b) {
  switch (b.action) {
    case 'start': {
      let list;
      if (b.game === 'articles') {
        const t = ARTICLES.find((x) => x.id === b.topic);
        if (!t) return 'Kies eerst een thema.';
        const seconds = RACE_SECONDS.includes(Number(b.seconds)) ? Number(b.seconds) : 60;
        const startsAt = Date.now() + RACE_COUNTDOWN_MS;
        room.game = 'articles';
        room.topic = { name: t.name, level: 'A1', explainer: articles.EXPLAINER };
        room.race = { id: crypto.randomBytes(4).toString('hex'), words: t.words, seconds, startsAt, endsAt: startsAt + seconds * 1000 };
        room.headlines = [];
        room.idx = 0;
        room.answers = new Map();
        room.approved = new Set();
        room.phase = 'race';
        return null;
      }
      if (b.game === 'grammar') {
        list = buildGrammar(b.topic, b.count);
        if (!list || !list.length) return 'Kies eerst een onderwerp.';
        room.game = 'grammar';
        room.topic = GRAMMAR_BY_ID.get(String(b.topic));
      } else {
        if (!Array.isArray(b.headlines)) return 'Geen koppen.';
        list = b.headlines.slice(0, MAX_HEADLINES).map(buildHeadline).filter(Boolean);
        if (!list.length) return 'Geen geldige koppen.';
        room.game = 'kop';
        room.topic = null;
      }
      room.headlines = list;
      room.idx = 0;
      room.answers = new Map();
      room.approved = new Set();
      room.phase = 'answer';
      return null;
    }
    case 'reveal':
      if (room.phase === 'answer') room.phase = 'reveal';
      return null;
    case 'mark': {
      if (room.phase !== 'reveal') return null;
      const key = norm(b.key || '');
      if (!key || isRight(room.headlines[room.idx], key)) return null;
      if (room.approved.has(key)) room.approved.delete(key); else room.approved.add(key);
      return null;
    }
    case 'next':
      if (room.phase !== 'reveal') return null;
      room.answers = new Map();
      room.approved = new Set();
      if (room.idx + 1 < room.headlines.length) { room.idx++; room.phase = 'answer'; }
      else room.phase = 'end';
      return null;
    case 'finish':  // De of het?: eerder stoppen en de uitslag tonen
      if (room.phase === 'race') { room.race.endsAt = Date.now(); room.phase = 'score'; }
      return null;
    case 'lobby':
      room.phase = 'lobby';
      room.game = null;
      room.topic = null;
      room.headlines = [];
      room.idx = 0;
      room.answers = new Map();
      room.approved = new Set();
      return null;
    case 'remove': {
      for (const [id, p] of room.players) {
        if (p.name === b.name) { room.players.delete(id); room.answers.delete(id); }
      }
      return null;
    }
    default:
      return 'Onbekende actie.';
  }
}

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // api, room, CODE, action
  if (parts[1] === 'news' && req.method === 'GET') {
    const key = url.searchParams.get('feed');
    if (!key) return send(res, 200, { feeds: Object.entries(FEEDS).map(([k, f]) => ({ key: k, label: f.label })) });
    if (!Object.hasOwn(FEEDS, key)) return send(res, 404, { error: 'Onbekende bron.' });
    try {
      return send(res, 200, { label: FEEDS[key].label, items: await getNews(key) });
    } catch (e) {
      return send(res, 502, { error: `Deze bron geeft nu geen nieuws (${e.message}). Probeer een andere bron.` });
    }
  }
  if (parts[1] === 'grammar' && req.method === 'GET') {
    return send(res, 200, {
      topics: GRAMMAR.map((t) => ({ id: t.id, name: t.name, group: t.group, level: t.level, explainer: t.explainer, count: t.items.length })),
      min: MIN_SENTENCES, max: MAX_SENTENCES,
    });
  }
  if (parts[1] === 'articles' && req.method === 'GET') {
    return send(res, 200, {
      themes: ARTICLES.map((t) => ({ id: t.id, name: t.name, count: t.words.length })),
      seconds: RACE_SECONDS, explainer: articles.EXPLAINER,
    });
  }
  if (parts[1] !== 'room') return send(res, 404, { error: 'Niet gevonden.' });

  if (parts.length === 2 && req.method === 'POST') {
    const room = {
      code: newCode(), hostKey: crypto.randomBytes(16).toString('hex'), touched: Date.now(),
      phase: 'lobby', players: new Map(), headlines: [], idx: 0, answers: new Map(), approved: new Set(),
      game: null, topic: null, race: null,
    };
    rooms.set(room.code, room);
    return send(res, 200, { code: room.code, hostKey: room.hostKey });
  }

  const room = rooms.get(String(parts[2] || '').toUpperCase());
  if (!room) return send(res, 404, { error: 'Deze code bestaat niet.' });
  room.touched = Date.now();
  if (room.phase === 'race' && Date.now() >= room.race.endsAt) room.phase = 'score';
  const action = parts[3];

  if (action === 'state' && req.method === 'GET') {
    const host = url.searchParams.get('host');
    const pid = url.searchParams.get('pid');
    if (host) {
      if (host !== room.hostKey) return send(res, 403, { error: 'Geen toegang.' });
      return send(res, 200, view(room, null));
    }
    if (!pid || !room.players.has(pid)) return send(res, 404, { error: 'Speler niet gevonden.' });
    room.players.get(pid).seen = Date.now();
    return send(res, 200, view(room, pid));
  }

  if (req.method !== 'POST') return send(res, 405, { error: 'Niet toegestaan.' });
  const b = await readBody(req);

  if (action === 'join') {
    const name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 20);
    if (!name) return send(res, 400, { error: 'Typ je naam.' });
    const pid = crypto.randomBytes(12).toString('hex');
    for (const [oldPid, p] of room.players) {
      if (p.name.toLowerCase() !== name.toLowerCase()) continue;
      if (Date.now() - p.seen < AWAY_MS) {
        return send(res, 400, { error: 'Deze naam is al gekozen. Kies een andere naam. Ben jij dit? Sluit de oude pagina, wacht 10 seconden en probeer het opnieuw.' });
      }
      // Dezelfde student komt terug: neem de plaats en het antwoord over.
      room.players.delete(oldPid);
      room.players.set(pid, { ...p, seen: Date.now() });
      if (room.answers.has(oldPid)) {
        room.answers.set(pid, room.answers.get(oldPid));
        room.answers.delete(oldPid);
      }
      return send(res, 200, { pid });
    }
    if (room.players.size >= MAX_PLAYERS) return send(res, 400, { error: 'De klas is vol.' });
    room.players.set(pid, { name, seen: Date.now() });
    return send(res, 200, { pid });
  }

  if (action === 'answer') {
    if (!room.players.has(b.pid)) return send(res, 404, { error: 'Speler niet gevonden.' });
    if (room.phase !== 'answer') return send(res, 400, { error: 'Je kunt nu niet antwoorden.' });
    const ans = String(b.answer || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!norm(ans)) return send(res, 400, { error: 'Typ een woord.' });
    room.answers.set(b.pid, ans);
    return send(res, 200, { ok: true });
  }

  // De telefoon stuurt steeds de hele rij tikken; zo gaat er bij slechte verbinding niets verloren.
  if (action === 'taps') {
    const p = room.players.get(b.pid);
    if (!p) return send(res, 404, { error: 'Speler niet gevonden.' });
    const now = Date.now();
    if (!['race', 'score'].includes(room.phase) || b.race !== room.race.id || now < room.race.startsAt || now > room.race.endsAt + RACE_GRACE_MS) {
      return send(res, 400, { error: 'De tijd is om.' });
    }
    const mine = raceOf(room, p);
    const taps = String(b.taps || '');
    if (/^[dh]+$/.test(taps) && taps.length <= mine.deck.length && taps.startsWith(mine.taps)) mine.taps = taps;
    return send(res, 200, { ok: true });
  }

  if (action === 'host') {
    if (b.hostKey !== room.hostKey) return send(res, 403, { error: 'Geen toegang.' });
    const err = hostAction(room, b);
    if (err) return send(res, 400, { error: err });
    return send(res, 200, view(room, null));
  }

  send(res, 404, { error: 'Niet gevonden.' });
}

http.createServer((req, res) => {
  let url;
  // Een ongeldig adres (bv. "//") mag de server niet laten stoppen.
  try { url = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end('Ongeldig adres'); }
  if (url.pathname.startsWith('/api/')) {
    return api(req, res, url).catch(() => send(res, 500, { error: 'Er ging iets mis.' }));
  }
  const f = STATIC[url.pathname];
  if (!f) { res.writeHead(404); return res.end('Niet gevonden'); }
  fs.readFile(path.join(PUBLIC, f[0]), (err, data) => {
    if (err) { res.writeHead(500); return res.end('Fout'); }
    res.writeHead(200, { 'Content-Type': f[1], 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(PORT, () => console.log(`Even Oefenen draait op http://localhost:${PORT}  (docent: /docent)`));

setInterval(() => {
  const now = Date.now();
  for (const [c, r] of rooms) if (now - r.touched > ROOM_TTL_MS) rooms.delete(c);
}, 10 * 60 * 1000).unref();
