import {
  auth, db, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged,
  doc, getDoc, setDoc, updateDoc, serverTimestamp,
} from "./firebase.js";
import { PATHS, LIMITS } from "./config.js";
import { state, emit } from "./state.js";
import { safePhotoUrl } from "./utils.js";

export const profileRef = (uid) => doc(db, PATHS.profiles, uid);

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

export async function saveProfile({ userName, status }) {
  const name = (userName || "").trim();
  if (!name) throw new Error("Display name can't be empty.");
  const patch = { userName: name.slice(0, LIMITS.nameLength), status: (status || "").trim().slice(0, LIMITS.statusLength) };
  await updateDoc(profileRef(state.user.uid), patch);
  state.profile = { ...state.profile, ...patch };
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
