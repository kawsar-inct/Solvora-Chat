/** Tiny shared state + event bus. */
export const state = {
  user: null,            // Firebase auth user
  profile: null,         // own profile doc data
  users: new Map(),      // uid -> profile
  rooms: new Map(),      // roomId -> room metadata (DMs)
  globalLatest: null,    // latest global message meta {at, userId, text, userName}
  active: { type: "global", roomId: "global_chat", partnerId: null },
  online: navigator.onLine,
  blocked: new Set(),    // uids the signed-in user has blocked
  privateProfile: null,  // owner-only data { phone, shared }
};

const listeners = new Map();
export function on(evt, fn) {
  if (!listeners.has(evt)) listeners.set(evt, new Set());
  listeners.get(evt).add(fn);
  return () => listeners.get(evt)?.delete(fn);
}
export function emit(evt, payload) {
  listeners.get(evt)?.forEach((fn) => {
    try { fn(payload); } catch (e) { console.error(`[${evt}] handler failed`, e); }
  });
}

export function roomIdFor(a, b) {
  return [a, b].sort().join("_");
}
