# Penguin Smash-Up

A cozy mobile game for one or two players. Everyone aims in secret, all the penguins launch at once, and the iceberg shrinks every round. Last penguins on the ice win.

It is a plain web page: no build step, no server code, no accounts. It runs in any phone browser and can be added to the home screen, where it opens full screen. The first visit saves the whole game, so it works offline after that.

## Play it

```
npm start        # then open http://localhost:8080
npm test         # physics, computer player and match-length checks
```

To put it online with GitHub Pages: **Settings > Pages > Deploy from a branch**, pick the default branch and `/ (root)`.

## How a round goes

1. Pull back on each penguin like a slingshot. The arrow ends where it would stop on clear ice.
2. Play one power-up if you like: giant penguin, banana peel, bowling ball or sleepy walrus.
3. With two players, pass the phone. The first plan is hidden until launch.
4. Smash. Then the ice outside the blue crack breaks off.

Each player gets one new power-up a round, and whoever has fewer penguins gets two. Both players earn coins for every match, win or lose, and have their own upgrades and hats. **Even match** turns the upgrades off, and switches itself on when one player has far more of them.

## Changing things

| What | Where |
| --- | --- |
| Prices, rewards, rivals, power-ups, penguins per team | `js/data.js` |
| Launch speed, friction, bounce, match length | top of `js/physics.js` |
| Iceberg shape and shrink steps | `js/ice.js` **and** `ice_radius` in `art/props.py` (they must match) |
| Computer player | `js/ai.js` |
| Files saved for offline play | `FILES` in `sw.js` (`npm test` fails if one is missing) |

## The art

Every character is a 3D model with real fur and knitting, built in Python and path-traced with Blender's Cycles renderer. That keeps all 16 viewing angles, poses and hats consistent. The scripts are in `art/`; the finished pictures are in `assets/`.

```
python3.13 -m venv venv && venv/bin/pip install bpy==5.2.6 pillow
venv/bin/python art/render_sprites.py out/frames blue:stand red:slide hat:crown:stand ...
venv/bin/python art/render_props.py   out/props  ice:0 walrus ball banana big:blue:cheer ...
venv/bin/python art/pack.py out/frames out/props assets
LOGO_FONT=TitanOne.ttf venv/bin/python art/render_hero.py out logo      # or: tall, wide
```

Fonts: Fredoka (menus) and Titan One (logo), both under the SIL Open Font License.
