import { useEffect, useRef, useState } from "react";
import { dbLabel, dbToPos, FADER_MARKS, FADER_MAX, FADER_MIN, faderKey, posToDb } from "../lib/fader";

/**
 * Vertical channel fader. Dragging is relative (grabbing never jumps the level), Shift
 * gives fine control, double-click or Home returns to 0 dB. `onPreview` follows every
 * movement; `onCommit` runs once, when the drag or key press ends.
 */
export function Fader({ value, label, onPreview, onCommit }: { value: number; label: string; onPreview: (db: number) => void; onCommit: (db: number) => void }) {
  // The value being adjusted; it wins over `value` until it is committed.
  const [draft, setDraft] = useState<number | null>(null);
  const pending = useRef<number | null>(null);
  const drag = useRef<{ y: number; pos: number } | null>(null);
  const travel = useRef<HTMLDivElement>(null);
  const db = draft ?? value;

  const move = (next: number) => { pending.current = next; setDraft(next); onPreview(next); };
  const commit = () => {
    drag.current = null;
    const next = pending.current;
    if (next === null) return;
    pending.current = null;
    setDraft(null);
    onCommit(next);
  };

  // Closing the mixer mid-adjustment (a page shortcut) must not leave the level uncommitted.
  const latest = useRef(onCommit);
  latest.current = onCommit;
  useEffect(() => () => {
    if (pending.current === null) return;
    latest.current(pending.current);
    pending.current = null;
  }, []);

  return (
    <div
      className="fader-ctl" role="slider" tabIndex={0} aria-label={label} aria-orientation="vertical"
      aria-valuemin={FADER_MIN} aria-valuemax={FADER_MAX} aria-valuenow={db} aria-valuetext={`${dbLabel(db)} dB`}
      title="Drag to set the level. Shift: fine. Double-click: 0 dB."
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.focus();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { y: e.clientY, pos: dbToPos(db) };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        const height = travel.current?.clientHeight;
        if (!d || !height) return;
        if (!(e.buttons & 1)) return commit(); // the release happened without an event reaching us
        const dy = d.y - e.clientY;
        if (!dy) return;
        // Accumulate, so pressing or releasing Shift mid-drag never jumps.
        d.pos = Math.min(1, Math.max(0, d.pos + (dy / height) * (e.shiftKey ? 0.2 : 1)));
        d.y = e.clientY;
        move(posToDb(d.pos));
      }}
      onPointerUp={commit}
      onPointerCancel={commit}
      onLostPointerCapture={commit}
      onDoubleClick={() => { move(0); commit(); }}
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const next = faderKey(e.key, db, e.shiftKey);
        if (next === null) return;
        // These keys must not also move the playhead.
        e.preventDefault();
        e.stopPropagation();
        move(next);
      }}
      onKeyUp={(e) => { if (!drag.current && faderKey(e.key, db, false) !== null) commit(); }}
      // Focus can leave mid-drag (another window pops up) while the pointer stays captured;
      // a drag ends only with its pointer, so blur just finishes a keyboard adjustment.
      onBlur={() => { if (!drag.current) commit(); }}
    >
      <div className="fader-travel" ref={travel}>
        {FADER_MARKS.map((m) => (
          <span key={m} className={`fader-mark ${m === 0 ? "unity" : ""}`} style={{ bottom: `${dbToPos(m) * 100}%` }} aria-hidden="true">{m > 0 ? `+${m}` : m}</span>
        ))}
        <span className="fader-slot" aria-hidden="true" />
        <span className="fader-cap" style={{ bottom: `${dbToPos(db) * 100}%` }} aria-hidden="true" />
      </div>
    </div>
  );
}
