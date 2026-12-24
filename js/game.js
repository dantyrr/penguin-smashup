// One match from line-up to splashdown: aim in secret, reveal, smash, shrink, repeat.
import { World, lineUp, rng, slideDistance, STEP, MAX_SPEED } from './physics.js';
import { edgeGap, LAST_STAGE, iceRadius } from './ice.js';
import { planSteps, makeBall, ballSpot } from './ai.js';
import { SQUAD, POWERS, POWER_KEYS, HAND_LIMIT, RIVALS, REWARD, TEAMS } from './data.js';
import { save, store } from './save.js';
import { sfx } from './audio.js';

const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* no buzzer here */ } };

export class Game {
  constructor(view, ui) {
    this.view = view; this.ui = ui; this.phase = 'idle'; this.world = new World(); this.hats = [null, null];
    this.timers = []; this.drag = null;
    const c = view.canvas;
    c.addEventListener('pointerdown', (e) => this.down(e));
    c.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, (e) => this.up(e));
  }

  // ------------------------------------------------------------ match and rounds
  start(opt) {
    this.opt = opt; this.timers = []; this.token = {};
    this.solo = opt.mode === 1; this.rival = this.solo ? RIVALS[opt.rival] : null;
    const p = save.players, plain = { grip: 0, saver: 0, belly: 0, power: 0, bag: 0 };
    this.ups = opt.fair && !this.solo ? [plain, plain] : [p[0].up, this.solo ? plain : p[1].up];
    this.hats = [p[0].hat, this.solo ? this.rival.hat : p[1].hat];
    const seed = opt.seed ?? Math.floor(Math.random() * 1e9);
    this.rand = rng(seed); this.world = new World({ seed: seed + 1, saves: this.ups.map((u) => u.saver) });
    this.world.bodies = lineUp(SQUAD, this.ups);
    this.hands = [0, 1].map((t) => Array.from({ length: Math.min(HAND_LIMIT - 1, this.ups[t].bag) }, () => this.deal()));
    this.picked = [0, 0]; this.round = 0; this.cheer = undefined;
    this.view.reset(0); this.view.hats = this.hats;
    this.nextRound();
  }

  deal(not = []) { const k = POWER_KEYS.filter((q) => !not.includes(q)); return k[Math.floor(this.rand() * k.length)]; }

  nextRound() {
    const w = this.world; this.round++;
    w.bodies = w.bodies.filter((b) => b.kind === 'penguin' && b.state === 'ice'); w.events = [];
    w.bananas = w.bananas.filter((b) => !b.used && edgeGap(b.x, b.y, w.stage) > 0.3); w.coins = w.coins.filter((c) => !c.taken && edgeGap(c.x, c.y, w.stage) > 0.3);
    // one new power-up each; whoever is behind gets two
    const n = [w.alive(0).length, w.alive(1).length];
    for (const t of [0, 1]) for (let i = 0; i < (n[t] < n[1 - t] ? 2 : 1); i++) if (this.hands[t].length < HAND_LIMIT) this.hands[t].push(this.deal(this.hands[t]) ?? this.deal());
    if (w.coins.length < 2) for (let tries = 0; tries < 30; tries++) {
      const a = this.rand() * 6.283, r = iceRadius(a, w.stage) * Math.sqrt(this.rand()) * 0.8, x = r * Math.cos(a), y = -r * Math.sin(a);
      if (w.bodies.every((b) => Math.hypot(b.x - x, b.y - y) > 1.7)) { w.coins.push({ x, y }); break; }
    }
    this.plans = [null, null]; this.phase = 'aim';
    if (this.solo) { this.thinking = planSteps(w, 1, [...this.hands[1]], this.rival, this.rand); this.thinking.next(); }
    this.beginAim(0);
  }

  beginAim(team) {
    this.team = team; this.draft = { aims: {}, power: null }; this.drag = null; this.phase = 'aim';
    this.ui.aim(this);
    if (this.round === 1 && !save.seen) this.ui.hint('Pull back on a penguin, then let go to set its aim.');
  }

  // ------------------------------------------------------------ power-up cards
  usePower(i) {
    if (this.phase !== 'aim') return;
    const key = this.hands[this.team][i], d = this.draft, same = d.power && d.power.i === i;
    this.undoPower();
    if (!same) {
      d.power = { key, i }; sfx.power();
      if (key === 'ball') { const s = ballSpot(this.world, this.team), b = makeBall(this.team, s); this.world.bodies.push(b); Object.assign(d.power, s); }
    } else sfx.tap();
    this.ui.aim(this); this.ui.hint(same ? '' : POWERS[key].hint);
  }

  undoPower() {
    const p = this.draft.power, w = this.world; this.draft.power = null;
    if (!p) return;
    if (p.key === 'giant' && p.id !== undefined) { const b = w.bodies.find((q) => q.id === p.id); if (b) w.setGiant(b, false); }
    if (p.key === 'banana') w.bananas = w.bananas.filter((b) => b !== p.peel);
    if (p.key === 'ball') { w.bodies = w.bodies.filter((b) => b.kind !== 'ball'); delete this.draft.aims[100 + this.team]; this.view.actors.delete(100 + this.team); }
  }

  /** Tap the ice while a card is waiting for a target. Returns true if the tap was used. */
  placePower(px, py, body) {
    const p = this.draft.power, w = this.world;
    if (!p) return false;
    if (p.key === 'giant' && p.id === undefined && body?.kind === 'penguin') { p.id = body.id; w.setGiant(body, true); sfx.power(); this.ui.hint('Now pull back to aim it!'); return false; }
    if (p.key === 'banana' && !p.peel) {
      const q = this.view.toWorld(px, py);
      if (edgeGap(q.x, q.y, w.stage) < 0.4) { this.ui.hint('Banana peels go on the ice.'); return true; }
      p.peel = { x: q.x, y: q.y }; p.x = q.x; p.y = q.y; w.bananas.push(p.peel); sfx.power(); this.ui.hint('Hidden! Tap the card again to take it back.'); this.ui.aim(this); return true;
    }
    return false;
  }

  // ------------------------------------------------------------ slingshot aiming
  pick(px, py) {
    let best = null, d = 1e9; const v = this.view;
    for (const b of this.world.bodies) {
      if (b.team !== this.team || b.state !== 'ice') continue;
      const q = Math.hypot(px - v.sx(b.x), (py - v.sy(b.y, b.giant ? 1.4 : 0.95)) * 0.85); if (q < d) { d = q; best = b; }
    }
    return d < Math.max(44, 1.5 * v.ppu * (best?.giant ? 1.5 : 1)) ? best : null;
  }

  at(e) { const r = this.view.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  down(e) {
    if (this.phase !== 'aim' || this.drag) return;
    e.preventDefault();
    const [x, y] = this.at(e), waiting = this.draft.power?.key === 'banana' && !this.draft.power.peel, b = waiting ? null : this.pick(x, y);
    if (this.placePower(x, y, b) || !b) return;
    try { this.view.canvas.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    this.drag = { id: b.id, x, y, pointer: e.pointerId, tick: 0, was: this.draft.aims[b.id], moved: false };
  }

  move(e) {
    const d = this.drag; if (!d || e.pointerId !== d.pointer) return;
    const [x, y] = this.at(e), g = Math.sin((48 * Math.PI) / 180), dx = d.x - x, dy = (d.y - y) / g, len = Math.hypot(dx, dy);
    d.px = x; d.py = y;
    if (len < 10) { if (d.moved) delete this.draft.aims[d.id]; return; }
    d.moved = true;
    const p = Math.min(1, len / Math.min(130, this.view.w * 0.34));
    this.draft.aims[d.id] = { dx: dx / len, dy: dy / len, p };
    const step = Math.floor(p * 9); if (step !== d.tick) { d.tick = step; sfx.aim(p); buzz(4); }
  }

  up(e) {
    const d = this.drag; if (!d || e.pointerId !== d.pointer) return;
    this.drag = null; this.ui.aim(this);
    if (this.draft.aims[d.id] && d.moved) {
      const left = this.world.bodies.filter((b) => b.team === this.team && b.state === 'ice' && !this.draft.aims[b.id]).length;
      const waiting = this.draft.power?.key === 'giant' && this.draft.power.id === undefined;
      if (!waiting) this.ui.hint(left ? `${left} more to aim, or tap Ready.` : 'All set! Tap Ready.');
    }
  }

  lock() {
    if (this.phase !== 'aim') return;
    sfx.lock();
    const d = this.draft, p = d.power, aims = { ...d.aims }, usable = p && !(p.key === 'giant' && p.id === undefined) && !(p.key === 'banana' && !p.peel);
    this.undoPower();
    this.plans[this.team] = { aims, power: usable ? p : null }; this.drag = null;
    if (usable) this.hands[this.team].splice(p.i, 1);
    if (!save.seen) { save.seen = true; store(); }
    this.draft = { aims: {}, power: null };
    if (this.solo) { this.finishThinking(); this.reveal(); }
    else if (this.team === 0) { this.phase = 'pass'; this.ui.pass(1, this.hats[1], () => this.beginAim(1)); }
    else this.reveal();
  }

  finishThinking() {
    let r = this.thinking.next(); while (!r.done) r = this.thinking.next();
    this.plans[1] = r.value; this.thinking = null;
    if (r.value.power) { const h = this.hands[1], i = h.indexOf(r.value.power.key); if (i >= 0) h.splice(i, 1); }
  }

  // ------------------------------------------------------------ reveal and smash
  after(s, fn) { this.timers.push({ s, fn, token: this.token }); }

  reveal() {
    const w = this.world; this.phase = 'reveal'; this.ui.watch(this);
    let callWalrus = w.stage === LAST_STAGE && this.round > LAST_STAGE + 1;
    this.plans.forEach(({ power: p }, t) => {
      if (!p) return;
      if (p.key === 'giant') { const b = w.bodies.find((q) => q.id === p.id); if (b?.state === 'ice') w.setGiant(b, true); }
      if (p.key === 'banana') w.bananas.push({ x: p.x, y: p.y });
      if (p.key === 'ball') { const b = makeBall(t, p); w.bodies.push(b); for (const o of w.bodies) if (o !== b) w.collide(b, o); }
      if (p.key === 'walrus') callWalrus = true;
    });
    w.events = [];
    this.callWalrus = callWalrus || (this.round > 2 && this.rand() < 0.14);          // sometimes he just turns up
    sfx.count(); this.ui.shout('Ready…');
    this.after(0.75, () => { sfx.count(); this.ui.shout('Set…'); });
    this.after(1.45, () => {
      this.ui.shout('SMASH!'); sfx.launch(); buzz(30); this.phase = 'smash'; this.clock = 0; this.slow = 0;
      this.plans.forEach(({ aims }) => { for (const b of w.bodies) if (aims[b.id] && b.state === 'ice') { w.launch(b, aims[b.id]); this.view.puff(b.x, b.y, 5, 0.3); } });
      if (this.callWalrus) this.after(0.35, () => { w.sendWalrus(); });
      this.pendingWalrus = this.callWalrus;
    });
  }

  handle(e) {
    const v = this.view;
    if (e.type === 'hit') { v.hit(e); sfx.hit(Math.min(1, e.force / 9)); if (e.force > 5) { this.freeze = v.calm ? 0 : 0.045; buzz(18); } }
    else if (e.type === 'slip') { v.say('Whoops!', e.x, e.y, '#ffd43a', '#6b4218'); v.puff(e.x, e.y, 6); const a = v.actor(e.b); a.oof = 0.8; a.spin = 18; sfx.slip(); }
    else if (e.type === 'coin') { this.picked[e.team]++; v.say('+5', e.x, e.y, '#ffd43a', '#8a4b0c', 0.9); sfx.coin(); }
    else if (e.type === 'saved') { v.actor(e.b).saved = 1.3; v.say('Saved!', e.x, e.y, '#fff', '#e8453c', 1.1); sfx.saved(); this.ui.score(this); }
    else if (e.type === 'walrus') { this.pendingWalrus = false; v.splash(e.x, e.y, 1.3); sfx.snore(); this.ui.hintFor('Shhh… he’s sleepwalking!', 2.6); }
    else if (e.type === 'fall') {
      if (e.b.kind === 'penguin') { v.actor(e.b).spin = 10; sfx.fall(); buzz(25); this.ui.score(this); if (!this.world.alive(e.b.team).length && !v.calm) this.slow = 0.7; }
    } else if (e.type === 'splash') { v.splash(e.x, e.y, e.b.kind === 'walrus' ? 1.8 : e.b.giant ? 1.6 : 1); sfx.splash(); if (e.b.kind === 'penguin') v.swim(e.b, e.x, e.y); }
  }

  afterSmash() {
    const w = this.world;
    for (const b of w.bodies) if (b.kind === 'ball' && b.state === 'ice') this.view.puff(b.x, b.y, 10, 0.4);
    w.bodies = w.bodies.filter((b) => b.kind === 'penguin');
    for (const id of [100, 101]) this.view.actors.delete(id);
    for (const b of w.bodies) w.setGiant(b, false);
    if (this.checkOver()) return;
    if (w.stage < LAST_STAGE) {
      this.phase = 'wait'; this.ui.hint('Craaack…');
      this.after(0.45, () => { sfx.crack(); buzz(60); this.view.breakTo(w.stage + 1); w.shrink(w.stage + 1); this.phase = 'break'; this.clock = 0; });
    } else { this.phase = 'wait'; this.after(0.4, () => this.nextRound()); }
  }

  checkOver() {
    const n = [this.world.alive(0).length, this.world.alive(1).length];
    if (n[0] && n[1]) return false;
    this.phase = 'over';
    const winner = n[0] ? 0 : n[1] ? 1 : -1, pay = [0, 1].map((t) => {
      if (this.solo && t === 1) return null;
      const base = winner < 0 ? REWARD.draw : winner === t ? (this.solo ? this.rival.prize : REWARD.win) : REWARD.lose, ko = (SQUAD - n[1 - t]) * REWARD.knockout, found = this.picked[t] * REWARD.coin;
      return { base, ko, found, total: base + ko + found };
    });
    pay.forEach((c, t) => { if (c) { save.players[t].coins += c.total; if (winner === t) save.players[t].wins++; } }); store();
    if (winner >= 0) { this.cheer = winner; this.view.confetti(winner); }
    this.ui.hint(''); this.solo && winner === 1 ? sfx.lose() : sfx.win();
    this.after(2.1, () => this.ui.result(this, winner, pay));
    return true;
  }

  quit() { this.phase = 'idle'; this.timers = []; this.token = {}; this.drag = null; this.thinking = null; }

  // ------------------------------------------------------------ every frame
  tick(dt) {
    const w = this.world;
    if (this.thinking && this.phase !== 'idle') {
      const end = performance.now() + 5;
      while (performance.now() < end) { const r = this.thinking.next(); if (r.done) { const v = r.value; this.thinking = { next: () => ({ done: true, value: v }) }; break; } }
    }
    for (const t of [...this.timers]) { t.s -= dt; if (t.s <= 0) { this.timers.splice(this.timers.indexOf(t), 1); if (t.token === this.token) t.fn(); } }
    let play = dt;
    if (this.freeze > 0) { this.freeze -= dt; play = 0; }
    if (this.slow > 0) { this.slow -= dt; play *= 0.35; }
    if (this.phase === 'smash' || this.phase === 'break' || this.phase === 'over') {
      this.clock += play; w.acc += Math.min(play, 0.05);
      while (w.acc >= STEP) { w.step(); w.acc -= STEP; }
      for (const e of w.events.splice(0)) this.handle(e);
      const still = w.settled() && !this.pendingWalrus;
      if (this.phase === 'smash' && ((still && this.clock > 0.8) || this.clock > 15)) { for (const b of w.bodies) if (b.state === 'ice') b.vx = b.vy = 0; w.walrus = null; this.phase = 'wait'; this.after(0.35, () => this.afterSmash()); }
      else if (this.phase === 'break' && still && this.clock > 1.7) { this.phase = 'wait'; if (!this.checkOver()) this.after(0.1, () => this.nextRound()); }
    }
    this.view.draw(play || 0.0001, this.scene());
    if (this.phase === 'aim') this.drawAim();
  }

  arrowFor(b, a) {
    const dist = slideDistance(MAX_SPEED * a.p * (b.kick || 1)) * (b.kind === 'ball' ? 1.5 : 1);
    return { x: b.x, y: b.y, r: b.r, dx: a.dx, dy: a.dy, dist, team: b.team, off: edgeGap(b.x + a.dx * dist, b.y + a.dy * dist, this.world.stage) < 0 };
  }

  scene() {
    const w = this.world, s = { world: w, hats: this.hats, cheer: this.cheer }, stage = w.stage;
    const aims = this.phase === 'aim' ? this.draft.aims : this.phase === 'reveal' ? { ...this.plans[0].aims, ...this.plans[1].aims } : null;
    if (aims) {
      const list = w.bodies.filter((b) => aims[b.id] && b.state === 'ice');
      s.aiming = { look: Object.fromEntries(list.map((b) => [b.id, aims[b.id]])), arrows: list.map((b) => this.arrowFor(b, aims[b.id])) };
    }
    if (stage < LAST_STAGE && ['aim', 'reveal', 'smash', 'pass'].includes(this.phase)) s.crack = stage + 1;
    return s;
  }

  drawAim() {
    const v = this.view, g = v.g, waiting = this.draft.power?.key === 'giant' && this.draft.power.id === undefined;
    if (this.drag?.moved && this.drag.px !== undefined) {
      const b = this.world.bodies.find((q) => q.id === this.drag.id), x = v.sx(b.x), y = v.sy(b.y, 0.5);
      g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + this.drag.px - this.drag.x, y + this.drag.py - this.drag.y); g.strokeStyle = 'rgba(59,47,85,.35)'; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#fff6e8'; g.lineWidth = 5; g.stroke();
      g.beginPath(); g.arc(x + this.drag.px - this.drag.x, y + this.drag.py - this.drag.y, 11, 0, 7); g.fillStyle = '#fff6e8'; g.fill(); g.strokeStyle = TEAMS[this.team].colour; g.lineWidth = 4; g.stroke();
    } else for (const b of this.world.bodies) if (b.team === this.team && b.state === 'ice' && (waiting ? b.kind === 'penguin' : !this.draft.aims[b.id])) v.ring(g, b, waiting ? '#ffc83d' : TEAMS[this.team].colour);
  }
}
