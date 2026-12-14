import { $, el, formatShort, copyToClipboard, rafBatch } from "./utils.js";
import { state, on } from "./state.js";
import { prefs } from "./store.js";
import { GLOBAL_ROOM } from "./config.js";
import { icon } from "./icons.js";
import { avatar, toast } from "./ui.js";
import { isOnline, presenceLabel, onlineCount, handleOf } from "./users.js";
import { isUnread } from "./rooms.js";
import { openChat } from "./chat.js";
import { openProfile } from "./profile.js";

let list, searchInput;
let filter = "";

export function initSidebar({ onNavigate }) {
  list = $("#room-list");
  searchInput = $("#sidebar-search");

  searchInput.addEventListener("input", () => { filter = searchInput.value.trim().toLowerCase(); render(); });
  searchInput.addEventListener("keydown", (e) => { if (e.key === "Escape") { searchInput.value = ""; filter = ""; render(); searchInput.blur(); } });

  list.addEventListener("click", (e) => {
    const row = e.target.closest("[data-room]");
    if (row) {
      if (row.dataset.room === "global") openChat({ type: "global" });
      else openChat({ type: "dm", partnerId: row.dataset.uid });
      onNavigate?.();
      return;
    }
    if (e.target.closest("[data-invite]")) {
      copyToClipboard(location.origin + location.pathname)
        .then(() => toast("Invite link copied — send it to a friend!", "success"))
        .catch(() => toast("Couldn't copy the link", "error"));
    }
  });

  const r = rafBatch(render);
  ["users", "rooms", "chat-changed", "prefs", "blocks"].forEach((evt) => on(evt, r));
  setInterval(r, 30_000); // keep presence labels fresh
}

export const render = () => {
  if (!list || !state.user) return;
  const uid = state.user.uid;
  const frag = document.createDocumentFragment();

  // Channels
  const showGlobal = !filter || "global chat everyone".includes(filter);
  if (showGlobal) {
    frag.append(sectionTitle("Channels"));
    const g = state.globalLatest;
    const unread = isUnread(GLOBAL_ROOM);
    const preview = !g ? "Say hello to everyone"
      : state.blocked.has(g.userId) ? "Message from a blocked contact"
      : `${g.userId === uid ? "You" : g.userName.split(" ")[0]}: ${g.text}`;
    frag.append(row({
      kind: "global",
      active: state.active.type === "global",
      lead: el("span", { class: "room-icon", html: icon("globe", 20) }),
      name: "Global Chat",
      preview,
      time: g?.at ? formatShort(g.at, prefs.time24h) : "",
      unread,
      meta: `${onlineCount()} online`,
    }));
  }

  // Direct messages
  // People you blocked are tucked away (manage them in Settings → Privacy).
  const others = [...state.users.values()].filter((u) => u.uid !== uid && !state.blocked.has(u.uid));
  const handleQ = filter.replace(/^@/, "");
  const rows = others
    .filter((u) => !filter || u.userName.toLowerCase().includes(filter) || (handleQ && (u.username || "").includes(handleQ)))
    .map((u) => ({ u, room: [...state.rooms.values()].find((r) => r.partnerId === u.uid) }))
    .sort((a, b) =>
      (b.room?.lastMessageAt || 0) - (a.room?.lastMessageAt || 0) ||
      Number(isOnline(b.u)) - Number(isOnline(a.u)) ||
      a.u.userName.localeCompare(b.u.userName));

  frag.append(sectionTitle("Direct messages", others.length ? String(others.length) : ""));
  if (!rows.length) {
    frag.append(others.length
      ? el("p", { class: "muted small pad" }, `No people match “${filter}”.`)
      : el("div", { class: "invite-card" },
          el("div", { class: "invite-art", html: icon("users", 22) }),
          el("strong", {}, "It's quiet in here"),
          el("p", { class: "muted small" }, "No one else has joined yet. Invite a friend to start a private chat."),
          el("button", { class: "btn btn-primary btn-sm", dataset: { invite: "1" } }, "Copy invite link")));
  }
  rows.forEach(({ u, room }) => {
    const preview = room?.lastMessage
      ? `${room.lastSenderId === uid ? "You: " : ""}${room.lastMessage}`
      : (u.status || presenceLabel(u) || handleOf(u));
    frag.append(row({
      kind: "dm",
      uid: u.uid,
      active: state.active.type === "dm" && state.active.partnerId === u.uid,
      lead: avatar(u, "md", { presence: isOnline(u) ? "online" : "offline" }),
      name: u.userName,
      sub: handleOf(u),
      preview,
      time: room?.lastMessageAt ? formatShort(room.lastMessageAt, prefs.time24h) : "",
      unread: room ? isUnread(room.id) : false,
    }));
  });

  list.replaceChildren(frag);
};

function sectionTitle(text, count = "") {
  return el("h3", { class: "section-title" }, text, count ? el("span", { class: "count" }, count) : null);
}

function row({ kind, uid, active, lead, name, preview, time, unread }) {
  return el("button", {
    class: `room${active ? " active" : ""}${unread ? " unread" : ""}`,
    type: "button",
    title: name,
    "aria-label": `${name}${unread ? ", unread" : ""}`,
    "aria-current": active ? "true" : null,
    dataset: { room: kind, uid },
  },
    el("span", { class: "room-lead" }, lead, unread ? el("span", { class: "rail-dot", "aria-hidden": "true" }) : null),
    el("span", { class: "room-main" },
      el("span", { class: "room-top" }, el("span", { class: "room-name" }, name), el("span", { class: "room-time" }, time)),
      el("span", { class: "room-bottom" }, el("span", { class: "room-preview" }, preview), unread ? el("span", { class: "unread-dot", "aria-label": "Unread" }) : null)));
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
