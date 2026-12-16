import { $, el, debounce } from "./utils.js";
import { state, on } from "./state.js";
import { icon } from "./icons.js";
import { avatar, showMenu, toast } from "./ui.js";
import { isOnline, presenceLabel, handleOf } from "./users.js";
import { setSearch } from "./messages.js";
import { openProfile, toggleBlock } from "./profile.js";
import { isBlocked } from "./blocks.js";
import { openSettings } from "./settings.js";
import { copyToClipboard } from "./utils.js";
import { currentPins, unpinMessage } from "./chat.js";
import { openGroupInfo } from "./group-ui.js";
import { isContact, addContact, removeContact, isArchived, archiveChat, unarchiveChat, isIgnored, setIgnored } from "./userstate.js";
import { jumpToMessage } from "./messages.js";
<<<<<<< HEAD
import { openStarred, openMedia, exportChat } from "./chat-tools.js";
import { isMuted, mutedUntil, muteChat, unmuteChat } from "./userstate.js";
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7

let titleEl, subEl, leadEl, searchBar, searchInput;
let typingNames = [];

export function initHeader({ onMenu }) {
  titleEl = $("#chat-title");
  subEl = $("#chat-sub");
  leadEl = $("#chat-lead");
  searchBar = $("#search-bar");
  searchInput = $("#search-input");

  $("#btn-menu").addEventListener("click", onMenu);
  $("#btn-more").innerHTML = icon("dots", 18);
  $("#btn-more").addEventListener("click", openMore);
  const info = $("#chat-info");
  const openInfo = () => { if (state.active.type === "dm" && state.active.partnerId) openProfile(state.active.partnerId); else if (state.active.type === "group") openGroupInfo(state.active.roomId); };
  info.addEventListener("click", openInfo);
  info.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && info.classList.contains("clickable")) { e.preventDefault(); openInfo(); } });
  $("#btn-search").addEventListener("click", () => toggleSearch());
  $("#search-close").addEventListener("click", () => toggleSearch(false));
  searchInput.addEventListener("input", debounce(() => setSearch(searchInput.value), 120));
  searchInput.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleSearch(false); });

  on("chat-changed", () => { toggleSearch(false, true); typingNames = []; render(); });
  ["users", "blocks", "groups", "userstate"].forEach((e) => on(e, render));
  ["chat-changed", "rooms", "groups"].forEach((e) => on(e, renderPins));
  on("chat-changed", () => { pinIdx = 0; });
  on("typing", (names) => { typingNames = names; renderTyping(); });
  setInterval(render, 30_000);
  renderTyping();
  renderPins();
}

function openMore(e) {
<<<<<<< HEAD
  const anchor = e.currentTarget;   // (currentTarget is null once the event finishes)
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  const a = state.active;
  const dm = a.type === "dm" && a.partnerId;
  const grp = a.type === "group" ? state.groups.get(a.roomId) : null;
  const blocked = dm && isBlocked(a.partnerId);
  const room = dm ? [...state.rooms.values()].find((r) => r.partnerId === a.partnerId) : null;
  const key = grp ? grp.id : (room?.id || a.partnerId);
  const arch = (grp || dm) && isArchived(key, grp?.lastMessageAt ?? room?.lastMessageAt ?? 0);
<<<<<<< HEAD
  showMenu(anchor, [
    dm && { label: "View contact", icon: "user", onClick: () => openProfile(a.partnerId) },
    grp && { label: "Group info", icon: "info", onClick: () => openGroupInfo(grp.id) },
    { label: "Search in chat", icon: "search", onClick: () => toggleSearch(true) },
    { label: "Shared media", icon: "image", onClick: () => openMedia() },
    { label: "Starred messages", icon: "star", onClick: () => openStarred() },
    { label: "Export chat (.txt)", icon: "download", onClick: () => exportChat() },
    (grp || dm) && { label: isMuted(a.roomId) ? "Unmute notifications" : "Mute notifications…", icon: "bellOff", onClick: () => (isMuted(a.roomId) ? unmuteChat(a.roomId) : muteMenu(anchor, a.roomId)) },
=======
  showMenu(e.currentTarget, [
    dm && { label: "View contact", icon: "user", onClick: () => openProfile(a.partnerId) },
    grp && { label: "Group info", icon: "info", onClick: () => openGroupInfo(grp.id) },
    { label: "Search in chat", icon: "search", onClick: () => toggleSearch(true) },
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    (grp || dm) && { label: arch ? "Unarchive chat" : "Archive chat", icon: "archive", onClick: () => (arch ? unarchiveChat(key) : archiveChat(key)) },
    grp && { label: isIgnored(grp.id) ? "Stop ignoring" : "Ignore group", icon: "bellOff", onClick: () => setIgnored(grp.id, !isIgnored(grp.id)) },
    dm && { label: isContact(a.partnerId) ? "Remove contact" : "Add contact", icon: isContact(a.partnerId) ? "trash" : "userPlus", onClick: () => (isContact(a.partnerId) ? removeContact(a.partnerId) : addContact(a.partnerId)) },
    a.type === "global" && { label: "Copy invite link", icon: "link", onClick: () => copyToClipboard(location.origin + location.pathname).then(() => toast("Invite link copied", "success", 1800)) },
    { label: "Settings", icon: "sliders", onClick: () => openSettings() },
    dm && { label: blocked ? "Unblock" : "Block", icon: blocked ? "unlock" : "ban", danger: !blocked, onClick: () => toggleBlock(a.partnerId) },
  ]);
}

<<<<<<< HEAD
/** Mute for a while. */
export function muteMenu(anchor, id) {
  const H_ = 3_600_000;
  showMenu(anchor, [
    { label: "For 1 hour", icon: "bellOff", onClick: () => muteChat(id, H_) },
    { label: "For 8 hours", icon: "bellOff", onClick: () => muteChat(id, 8 * H_) },
    { label: "For 1 week", icon: "bellOff", onClick: () => muteChat(id, 168 * H_) },
    { label: "Always", icon: "bellOff", onClick: () => muteChat(id, Infinity) },
  ]);
}

=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
/* ---------- Pinned messages bar ---------- */
let pinIdx = 0;
function renderPins() {
  const bar = $("#pin-bar");
  if (!bar) return;
  const pins = state.user ? currentPins() : [];
  bar.classList.toggle("hidden", !pins.length);
  if (!pins.length) { bar.replaceChildren(); return; }
  pinIdx %= pins.length;
  const p = pins[pinIdx];
  bar.replaceChildren(
    el("button", { class: "pin-main", type: "button", dataset: { act: "pin-jump" }, onclick: () => { jumpToMessage(p.id); if (pins.length > 1) { pinIdx = (pinIdx + 1) % pins.length; renderPins(); } } },
      el("span", { class: "pin-ic", html: icon("pin", 15) }),
      el("span", { class: "pin-text" }, el("strong", {}, pins.length > 1 ? `Pinned message ${pinIdx + 1} of ${pins.length}` : "Pinned message"), el("span", {}, p.text || "Message"))),
    el("button", { class: "icon-btn sm", type: "button", title: "Unpin", "aria-label": "Unpin message", dataset: { act: "unpin" }, html: icon("x", 15), onclick: () => unpinMessage(p.id) }));
}

export function toggleSearch(force, silent = false) {
  const show = force ?? searchBar.classList.contains("hidden");
  searchBar.classList.toggle("hidden", !show);
  $("#btn-search").setAttribute("aria-pressed", String(show));
  if (show) searchInput.focus();
  else {
    const had = searchInput.value;
    searchInput.value = "";
    if (had && !silent) setSearch("");
  }
}

function render() {
  if (!titleEl || !state.user) return;
  const a = state.active;
  if (a.type === "global") {
    leadEl.replaceChildren(el("span", { class: "room-icon lg", html: icon("globe", 22) }));
    titleEl.textContent = "Global Chat";
    subEl.textContent = "Public room · everyone can see this chat";
    subEl.classList.remove("online");
    $("#chat-info").classList.remove("clickable");
    $("#chat-info").tabIndex = -1; $("#chat-info").removeAttribute("role");
  } else if (a.type === "group") {
    const g = state.groups.get(a.roomId);
    leadEl.replaceChildren(avatar({ uid: a.roomId, userName: g?.name || "?", userPhoto: g?.photo }, "md"));
    titleEl.textContent = g?.name || "Group";
    subEl.textContent = g ? `${g.members.length} member${g.members.length === 1 ? "" : "s"}${g.announce ? " · Announcements" : ""}${isIgnored(g.id) ? " · Ignored" : ""}` : "";
    subEl.classList.remove("online");
    const info = $("#chat-info");
    info.classList.add("clickable"); info.tabIndex = 0; info.setAttribute("role", "button");
    info.setAttribute("aria-label", `Group info: ${g?.name || "group"}`);
  } else {
    const u = state.users.get(a.partnerId);
    leadEl.replaceChildren(avatar(u || { userName: "?" }, "md", { presence: isOnline(u) ? "online" : "offline" }));
    titleEl.textContent = u?.userName || "Direct message";
    const blocked = isBlocked(a.partnerId);
    subEl.textContent = !u ? "" : blocked ? "Blocked"
      : [presenceLabel(u), handleOf(u) || u.status].filter(Boolean).join(" · ");
    subEl.classList.toggle("online", !blocked && isOnline(u));
    const info = $("#chat-info");
    info.classList.add("clickable"); info.tabIndex = 0; info.setAttribute("role", "button");
    info.setAttribute("aria-label", `Contact info: ${u?.userName || "contact"}`);
  }
}

function renderTyping() {
  const host = $("#typing");
  if (!host) return;
  host.classList.toggle("active", typingNames.length > 0);
  if (!typingNames.length) { host.replaceChildren(); return; }
  const n = typingNames;
  const text = n.length === 1 ? `${n[0]} is typing` : n.length === 2 ? `${n[0]} and ${n[1]} are typing` : `${n[0]} and ${n.length - 1} others are typing`;
  host.replaceChildren(el("span", { class: "dots" }, el("i"), el("i"), el("i")), el("span", {}, text));
}
