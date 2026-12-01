// The one list of keyboard shortcuts: actions, default keys, presets and the rules
// for matching them. Import-free so `npm test` can run it directly.
//
// A "chord" is a string such as "Ctrl+Shift+Z", "Shift+1", "Alt+X", "?" or "ArrowLeft".
// Ctrl also stands for Cmd/Meta. For punctuation the typed character is the key, so
// Shift is not written ("?" and "+" rather than "Shift+/" and "Shift+=").

interface Flags {
  /** Only while the Media Pool has focus (may reuse keys of the editor-wide actions). */
  pool?: boolean;
  /** A file command: also fires from sliders, drop-downs and (with Ctrl) text fields. */
  anywhere?: boolean;
  /** Also works on the Project Hub. */
  hub?: boolean;
}

const action = <I extends string>(id: I, group: string, label: string, keys: string[], flags: Flags = {}) => ({ id, group, label, keys, ...flags });

export const ACTIONS = [
  action("file.new", "Project", "New project", ["Ctrl+N"], { anywhere: true, hub: true }),
  action("file.open", "Project", "Open project", ["Ctrl+O"], { anywhere: true, hub: true }),
  action("file.save", "Project", "Save", ["Ctrl+S"], { anywhere: true, hub: true }),
  action("file.saveAs", "Project", "Save as", ["Ctrl+Shift+S"], { anywhere: true, hub: true }),
  action("file.import", "Project", "Import media", ["Ctrl+I"], { anywhere: true }),
  action("vcs.commit", "Project", "Commit a revision", ["Ctrl+Shift+C"]),
  action("help.shortcuts", "Project", "Keyboard shortcuts", ["?"]),

  action("page.media", "Pages", "Media page", ["Shift+1"]),
  action("page.edit", "Pages", "Edit page", ["Shift+2"]),
  action("page.color", "Pages", "Color page", ["Shift+3"]),
  action("page.revisions", "Pages", "Revisions page", ["Shift+4"]),
  action("page.deliver", "Pages", "Deliver page", ["Shift+5"]),

  action("play.toggle", "Playback", "Play / pause", ["Space"]),
  action("play.stop", "Playback", "Stop", ["K"]),
  action("play.forward", "Playback", "Play forward (repeat for 2×, 4×)", ["L"]),
  action("play.reverse", "Playback", "Play backward (repeat for 2×, 4×)", ["J"]),
  action("nav.frameBack", "Navigation", "Previous frame", ["ArrowLeft"]),
  action("nav.frameForward", "Navigation", "Next frame", ["ArrowRight"]),
  action("nav.secondBack", "Navigation", "Back one second", ["Shift+ArrowLeft"]),
  action("nav.secondForward", "Navigation", "Forward one second", ["Shift+ArrowRight"]),
  action("nav.start", "Navigation", "Go to the start of the timeline", ["Home"]),
  action("nav.end", "Navigation", "Go to the end of the timeline", ["End"]),

  action("mark.in", "Marking and placing", "Mark In", ["I"]),
  action("mark.out", "Marking and placing", "Mark Out", ["O"]),
  action("mark.clear", "Marking and placing", "Clear timeline In / Out", ["Alt+X"]),
  action("marker.add", "Marking and placing", "Add a marker at the playhead", ["M"]),
  action("edit.insert", "Marking and placing", "Insert source at the playhead", ["F9"]),
  action("edit.overwrite", "Marking and placing", "Overwrite with source at the playhead", ["F10"]),

  action("edit.undo", "Editing", "Undo", ["Ctrl+Z"]),
  action("edit.redo", "Editing", "Redo", ["Ctrl+Shift+Z", "Ctrl+Y"]),
  action("edit.split", "Editing", "Cut all tracks at the playhead", ["Ctrl+B"]),
  action("edit.copy", "Editing", "Copy selected clips", ["Ctrl+C"]),
  action("edit.paste", "Editing", "Paste clips at the playhead", ["Ctrl+V"]),
  action("edit.duplicate", "Editing", "Duplicate selected clips", ["Ctrl+D"]),
  action("edit.selectAll", "Editing", "Select all clips", ["Ctrl+A"]),
  action("edit.deselect", "Editing", "Deselect all (Esc always works)", []),
  action("edit.delete", "Editing", "Delete selected clips", ["Delete", "Backspace"]),
  action("edit.rippleDelete", "Editing", "Ripple delete selected clips", ["Shift+Delete", "Shift+Backspace"]),

  action("tool.select", "Timeline tools", "Selection tool", ["V", "A"]),
  action("tool.blade", "Timeline tools", "Blade tool (again: selection)", ["B"]),
  action("tool.slip", "Timeline tools", "Slip tool", ["Y"]),
  action("tool.slide", "Timeline tools", "Slide tool", ["U"]),
  action("tool.roll", "Timeline tools", "Roll tool", ["R"]),
  action("tool.snap", "Timeline tools", "Toggle snapping", ["N"]),

  action("view.zoomIn", "Timeline view", "Zoom in", ["=", "+"]),
  action("view.zoomOut", "Timeline view", "Zoom out", ["-"]),
  action("view.zoomFit", "Timeline view", "Fit the whole timeline", ["Shift+Z"]),

  action("pool.remove", "Media Pool", "Remove selected media from the project", ["Delete", "Backspace"], { pool: true }),
];

export type Action = (typeof ACTIONS)[number];
export type ActionId = Action["id"];
export type Keymap = Record<ActionId, string[]>;
export type Overrides = Partial<Record<ActionId, string[]>>;
export const actionById = (id: ActionId) => ACTIONS.find((a) => a.id === id)!;

// ---- presets

export type PresetId = "pirosman" | "resolve";

/**
 * DaVinci Resolve layout (Windows/Linux keys). Only mappings found in a reference:
 * [BMD] Blackmagic Design, "DaVinci Resolve 11 Menus and Keyboard Shortcuts" (Cmd = Ctrl),
 *       https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-15-Keyboard-Shortcuts.pdf
 * [21]  third-party "Resolve 21.1 Shortcuts" sheet citing the 21.1 Reference Manual (Sept 2026),
 *       https://davinciresolveclub.com/content/files/2026/09/davinci-resolve-21-1-keyboard-shortcuts-cheat-sheet.pdf
 * Page keys (Shift+2/4/6/8) come from third-party guides only; neither document lists them.
 * Entries equal to the Pirosman default (Space, J/K/L, arrows, Home/End, I/O, Alt+X, M, F9, F10,
 * Ctrl+Z/C/V/A, Ctrl+S, Ctrl+Shift+S, Shift+Z, B, N, Delete, Shift+Delete) need no override.
 */
const RESOLVE: Overrides = {
  "edit.redo": ["Ctrl+Shift+Z"], // BMD, 21
  "edit.split": ["Ctrl+B", "Ctrl+\\"], // BMD "Razor" and "Split clip"
  "edit.deselect": ["Ctrl+Shift+A"], // BMD "Deselect All"
  "tool.select": ["A"], // V selects the nearest edit point in Resolve
  "tool.slip": [], // Y is "Select clips forward" in Resolve
  "tool.slide": [], // U is "Edit point type" in Resolve
  "view.zoomIn": ["Ctrl+="], // BMD View > Zoom In
  "view.zoomOut": ["Ctrl+-"], // BMD View > Zoom Out
  "page.media": ["Shift+2"],
  "page.edit": ["Shift+4"],
  "page.color": ["Shift+6"],
  "page.deliver": ["Shift+8"],
  "page.revisions": [], // no Resolve equivalent; Shift+4 is the Edit page there
};

export const PRESETS: Record<PresetId, { label: string; overrides: Overrides }> = {
  pirosman: { label: "Pirosman (default)", overrides: {} },
  resolve: { label: "DaVinci Resolve style", overrides: RESOLVE },
};

/** Resolve commands that Pirosman Studio has no action for, so the preset leaves them out. */
export const RESOLVE_UNSUPPORTED: [string, string][] = [
  ["T", "Trim edit mode (use the Roll tool, or drag clip edges)"],
  ["W", "Dynamic trim"],
  ["E", "Extend edit to playhead"],
  ["Shift+[ / Shift+]", "Trim start / end to playhead"],
  [", / .", "Nudge the edit by frames"],
  ["Up / Down", "Previous / next edit point"],
  ["V", "Select nearest edit point"],
  ["Y / Alt+Y", "Select clips forward"],
  ["Shift+Up / Shift+Down", "Previous / next marker"],
  ["Alt+I / Alt+O", "Clear In or Out on its own"],
  ["X", "Mark clip"],
  ["F11 / F12", "Replace / place on top"],
  ["Shift+F11 / Shift+F12", "Fit to fill / append at end"],
  ["D", "Enable / disable clip"],
  ["Ctrl+Shift+L", "Toggle linked selection"],
  ["Ctrl+Shift+X", "Ripple cut"],
  ["Shift+J / Shift+L", "Fast reverse / fast forward"],
  ["Shift+3 / 5 / 7", "Cut, Fusion and Fairlight pages"],
];

// ---- chords

export interface KeyLike {
  key: string;
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

const MODIFIER_KEYS = ["Control", "Shift", "Alt", "Meta", "OS", "Super", "Hyper", "AltGraph", "CapsLock", "NumLock", "ScrollLock", "Dead", "Process", "Unidentified"];

export function chordFromEvent(e: KeyLike): string | null {
  if (MODIFIER_KEYS.includes(e.key)) return null;
  let key = e.key;
  let shift = e.shiftKey;
  const digit = /^Digit(\d)$/.exec(e.code);
  const letter = /^Key([A-Z])$/.exec(e.code);
  if (key === " ") key = "Space";
  // Shift+1 types "!": use the physical digit. Without Shift (or on 0, which types "=" on
  // German and Spanish layouts) the typed character is what the user pressed.
  else if (digit && shift && digit[1] !== "0") key = digit[1];
  else if (/^[a-z]$/i.test(key)) key = key.toUpperCase(); // follows AZERTY, Dvorak, …
  else if (letter && (key.length === 1 && (e.altKey || key.charCodeAt(0) > 127))) key = letter[1]; // non-Latin layouts
  else if (key.length === 1) shift = false; // punctuation already includes Shift
  return `${e.ctrlKey || e.metaKey ? "Ctrl+" : ""}${e.altKey ? "Alt+" : ""}${shift ? "Shift+" : ""}${key}`;
}

function parts(chord: string): { mods: string; key: string } {
  const m = /^((?:Ctrl\+|Alt\+|Shift\+)*)(.+)$/.exec(chord)!;
  return { mods: m[1], key: m[2] };
}

/** How a chord is shown in menus, tooltips and settings. */
export function chordLabel(chord: string): string {
  const { mods, key } = parts(chord);
  return mods + key.replace(/^Arrow/, "");
}

/** The chord as a native menu accelerator, or undefined when the menu toolkit cannot show it. */
export function accelerator(chord: string): string | undefined {
  const { key } = parts(chord);
  return /^([A-Z0-9]|F([1-9]|1\d|2[0-4])|Arrow(Left|Right|Up|Down)|Delete|Backspace|Home|End|PageUp|PageDown|Insert|Space|[=\-,./;'[\]\\`])$/.test(key) ? chord : undefined;
}

/** Why a chord cannot be assigned, or null when it can. */
export function reservedReason(chord: string): string | null {
  const { key } = parts(chord);
  if (["Escape", "Tab", "Enter", "ContextMenu"].includes(key)) return `${key} is used to move around and close dialogs.`;
  if (key === "F5" || key === "F12" || /^Ctrl\+(Shift\+)?(R|P)$/.test(chord) || /^Ctrl\+Shift\+I$/.test(chord)) return `${chordLabel(chord)} belongs to the web view (reload, print or developer tools).`;
  if (/^Alt\+(Shift\+)?(F4|Space|F1|F2)$/.test(chord) || /^Ctrl\+Alt\+(Shift\+)?(Delete|T)$/.test(chord) || chord === "Ctrl+W") return `${chordLabel(chord)} is an operating-system or window shortcut.`;
  return null;
}

// ---- keymap

export function resolveKeymap(preset: PresetId, overrides: Overrides): Keymap {
  return Object.fromEntries(ACTIONS.map((a) => [a.id, overrides[a.id] ?? PRESETS[preset].overrides[a.id] ?? a.keys])) as Keymap;
}

const sameScope = (a: Action, pool: boolean) => !!a.pool === pool;

export function actionFor(map: Keymap, chord: string, pool = false): ActionId | null {
  return ACTIONS.find((a) => sameScope(a, pool) && map[a.id].includes(chord))?.id ?? null;
}

/** Other actions in the same scope that already use `chord`. */
export function conflicts(map: Keymap, id: ActionId, chord: string): ActionId[] {
  const pool = !!actionById(id).pool;
  return ACTIONS.filter((a) => a.id !== id && sameScope(a, pool) && map[a.id].includes(chord)).map((a) => a.id);
}

/** Give `chord` to `id` (replacing or adding to its keys) and take it from every conflicting action. */
export function assign(preset: PresetId, overrides: Overrides, id: ActionId, chord: string, add = false): Overrides {
  const map = resolveKeymap(preset, overrides);
  const next: Overrides = { ...overrides, [id]: add ? [...map[id].filter((c) => c !== chord), chord] : [chord] };
  for (const other of conflicts(map, id, chord)) next[other] = map[other].filter((c) => c !== chord);
  return next;
}

/** Read the saved mapping; anything unrecognised is dropped rather than breaking the keyboard. */
export function parseStored(text: string): { preset: PresetId; overrides: Overrides } {
  const overrides: Overrides = {};
  let preset: PresetId = "pirosman";
  try {
    const raw = JSON.parse(text);
    if (raw?.preset === "resolve") preset = "resolve";
    for (const a of ACTIONS) {
      const v = raw?.overrides?.[a.id];
      if (Array.isArray(v)) overrides[a.id] = v.filter((c): c is string => typeof c === "string" && c.length > 0 && !reservedReason(c));
    }
  } catch { /* fall back to the defaults */ }
  return { preset, overrides };
}

// ---- when a shortcut may fire

export interface TargetInfo {
  tag: string;
  type?: string;
  editable?: boolean;
  role?: string | null;
}

const NON_TEXT_INPUTS = ["range", "checkbox", "radio", "button", "submit", "color", "file"];
const TEXT_EDITING = ["Ctrl+A", "Ctrl+C", "Ctrl+V", "Ctrl+X", "Ctrl+Z", "Ctrl+Y", "Ctrl+Shift+Z"];

/** Shortcuts stay quiet in dialogs and while typing; form controls keep their own keys. */
export function shortcutAllowed(a: Action, chord: string, target: TargetInfo, dialogOpen: boolean): boolean {
  if (dialogOpen) return false;
  const typing = !!target.editable || target.tag === "TEXTAREA" || (target.tag === "INPUT" && !NON_TEXT_INPUTS.includes(target.type ?? "text"));
  if (typing) return !!a.anywhere && chord.startsWith("Ctrl+") && !TEXT_EDITING.includes(chord);
  if (target.tag === "INPUT" || target.tag === "SELECT") return !!a.anywhere;
  // Adjusting a mixer fader must not delete the selected clips; playback keys still work.
  if (target.role === "slider" && (a.id === "edit.delete" || a.id === "edit.rippleDelete")) return false;
  return true;
}
