import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { api, type RenderProgress, type RenderResult } from "./lib/api";
import { importPaths, openPathFlow, openProjectFlow, saveFlow, importFlow, confirmDiscard } from "./lib/actions";
import { attempt, prefs, projectDuration, run, useUI, type Page } from "./lib/store";
import { connect, setMyName, useCollab } from "./lib/collab";
import { RemoteCursors } from "./components/RemoteCursors";
import { DragGhost } from "./lib/dnd";
import { TooltipLayer } from "./lib/tooltip";
import { loadOfxCatalog } from "./lib/ofx";
import { ProjectHub } from "./hub/ProjectHub";
import { MenuBar, PageSwitcher, Toasts } from "./components/Chrome";
import { DialogHost } from "./components/Dialogs";
import { showContextMenu, showTextFieldMenu } from "./lib/contextMenu";
import { actionById, actionFor, chordFromEvent, shortcutAllowed, type ActionId } from "./lib/keymap";
import { keyLabels, useKeys } from "./lib/keys";
import { MediaWorkspace } from "./workspaces/MediaWorkspace";
import { EditWorkspace } from "./workspaces/EditWorkspace";
import { ColorWorkspace } from "./workspaces/ColorWorkspace";
import { RevisionsWorkspace } from "./workspaces/RevisionsWorkspace";
import { DeliverWorkspace } from "./workspaces/DeliverWorkspace";

const PAGES: Page[] = ["media", "edit", "color", "revisions", "deliver"];


/** Clipboard verbs shared by keys, the Edit menu and the clip context menu. */
async function clipboard(kind: string) {
  const s = useUI.getState();
  if (kind === "copy") {
    if (!s.selection.length) return;
    const n = await attempt(api.copyItems(s.selection));
    if (n) s.toast("info", `Copied ${n} item${n === 1 ? "" : "s"}`);
  } else if (kind === "paste") run(api.pasteItems(s.playhead));
  else if (kind === "duplicate" && s.selection.length) run(api.duplicateItems(s.selection));
}

const toSource = (detail: string) => window.dispatchEvent(new CustomEvent("pirosman-source", { detail }));

/** What each keyboard action does. Keys are assigned in lib/keymap.ts. */
async function perform(id: ActionId) {
  const s = useUI.getState();
  const v = s.view;
  if (!v) return;
  const timelineMarks = s.activeMonitor === "timeline" || (s.page !== "edit" && s.page !== "media");
  const total = projectDuration(v);
  const sec = Math.round(v.project.settings.frame_rate.num / v.project.settings.frame_rate.den);
  const seek = (f: number) => s.set({ playing: false, playhead: Math.max(0, Math.min(total, f)) });
  // J/L shuttle: repeating doubles the speed (1×, 2×, 4×).
  const shuttle = (dir: 1 | -1) => s.set(s.playing && s.shuttle * dir > 0 ? { shuttle: dir * Math.min(4, Math.abs(s.shuttle) * 2) } : { playing: true, shuttle: dir });
  switch (id) {
    case "file.new": if (await confirmDiscard()) s.set({ dialog: { kind: "new" } }); break;
    case "file.open": openProjectFlow(); break;
    case "file.save": saveFlow(false); break;
    case "file.saveAs": saveFlow(true); break;
    case "file.import": importFlow(); break;
    case "vcs.commit": if (v.path) s.set({ dialog: { kind: "commit" } }); else s.toast("info", "Save the project first: revisions live next to the .pirosman file."); break;
    case "help.shortcuts": s.set({ dialog: { kind: "shortcuts" } }); break;
    case "page.media": case "page.edit": case "page.color": case "page.revisions": case "page.deliver":
      s.set({ page: id.slice(5) as Page }); break;
    case "play.toggle": s.set({ playing: !s.playing, shuttle: 1 }); break;
    case "play.stop": s.set({ playing: false, shuttle: 1 }); break;
    case "play.forward": shuttle(1); break;
    case "play.reverse": shuttle(-1); break;
    case "nav.frameBack": seek(s.playhead - 1); break;
    case "nav.frameForward": seek(s.playhead + 1); break;
    case "nav.secondBack": seek(s.playhead - sec); break;
    case "nav.secondForward": seek(s.playhead + sec); break;
    case "nav.start": seek(0); break;
    case "nav.end": seek(total); break;
    case "mark.in":
      if (timelineMarks) run(api.setRange(s.playhead, v.project.mark_out != null && v.project.mark_out > s.playhead ? v.project.mark_out : null));
      else toSource("in");
      break;
    case "mark.out":
      if (timelineMarks) run(api.setRange(v.project.mark_in != null && v.project.mark_in < s.playhead ? v.project.mark_in : null, Math.max(1, s.playhead)));
      else toSource("out");
      break;
    case "mark.clear": run(api.setRange(null, null)); break;
    case "marker.add": run(api.addMarker(s.playhead)); break;
    case "edit.insert": toSource("insert"); break;
    case "edit.overwrite": toSource("overwrite"); break;
    case "edit.undo": if (v.undo_label) run(api.undo()); break;
    case "edit.redo": if (v.redo_label) run(api.redo()); break;
    case "edit.split": run(api.splitAt(s.playhead)); break;
    case "edit.copy": clipboard("copy"); break;
    case "edit.paste": clipboard("paste"); break;
    case "edit.duplicate": clipboard("duplicate"); break;
    case "edit.selectAll": s.set({ selection: v.project.tracks.flatMap((t) => t.clips.map((c) => c.id)) }); break;
    case "edit.deselect": s.set({ selection: [] }); break;
    case "edit.delete": if (s.selection.length) run(api.deleteClips(s.selection, false)); break;
    case "edit.rippleDelete": if (s.selection.length) run(api.deleteClips(s.selection, true)); break;
    case "tool.select": case "tool.blade": case "tool.slip": case "tool.slide": case "tool.roll": case "tool.snap":
      window.dispatchEvent(new CustomEvent("pirosman-tool", { detail: id })); break;
    case "view.zoomIn": s.set({ pxPerFrame: Math.min(24, s.pxPerFrame * 1.25) }); break;
    case "view.zoomOut": s.set({ pxPerFrame: Math.max(0.05, s.pxPerFrame / 1.25) }); break;
    case "view.zoomFit": window.dispatchEvent(new CustomEvent("pirosman-fit")); break;
    case "pool.remove": break; // handled by the Media Pool while it has focus
  }
}

function useGlobalKeys() {
  useEffect(() => {
    const h = (e: Event) => void clipboard((e as CustomEvent<string>).detail);
    window.addEventListener("pirosman-clip", h);
    return () => window.removeEventListener("pirosman-clip", h);
  }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const s = useUI.getState();
      if (!s.view || e.defaultPrevented || e.isComposing) return;
      const chord = chordFromEvent(e);
      if (!chord) return;
      const id = actionFor(useKeys.getState().map, chord) ?? (chord === "Escape" ? "edit.deselect" : null);
      if (!id) return;
      const action = actionById(id);
      // The Project Hub only takes the project-level shortcuts.
      if (s.screen === "hub" && !action.hub) return;
      const t = e.target as HTMLInputElement | null;
      if (!shortcutAllowed(action, chord, { tag: t?.tagName ?? "", type: t?.type, editable: t?.isContentEditable, role: t?.getAttribute?.("role") }, !!s.dialog)) {
        // A blocked file shortcut must not open the web view's own Save / Open page dialog.
        if (action.anywhere && chord.startsWith("Ctrl+") && s.dialog) e.preventDefault();
        return;
      }
      e.preventDefault();
      void perform(id);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
}

/** Replace the WebView's browser context menu with native menus everywhere. */
function useNativeContextMenu() {
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (e.defaultPrevented) return; // a component already showed its own menu
      const t = e.target as HTMLElement;
      if (t.closest("input:not([type=range]):not([type=checkbox]), textarea")) { showTextFieldMenu(e); return; }
      const s = useUI.getState();
      const v = s.view;
      const keys = keyLabels();
      showContextMenu(e, [
        { text: v?.undo_label ? `Undo ${v.undo_label}` : "Undo", accelerator: keys.accel("edit.undo"), enabled: !!v?.undo_label, action: () => run(api.undo()) },
        { text: v?.redo_label ? `Redo ${v.redo_label}` : "Redo", accelerator: keys.accel("edit.redo"), enabled: !!v?.redo_label, action: () => run(api.redo()) },
        "sep",
        { text: "Import media…", accelerator: keys.accel("file.import"), action: importFlow },
        { text: "Save", accelerator: keys.accel("file.save"), action: () => saveFlow(false) },
        "sep",
        { text: "Go to page", submenu: PAGES.map((p) => ({ text: p[0].toUpperCase() + p.slice(1), accelerator: keys.accel(`page.${p}`), checked: s.page === p, action: () => s.set({ page: p }) })) },
        { text: "Keyboard shortcuts", action: () => s.set({ dialog: { kind: "shortcuts" } }) },
      ]);
    };
    window.addEventListener("contextmenu", h);
    return () => window.removeEventListener("contextmenu", h);
  }, []);
}

function useBackendEvents() {
  useEffect(() => {
    const offs: Promise<() => void>[] = [];
    let refetch: ReturnType<typeof setTimeout> | undefined;
    offs.push(listen("media-updated", () => {
      clearTimeout(refetch);
      refetch = setTimeout(() => api.getView().then((v) => useUI.getState().setView(v)), 120);
    }));
    offs.push(listen<{ id: string; job: string; state: string; error?: string }>("media-job", (e) => {
      if (e.payload.state === "failed") useUI.getState().toast("error", `Preview proxy failed: ${e.payload.error}`);
    }));
    offs.push(listen<{ job: "export" | "preview"; progress: RenderProgress }>("render-progress", (e) => {
      const r = useUI.getState().render;
      if (r && r.job === e.payload.job) useUI.setState({ render: { ...r, progress: e.payload.progress } });
    }));
    offs.push(listen<{ job: "export" | "preview"; result: RenderResult; seconds: number }>("render-finished", (e) => {
      const s = useUI.getState();
      const r = s.render;
      if (e.payload.job === "preview") {
        useUI.setState({ render: null, previewFile: e.payload.result.output });
        s.toast("ok", `Preview rendered in ${e.payload.seconds.toFixed(1)} s — switch the monitor to Rendered`);
      } else if (r) {
        useUI.setState({ render: { ...r, result: e.payload.result, seconds: e.payload.seconds } });
        s.toast("ok", `Export finished: ${e.payload.result.output}`);
      }
    }));
    offs.push(listen<{ job: "export" | "preview"; error: string }>("render-failed", (e) => {
      const s = useUI.getState();
      if (e.payload.job === "preview") { useUI.setState({ render: null }); s.toast("error", `Preview render failed: ${e.payload.error}`); }
      else if (s.render) useUI.setState({ render: { ...s.render, error: e.payload.error } });
    }));
    offs.push(getCurrentWebview().onDragDropEvent((e) => {
      if (e.payload.type === "drop" && e.payload.paths.length) {
        const proj = e.payload.paths.find((p) => p.toLowerCase().endsWith(".pirosman"));
        if (proj) void openPathFlow(proj);
        else { useUI.setState({ screen: "editor" }); void importPaths(e.payload.paths); }
      }
    }));
    return () => { offs.forEach((p) => p.then((f) => f())); };
  }, []);
}

export default function App() {
  const view = useUI((s) => s.view);
  const page = useUI((s) => s.page);
  useGlobalKeys();
  useBackendEvents();
  useNativeContextMenu();
  useEffect(() => { api.getView().then((v) => useUI.getState().setView(v)).catch((e) => useUI.getState().toast("error", String(e))); }, []);
  // Describe installed OpenFX plugins in the background (cached; changed plugins are re-read).
  useEffect(() => { const t = setTimeout(() => void loadOfxCatalog(), 1500); return () => clearTimeout(t); }, []);
  // Start on the Project Hub, or reopen the last project if the user chose that in Settings.
  useEffect(() => {
    api.startupArgs().then(async (a) => {
      if (a.join && a.code) { useUI.setState({ screen: "editor" }); return; }
      if (prefs.get("startScreen", "hub") === "last") {
        const last = (await api.recentProjects().catch(() => []))[0];
        if (last?.exists) await openPathFlow(last.path);
      }
    }).catch(() => {});
  }, []);
  // FFmpeg ships with the app. If that copy is missing or damaged, explain it at start-up
  // instead of failing on the first import; a system fallback only earns a notice.
  useEffect(() => {
    api.ffmpegStatus().then((t) => {
      if (!t.found) { if (!useUI.getState().dialog) useUI.setState({ dialog: { kind: "ffmpeg" } }); }
      else if (t.warning) useUI.getState().toast("info", `Using a system FFmpeg because the bundled copy is unusable: ${t.warning}`);
    }).catch(() => {});
  }, []);
  // A second collaborator window is launched with --join/--code/--name: join straight away.
  useEffect(() => {
    api.startupArgs().then((a) => {
      if (!a.join || !a.code) return;
      if (a.name) setMyName(a.name);
      useCollab.setState({ mode: "live" });
      connect(a.join, a.code);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    const fit = () => {
      const s = useUI.getState();
      const lanes = document.querySelector(".tl-lanes") as HTMLElement | null;
      const d = projectDuration(s.view);
      if (lanes && d > 0) s.set({ pxPerFrame: Math.max(0.05, Math.min(24, (lanes.clientWidth - 40) / d)) });
    };
    window.addEventListener("pirosman-fit", fit);
    return () => window.removeEventListener("pirosman-fit", fit);
  }, []);

  const screen = useUI((s) => s.screen);
  if (screen === "hub") {
    return (
      <>
        <ProjectHub />
        <Toasts />
        <DialogHost />
        <TooltipLayer />
      </>
    );
  }
  return (
    <div className="app screen-enter">
      <MenuBar />
      {!view ? <div className="page"><div className="panel" /></div> : (
        <>
          {page === "media" && <MediaWorkspace />}
          {page === "edit" && <EditWorkspace />}
          {page === "color" && <ColorWorkspace />}
          {page === "revisions" && <RevisionsWorkspace />}
          {page === "deliver" && <DeliverWorkspace />}
        </>
      )}
      <PageSwitcher />
      <Toasts />
      <DialogHost />
      <RemoteCursors />
      <DragGhost />
      <TooltipLayer />
    </div>
  );
}
