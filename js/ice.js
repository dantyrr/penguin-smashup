// The iceberg's outline. art/props.py renders the pictures from the same formula:
// change both together or penguins will fall off in the wrong place.
// World units: 1 unit is about half a penguin. x is right, y is towards the player.

export const STAGES = [1.0, 0.87, 0.75, 0.64, 0.53, 0.43];
export const LAST_STAGE = STAGES.length - 1;
export const AX = 5.2, AY = 6.6;
export const SEA = -1.75;                       // height of the water below the ice

export function iceRadius(theta, stage) {
  const c = Math.cos(theta) / AX, s = Math.sin(theta) / AY;
  const e = 1 / Math.sqrt(c * c + s * s);
  return STAGES[stage] * e * (1
    + 0.040 * Math.sin(3 * theta + 0.6)
    + 0.026 * Math.sin(5 * theta + 2.1)
    + 0.016 * Math.sin(7 * theta + 1.3 * stage)
    + 0.009 * Math.sin(11 * theta + 2.3 * stage));
}

/** Angle used by the outline for a world point (the art has y pointing away from the player). */
export const iceAngle = (x, y) => Math.atan2(-y, x);

/** Distance from the point to the edge along its own direction; negative once it is off the ice. */
export const edgeGap = (x, y, stage) => iceRadius(iceAngle(x, y), stage) - Math.hypot(x, y);

/** Outline as world points, optionally pushed in or out. */
export function outline(stage, n = 160, grow = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, r = iceRadius(t, stage) + grow;
    pts.push([r * Math.cos(t), -r * Math.sin(t)]);
  }
  return pts;
}
