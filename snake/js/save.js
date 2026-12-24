// Remembers your snake, your best rounds and what you've unlocked, on this device only.
import { SKINS, LEVEL_KEYS } from './data.js';

const KEY = 'snakes-and-acres:v1';
const each = (v) => Object.fromEntries(LEVEL_KEYS.map((k) => [k, v]));
const fresh = () => ({ skin: 'ember', level: 'easy', sound: true, taught: false, best: each(0), wins: each(0), fastest: each(0) });

function load() {
  const s = fresh();
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d) { Object.assign(s, d); for (const k of ['best', 'wins', 'fastest']) s[k] = { ...each(0), ...d[k] }; }
  } catch { /* first visit, or storage is blocked: play on without it */ }
  if (!SKINS[s.skin]?.name) s.skin = 'ember';
  if (!LEVEL_KEYS.includes(s.level)) s.level = 'easy';
  return s;
}
export const save = load();
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* not saved this time */ } }
export const unlocked = (skin) => !SKINS[skin].win || save.wins[SKINS[skin].win] > 0;

/** File a finished round. Says what was new about it. */
export function record(level, { won, share, time }) {
  const news = { best: share > save.best[level] + 0.0005, unlock: null, fastest: false };
  if (news.best) save.best[level] = share;
  if (won) {
    if (!save.wins[level]) news.unlock = Object.keys(SKINS).find((k) => SKINS[k].win === level) || null;
    save.wins[level]++;
    if (!save.fastest[level] || time < save.fastest[level]) { news.fastest = save.fastest[level] > 0; save.fastest[level] = time; }
  }
  store(); return news;
}
