import { $, el, compressImage, firebaseErrorMessage } from "./utils.js";
import { state, on } from "./state.js";
import { LIMITS } from "./config.js";
import { icon } from "./icons.js";
<<<<<<< HEAD
import { showPopover, closePopover, showMenu, toast } from "./ui.js";
import { openPollComposer, shareLocation } from "./chat-tools.js";
=======
import { showPopover, closePopover, toast } from "./ui.js";
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
import { createMediaPicker } from "./picker.js";
import { prefs } from "./store.js";
import { previewText, fmtDuration } from "./utils.js";
import { canRecord, startRecorder } from "./voice.js";
import { initMentions, extractMentions } from "./mentions.js";
import { isContact, addContact } from "./userstate.js";
import { toggleBlock } from "./profile.js";
import { isBlocked, unblockUser } from "./blocks.js";
import { sendMessage, editMessage, notifyTyping, stopTyping, getMessages } from "./chat.js";

let recBar, recTime, rec = null, mentionCtl, contactBar;
let input, sendBtn, emojiBtn, attachBtn, fileInput, attachPreview, contextBar, counter, dropzone, blockBar, rowEl, hintEl;
let replyTo = null;
let editing = null;
let image = "";
let currentRoom = null;
let draftBeforeEdit = "";
const drafts = new Map();

export function initComposer() {
  input = $("#message-input");
  sendBtn = $("#send-btn");
  emojiBtn = $("#emoji-btn");
  attachBtn = $("#attach-btn");
  fileInput = $("#file-input");
  attachPreview = $("#attach-preview");
  contextBar = $("#context-bar");
  counter = $("#char-counter");
  dropzone = $("#dropzone");
  blockBar = $("#block-bar");
  rowEl = $(".composer-row");
  hintEl = $("#composer-hint");

  input.addEventListener("input", () => { autosize(); refresh(); if (input.value.trim()) notifyTyping(); else stopTyping(); });
  input.addEventListener("keydown", onKeyDown);
  input.addEventListener("paste", onPaste);
  input.addEventListener("blur", stopTyping);
  sendBtn.addEventListener("click", () => (micMode() ? startVoice() : submit()));

  // voice-note bar
  recTime = el("span", { class: "rec-time" }, "0:00");
  recBar = el("div", { id: "rec-bar", class: "rec-bar hidden", role: "status", "aria-label": "Recording voice message" },
    el("button", { class: "icon-btn", type: "button", "aria-label": "Cancel recording", dataset: { act: "rec-cancel" }, html: icon("trash", 18), onclick: () => finishVoice(false) }),
    el("span", { class: "rec-dot" }), recTime, el("span", { class: "muted small rec-hint" }, "Recording… tap send when done"),
    el("button", { class: "send-btn", type: "button", "aria-label": "Send voice message", dataset: { act: "rec-send" }, html: icon("send", 18), onclick: () => finishVoice(true) }));
  rowEl.before(recBar);
  contactBar = el("div", { id: "contact-bar", class: "block-bar contact-bar hidden", role: "status" });
  blockBar.before(contactBar);
  mentionCtl = initMentions(input, input.closest(".input-wrap"));
  input.addEventListener("input", () => mentionCtl.update());
  input.addEventListener("blur", () => setTimeout(() => mentionCtl.close(), 120));

  emojiBtn.addEventListener("click", openPicker);
<<<<<<< HEAD
  attachBtn.addEventListener("click", () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    showMenu(attachBtn, [
      { label: "Photo", icon: "image", onClick: () => fileInput.click() },
      { label: "Poll", icon: "chart", onClick: () => openPollComposer({ replyTo, onSent: () => { replyTo = null; refresh(); } }) },
      { label: "Location", icon: "mapPin", onClick: () => shareLocation({ replyTo, onSent: () => { replyTo = null; refresh(); } }) },
      SR && { label: "Dictate (speech to text)", icon: "mic", onClick: () => dictate(SR) },
    ], { placement: "top", align: "start" });
  });
=======
  attachBtn.addEventListener("click", () => fileInput.click());
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  fileInput.addEventListener("change", () => {
    const f = fileInput.files?.[0];
    fileInput.value = "";
    if (f) attachFile(f);
  });

  // Drag & drop
  const chat = $("#chat");
  let depth = 0;
  chat.addEventListener("dragenter", (e) => { if (hasFiles(e)) { depth++; dropzone.classList.add("show"); } });
  chat.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; dropzone.classList.remove("show"); } });
  chat.addEventListener("dragover", (e) => { if (hasFiles(e)) e.preventDefault(); });
  chat.addEventListener("drop", (e) => {
    depth = 0; dropzone.classList.remove("show");
    const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith("image/"));
    if (f) { e.preventDefault(); attachFile(f); }
  });

  on("chat-changed", (active) => {
    if (rec) finishVoice(false);
    if (currentRoom) drafts.set(currentRoom, editing ? draftBeforeEdit : input.value);
    currentRoom = active.roomId;
    replyTo = null; editing = null; image = "";
    input.value = drafts.get(active.roomId) || "";
    autosize(); refresh();
    if (matchMedia("(hover: hover)").matches) input.focus();
  });
  refresh();
}

/* ---------- Emoji / stickers / GIFs ---------- */
function openPicker() {
  const sendMedia = (payload) => {
    if (editing) { toast("Finish editing before sending a sticker or GIF.", "info"); return; }
    if (sendMessage({ ...payload, replyTo })) {
      replyTo = null; refresh(); closePopover();
    }
  };
  const picker = createMediaPicker({
    onEmoji: (e) => insertAtCaret(e),
    onSticker: (sticker) => sendMedia({ sticker }),
    onGif: (gif) => sendMedia({ gif }),
  });
  showPopover(emojiBtn, picker, { placement: "top", align: "start", sheet: true });
}

const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");

function autosize() {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 168) + "px";
}

function insertAtCaret(text) {
  const { selectionStart: s, selectionEnd: e, value } = input;
  input.value = value.slice(0, s) + text + value.slice(e);
  input.selectionStart = input.selectionEnd = s + text.length;
  input.focus();
  input.dispatchEvent(new Event("input"));
}

function onKeyDown(e) {
  if (mentionCtl.onKey(e)) { e.preventDefault(); return; }
  const enter = e.key === "Enter" && !e.isComposing;
  if (enter && (prefs.enterToSend ? !e.shiftKey : (e.ctrlKey || e.metaKey))) {
    e.preventDefault();
    submit();
  } else if (e.key === "Escape") {
    if (editing || replyTo) { cancelContext(); closePopover(); }
  } else if (e.key === "ArrowUp" && !input.value && !editing) {
    const uid = state.user?.uid;
    const last = getMessages().reverse().find((m) => m.userId === uid && !m.deleted && m.text && !m.pending);
    if (last) { e.preventDefault(); startEdit(last); }
  }
}

function onPaste(e) {
  const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/"));
  if (f) { e.preventDefault(); attachFile(f); }
}

async function attachFile(file) {
  if (editing) { toast("Finish editing before attaching an image.", "info"); return; }
  try {
    attachBtn.disabled = true;
    image = await compressImage(file);
    refresh();
    input.focus();
  } catch (err) {
    toast(err.message || firebaseErrorMessage(err), "error");
  } finally {
    attachBtn.disabled = false;
  }
}

async function submit() {
  const text = input.value;
  if (editing) {
    const ok = await editMessage(editing.id, text);
    if (ok) { input.value = draftBeforeEdit; editing = null; autosize(); refresh(); }
    return;
  }
  if (sendMessage({ text, image, replyTo, mentions: extractMentions(text) })) {
    input.value = "";
    image = ""; replyTo = null;
    drafts.delete(currentRoom);
    autosize(); refresh();
    input.focus();
  }
}

<<<<<<< HEAD
/* ---------- Dictation (browser speech-to-text, Chromium/Safari) ---------- */
let dictating = null;
function dictate(SR) {
  if (dictating) { dictating.stop(); return; }
  const r = new SR();
  r.lang = navigator.language || "en-US"; r.interimResults = false; r.continuous = false;
  r.onresult = (e) => { const t = [...e.results].map((x) => x[0].transcript).join(" ").trim(); if (t) insertAtCaret(`${t} `); };
  r.onerror = (e) => toast(e.error === "not-allowed" ? "Microphone access is blocked." : "Couldn't hear that — try again.", "error");
  r.onend = () => { dictating = null; };
  dictating = r;
  try { r.start(); toast("Listening… speak now", "info", 2000); } catch { dictating = null; }
}

=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
/* ---------- Voice notes ---------- */
const micMode = () => !editing && !image && !input.value.trim() && canRecord();

async function startVoice() {
  if (rec) return;
  try {
    const ctrl = await startRecorder({ onTick: (s) => { recTime.textContent = fmtDuration(s); }, onLimit: () => finishVoice(true) });
    rec = { ctrl };
    recTime.textContent = "0:00";
    refresh();
  } catch (err) {
    toast(err?.name === "NotAllowedError" ? "Microphone access is blocked. Allow it in your browser's site settings." : "Couldn't start recording on this device.", "error", 5000);
  }
}
async function finishVoice(send) {
  if (!rec) return;
  const { ctrl } = rec; rec = null;
  refresh();
  if (!send) { ctrl.cancel(); return; }
  const out = await ctrl.stop();
  if (!out) return;
  if (out.dur < 0.6) { toast("That was too short — hold on a little longer.", "info"); return; }
  if (out.data.length > LIMITS.voiceMaxData) { toast("That recording is too large to send. Try a shorter one.", "error"); return; }
  if (sendMessage({ audio: { data: out.data, dur: out.dur }, replyTo })) { replyTo = null; refresh(); }
}

/* ---------- Reply / edit context ---------- */
export function startReply(msg) {
  editing = null; replyTo = msg;
  refresh();
  input.focus();
}

export function startEdit(msg) {
  if (!editing) draftBeforeEdit = input.value;
  replyTo = null; image = ""; editing = msg;
  input.value = msg.text;
  autosize(); refresh();
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);
}

export function cancelContext() {
  if (editing) input.value = draftBeforeEdit;
  editing = null; replyTo = null;
  autosize(); refresh();
}

export const focusComposer = (prefill = "") => {
  if (prefill && !input.value) { input.value = prefill; autosize(); refresh(); }
  input.focus();
};

/* ---------- View ---------- */
function refresh() {
  // context bar
  contextBar.replaceChildren();
  contextBar.classList.toggle("hidden", !replyTo && !editing);
  if (replyTo || editing) {
    const m = replyTo || editing;
    const who = m.userId === state.user?.uid ? "yourself" : (state.users.get(m.userId)?.userName || m.userName);
    contextBar.append(
      el("span", { class: "ctx-icon", html: icon(editing ? "edit" : "reply", 16) }),
      el("div", { class: "ctx-text" },
        el("strong", {}, editing ? "Editing message" : `Replying to ${who}`),
        el("span", {}, editing ? "Press Esc to cancel" : previewText(m).slice(0, 120))),
      el("button", { class: "icon-btn sm", type: "button", "aria-label": "Cancel", html: icon("x", 16), onclick: cancelContext }),
    );
  }

  // attachment preview
  attachPreview.replaceChildren();
  attachPreview.classList.toggle("hidden", !image);
  if (image) {
    attachPreview.append(
      el("div", { class: "thumb" },
        el("img", { src: image, alt: "Attachment preview" }),
        el("button", { class: "thumb-x", type: "button", "aria-label": "Remove image", html: icon("x", 14), onclick: () => { image = ""; refresh(); } })),
    );
  }

  // blocked DM / announcement-only group / recording: replace the composer with a notice or the recorder
  const partner = state.active.type === "dm" ? state.users.get(state.active.partnerId) : null;
  const blocked = state.active.type === "dm" && isBlocked(state.active.partnerId);
  const grp = state.active.type === "group" ? state.groups.get(state.active.roomId) : null;
  const locked = !!grp && grp.announce && !grp.admins.includes(state.user?.uid);
  const hideRow = blocked || locked || !!rec;
  recBar.classList.toggle("hidden", !rec);
  blockBar.classList.toggle("hidden", !blocked && !locked);
  rowEl.classList.toggle("hidden", hideRow);
  hintEl.classList.toggle("hidden", hideRow);
  blockBar.replaceChildren();
  contactBar.replaceChildren();
  const unknown = state.active.type === "dm" && !blocked && partner && !isContact(partner.uid);
  contactBar.classList.toggle("hidden", !unknown);
  if (unknown) {
    contactBar.append(
      el("span", { class: "ctx-icon", html: icon("userPlus", 16) }),
      el("span", { class: "block-text" }, `${partner.userName} isn't in your contacts.`),
      el("button", { class: "btn btn-primary btn-sm", type: "button", dataset: { act: "add-contact-bar" }, onclick: () => addContact(partner.uid) }, "Add"),
      el("button", { class: "btn btn-ghost btn-sm danger-text", type: "button", onclick: () => toggleBlock(partner.uid) }, "Block"));
  }
  if (locked) {
    blockBar.append(el("span", { class: "ctx-icon", html: icon("info", 16) }), el("span", { class: "block-text" }, "Only admins can send messages in this announcement group."));
  } else if (blocked) {
    const pid = state.active.partnerId;
    blockBar.append(
      el("span", { class: "ctx-icon", html: icon("ban", 16) }),
      el("span", { class: "block-text" }, `You blocked ${partner?.userName || "this contact"}. You can't message each other.`),
      el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "unblock-bar" }, onclick: () => unblockUser(pid) }, "Unblock"));
  }
  input.spellcheck = !!prefs.spellcheck;
  hintEl.textContent = prefs.enterToSend
    ? "Enter to send · Shift+Enter for a new line · **bold** *italic* `code`"
    : "Ctrl/⌘+Enter to send · Enter for a new line · **bold** *italic* `code`";

  // counter & send state
  const len = input.value.length;
  const over = len > LIMITS.messageLength;
  counter.textContent = `${len}/${LIMITS.messageLength}`;
  counter.classList.toggle("hidden", len < LIMITS.messageLength * 0.8);
  counter.classList.toggle("over", over);
  const empty = !input.value.trim() && !image;
  const mic = micMode();
  sendBtn.disabled = mic ? false : empty || over;
  sendBtn.classList.toggle("mic", mic);
  sendBtn.setAttribute("aria-label", editing ? "Save edit" : mic ? "Record voice message" : "Send message");
  sendBtn.innerHTML = icon(editing ? "check" : mic ? "mic" : "send", 18);
  attachBtn.classList.toggle("hidden", !!editing);
  input.placeholder = editing ? "Edit your message…"
    : state.active.type === "dm" ? `Message ${state.users.get(state.active.partnerId)?.userName || ""}`.trim()
    : grp ? `Message ${grp.name}` : "Message everyone…";
}

["users", "blocks", "prefs", "groups", "userstate"].forEach((evt) => on(evt, () => { if (input) refresh(); }));
