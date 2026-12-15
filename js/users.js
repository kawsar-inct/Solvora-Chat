import { db, doc, getDoc, onSnapshot } from "./firebase.js";
import { PATHS, LIMITS } from "./config.js";
import { state, emit, on } from "./state.js";
import { toMs, safePhotoUrl, safeAvatarSrc, lastSeenLabel } from "./utils.js";

/**
 * Profiles are NOT listable any more: you only load the people you know —
 * yourself, your contacts, and anyone you already have a direct chat with.
 * Everyone else can be looked up one-by-one with fetchProfile().
 */
const watchers = new Map();   // uid -> unsubscribe
let offs = [];

export function normalizeProfile(id, x) {
  const googlePhoto = safePhotoUrl(x.userPhoto || "");
  const customPhoto = safeAvatarSrc(x.customPhoto || "");
  return {
    uid: id,
    userName: x.userName || "Anonymous",
    username: typeof x.username === "string" ? x.username : "",
    about: typeof x.about === "string" ? x.about : "",
    googlePhoto, customPhoto,
    userPhoto: customPhoto || googlePhoto,   // what avatars display
    status: x.status || "",
    phone: typeof x.phone === "string" ? x.phone : "",   // only present when the user chose to share it
    hideStatus: !!x.hideStatus,
    state: x.state || "offline",
    lastSeen: toMs(x.lastSeen),
    createdAt: toMs(x.createdAt),
  };
}

function put(uid, p) {
  state.users.set(uid, p);
  if (state.user && uid === state.user.uid) state.profile = p;
}

function watch(uid) {
  if (watchers.has(uid)) return;
  watchers.set(uid, onSnapshot(doc(db, PATHS.profiles, uid), (snap) => {
    if (snap.exists()) put(uid, normalizeProfile(uid, snap.data({ serverTimestamps: "estimate" })));
    else if (uid !== state.user?.uid) state.users.delete(uid);
    emit("users");
  }, (err) => { console.error("profile listener", err); emit("error", { scope: "profiles", err }); }));
}

function sync() {
  if (!state.user) return;
  const want = new Set([state.user.uid, ...state.contacts]);
  state.rooms.forEach((r) => r.partnerId && want.add(r.partnerId));
  want.forEach(watch);
  [...watchers.keys()].filter((u) => !want.has(u)).forEach((u) => { watchers.get(u)(); watchers.delete(u); });
}

export function listenUsers() {
  stopUsers();
  offs = [on("userstate", sync), on("rooms", sync)];
  sync();
}

export function stopUsers() {
  offs.forEach((f) => f()); offs = [];
  watchers.forEach((u) => u()); watchers.clear();
}

/** One-off profile read (cached). Returns the normalized profile or null. */
export async function fetchProfile(uid) {
  if (!uid) return null;
  const cached = state.users.get(uid);
  if (cached) return cached;
  try {
    const snap = await getDoc(doc(db, PATHS.profiles, uid));
    if (!snap.exists()) return null;
    const p = normalizeProfile(uid, snap.data({ serverTimestamps: "estimate" }));
    state.users.set(uid, p);
    return p;
  } catch { return null; }
}

export const fetchProfiles = (uids) => Promise.all([...new Set(uids)].map(fetchProfile));

export function isOnline(u) {
  if (!u) return false;
  if (u.hideStatus && u.uid !== state.user?.uid) return false;
  if (u.state !== "online") return false;
  return Date.now() - (u.lastSeen || 0) < LIMITS.onlineWindowMs;
}

export function presenceLabel(u) {
  if (!u) return "";
  if (u.hideStatus && u.uid !== state.user?.uid) return "";
  return isOnline(u) ? "Online" : lastSeenLabel(u.lastSeen);
}

/** Contacts that are online right now. */
export const onlineCount = () => [...state.contacts].filter((id) => isOnline(state.users.get(id))).length;

/** "@handle" or "" */
export const handleOf = (u) => (u?.username ? `@${u.username}` : "");
