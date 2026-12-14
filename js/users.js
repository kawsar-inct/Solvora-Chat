import { db, collection, query, orderBy, limit, onSnapshot } from "./firebase.js";
import { PATHS, LIMITS } from "./config.js";
import { state, emit } from "./state.js";
import { toMs, safePhotoUrl, safeAvatarSrc, lastSeenLabel } from "./utils.js";

let unsub = null;

export function listenUsers() {
  stopUsers();
  const q = query(collection(db, PATHS.profiles), orderBy("userName", "asc"), limit(500));
  unsub = onSnapshot(q, (snap) => {
    const map = new Map();
    snap.forEach((d) => {
      const x = d.data({ serverTimestamps: "estimate" });
      const googlePhoto = safePhotoUrl(x.userPhoto || "");
      const customPhoto = safeAvatarSrc(x.customPhoto || "");
      map.set(d.id, {
        uid: d.id,
        userName: x.userName || "Anonymous",
        username: typeof x.username === "string" ? x.username : "",
        googlePhoto,
        customPhoto,
        userPhoto: customPhoto || googlePhoto,   // what avatars display
        status: x.status || "",
        phone: typeof x.phone === "string" ? x.phone : "",   // only present when the user chose to share it
        hideStatus: !!x.hideStatus,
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
  if (u.hideStatus && u.uid !== state.user?.uid) return false;
  if (u.state !== "online") return false;
  return Date.now() - (u.lastSeen || 0) < LIMITS.onlineWindowMs;
}

export function presenceLabel(u) {
  if (!u) return "";
  if (u.hideStatus && u.uid !== state.user?.uid) return "";
  return isOnline(u) ? "Online" : lastSeenLabel(u.lastSeen);
}

export const onlineCount = () => [...state.users.values()].filter(isOnline).length;

/** "@handle" or "" */
export const handleOf = (u) => (u?.username ? `@${u.username}` : "");
