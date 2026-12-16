import { el, copyToClipboard } from "./utils.js";
import { state } from "./state.js";
import { icon } from "./icons.js";
import { avatar, openModal, openLightbox, confirmDialog, toast } from "./ui.js";
import { isOnline, presenceLabel, handleOf, fetchProfile } from "./users.js";
import { isBlocked, blockUser, unblockUser } from "./blocks.js";
import { isContact, addContact, removeContact } from "./userstate.js";
import { openChat } from "./chat.js";
import { openSettings } from "./settings.js";
<<<<<<< HEAD
import { copyProfileLink, openReport } from "./chat-tools.js";
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
import { storiesByUser } from "./stories.js";
import { openStoryViewer } from "./story-ui.js";

/** Confirm, then block / unblock. Resolves true when the state changed. */
export async function toggleBlock(uid) {
  const u = state.users.get(uid);
  const name = u?.userName || "this contact";
  if (isBlocked(uid)) return unblockUser(uid).then((ok) => { if (ok) toast(`${name} unblocked`, "success", 2200); return ok; });
  const yes = await confirmDialog({
    title: `Block ${name}?`,
    message: `${name} won't be able to send you direct messages, and their messages in groups and Global Chat are hidden from you. They aren't told that you blocked them. You can unblock anytime in Settings → Privacy.`,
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

/** Full profile card for anyone (loads the profile if you haven't met them yet). */
export async function openProfile(uid) {
  const self = uid === state.user?.uid;
  const u = state.users.get(uid) || (self ? state.profile : null) || await fetchProfile(uid);
  if (!u) { toast("That profile isn't available.", "error"); return; }
  const blocked = isBlocked(uid);
  const contact = isContact(uid);
  const stories = storiesByUser().get(uid) || [];

  const av = avatar({ ...u, uid }, "2xl", { presence: self ? (u.hideStatus ? null : "online") : isOnline(u) ? "online" : null });
  if (stories.length) {
    av.classList.add("has-story");
    av.title = "View story"; av.addEventListener("click", () => { ctrl.close(); openStoryViewer(uid); });
  } else if (u.userPhoto) { av.classList.add("zoomable"); av.addEventListener("click", () => openLightbox(u.userPhoto)); }

  const common = self ? [] : [...state.groups.values()].filter((g) => g.members.includes(uid));
  const rows = [];
  if (u.username) rows.push(infoRow("at", "Username", handleOf(u)));
  if (u.phone) rows.push(infoRow("phone", "Phone", u.phone, el("button", {
    class: "icon-btn sm", type: "button", title: "Copy number", "aria-label": "Copy phone number", html: icon("copy", 15),
    onclick: () => copyToClipboard(u.phone).then(() => toast("Number copied", "success", 1600)),
  })));
  const pres = presenceLabel(u);
  if (!self && pres) rows.push(infoRow("clock", "Last seen", pres));
  if (u.createdAt) rows.push(infoRow("user", "Joined", new Date(u.createdAt).toLocaleDateString([], { year: "numeric", month: "long", day: "numeric" })));
  if (common.length) rows.push(infoRow("chat", `${common.length} group${common.length === 1 ? "" : "s"} in common`, common.map((g) => g.name).slice(0, 4).join(", ") + (common.length > 4 ? "…" : "")));
  if (stories.length) rows.push(infoRow("stories", "Stories", `${stories.length} active`));

  const actions = self
<<<<<<< HEAD
    ? [el("button", { class: "btn btn-primary", type: "button", onclick: () => { ctrl.close(); openSettings({ tab: "profile" }); } }, "Edit profile"),
       u.username ? el("button", { class: "btn btn-ghost", type: "button", dataset: { act: "copy-profile-link" }, html: `${icon("link", 16)}<span>Copy profile link</span>`, onclick: () => copyProfileLink(u.username) }) : null]
=======
    ? [el("button", { class: "btn btn-primary", type: "button", onclick: () => { ctrl.close(); openSettings({ tab: "profile" }); } }, "Edit profile")]
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    : [
        !blocked ? el("button", { class: "btn btn-primary", type: "button", dataset: { act: "msg" }, onclick: () => { ctrl.close(); openChat({ type: "dm", partnerId: uid }); } }, "Message") : null,
        el("button", {
          class: "btn btn-ghost", type: "button", dataset: { act: "toggle-contact" },
          html: `${icon(contact ? "check" : "userPlus", 16)}<span>${contact ? "In contacts" : "Add contact"}</span>`,
          onclick: async () => {
            if (contact) { if (await confirmDialog({ title: `Remove ${u.userName}?`, message: "They'll disappear from your chat list (existing messages stay). You can add them again anytime.", confirmText: "Remove", danger: true })) { await removeContact(uid); ctrl.close(); } }
            else { await addContact(uid); toast(`${u.userName} added`, "success", 1800); ctrl.close(); }
          },
        }),
        el("button", {
          class: `btn ${blocked ? "btn-ghost" : "btn-ghost danger-text"}`, type: "button", dataset: { act: "toggle-block" },
          html: `${icon(blocked ? "unlock" : "ban", 16)}<span>${blocked ? "Unblock" : "Block"}</span>`,
          onclick: async () => { if (await toggleBlock(uid)) ctrl.close(); },
        }),
<<<<<<< HEAD
        el("button", { class: "btn btn-ghost danger-text", type: "button", dataset: { act: "report-user" }, html: `${icon("flag", 16)}<span>Report</span>`, onclick: () => { ctrl.close(); openReport({ userId: uid }); } }),
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
      ];

  const body = el("div", { class: "profile-card" },
    av,
    el("h3", { class: "pc-name" }, u.userName),
    u.username ? el("p", { class: "pc-handle" }, handleOf(u)) : null,
    u.status ? el("p", { class: "pc-status" }, u.status) : null,
    u.about ? el("p", { class: "pc-about" }, u.about) : null,
    blocked ? el("p", { class: "pc-blocked" }, "You blocked this contact") : null,
    rows.length ? el("div", { class: "info-list" }, rows) : null,
    el("div", { class: "pc-actions" }, actions));
  const ctrl = openModal({ title: self ? "Your profile" : "Contact info", body });
  return ctrl;
}
