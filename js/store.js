import { ACCENTS, THEMES } from "./config.js";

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
  // layout & look
  sidebarCollapsed: false,   // desktop: collapse the left bar to an icon rail
  fontSize: "md",            // sm | md | lg
  density: "cozy",           // cozy | compact
  wallpaper: "none",         // none | dots | grid | aurora
  reduceMotion: false,
  // chat behaviour
  enterToSend: true,         // false = Ctrl/⌘+Enter sends
  autoplayGifs: true,
  bigEmoji: true,
  spellcheck: true,
  giphyKey: "",              // optional personal GIPHY key
  // privacy (device-level)
  sendTyping: true,
  readReceipts: true,
  // notifications
  notifyPreview: true,
  muteGlobal: false,
<<<<<<< HEAD
  storiesContactsOnly: false, // true = stories only reach people YOU added
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
};

export const prefs = { ...defaults, ...store.get("prefs", {}) };

export function savePrefs(patch) {
  Object.assign(prefs, patch);
  store.set("prefs", prefs);
  applyAppearance();
}

export function resetPrefs() {
  Object.keys(prefs).forEach((k) => delete prefs[k]);
  Object.assign(prefs, defaults);
  store.set("prefs", prefs);
  applyAppearance();
}

const mq = window.matchMedia?.("(prefers-color-scheme: dark)");

export function resolvedTheme() {
  if (prefs.theme === "system") return mq?.matches ? "dark" : "light";
  return THEMES[prefs.theme] ? prefs.theme : "dark";
}
export const themeKind = () => (THEMES[resolvedTheme()]?.dark ? "dark" : "light");

export function applyAppearance() {
  const root = document.documentElement;
  const theme = resolvedTheme();
  root.dataset.theme = theme;
  root.dataset.kind = themeKind();
  root.dataset.font = prefs.fontSize;
  root.dataset.density = prefs.density;
  root.dataset.wall = prefs.wallpaper;
  root.dataset.motion = prefs.reduceMotion ? "reduce" : "full";
  const accent = ACCENTS[prefs.accent] || ACCENTS.emerald;
  root.style.setProperty("--accent", accent.a);
  root.style.setProperty("--accent-2", accent.b);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEMES[theme]?.preview[0] || "#0b0f14");
}

mq?.addEventListener?.("change", () => { if (prefs.theme === "system") applyAppearance(); });

// Per-room "last read" markers (used for the global room unread dot)
export const reads = {
  get(uid, roomId) { return store.get(`read:${uid}:${roomId}`, 0); },
  set(uid, roomId, ms) { store.set(`read:${uid}:${roomId}`, ms); },
};
