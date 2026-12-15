import { db, collection, doc, query, where, onSnapshot, setDoc, deleteDoc, serverTimestamp } from "./firebase.js";
import { PATHS } from "./config.js";
import { state, emit } from "./state.js";
import { toast } from "./ui.js";
import { firebaseErrorMessage } from "./utils.js";

let unsub = null;

const blockRef = (other) => doc(db, PATHS.blocks, `${state.user.uid}__${other}`);

export const isBlocked = (uid) => !!uid && state.blocked.has(uid);

export function listenBlocks(uid) {
  stopBlocks();
  unsub = onSnapshot(
    query(collection(db, PATHS.blocks), where("blocker", "==", uid)),
    (snap) => {
      state.blocked = new Set(snap.docs.map((d) => d.data().blocked).filter(Boolean));
      emit("blocks");
    },
    (err) => console.warn("blocks listener", err),
  );
}

export function stopBlocks() {
  unsub?.(); unsub = null;
  state.blocked = new Set();
}

/**
 * Blocking is enforced server-side: firestore.rules reject new DM messages / room updates from a
 * user the recipient has blocked. The blocked person is not notified.
 */
export async function blockUser(other) {
  if (!state.user || !other || other === state.user.uid) return false;
  state.blocked = new Set([...state.blocked, other]);
  emit("blocks");
  try {
    await setDoc(blockRef(other), { blocker: state.user.uid, blocked: other, at: serverTimestamp() });
    return true;
  } catch (err) {
    state.blocked.delete(other); state.blocked = new Set(state.blocked);
    emit("blocks");
    toast(`Couldn't block: ${firebaseErrorMessage(err)}`, "error");
    return false;
  }
}

export async function unblockUser(other) {
  if (!state.user || !other) return false;
  const next = new Set(state.blocked); next.delete(other);
  state.blocked = next;
  emit("blocks");
  try {
    await deleteDoc(blockRef(other));
    return true;
  } catch (err) {
    state.blocked = new Set([...state.blocked, other]);
    emit("blocks");
    toast(`Couldn't unblock: ${firebaseErrorMessage(err)}`, "error");
    return false;
  }
}
