import { el, copyToClipboard } from "./utils.js";
import { state } from "./state.js";
import { icon } from "./icons.js";
import { avatar, openModal, openLightbox, confirmDialog, toast } from "./ui.js";
import { isOnline, presenceLabel, handleOf } from "./users.js";
import { isBlocked, blockUser, unblockUser } from "./blocks.js";
import { openChat } from "./chat.js";
import { openSettings } from "./settings.js";

/** Confirm, then block / unblock. Resolves true when the state changed. */
export async function toggleBlock(uid) {
  const u = state.users.get(uid);
  const name = u?.userName || "this contact";
  if (isBlocked(uid)) return unblockUser(uid).then((ok) => { if (ok) toast(`${name} unblocked`, "success", 2200); return ok; });
  const yes = await confirmDialog({
    title: `Block ${name}?`,
    message: `${name} won't be able to send you direct messages, and their messages in Global Chat are hidden from you. They aren't told that you blocked them. You can unblock anytime in Settings → Privacy.`,
    confirmText: "Block", danger: true,
  });
  if (!yes) return false;
  const ok = await blockUser(uid);
  if (ok) toast(`${name} blocked`, "success", 2200);
  return ok;
}

function infoRow(ic, label, value, extra) {
  return el("div", { class: "info-row" },
    el("span", { class: "info-ic", html: icon(ic, 18) }),
    el("div", { class: "info-main" }, el("span", { class: "muted small" }, label), el("strong", {}, value)),
    extra || null);
}

export function openProfile(uid) {
  const self = uid === state.user?.uid;
  const u = state.users.get(uid) || (self ? state.profile : null);
  if (!u) { toast("That profile isn't available.", "error"); return; }
  const blocked = isBlocked(uid);

  const av = avatar({ ...u, uid }, "2xl", { presence: !self && isOnline(u) ? "online" : self ? "online" : null });
  if (u.userPhoto) { av.classList.add("zoomable"); av.addEventListener("click", () => openLightbox(u.userPhoto)); }

  const rows = [];
  if (u.username) rows.push(infoRow("at", "Username", handleOf(u)));
  if (u.phone) {
    rows.push(infoRow("phone", "Phone", u.phone, el("button", {
      class: "icon-btn sm", type: "button", title: "Copy number", "aria-label": "Copy phone number", html: icon("copy", 15),
      onclick: () => copyToClipboard(u.phone).then(() => toast("Number copied", "success", 1600)),
    })));
  }
  const pres = presenceLabel(u);
  if (!self && pres) rows.push(infoRow("clock", "Status", pres));

  const actions = self
    ? [el("button", { class: "btn btn-primary", type: "button", onclick: () => { ctrl.close(); openSettings({ tab: "profile" }); } }, "Edit profile")]
    : [
        !blocked ? el("button", { class: "btn btn-primary", type: "button", onclick: () => { ctrl.close(); openChat({ type: "dm", partnerId: uid }); } }, "Message") : null,
        el("button", {
          class: `btn ${blocked ? "btn-ghost" : "btn-ghost danger-text"}`, type: "button", dataset: { act: "toggle-block" },
          html: `${icon(blocked ? "unlock" : "ban", 16)}<span>${blocked ? "Unblock" : "Block"}</span>`,
          onclick: async () => { if (await toggleBlock(uid)) ctrl.close(); },
        }),
      ];

  const body = el("div", { class: "profile-card" },
    av,
    el("h3", { class: "pc-name" }, u.userName),
    u.username ? el("p", { class: "pc-handle" }, handleOf(u)) : null,
    u.status ? el("p", { class: "pc-status" }, u.status) : (self ? null : el("p", { class: "muted small" }, "No status set")),
    blocked ? el("p", { class: "pc-blocked" }, "You blocked this contact") : null,
    rows.length ? el("div", { class: "info-list" }, rows) : null,
    el("div", { class: "pc-actions" }, actions));
  const ctrl = openModal({ title: self ? "Your profile" : "Contact info", body });
  return ctrl;
}
