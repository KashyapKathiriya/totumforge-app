import { useEffect, useState } from "react";

/** The time now, renewed while `active`. */
export function useNow(every: number, active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, every);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [every, active]);
  return now;
}

/** "4:05", "1:02:09", and tenths when asked. A countdown rounds up, so it shows 0:00 only at the end. */
export function showTime(ms: number, { tenths = false, up = false } = {}) {
  const value = Math.max(0, ms);
  const total = up || tenths ? Math.floor(value / 1000) : Math.ceil(value / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const text = `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(total % 60)}`;
  return tenths ? `${text}.${Math.floor((value % 1000) / 100)}` : text;
}

/* ---------- Sound ---------- */

let audio: AudioContext | null = null;
/** Browsers only allow sound after a click or key press, so call this from one. */
export function unlockSound() {
  if (typeof AudioContext === "undefined") return;
  audio ??= new AudioContext();
  void audio.resume();
}
export function chime() {
  if (!audio) return;
  const start = audio.currentTime;
  for (let i = 0; i < 6; i++) {
    const at = start + i * 0.3 + (i > 2 ? 0.3 : 0);
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = i % 3 === 2 ? 1175 : 880;
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.25);
  }
}

/* ---------- Countdown in the tab title ---------- */

const titles = new Map<string, string>();
let page = "";
let written = "";
export function setTitle(source: string, text: string | null) {
  if (text) titles.set(source, text);
  else titles.delete(source);
  // Anything this did not write is the page's own title, for example after moving to another page.
  if (document.title !== written) page = document.title;
  const [first] = titles.values();
  const next = first ? `${first} · ${page}` : page;
  if (first || document.title === written) document.title = next;
  written = first ? next : "";
}
