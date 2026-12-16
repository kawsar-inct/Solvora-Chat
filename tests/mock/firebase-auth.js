const listeners = new Set();
const w = window;
w.__auth ||= { user: null };
const fire = () => listeners.forEach((cb) => cb(w.__auth.user));
export const getAuth = () => ({ get currentUser() { return w.__auth.user; } });
export class GoogleAuthProvider { setCustomParameters() {} }
export function onAuthStateChanged(auth, cb) {
  listeners.add(cb);
  setTimeout(() => cb(w.__auth.user), 30);
  return () => listeners.delete(cb);
}
export async function signInWithPopup() {
  w.__auth.user = w.__mockUsers.me;
  fire();
}
export const signInWithRedirect = signInWithPopup;
export async function signOut() { w.__auth.user = null; fire(); }
