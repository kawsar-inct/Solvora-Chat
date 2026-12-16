import { db, collection, doc, addDoc, deleteDoc, updateDoc, onSnapshot, query, where, limit, serverTimestamp, arrayUnion } from "./firebase.js";
<<<<<<< HEAD
import { prefs } from "./store.js";
import { PATHS, LIMITS } from "./config.js";
import { state, emit, on } from "./state.js";
=======
import { PATHS, LIMITS } from "./config.js";
import { state, emit } from "./state.js";
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
import { toMs } from "./utils.js";

/**
 * Stories & notes last 24 h. Each story stores an `audience` (your contacts at posting time + you);
 * Firestore rules only let people in that list read it, so it's private, not just hidden.
 */
<<<<<<< HEAD
let unsub = null, offState = null, syncing = false;
=======
let unsub = null;
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
let all = [];

const normalize = (d) => {
  const x = d.data({ serverTimestamps: "estimate" });
  return {
    id: d.id, userId: x.userId, userName: x.userName || "Someone", kind: x.kind || "text",
    text: x.text || "", bg: Number.isInteger(x.bg) ? x.bg : 0, image: typeof x.image === "string" && x.image.startsWith("data:image/") ? x.image : "",
    at: toMs(x.at) || Date.now(), expiresAt: Number(x.expiresAt) || 0,
    seenBy: Array.isArray(x.seenBy) ? x.seenBy : [],
<<<<<<< HEAD
    audience: Array.isArray(x.audience) ? x.audience : [],
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  };
};

export function startStoryListeners(uid) {
  stopStoryListeners();
  unsub = onSnapshot(query(collection(db, PATHS.stories), where("audience", "array-contains", uid), limit(300)), (snap) => {
    all = snap.docs.map(normalize);
    refreshStories();
<<<<<<< HEAD
    syncStoryAudience();
  }, (err) => console.warn("stories listener", err));
  offState = on("userstate", () => syncStoryAudience());
}
export function stopStoryListeners() { unsub?.(); unsub = null; offState?.(); offState = null; all = []; state.stories = []; }

/**
 * Who should see my stories: the people I added, plus people who added me (so it works even when only one side
 * has added the other). Turn the second part off with Settings → Privacy → "Only people I added".
 */
export function storyAudience() {
  const me = state.user.uid;
  const set = new Set([me]);
  state.contacts.forEach((c) => set.add(c));
  if (!prefs.storiesContactsOnly) state.addedBy.forEach((c) => set.add(c));
  state.blocked.forEach((b) => set.delete(b));
  return [...set].slice(0, 500);
}

/** Contacts change over time: top up the audience of my still-active stories and notes so new contacts see them too. */
export async function syncStoryAudience() {
  if (syncing || !state.user) return;
  const me = state.user.uid, now = Date.now(), want = storyAudience();
  const jobs = all.filter((s) => s.userId === me && s.expiresAt > now)
    .map((s) => ({ s, missing: want.filter((u) => !s.audience.includes(u)) }))
    .filter((j) => j.missing.length && j.s.audience.length + j.missing.length <= 500);
  if (!jobs.length) return;
  syncing = true;
  try { await Promise.all(jobs.map((j) => updateDoc(doc(db, PATHS.stories, j.s.id), { audience: arrayUnion(...j.missing) }))); }
  catch (e) { console.warn("story audience sync", e); }
  finally { syncing = false; }
}
=======
  }, (err) => console.warn("stories listener", err));
}
export function stopStoryListeners() { unsub?.(); unsub = null; all = []; state.stories = []; }
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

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
<<<<<<< HEAD
  const audience = storyAudience();
  if (kind === "note") {   // one note at a time: a new note replaces the old one
    await Promise.allSettled(state.stories.filter((s) => s.userId === uid && s.kind === "note").map((s) => deleteDoc(doc(db, PATHS.stories, s.id))));
  }
=======
  const audience = [...new Set([uid, ...[...state.contacts].filter((c) => !state.blocked.has(c))])].slice(0, 500);
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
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
