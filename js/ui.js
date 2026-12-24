// Menus, scoreboard and cards: ordinary HTML on top of the canvas.
import { TEAMS, SQUAD, POWERS, UPGRADES, UPGRADE_COST, HATS, RIVALS } from './data.js';
import { save, store, nextCost, buyUpgrade, buyHat } from './save.js';
import { sfx, setSound, wake } from './audio.js';
import { portrait, penguinArt } from './view.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html = '') => { const n = document.createElement(tag); if (cls) n.className = cls; n.innerHTML = html; return n; };
const pic = (name, size = 56) => `<img src="assets/ui/${name}.webp" alt="" width="${size}" height="${size}">`;
const SOUND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
const SCREENS = ['title', 'rivals', 'versus', 'pass', 'shop', 'how', 'result', 'leave', 'hud'];

export class UI {
  constructor() { this.stack = ['title']; this.shopFor = 0; this.hintTimer = 0; }

  attach(game) {
    this.game = game;
    const on = (id, fn) => $(id).addEventListener('click', () => { wake(); sfx.tap(); fn(); });
    on('play1', () => this.open('rivals')); on('play2', () => this.versus());
    on('toshop', () => this.shop()); on('tohow', () => this.open('how'));
    on('go2', () => { save.fair = $('fair').checked; store(); this.play({ mode: 2, fair: save.fair }); });
    on('ready', () => game.lock());
    on('pause', () => this.open('leave')); on('stay', () => this.back()); on('quit', () => this.home());
    on('again', () => this.play(this.last)); on('resshop', () => this.shop()); on('home', () => this.home());
    for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => { sfx.tap(); this.back(); });
    for (const b of document.querySelectorAll('.snd')) b.addEventListener('click', () => { wake(); save.sound = !save.sound; store(); this.sound(); sfx.tap(); });
    for (const b of $('shopwho').children) b.addEventListener('click', () => { sfx.tap(); this.shopFor = +b.dataset.p; this.shop(true); });
    $('rivallist').append(...Object.entries(RIVALS).map(([key, r]) => {
      const c = el('button', 'card', `<canvas></canvas><span><b>${r.name}</b><small>${r.line}</small></span><span class="tag ${key}">${r.level}</span>`);
      portrait(c.firstChild, penguinArt(1, 'stand', r.hat), 1.12, 0.03);
      c.addEventListener('click', () => { wake(); sfx.tap(); this.play({ mode: 1, rival: key }); });
      return c;
    }));
    addEventListener('resize', () => this.measure());
    this.sound(); this.show();
  }

  sound() { setSound(save.sound); for (const b of document.querySelectorAll('.snd')) { b.innerHTML = save.sound ? SOUND_ON : SOUND_OFF; b.setAttribute('aria-label', save.sound ? 'Turn sound off' : 'Turn sound on'); } }

  // ---- moving between screens
  get top() { return this.stack[this.stack.length - 1]; }
  /** True while a menu hides the iceberg completely, so there is no need to draw it. */
  get covered() { return ['title', 'pass'].includes(this.top); }
  get paused() { return this.top === 'leave'; }
  show() { const t = this.top; for (const s of SCREENS) $(s).hidden = !(s === t || (s === 'hud' && (t === 'leave' || t === 'result')) || (s === 'title' && ['rivals', 'versus', 'how'].includes(t) && this.stack[0] === 'title')); $(t).scrollTop = 0; }
  open(s) { if (this.top !== s) this.stack.push(s); this.show(); }
  back() { if (this.stack.length > 1) this.stack.pop(); this.show(); }
  home() { this.game.quit(); this.stack = ['title']; this.show(); }
  play(opt) { this.last = opt; this.stack = ['hud']; this.show(); this.measure(); this.game.start(opt); }
  /** Tell the view how much room the scoreboard and the cards take, notches included. */
  measure() {
    if ($('hud').hidden) return;
    const v = this.game.view, top = document.querySelector('.top').getBoundingClientRect().bottom;
    v.pad = { top: top + 30, bottom: $('tray').offsetHeight + 4 }; v.fit(false);
  }

  versus() {
    [0, 1].forEach((t) => portrait($(`vs${t}`), penguinArt(t, 'cheer', save.players[t].hat), 1.05, 0.05));
    // Fully upgraded penguins nearly always beat plain ones, so start fair when the gap is big.
    const lv = save.players.map((p) => Object.values(p.up).reduce((a, b) => a + b, 0)), gap = Math.abs(lv[0] - lv[1]) >= 3;
    $('fair').checked = gap || save.fair;
    $('fairnote').textContent = gap ? `${TEAMS[lv[0] > lv[1] ? 0 : 1].name} has a lot more upgrades, so they’re off` : 'Play without shop upgrades';
    this.open('versus');
  }

  pass(team, hat, then) {
    portrait($('passart'), penguinArt(team, 'stand', hat), 1.1, 0.03);
    const me = TEAMS[team].name, other = TEAMS[1 - team].name;
    $('passto').textContent = `Pass the phone to ${me}`; $('passnote').textContent = `${other} is all set. No peeking!`; $('passgo').textContent = `I’m ${me}. Let me aim`;
    $('passgo').onclick = () => { sfx.tap(); this.stack = ['hud']; this.show(); then(); };
    this.stack = ['pass']; this.show();
  }

  // ---- during a match
  score(g) {
    const names = g.solo ? ['You', g.rival.name] : TEAMS.map((t) => t.name);
    for (const t of [0, 1]) {
      const n = g.world.alive(t).length;
      $(`who${t}`).textContent = names[t];
      $(`pips${t}`).innerHTML = Array.from({ length: SQUAD }, (_, i) => `<i class="${i < n ? '' : 'gone'}"></i>`).join('') + (g.world.saves[t] ? pic('buoy', 17) + (g.world.saves[t] > 1 ? `<small>${g.world.saves[t]}</small>` : '') : '');
      $(`pips${t}`).setAttribute('aria-label', `${n} penguins left`);
      document.querySelector(`.score.${TEAMS[t].key}`).classList.toggle('now', g.phase === 'aim' && g.team === t);
    }
    $('roundno').innerHTML = `<small>Round</small>${g.round}`;
  }

  aim(g) {
    this.score(g); $('tray').classList.remove('away');
    const d = g.draft.power, box = $('cards'); box.textContent = '';
    g.hands[g.team].forEach((key, i) => {
      const b = el('button', `power${d?.i === i ? ' on' : ''}`, pic(POWERS[key].icon) + POWERS[key].name);
      b.setAttribute('aria-pressed', d?.i === i); b.title = POWERS[key].blurb;
      b.addEventListener('click', () => g.usePower(i)); box.append(b);
    });
    $('ready').className = `btn big ${TEAMS[g.team].key}`;
    if (!g.drag && !d && !Object.keys(g.draft.aims).length) this.hint(g.round === 1 ? 'Pull back on your penguins to aim.' : g.world.stage < 5 ? 'The cracked ice breaks after this round!' : 'Last piece of ice. Good luck!');
  }

  watch(g) { this.score(g); $('tray').classList.add('away'); this.hint(''); }
  hint(t) { clearTimeout(this.hintTimer); $('hint').textContent = t; }
  hintFor(t, s) { this.hint(t); this.hintTimer = setTimeout(() => this.hint(''), s * 1000); }
  shout(t) { $('shout').replaceChildren(el('span', '', t)); }

  result(g, winner, pay) {
    const solo = g.solo, won = winner === 0, show = winner < 0 ? 0 : winner;
    portrait($('resart'), penguinArt(show, winner < 0 ? 'oof' : 'cheer', g.hats[show]), 1, 0);
    $('restitle').textContent = winner < 0 ? 'Everybody’s swimming!' : solo ? (won ? 'You win!' : `${g.rival.name} wins!`) : `${TEAMS[winner].name} wins!`;
    $('resnote').textContent = winner < 0 ? 'It’s a splashy draw.' : solo && !won ? 'So close. Bonk back?' : `It took ${g.round} round${g.round > 1 ? 's' : ''}.`;
    $('pay').innerHTML = pay.map((c, t) => c && `<div class="payrow"><span>${solo ? '<b>Coins earned</b>' : `<b class="${TEAMS[t].key}">${TEAMS[t].name}</b>`}<small>${c.base} for playing${c.ko ? `, ${c.ko} for splashes` : ''}${c.found ? `, ${c.found} picked up` : ''}</small></span><strong>+${c.total}${pic('coin', 30)}</strong></div>`).filter(Boolean).join('');
    this.stack = ['hud', 'result']; this.show();
  }

  // ---- shop
  shop(refresh) {
    const p = this.shopFor, me = save.players[p];
    $('purse').textContent = me.coins;
    for (const b of $('shopwho').children) { const on = +b.dataset.p === p; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    portrait($('model'), penguinArt(p, 'stand', me.hat), 1.08, 0.04);
    const done = (ok) => { ok ? sfx.buy() : sfx.nope(); this.shop(true); };
    $('ups').replaceChildren(...Object.entries(UPGRADES).map(([key, u]) => {
      const lv = me.up[key], cost = nextCost(p, key), n = UPGRADE_COST[key].length;
      const c = el('div', 'card up', `${pic(u.icon, 76)}<span><b>${u.name}</b><small>${u.text}</small></span><div class="buy"><span class="dots">${UPGRADE_COST[key].map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')} ${u.per(Math.min(n, lv + (cost === undefined ? 0 : 1)))}</span></div>`);
      const end = c.querySelector('.buy');
      if (cost === undefined) end.append(el('span', 'max', 'All yours'));
      else { const b = el('button', 'btn price', pic('coin', 28) + cost); b.disabled = me.coins < cost; b.setAttribute('aria-label', `Buy ${u.name} for ${cost} coins`); b.addEventListener('click', () => done(buyUpgrade(p, key))); end.append(b); }
      return c;
    }));
    $('hats').replaceChildren(...Object.entries(HATS).map(([key, h]) => {
      const own = me.hats.includes(key), wear = me.hat === key, c = el('div', `hatcard${wear ? ' on' : ''}`, `<canvas></canvas><b>${h.name}</b>`);
      portrait(c.firstChild, penguinArt(p, 'stand', key), 1.35, 0.17);
      const b = el('button', `btn price${own ? ' cream' : ''}`, own ? (wear ? 'Take off' : 'Wear') : pic('coin', 28) + h.cost);
      if (own) b.style.paddingLeft = '16px';
      b.disabled = !own && me.coins < h.cost; b.setAttribute('aria-label', own ? `${wear ? 'Take off' : 'Wear'} the ${h.name}` : `Buy the ${h.name} for ${h.cost} coins`);
      b.addEventListener('click', () => done(buyHat(p, key))); c.append(b); return c;
    }));
    if (!refresh) this.open('shop');
  }
}
