import {
  db, collection, doc, query, where, orderBy, limit, onSnapshot, setDoc, updateDoc, serverTimestamp, FieldPath,
} from "./firebase.js";
import { PATHS, GLOBAL_ROOM } from "./config.js";
import { state, emit, roomIdFor } from "./state.js";
import { reads, prefs } from "./store.js";
import { toMs } from "./utils.js";

let unsubRooms = null;
let unsubGlobal = null;
const localRead = new Map(); // roomId -> ms (optimistic)

export function startRoomListeners(uid) {
  stopRoomListeners();

  let roomsReady = false;
  unsubRooms = onSnapshot(
    query(collection(db, PATHS.rooms), where("participants", "array-contains", uid)),
    (snap) => {
      snap.docChanges().forEach((ch) => {
        if (ch.type === "removed") { state.rooms.delete(ch.doc.id); return; }
        const x = ch.doc.data({ serverTimestamps: "estimate" });
        const participants = x.participants || [];
        const room = {
          id: ch.doc.id,
          participants,
          partnerId: participants.find((p) => p !== uid) || null,
          lastMessage: x.lastMessage || "",
          lastMessageAt: toMs(x.lastMessageAt),
          lastSenderId: x.lastSenderId || null,
          pinned: Array.isArray(x.pinned) ? x.pinned.slice(0, 3) : [],
          reads: Object.fromEntries(Object.entries(x.reads || {}).map(([k, v]) => [k, toMs(v)])),
        };
        const prev = state.rooms.get(room.id);
        state.rooms.set(room.id, room);
        if (roomsReady && !ch.doc.metadata.hasPendingWrites && room.lastSenderId && room.lastSenderId !== uid
            && room.lastMessageAt > (prev?.lastMessageAt || 0)) {
          emit("incoming", { roomId: room.id, userId: room.lastSenderId, text: room.lastMessage });
        }
      });
      roomsReady = true;
      emit("rooms");
    },
    (err) => { console.error("rooms listener", err); emit("error", { scope: "rooms", err }); },
  );

  let globalReady = false;
  unsubGlobal = onSnapshot(
    query(collection(db, PATHS.globalMessages), orderBy("timestamp", "desc"), limit(1)),
    (snap) => {
      const d = snap.docs[0];
      if (!d) { state.globalLatest = null; emit("rooms"); return; }
      const x = d.data({ serverTimestamps: "estimate" });
      const prevId = state.globalLatest?.id;
      state.globalLatest = {
        id: d.id,
        at: toMs(x.timestamp),
        userId: x.userId,
        userName: x.userName || "Someone",
        text: x.deleted ? "Message deleted" : x.text || (x.sticker ? "🎭 Sticker" : x.gif ? "🎞️ GIF" : x.image ? "📷 Photo" : ""),
      };
      if (globalReady && d.id !== prevId && x.userId !== uid && !d.metadata.hasPendingWrites) {
        emit("incoming", { roomId: GLOBAL_ROOM, userId: x.userId, userName: x.userName, text: state.globalLatest.text });
      }
      globalReady = true;
      emit("rooms");
    },
    (err) => { console.error("global latest listener", err); },
  );
}

export function stopRoomListeners() {
  unsubRooms?.(); unsubGlobal?.();
  unsubRooms = unsubGlobal = null;
  state.rooms = new Map();
  state.globalLatest = null;
  localRead.clear();
}

export function isUnread(roomId) {
  const uid = state.user?.uid;
  if (!uid) return false;
  if (roomId === GLOBAL_ROOM) {
    const g = state.globalLatest;
    return !!g && g.userId !== uid && !state.blocked.has(g.userId) && g.at > reads.get(uid, GLOBAL_ROOM);
  }
  const grp = state.groups.get(roomId);
  if (grp) {
    if (!grp.lastSenderId || grp.lastSenderId === uid || state.blocked.has(grp.lastSenderId) || state.userState.ignored.includes(roomId)) return false;
    return grp.lastMessageAt > Math.max(localRead.get(roomId) || 0, reads.get(uid, roomId), grp.reads[uid] || 0);
  }
  const r = state.rooms.get(roomId);
  if (!r || !r.lastSenderId || r.lastSenderId === uid) return false;
  if (state.blocked.has(r.lastSenderId)) return false;
  const seen = Math.max(localRead.get(roomId) || 0, reads.get(uid, roomId), r.reads[uid] || 0);
  return r.lastMessageAt > seen;
}

export function totalUnread() {
  let n = isUnread(GLOBAL_ROOM) ? 1 : 0;
  for (const id of state.rooms.keys()) if (isUnread(id)) n++;
  for (const id of state.groups.keys()) if (isUnread(id)) n++;
  return n;
}

export function markRead(roomId) {
  const uid = state.user?.uid;
  if (!uid || !isUnread(roomId)) return;
  if (roomId === GLOBAL_ROOM) {
    reads.set(uid, GLOBAL_ROOM, state.globalLatest.at);
    emit("rooms");
    return;
  }
  const grp = state.groups.get(roomId);
  if (grp) {
    localRead.set(roomId, grp.lastMessageAt); reads.set(uid, roomId, grp.lastMessageAt);
    emit("rooms");
    if (prefs.readReceipts) updateDoc(doc(db, PATHS.groups, roomId), new FieldPath("reads", uid), serverTimestamp()).catch(() => {});
    return;
  }
  const r = state.rooms.get(roomId);
  localRead.set(roomId, r.lastMessageAt);
  reads.set(uid, roomId, r.lastMessageAt);          // remembered on this device either way
  emit("rooms");
  if (!prefs.readReceipts) return;                   // "Read receipts" off: don't tell the sender
  setDoc(doc(db, PATHS.rooms, roomId), {
    participants: [...r.participants].sort(),
    reads: { [uid]: serverTimestamp() },
  }, { merge: true }).catch((e) => console.warn("markRead failed", e));
}

/** Mark the active room read if the tab is visible. */
export function markActiveRead() {
  if (document.visibilityState !== "visible") return;
  markRead(state.active.roomId);
}

export function partnerReadMs(roomId, partnerId) {
  if (!prefs.readReceipts) return 0;                 // no receipts either way
  return state.rooms.get(roomId)?.reads?.[partnerId] || 0;
}

export { roomIdFor };
