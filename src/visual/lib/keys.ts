/** Shortcuts are text such as "mod+k" or, for two keys in a row, "g h". "mod" is Ctrl, or Command on a Mac. */
export const DEFAULT_KEYS = {
  palette: "mod+k",
  run: "mod+enter",
  copy: "alt+c",
  download: "mod+s",
  home: "g h",
  tools: "g t",
  customize: "g c",
  theme: "g d",
  help: "?",
  sidebar: "mod+\\",
};
export type KeyAction = keyof typeof DEFAULT_KEYS;

export const KEY_LABELS: Record<KeyAction, string> = {
  palette: "Open search",
  run: "Run again",
  copy: "Copy output",
  download: "Download output",
  home: "Go home",
  tools: "All categories",
  customize: "Open settings",
  theme: "Switch light and dark",
  help: "Show shortcuts",
  sidebar: "Narrow or widen the sidebar",
};

/** The browser handles these itself, so a page never sees them. */
const RESERVED = ["mod+w", "mod+t", "mod+n", "mod+r", "mod+shift+c", "mod+shift+i", "mod+shift+n", "mod+shift+t"];

export const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

type KeyPress = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

export function readCombo(event: KeyPress): string {
  const modified = event.altKey || event.ctrlKey || event.metaKey;
  // Alt changes the letter on many layouts, so read the physical key instead.
  const key = modified && /^(Key|Digit)/.test(event.code) ? event.code.replace(/Key|Digit/, "").toLowerCase() : event.key.toLowerCase();
  const shift = event.shiftKey && (key.length > 1 || /^[a-z\d]$/.test(key));
  return [(event.ctrlKey || event.metaKey) && "mod", event.altKey && "alt", shift && "shift", key].filter(Boolean).join("+");
}

const NAMES: Record<string, string> = { shift: "Shift", enter: "Enter", " ": "Space" };
export function showKeys(keys: string, mac: boolean): string {
  if (!keys) return "Not set";
  const names: Record<string, string> = { ...NAMES, mod: mac ? "⌘" : "Ctrl", alt: mac ? "⌥" : "Alt" };
  const part = (key: string) => names[key] ?? (key.length === 1 ? key.toUpperCase() : key);
  return keys
    .split(" ")
    .map((combo) => combo.split("+").map(part).join(" "))
    .join(" then ");
}

/** Why a combination cannot be used, or null when it can. */
export function keyProblem(combo: string, action: KeyAction, keys: Record<KeyAction, string>, mac: boolean): string | null {
  if (RESERVED.includes(combo)) return `The browser keeps ${showKeys(combo, mac)} for itself. Press something else.`;
  if (/^alt\+\d$/.test(combo)) return `${showKeys(combo, mac)} opens a bench tool. Press something else.`;
  const clash = (Object.keys(keys) as KeyAction[]).find(
    (other) => other !== action && (keys[other] === combo || keys[other].startsWith(`${combo} `)),
  );
  return clash ? `${showKeys(combo, mac)} is already used by “${KEY_LABELS[clash]}”. Press something else.` : null;
}
