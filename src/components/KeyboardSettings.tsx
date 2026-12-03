// Keyboard Shortcuts editor, shown in the Project Hub settings and in the shortcuts dialog.
import { Fragment, useEffect, useState } from "react";
import { ask } from "@tauri-apps/plugin-dialog";
import { Plus, RotateCcw, X } from "lucide-react";
import { actionById, ACTIONS, assign, chordFromEvent, chordLabel, conflicts, PRESETS, reservedReason, resolveKeymap, RESOLVE_UNSUPPORTED, type ActionId, type Overrides, type PresetId } from "../lib/keymap";
import { useKeys } from "../lib/keys";
import { useUI } from "../lib/store";

interface Target { id: ActionId; add: boolean }
interface Clash extends Target { chord: string; others: ActionId[] }

const GROUPS = [...new Set(ACTIONS.map((a) => a.group))];
const names = (ids: ActionId[]) => ids.map((id) => `“${actionById(id).label}”`).join(" and ");

export function KeyboardSettings() {
  const { preset, overrides, map, apply } = useKeys();
  const [capture, setCapture] = useState<Target | null>(null);
  const [clash, setClash] = useState<Clash | null>(null);
  const [problem, setProblem] = useState<{ id: ActionId; text: string } | null>(null);
  const changed = Object.keys(overrides).length;

  const give = (t: Target, chord: string) => apply(preset, assign(preset, overrides, t.id, chord, t.add));

  // While listening, this takes every key before the editor or an open dialog can act on it.
  useEffect(() => {
    if (!capture) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === "Tab") { setCapture(null); return; }
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      const chord = chordFromEvent(e);
      if (!chord) return;
      if (chord === "Escape") { setCapture(null); return; }
      const reserved = e.metaKey ? "Windows / Super key shortcuts belong to the operating system." : reservedReason(chord);
      if (reserved) { setProblem({ id: capture.id, text: `${reserved} Press a different key, or Esc to cancel.` }); return; }
      setProblem(null);
      setCapture(null);
      const others = conflicts(useKeys.getState().map, capture.id, chord);
      if (others.length) setClash({ ...capture, chord, others });
      else give(capture, chord);
    };
    const away = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest("[data-capturing]")) setCapture(null); };
    window.addEventListener("keydown", down, true);
    window.addEventListener("pointerdown", away, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("pointerdown", away, true);
    };
  }, [capture, preset, overrides]);

  const listen = (t: Target) => { setClash(null); setProblem(null); setCapture(t); };
  const setKeys = (id: ActionId, next: string[] | undefined) => {
    const o: Overrides = { ...overrides };
    if (next) o[id] = next; else delete o[id];
    setClash(null);
    apply(preset, o);
  };
  const discard = async (message: string) => !changed || ask(message, { title: "Keyboard shortcuts", kind: "warning", okLabel: "Discard my changes", cancelLabel: "Keep them" });
  const pickPreset = async (next: PresetId) => {
    if (await discard(`Switching layout discards your ${changed} custom shortcut${changed === 1 ? "" : "s"}.`)) { setCapture(null); setClash(null); apply(next, {}); }
  };
  // Resetting one action takes its default keys back from whoever holds them now.
  const resetOne = (id: ActionId) => {
    const rest: Overrides = { ...overrides };
    delete rest[id];
    const wanted = PRESETS[preset].overrides[id] ?? actionById(id).keys;
    const restored = resolveKeymap(preset, rest);
    const taken = wanted.flatMap((c) => conflicts(restored, id, c).map((other) => `${chordLabel(c)} from ${names([other])}`));
    if (taken.length) useUI.getState().toast("info", `Reset ${names([id])} and took back ${taken.join(", ")}.`);
    let o = rest;
    for (const chord of wanted) o = assign(preset, o, id, chord, true);
    delete o[id];
    setClash(null);
    apply(preset, o);
  };

  return (
    <div className="keys">
      <div className="keys-bar">
        <label className="field"><span>Layout</span>
          <select className="select" value={preset} onChange={(e) => void pickPreset(e.target.value as PresetId)}>
            {(Object.keys(PRESETS) as PresetId[]).map((p) => <option key={p} value={p}>{PRESETS[p].label}</option>)}
          </select>
        </label>
        <button className="btn small" disabled={!changed} onClick={async () => { if (await discard("Reset every shortcut to the selected layout?")) { setCapture(null); setClash(null); apply(preset, {}); } }}><RotateCcw />Reset all to layout</button>
        <button className="btn small ghost" disabled={preset === "pirosman" && !changed} onClick={() => void pickPreset("pirosman")}>Restore defaults</button>
      </div>
      <p className="note">Click a shortcut to replace it. Shortcuts are off while a dialog is open, and while you type only file commands such as Save still work. Esc (close, clear selection) and Ctrl+Enter (commit while describing) can't be changed.</p>
      {preset === "resolve" && (
        <details className="keys-unsupported">
          <summary>Resolve commands this layout does not cover ({RESOLVE_UNSUPPORTED.length})</summary>
          <p className="note">Based on Blackmagic's DaVinci Resolve 11 shortcut guide and a third-party 21.1 sheet; the page keys come from third-party guides only. Slip, Slide and the Revisions page have no key here, because Resolve uses their usual keys for other things.</p>
          <table className="tbl"><tbody>{RESOLVE_UNSUPPORTED.map(([k, d]) => <tr key={k}><td className="num strong">{k}</td><td>{d}</td></tr>)}</tbody></table>
        </details>
      )}
      <table className="tbl keys-table">
        <tbody>
          {GROUPS.map((g) => (
            <Fragment key={g}>
              <tr><th colSpan={3}>{g}</th></tr>
              {ACTIONS.filter((a) => a.group === g).map((a) => {
                const listening = capture?.id === a.id;
                const shared = map[a.id].flatMap((c) => conflicts(map, a.id, c));
                return (
                  <tr key={a.id} data-action={a.id}>
                    <td>
                      {a.label}
                      {clash?.id === a.id && (
                        <div className="keys-msg" role="alert">
                          <span><b>{chordLabel(clash.chord)}</b> is already used by {names(clash.others)}.</span>
                          <button className="btn small primary" onClick={() => { give(clash, clash.chord); setClash(null); }}>Reassign</button>
                          <button className="btn small ghost" onClick={() => setClash(null)}>Cancel</button>
                        </div>
                      )}
                      {problem?.id === a.id && listening && <div className="keys-msg" role="alert">{problem.text}</div>}
                      {shared.length > 0 && <div className="keys-msg" role="alert">Shares a key with {names([...new Set(shared)])}; only the first one listed runs.</div>}
                    </td>
                    <td className="keys-cell">
                      {listening ? <button className="btn small primary" data-capturing>Press keys… (Esc cancels)</button> : (
                        <>
                          {map[a.id].map((c) => (
                            <span key={c} className="keys-chip">
                              <button className="keys-key" aria-label={`Change ${chordLabel(c)} for ${a.label}`} title="Replace this action's keys" onClick={() => listen({ id: a.id, add: false })}>{chordLabel(c)}</button>
                              <button className="keys-x" aria-label={`Remove ${chordLabel(c)} from ${a.label}`} title="Remove this key" onClick={() => setKeys(a.id, map[a.id].filter((x) => x !== c))}><X size={11} /></button>
                            </span>
                          ))}
                          {map[a.id].length === 0 && <button className="btn small ghost" aria-label={`Assign a key to ${a.label}`} onClick={() => listen({ id: a.id, add: false })}>Unassigned</button>}
                        </>
                      )}
                    </td>
                    <td className="keys-actions">
                      <button className="btn icon small ghost" aria-label={`Add another key for ${a.label}`} title="Add another key" disabled={!map[a.id].length} onClick={() => listen({ id: a.id, add: true })}><Plus /></button>
                      <button className="btn icon small ghost" aria-label={`Reset ${a.label}`} title="Reset to the layout's keys" disabled={!overrides[a.id]} onClick={() => resetOne(a.id)}><RotateCcw /></button>
                    </td>
                  </tr>
                );
              })}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
