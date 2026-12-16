import { $, el, formatShort, rafBatch } from "./utils.js";
import { state, on } from "./state.js";
import { prefs, store } from "./store.js";
import { GLOBAL_ROOM } from "./config.js";
import { icon } from "./icons.js";
import { avatar, showMenu, confirmDialog, toast } from "./ui.js";
import { isOnline, presenceLabel, handleOf, fetchProfile } from "./users.js";
import { isUnread, totalUnread } from "./rooms.js";
import { openChat } from "./chat.js";
import { openProfile, toggleBlock } from "./profile.js";
import { isContact, removeContact, isArchived, archiveChat, unarchiveChat, isIgnored, setIgnored } from "./userstate.js";
import { openAddContact } from "./contacts-ui.js";
import { openCreateGroup, openGroupInfo } from "./group-ui.js";
import { openCreateCommunity, openCommunity } from "./community-ui.js";
import { openStoryComposer, openStoryViewer } from "./story-ui.js";
<<<<<<< HEAD
import { storiesByUser, noteOf, hasUnseen, deleteStory } from "./stories.js";
import { leaveGroup } from "./groups.js";
import { isMuted, unmuteChat } from "./userstate.js";
import { muteMenu } from "./header.js";
=======
import { storiesByUser, noteOf, hasUnseen } from "./stories.js";
import { leaveGroup } from "./groups.js";
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

let list, searchInput, tabsEl;
let filter = "";
let tab = store.get("sbTab", "chats");
let showArchived = false;
const requested = new Set();   // profiles already being fetched for the Stories tab

const TABS = [["chats", "Chats", "chat"], ["stories", "Stories", "stories"], ["communities", "Communities", "building"]];

export function initSidebar({ onNavigate }) {
  list = $("#room-list");
  searchInput = $("#sidebar-search");
  tabsEl = $("#sb-tabs");

  tabsEl.append(...TABS.map(([id, label, ic]) => el("button", {
    class: "sb-tab", type: "button", role: "tab", dataset: { tab: id }, title: label, "aria-label": label,
    html: `${icon(ic, 17)}<span>${label}</span><i class="tab-dot" aria-hidden="true"></i>`,
    onclick: () => { tab = id; store.set("sbTab", id); render(); },
  })));

  $("#btn-new").innerHTML = icon("plus", 18);
  $("#btn-new").addEventListener("click", (e) => showMenu(e.currentTarget, [
    { label: "Add contact", icon: "userPlus", onClick: () => openAddContact() },
    { label: "New group", icon: "users", onClick: () => openCreateGroup() },
    { label: "New community", icon: "building", onClick: () => openCreateCommunity() },
    { label: "New story", icon: "stories", onClick: () => openStoryComposer() },
  ]));

  searchInput.addEventListener("input", () => { filter = searchInput.value.trim().toLowerCase(); render(); });
  searchInput.addEventListener("keydown", (e) => { if (e.key === "Escape") { searchInput.value = ""; filter = ""; render(); searchInput.blur(); } });

  const go = (row) => {
    const kind = row.dataset.room;
    if (kind === "global") openChat({ type: "global" });
    else if (kind === "group") openChat({ type: "group", groupId: row.dataset.uid });
    else openChat({ type: "dm", partnerId: row.dataset.uid });
    onNavigate?.();
  };
  list.addEventListener("click", (e) => {
    const more = e.target.closest(".room-more");
    if (more) { rowMenu(more, more.dataset.kind, more.dataset.id); return; }
    const row = e.target.closest("[data-room]");
    if (row) return go(row);
    const a = e.target.closest("[data-sb]");
    if (!a) return;
    const act = a.dataset.sb;
    if (act === "add-contact") openAddContact({ prefill: a.dataset.q || "" });
    else if (act === "new-group") openCreateGroup();
    else if (act === "new-community") openCreateCommunity();
    else if (act === "story-add") openStoryComposer({ mode: "text" });
    else if (act === "note-add") openStoryComposer({ mode: "note" });
    else if (act === "story-view") openStoryViewer(a.dataset.uid);
<<<<<<< HEAD
    else if (act === "note-delete") { const n = noteOf(state.user.uid); if (n) deleteStory(n.id).then(() => toast("Note deleted", "success", 1800)).catch((err) => toast(`Couldn't delete: ${err.message}`, "error")); }
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    else if (act === "community") openCommunity(a.dataset.id);
    else if (act === "toggle-archived") { showArchived = !showArchived; render(); }
  });
  // right-click / long-press for the row menu
  list.addEventListener("contextmenu", (e) => {
    const row = e.target.closest("[data-room]");
    if (row && row.dataset.room !== "global") { e.preventDefault(); rowMenu(row, row.dataset.room, row.dataset.uid); }
  });
  let press = null;
  list.addEventListener("touchstart", (e) => {
    const row = e.target.closest("[data-room]");
    if (!row || row.dataset.room === "global") return;
    press = setTimeout(() => { press = null; row.dataset.longpress = "1"; rowMenu(row, row.dataset.room, row.dataset.uid); }, 480);
  }, { passive: true });
  ["touchend", "touchmove", "touchcancel"].forEach((t) => list.addEventListener(t, () => { clearTimeout(press); press = null; }, { passive: true }));
  list.addEventListener("click", (e) => { const r = e.target.closest("[data-longpress]"); if (r) { delete r.dataset.longpress; e.stopImmediatePropagation(); } }, true);

  const r = rafBatch(render);
  ["users", "rooms", "groups", "communities", "stories", "userstate", "chat-changed", "prefs", "blocks"].forEach((evt) => on(evt, r));
  setInterval(r, 30_000); // keep presence labels + story expiry fresh
}

/* ---------- Row context menu ---------- */
function rowMenu(anchor, kind, id) {
  if (kind === "group") {
    const g = state.groups.get(id); if (!g) return;
    const arch = isArchived(id, g.lastMessageAt);
    showMenu(anchor, [
      { label: "Group info", icon: "info", onClick: () => openGroupInfo(id) },
      { label: arch ? "Unarchive" : "Archive", icon: "archive", onClick: () => (arch ? unarchiveChat(id) : archiveChat(id)) },
      { label: isIgnored(id) ? "Stop ignoring" : "Ignore group", icon: "bellOff", onClick: () => setIgnored(id, !isIgnored(id)) },
<<<<<<< HEAD
      { label: isMuted(id) ? "Unmute" : "Mute…", icon: "bellOff", onClick: () => (isMuted(id) ? unmuteChat(id) : muteMenu(anchor, id)) },
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
      { label: "Leave group", icon: "logout", danger: true, onClick: async () => {
        if (await confirmDialog({ title: `Leave “${g.name}”?`, message: "You'll stop receiving its messages.", confirmText: "Leave", danger: true })) {
          const was = state.active.roomId === id;
          try { await leaveGroup(id); if (was) openChat({ type: "global" }); } catch (e) { toast(e.message, "error"); }
        }
      } },
    ]);
  } else {
    const room = [...state.rooms.values()].find((r) => r.partnerId === id);
    const arch = isArchived(room?.id || id, room?.lastMessageAt || 0);
    const key = room?.id || id;
    showMenu(anchor, [
      { label: "View profile", icon: "user", onClick: () => openProfile(id) },
      { label: arch ? "Unarchive" : "Archive", icon: "archive", onClick: () => (arch ? unarchiveChat(key) : archiveChat(key)) },
      isContact(id) ? { label: "Remove contact", icon: "trash", onClick: () => removeContact(id) } : { label: "Add contact", icon: "userPlus", onClick: () => import("./userstate.js").then((m) => m.addContact(id)) },
      { label: "Block", icon: "ban", danger: true, onClick: () => toggleBlock(id) },
    ]);
  }
}

/* ---------- Render ---------- */
export const render = () => {
  if (!list || !state.user) return;
  // tab bar state
  tabsEl.querySelectorAll(".sb-tab").forEach((b) => {
    const id = b.dataset.tab, on_ = id === tab;
    b.classList.toggle("active", on_); b.setAttribute("aria-selected", String(on_));
    const dot = id === "chats" ? totalUnread() > 0 : id === "stories" ? [...storiesByUser().values()].some(hasUnseen) : false;
    b.classList.toggle("has-dot", dot);
  });
  $(".sb-search").classList.toggle("hidden", tab === "communities");
  const frag = document.createDocumentFragment();
  if (tab === "chats") renderChats(frag);
  else if (tab === "stories") renderStories(frag);
  else renderCommunities(frag);
<<<<<<< HEAD
  // Only touch the DOM when something visible changed (no flicker, hover/scroll stay put).
  const probe = document.createElement("div");
  probe.append(frag);
  const html = probe.innerHTML;
  if (html === lastHTML) return;
  lastHTML = html;
  const top = list.scrollTop;
  list.replaceChildren(...probe.childNodes);
  list.scrollTop = top;
};
let lastHTML = "";
=======
  list.replaceChildren(frag);
};
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

function renderChats(frag) {
  const uid = state.user.uid;
  const q = filter, handleQ = q.replace(/^@/, "");
  const nameOK = (name, handle = "") => !q || name.toLowerCase().includes(q) || (handleQ && handle.includes(handleQ));

  // Channels
  if (!q || "global chat everyone".includes(q)) {
    frag.append(sectionTitle("Channels"));
    const g = state.globalLatest;
    const preview = !g ? "Say hello to everyone"
      : state.blocked.has(g.userId) ? "Message from a blocked contact"
      : `${g.userId === uid ? "You" : g.userName.split(" ")[0]}: ${g.text}`;
    frag.append(row({
      kind: "global", active: state.active.type === "global",
      lead: el("span", { class: "room-icon", html: icon("globe", 20) }), name: "Global Chat", preview,
      time: g?.at ? formatShort(g.at, prefs.time24h) : "", unread: isUnread(GLOBAL_ROOM),
    }));
  }

  // Groups
  const groups = [...state.groups.values()].filter((g) => nameOK(g.name)).sort((a, b) => b.lastMessageAt - a.lastMessageAt);
  const gMain = groups.filter((g) => !isArchived(g.id, g.lastMessageAt) && !isIgnored(g.id));
  if (gMain.length) {
    frag.append(sectionTitle("Groups", String(gMain.length)));
    gMain.forEach((g) => frag.append(groupRow(g)));
  }

  // Direct messages: contacts + anyone you already chat with (never the whole user base)
  const partnerRooms = new Map([...state.rooms.values()].filter((r) => r.partnerId).map((r) => [r.partnerId, r]));
  const ids = new Set([...state.contacts, ...partnerRooms.keys()]);
  ids.delete(uid);
  const people = [...ids].map((id) => state.users.get(id)).filter((u) => u && !state.blocked.has(u.uid))
    .filter((u) => nameOK(u.userName, u.username || ""))
    .map((u) => ({ u, room: partnerRooms.get(u.uid) }))
    .sort((a, b) => (b.room?.lastMessageAt || 0) - (a.room?.lastMessageAt || 0) || Number(isOnline(b.u)) - Number(isOnline(a.u)) || a.u.userName.localeCompare(b.u.userName));
  const dmMain = people.filter(({ u, room }) => !isArchived(room?.id || u.uid, room?.lastMessageAt || 0));
  frag.append(sectionTitle("Direct messages", dmMain.length ? String(dmMain.length) : ""));
  dmMain.forEach(({ u, room }) => frag.append(dmRow(u, room)));

  // Empty / not-found states
  if (!dmMain.length && !gMain.length) {
    if (q) {
      frag.append(el("div", { class: "invite-card" },
        el("p", { class: "muted small" }, `No chats match “${filter}”.`),
        el("button", { class: "btn btn-primary btn-sm", dataset: { sb: "add-contact", q: searchInput.value.trim() } }, `Find “${searchInput.value.trim()}” on CodeEN`)));
    } else if (!state.contacts.size) {
      frag.append(el("div", { class: "invite-card", id: "empty-contacts" },
        el("div", { class: "invite-art", html: icon("userPlus", 22) }),
        el("strong", {}, "Your chat list is empty"),
        el("p", { class: "muted small" }, "Nobody is listed publicly. Add someone by username, email or phone number — or start a group."),
        el("button", { class: "btn btn-primary btn-sm", dataset: { sb: "add-contact" } }, "Add contact"),
        el("button", { class: "btn btn-ghost btn-sm", dataset: { sb: "new-group" } }, "New group")));
    }
  }

  // Archived + ignored
  const arch = [
    ...groups.filter((g) => isArchived(g.id, g.lastMessageAt) || isIgnored(g.id)).map((g) => ({ g })),
    ...people.filter(({ u, room }) => isArchived(room?.id || u.uid, room?.lastMessageAt || 0)).map((p) => p),
  ];
  if (arch.length) {
    frag.append(el("button", { class: "section-toggle", type: "button", dataset: { sb: "toggle-archived" }, "aria-expanded": String(showArchived),
      html: `${icon("archive", 15)}<span>Archived &amp; ignored</span><b>${arch.length}</b>` }));
    if (showArchived) arch.forEach((x) => frag.append(x.g ? groupRow(x.g, true) : dmRow(x.u, x.room, true)));
  }
}

function dmRow(u, room, dim = false) {
  const uid = state.user.uid;
  const preview = room?.lastMessage ? `${room.lastSenderId === uid ? "You: " : ""}${room.lastMessage}` : (u.status || presenceLabel(u) || handleOf(u));
  return row({
    kind: "dm", uid: u.uid, dim, menu: "dm",
    active: state.active.type === "dm" && state.active.partnerId === u.uid,
    lead: avatar(u, "md", { presence: isOnline(u) ? "online" : "offline" }), name: u.userName, preview,
    time: room?.lastMessageAt ? formatShort(room.lastMessageAt, prefs.time24h) : "", unread: room ? isUnread(room.id) : false,
  });
}
function groupRow(g, dim = false) {
  const uid = state.user.uid;
  const who = g.lastSenderId ? (g.lastSenderId === uid ? "You" : (state.users.get(g.lastSenderId)?.userName || "").split(" ")[0]) : "";
  const preview = g.lastMessage ? `${who ? who + ": " : ""}${g.lastMessage}` : (g.announce ? "📢 Announcements" : `${g.members.length} members`);
  return row({
    kind: "group", uid: g.id, dim: dim || isIgnored(g.id), menu: "group",
    active: state.active.type === "group" && state.active.roomId === g.id,
    lead: avatar({ uid: g.id, userName: g.name, userPhoto: g.photo }, "md"), name: g.name, preview,
<<<<<<< HEAD
    time: g.lastMessageAt ? formatShort(g.lastMessageAt, prefs.time24h) : "", unread: isUnread(g.id), ignored: isIgnored(g.id) || isMuted(g.id),
=======
    time: g.lastMessageAt ? formatShort(g.lastMessageAt, prefs.time24h) : "", unread: isUnread(g.id), ignored: isIgnored(g.id),
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  });
}

function renderStories(frag) {
  const uid = state.user.uid, byUser = storiesByUser();
  const mine = byUser.get(uid) || [], myNote = noteOf(uid);
  const me = state.users.get(uid) || state.profile || { uid, userName: "You" };
  frag.append(sectionTitle("My story"));
  frag.append(el("div", { class: "story-row-wrap" },
    el("button", { class: `room story-row${mine.length ? " ringed" : ""}`, type: "button", dataset: { sb: mine.length ? "story-view" : "story-add", uid }, "aria-label": mine.length ? "View your story" : "Add to your story" },
      el("span", { class: "room-lead story-lead" }, avatar({ ...me, uid }, "md"), mine.length ? null : el("span", { class: "story-plus", html: icon("plus", 12) })),
      el("span", { class: "room-main" }, el("span", { class: "room-name" }, "My story"), el("span", { class: "room-preview" }, mine.length ? `${mine.length} active · tap to view` : "Share a photo or text for 24 hours"))),
    el("div", { class: "story-actions" },
      el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { sb: "story-add" }, html: `${icon("plus", 14)}<span>Story</span>` }),
      el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { sb: "note-add" }, html: `${icon("edit", 14)}<span>Note</span>` }))));
<<<<<<< HEAD
  if (myNote) frag.append(el("div", { class: "my-note small" },
    el("span", { class: "my-note-text" }, `📝 Your note: ${myNote.text}`),
    el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { sb: "note-delete" }, "aria-label": "Delete your note", html: `${icon("trash", 13)}<span>Delete</span>` })));
=======
  if (myNote) frag.append(el("p", { class: "my-note small" }, `📝 Your note: ${myNote.text}`));
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

  const ids = new Set([...byUser.keys(), ...state.stories.filter((s) => s.kind === "note").map((s) => s.userId)]);
  ids.delete(uid);
  const entries = [...ids].map((id) => {
    const stories = byUser.get(id) || [];
    const u = state.users.get(id) || { uid: id, userName: (stories[0] || state.stories.find((s) => s.userId === id))?.userName || "Someone" };
    if (!state.users.has(id) && !requested.has(id)) { requested.add(id); fetchProfile(id).then(() => render()); }
    return { id, u, stories, note: noteOf(id), unseen: hasUnseen(stories), last: Math.max(0, ...stories.map((s) => s.at)) };
  }).filter((x) => !filter || x.u.userName.toLowerCase().includes(filter))
    .sort((a, b) => Number(b.unseen) - Number(a.unseen) || b.last - a.last);

  const recent = entries.filter((x) => x.stories.length && x.unseen), viewed = entries.filter((x) => x.stories.length && !x.unseen), notes = entries.filter((x) => !x.stories.length);
  const section = (title, arr) => { if (!arr.length) return; frag.append(sectionTitle(title, String(arr.length))); arr.forEach((x) => frag.append(storyRow(x))); };
  section("Recent updates", recent); section("Viewed", viewed); section("Notes", notes);
  if (!entries.length) frag.append(el("div", { class: "invite-card" }, el("div", { class: "invite-art", html: icon("stories", 22) }), el("strong", {}, "No stories right now"), el("p", { class: "muted small" }, "Stories and notes from your contacts show up here for 24 hours.")));
}
function storyRow({ id, u, stories, note, unseen, last }) {
  return el("button", { class: `room story-row${stories.length ? (unseen ? " ringed unseen" : " ringed") : ""}`, type: "button", dataset: { sb: stories.length ? "story-view" : "", uid: id } },
    el("span", { class: "room-lead story-lead" }, avatar(u, "md")),
    el("span", { class: "room-main" }, el("span", { class: "room-name" }, u.userName),
      el("span", { class: "room-preview" }, note ? `📝 ${note.text}` : formatShort(last, prefs.time24h))));
}

function renderCommunities(frag) {
  frag.append(el("div", { class: "sb-cta" }, el("button", { class: "btn btn-primary btn-sm", type: "button", dataset: { sb: "new-community" }, html: `${icon("plus", 14)}<span>New community</span>` })));
  const cs = [...state.communities.values()].sort((a, b) => a.name.localeCompare(b.name));
  if (!cs.length) {
    frag.append(el("div", { class: "invite-card" }, el("div", { class: "invite-art", html: icon("building", 22) }), el("strong", {}, "No communities yet"),
      el("p", { class: "muted small" }, "A community bundles related groups — with an announcements channel — under one name.")));
    return;
  }
  frag.append(sectionTitle("Your communities", String(cs.length)));
  cs.forEach((c) => {
    const unread = c.groupIds.some((g) => isUnread(g));
    frag.append(el("button", { class: `room${unread ? " unread" : ""}${isIgnored(c.id) ? " dim" : ""}`, type: "button", dataset: { sb: "community", id: c.id } },
      el("span", { class: "room-lead" }, avatar({ uid: c.id, userName: c.name, userPhoto: c.photo }, "md"), unread ? el("span", { class: "rail-dot" }) : null),
      el("span", { class: "room-main" },
        el("span", { class: "room-top" }, el("span", { class: "room-name" }, c.name)),
        el("span", { class: "room-bottom" }, el("span", { class: "room-preview" }, `${c.groupIds.length} groups · ${c.members.length} members`), unread ? el("span", { class: "unread-dot" }) : null))));
  });
}

function sectionTitle(text, count = "") {
  return el("h3", { class: "section-title" }, text, count ? el("span", { class: "count" }, count) : null);
}

function row({ kind, uid, active, lead, name, preview, time, unread, dim = false, ignored = false, menu = "" }) {
  const btn = el("button", {
    class: `room${active ? " active" : ""}${unread ? " unread" : ""}${dim ? " dim" : ""}`,
    type: "button", title: name, "aria-label": `${name}${unread ? ", unread" : ""}`,
    "aria-current": active ? "true" : null, dataset: { room: kind, uid },
  },
    el("span", { class: "room-lead" }, lead, unread ? el("span", { class: "rail-dot", "aria-hidden": "true" }) : null),
    el("span", { class: "room-main" },
      el("span", { class: "room-top" }, el("span", { class: "room-name" }, name), ignored ? el("span", { class: "room-flag", html: icon("bellOff", 12), title: "Ignored" }) : null, el("span", { class: "room-time" }, time)),
      el("span", { class: "room-bottom" }, el("span", { class: "room-preview" }, preview), unread ? el("span", { class: "unread-dot", "aria-label": "Unread" }) : null)));
  if (!menu) return btn;
  return el("div", { class: "room-wrap" }, btn,
    el("button", { class: "room-more icon-btn sm", type: "button", "aria-label": `Options for ${name}`, dataset: { kind: menu, id: uid }, html: icon("dots", 16) }));
}

/** Footer card with the signed-in user. */
export function renderMeCard({ onSettings, onLogout }) {
  const host = $("#me-card");
  const draw = () => {
    const me = state.users.get(state.user?.uid) || state.profile;
    if (!me) return;
    const open = () => openProfile(state.user.uid);
    const who = el("button", { class: "me-who", type: "button", title: "Your profile", "aria-label": "Your profile", onclick: open },
      avatar({ ...me, uid: state.user.uid }, "md", { presence: me.hideStatus ? "offline" : "online" }),
      el("div", { class: "me-info" }, el("strong", {}, me.userName), el("span", { class: "muted small" }, me.username ? `@${me.username}` : (me.status || "Online"))));
    host.replaceChildren(
      who,
      el("button", { class: "icon-btn", title: "Settings", "aria-label": "Settings", html: icon("sliders", 18), onclick: onSettings }),
      el("button", { class: "icon-btn", title: "Sign out", "aria-label": "Sign out", html: icon("logout", 18), onclick: onLogout }),
    );
  };
  draw();
  on("users", draw);
}
