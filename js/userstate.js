import { db, doc, onSnapshot, setDoc, updateDoc, serverTimestamp, arrayUnion, arrayRemove, deleteField, FieldPath } from "./firebase.js";
import { PATHS } from "./config.js";
import { state, emit } from "./state.js";
import { toast } from "./ui.js";
import { firebaseErrorMessage } from "./utils.js";

/**
 * Owner-only document: who you added as a contact, which chats you archived, which groups you ignore.
 * Only people in `contacts` (plus anyone who already messaged you) appear in your chat list.
 */
let unsub = null;
const ref = () => doc(db, PATHS.userState, state.user.uid);

export function listenUserState(uid) {
  stopUserState();
  unsub = onSnapshot(doc(db, PATHS.userState, uid), (snap) => {
    const x = snap.exists() ? snap.data() : {};
    state.contacts = new Set(Array.isArray(x.contacts) ? x.contacts : []);
    state.userState = {
      archived: x.archived && typeof x.archived === "object" ? x.archived : {},
      ignored: Array.isArray(x.ignored) ? x.ignored : [],
    };
    emit("userstate");
  }, (err) => console.warn("user_state listener", err));
}

export function stopUserState() {
  unsub?.(); unsub = null;
  state.contacts = new Set();
  state.userState = { archived: {}, ignored: [] };
}

const write = async (patch, what) => {
  try { await setDoc(ref(), { ...patch, updatedAt: serverTimestamp() }, { merge: true }); return true; }
  catch (e) { toast(`Couldn't ${what}: ${firebaseErrorMessage(e)}`, "error"); return false; }
};

export const isContact = (uid) => state.contacts.has(uid);
export const addContact = (uid) => {
  state.contacts = new Set([...state.contacts, uid]); emit("userstate");   // optimistic
  return write({ contacts: arrayUnion(uid) }, "add contact");
};
export const removeContact = (uid) => {
  const n = new Set(state.contacts); n.delete(uid); state.contacts = n; emit("userstate");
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
