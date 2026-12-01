// `npm test`: the import-free modules behind shortcuts, the fader, export formats and
// menu placement. Runs on Node's built-in test runner (Node 22.6+ can strip the types).
import assert from "node:assert/strict";
import { test } from "node:test";
import { extensionsFor, fitOutput } from "../src/lib/deliver.ts";
import { clampDb, dbToPos, FADER_MARKS, faderKey, posToDb } from "../src/lib/fader.ts";
import {
  accelerator, actionById, actionFor, ACTIONS, assign, chordFromEvent, chordLabel, conflicts, parseStored, PRESETS, reservedReason, resolveKeymap, shortcutAllowed,
  type PresetId,
} from "../src/lib/keymap.ts";
import { menuAnchor } from "../src/lib/menuAnchor.ts";

const key = (k: string, code: string, mods = "") => chordFromEvent({ key: k, code, ctrlKey: mods.includes("c"), metaKey: mods.includes("m"), altKey: mods.includes("a"), shiftKey: mods.includes("s") });

test("key events become chords", () => {
  assert.equal(key("z", "KeyZ", "cs"), "Ctrl+Shift+Z");
  assert.equal(key("s", "KeyS", "m"), "Ctrl+S", "Cmd/Meta counts as Ctrl");
  assert.equal(key("!", "Digit1", "s"), "Shift+1");
  assert.equal(key("?", "Slash", "s"), "?");
  assert.equal(key("+", "Equal", "s"), "+");
  assert.equal(key("=", "Equal"), "=");
  assert.equal(key("=", "Equal", "c"), "Ctrl+=");
  assert.equal(key(" ", "Space"), "Space");
  assert.equal(key("Delete", "Delete", "s"), "Shift+Delete");
  assert.equal(key("Backspace", "Backspace"), "Backspace");
  assert.equal(key("ArrowLeft", "ArrowLeft", "s"), "Shift+ArrowLeft");
  assert.equal(key("≈", "KeyX", "a"), "Alt+X");
  assert.equal(key("a", "KeyQ"), "A", "Latin layouts follow the typed letter");
  assert.equal(key("ი", "KeyI"), "I", "non-Latin layouts fall back to the physical key");
  assert.equal(key("Shift", "ShiftLeft", "s"), null);
  assert.equal(key("Dead", "Quote"), null);
  for (const superKey of ["OS", "Super", "Hyper", "AltGraph"]) assert.equal(key(superKey, "MetaLeft"), null, superKey);
  // German types "=" with Shift+0, French types "-" on the 6 key: the typed character wins.
  assert.equal(key("=", "Digit0", "s"), "=");
  assert.equal(key("-", "Digit6"), "-");
  assert.equal(key("1", "Digit1", "s"), "Shift+1", "French digits need Shift");
  assert.equal(key("\"", "Digit2", "s"), "Shift+2");
});

test("the default layout keeps the shortcuts the app shipped with", () => {
  const map = resolveKeymap("pirosman", {});
  const expected: Record<string, string> = {
    "Ctrl+N": "file.new", "Ctrl+O": "file.open", "Ctrl+S": "file.save", "Ctrl+Shift+S": "file.saveAs", "Ctrl+I": "file.import", "Ctrl+Shift+C": "vcs.commit", "?": "help.shortcuts",
    "Shift+1": "page.media", "Shift+2": "page.edit", "Shift+3": "page.color", "Shift+4": "page.revisions", "Shift+5": "page.deliver",
    Space: "play.toggle", K: "play.stop", L: "play.forward", J: "play.reverse", ArrowLeft: "nav.frameBack", ArrowRight: "nav.frameForward",
    "Shift+ArrowLeft": "nav.secondBack", "Shift+ArrowRight": "nav.secondForward", Home: "nav.start", End: "nav.end",
    I: "mark.in", O: "mark.out", "Alt+X": "mark.clear", M: "marker.add", F9: "edit.insert", F10: "edit.overwrite",
    "Ctrl+Z": "edit.undo", "Ctrl+Shift+Z": "edit.redo", "Ctrl+Y": "edit.redo", "Ctrl+B": "edit.split", "Ctrl+C": "edit.copy", "Ctrl+V": "edit.paste", "Ctrl+D": "edit.duplicate", "Ctrl+A": "edit.selectAll",
    Delete: "edit.delete", Backspace: "edit.delete", "Shift+Delete": "edit.rippleDelete", "Shift+Backspace": "edit.rippleDelete",
    A: "tool.select", V: "tool.select", B: "tool.blade", Y: "tool.slip", U: "tool.slide", R: "tool.roll", N: "tool.snap",
    "=": "view.zoomIn", "+": "view.zoomIn", "-": "view.zoomOut", "Shift+Z": "view.zoomFit",
  };
  for (const [chord, id] of Object.entries(expected)) assert.equal(actionFor(map, chord), id, chord);
  assert.equal(actionFor(map, "Delete", true), "pool.remove");
});

test("no layout has conflicting or reserved keys", () => {
  for (const preset of Object.keys(PRESETS) as PresetId[]) {
    const map = resolveKeymap(preset, {});
    for (const a of ACTIONS) {
      for (const chord of map[a.id]) {
        assert.deepEqual(conflicts(map, a.id, chord), [], `${preset}: ${a.id} ${chord}`);
        assert.equal(reservedReason(chord), null, `${preset}: ${chord}`);
        assert.ok(chord === "?" || chord === "+" || accelerator(chord), `${preset}: ${chord} shows in native menus`);
      }
    }
  }
});

test("the Resolve layout maps documented keys and frees the ones Resolve uses otherwise", () => {
  const map = resolveKeymap("resolve", {});
  assert.equal(actionFor(map, "Ctrl+\\"), "edit.split");
  assert.equal(actionFor(map, "Ctrl+="), "view.zoomIn");
  assert.equal(actionFor(map, "Shift+4"), "page.edit");
  assert.equal(actionFor(map, "Shift+8"), "page.deliver");
  assert.equal(actionFor(map, "Ctrl+Shift+A"), "edit.deselect");
  for (const freed of ["V", "Y", "U"]) assert.equal(actionFor(map, freed), null, freed);
});

test("reassigning moves a key, reports conflicts and can be undone by resetting", () => {
  const base = resolveKeymap("pirosman", {});
  assert.deepEqual(conflicts(base, "marker.add", "Ctrl+B"), ["edit.split"]);
  assert.deepEqual(conflicts(base, "pool.remove", "Ctrl+B"), [], "the pool has its own scope");
  const o = assign("pirosman", {}, "marker.add", "Ctrl+B");
  const map = resolveKeymap("pirosman", o);
  assert.deepEqual(map["marker.add"], ["Ctrl+B"]);
  assert.deepEqual(map["edit.split"], []);
  assert.equal(actionFor(map, "M"), null);
  const added = resolveKeymap("pirosman", assign("pirosman", {}, "marker.add", "Q", true));
  assert.deepEqual(added["marker.add"], ["M", "Q"]);
});

test("saved layouts survive a restart and damaged ones fall back to defaults", () => {
  const saved = { preset: "resolve" as const, overrides: assign("resolve", {}, "marker.add", "Q") };
  assert.deepEqual(parseStored(JSON.stringify(saved)), saved);
  for (const bad of ["", "{", "null", "[]", '{"preset":"nope","overrides":{"nope":["A"],"marker.add":"M"}}']) {
    assert.deepEqual(parseStored(bad), { preset: "pirosman", overrides: {} }, bad);
  }
  assert.deepEqual(parseStored('{"overrides":{"marker.add":["F5",7,"Q"]}}').overrides, { "marker.add": ["Q"] }, "reserved and non-text keys are dropped");
});

test("reserved keys are refused", () => {
  for (const c of ["Escape", "Tab", "Shift+Tab", "Enter", "F5", "F12", "Ctrl+R", "Ctrl+P", "Ctrl+W", "Alt+F4", "Alt+Space", "Ctrl+Alt+Delete"]) assert.ok(reservedReason(c), c);
  for (const c of ["R", "P", "Ctrl+B", "F9", "Delete", "?"]) assert.equal(reservedReason(c), null, c);
});

test("labels and native accelerators", () => {
  assert.equal(chordLabel("Shift+ArrowLeft"), "Shift+Left");
  assert.equal(accelerator("Ctrl+Shift+Z"), "Ctrl+Shift+Z");
  assert.equal(accelerator("Shift+ArrowLeft"), "Shift+ArrowLeft");
  for (const c of ["?", "+", "ი"]) assert.equal(accelerator(c), undefined, c);
});

test("shortcuts stay out of text fields and dialogs", () => {
  const undo = actionById("edit.undo"), save = actionById("file.save"), play = actionById("play.toggle");
  const text = { tag: "INPUT", type: "text" }, area = { tag: "TEXTAREA" }, slider = { tag: "INPUT", type: "range" }, body = { tag: "DIV" };
  assert.ok(shortcutAllowed(play, "Space", body, false));
  assert.ok(!shortcutAllowed(play, "Space", body, true), "dialog");
  assert.ok(!shortcutAllowed(save, "Ctrl+S", body, true), "file commands also wait for dialogs");
  for (const field of [text, area, { tag: "DIV", editable: true }]) {
    assert.ok(!shortcutAllowed(play, "Space", field, false));
    assert.ok(!shortcutAllowed(undo, "Ctrl+Z", field, false), "native text undo");
    assert.ok(shortcutAllowed(save, "Ctrl+S", field, false));
    assert.ok(!shortcutAllowed(save, "S", field, false), "a remapped plain letter never saves while typing");
    assert.ok(!shortcutAllowed(save, "Ctrl+V", field, false), "…nor on a text-editing chord");
  }
  assert.ok(!shortcutAllowed(play, "Space", slider, false));
  assert.ok(shortcutAllowed(save, "Ctrl+S", slider, false));
  const fader = { tag: "DIV", role: "slider" };
  assert.ok(!shortcutAllowed(actionById("edit.delete"), "Delete", fader, false), "no clip deletion from the fader");
  assert.ok(shortcutAllowed(play, "Space", fader, false));
});

test("fader travel is monotonic, reversible and puts 0 dB three quarters up", () => {
  assert.equal(dbToPos(-60), 0);
  assert.equal(dbToPos(0), 0.75);
  assert.equal(dbToPos(12), 1);
  let last = -1;
  for (let tenth = -600; tenth <= 120; tenth++) {
    const db = tenth / 10, pos = dbToPos(db);
    assert.ok(pos > last, `position rises at ${db}`);
    assert.equal(posToDb(pos), db);
    last = pos;
  }
  assert.equal(posToDb(-1), -60);
  assert.equal(posToDb(2), 12);
  assert.equal(clampDb(40), 12);
  assert.ok(FADER_MARKS.includes(0));
});

test("fader keys", () => {
  assert.equal(faderKey("ArrowUp", 0, false), 0.5);
  assert.equal(faderKey("ArrowDown", 0, true), -0.1);
  assert.equal(faderKey("PageDown", 0, false), -3);
  assert.equal(faderKey("Home", -23, false), 0);
  assert.equal(faderKey("End", 3, false), -60);
  assert.equal(faderKey("ArrowUp", 12, false), 12);
  assert.equal(faderKey(" ", 0, false), null);
});

test("export extensions follow the codecs", () => {
  assert.deepEqual(extensionsFor("av1", "aac"), ["mp4", "mkv"]);
  assert.deepEqual(extensionsFor("none", "flac"), ["flac"]);
  assert.deepEqual(extensionsFor("h264", "flac"), ["mp4", "mkv"]);
  assert.deepEqual(extensionsFor("h264", "pcm"), ["mov", "mkv"]);
  assert.equal(fitOutput("C:\\v\\cut.mov", "av1", "aac"), "C:\\v\\cut.mp4");
  assert.equal(fitOutput("/v/cut.mkv", "av1", "flac"), "/v/cut.mkv");
  assert.equal(fitOutput("/v/cut.m4a", "none", "flac"), "/v/cut.flac");
});

test("menus open at the pointer, inside the window", () => {
  const view = { width: 1600, height: 900 };
  assert.deepEqual(menuAnchor({ clientX: 120.4, clientY: 80.6 }, view), { x: 120, y: 81 });
  assert.deepEqual(menuAnchor({ clientX: 5000, clientY: -3 }, view), { x: 1600, y: 0 });
  const button = { getBoundingClientRect: () => ({ left: 40, bottom: 60 }) };
  assert.deepEqual(menuAnchor({ clientX: 0, clientY: 0, currentTarget: button }, view), { x: 40, y: 60 }, "keyboard activation");
  assert.deepEqual(menuAnchor({ clientX: 0, clientY: 0, currentTarget: {}, target: button }, view), { x: 40, y: 60 });
});
