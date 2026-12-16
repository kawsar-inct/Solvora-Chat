import { el, formatTime, copyToClipboard } from "./utils.js";
import { state } from "./state.js";
import { LIMITS } from "./config.js";
import { icon } from "./icons.js";
import { openModal, openLightbox, toast, confirmDialog } from "./ui.js";
import { sendMessage, getMessages, openChat, addDocReport } from "./chat.js";
import { isStarred, toggleStar } from "./userstate.js";
import { previewText } from "./utils.js";

/* ---------- Poll composer ---------- */
export function openPollComposer({ replyTo = null, onSent } = {}) {
  const q = el("input", { class: "input", id: "poll-q", maxlength: LIMITS.pollQ, placeholder: "Ask a question…", autocomplete: "off", "aria-label": "Poll question" });
  const opts = el("div", { class: "poll-opts" });
  const multi = el("input", { type: "checkbox", id: "poll-multi" });
  const add = el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "poll-add" }, html: `${icon("plus", 14)}<span>Add option</span>` });
  const addOpt = () => {
    if (opts.children.length >= LIMITS.pollMaxOptions) return;
    opts.append(el("input", { class: "input poll-opt-input", maxlength: LIMITS.pollOpt, placeholder: `Option ${opts.children.length + 1}`, autocomplete: "off", "aria-label": `Option ${opts.children.length + 1}` }));
    add.classList.toggle("hidden", opts.children.length >= LIMITS.pollMaxOptions);
  };
  addOpt(); addOpt();
  add.addEventListener("click", () => { addOpt(); opts.lastChild.focus(); });
  const send = el("button", { class: "btn btn-primary", type: "button", dataset: { act: "poll-send" } }, "Send poll");
  send.addEventListener("click", () => {
    const options = [...opts.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
    if (!q.value.trim()) return toast("Write a question first.", "error");
    if (options.length < 2) return toast("Add at least two options.", "error");
    if (sendMessage({ poll: { q: q.value, options, multi: multi.checked }, replyTo })) { ctrl.close(); onSent?.(); }
  });
  const ctrl = openModal({
    title: "Create poll",
    body: el("div", { class: "form-stack" }, q, opts, add, el("label", { class: "check-row" }, multi, el("span", {}, "Allow multiple answers"))),
    footer: [el("button", { class: "btn btn-ghost", type: "button", onclick: () => ctrl.close() }, "Cancel"), send],
  });
  setTimeout(() => q.focus(), 80);
  return ctrl;
}

/* ---------- Share location (as a map link — nothing is stored but the link) ---------- */
export async function shareLocation({ replyTo = null, onSent } = {}) {
  if (!navigator.geolocation) { toast("Location isn't available in this browser.", "error"); return; }
  const ok = await confirmDialog({ title: "Share your location?", message: "Everyone in this chat will see a map link to where you are right now.", confirmText: "Share" });
  if (!ok) return;
  navigator.geolocation.getCurrentPosition((pos) => {
    const lat = pos.coords.latitude.toFixed(4), lon = pos.coords.longitude.toFixed(4);   // ~10 m precision
    if (sendMessage({ text: `📍 My location: https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`, replyTo })) onSent?.();
  }, (err) => toast(err.code === 1 ? "Location permission was denied." : "Couldn't get your location.", "error"), { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 });
}

/* ---------- Starred messages ---------- */
export function starEntry(m) {
  const a = state.active;
  return {
    id: m.id, text: previewText(m).slice(0, 140), name: state.users.get(m.userId)?.userName || m.userName || "Someone",
    target: { type: a.type, roomId: a.roomId, partnerId: a.partnerId || null },
  };
}
export const toggleStarFor = (m) => toggleStar(starEntry(m));

export function openStarred() {
  const list = state.userState.starred;
  const body = el("div", { class: "member-list" }, list.length ? list.map((s) => el("button", {
    class: "member-row clickable-row starred-row", type: "button", dataset: { id: s.id },
    onclick: () => {
      ctrl.close();
      const t = s.target;
      openChat(t.type === "dm" ? { type: "dm", partnerId: t.partnerId } : t.type === "group" ? { type: "group", groupId: t.roomId } : { type: "global" });
      setTimeout(() => import("./messages.js").then((m) => m.jumpToMessage(s.id)), 900);
    },
  }, el("span", { class: "info-ic", html: icon("star", 18) }), el("span", { class: "member-main" }, el("strong", {}, s.name), el("span", { class: "muted small" }, s.text)))) : [el("p", { class: "muted small pad" }, "Star a message (☆ in its toolbar) to keep it here.")]);
  const ctrl = openModal({ title: `Starred messages${list.length ? ` (${list.length})` : ""}`, body });
  return ctrl;
}

/* ---------- Shared media ---------- */
export function openMedia() {
  const items = getMessages().filter((m) => !m.deleted && (m.image || m.gif));
  const grid = el("div", { class: "media-grid" }, items.length ? items.map((m) => {
    const src = m.image || m.gif.url;
    return el("button", { class: "media-tile", type: "button", title: formatTime(new Date(m.ts)), onclick: () => openLightbox(src) }, el("img", { src, alt: "Shared media", loading: "lazy", referrerpolicy: "no-referrer" }));
  }) : [el("p", { class: "muted small pad" }, "No photos or GIFs in the loaded messages yet.")]);
  return openModal({ title: "Shared media", body: grid });
}

/* ---------- Export the loaded messages as a text file ---------- */
export function exportChat() {
  const msgs = getMessages().filter((m) => !m.deleted);
  if (!msgs.length) { toast("Nothing to export yet.", "info"); return; }
  const title = document.getElementById("chat-title")?.textContent || "chat";
  const lines = msgs.map((m) => {
    const who = state.users.get(m.userId)?.userName || m.userName || "Someone";
    const body = m.text || (m.sticker ? "[sticker]" : m.gif ? `[GIF ${m.gif.url}]` : m.audio ? "[voice message]" : m.poll ? `[poll] ${m.poll.q} — ${m.poll.options.join(" / ")}` : m.image ? "[photo]" : "");
    return `[${new Date(m.ts).toLocaleString()}] ${who}${m.forwarded ? " (forwarded)" : ""}: ${body}`;
  });
  const blob = new Blob([`${title} — exported ${new Date().toLocaleString()}\n\n${lines.join("\n")}\n`], { type: "text/plain" });
  const a = el("a", { href: URL.createObjectURL(blob), download: `${title.replace(/[^\w-]+/g, "_")}.txt` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(`Exported ${msgs.length} messages`, "success", 2200);
}

/* ---------- Report ---------- */
export function openReport({ userId, message = null }) {
  const reasons = ["Spam", "Harassment or bullying", "Inappropriate content", "Impersonation", "Something else"];
  const sel = el("select", { class: "input", id: "report-reason", "aria-label": "Reason" }, reasons.map((r) => el("option", { value: r }, r)));
  const note = el("textarea", { class: "input", id: "report-note", rows: 3, maxlength: 200, placeholder: "Anything else we should know? (optional)" });
  const go = el("button", { class: "btn btn-danger", type: "button", dataset: { act: "report-send" } }, "Send report");
  go.addEventListener("click", async () => {
    go.disabled = true;
    const ok = await addDocReport({ kind: message ? "message" : "user", targetUser: userId, messageId: message?.id || "", roomId: message ? state.active.roomId : "", text: message ? previewText(message).slice(0, 200) : "", reason: sel.value, note: note.value.trim() });
    if (ok) { toast("Thanks — your report was sent.", "success", 2500); ctrl.close(); } else go.disabled = false;
  });
  const ctrl = openModal({
    title: message ? "Report message" : "Report user",
    body: el("div", { class: "form-stack" }, el("p", { class: "muted small" }, "Reports are private. They're stored for the app owner to review; the person isn't told."), sel, note),
    footer: [el("button", { class: "btn btn-ghost", type: "button", onclick: () => ctrl.close() }, "Cancel"), go],
  });
  return ctrl;
}

/* ---------- Profile link + data download ---------- */
export const profileLink = (username) => `${location.origin}${location.pathname}?add=${encodeURIComponent(username)}`;
export const copyProfileLink = (username) => copyToClipboard(profileLink(username)).then(() => toast("Profile link copied — anyone with it can add you", "success", 2500)).catch(() => toast("Couldn't copy", "error"));

export function downloadMyData() {
  const p = state.profile || {};
  const data = {
    exportedAt: new Date().toISOString(),
    profile: { name: p.userName, username: p.username, about: p.about, status: p.status, joined: p.createdAt ? new Date(p.createdAt).toISOString() : null },
    private: state.privateProfile,
    contacts: [...state.contacts].map((id) => ({ id, name: state.users.get(id)?.userName || null, username: state.users.get(id)?.username || null })),
    blocked: [...state.blocked],
    groups: [...state.groups.values()].map((g) => ({ id: g.id, name: g.name, members: g.members.length })),
    communities: [...state.communities.values()].map((c) => ({ id: c.id, name: c.name })),
    starred: state.userState.starred, archived: state.userState.archived, ignored: state.userState.ignored,
  };
  const a = el("a", { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })), download: "codeen-chat-my-data.json" });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("Your data was downloaded", "success", 2200);
}
