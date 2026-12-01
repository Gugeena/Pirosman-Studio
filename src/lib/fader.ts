// Mixer fader travel. Only the handle position is tapered (more travel around 0 dB, as
// on a console); the stored value stays the track's gain in dB. Import-free so
// `npm test` can run it directly.

export const FADER_MIN = -60;
export const FADER_MAX = 12;

/** [dB, position from the bottom 0–1]; linear between points. */
const TAPER: [number, number][] = [[-60, 0], [-40, 0.14], [-20, 0.36], [-10, 0.53], [0, 0.75], [6, 0.875], [12, 1]];

/** Scale marks drawn beside the fader. */
export const FADER_MARKS = [12, 6, 0, -10, -20, -40, -60];

function lerp(x: number, from: 0 | 1, to: 0 | 1): number {
  const i = Math.max(1, TAPER.findIndex((p) => p[from] >= x));
  const [a, b] = [TAPER[i - 1], TAPER[i]];
  return a[to] + ((x - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
}

export const clampDb = (db: number) => Math.min(FADER_MAX, Math.max(FADER_MIN, db));
export const dbToPos = (db: number) => lerp(clampDb(db), 0, 1);
/** Position to gain, in 0.1 dB steps. */
export const posToDb = (pos: number) => Math.round(lerp(Math.min(1, Math.max(0, pos)), 1, 0) * 10) / 10;

export const dbLabel = (db: number) => `${db > 0 ? "+" : ""}${db.toFixed(1)}`;

/** The value a key press moves the fader to, or null for keys the fader does not use. */
export function faderKey(key: string, db: number, fine: boolean): number | null {
  const step = fine ? 0.1 : 0.5;
  const move = (d: number) => Math.round(clampDb(db + d) * 10) / 10;
  switch (key) {
    case "ArrowUp": case "ArrowRight": return move(step);
    case "ArrowDown": case "ArrowLeft": return move(-step);
    case "PageUp": return move(3);
    case "PageDown": return move(-3);
    case "Home": return 0;
    case "End": return FADER_MIN;
    default: return null;
  }
}
