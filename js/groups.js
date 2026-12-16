import { db, collection, doc, addDoc, updateDoc, onSnapshot, query, where, serverTimestamp, arrayUnion, arrayRemove } from "./firebase.js";
import { PATHS, LIMITS } from "./config.js";
import { state, emit } from "./state.js";
import { toMs, safeAvatarSrc } from "./utils.js";

let unsub = null;

export function normalizeGroup(id, x) {
  const arr = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === "string") : []);
  return {
    id,
    name: x.name || "Group",
    description: x.description || "",
    photo: safeAvatarSrc(x.photo || ""),
    members: arr(x.members), admins: arr(x.admins),
    createdBy: x.createdBy || "",
    communityId: x.communityId || "",
    announce: !!x.announce,
    pinned: Array.isArray(x.pinned) ? x.pinned.slice(0, LIMITS.pinsMax) : [],
    lastMessage: x.lastMessage || "",
    lastMessageAt: toMs(x.lastMessageAt) || toMs(x.createdAt),
    lastSenderId: x.lastSenderId || null,
    reads: Object.fromEntries(Object.entries(x.reads || {}).map(([k, v]) => [k, toMs(v)])),
    createdAt: toMs(x.createdAt),
  };
}

export function startGroupListeners(uid) {
  stopGroupListeners();
  let ready = false;
  unsub = onSnapshot(query(collection(db, PATHS.groups), where("members", "array-contains", uid)), (snap) => {
    snap.docChanges().forEach((ch) => {
      if (ch.type === "removed") { state.groups.delete(ch.doc.id); return; }
      const g = normalizeGroup(ch.doc.id, ch.doc.data({ serverTimestamps: "estimate" }));
      const prev = state.groups.get(g.id);
      state.groups.set(g.id, g);
      if (ready && !ch.doc.metadata.hasPendingWrites && g.lastSenderId && g.lastSenderId !== uid && g.lastMessageAt > (prev?.lastMessageAt || 0)) {
        emit("incoming", { roomId: g.id, userId: g.lastSenderId, text: g.lastMessage, group: true });
      }
    });
    ready = true;
    emit("groups");
  }, (err) => { console.error("groups listener", err); emit("error", { scope: "groups", err }); });
}

export function stopGroupListeners() {
  unsub?.(); unsub = null;
  state.groups = new Map();
}

export const getGroup = (id) => state.groups.get(id);
export const isGroupAdmin = (g, uid = state.user?.uid) => !!g && g.admins.includes(uid);
const gref = (id) => doc(db, PATHS.groups, id);

export async function createGroup({ name, description = "", photo = "", members = [], communityId = "", announce = false }) {
  const uid = state.user.uid;
  name = (name || "").trim().slice(0, LIMITS.groupName);
  if (!name) throw new Error("Give the group a name.");
  const list = [...new Set([uid, ...members])].slice(0, LIMITS.groupMax);
  const data = {
    name, description: description.trim().slice(0, LIMITS.groupDesc),
    members: list, admins: [uid], createdBy: uid, createdAt: serverTimestamp(), announce: !!announce, pinned: [],
  };
  if (photo) data.photo = photo;
  if (communityId) data.communityId = communityId;
  const ref = await addDoc(collection(db, PATHS.groups), data);
  return ref.id;
}

export function updateGroup(id, { name, description, photo }) {
  const patch = {};
  if (name !== undefined) { const n = name.trim().slice(0, LIMITS.groupName); if (!n) throw new Error("A group needs a name."); patch.name = n; }
  if (description !== undefined) patch.description = description.trim().slice(0, LIMITS.groupDesc);
  if (photo !== undefined) patch.photo = photo || "";
  return updateDoc(gref(id), patch);
}

export function addGroupMembers(id, uids) {
  const g = getGroup(id);
  if (g && g.members.length + uids.length > LIMITS.groupMax) throw new Error(`Groups are limited to ${LIMITS.groupMax} members.`);
  return updateDoc(gref(id), { members: arrayUnion(...uids) });
}
export const removeGroupMember = (id, uid) => updateDoc(gref(id), { members: arrayRemove(uid), admins: arrayRemove(uid) });
export const setGroupAdmin = (id, uid, on) => updateDoc(gref(id), { admins: on ? arrayUnion(uid) : arrayRemove(uid) });

export async function leaveGroup(id) {
  const g = getGroup(id), uid = state.user.uid;
  if (g && g.admins.length === 1 && g.admins[0] === uid) {
    const next = g.members.find((m) => m !== uid);
    if (next) await updateDoc(gref(id), { admins: arrayUnion(next) });   // never leave a group without an admin
  }
  await removeGroupMember(id, uid);
  state.groups.delete(id);
  emit("groups");
}
