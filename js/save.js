// Coins, upgrades and hats for the two players who share this device.
import { UPGRADES, UPGRADE_COST, HATS } from './data.js';

const KEY = 'penguin-smashup:v1';
const blank = () => ({ coins: 0, up: Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 0])), hats: [], hat: null, wins: 0 });
const fresh = () => ({ players: [blank(), blank()], sound: true, seen: false, fair: false });

function load() {
  const s = fresh();
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d) {
      s.sound = d.sound !== false; s.seen = !!d.seen; s.fair = !!d.fair;
      (d.players || []).slice(0, 2).forEach((p, i) => Object.assign(s.players[i], p, { up: { ...s.players[i].up, ...(p.up || {}) } }));
    }
  } catch { /* first visit, or storage is blocked: play on without it */ }
  return s;
}

export const save = load();
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* not saved this time */ } }

export const nextCost = (p, key) => UPGRADE_COST[key][save.players[p].up[key]];       // undefined when maxed
export function buyUpgrade(p, key) {
  const me = save.players[p], cost = nextCost(p, key);
  if (cost === undefined || me.coins < cost) return false;
  me.coins -= cost; me.up[key]++; store(); return true;
}
export function buyHat(p, key) {
  const me = save.players[p];
  if (me.hats.includes(key)) me.hat = me.hat === key ? null : key;
  else { if (me.coins < HATS[key].cost) return false; me.coins -= HATS[key].cost; me.hats.push(key); me.hat = key; }
  store(); return true;
}
