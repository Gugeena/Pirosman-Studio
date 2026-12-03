// The user's keyboard layout (preset + changes), saved on this computer.
import { create } from "zustand";
import { accelerator, chordLabel, parseStored, resolveKeymap, type ActionId, type Keymap, type Overrides, type PresetId } from "./keymap";
import { prefs } from "./store";

interface Keys {
  preset: PresetId;
  overrides: Overrides;
  map: Keymap;
  apply: (preset: PresetId, overrides: Overrides) => void;
}

const saved = parseStored(prefs.get("keymap", "{}"));

export const useKeys = create<Keys>((set) => ({
  ...saved,
  map: resolveKeymap(saved.preset, saved.overrides),
  apply: (preset, overrides) => {
    prefs.set("keymap", JSON.stringify({ preset, overrides }));
    set({ preset, overrides, map: resolveKeymap(preset, overrides) });
  },
}));

function labels(map: Keymap) {
  const label = (id: ActionId) => (map[id][0] ? chordLabel(map[id][0]) : undefined);
  return {
    /** First key of an action as shown to the user; undefined when unassigned. */
    label,
    /** First key that a native menu can display. */
    accel: (id: ActionId) => map[id].map(accelerator).find(Boolean),
    /** "Text (Key)" for a title attribute, or just the text when unassigned. */
    tip: (text: string, id: ActionId) => (label(id) ? `${text} (${label(id)})` : text),
  };
}

/** Labels for components: re-renders them when the layout changes. */
export const useKeyLabels = () => labels(useKeys((s) => s.map));
/** Labels for code that runs on demand (context menus, toasts). */
export const keyLabels = () => labels(useKeys.getState().map);
