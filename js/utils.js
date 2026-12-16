import { LIMITS } from "./config.js";

/* ---------- DOM helpers ---------- */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Tiny hyperscript: el("div", {class:"x", onclick}, child, "text") */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

/* ---------- Text safety & formatting ---------- */
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s = "") => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

const URL_RE = /\bhttps?:\/\/(?:(?!&(?:quot|#39|lt|gt);)[^\s<])+/gi;

/**
 * Chat-safe mini-markdown. Input is escaped FIRST, so the output can only
 * contain the tags generated below.
 *  **bold**  *italic*  ~~strike~~  `code`  ```block```  and auto-links.
 */
export function formatText(raw = "", term = "") {
  const stash = [];
  const hold = (html) => `\u0000${stash.push(html) - 1}\u0000`;
  let s = escapeHtml(raw);

  s = s.replace(/```([\s\S]*?)```/g, (_, c) => hold(`<pre><code>${c.replace(/^\n/, "")}</code></pre>`));
  s = s.replace(/`([^`\n]+)`/g, (_, c) => hold(`<code>${c}</code>`));
  s = s.replace(URL_RE, (m) => {
    let url = m, trail = "";
    const t = url.match(/[.,;:!?)\]*~]+$/);
    if (t) { trail = t[0]; url = url.slice(0, -trail.length); }
    return hold(`<a href="${url}" target="_blank" rel="noopener noreferrer nofollow">${url}</a>`) + trail;
  });
  s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,!?:;])/g, "$1<em>$2</em>");
  s = s.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
  s = s.replace(/\n/g, "<br>");
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[+i]);

  if (term) {
    const re = new RegExp(`(<[^>]+>)|(${escapeRegExp(escapeHtml(term))})`, "gi");
    s = s.replace(re, (m, tag, hit) => (tag ? tag : `<mark>${hit}</mark>`));
  }
  return s;
}

export const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Emoji-only messages are rendered large. */
export function isEmojiOnly(text = "") {
  const t = text.trim();
  if (!t || t.length > 24) return false;
  return /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s)+$/u.test(t) && /\p{Extended_Pictographic}/u.test(t);
}

export function safePhotoUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.href : "";
  } catch { return ""; }
}

/** Avatar sources: https URLs (Google) or small inline image data-URLs (custom upload). */
export function safeAvatarSrc(url) {
  if (typeof url !== "string" || !url) return "";
  if (url.length <= 60_000 && /^data:image\/(?:png|jpe?g|webp);base64,[a-z0-9+/=]+$/i.test(url)) return url;
  return safePhotoUrl(url);
}

/* ---------- Usernames (@handles) & phone ---------- */
const RESERVED_HANDLES = new Set(["admin", "administrator", "support", "help", "root", "system", "mod", "moderator", "staff", "official", "codeen", "everyone", "global", "here", "me", "you", "null", "undefined"]);
export const normalizeHandle = (s = "") => String(s).trim().replace(/^@+/, "").toLowerCase();

/** Returns an error message, or "" when the handle is acceptable. Keep in sync with firestore.rules. */
export function validateHandle(h) {
  if (!h) return "Enter a username.";
  if (h.length < 3) return "Use at least 3 characters.";
  if (h.length > 20) return "Use 20 characters or fewer.";
  if (!/^[a-z]/.test(h)) return "Start with a letter.";
  if (!/^[a-z0-9_.]+$/.test(h)) return "Only letters, numbers, dots and underscores.";
  if (RESERVED_HANDLES.has(h)) return "That username is reserved.";
  return "";
}

/** "" for empty input, otherwise "+8801712345678"-style digits. Throws a friendly Error when invalid. */
export function normalizePhone(raw = "") {
  const s = String(raw).trim();
  if (!s) return "";
  if (!/^\+?[\d\s().-]+$/.test(s)) throw new Error("Phone numbers can only contain digits, spaces and + ( ) - .");
  const digits = s.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) throw new Error("Enter a valid phone number, 7–15 digits (e.g. +8801712345678).");
  return (s.startsWith("+") ? "+" : "") + digits;
}

export const fmtDuration = (s = 0) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const isEmailLike = (s = "") => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/** One-line description of a message, for sidebar / reply / notification previews. */
export const previewText = (m) =>
<<<<<<< HEAD
  m.deleted ? "Message deleted" : m.text || (m.poll ? `📊 ${m.poll.q}` : m.sticker ? "🎭 Sticker" : m.gif ? "🎞️ GIF" : m.audio ? "🎤 Voice message" : m.image ? "📷 Photo" : "");
=======
  m.deleted ? "Message deleted" : m.text || (m.sticker ? "🎭 Sticker" : m.gif ? "🎞️ GIF" : m.audio ? "🎤 Voice message" : m.image ? "📷 Photo" : "");
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

/* ---------- Names & colours ---------- */
export function initials(name = "?") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function hashHue(str = "") {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h % 360;
}

/* ---------- Time ---------- */
export const toDate = (ts) => (ts?.toDate ? ts.toDate() : ts instanceof Date ? ts : ts ? new Date(ts) : null);
export const toMs = (ts) => toDate(ts)?.getTime() ?? 0;

export function formatTime(d, h24 = false) {
  if (!d) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: !h24 });
}

export function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function formatDayLabel(d) {
  const now = new Date();
  if (sameDay(d, now)) return "Today";
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (sameDay(d, y)) return "Yesterday";
  const diffDays = (now - d) / 86_400_000;
  if (diffDays < 6) return d.toLocaleDateString([], { weekday: "long" });
  return d.toLocaleDateString([], { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}

/** Compact time for sidebar rows. */
export function formatShort(ms, h24 = false) {
  if (!ms) return "";
  const d = new Date(ms);
  const now = new Date();
  if (sameDay(d, now)) return formatTime(d, h24);
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (sameDay(d, y)) return "Yesterday";
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
}

export function lastSeenLabel(ms) {
  if (!ms) return "Offline";
  const diff = Date.now() - ms;
  if (diff < 60_000) return "Last seen just now";
  if (diff < 3_600_000) return `Last seen ${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `Last seen ${Math.floor(diff / 3_600_000)}h ago`;
  return `Last seen ${new Date(ms).toLocaleDateString([], { day: "numeric", month: "short" })}`;
}

/* ---------- Function helpers ---------- */
export function debounce(fn, ms = 200) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function throttle(fn, ms = 200) {
  let last = 0;
  return (...a) => {
    const now = Date.now();
    if (now - last >= ms) { last = now; fn(...a); }
  };
}

/** Coalesce many calls into one per animation frame. */
export function rafBatch(fn) {
  let queued = false;
  return () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fn(); });
  };
}

/* ---------- Images ---------- */
export function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read this image.")); };
    img.src = url;
  });
}

/** Resize + re-encode an image so it fits comfortably inside a Firestore document. */
export async function compressImage(file, maxLen = LIMITS.maxImageDataLength) {
  if (!file.type.startsWith("image/")) throw new Error("Only image files are supported.");
  if (file.size > LIMITS.maxImageBytes) throw new Error("Image is too large (max 8 MB).");
  const img = await loadImage(file);
  let maxDim = LIMITS.imageMaxDimension;
  let quality = 0.82;
  for (let attempt = 0; attempt < 8; attempt++) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const data = canvas.toDataURL("image/jpeg", quality);
    if (data.length <= maxLen) return data;
    quality = Math.max(0.5, quality - 0.1);
    maxDim = Math.round(maxDim * 0.8);
  }
  throw new Error("Image could not be compressed enough. Try a smaller one.");
}

/* ---------- Misc ---------- */
export function firebaseErrorMessage(err) {
  const code = err?.code || "";
  const map = {
<<<<<<< HEAD
    "permission-denied": "Permission denied. If you just updated the app, deploy the latest rules: firebase deploy --only firestore:rules",
=======
    "permission-denied": "You don't have permission to do that. Check the Firestore rules.",
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    "unavailable": "You appear to be offline. We'll retry automatically.",
    "unauthenticated": "Please sign in again.",
    "auth/popup-blocked": "Your browser blocked the sign-in popup.",
    "auth/network-request-failed": "Network error. Check your connection.",
    "auth/unauthorized-domain": "This domain isn't authorised in Firebase Auth settings.",
    "failed-precondition": "A required Firestore index is missing or another tab holds the cache.",
  };
  return map[code] || err?.message || "Something went wrong.";
}

export function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const ta = el("textarea", { style: "position:fixed;opacity:0" });
  ta.value = text;
  document.body.append(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
  return Promise.resolve();
}
