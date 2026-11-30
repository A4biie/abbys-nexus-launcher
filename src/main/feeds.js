'use strict';
// Haberler ve arkadaşlar: config'teki JSON URL'den, yoksa ya da ulaşılamazsa repo içindeki örnek dosyadan.
const fs = require('fs');
const path = require('path');

const DATA = path.join(__dirname, '..', '..', 'data');

function sample(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8'));
}

const s = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const httpUrl = v => (typeof v === 'string' && /^https?:\/\//i.test(v) ? v : '');

function normalizeNews(arr) {
  if (!Array.isArray(arr)) return null;
  return arr.slice(0, 3).map((n, i) => ({
    id: s(n.id, 64) || s(n.title, 64) || String(i),
    tag: s(n.tag, 24), title: s(n.title, 80), desc: s(n.desc, 200),
    url: httpUrl(n.url), image: httpUrl(n.image)
  })).filter(n => n.title);
}

function normalizeFriends(arr) {
  if (!Array.isArray(arr)) return null;
  return arr.slice(0, 50).map(f => ({
    name: s(f.name, 32), status: s(f.status, 80),
    state: ['online', 'busy', 'offline'].includes(f.state) ? f.state : 'offline',
    skin: Number.isInteger(f.skin) ? f.skin : 0
  })).filter(f => f.name);
}

async function load(url, file, normalize) {
  if (url) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { 'Cache-Control': 'no-cache' } });
      if (r.ok) { const d = normalize(await r.json()); if (d) return { items: d, source: 'remote' }; }
    } catch { /* çevrimdışı: örneğe düş */ }
  }
  return { items: normalize(sample(file)) || [], source: 'sample' };
}

module.exports = {
  news: url => load(url, 'news.json', normalizeNews),
  friends: url => load(url, 'friends.json', normalizeFriends),
  normalizeNews, normalizeFriends
};
