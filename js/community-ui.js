import { el, firebaseErrorMessage } from "./utils.js";
import { state, on } from "./state.js";
import { LIMITS } from "./config.js";
import { icon } from "./icons.js";
import { avatar, openModal, confirmDialog, toast } from "./ui.js";
import { fetchProfiles } from "./users.js";
import { openChat } from "./chat.js";
import { contactChecklist, photoPicker } from "./group-ui.js";
import { createCommunity, updateCommunity, addCommunityMembers, addCommunityGroup, leaveCommunity, isCommunityAdmin } from "./communities.js";
import { isIgnored, setIgnored } from "./userstate.js";
import { openProfile } from "./profile.js";

export function openCreateCommunity() {
  const name = el("input", { class: "input", id: "com-name", maxlength: LIMITS.groupName, placeholder: "Community name", autocomplete: "off" });
  const desc = el("input", { class: "input", id: "com-desc", maxlength: LIMITS.groupDesc, placeholder: "What is this community about?", autocomplete: "off" });
  const pp = photoPicker({ name: () => name.value });
  name.addEventListener("input", () => pp.redraw());
  const list = contactChecklist();
  const create = el("button", { class: "btn btn-primary", type: "button", dataset: { act: "create-community" } }, "Create community");
  create.addEventListener("click", async () => {
    create.disabled = true;
    try {
      const id = await createCommunity({ name: name.value, description: desc.value, photo: pp.get(), members: [...list.selected] });
      ctrl.close(); toast("Community created with Announcements and General groups", "success", 3000);
      setTimeout(() => state.communities.get(id) && openCommunity(id), 400);
    } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); create.disabled = false; }
  });
  const ctrl = openModal({
    title: "New community",
    body: el("div", { class: "form-stack" },
      el("p", { class: "muted small" }, "A community bundles related groups under one roof. It starts with an Announcements group (admins post) and a General group."),
      pp.node, name, desc, el("h4", { class: "subhead" }, "Invite members"), list.node),
    footer: [el("button", { class: "btn btn-ghost", type: "button", onclick: () => ctrl.close() }, "Cancel"), create],
  });
  setTimeout(() => name.focus(), 80);
  return ctrl;
}

function addGroupDialog(cid) {
  const name = el("input", { class: "input", id: "cg-name", maxlength: LIMITS.groupName, placeholder: "Group name", autocomplete: "off" });
  const desc = el("input", { class: "input", maxlength: LIMITS.groupDesc, placeholder: "Description (optional)", autocomplete: "off" });
  const go = el("button", { class: "btn btn-primary", type: "button", dataset: { act: "add-community-group" } }, "Create group");
  go.addEventListener("click", async () => {
    try { await addCommunityGroup(cid, { name: name.value, description: desc.value }); toast("Group added", "success", 1800); ctrl.close(); } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); }
  });
  const ctrl = openModal({ title: "New group in community", body: el("div", { class: "form-stack" }, name, desc), footer: [el("button", { class: "btn btn-ghost", type: "button", onclick: () => ctrl.close() }, "Cancel"), go] });
  setTimeout(() => name.focus(), 80);
}

function addMembersDialog(cid) {
  const c = state.communities.get(cid);
  const list = contactChecklist({ exclude: c.members });
  const go = el("button", { class: "btn btn-primary", type: "button", dataset: { act: "add-community-members" } }, "Add");
  go.addEventListener("click", async () => {
    if (!list.selected.size) return;
    try { await addCommunityMembers(cid, [...list.selected]); toast("Members added", "success", 1800); ctrl.close(); } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); }
  });
  const ctrl = openModal({ title: "Add to community", body: list.node, footer: [el("button", { class: "btn btn-ghost", type: "button", onclick: () => ctrl.close() }, "Cancel"), go] });
}

export function openCommunity(cid) {
  if (!state.communities.get(cid)) return;
  const body = el("div", { class: "group-info" });
  const draw = () => {
    const c = state.communities.get(cid);
    if (!c) { ctrl?.close(); return; }
    const admin = isCommunityAdmin(c);
    const name = el("input", { class: "input", id: "ci-name", maxlength: LIMITS.groupName, value: c.name, disabled: !admin, "aria-label": "Community name" });
    const desc = el("input", { class: "input", maxlength: LIMITS.groupDesc, value: c.description, placeholder: admin ? "Add a description" : "", disabled: !admin, "aria-label": "Community description" });
    const pp = admin ? photoPicker({ name: () => name.value, initial: c.photo, uidSeed: c.id }) : null;
    const head = admin ? pp.node : el("div", { class: "profile-photo" }, avatar({ uid: c.id, userName: c.name, userPhoto: c.photo }, "2xl"));
    const groups = c.groupIds.map((id) => state.groups.get(id)).filter(Boolean);
    const rows = groups.map((g) => el("button", { class: "community-group", type: "button", dataset: { gid: g.id }, onclick: () => { ctrl.close(); openChat({ type: "group", groupId: g.id }); } },
      avatar({ uid: g.id, userName: g.name, userPhoto: g.photo }, "md"),
      el("span", { class: "member-main" }, el("strong", {}, g.name), el("span", { class: "muted small" }, g.announce ? "📢 Announcements" : `${g.members.length} members`)),
      el("span", { html: icon("chevronR", 16) })));
    const ignored = isIgnored(cid);
    body.replaceChildren(
      head, el("label", { class: "label", for: "ci-name" }, "Name"), name, desc,
      admin ? el("div", { class: "right" }, el("button", { class: "btn btn-primary btn-sm", type: "button", dataset: { act: "save-community" }, onclick: async () => {
        try { await updateCommunity(cid, { name: name.value, description: desc.value, photo: pp.get() }); toast("Community updated", "success", 1800); } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); }
      } }, "Save changes")) : null,
      el("div", { class: "subhead-row" }, el("h4", { class: "subhead" }, `Groups (${groups.length})`),
        admin ? el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "community-new-group" }, html: `${icon("plus", 15)}<span>New group</span>`, onclick: () => addGroupDialog(cid) }) : null),
      el("div", { class: "member-list" }, rows.length ? rows : [el("p", { class: "muted small pad" }, "No groups you can see yet.")]),
      el("div", { class: "subhead-row" }, el("h4", { class: "subhead" }, `${c.members.length} member${c.members.length === 1 ? "" : "s"}`),
        admin ? el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "community-add-members" }, html: `${icon("userPlus", 15)}<span>Add</span>`, onclick: () => addMembersDialog(cid) }) : null),
      el("div", { class: "member-list" }, c.members.slice(0, 30).map((id) => {
        const u = state.users.get(id) || { uid: id, userName: "Loading…" };
        return el("button", { class: "member-row clickable-row", type: "button", onclick: () => u.userName !== "Loading…" && openProfile(id) },
          avatar(u, "sm"), el("span", { class: "member-main" }, el("strong", {}, id === state.user.uid ? `${u.userName} (you)` : u.userName)),
          c.admins.includes(id) ? el("span", { class: "badge-admin" }, "Admin") : null);
      })),
      el("div", { class: "setting-block" }, el("div", { class: "setting-text" }, el("strong", {}, "Ignore community"), el("span", { class: "muted small" }, "Mutes its groups' notifications")),
        el("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: async () => { const on_ = !ignored; await setIgnored(cid, on_); await Promise.all(c.groupIds.map((g) => setIgnored(g, on_))); } }, ignored ? "Stop ignoring" : "Ignore")),
      el("div", { class: "right" }, el("button", { class: "btn btn-ghost danger-text", type: "button", dataset: { act: "leave-community" }, html: `${icon("logout", 16)}<span>Leave community</span>`, onclick: async () => {
        if (!(await confirmDialog({ title: `Leave “${c.name}”?`, message: "You stay in groups you were added to individually; leave those separately.", confirmText: "Leave", danger: true }))) return;
        try { await leaveCommunity(cid); ctrl.close(); } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); }
      } })));
  };
  const guard = () => { const a = document.activeElement; if (body.contains(a) && a.tagName === "INPUT") return; draw(); };
  const offs = [on("communities", guard), on("groups", guard), on("users", guard), on("userstate", guard)];
  const ctrl = openModal({ title: "Community", body, onClose: () => offs.forEach((f) => f()) });
  draw();
  fetchProfiles(state.communities.get(cid).members.slice(0, 30)).then(() => state.communities.get(cid) && guard());
  return ctrl;
}
