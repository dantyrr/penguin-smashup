import { World, STEP, N, SEA } from './world.js';
import { LEVELS, LEVEL_KEYS, SKINS, PLAYER_SKINS, POWERS, POWER_KEYS, GOAL, SLOTS } from './data.js';
import { View, loadArt, art, drawHead, drawPower } from './view.js';
import { THEMES } from './ground.js';
import { save, store, unlocked, record } from './save.js';
import { sfx, wake, setSound, setMood } from './audio.js';

const $ = (id) => document.getElementById(id);
const pct = (v, d = 1) => `${(v * 100).toFixed(d)}%`, clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const view = new View($('ground'), $('top'));
let world = null, mode = 'title', acc = 0, last = 0, slow = 1, endIn = 0, tick = 0, held = new Set(), shownHint = '', hintFor = 0, lesson = 0, keyed = false;   // keyed: using a keyboard, so move the focus along

// ---------------------------------------------------------------- screens
const SCREENS = ['title', 'how', 'pause', 'result'];
function screen(name) { for (const s of SCREENS) $(s).hidden = s !== name; $('hud').hidden = mode === 'title'; if (name && keyed) $(name).querySelector('[data-first]')?.focus({ preventScroll: true }); else document.activeElement?.blur(); }

function title() {
  mode = 'title'; slow = 1; setMood(THEMES[LEVELS[save.level].theme] ? LEVELS[save.level].theme : 'meadow');
  world = new World({ level: save.level, skin: null, seed: Date.now() % 1e6 }); for (let i = 0; i < 300; i++) world.step();   // a head start, so there's something to look at
  world.events.length = 0; crownThe(world.ranking()[0]);
  view.start(world, LEVELS[save.level].theme); drawPicker(); screen('title');
}
function play() {
  const level = LEVELS[save.level]; if (!unlocked(save.skin)) { save.skin = 'ember'; }
  store(); mode = 'ready'; acc = 0; slow = 1; endIn = 0; lesson = save.taught ? 9 : 0; held.clear(); view.stick = null; setMood(level.theme);
  world = new World({ level: save.level, skin: save.skin, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 }); world.events.length = 0; view.start(world, level.theme);
  hint(lesson ? 'Drag anywhere to start' : 'Drag anywhere with your thumb to steer'); slots(); hud(); screen(null);
}
function pause() { if (mode !== 'play' && mode !== 'ready') return; mode = 'paused'; view.stick = null; screen('pause'); }
function resume() { mode = 'play'; last = performance.now(); screen(null); }

function finish() {
  const o = world.over, me = world.you, won = o.winner === me, name = (o.by || o.winner)?.name; mode = 'done';
  const news = record(save.level, { won, share: me.best, time: world.time });
  $('restitle').textContent = won ? 'Half the island is yours!' : o.winner ? `${name} took half the island!` : { self: 'You bit your own tail!', bitten: `${name} bit you!`, home: `You bumped into ${name} at home!`, swallowed: `${name} swallowed your land!` }[o.how];
  $('resnote').textContent = news.unlock ? `You unlocked ${SKINS[news.unlock].name}! Find your new snake on the title screen.` : won ? (news.fastest ? 'That’s your fastest win here.' : 'Every snake on the island bows to you.') : o.how === 'self' ? 'Leave room to turn around.' : o.winner ? 'Bite the snake with the crown to take its land.' : 'They got all your land. Shorter loops are safer.';
  $('stats').innerHTML = [[pct(me.best), news.best ? 'Most land, a new best!' : `Most land. Your best: ${pct(save.best[save.level])}`], [me.kos, me.kos === 1 ? 'Snake beaten' : 'Snakes beaten'], [clock(world.time), won && save.fastest[save.level] ? `Time. Fastest: ${clock(save.fastest[save.level])}` : 'Time']].map(([b, t]) => `<div><b>${b}</b><span>${t}</span></div>`).join('');
  portrait($('resart'), news.unlock || save.skin, won ? 0 : 1); $('result').classList.toggle('won', won); (won ? sfx.win : sfx.lose)(); screen('result');
}

// ---------------------------------------------------------------- title: choose a snake and an island
function portrait(cv, skin, dizzy = 0, locked = false) {
  const im = art[`snake-${skin}`], c = cv.getContext('2d'); cv.width = cv.height = 560; c.clearRect(0, 0, 560, 560); c.save();
  if (im) { c.drawImage(im, 0, 0, 560, 560); if (locked) { c.globalCompositeOperation = 'source-in'; c.fillStyle = 'rgba(45,18,72,.72)'; c.fillRect(0, 0, 560, 560); } } else { c.translate(280, 280); c.scale(100, 100); c.rotate(-Math.PI / 2); if (locked) c.globalAlpha = 0.4; drawHead(c, skin, { dizzy, time: 1 }); }
  c.restore();
}
let browsing = save.skin;
function drawPicker() {
  const ok = unlocked(browsing), k = SKINS[browsing]; portrait($('snake'), browsing, 0, !ok);
  $('snakename').textContent = ok ? k.name : '???'; $('snakelock').textContent = ok ? '' : `Win on ${LEVELS[k.win].name} to unlock`; $('snakename').style.setProperty('--c', ok ? k.a : '#8a7f98');
  $('dots').innerHTML = PLAYER_SKINS.map((s) => `<i class="${s === browsing ? 'on' : ''}" style="--c:${unlocked(s) ? SKINS[s].a : '#b9b0c4'}"></i>`).join('');
  for (const b of $('levels').children) { const l = b.dataset.l, on = l === save.level; b.setAttribute('aria-pressed', on); b.querySelector('small').textContent = save.wins[l] ? `Won ${save.wins[l]}×` : save.best[l] ? `Best ${pct(save.best[l], 0)}` : LEVELS[l].place; }
  $('levelnote').textContent = LEVELS[save.level].line; $('play').disabled = !ok;
}
function browse(d) { browsing = PLAYER_SKINS[(PLAYER_SKINS.indexOf(browsing) + d + PLAYER_SKINS.length) % PLAYER_SKINS.length]; if (unlocked(browsing)) { save.skin = browsing; store(); } sfx.tap(); drawPicker(); }

// ---------------------------------------------------------------- during a round
function hint(t, secs = 1e9) { hintFor = secs; if (t !== shownHint) { shownHint = t; $('hint').textContent = t; } }
function slots() {
  const me = world.you; $('slots').innerHTML = Array.from({ length: SLOTS }, (_, i) => { const k = me.slots[i]; return `<button class="slot${k ? ' full' : ''}" data-i="${i}" ${k ? '' : 'disabled'} aria-label="${k ? `Use ${POWERS[k].name}` : 'Empty power-up slot'}"><canvas width="160" height="160"></canvas>${k ? `<span>${POWERS[k].name}</span>` : ''}</button>`; }).join('');
  me.slots.forEach((k, i) => { const c = $('slots').children[i].querySelector('canvas').getContext('2d'); c.translate(80, 80); drawPower(c, k, 60); });
  $('spare').hidden = !me.skins; if (me.skins) { const c = $('spare').querySelector('canvas').getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 100, 100); c.translate(50, 50); drawPower(c, 'skin', 40); $('spare').querySelector('b').textContent = me.skins > 1 ? '×2' : ''; }
}
const crownThe = (s) => { world.leader = s && world.share(s) > 0.02 ? s : null; };   // no crown until someone has real land
function hud() {
  const me = world.you, all = world.ranking(), share = world.share(me); crownThe(all[0]);
  $('share').textContent = pct(share); $('bar').style.width = `${Math.min(100, (share / GOAL) * 100)}%`; $('bar').style.background = SKINS[me.skin].a;
  const rows = all.slice(0, 3), at = all.indexOf(me); if (at > 2) rows.push(me);
  $('rank').innerHTML = rows.map((s) => `<li class="${s.you ? 'me' : ''}"><i style="background:${SKINS[s.skin].a}"></i><span>${s.name}</span><b>${pct(world.share(s), 0)}</b></li>`).join('');
  const m = $('mini'), c = m.getContext('2d'), S = 116, im = c.createImageData(S, S), wild = THEMES[LEVELS[save.level].theme].ground[1], hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), cols = world.snakes.map((s) => hex(s ? SKINS[s.skin].a : wild));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = world.own[y * 2 * N + x * 2]; if (o !== SEA) { const k = (y * S + x) * 4, v = cols[o]; im.data[k] = v[0]; im.data[k + 1] = v[1]; im.data[k + 2] = v[2]; im.data[k + 3] = 255; } }
  c.putImageData(im, 0, 0); c.fillStyle = '#fff'; c.strokeStyle = '#3a1d52'; c.lineWidth = 3; for (const s of all) if (s.you) { c.beginPath(); c.arc(s.x / 2, s.y / 2, 5.5, 0, 7); c.stroke(); c.fill(); } else { c.fillStyle = '#3a1d52'; c.fillRect(s.x / 2 - 1.5, s.y / 2 - 1.5, 3, 3); c.fillStyle = '#fff'; }
}
const near = (x, y) => Math.hypot(x - view.cam.x, y - view.cam.y) < 45, buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* not on this phone */ } };

function react(e) {
  view.on(e); if (mode === 'title') return; const mine = e.s?.you;
  if (e.type === 'leave' && mine) { sfx.leave(); if (lesson < 2) { lesson = 2; hint('Now loop back home. Everything inside becomes yours!'); } }
  else if (e.type === 'claim' && mine && !e.spoils && e.got.length > 12) { sfx.claim(Math.min(1, e.got.length / 700)); buzz(12); if (lesson === 2 && e.got.length > 40) { lesson = 3; hint('Out there, don’t let anyone touch your body. They’d take all your land!', 6); } }
  else if (e.type === 'take' && mine) { sfx.take(); slots(); if (lesson < 9 && e.kind !== 'skin') hint(`Tap ${POWERS[e.kind].name} to use it`, 4); }
  else if (e.type === 'use') { if (mine || e.kind === 'cold' || near(e.x, e.y)) sfx[e.kind](); if (mine) slots(); else if (e.kind === 'cold') hint(`${e.s.name} used Cold snap. You’re sluggish!`, 3); }
  else if (e.type === 'full') { if (hintFor <= 0 || hintFor > 1e8) { sfx.full(); hint('You can carry two. Use one first!', 2); } }
  else if (e.type === 'bounce') { if (near(e.x, e.y)) sfx.bounce(); if (mine) buzz(40); }
  else if (e.type === 'shed' && mine) { sfx.skin(); buzz([30, 40, 30]); slots(); hint('Spare skin used. You’re safe at home, but take care!', 3); }
  else if (e.type === 'beat') { if (mine) { sfx.hurt(); buzz([60, 40, 120]); } else if (e.by?.you) { sfx.bite(); buzz(50); hint(`You beat ${e.s.name} and took ${pct(e.land / world.land)} of the island!`, 3); } else if (near(e.x, e.y)) sfx.pop(); }
  else if (e.type === 'over') { slow = 0.3; endIn = 1.25; view.stick = null; hint(''); }
}

function loop(now) {
  requestAnimationFrame(loop);
  const real = Math.min(0.1, (now - last) / 1000); last = now; if (!world) return;
  const w = innerWidth, h = innerHeight, moving = mode === 'title' || mode === 'play' || (mode === 'done' && !world.over), dt = moving ? real * slow : 0;
  if (mode === 'play') steer();
  acc += dt; while (acc >= STEP) { acc -= STEP; for (const s of world.snakes) if (s) { s.ox = s.x; s.oy = s.y; } world.step(); for (const e of world.events.splice(0)) react(e); }
  if (endIn > 0 && mode === 'play' && (endIn -= real) <= 0) finish();
  if (mode === 'title' && world.over) title();
  if ((tick -= real) <= 0) { tick = 0.2; if (mode === 'play' || mode === 'ready') hud(); else crownThe(world.ranking()[0]); }
  if (mode === 'play' && (hintFor -= real) <= 0) { if (lesson === 3) { lesson = 4; hint('Own half the island to win. Good luck!', 4); } else { if (lesson === 4) { lesson = 9; save.taught = true; store(); } hint(''); } }
  view.frame(mode === 'paused' ? 0 : real * (mode === 'play' ? slow : 1), moving ? acc / STEP : 1, w, h); pace(real);
}
// If the phone can't keep up, draw the ground a little less sharply.
let slowFrames = 0; function pace(real) { if (document.hidden || real > 0.09) return; slowFrames = Math.max(0, slowFrames + (real > 0.021 ? 1 : -1.2)); if (slowFrames > 50) { slowFrames = 0; view.ground.quality = Math.max(0.6, view.ground.quality * 0.8); } }

// ---------------------------------------------------------------- steering: thumb, mouse or keys
const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
let thumb = null;
function go() { if (mode === 'ready') { mode = 'play'; last = performance.now(); if (lesson >= 9) hint(''); else { lesson = 1; hint('Slide out of your patch to grab more land'); } } }
function steer() {
  const me = world.you; let x = 0, y = 0; for (const k of held) { x += KEYS[k][0]; y += KEYS[k][1]; }
  if (x || y) me.want = Math.atan2(y, x);
}
const pad = $('top');
pad.addEventListener('pointerdown', (e) => { if (mode !== 'play' && mode !== 'ready') return; wake(); if (e.pointerType === 'mouse') { aim(e); go(); return; } if (thumb !== null) return; thumb = e.pointerId; pad.setPointerCapture?.(e.pointerId); view.stick = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; });
pad.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { if (mode === 'play') aim(e); return; }
  const s = view.stick; if (e.pointerId !== thumb || !s) return; s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; const m = Math.hypot(s.dx, s.dy); if (m < 9) return;
  if (m > 58) { s.x += (s.dx / m) * (m - 58); s.y += (s.dy / m) * (m - 58); s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; }   // the stick follows your thumb
  world.you.want = Math.atan2(s.dy, s.dx); go();
});
const lift = (e) => { if (e.pointerId === thumb) { thumb = null; view.stick = null; } };
pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);
function aim(e) { const me = world.you, x = e.clientX - view.o.x - me.x * view.zoom, y = e.clientY - view.o.y - me.y * view.zoom; if (Math.hypot(x, y) > 14) me.want = Math.atan2(y, x); }
addEventListener('pointerdown', () => { keyed = false; }, true);
addEventListener('keydown', (e) => {
  keyed = true; if (e.repeat) return;
  if (KEYS[e.code] && (mode === 'play' || mode === 'ready')) { wake(); held.add(e.code); steer(); go(); e.preventDefault(); }
  else if ((e.code === 'Space' || e.code === 'Digit1') && mode === 'play') { world.use(world.you, 0); e.preventDefault(); } else if (e.code === 'Digit2' && mode === 'play') world.use(world.you, 1);
  else if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'paused') resume(); else pause(); }
  else if (mode === 'title' && $('how').hidden && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) browse(e.code === 'ArrowLeft' ? -1 : 1);
});
addEventListener('keyup', (e) => held.delete(e.code)); addEventListener('blur', () => { held.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !world.over) pause(); });
document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------------------------------------------------------- buttons
const click = (id, fn) => $(id).addEventListener('click', () => { wake(); sfx.tap(); fn(); });
click('play', play); click('again', play); click('home', title); click('quit', title); click('stay', resume); click('pausebtn', pause); click('restart', play);
click('howbtn', () => screen('how')); click('howdone', () => screen('title'));
$('prev').addEventListener('click', () => { wake(); browse(-1); }); $('nextsnake').addEventListener('click', () => { wake(); browse(1); });
{ let x0 = null; const s = $('snake'); s.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 30) { wake(); browse(e.clientX < x0 ? 1 : -1); } x0 = null; }); }
$('slots').addEventListener('pointerdown', (e) => { const b = e.target.closest('.slot'); if (b && mode === 'play') { e.preventDefault(); world.use(world.you, +b.dataset.i); } });
$('levels').innerHTML = LEVEL_KEYS.map((l) => `<button data-l="${l}" class="${LEVELS[l].theme}"><b>${LEVELS[l].name}</b><small></small></button>`).join('');
$('levels').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; wake(); sfx.tap(); if (save.level !== b.dataset.l) { save.level = b.dataset.l; store(); title(); } });
$('powers').innerHTML = POWER_KEYS.map((k) => `<li><canvas width="160" height="160" data-k="${k}"></canvas><p><b>${POWERS[k].name}</b>${POWERS[k].blurb}</p></li>`).join('');
const speaker = () => { for (const b of document.querySelectorAll('.snd')) { b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path d="${save.sound ? 'M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; b.setAttribute('aria-label', save.sound ? 'Turn sound off' : 'Turn sound on'); } };
for (const b of document.querySelectorAll('.snd')) b.addEventListener('click', () => { save.sound = !save.sound; store(); wake(); setSound(save.sound); speaker(); if (save.sound) sfx.tap(); });

// ---------------------------------------------------------------- start
const PICTURES = ['logo', ...PLAYER_SKINS.map((s) => `snake-${s}`), ...POWER_KEYS.map((k) => `power-${k}`), ...Object.keys(THEMES).flatMap((t) => [0, 1, 2].map((i) => `${t}-${i}`))];
setSound(save.sound); speaker();
await Promise.all([loadArt(PICTURES), document.fonts.load('700 20px Fredoka').catch(() => {})]);
for (const cv of $('powers').querySelectorAll('canvas')) { const c = cv.getContext('2d'); c.translate(80, 80); drawPower(c, cv.dataset.k, 62); }
document.body.classList.remove('loading'); title(); last = performance.now(); requestAnimationFrame(loop);
if (new URLSearchParams(location.search).has('debug')) window.acres = { get world() { return world; }, view, save, play, title, step: (n) => { for (let i = 0; i < n; i++) { world.step(); for (const e of world.events.splice(0)) react(e); } }, get mode() { return mode; } };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { /* works online only */ });
