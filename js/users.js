import { db, collection, query, orderBy, limit, onSnapshot } from "./firebase.js";
import { PATHS, LIMITS } from "./config.js";
import { state, emit } from "./state.js";
import { toMs, safePhotoUrl, lastSeenLabel } from "./utils.js";

let unsub = null;

export function listenUsers() {
  stopUsers();
  const q = query(collection(db, PATHS.profiles), orderBy("userName", "asc"), limit(500));
  unsub = onSnapshot(q, (snap) => {
    const map = new Map();
    snap.forEach((d) => {
      const x = d.data({ serverTimestamps: "estimate" });
      map.set(d.id, {
        uid: d.id,
        userName: x.userName || "Anonymous",
        userPhoto: safePhotoUrl(x.userPhoto || ""),
        status: x.status || "",
        state: x.state || "offline",
        lastSeen: toMs(x.lastSeen),
      });
    });
    state.users = map;
    if (state.user && map.has(state.user.uid)) state.profile = map.get(state.user.uid);
    emit("users");
  }, (err) => {
    console.error("users listener", err);
    emit("error", { scope: "users", err });
  });
}

export function stopUsers() {
  unsub?.();
  unsub = null;
}

export function isOnline(u) {
  if (!u) return false;
  if (u.state !== "online") return false;
  return Date.now() - (u.lastSeen || 0) < LIMITS.onlineWindowMs;
}

export function presenceLabel(u) {
  if (!u) return "";
  return isOnline(u) ? "Online" : lastSeenLabel(u.lastSeen);
}

export const onlineCount = () => [...state.users.values()].filter(isOnline).length;
