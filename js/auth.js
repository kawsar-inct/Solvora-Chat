import {
  auth, db, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged,
  doc, getDoc, setDoc, updateDoc, serverTimestamp, writeBatch, deleteField,
} from "./firebase.js";
import { PATHS, LIMITS } from "./config.js";
import { state, emit } from "./state.js";
import { safePhotoUrl, normalizeHandle, validateHandle, normalizePhone, firebaseErrorMessage } from "./utils.js";

export const profileRef = (uid) => doc(db, PATHS.profiles, uid);
export const usernameRef = (handle) => doc(db, PATHS.usernames, handle);
export const privateRef = (uid) => doc(db, PATHS.private, uid);

export function watchAuth(cb) {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw err;
  }
}

/** Create the profile on first login; afterwards only touch presence so custom names survive. */
export async function ensureProfile(user) {
  const ref = profileRef(user.uid);
  const snap = await getDoc(ref).catch(() => null);
  const photo = safePhotoUrl(user.photoURL || "");
  if (!snap || !snap.exists()) {
    const data = {
      userName: (user.displayName || user.email?.split("@")[0] || "Anonymous").slice(0, LIMITS.nameLength),
      userPhoto: photo,
      status: "",
      state: "online",
      lastSeen: serverTimestamp(),
      createdAt: serverTimestamp(),
    };
    await setDoc(ref, data);
    state.profile = { ...data, uid: user.uid };
  } else {
    const existing = snap.data();
    const patch = { state: "online", lastSeen: serverTimestamp() };
    if (!existing.userPhoto && photo) patch.userPhoto = photo;
    await updateDoc(ref, patch);
    state.profile = { ...existing, ...patch, uid: user.uid };
  }
  return state.profile;
}

export async function saveProfile({ userName, status, about = state.profile?.about || "" }) {
  const name = (userName || "").trim();
  if (!name) throw new Error("Display name can't be empty.");
  const patch = {
    userName: name.slice(0, LIMITS.nameLength),
    status: (status || "").trim().slice(0, LIMITS.statusLength),
    about: (about || "").trim().slice(0, LIMITS.aboutLength),
  };
  await updateDoc(profileRef(state.user.uid), patch);
  state.profile = { ...state.profile, ...patch };
  emit("users");
}

/* ---------- Username (@handle) ---------- */
/** Live availability check. Resolves { ok, handle, same?, reason? } and never throws. */
export async function checkUsername(raw) {
  const handle = normalizeHandle(raw);
  if (handle && handle === state.profile?.username) return { ok: true, handle, same: true };
  const bad = validateHandle(handle);
  if (bad) return { ok: false, handle, reason: bad };
  try {
    const snap = await getDoc(usernameRef(handle));
    if (snap.exists() && snap.data().uid !== state.user.uid) return { ok: false, handle, reason: "That username is taken." };
  } catch (err) {
    return { ok: false, handle, reason: firebaseErrorMessage(err) };
  }
  return { ok: true, handle };
}

/** Claim a new handle (and release the old one) atomically. Uniqueness is enforced by firestore.rules. */
export async function saveUsername(raw) {
  const res = await checkUsername(raw);
  if (!res.ok) throw new Error(res.reason);
  if (res.same) return res.handle;
  const uid = state.user.uid;
  const old = state.profile?.username;
  const batch = writeBatch(db);
  batch.set(usernameRef(res.handle), { uid, at: serverTimestamp() });
  batch.update(profileRef(uid), { username: res.handle });
  if (old && old !== res.handle) batch.delete(usernameRef(old));
  try {
    await batch.commit();
  } catch (err) {
    if (err?.code === "permission-denied") throw new Error("That username was just taken — try another.");
    throw err;
  }
  state.profile = { ...state.profile, username: res.handle };
  emit("users");
  return res.handle;
}

/* ---------- Photo, phone, privacy ---------- */
/** dataUrl = new custom photo, or null to go back to the Google photo / initials. */
export async function saveCustomPhoto(dataUrl) {
  await updateDoc(profileRef(state.user.uid), { customPhoto: dataUrl || deleteField() });
  state.profile = { ...state.profile, customPhoto: dataUrl || "", userPhoto: dataUrl || state.profile?.googlePhoto || "" };
  emit("users");
}

export async function loadPrivate() {
  try {
    const snap = await getDoc(privateRef(state.user.uid));
    const x = snap.exists() ? snap.data() : {};
    state.privateProfile = { phone: x.phone || "", shared: !!x.shared, findEmail: x.findEmail !== false, findPhone: !!x.findPhone };
  } catch {
    state.privateProfile = state.privateProfile || { phone: "", shared: false, findEmail: true, findPhone: false };
  }
  return state.privateProfile;
}

/**
 * The number is always kept in an owner-only document. It is copied onto the public profile
 * only while `shared` is on, so other people never see it unless you allow it.
 */
export async function savePhone({ phone, shared }) {
  const p = normalizePhone(phone);
  const uid = state.user.uid;
  const share = !!(shared && p);
  await setDoc(privateRef(uid), { phone: p, shared: share, updatedAt: serverTimestamp() }, { merge: true });
  await updateDoc(profileRef(uid), { phone: share ? p : deleteField() });
  state.privateProfile = { ...(state.privateProfile || {}), phone: p, shared: share };
  state.profile = { ...state.profile, phone: share ? p : "" };
  emit("users");
}

/** Who can find you: email default on, phone default off. */
export async function saveFindable({ findEmail, findPhone }) {
  await setDoc(privateRef(state.user.uid), { findEmail: !!findEmail, findPhone: !!findPhone, updatedAt: serverTimestamp() }, { merge: true });
  state.privateProfile = { ...(state.privateProfile || {}), findEmail: !!findEmail, findPhone: !!findPhone };
}

export async function savePrivacy({ hideStatus }) {
  await updateDoc(profileRef(state.user.uid), { hideStatus: !!hideStatus });
  state.profile = { ...state.profile, hideStatus: !!hideStatus };
  emit("users");
}

/* ---------- Presence ---------- */
let timer = null;
const beat = (online = true) => {
  if (!state.user) return Promise.resolve();
  return updateDoc(profileRef(state.user.uid), { state: online ? "online" : "offline", lastSeen: serverTimestamp() }).catch(() => {});
};
const onVisibility = () => { if (document.visibilityState === "visible") beat(true); };
const onHide = () => { beat(false); };

export function startPresence() {
  stopPresence();
  timer = setInterval(() => { if (document.visibilityState === "visible") beat(true); }, LIMITS.heartbeatMs);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onHide);
  window.addEventListener("online", onVisibility);
}

export function stopPresence() {
  clearInterval(timer);
  timer = null;
  document.removeEventListener("visibilitychange", onVisibility);
  window.removeEventListener("pagehide", onHide);
  window.removeEventListener("online", onVisibility);
}

export async function logOut() {
  stopPresence();
  await beat(false);
  await signOut(auth);
}
