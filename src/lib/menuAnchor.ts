// Where a native context menu opens, in CSS pixels from the window's top-left corner
// (Tauri's LogicalPosition). Import-free so `npm test` can run it directly.

export interface AnchorSource {
  clientX: number;
  clientY: number;
  currentTarget?: unknown;
  target?: unknown;
}

type Box = { getBoundingClientRect?: () => { left: number; bottom: number } };

export function menuAnchor(e: AnchorSource, viewport: { width: number; height: number }): { x: number; y: number } {
  let { clientX: x, clientY: y } = e;
  // A button activated from the keyboard reports 0,0: open under that element instead.
  if (!x && !y) {
    const el = [e.currentTarget, e.target].find((t) => typeof (t as Box | null)?.getBoundingClientRect === "function") as Required<Box> | undefined;
    if (el) { const r = el.getBoundingClientRect(); x = r.left; y = r.bottom; }
  }
  // The OS keeps the menu itself on screen; this only keeps the anchor inside the window.
  return { x: Math.round(Math.min(Math.max(0, x), viewport.width)), y: Math.round(Math.min(Math.max(0, y), viewport.height)) };
}
