// Close-ups of the real game for the "How to play" page.
// Start the game on :8099 first, then: node art/howto_shots.cjs OUT_DIR   (needs Playwright)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 }), out = process.argv[2];
  await p.goto('http://localhost:8099/?debug'); await p.waitForSelector('#mainmenu:not([hidden])');
  await p.evaluate(() => { const s = document.createElement('style'); s.textContent = '#hud{opacity:0}'; document.head.append(s); });
  const stage = (fn) => p.evaluate(fn), snap = async (name, x, y, r) => {
    const c = await p.evaluate(([x, y]) => [smashup.view.sx(x), smashup.view.sy(y)], [x, y]);
    await p.screenshot({ path: `${out}/${name}.png`, clip: { x: c[0] - r, y: c[1] - r, width: r * 2, height: r * 2 } });
  };
  await stage(() => { smashup.ui.play({ mode: 1, rival: 'easy', seed: 11 }); const g = smashup.game, b = g.world.bodies[1]; g.world.coins = []; b.y = 1.9; b.x = -1.0;
    g.world.bodies = [b, g.world.bodies[4]]; g.draft.aims[b.id] = { dx: 0.42, dy: -0.907, p: 0.8 }; g.drag = { id: b.id, moved: true, x: 0, y: 0, px: -26, py: 44 }; });
  await p.waitForTimeout(700); await snap('how1', 0.1, 0.35, 128);
  await stage(() => { smashup.ui.play({ mode: 1, rival: 'easy', seed: 12 }); const g = smashup.game, w = g.world, B = w.bodies; w.coins = []; g.thinking = null;
    Object.assign(B[1], { x: -2.2, y: 1.4 }); Object.assign(B[4], { x: 0.5, y: -0.4 }); w.bodies = [B[1], B[4]]; w.launch(B[1], { dx: 0.832, dy: -0.555, p: 1 }); g.phase = 'smash'; g.clock = 0; });
  await p.waitForFunction(() => smashup.view.bits.some((q) => q.kind === 'star')); await p.waitForTimeout(110);
  await stage(() => { smashup.view.words = []; smashup.ui.stack = ['leave']; }); await snap('how2', 0.1, -0.9, 98);
  await stage(() => { smashup.ui.play({ mode: 1, rival: 'easy', seed: 13 }); const g = smashup.game, w = g.world, B = w.bodies; w.coins = []; g.thinking = null; g.phase = 'break'; g.clock = -9;
    Object.assign(B[0], { x: -1.7, y: 0.9 }); Object.assign(B[4], { x: 1.5, y: -0.6 }); w.bodies = [B[0], B[4]]; smashup.view.breakTo(1); w.stage = 1; });
  await p.waitForTimeout(820); await snap('how3', 0, 1.2, 190);
  await b.close();
})();
