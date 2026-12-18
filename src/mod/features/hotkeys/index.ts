import { createModule } from "../module-manager/index.ts";
import { control, type Action } from "../utils/playback.ts";

export const defaults = {
  toggle: "Ctrl+Shift+Space",
  previous: "Ctrl+Shift+ArrowLeft",
  next: "Ctrl+Shift+ArrowRight",
} satisfies Partial<Record<Action, string>>;
export type Shortcut = keyof typeof defaults;
export const actions = Object.keys(defaults) as Shortcut[];
type Hotkeys = { enabled: boolean; bindings: typeof defaults };

export function combination(event: KeyboardEvent) {
  if (event.metaKey || event.isComposing || (!event.ctrlKey && !event.altKey)) return "";
  if (!/^(Key[A-Z]|Digit[0-9]|Space|Arrow(Left|Right|Up|Down))$/.test(event.code)) return "";
  return [event.ctrlKey && "Ctrl", event.altKey && "Alt", event.shiftKey && "Shift", event.code]
    .filter(Boolean).join("+");
}

export const hotkeys = createModule<Hotkeys>(
  "hotkeys",
  ({ enabled, bindings }) => ({
    enabled: enabled === true,
    bindings: bindings && actions.every((key) => typeof bindings[key] === "string" &&
      /^(Ctrl\+(Alt\+)?|Alt\+)(Shift\+)?(Key[A-Z]|Digit[0-9]|Space|Arrow(Left|Right|Up|Down))$/.test(bindings[key])) &&
      new Set(actions.map((key) => bindings[key])).size === actions.length ? bindings : defaults,
  }),
  ({ bindings }) => {
    function handle(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.composedPath().some((node) =>
        node instanceof HTMLElement && (node.isContentEditable ||
          node.matches("input, textarea, select, [role=textbox], [data-shortcut-recorder]")))) return;
      const combo = combination(event);
      const action = actions.find((key) => bindings[key] === combo);
      if (action && control(action)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("keydown", handle, true);
    return () => window.removeEventListener("keydown", handle, true);
  },
);
