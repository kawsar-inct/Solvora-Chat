import { $, el, debounce } from "./utils.js";
import { state, on } from "./state.js";
import { icon } from "./icons.js";
import { avatar, showMenu, toast } from "./ui.js";
import { onlineCount, isOnline, presenceLabel, handleOf } from "./users.js";
import { setSearch } from "./messages.js";
import { openProfile, toggleBlock } from "./profile.js";
import { isBlocked } from "./blocks.js";
import { openSettings } from "./settings.js";
import { copyToClipboard } from "./utils.js";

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
  const openInfo = () => { if (state.active.type === "dm" && state.active.partnerId) openProfile(state.active.partnerId); };
  info.addEventListener("click", openInfo);
  info.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && info.classList.contains("clickable")) { e.preventDefault(); openInfo(); } });
  $("#btn-search").addEventListener("click", () => toggleSearch());
  $("#search-close").addEventListener("click", () => toggleSearch(false));
  searchInput.addEventListener("input", debounce(() => setSearch(searchInput.value), 120));
  searchInput.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleSearch(false); });

  on("chat-changed", () => { toggleSearch(false, true); typingNames = []; render(); });
  on("users", render);
  on("blocks", render);
  on("typing", (names) => { typingNames = names; renderTyping(); });
  setInterval(render, 30_000);
  renderTyping();
}

function openMore(e) {
  const a = state.active;
  const dm = a.type === "dm" && a.partnerId;
  const blocked = dm && isBlocked(a.partnerId);
  showMenu(e.currentTarget, [
    dm && { label: "View contact", icon: "user", onClick: () => openProfile(a.partnerId) },
    { label: "Search in chat", icon: "search", onClick: () => toggleSearch(true) },
    !dm && { label: "Copy invite link", icon: "link", onClick: () => copyToClipboard(location.origin + location.pathname).then(() => toast("Invite link copied", "success", 1800)) },
    { label: "Settings", icon: "sliders", onClick: () => openSettings() },
    dm && { label: blocked ? "Unblock" : "Block", icon: blocked ? "unlock" : "ban", danger: !blocked, onClick: () => toggleBlock(a.partnerId) },
  ]);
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
    subEl.textContent = `${state.users.size} member${state.users.size === 1 ? "" : "s"} · ${onlineCount()} online`;
    subEl.classList.remove("online");
    $("#chat-info").classList.remove("clickable");
    $("#chat-info").tabIndex = -1; $("#chat-info").removeAttribute("role");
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
