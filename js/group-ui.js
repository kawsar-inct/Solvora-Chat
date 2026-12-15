import { el, debounce, firebaseErrorMessage } from "./utils.js";
import { state, on } from "./state.js";
import { LIMITS } from "./config.js";
import { icon } from "./icons.js";
import { avatar, openModal, confirmDialog, showMenu, toast } from "./ui.js";
import { cropAvatar } from "./avatar-crop.js";
import { handleOf, fetchProfiles } from "./users.js";
import { openChat } from "./chat.js";
import { createGroup, updateGroup, addGroupMembers, removeGroupMember, setGroupAdmin, leaveGroup, isGroupAdmin } from "./groups.js";
import { isIgnored, setIgnored, isArchived, archiveChat, unarchiveChat, archivedAt } from "./userstate.js";
import { openProfile } from "./profile.js";

/** Checklist of your contacts. selected is a live Set. */
export function contactChecklist({ exclude = [], selected = new Set() } = {}) {
  const search = el("input", { class: "input", type: "search", placeholder: "Search contacts…", autocomplete: "off", "aria-label": "Search contacts" });
  const list = el("div", { class: "check-list", role: "group" });
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    const people = [...state.contacts].map((id) => state.users.get(id)).filter((u) => u && !exclude.includes(u.uid) && !state.blocked.has(u.uid))
      .filter((u) => !q || u.userName.toLowerCase().includes(q) || (u.username || "").includes(q.replace(/^@/, "")))
      .sort((a, b) => a.userName.localeCompare(b.userName));
    list.replaceChildren(...(people.length ? people.map((u) => {
      const cb = el("input", { type: "checkbox", dataset: { uid: u.uid } }); cb.checked = selected.has(u.uid);
      cb.addEventListener("change", () => { cb.checked ? selected.add(u.uid) : selected.delete(u.uid); });
      return el("label", { class: "check-row" }, cb, avatar(u, "sm"), el("span", { class: "check-name" }, u.userName), el("span", { class: "muted small" }, handleOf(u)));
    }) : [el("p", { class: "muted small pad" }, state.contacts.size ? "No matches." : "No contacts yet — add people first (＋ → Add contact).")]));
  };
  search.addEventListener("input", debounce(draw, 120));
  draw();
  return { node: el("div", { class: "checklist" }, search, list), selected };
}

/** Photo chooser button + preview. Returns { node, get() }. */
export function photoPicker({ name = () => "", initial = "", uidSeed = "new" } = {}) {
  let photo = initial;
  const host = el("div", { class: "avatar-host" });
  const file = el("input", { type: "file", accept: "image/*", hidden: true });
  const draw = () => host.replaceChildren(avatar({ uid: uidSeed, userName: name() || "?", userPhoto: photo }, "xl"));
  const btn = el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "pick-photo" }, html: `${icon("camera", 15)}<span>Choose photo</span>`, onclick: () => file.click() });
  file.addEventListener("change", async () => {
    const f = file.files?.[0]; file.value = ""; if (!f) return;
    try { const d = await cropAvatar(f); if (d) { photo = d; draw(); } } catch (e) { toast(e.message, "error"); }
  });
  draw();
  return { node: el("div", { class: "profile-photo" }, host, el("div", { class: "pp-actions" }, btn, file)), get: () => photo, redraw: draw };
}

export function openCreateGroup() {
  const name = el("input", { class: "input", id: "grp-name", maxlength: LIMITS.groupName, placeholder: "Group name", autocomplete: "off" });
  const desc = el("input", { class: "input", id: "grp-desc", maxlength: LIMITS.groupDesc, placeholder: "Description (optional)", autocomplete: "off" });
  const pp = photoPicker({ name: () => name.value });
  name.addEventListener("input", () => pp.redraw());
  const list = contactChecklist();
  const create = el("button", { class: "btn btn-primary", type: "button", dataset: { act: "create-group" } }, "Create group");
  create.addEventListener("click", async () => {
    create.disabled = true;
    try {
      const id = await createGroup({ name: name.value, description: desc.value, photo: pp.get(), members: [...list.selected] });
      ctrl.close(); openChat({ type: "group", groupId: id });
      toast("Group created", "success", 2000);
    } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); create.disabled = false; }
  });
  const ctrl = openModal({
    title: "New group",
    body: el("div", { class: "form-stack" }, pp.node, name, desc, el("h4", { class: "subhead" }, "Add members"), list.node),
    footer: [el("button", { class: "btn btn-ghost", type: "button", onclick: () => ctrl.close() }, "Cancel"), create],
  });
  setTimeout(() => name.focus(), 80);
  return ctrl;
}

export function openAddMembers(gid) {
  const g = state.groups.get(gid); if (!g) return;
  const list = contactChecklist({ exclude: g.members });
  const add = el("button", { class: "btn btn-primary", type: "button", dataset: { act: "add-members" } }, "Add");
  add.addEventListener("click", async () => {
    if (!list.selected.size) return;
    try { await addGroupMembers(gid, [...list.selected]); toast("Members added", "success", 1800); ctrl.close(); } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); }
  });
  const ctrl = openModal({ title: "Add members", body: list.node, footer: [el("button", { class: "btn btn-ghost", type: "button", onclick: () => ctrl.close() }, "Cancel"), add] });
  return ctrl;
}

export function openGroupInfo(gid) {
  if (!state.groups.get(gid)) return;
  const body = el("div", { class: "group-info" });
  const draw = () => {
    const g = state.groups.get(gid);
    if (!g) { ctrl?.close(); return; }
    const admin = isGroupAdmin(g);
    const name = el("input", { class: "input", id: "gi-name", maxlength: LIMITS.groupName, value: g.name, disabled: !admin, "aria-label": "Group name" });
    const desc = el("input", { class: "input", id: "gi-desc", maxlength: LIMITS.groupDesc, value: g.description, placeholder: admin ? "Add a description" : "", disabled: !admin, "aria-label": "Group description" });
    const pp = admin ? photoPicker({ name: () => name.value, initial: g.photo, uidSeed: g.id }) : null;
    const head = admin ? pp.node : el("div", { class: "profile-photo" }, avatar({ uid: g.id, userName: g.name, userPhoto: g.photo }, "2xl"));
    const save = admin ? el("button", { class: "btn btn-primary btn-sm", type: "button", dataset: { act: "save-group" }, onclick: async () => {
      try { await updateGroup(gid, { name: name.value, description: desc.value, photo: pp.get() }); toast("Group updated", "success", 1800); } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); }
    } }, "Save changes") : null;

    const members = g.members.map((id) => state.users.get(id) || { uid: id, userName: "Loading…" })
      .sort((a, b) => (g.admins.includes(b.uid) - g.admins.includes(a.uid)) || a.userName.localeCompare(b.userName));
    const rows = members.map((u) => {
      const isMe = u.uid === state.user.uid, isAdm = g.admins.includes(u.uid);
      return el("div", { class: "member-row", dataset: { uid: u.uid } },
        avatar(u, "md"),
        el("div", { class: "member-main" }, el("strong", {}, isMe ? `${u.userName} (you)` : u.userName), el("span", { class: "muted small" }, handleOf(u) || u.status || "")),
        isAdm ? el("span", { class: "badge-admin" }, "Admin") : null,
        !isMe ? el("button", {
          class: "icon-btn sm", type: "button", "aria-label": `Options for ${u.userName}`, html: icon("dots", 16),
          onclick: (e) => showMenu(e.currentTarget, [
            { label: "View profile", icon: "user", onClick: () => openProfile(u.uid) },
            admin && { label: isAdm ? "Remove admin" : "Make admin", icon: "crown", onClick: () => setGroupAdmin(gid, u.uid, !isAdm).catch((er) => toast(er.message, "error")) },
            admin && { label: "Remove from group", icon: "trash", danger: true, onClick: () => removeGroupMember(gid, u.uid).catch((er) => toast(er.message, "error")) },
          ]),
        }) : null);
    });
    const archived = isArchived(gid, g.lastMessageAt);
    body.replaceChildren(
      head, el("label", { class: "label", for: "gi-name" }, "Name"), name,
      el("label", { class: "label", for: "gi-desc" }, "Description"), desc,
      g.announce ? el("p", { class: "muted small" }, "📢 Announcement group — only admins can post.") : null,
      save ? el("div", { class: "right" }, save) : null,
      el("div", { class: "setting-block" }, el("div", { class: "setting-text" }, el("strong", {}, "Ignore this group"), el("span", { class: "muted small" }, "No notifications or unread badges. It moves to the Ignored list.")),
        el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "toggle-ignore" }, onclick: () => setIgnored(gid, !isIgnored(gid)) }, isIgnored(gid) ? "Stop ignoring" : "Ignore")),
      el("div", { class: "setting-block" }, el("div", { class: "setting-text" }, el("strong", {}, "Archive chat"), el("span", { class: "muted small" }, "Hide it from your chat list until a new message arrives.")),
        el("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => (archived ? unarchiveChat(gid) : archiveChat(gid)).then(() => ctrl.close()) }, archived ? "Unarchive" : "Archive")),
      el("div", { class: "subhead-row" }, el("h4", { class: "subhead" }, `${g.members.length} member${g.members.length === 1 ? "" : "s"}`),
        admin ? el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "open-add-members" }, html: `${icon("userPlus", 15)}<span>Add</span>`, onclick: () => openAddMembers(gid) }) : null),
      el("div", { class: "member-list" }, rows),
      el("div", { class: "right" }, el("button", { class: "btn btn-ghost danger-text", type: "button", dataset: { act: "leave-group" }, html: `${icon("logout", 16)}<span>Leave group</span>`, onclick: async () => {
        if (!(await confirmDialog({ title: `Leave “${g.name}”?`, message: "You'll stop receiving its messages. An admin can add you back.", confirmText: "Leave", danger: true }))) return;
        try {
          const wasActive = state.active.roomId === gid;
          await leaveGroup(gid); ctrl.close();
          if (wasActive) openChat({ type: "global" });
        } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); }
      } })));
  };
  const ctrl = openModal({ title: "Group info", body, onClose: () => offs.forEach((f) => f()) });
  const guard = () => { const a = document.activeElement; if (body.contains(a) && a.tagName === "INPUT") return; draw(); };   // don't clobber typing
  const offs = [on("groups", guard), on("userstate", guard)];
  draw();
  fetchProfiles(state.groups.get(gid).members.slice(0, 80)).then(() => state.groups.get(gid) && draw());
  return ctrl;
}
