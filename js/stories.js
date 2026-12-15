import { db, collection, doc, addDoc, deleteDoc, updateDoc, onSnapshot, query, where, limit, serverTimestamp, arrayUnion } from "./firebase.js";
import { PATHS, LIMITS } from "./config.js";
import { state, emit } from "./state.js";
import { toMs } from "./utils.js";

/**
 * Stories & notes last 24 h. Each story stores an `audience` (your contacts at posting time + you);
 * Firestore rules only let people in that list read it, so it's private, not just hidden.
 */
let unsub = null;
let all = [];

const normalize = (d) => {
  const x = d.data({ serverTimestamps: "estimate" });
  return {
    id: d.id, userId: x.userId, userName: x.userName || "Someone", kind: x.kind || "text",
    text: x.text || "", bg: Number.isInteger(x.bg) ? x.bg : 0, image: typeof x.image === "string" && x.image.startsWith("data:image/") ? x.image : "",
    at: toMs(x.at) || Date.now(), expiresAt: Number(x.expiresAt) || 0,
    seenBy: Array.isArray(x.seenBy) ? x.seenBy : [],
  };
};

export function startStoryListeners(uid) {
  stopStoryListeners();
  unsub = onSnapshot(query(collection(db, PATHS.stories), where("audience", "array-contains", uid), limit(300)), (snap) => {
    all = snap.docs.map(normalize);
    refreshStories();
  }, (err) => console.warn("stories listener", err));
}
export function stopStoryListeners() { unsub?.(); unsub = null; all = []; state.stories = []; }

/** Re-apply expiry / blocks (called on a timer too). */
export function refreshStories() {
  const now = Date.now();
  state.stories = all.filter((s) => s.expiresAt > now && !state.blocked.has(s.userId)).sort((a, b) => a.at - b.at);
  emit("stories");
}

/** Map userId -> their active stories (oldest first), excluding notes. */
export function storiesByUser() {
  const m = new Map();
  state.stories.filter((s) => s.kind !== "note").forEach((s) => { if (!m.has(s.userId)) m.set(s.userId, []); m.get(s.userId).push(s); });
  return m;
}
export const noteOf = (uid) => [...state.stories].reverse().find((s) => s.userId === uid && s.kind === "note") || null;
export const hasUnseen = (list) => list.some((s) => s.userId !== state.user.uid && !s.seenBy.includes(state.user.uid));

export async function postStory({ kind = "text", text = "", bg = 0, image = "" }) {
  const uid = state.user.uid;
  text = text.trim().slice(0, kind === "note" ? LIMITS.noteLength : LIMITS.storyLength);
  if (kind !== "image" && !text) throw new Error("Write something first.");
  if (kind === "image" && !image) throw new Error("Choose a picture first.");
  const audience = [...new Set([uid, ...[...state.contacts].filter((c) => !state.blocked.has(c))])].slice(0, 500);
  const data = {
    userId: uid, userName: state.profile?.userName || state.user.displayName || "Someone", kind, text, bg,
    at: serverTimestamp(), expiresAt: Date.now() + LIMITS.storyTtlMs, audience, seenBy: [],
  };
  if (image) data.image = image;
  await addDoc(collection(db, PATHS.stories), data);
}

export const deleteStory = (id) => deleteDoc(doc(db, PATHS.stories, id));

export function markSeen(s) {
  const uid = state.user?.uid;
  if (!uid || s.userId === uid || s.seenBy.includes(uid)) return;
  s.seenBy = [...s.seenBy, uid];
  updateDoc(doc(db, PATHS.stories, s.id), { seenBy: arrayUnion(uid) }).catch(() => {});
}
