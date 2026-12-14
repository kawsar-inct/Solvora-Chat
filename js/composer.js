import { $, el, compressImage, firebaseErrorMessage } from "./utils.js";
import { state, on } from "./state.js";
import { LIMITS } from "./config.js";
import { icon } from "./icons.js";
import { showPopover, closePopover, toast } from "./ui.js";
import { createMediaPicker } from "./picker.js";
import { prefs } from "./store.js";
import { previewText } from "./utils.js";
import { isBlocked, unblockUser } from "./blocks.js";
import { sendMessage, editMessage, notifyTyping, stopTyping, getMessages } from "./chat.js";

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
  sendBtn.addEventListener("click", submit);

  emojiBtn.addEventListener("click", openPicker);
  attachBtn.addEventListener("click", () => fileInput.click());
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
  if (sendMessage({ text, image, replyTo })) {
    input.value = "";
    image = ""; replyTo = null;
    drafts.delete(currentRoom);
    autosize(); refresh();
    input.focus();
  }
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

  // blocked DM: replace the composer with a notice
  const partner = state.active.type === "dm" ? state.users.get(state.active.partnerId) : null;
  const blocked = state.active.type === "dm" && isBlocked(state.active.partnerId);
  blockBar.classList.toggle("hidden", !blocked);
  rowEl.classList.toggle("hidden", blocked);
  hintEl.classList.toggle("hidden", blocked);
  blockBar.replaceChildren();
  if (blocked) {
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
  sendBtn.disabled = empty || over;
  sendBtn.setAttribute("aria-label", editing ? "Save edit" : "Send message");
  sendBtn.innerHTML = icon(editing ? "check" : "send", 18);
  attachBtn.classList.toggle("hidden", !!editing);
  input.placeholder = editing ? "Edit your message…" : state.active.type === "dm"
    ? `Message ${state.users.get(state.active.partnerId)?.userName || ""}`.trim()
    : "Message everyone…";
}

["users", "blocks", "prefs"].forEach((evt) => on(evt, () => { if (input) refresh(); }));
