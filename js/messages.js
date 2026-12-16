import { $, el, formatText, isEmojiOnly, formatTime, formatDayLabel, sameDay, copyToClipboard, hashHue, previewText } from "./utils.js";
import { state, on } from "./state.js";
import { prefs } from "./store.js";
import { icon } from "./icons.js";
import { avatar, openLightbox, showPopover, closePopover, confirmDialog, toast } from "./ui.js";
import { QUICK_REACTIONS, LIMITS } from "./config.js";
import {
  getMessages, getMessage, isLoaded, canLoadOlder, isLoadingOlder, loadOlder, deleteMessage, toggleReaction,
} from "./chat.js";
import { startReply, startEdit, focusComposer } from "./composer.js";
import { partnerReadMs } from "./rooms.js";
import { createEmojiPicker } from "./emoji.js";
import { getSticker, renderSticker } from "./stickers.js";
import { openProfile } from "./profile.js";
import { createVoicePlayer } from "./voice.js";
import { mentionize } from "./mentions.js";
import { openForward, openReactions } from "./message-tools.js";
<<<<<<< HEAD
import { canPin, isPinned, pinMessage, unpinMessage, votePoll, currentPins } from "./chat.js";
import { isStarred } from "./userstate.js";
import { toggleStarFor, openReport } from "./chat-tools.js";
=======
import { canPin, isPinned, pinMessage, unpinMessage } from "./chat.js";
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

let box, jumpBtn, searchCount;
let searchTerm = "";
let renderedRoom = null;
let pinned = true;
let unseen = 0;
let lastId = null;
const imgCache = new Map(); // keep <img>/GIF nodes between renders so media doesn't flicker or restart
const revealed = new Set(); // blocked-contact messages the user chose to show
<<<<<<< HEAD
const seenIds = new Set();  // message ids already drawn in this chat (only *new* ones get the entrance animation)
let newIds = new Set();
let lastSig = "";           // fingerprint of the last render — identical state => no DOM work, no flicker
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

export function initMessages() {
  box = $("#messages");
  jumpBtn = $("#jump-btn");
  searchCount = $("#search-count");

  box.addEventListener("scroll", onScroll, { passive: true });
  box.addEventListener("click", onClick);
  jumpBtn.addEventListener("click", () => { scrollToBottom(true); });
  window.visualViewport?.addEventListener("resize", () => { if (pinned) box.scrollTop = box.scrollHeight; });

  on("chat-changed", () => {
    searchTerm = "";
    pinned = true; unseen = 0; lastId = null;
<<<<<<< HEAD
    imgCache.clear(); revealed.clear(); seenIds.clear(); lastSig = "";
    renderedRoom = state.active.roomId;
    render("chat");
    box.classList.remove("chat-in"); void box.offsetWidth; box.classList.add("chat-in");   // soft cross-fade between chats
=======
    imgCache.clear(); revealed.clear();
    renderedRoom = state.active.roomId;
    render("chat");
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  });
  on("messages", ({ reason }) => render(reason));
  on("users", () => { if (isLoaded()) render("reaction"); });
  on("rooms", () => { if (isLoaded() && state.active.type === "dm") render("reaction"); });
  on("sent", () => { pinned = true; });
  box.addEventListener("contextmenu", (e) => {
    const chip = e.target.closest(".reaction");
    const id = chip?.closest(".msg")?.dataset.id;
    if (id && getMessage(id)) { e.preventDefault(); openReactions(getMessage(id)); }
  });
  on("blocks", () => { if (isLoaded()) render("reaction"); });
  on("prefs", () => {
    [...imgCache.keys()].filter((k) => k.startsWith("gif:")).forEach((k) => imgCache.delete(k));
    if (isLoaded()) render("reaction");
  });
}

export function setSearch(term) {
  searchTerm = (term || "").trim();
  render("search");
}

export function scrollToBottom(smooth = false) {
  box.scrollTo({ top: box.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  unseen = 0;
  pinned = true;
  updateJump();
}

const nearBottom = () => box.scrollHeight - box.scrollTop - box.clientHeight < 140;

function onScroll() {
  pinned = nearBottom();
  if (pinned) unseen = 0;
  updateJump();
  if (box.scrollTop < 80 && canLoadOlder() && !isLoadingOlder() && !searchTerm) loadOlder();
}

function updateJump() {
  const show = !pinned && isLoaded();
  jumpBtn.classList.toggle("hidden", !show);
  jumpBtn.dataset.count = unseen > 0 ? String(unseen) : "";
  jumpBtn.querySelector(".jump-count").textContent = unseen > 99 ? "99+" : String(unseen || "");
}

/* ---------- Rendering ---------- */
/** In Global Chat, messages from people you blocked are collapsed (you can reveal them). */
const isHidden = (m) =>
  (state.active.type === "global" || state.active.type === "group") && m.userId !== state.user?.uid && state.blocked.has(m.userId) && !revealed.has(m.id);

function matches(m, t) {
  if (m.deleted || isHidden(m)) return false;
  const u = state.users.get(m.userId);
  return m.text.toLowerCase().includes(t) || (u?.userName || m.userName).toLowerCase().includes(t);
}

function render(reason = "update") {
  if (!box) return;
  const uid = state.user?.uid;
  const wasPinned = pinned;
  const prevTop = box.scrollTop;
  const prevHeight = box.scrollHeight;

  const all = getMessages();
  const needle = searchTerm.toLowerCase();
  const list = needle ? all.filter((m) => matches(m, needle)) : all;
<<<<<<< HEAD
  const partnerRead = state.active.type === "dm" ? partnerReadMs(state.active.roomId, state.active.partnerId) : 0;

  // Skip the rebuild when nothing visible changed (presence pings, room metadata, etc. used to redraw — and re-animate — everything).
  const forced = ["chat", "initial", "search", "older", "loading-older", "error"].includes(reason);
  const sig = signature(list, partnerRead);
  if (!forced && sig === lastSig) return;
  lastSig = sig;
  const animate = isLoaded() && !forced;
  newIds = animate ? new Set(list.filter((m) => !seenIds.has(m.id)).map((m) => m.id)) : new Set();
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  const frag = document.createDocumentFragment();

  if (!isLoaded()) {
    for (let i = 0; i < 6; i++) {
      frag.append(el("div", { class: `skeleton ${i % 2 ? "own" : ""}` },
        el("span", { class: "sk-avatar" }), el("span", { class: "sk-bubble", style: `width:${120 + ((i * 53) % 160)}px` })));
    }
  } else {
    if (!needle && (canLoadOlder() || isLoadingOlder())) {
      frag.append(el("div", { class: "older" },
        isLoadingOlder()
          ? el("span", { class: "spinner sm" })
          : el("button", { class: "btn btn-ghost btn-sm", dataset: { act: "older" } }, "Load earlier messages")));
    }
    if (!list.length) frag.append(emptyState(needle));

<<<<<<< HEAD
=======
    const partnerRead = state.active.type === "dm" ? partnerReadMs(state.active.roomId, state.active.partnerId) : 0;
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    let prev = null;
    let hiddenRun = null; // { node, ids }
    list.forEach((m, i) => {
      if (!prev || !sameDay(new Date(prev.ts), new Date(m.ts))) {
        frag.append(el("div", { class: "day-sep", role: "separator" }, el("span", {}, formatDayLabel(new Date(m.ts)))));
        prev = null; hiddenRun = null;
      }
      if (isHidden(m)) {
        if (!hiddenRun) {
          hiddenRun = { ids: [], node: el("button", { class: "blocked-msg", type: "button", dataset: { act: "reveal" } }) };
          frag.append(hiddenRun.node);
        }
        hiddenRun.ids.push(m.id);
        hiddenRun.node.dataset.ids = hiddenRun.ids.join(",");
        const n = hiddenRun.ids.length;
        hiddenRun.node.replaceChildren(el("span", { html: icon("ban", 14) }), el("span", {}, `${n} message${n === 1 ? "" : "s"} from a blocked contact · Show`));
        prev = null;
        return;
      }
      hiddenRun = null;
      frag.append(renderMessage(m, prev, list[i + 1] && !isHidden(list[i + 1]) ? list[i + 1] : null, partnerRead));
      prev = m;
    });
  }
  box.replaceChildren(frag);
<<<<<<< HEAD
  if (isLoaded()) list.forEach((m) => seenIds.add(m.id));
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

  if (searchCount) searchCount.textContent = needle ? `${list.length} result${list.length === 1 ? "" : "s"}` : "";

  const last = list[list.length - 1];
  if (reason === "chat" || reason === "initial" || reason === "search") {
    scrollToBottom();
  } else if (reason === "older") {
    box.scrollTop = prevTop + (box.scrollHeight - prevHeight);
  } else if (reason === "reaction" || reason === "loading-older" || reason === "error") {
    box.scrollTop = prevTop;
  } else {
    const isNew = last && last.id !== lastId;
    if (wasPinned || (isNew && last.userId === uid)) scrollToBottom();
    else {
      box.scrollTop = prevTop;
      if (isNew) unseen++;
    }
  }
  lastId = last?.id ?? null;
  updateJump();
}

<<<<<<< HEAD
/** Everything that changes how the list looks, as one string. */
function signature(list, partnerRead) {
  if (!isLoaded()) return "loading";
  const pins = currentPins().map((p) => p.id).join(",");
  const starred = state.userState.starred.map((s) => s.id).join(",");
  const parts = list.map((m) => {
    const u = state.users.get(m.userId);
    return [m.id, m.text, m.edited ? 1 : 0, m.deleted ? 1 : 0, m.pending ? 1 : 0, JSON.stringify(m.reactions || {}), JSON.stringify(m.votes || {}),
      u?.userName || m.userName || "", (u?.userPhoto || m.userPhoto || "").length].join("\u0001");
  });
  return [parts.join("\u0002"), partnerRead, canLoadOlder(), isLoadingOlder(), searchTerm, [...state.blocked].join(","), [...revealed].join(","),
    pins, starred, prefs.time24h, prefs.autoplayGifs, prefs.bigEmoji, state.active.type, state.active.roomId, state.groups.get(state.active.roomId)?.members.length ?? ""].join("\u0003");
}

=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
function emptyState(searching) {
  if (searching) {
    return el("div", { class: "empty" }, el("div", { class: "empty-art", html: icon("search", 28) }),
      el("h3", {}, "No matches"), el("p", { class: "muted" }, `Nothing in the loaded messages matches “${searchTerm}”.`));
  }
  const dm = state.active.type === "dm";
  const grp = state.active.type === "group" ? state.groups.get(state.active.roomId) : null;
  const partner = state.users.get(state.active.partnerId);
  return el("div", { class: "empty" },
    el("div", { class: "empty-art", html: icon("chat", 28) }),
    el("h3", {}, dm ? `Start chatting with ${partner?.userName || "them"}` : grp ? `Welcome to ${grp.name}` : "Welcome to the Global Chat"),
    el("p", { class: "muted" }, dm ? "Messages here are private between the two of you." : grp ? "Only group members can see these messages." : "This is the start of the conversation. Say hello!"),
    el("button", { class: "btn btn-primary btn-sm", dataset: { act: "hi" } }, "Say hi 👋"));
}

function renderMessage(m, prev, next, partnerRead) {
  const uid = state.user?.uid;
  const own = m.userId === uid;
  const isDm = state.active.type === "dm";
  const u = state.users.get(m.userId);
  const name = u?.userName || m.userName;
  const photo = u ? u.userPhoto : m.userPhoto;

  const gap = (a, b) => !a || !b || a.userId !== b.userId || Math.abs(b.ts - a.ts) > LIMITS.groupWindowMs || !sameDay(new Date(a.ts), new Date(b.ts));
  const first = gap(prev, m);
  const last = gap(m, next);
  const time = formatTime(new Date(m.ts), prefs.time24h);

  const row = el("div", {
<<<<<<< HEAD
    class: `msg ${own ? "own" : "other"}${first ? " first" : ""}${last ? " last" : ""}${m.pending ? " pending" : ""}${newIds.has(m.id) ? " enter" : ""}`,
=======
    class: `msg ${own ? "own" : "other"}${first ? " first" : ""}${last ? " last" : ""}${m.pending ? " pending" : ""}`,
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    id: `msg-${m.id}`,
    dataset: { id: m.id },
  });

  if (!own) {
    if (last) {
      const av = avatar({ uid: m.userId, userName: name, userPhoto: photo }, "sm");
      av.classList.add("clickable");
      av.dataset.act = "profile"; av.dataset.uid = m.userId;
      row.append(av);
    } else row.append(el("span", { class: "avatar-spacer" }));
  }

  const main = el("div", { class: "msg-main" });
  if (!own && !isDm && first) {
    main.append(el("button", { class: "msg-author", type: "button", style: `--h:${hashHue(m.userId || name)}`, dataset: { act: "profile", uid: m.userId } }, name));
  }

  const bubble = el("div", { class: "bubble" });

  if (m.deleted) {
    bubble.classList.add("deleted");
    bubble.append(el("span", { class: "deleted-text", html: icon("x", 14) + " This message was deleted" }));
  } else {
    if (m.forwarded) bubble.append(el("div", { class: "fwd-label", html: `${icon("forward", 12)}<span>Forwarded</span>` }));
    if (m.replyTo) {
      const r = m.replyTo;
      const rn = state.users.get(r.userId)?.userName || r.userName || "Someone";
      bubble.append(el("button", { class: "reply-quote", type: "button", dataset: { act: "goto", id: r.id }, style: `--h:${hashHue(r.userId || rn)}` },
        el("strong", {}, r.userId === uid ? "You" : rn),
        el("span", {}, r.text || (r.kind === "sticker" ? "🎭 Sticker" : r.kind === "gif" ? "🎞️ GIF" : r.kind === "audio" ? "🎤 Voice message" : r.hasImage ? "📷 Photo" : "Message"))));
    }
    if (m.image) {
      let img = imgCache.get(m.id);
      if (!img || img.src !== m.image) {
        img = el("img", { class: "msg-img", src: m.image, alt: "Shared image", loading: "lazy", dataset: { act: "image" } });
        img.addEventListener("load", () => { if (pinned) box.scrollTop = box.scrollHeight; });
        imgCache.set(m.id, img);
      }
      bubble.append(img);
    }
    if (m.sticker) {
      const def = getSticker(m.sticker);
      row.classList.add("sticker-msg");
      bubble.append(def ? renderSticker(def, { size: matchMedia("(max-width: 520px)").matches ? 104 : 132, animate: true }) : el("span", { class: "muted small" }, "Sticker"));
    }
    if (m.audio) {
      row.classList.add("voice-msg");
      const key = `voice:${m.id}`;
      let vp = imgCache.get(key);
      if (!vp) { vp = createVoicePlayer(m.audio); imgCache.set(key, vp); }
      bubble.append(vp);
    }
<<<<<<< HEAD
    if (m.poll) { row.classList.add("poll-msg"); bubble.append(pollNode(m)); }
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    if (m.gif) {
      row.classList.add("gif-msg");
      bubble.append(gifNode(m));
    }
    if (m.text) {
      const jumbo = prefs.bigEmoji && !m.image && !m.gif && !m.replyTo && isEmojiOnly(m.text);
      if (jumbo) row.classList.add("jumbo");
      bubble.append(el("div", { class: "msg-text", html: mentionize(formatText(m.text, searchTerm), m.mentions, uid) }));
    }
  }

  // meta line
  const meta = el("span", { class: "meta" });
  if (m.edited && !m.deleted) meta.append(el("span", { class: "edited" }, "edited"));
  meta.append(el("time", { datetime: new Date(m.ts).toISOString() }, time));
  if (own && !m.deleted) {
    const seen = isDm && !m.pending && partnerRead >= m.ts;
    meta.append(el("span", {
      class: `tick${seen ? " seen" : ""}`,
      title: m.pending ? "Sending…" : seen ? "Seen" : "Sent",
      html: icon(m.pending ? "clock" : seen ? "checks" : "check", 13),
    }));
  }
  bubble.append(meta);
  main.append(bubble);

  // reactions
  const entries = Object.entries(m.reactions).filter(([, v]) => Array.isArray(v) && v.length);
  if (entries.length && !m.deleted) {
    main.append(el("div", { class: "reactions" }, entries.map(([emoji, users]) =>
      el("button", {
        class: `reaction${users.includes(uid) ? " mine" : ""}`, type: "button",
        "aria-pressed": users.includes(uid) ? "true" : "false",
        title: users.map((x) => (x === uid ? "You" : state.users.get(x)?.userName || "Someone")).join(", ") + " — right-click or use ⓘ for details",
        dataset: { act: "toggle-react", emoji },
      }, el("span", {}, emoji), el("span", { class: "rc" }, users.length)))));
  }

  // hover toolbar
  if (!m.deleted && !m.pending) {
    const acts = [
      ["react", "smile", "React"],
      ["reply", "reply", "Reply"],
      ["forward", "forward", "Forward"],
      ...(canPin() ? [[isPinned(m.id) ? "unpin" : "pin", "pin", isPinned(m.id) ? "Unpin" : "Pin"]] : []),
      ...(entries.length ? [["who", "users", "Who reacted"]] : []),
<<<<<<< HEAD
      ["star", "star", isStarred(m.id) ? "Remove star" : "Star"],
      ...(m.text ? [["copy", "copy", "Copy text"]] : []),
      ...(!own ? [["report", "flag", "Report"]] : []),
=======
      ...(m.text ? [["copy", "copy", "Copy text"]] : []),
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
      ...(own ? [...(m.text ? [["edit", "edit", "Edit"]] : []), ["delete", "trash", "Delete"]] : []),
    ];
    main.append(el("div", { class: "msg-actions", role: "toolbar", "aria-label": "Message actions" },
      acts.map(([act, ic, label]) => el("button", {
        class: `icon-btn sm${act === "delete" ? " danger" : ""}`, type: "button", title: label, "aria-label": label,
        dataset: { act }, html: icon(ic, 16),
      }))));
  }

  row.append(main);
  return row;
}

<<<<<<< HEAD
/** Poll card: tap an option to vote; bars show the live share of votes. */
function pollNode(m) {
  const uid = state.user?.uid;
  const voters = Object.keys(m.votes).filter((u) => m.votes[u].length);
  const counts = m.poll.options.map((_, i) => voters.filter((u) => m.votes[u].includes(i)).length);
  const mine = m.votes[uid] || [];
  const nameOf = (u) => (u === uid ? "You" : state.users.get(u)?.userName || "Someone");
  return el("div", { class: "poll" },
    el("strong", { class: "poll-q" }, `📊 ${m.poll.q}`),
    el("span", { class: "poll-hint muted small" }, m.poll.multi ? "Select one or more" : "Select one"),
    ...m.poll.options.map((o, i) => el("button", {
      class: `poll-opt${mine.includes(i) ? " mine" : ""}`, type: "button", dataset: { act: "vote", idx: String(i) }, "aria-pressed": String(mine.includes(i)),
      title: voters.filter((u) => m.votes[u].includes(i)).map(nameOf).join(", ") || "No votes yet",
    }, el("span", { class: "poll-bar", style: `width:${voters.length ? Math.round((counts[i] / voters.length) * 100) : 0}%` }),
      el("span", { class: "poll-label" }, mine.includes(i) ? "✓ " : "", o), el("span", { class: "poll-count" }, String(counts[i])))),
    el("span", { class: "poll-foot muted small" }, `${voters.length} vote${voters.length === 1 ? "" : "s"}`));
}

=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
/** GIF element. Cached per message so it neither flickers nor restarts on re-render. */
function gifNode(m) {
  const key = `gif:${m.id}`;
  const cached = imgCache.get(key);
  if (cached && cached.dataset.url === m.gif.url) return cached;

  const img = el("img", {
    class: "msg-gif", src: m.gif.url, alt: "GIF", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer",
    width: m.gif.w, height: m.gif.h,
  });
  const canvas = el("canvas", { class: "gif-frozen", "aria-hidden": "true" });
  const badge = el("span", { class: "gif-badge" }, "GIF");
  const play = el("span", { class: "gif-play", html: icon("play", 22) });
  const wrap = el("button", {
    class: "gif-wrap", type: "button", dataset: { act: "gif", url: m.gif.url }, "aria-label": "GIF",
    style: `aspect-ratio:${m.gif.w}/${m.gif.h}`,
  }, img, canvas, badge, play);

  // A paused GIF = its current frame drawn on a canvas (drawing cross-origin images is allowed).
  const freeze = () => {
    try {
      canvas.width = img.naturalWidth || m.gif.w; canvas.height = img.naturalHeight || m.gif.h;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      wrap.classList.add("paused");
    } catch { /* leave it playing */ }
  };
  wrap._freeze = freeze;
  img.addEventListener("load", () => {
    if (pinned) box.scrollTop = box.scrollHeight;
    if (!prefs.autoplayGifs) freeze();
  });
  imgCache.set(key, wrap);
  wrap.dataset.url = m.gif.url;
  return wrap;
}

/* ---------- Interaction ---------- */
function openReactionPopover(anchor, id) {
  const pick = (e) => { toggleReaction(id, e); closePopover(); };
  const bar = el("div", { class: "reaction-bar" },
    QUICK_REACTIONS.map((e) => el("button", { class: "react-opt", type: "button", "aria-label": `React ${e}`, onclick: () => pick(e) }, e)),
    el("button", {
      class: "react-opt more", type: "button", "aria-label": "More emoji", html: icon("plus", 16),
      onclick: () => showPopover(anchor, createEmojiPicker(pick), { placement: "top" }),
    }));
  showPopover(anchor, bar, { placement: "top" });
}

export function scrollToMessage(id) {
  const node = document.getElementById(`msg-${id}`);
  if (!node) { toast("That message isn't loaded yet. Scroll up to load earlier messages.", "info"); return; }
  node.scrollIntoView({ block: "center", behavior: "smooth" });
  node.classList.remove("flash");
  void node.offsetWidth;
  node.classList.add("flash");
}

/** Used by the pinned-message bar. */
export const jumpToMessage = scrollToMessage;

async function onClick(e) {
  const t = e.target.closest("[data-act]");
  const row = e.target.closest(".msg");
  const id = row?.dataset.id;

  if (!t) {
    // touch devices: tap a bubble to reveal actions
    if (row && e.target.closest(".bubble") && !e.target.closest("a") && matchMedia("(hover: none)").matches) {
      const open = row.classList.contains("show-actions");
      box.querySelectorAll(".show-actions").forEach((n) => n.classList.remove("show-actions"));
      if (!open) row.classList.add("show-actions");
    }
    return;
  }
  const msg = id ? getMessage(id) : null;
  switch (t.dataset.act) {
    case "react": if (msg) openReactionPopover(t, id); break;
    case "toggle-react": if (id) toggleReaction(id, t.dataset.emoji); break;
    case "reply": if (msg) startReply(msg); break;
    case "edit": if (msg) startEdit(msg); break;
    case "copy":
      if (msg) copyToClipboard(msg.text).then(() => toast("Copied to clipboard", "success", 1800)).catch(() => toast("Couldn't copy", "error"));
      break;
    case "delete":
      if (msg && await confirmDialog({ title: "Delete message?", message: "This removes the message for everyone in this chat.", confirmText: "Delete", danger: true })) {
        deleteMessage(id);
      }
      break;
    case "image": openLightbox(t.src); break;
    case "gif":
      if (!prefs.autoplayGifs) {
        if (t.classList.contains("paused")) t.classList.remove("paused"); else t._freeze?.();
      } else openLightbox(t.dataset.url);
      break;
    case "profile": if (t.dataset.uid) openProfile(t.dataset.uid); break;
    case "reveal": (t.dataset.ids || "").split(",").forEach((x) => revealed.add(x)); render("reaction"); break;
<<<<<<< HEAD
    case "vote": if (msg) votePoll(msg, Number(t.dataset.idx)); break;
    case "star": if (msg) { toggleStarFor(msg).then(() => render("reaction")); } break;
    case "report": if (msg) openReport({ userId: msg.userId, message: msg }); break;
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    case "forward": if (msg) openForward(msg); break;
    case "pin": if (msg) pinMessage(msg); break;
    case "unpin": if (id) unpinMessage(id); break;
    case "who": if (msg) openReactions(msg); break;
    case "goto": scrollToMessage(t.dataset.id); break;
    case "older": loadOlder(); break;
    case "hi": focusComposer("Hi 👋"); break;
    default: break;
  }
}
