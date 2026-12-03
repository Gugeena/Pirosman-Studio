// Native OS context menus (Tauri menu API) instead of the WebView's browser menu.
import { LogicalPosition } from "@tauri-apps/api/dpi";
import { Menu, type CheckMenuItemOptions, type MenuItemOptions, type PredefinedMenuItemOptions, type SubmenuOptions } from "@tauri-apps/api/menu";
import { menuAnchor, type AnchorSource } from "./menuAnchor";

export type CtxItem =
  | "sep"
  | { text: string; action: () => void; enabled?: boolean; accelerator?: string; checked?: boolean }
  | { text: string; submenu: CtxItem[]; enabled?: boolean };

type Native = MenuItemOptions | CheckMenuItemOptions | PredefinedMenuItemOptions | SubmenuOptions;

function toNative(items: CtxItem[], accelerators: boolean): Native[] {
  return items.map((it): Native => {
    if (it === "sep") return { item: "Separator" };
    if ("submenu" in it) return { text: it.text, enabled: it.enabled ?? true, items: toNative(it.submenu, accelerators) } as SubmenuOptions;
    const base = { text: it.text, enabled: it.enabled ?? true, accelerator: accelerators ? it.accelerator : undefined, action: () => it.action() };
    return it.checked === undefined ? base : { ...base, checked: it.checked };
  });
}

let open = false;

/**
 * Open a native menu where the event happened. Without an explicit position the toolkit
 * asks for the pointer itself, which on Linux (Wayland) lands far from the cursor.
 */
async function popupAt(e: AnchorSource, build: () => Promise<Menu>) {
  if (open) return;
  open = true;
  // Read the event before any await: React clears currentTarget once the handler returns.
  const { x, y } = menuAnchor(e, { width: window.innerWidth, height: window.innerHeight });
  try {
    await (await build()).popup(new LogicalPosition(x, y));
  } finally {
    open = false;
  }
}

/** Show a native context menu at the pointer. Call from an onContextMenu handler. */
export async function showContextMenu(e: AnchorSource & { preventDefault(): void; stopPropagation(): void }, items: CtxItem[]) {
  e.preventDefault();
  e.stopPropagation();
  // An accelerator the native toolkit cannot parse must not cost the user the whole menu.
  await popupAt(e, () => Menu.new({ items: toNative(items, true) }).catch(() => Menu.new({ items: toNative(items, false) })));
}

/** Standard edit menu for text fields. */
export const textFieldItems = (): Native[] => [
  { item: "Undo" },
  { item: "Redo" },
  { item: "Separator" },
  { item: "Cut" },
  { item: "Copy" },
  { item: "Paste" },
  { item: "Separator" },
  { item: "SelectAll" },
];

export async function showTextFieldMenu(e: MouseEvent) {
  e.preventDefault();
  await popupAt(e, () => Menu.new({ items: textFieldItems() }));
}
