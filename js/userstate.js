import { db, doc, onSnapshot, setDoc, updateDoc, serverTimestamp, arrayUnion, arrayRemove, deleteField, FieldPath } from "./firebase.js";
import { PATHS } from "./config.js";
import { state, emit } from "./state.js";
import { toast } from "./ui.js";
import { firebaseErrorMessage } from "./utils.js";
<<<<<<< HEAD
import { LIMITS } from "./config.js";
import { store } from "./store.js";
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

/**
 * Owner-only document: who you added as a contact, which chats you archived, which groups you ignore.
 * Only people in `contacts` (plus anyone who already messaged you) appear in your chat list.
 */
<<<<<<< HEAD
let unsub = null, unsubAdded = null;
=======
let unsub = null;
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
const ref = () => doc(db, PATHS.userState, state.user.uid);

export function listenUserState(uid) {
  stopUserState();
  unsub = onSnapshot(doc(db, PATHS.userState, uid), (snap) => {
    const x = snap.exists() ? snap.data() : {};
    state.contacts = new Set(Array.isArray(x.contacts) ? x.contacts : []);
    state.userState = {
      archived: x.archived && typeof x.archived === "object" ? x.archived : {},
      ignored: Array.isArray(x.ignored) ? x.ignored : [],
<<<<<<< HEAD
      starred: Array.isArray(x.starred) ? x.starred : [],
      muted: x.muted && typeof x.muted === "object" ? x.muted : {},
    };
    emit("userstate");
    // one-time per device: contacts added before the "added you" index existed get an entry now
    const flag = `addedByBackfill:${uid}`;
    if (state.contacts.size && !store.get(flag, false)) {
      store.set(flag, true);
      state.contacts.forEach((c) => markAddedBy(c, true));
    }
  }, (err) => console.warn("user_state listener", err));
  // who added me (needed so my stories/notes reach people who have me as a contact)
  unsubAdded = onSnapshot(doc(db, PATHS.addedBy, uid), (snap) => {
    state.addedBy = new Set(snap.exists() && Array.isArray(snap.data().by) ? snap.data().by : []);
    emit("userstate");
  }, (err) => console.warn("added_by listener", err));
}

export function stopUserState() {
  unsub?.(); unsub = null; unsubAdded?.(); unsubAdded = null;
  state.addedBy = new Set();
  state.contacts = new Set();
  state.userState = { archived: {}, ignored: [], starred: [], muted: {} };
=======
    };
    emit("userstate");
  }, (err) => console.warn("user_state listener", err));
}

export function stopUserState() {
  unsub?.(); unsub = null;
  state.contacts = new Set();
  state.userState = { archived: {}, ignored: [] };
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
}

const write = async (patch, what) => {
  try { await setDoc(ref(), { ...patch, updatedAt: serverTimestamp() }, { merge: true }); return true; }
  catch (e) { toast(`Couldn't ${what}: ${firebaseErrorMessage(e)}`, "error"); return false; }
};

export const isContact = (uid) => state.contacts.has(uid);
<<<<<<< HEAD
/** Tell the other person "X added you" (an owner-readable index) — failures here never block the contact itself. */
const markAddedBy = (uid, add) => setDoc(doc(db, PATHS.addedBy, uid), { by: add ? arrayUnion(state.user.uid) : arrayRemove(state.user.uid) }, { merge: true }).catch(() => {});
export const addContact = (uid) => {
  state.contacts = new Set([...state.contacts, uid]); emit("userstate");   // optimistic
  markAddedBy(uid, true);
=======
export const addContact = (uid) => {
  state.contacts = new Set([...state.contacts, uid]); emit("userstate");   // optimistic
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  return write({ contacts: arrayUnion(uid) }, "add contact");
};
export const removeContact = (uid) => {
  const n = new Set(state.contacts); n.delete(uid); state.contacts = n; emit("userstate");
<<<<<<< HEAD
  markAddedBy(uid, false);
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  return write({ contacts: arrayRemove(uid) }, "remove contact");
};

/** A chat is archived until something newer than the archive time arrives (then it pops back). */
export const archivedAt = (id) => state.userState.archived[id] || 0;
export const isArchived = (id, lastAt = 0) => !!archivedAt(id) && !(lastAt > archivedAt(id));
export const archiveChat = (id) => write({ archived: { [id]: Date.now() } }, "archive chat");
export async function unarchiveChat(id) {
  try { await updateDoc(ref(), new FieldPath("archived", id), deleteField()); } catch (e) { toast(firebaseErrorMessage(e), "error"); }
}
export const isIgnored = (id) => state.userState.ignored.includes(id);
export const setIgnored = (id, on) => write({ ignored: on ? arrayUnion(id) : arrayRemove(id) }, on ? "ignore" : "stop ignoring");
<<<<<<< HEAD

/* ---------- Starred messages (saved bookmarks) ---------- */
export const isStarred = (msgId) => state.userState.starred.some((s) => s.id === msgId);
/** entry = { id, text, name, target:{type,roomId,partnerId}, at } */
export async function toggleStar(entry) {
  const list = state.userState.starred;
  const next = isStarred(entry.id) ? list.filter((s) => s.id !== entry.id) : [{ ...entry, at: Date.now() }, ...list].slice(0, LIMITS.starredMax);
  state.userState.starred = next; emit("userstate");
  return write({ starred: next }, "update starred messages");
}

/* ---------- Mute for a while (1 h / 8 h / 1 week / always) ---------- */
export const mutedUntil = (id) => state.userState.muted[id] || 0;
export const isMuted = (id) => mutedUntil(id) > Date.now();
export const muteChat = (id, ms) => write({ muted: { [id]: ms === Infinity ? 8_640_000_000_000_000 : Date.now() + ms } }, "mute");
export async function unmuteChat(id) {
  try { await updateDoc(ref(), new FieldPath("muted", id), deleteField()); } catch (e) { toast(firebaseErrorMessage(e), "error"); }
}
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
