import { store, prefs } from "./store.js";
import { GIPHY_API_KEY, LIMITS } from "./config.js";

/** Only these CDNs may be embedded (also enforced by firestore.rules). */
export const GIF_HOST_RE = /^https:\/\/(?:i\.giphy\.com|media\d*\.giphy\.com|media\.tenor\.com|c\.tenor\.com)\//i;

export const safeGifUrl = (u) => (typeof u === "string" && u.length <= 400 && GIF_HOST_RE.test(u) ? u : "");

export const gifKey = () => (prefs.giphyKey || GIPHY_API_KEY || "").trim();

/**
 * Accepts a direct media URL, or a normal giphy.com page link
 * (https://giphy.com/gifs/some-title-AbC123) and converts it to the media URL.
 * Returns "" when the link isn't from a supported GIF host.
 */
export function normalizeGifLink(input = "") {
  const s = String(input).trim();
  if (!/^https:\/\//i.test(s)) return "";
  if (GIF_HOST_RE.test(s)) return safeGifUrl(s);
  try {
    const u = new URL(s);
    if (/(^|\.)giphy\.com$/i.test(u.hostname)) {
      const m = u.pathname.match(/\/(?:gifs|stickers|clips|media|embed)\/(?:[^/]*-)?([A-Za-z0-9]{8,})(?:\/|$)/);
      if (m) return `https://media.giphy.com/media/${m[1]}/giphy.gif`;
    }
  } catch { /* fall through */ }
  return "";
}

/* ---------- GIPHY ---------- */
const API = "https://api.giphy.com/v1/gifs";

function parse(json) {
  return (json?.data || []).map((g) => {
    const im = g.images || {};
    const send = im.downsized || im.fixed_width || im.original;
    const prev = im.fixed_width_small || im.fixed_width || send;
    const url = safeGifUrl(send?.url?.split("?")[0]);
    const preview = safeGifUrl(prev?.url?.split("?")[0]);
    if (!url || !preview) return null;
    return { id: g.id, title: g.title || "GIF", url, preview, w: Number(send.width) || 200, h: Number(send.height) || 200 };
  }).filter(Boolean);
}

export async function fetchGifs({ q = "", offset = 0, signal } = {}) {
  const key = gifKey();
  if (!key) throw Object.assign(new Error("no-key"), { code: "no-key" });
  const params = new URLSearchParams({ api_key: key, limit: "24", offset: String(offset), rating: "g" });
  let path = "trending";
  if (q) { path = "search"; params.set("q", q); params.set("lang", "en"); }
  const res = await fetch(`${API}/${path}?${params}`, { signal });
  if (res.status === 429) throw Object.assign(new Error("rate-limit"), { code: "rate-limit" });
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error("bad-key"), { code: "bad-key" });
  if (!res.ok) throw new Error(`GIF service error (${res.status})`);
  const json = await res.json();
  return { items: parse(json), total: json?.pagination?.total_count ?? 0 };
}

/* ---------- Recents ---------- */
export const recentGifs = () => (store.get("recentGifs", []) || []).filter((g) => safeGifUrl(g.url));
export function pushRecentGif(g) {
  const list = [{ url: g.url, w: g.w, h: g.h }, ...recentGifs().filter((x) => x.url !== g.url)].slice(0, LIMITS.gifRecent);
  store.set("recentGifs", list);
}
