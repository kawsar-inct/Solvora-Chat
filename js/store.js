import { ACCENTS } from "./config.js";

const NS = "codeen:";
export const store = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(NS + key);
      return v === null ? fallback : JSON.parse(v);
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(NS + key, JSON.stringify(value)); } catch { /* quota / private mode */ }
  },
  remove(key) {
    try { localStorage.removeItem(NS + key); } catch { /* ignore */ }
  },
};

export const defaults = {
  theme: "system",       // system | light | dark
  accent: "emerald",
  sound: true,
  desktopNotifications: false,
  time24h: false,
};

export const prefs = { ...defaults, ...store.get("prefs", {}) };

export function savePrefs(patch) {
  Object.assign(prefs, patch);
  store.set("prefs", prefs);
  applyAppearance();
}

const mq = window.matchMedia?.("(prefers-color-scheme: dark)");

export function resolvedTheme() {
  if (prefs.theme === "system") return mq?.matches ? "dark" : "light";
  return prefs.theme;
}

export function applyAppearance() {
  const root = document.documentElement;
  const theme = resolvedTheme();
  root.dataset.theme = theme;
  const accent = ACCENTS[prefs.accent] || ACCENTS.emerald;
  root.style.setProperty("--accent", accent.a);
  root.style.setProperty("--accent-2", accent.b);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#0b0f14" : "#f5f7fa");
}

mq?.addEventListener?.("change", () => { if (prefs.theme === "system") applyAppearance(); });

// Per-room "last read" markers (used for the global room unread dot)
export const reads = {
  get(uid, roomId) { return store.get(`read:${uid}:${roomId}`, 0); },
  set(uid, roomId, ms) { store.set(`read:${uid}:${roomId}`, ms); },
};
