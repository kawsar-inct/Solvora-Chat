import { db, collection, doc, addDoc, updateDoc, onSnapshot, query, where, serverTimestamp, arrayUnion, arrayRemove } from "./firebase.js";
import { PATHS, LIMITS } from "./config.js";
import { state, emit } from "./state.js";
import { toMs, safeAvatarSrc } from "./utils.js";
import { createGroup, getGroup, isGroupAdmin, addGroupMembers } from "./groups.js";

/**
 * A community is a named space that bundles several groups: an Announcements group (admins post, everyone reads)
 * plus any number of topic groups. Members of the community are added to its groups automatically.
 */
let unsub = null;

export function normalizeCommunity(id, x) {
  const arr = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === "string") : []);
  return {
    id, name: x.name || "Community", description: x.description || "", photo: safeAvatarSrc(x.photo || ""),
    members: arr(x.members), admins: arr(x.admins), groupIds: arr(x.groupIds),
    announceGroupId: x.announceGroupId || "", createdBy: x.createdBy || "", createdAt: toMs(x.createdAt),
  };
}

export function startCommunityListeners(uid) {
  stopCommunityListeners();
  unsub = onSnapshot(query(collection(db, PATHS.communities), where("members", "array-contains", uid)), (snap) => {
    snap.docChanges().forEach((ch) => {
      if (ch.type === "removed") state.communities.delete(ch.doc.id);
      else state.communities.set(ch.doc.id, normalizeCommunity(ch.doc.id, ch.doc.data({ serverTimestamps: "estimate" })));
    });
    emit("communities");
  }, (err) => console.warn("communities listener", err));
}
export function stopCommunityListeners() { unsub?.(); unsub = null; state.communities = new Map(); }

export const getCommunity = (id) => state.communities.get(id);
export const isCommunityAdmin = (c, uid = state.user?.uid) => !!c && c.admins.includes(uid);
const cref = (id) => doc(db, PATHS.communities, id);

export async function createCommunity({ name, description = "", photo = "", members = [] }) {
  const uid = state.user.uid;
  name = (name || "").trim().slice(0, LIMITS.groupName);
  if (!name) throw new Error("Give the community a name.");
  const list = [...new Set([uid, ...members])].slice(0, LIMITS.groupMax);
  const data = { name, description: description.trim().slice(0, LIMITS.groupDesc), members: list, admins: [uid], groupIds: [], createdBy: uid, createdAt: serverTimestamp() };
  if (photo) data.photo = photo;
  const ref = await addDoc(collection(db, PATHS.communities), data);
  const announce = await createGroup({ name: "Announcements", description: `Updates from ${name}`, photo, members: list, communityId: ref.id, announce: true });
  const general = await createGroup({ name: "General", description: `Chat with everyone in ${name}`, photo, members: list, communityId: ref.id });
  await updateDoc(ref, { groupIds: [announce, general], announceGroupId: announce });
  return ref.id;
}

export function updateCommunity(id, { name, description, photo }) {
  const patch = {};
  if (name !== undefined) { const n = name.trim().slice(0, LIMITS.groupName); if (!n) throw new Error("A community needs a name."); patch.name = n; }
  if (description !== undefined) patch.description = description.trim().slice(0, LIMITS.groupDesc);
  if (photo !== undefined) patch.photo = photo || "";
  return updateDoc(cref(id), patch);
}

/** Add people to the community and to every community group you administer. */
export async function addCommunityMembers(id, uids) {
  const c = getCommunity(id);
  await updateDoc(cref(id), { members: arrayUnion(...uids) });
  await Promise.all((c?.groupIds || []).map((gid) => {
    const g = getGroup(gid);
    return g && isGroupAdmin(g) ? addGroupMembers(gid, uids).catch(() => {}) : null;
  }));
}

/** New topic group inside the community (everyone currently in the community is added). */
export async function addCommunityGroup(id, { name, description = "", photo = "" }) {
  const c = getCommunity(id);
  const gid = await createGroup({ name, description, photo, members: c.members, communityId: id });
  await updateDoc(cref(id), { groupIds: arrayUnion(gid) });
  return gid;
}

export async function leaveCommunity(id) {
  const c = getCommunity(id), uid = state.user.uid;
  if (c && c.admins.length === 1 && c.admins[0] === uid) {
    const next = c.members.find((m) => m !== uid);
    if (next) await updateDoc(cref(id), { admins: arrayUnion(next) });
  }
  await updateDoc(cref(id), { members: arrayRemove(uid), admins: arrayRemove(uid) });
  state.communities.delete(id);
  emit("communities");
}
