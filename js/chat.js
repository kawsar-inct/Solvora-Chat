import {
  db, collection, doc, addDoc, setDoc, updateDoc, deleteDoc, getDocs, query, where, orderBy, limit,
  startAfter, onSnapshot, serverTimestamp, arrayUnion, arrayRemove, FieldPath, deleteField,
} from "./firebase.js";
import { PATHS, GLOBAL_ROOM, LIMITS } from "./config.js";
import { state, emit, roomIdFor } from "./state.js";
import { toMs, firebaseErrorMessage, previewText } from "./utils.js";
import { toast } from "./ui.js";
import { prefs } from "./store.js";
import { isValidSticker } from "./stickers.js";
<<<<<<< HEAD
import { addContact } from "./userstate.js";
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
import { safeGifUrl } from "./gif.js";

/* ---------- Module state ---------- */
const messages = new Map();
let unsubMessages = null;
let unsubTyping = null;
let cursorDoc = null;
let hasMore = false;
let loadingOlder = false;
let loaded = false;
let gen = 0;
let lastSendAt = 0;
let typingDocs = [];
let typingTicker = null;
let typingTimer = null;
let typingActive = false;
let lastTypingWrite = 0;

export const isLoaded = () => loaded;
export const canLoadOlder = () => hasMore;
export const isLoadingOlder = () => loadingOlder;
export const getMessage = (id) => messages.get(id);
export const getMessages = () =>
  [...messages.values()].sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id));

/** A "target" is { type: global|dm|group, roomId, partnerId } — usually the open chat, but forwarding can aim anywhere. */
const pathFor = (t) => (t.type === "global" ? PATHS.globalMessages : t.type === "group" ? PATHS.groupMessages(t.roomId) : PATHS.roomMessages(t.roomId));
const messagesPath = (roomId = state.active.roomId) =>
  pathFor(roomId === state.active.roomId ? state.active : { type: roomId === GLOBAL_ROOM ? "global" : "dm", roomId });
const messageRef = (id) => doc(db, messagesPath(), id);

export const dmTarget = (partnerId) => ({ type: "dm", roomId: roomIdFor(state.user.uid, partnerId), partnerId });

function normalize(d) {
  const x = d.data({ serverTimestamps: "estimate" });
  return {
    id: d.id,
    text: typeof x.text === "string" ? x.text : "",
    userId: x.userId,
    userName: x.userName || "Anonymous",
    userPhoto: x.userPhoto || "",
    ts: toMs(x.timestamp) || Date.now(),
    pending: d.metadata.hasPendingWrites,
    edited: !!x.edited,
    deleted: !!x.deleted,
    image: typeof x.image === "string" && x.image.startsWith("data:image/") ? x.image : "",
    sticker: isValidSticker(x.sticker) ? x.sticker : "",
    gif: normalizeGif(x.gif),
    audio: normalizeAudio(x.audio),
<<<<<<< HEAD
    poll: normalizePoll(x.poll),
    votes: normalizeVotes(x.votes),
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    forwarded: !!x.forwarded,
    mentions: x.mentions && typeof x.mentions === "object" && !Array.isArray(x.mentions) ? x.mentions : {},
    replyTo: x.replyTo && typeof x.replyTo === "object" ? x.replyTo : null,
    reactions: x.reactions && typeof x.reactions === "object" ? x.reactions : {},
  };
}

const snippet = (t, n = 100) => (t.length > n ? t.slice(0, n - 1) + "…" : t);

function normalizeGif(g) {
  if (!g || typeof g !== "object") return null;
  const url = safeGifUrl(g.url);
  if (!url) return null;
  const w = Number(g.w), h = Number(g.h);
  return { url, w: w > 0 && w < 4000 ? w : 220, h: h > 0 && h < 4000 ? h : 220 };
}

<<<<<<< HEAD
function normalizePoll(p) {
  if (!p || typeof p !== "object" || typeof p.q !== "string" || !Array.isArray(p.options)) return null;
  const options = p.options.filter((o) => typeof o === "string" && o.trim()).map((o) => o.trim().slice(0, LIMITS.pollOpt)).slice(0, LIMITS.pollMaxOptions);
  const q = p.q.trim().slice(0, LIMITS.pollQ);
  return q && options.length >= 2 ? { q, options, multi: !!p.multi } : null;
}
function normalizeVotes(v) {
  const out = {};
  if (v && typeof v === "object") Object.entries(v).forEach(([u, a]) => { if (Array.isArray(a)) out[u] = a.filter((i) => Number.isInteger(i)); });
  return out;
}

=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
function normalizeAudio(a) {
  if (!a || typeof a !== "object" || typeof a.data !== "string" || !a.data.startsWith("data:audio/")) return null;
  const dur = Number(a.dur);
  return { data: a.data, dur: dur > 0 && dur < 600 ? dur : 0 };
}

/* ---------- Open / close ---------- */
export function openChat({ type = "global", partnerId = null, groupId = null } = {}) {
  const uid = state.user?.uid;
  if (!uid) return;
  teardownChat();
  const roomId = type === "dm" ? roomIdFor(uid, partnerId) : type === "group" ? groupId : GLOBAL_ROOM;
  state.active = { type, roomId, partnerId: type === "dm" ? partnerId : null };
  messages.clear();
  cursorDoc = null; hasMore = false; loaded = false; loadingOlder = false;
  const myGen = ++gen;
  emit("chat-changed", state.active);

  const q = query(collection(db, pathFor(state.active)), orderBy("timestamp", "desc"), limit(LIMITS.pageSize));
  let first = true;
  unsubMessages = onSnapshot(q, { includeMetadataChanges: true }, (snap) => {
    if (myGen !== gen) return;
    snap.docs.forEach((d) => messages.set(d.id, normalize(d)));
    if (first) {
      first = false;
      loaded = true;
      hasMore = snap.size >= LIMITS.pageSize;
      cursorDoc = snap.docs[snap.docs.length - 1] || null;
      emit("messages", { reason: "initial" });
      return;
    }
    snap.docChanges().forEach((ch) => {
      if (ch.type !== "added") return;
      const m = messages.get(ch.doc.id);
      if (m && !m.pending && m.userId !== uid) emit("incoming-active", m);
    });
    emit("messages", { reason: "update" });
  }, (err) => {
    console.error("messages listener", err);
    loaded = true;
    toast(`Couldn't load messages: ${firebaseErrorMessage(err)}`, "error", 7000);
    emit("messages", { reason: "error" });
  });

  // typing indicators
  typingDocs = [];
  unsubTyping = onSnapshot(
    query(collection(db, PATHS.typing), where("roomId", "==", roomId)),
    (snap) => {
      if (myGen !== gen) return;
      typingDocs = snap.docs.map((d) => {
        const x = d.data({ serverTimestamps: "estimate" });
        return { userId: x.userId, userName: x.userName || "Someone", at: toMs(x.at) };
      });
      publishTyping();
    },
    () => { /* typing is best-effort */ },
  );
  typingTicker = setInterval(publishTyping, 2000);
}

export function teardownChat() {
  stopTyping();
  unsubMessages?.(); unsubTyping?.();
  unsubMessages = unsubTyping = null;
  clearInterval(typingTicker);
  typingTicker = null;
  typingDocs = [];
  gen++;
}

export async function loadOlder() {
  if (!hasMore || loadingOlder || !cursorDoc) return;
  const myGen = gen;
  loadingOlder = true;
  emit("messages", { reason: "loading-older" });
  try {
    const snap = await getDocs(query(
      collection(db, messagesPath()), orderBy("timestamp", "desc"), startAfter(cursorDoc), limit(LIMITS.olderPageSize),
    ));
    if (myGen !== gen) return;
    snap.docs.forEach((d) => messages.set(d.id, normalize(d)));
    if (snap.docs.length) cursorDoc = snap.docs[snap.docs.length - 1];
    hasMore = snap.size >= LIMITS.olderPageSize;
  } catch (err) {
    toast(`Couldn't load older messages: ${firebaseErrorMessage(err)}`, "error");
  } finally {
    loadingOlder = false;
    emit("messages", { reason: "older" });
  }
}

/* ---------- Writes ---------- */
function author() {
  const uid = state.user.uid;
  const p = state.users.get(uid) || state.profile || {};
  return {
    userId: uid,
    userName: p.userName || state.user.displayName || "Anonymous",
    userPhoto: p.googlePhoto || (p.userPhoto && p.userPhoto.startsWith("https:") ? p.userPhoto : ""),
  };
}

/**
 * Fire-and-forget (works offline): returns false if blocked by validation/throttle.
 * `target` defaults to the open chat; forwarding passes others (and force:true to skip the cooldown).
 */
export function sendMessage(
<<<<<<< HEAD
  { text = "", image = "", sticker = "", gif = null, audio = null, poll = null, replyTo = null, mentions = null, forwarded = false },
=======
  { text = "", image = "", sticker = "", gif = null, audio = null, replyTo = null, mentions = null, forwarded = false },
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  target = state.active, { force = false } = {},
) {
  if (!state.user) return false;
  text = text.trim();
  if (sticker && !isValidSticker(sticker)) return false;
  gif = normalizeGif(gif);
  audio = normalizeAudio(audio);
<<<<<<< HEAD
  poll = normalizePoll(poll);
  if (!text && !image && !sticker && !gif && !audio && !poll) return false;
=======
  if (!text && !image && !sticker && !gif && !audio) return false;
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  if (target.type === "dm" && state.blocked.has(target.partnerId)) {
    toast("You blocked this contact. Unblock them to send messages.", "info");
    return false;
  }
  const grp = target.type === "group" ? state.groups.get(target.roomId) : null;
  if (target.type === "group" && !grp) { toast("You're no longer in this group.", "error"); return false; }
  if (grp?.announce && !grp.admins.includes(state.user.uid)) { toast("Only admins can send messages in this group.", "info"); return false; }
  if (text.length > LIMITS.messageLength) {
    toast(`Messages are limited to ${LIMITS.messageLength} characters.`, "error");
    return false;
  }
  const now = Date.now();
  if (!force && now - lastSendAt < LIMITS.sendCooldownMs) return false;
  lastSendAt = now;

  const me = author();
  const payload = { text, ...me, timestamp: serverTimestamp() };
  if (image) payload.image = image;
  if (sticker) payload.sticker = sticker;
  if (gif) payload.gif = gif;
  if (audio) payload.audio = audio;
<<<<<<< HEAD
  if (poll) { payload.poll = poll; payload.votes = {}; }
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  if (forwarded) payload.forwarded = true;
  if (mentions && Object.keys(mentions).length) payload.mentions = mentions;
  if (replyTo) {
    payload.replyTo = {
      id: replyTo.id,
      userId: replyTo.userId,
      userName: replyTo.userName,
      text: snippet(replyTo.deleted ? "" : replyTo.text),
      hasImage: !!replyTo.image,
      kind: replyTo.sticker ? "sticker" : replyTo.gif ? "gif" : replyTo.audio ? "audio" : replyTo.image ? "image" : "text",
    };
  }
  const { roomId, type, partnerId } = target;
  addDoc(collection(db, pathFor(target)), payload).catch((err) => {
    // In a DM a permission error can mean the recipient blocked you — don't reveal that either way.
    toast(type === "dm" && err?.code === "permission-denied"
      ? "This message couldn't be delivered."
      : `Message failed: ${firebaseErrorMessage(err)}`, "error", 6000);
  });
<<<<<<< HEAD
  const preview = snippet(previewText({ text, sticker, gif, image, audio, poll }), 80);
  if (type === "dm" && !state.contacts.has(partnerId)) addContact(partnerId);   // replying = accepting: they join your contacts
=======
  const preview = snippet(previewText({ text, sticker, gif, image, audio }), 80);
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  if (type === "dm") {
    setDoc(doc(db, PATHS.rooms, roomId), {
      participants: [me.userId, partnerId].sort(),
      lastMessage: preview,
      lastMessageAt: serverTimestamp(),
      lastSenderId: me.userId,
      reads: { [me.userId]: serverTimestamp() },
    }, { merge: true }).catch((err) => console.warn("room update failed", err));
  } else if (type === "group") {
    const ts = serverTimestamp();
    updateDoc(doc(db, PATHS.groups, roomId),
      "lastMessage", preview, "lastMessageAt", ts, "lastSenderId", me.userId, new FieldPath("reads", me.userId), ts,
    ).catch((err) => console.warn("group update failed", err));
  }
  if (roomId === state.active.roomId) { stopTyping(); emit("sent"); }
  return true;
}

/** Copy a message into other chats. targets = [{type, roomId, partnerId}] */
export function forwardMessage(m, targets) {
  let ok = 0;
  targets.forEach((t) => {
    const done = sendMessage({
      text: m.text, image: m.image, sticker: m.sticker, gif: m.gif, audio: m.audio,
      mentions: Object.keys(m.mentions || {}).length ? m.mentions : null, forwarded: true,
    }, t, { force: true });
    if (done) ok++;
  });
  return ok;
}

<<<<<<< HEAD
/** Private abuse report (stored for the owner to review in the Firebase console). */
export async function addDocReport(r) {
  try {
    await addDoc(collection(db, PATHS.reports), { by: state.user.uid, ...r, at: serverTimestamp() });
    return true;
  } catch (err) { toast(`Couldn't send report: ${firebaseErrorMessage(err)}`, "error"); return false; }
}

/** Vote (or un-vote) on a poll option. Single-choice polls switch; multi-choice toggle. */
export async function votePoll(m, idx) {
  if (!m.poll || !state.user) return;
  const uid = state.user.uid, cur = m.votes[uid] || [];
  const next = m.poll.multi ? (cur.includes(idx) ? cur.filter((i) => i !== idx) : [...cur, idx]) : (cur.length === 1 && cur[0] === idx ? [] : [idx]);
  try { await updateDoc(messageRef(m.id), new FieldPath("votes", uid), next.length ? next : deleteField()); }
  catch (err) { toast(`Couldn't vote: ${firebaseErrorMessage(err)}`, "error"); }
}

=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
/* ---------- Pinned messages (direct chats + groups) ---------- */
export function currentPins() {
  const a = state.active;
  if (a.type === "dm") return state.rooms.get(a.roomId)?.pinned || [];
  if (a.type === "group") return state.groups.get(a.roomId)?.pinned || [];
  return [];
}
export const canPin = () => state.active.type !== "global";
export const isPinned = (id) => currentPins().some((p) => p.id === id);

async function writePins(pins) {
  const a = state.active;
  try {
    if (a.type === "dm") {
      await setDoc(doc(db, PATHS.rooms, a.roomId), { participants: [state.user.uid, a.partnerId].sort(), pinned: pins }, { merge: true });
    } else if (a.type === "group") {
      await updateDoc(doc(db, PATHS.groups, a.roomId), { pinned: pins });
    }
  } catch (err) { toast(`Couldn't update pins: ${firebaseErrorMessage(err)}`, "error"); }
}
export async function pinMessage(m) {
  if (!canPin() || m.deleted) return;
  const entry = { id: m.id, text: snippet(previewText(m), 90), by: state.user.uid, at: Date.now() };
  await writePins([entry, ...currentPins().filter((p) => p.id !== m.id)].slice(0, LIMITS.pinsMax));
}
export const unpinMessage = (id) => writePins(currentPins().filter((p) => p.id !== id));

export async function editMessage(id, text) {
  text = text.trim();
  const m = messages.get(id);
  if (!m || m.userId !== state.user.uid) return false;
  if (!text && !m.image && !m.sticker && !m.gif && !m.audio) return false;
  if (text === m.text) return true;
  try {
    await updateDoc(messageRef(id), { text, edited: true, editedAt: serverTimestamp() });
    return true;
  } catch (err) {
    toast(`Edit failed: ${firebaseErrorMessage(err)}`, "error");
    return false;
  }
}

export async function deleteMessage(id) {
  const m = messages.get(id);
  if (!m || m.userId !== state.user.uid) return;
  try {
    const patch = { deleted: true, text: "", image: "", edited: false };
    if (m.sticker) patch.sticker = "";
    if (m.gif) patch.gif = deleteField();
    if (m.audio) patch.audio = deleteField();
    await updateDoc(messageRef(id), patch);
  } catch (err) {
    toast(`Delete failed: ${firebaseErrorMessage(err)}`, "error");
  }
}

export async function toggleReaction(id, emoji) {
  const m = messages.get(id);
  const uid = state.user?.uid;
  if (!m || !uid || m.deleted) return;
  const has = (m.reactions[emoji] || []).includes(uid);
  // optimistic local update for snappy UI
  const list = new Set(m.reactions[emoji] || []);
  has ? list.delete(uid) : list.add(uid);
  m.reactions = { ...m.reactions, [emoji]: [...list] };
  emit("messages", { reason: "reaction" });
  try {
    await updateDoc(messageRef(id), new FieldPath("reactions", emoji), has ? arrayRemove(uid) : arrayUnion(uid));
  } catch (err) {
    toast(`Reaction failed: ${firebaseErrorMessage(err)}`, "error");
  }
}

/* ---------- Typing ---------- */
const typingRef = () => doc(db, PATHS.typing, `${state.active.roomId}__${state.user.uid}`);

export function notifyTyping() {
  if (!state.user || !prefs.sendTyping) return;
  const now = Date.now();
  if (now - lastTypingWrite > LIMITS.typingThrottleMs) {
    lastTypingWrite = now;
    typingActive = true;
    setDoc(typingRef(), {
      roomId: state.active.roomId, userId: state.user.uid, userName: author().userName, at: serverTimestamp(),
    }).catch(() => {});
  }
  clearTimeout(typingTimer);
  typingTimer = setTimeout(stopTyping, 4500);
}

export function stopTyping() {
  clearTimeout(typingTimer);
  if (!typingActive || !state.user) return;
  typingActive = false;
  lastTypingWrite = 0;
  deleteDoc(typingRef()).catch(() => {});
}

function publishTyping() {
  const now = Date.now();
  const names = typingDocs
    .filter((t) => t.userId !== state.user?.uid && !state.blocked.has(t.userId) && now - t.at < LIMITS.typingExpireMs)
    .map((t) => t.userName);
  emit("typing", names);
}
