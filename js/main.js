import { View, loadArt } from './view.js';
import { Game } from './game.js';
import { UI } from './ui.js';

const $ = (id) => document.getElementById(id);

async function boot() {
  const bar = document.querySelector('#loading i');
  await Promise.all([loadArt((k) => { bar.style.width = `${4 + k * 96}%`; }), document.fonts.load('600 20px Fredoka').catch(() => {})]);
  const ui = new UI(), view = new View($('ice'), $('sea')), game = new Game(view, ui);
  ui.attach(game);
  $('loading').hidden = true; $('mainmenu').hidden = false;
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!ui.covered && !ui.paused && game.phase !== 'idle') game.tick(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  if (new URLSearchParams(location.search).has('debug')) window.smashup = { game, ui, view };
}

boot().catch((e) => { console.error(e); $('loading').textContent = 'The penguins couldn’t load. Check your connection and refresh the page.'; });

document.addEventListener('gesturestart', (e) => e.preventDefault());
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { /* works online only */ });
