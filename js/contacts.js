import { db, doc, getDoc, setDoc, deleteDoc, serverTimestamp } from "./firebase.js";
import { PATHS } from "./config.js";
import { state } from "./state.js";
import { normalizeHandle, validateHandle, normalizePhone, isEmailLike } from "./utils.js";
import { fetchProfile } from "./users.js";

/**
 * Finding people: exact username, email or phone number only. Nobody can browse the user list.
 * Email / phone live in small registry docs ("lookup/e:<email>", "lookup/p:<digits>") that map to a uid
 * and are created only if the owner allows it (Settings → Privacy).
 */
const lookupRef = (key) => doc(db, PATHS.lookup, key);
export const emailKey = (email) => `e:${String(email).trim().toLowerCase()}`;
export const phoneKey = (phone) => `p:${String(phone).replace(/\D/g, "")}`;

/** What kind of thing did the person type? */
export function classifyQuery(raw = "") {
  const q = raw.trim();
  if (!q) return { kind: "empty" };
  if (isEmailLike(q)) return { kind: "email", value: q.toLowerCase() };
  if (/^\+?[\d\s().-]{7,}$/.test(q)) return { kind: "phone", value: q };
  const h = normalizeHandle(q);
  return { kind: "username", value: h };
}

/** Resolves { profile } or { error }. */
export async function findPerson(raw) {
  const c = classifyQuery(raw);
  try {
    let uid = null;
    if (c.kind === "empty") return { error: "Type a username, email address or phone number." };
    if (c.kind === "username") {
      const bad = validateHandle(c.value);
      if (bad && !/reserved/.test(bad)) return { error: "That doesn't look like a username, email or phone number." };
      const s = await getDoc(doc(db, PATHS.usernames, c.value)); uid = s.exists() ? s.data().uid : null;
    } else if (c.kind === "email") {
      const s = await getDoc(lookupRef(emailKey(c.value))); uid = s.exists() ? s.data().uid : null;
    } else {
      let p; try { p = normalizePhone(c.value); } catch (e) { return { error: e.message }; }
      const s = await getDoc(lookupRef(phoneKey(p))); uid = s.exists() ? s.data().uid : null;
    }
    if (!uid) return { error: "No one found. People can only be found by their exact username, email or phone number — and only if they allow it." };
    if (uid === state.user.uid) return { error: "That's you!" };
    const profile = await fetchProfile(uid);
    return profile ? { profile, via: c.kind } : { error: "That account isn't available." };
  } catch (e) {
    return { error: e?.code === "permission-denied" ? "Couldn't search right now (permission denied)." : (e?.message || "Search failed.") };
  }
}

/** Keep the registry in step with the owner's choices. email default ON, phone default OFF. */
export async function syncLookups({ email = true, phone = false } = {}) {
  if (!state.user) return;
  const uid = state.user.uid;
  const tasks = [];
  const mail = state.user.email;
  if (mail) {
    const ref = lookupRef(emailKey(mail));
    tasks.push(email ? getDoc(ref).then((s) => (!s.exists() ? setDoc(ref, { uid, at: serverTimestamp() }) : null)) : getDoc(ref).then((s) => (s.exists() && s.data().uid === uid ? deleteDoc(ref) : null)));
  }
  const num = state.privateProfile?.phone;
  if (num) {
    const ref = lookupRef(phoneKey(num));
    tasks.push(phone ? getDoc(ref).then((s) => {
      if (s.exists() && s.data().uid !== uid) throw new Error("That phone number is already linked to another account.");
      return s.exists() ? null : setDoc(ref, { uid, at: serverTimestamp() });
    }) : getDoc(ref).then((s) => (s.exists() && s.data().uid === uid ? deleteDoc(ref) : null)));
  }
  await Promise.all(tasks);
}

/** Release the old phone registry entry when the number changes or is removed. */
export async function releasePhoneLookup(oldPhone) {
  if (!oldPhone || !state.user) return;
  const ref = lookupRef(phoneKey(oldPhone));
  const s = await getDoc(ref).catch(() => null);
  if (s?.exists() && s.data().uid === state.user.uid) await deleteDoc(ref).catch(() => {});
}
