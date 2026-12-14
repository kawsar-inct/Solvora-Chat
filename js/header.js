import { $, el, debounce } from "./utils.js";
import { state, on } from "./state.js";
import { icon } from "./icons.js";
import { avatar } from "./ui.js";
import { onlineCount, isOnline, presenceLabel } from "./users.js";
import { setSearch } from "./messages.js";

let titleEl, subEl, leadEl, searchBar, searchInput;
let typingNames = [];

export function initHeader({ onMenu }) {
  titleEl = $("#chat-title");
  subEl = $("#chat-sub");
  leadEl = $("#chat-lead");
  searchBar = $("#search-bar");
  searchInput = $("#search-input");

  $("#btn-menu").addEventListener("click", onMenu);
  $("#btn-search").addEventListener("click", () => toggleSearch());
  $("#search-close").addEventListener("click", () => toggleSearch(false));
  searchInput.addEventListener("input", debounce(() => setSearch(searchInput.value), 120));
  searchInput.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleSearch(false); });

  on("chat-changed", () => { toggleSearch(false, true); typingNames = []; render(); });
  on("users", render);
  on("typing", (names) => { typingNames = names; renderTyping(); });
  setInterval(render, 30_000);
  renderTyping();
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
  } else {
    const u = state.users.get(a.partnerId);
    leadEl.replaceChildren(avatar(u || { userName: "?" }, "md", { presence: isOnline(u) ? "online" : "offline" }));
    titleEl.textContent = u?.userName || "Direct message";
    subEl.textContent = u ? (u.status ? `${presenceLabel(u)} · ${u.status}` : presenceLabel(u)) : "";
    subEl.classList.toggle("online", isOnline(u));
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
