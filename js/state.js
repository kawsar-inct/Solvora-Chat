/** Tiny shared state + event bus. */
export const state = {
  user: null,            // Firebase auth user
  profile: null,         // own profile doc data
  users: new Map(),      // uid -> profile
  rooms: new Map(),      // roomId -> room metadata (DMs)
  groups: new Map(),     // groupId -> group
  communities: new Map(),// communityId -> community
<<<<<<< HEAD
  addedBy: new Set(),    // uids who added YOU as a contact (so your stories reach them)
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  contacts: new Set(),   // uids you added (only these show up in your chat list)
  userState: { archived: {}, ignored: [] },
  stories: [],           // active stories visible to you
  globalLatest: null,    // latest global message meta {at, userId, text, userName}
  active: { type: "global", roomId: "global_chat", partnerId: null }, // type: global | dm | group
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
