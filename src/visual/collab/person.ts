import { newId } from "@/visual/views/saved";

/** How you appear to others. Kept on this device and sent only into documents you share. */
const KEY = "totumforge.person";
/** Each holds white text at 4.5:1 or better. */
export const COLORS = ["#b4232a", "#9a4a00", "#6d5c00", "#1f7a3a", "#00705c", "#1262a8", "#4b4fc4", "#8b3fa8", "#a8326b"];

export interface Me {
  name: string;
  color: string;
}

export function me(): Me {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "") as Me;
    if (typeof saved.name === "string" && COLORS.includes(saved.color)) return saved;
  } catch {
    // Nothing saved yet.
  }
  const id = newId();
  const fresh = { name: `Guest ${id.slice(-3).toUpperCase()}`, color: COLORS[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length] };
  localStorage.setItem(KEY, JSON.stringify(fresh));
  return fresh;
}
export const saveMe = (next: Me) => localStorage.setItem(KEY, JSON.stringify(next));
