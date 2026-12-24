// How the computer snakes think. Each one roams in loops, runs home when a rival gets near
// its body, and hunts anyone who has strayed too far. LEVELS in data.js sets how good they are.
import { N, SEA, turnTo } from './world.js';
import { EGG_SIZE } from './data.js';

export const newMind = () => ({ wait: 0, stops: [], mode: 'roam', mood: 0, brave: false, tx: 0, ty: 0 });
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Nearest square of a snake's own land, looking outward in growing rings. */
export function wayHome(w, s, most = 90) {
  if (w.ownerAt(s.x, s.y) === s.id) return { x: s.x, y: s.y, far: 0 };
  for (let r = 1.5; r < most; r += 1.5) {
    const n = Math.max(8, Math.ceil(r * 2.4)), off = w.time % 1;
    let best = null, score = 9;
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * Math.PI * 2, x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
      if (w.ownerAt(x, y) === s.id) { const t = Math.abs(turnTo(s.a, a)); if (t < score) { score = t; best = { x: x + Math.cos(a), y: y + Math.sin(a), far: r }; } }
    }
    if (best) return best;
  }
  const h = w.heart(s); return h ? { ...h, far: far(h, s) } : { x: s.x, y: s.y, far: 0 };
}

/** The part of `prey`'s body closest to `s`. */
function reach(w, s, prey) {
  let best = null, d = 1e9;
  for (let i = prey.path.length - 1; i >= 0; i -= 4) {
    const p = prey.path[i]; if (p[2] < prey.trailFrom) break; if (prey.d - p[2] < 4) continue;
    const k = Math.hypot(p[0] - s.x, p[1] - s.y); if (k < d) { d = k; best = p; }
  }
  return best && { x: best[0], y: best[1], far: d };
}

function planLoop(w, s) {
  const L = s.ways, rnd = w.rnd; let best = null, top = -1e9;
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, side = rnd() < 0.5 ? 1 : -1, out = L.loop[0] + rnd() * (L.loop[1] - L.loop[0]), wide = out * (0.8 + rnd() * 0.9);
    let edge = 0; while (edge < 120 && w.ownerAt(s.x + Math.cos(a) * edge, s.y + Math.sin(a) * edge) === s.id) edge += 2;
    const p1 = { x: s.x + Math.cos(a) * (edge + out), y: s.y + Math.sin(a) * (edge + out) };
    const p2 = { x: p1.x - Math.sin(a) * wide * side, y: p1.y + Math.cos(a) * wide * side };
    let gain = 0;
    for (let u = 0.1; u < 1; u += 0.2) for (let v = 0.1; v < 1; v += 0.2) {
      const o = w.ownerAt(s.x + Math.cos(a) * (edge + out * u) - Math.sin(a) * wide * v * side, s.y + Math.sin(a) * (edge + out * u) + Math.cos(a) * wide * v * side);
      gain += o === SEA ? -0.3 : o === s.id ? 0 : o ? 1.25 : 1;
    }
    let risk = 0; for (const o of w.snakes) if (o?.alive && o !== s) risk += Math.max(0, 26 - Math.min(far(o, p1), far(o, p2))) * L.caution;
    const score = gain * out * wide * 0.05 - edge * 0.5 - risk - Math.abs(turnTo(s.a, a)) * 2;
    if (score > top) { top = score; best = [p1, p2]; }
  }
  return best;
}

function decide(w, s) {
  const m = s.mind, L = s.ways, v = w.speed(s), home = wayHome(w, s), others = w.snakes.filter((o) => o?.alive && o !== s);
  if (w.time > m.mood) { m.mood = w.time + 1.5 + w.rnd() * 2; m.brave = w.rnd() < L.hunt; m.blind = w.rnd() < L.oops; m.kind = w.rnd() > L.grudge; m.polite = w.rnd() < L.manners; }

  // Could anyone bite me before I'm home?
  let danger = 1e9;
  if (s.out) for (const o of others) { const r = reach(w, o, s); const d = Math.min(r ? r.far : 1e9, far(o, s) + 2); danger = Math.min(danger, d / w.speed(o)); }
  const left = home.far / v, scared = s.out && !m.blind && !(s.shell > left) && danger < left * L.caution + 0.25 * L.caution;

  // Could I bite anyone before they're home?
  let prey = null, best = 0;
  if (m.brave || m.mode === 'hunt') for (const o of others) {
    if (!o.out || o.shell > 0.5 || o.safe > 0) continue;
    if (o.you && (m.kind || w.time < L.truce || others.filter((k) => k.mind.mode === 'hunt' && k.mind.prey === o.id).length >= L.pack)) continue;   // don't all pile on one player
    const r = reach(w, s, o); if (!r || r.far > L.sight) continue;
    const mine = r.far / v, theirs = wayHome(w, o, 60).far / w.speed(o);
    if (mine > theirs * L.nerve + 0.15) continue;
    const score = (1 / (r.far + 4)) * (w.share(o) > 0.25 ? 1.8 : 1);
    if (score > best) { best = score; prey = r; prey.id = o.id; }
  }

  if (L.tricks && s.slots.length && w.rnd() < L.tricks) {
    const has = (k) => s.slots.indexOf(k), use = (k) => has(k) >= 0 && w.use(s, has(k));
    if (scared && danger < left) { if (use('shell') || use('egg') || use('cold') || use('chili')) return; }
    else if (prey && prey.far > 7 && (use('chili') || use('cold'))) { /* pounce */ }
    else if (s.out && home.far > EGG_SIZE * 1.4 && s.slots.length > 1 && use('egg')) return;
    else if (m.mode === 'out' && s.slots.length > 1 && (use('shell') || use('chili'))) { /* make room */ }
  }

  if (scared && !(prey && prey.far / v < danger * 0.8)) { m.mode = 'home'; m.stops = []; }
  else if (prey) { m.mode = 'hunt'; m.stops = []; m.prey = prey.id; m.tx = prey.x; m.ty = prey.y; return; }
  else if (m.mode === 'hunt') m.mode = s.out ? 'home' : 'roam';

  if (m.mode === 'home') { if (!s.out) m.mode = 'roam'; else { m.tx = home.x; m.ty = home.y; return; } }
  if (m.mode === 'roam') { m.stops = planLoop(w, s); m.mode = m.left = 'out'; m.gone = false; m.until = w.time + 14; }
  if (s.out) m.gone = true;
  if (L.tricks && s.slots.length < 2 && !m.detour) {
    const it = w.items.find((o) => far(o, s) < 16 + 14 * L.tricks && o.age > 0.5); if (it) { m.stops.unshift({ x: it.x, y: it.y }); m.detour = w.time + 5; }
  }
  if (m.detour < w.time) m.detour = 0;
  while (m.stops.length && far(m.stops[0], s) < 3) m.stops.shift();
  if (m.stops.length && w.time < m.until) { const p = m.stops[0]; if (w.ownerAt(p.x, p.y) === SEA) { p.x += (N / 2 - p.x) * 0.12; p.y += (N / 2 - p.y) * 0.12; } m.tx = p.x; m.ty = p.y; }
  else m.mode = s.out ? 'home' : 'roam';
}

const LOOK = 21, LOOKS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3];
/** Steer for the target without running into my own body, or into yours when I'm feeling polite. */
function steer(w, s) {
  const to = Math.atan2(s.mind.ty - s.y, s.mind.tx - s.x);
  const own = s.out && w.level.selfBite ? s.id : -1, you = s.mind.polite && s.mind.mode !== 'hunt' && w.you?.out ? w.you.id : -1;
  if (own < 0 && (you < 0 || you === s.id || far(w.you, s) > 60)) { s.want = to; return; }
  let best = to, top = -1e9;
  for (const off of LOOKS) {
    const a = to + off, bend = turnTo(s.a, a); let clear = LOOK;
    for (let r = 1.5, h = s.a, x = s.x, y = s.y; r <= LOOK; r += 1.5) {     // follow the curve I'd really take
      const t = turnTo(h, a); h += Math.max(-0.66, Math.min(0.66, t)); x += Math.cos(h) * 1.5; y += Math.sin(h) * 1.5;
      if (x < 1 || y < 1 || x > N - 2 || y > N - 2) break;
      const i = w.cell(x, y); if (own > 0 && you < 0 && w.own[i] === s.id) break;
      let hit = false; for (const [cx, cy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = i + cx + cy * N; if ((w.trail[j] === own && s.d + r - w.trailAt[j] > 7) || w.trail[j] === you) hit = true; }
      if (hit) { clear = r; break; }
    }
    const score = -Math.abs(off) - Math.abs(bend) * 0.15 - (clear < LOOK ? 1 + (LOOK - clear) * 0.4 : 0);
    if (score > top) { top = score; best = a; }
  }
  s.want = best;
}

export function think(w, s, dt) {
  const m = s.mind;
  if ((m.wait -= dt) <= 0) { m.wait = s.ways.react * (0.7 + w.rnd() * 0.6); decide(w, s); }
  if (s.alive && m.mode !== 'roam') steer(w, s);
}
