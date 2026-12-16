import { el, debounce } from "./utils.js";
import { state } from "./state.js";
import { GLOBAL_ROOM } from "./config.js";
import { roomIdFor } from "./state.js";
import { icon } from "./icons.js";
import { avatar, openModal, toast } from "./ui.js";
import { fetchProfile, handleOf } from "./users.js";
import { forwardMessage, toggleReaction } from "./chat.js";
import { isGroupAdmin } from "./groups.js";

/* ---------- Forward ---------- */
export function openForward(m) {
  const chosen = new Map();   // key -> target
  const targets = [
    { key: "global", label: "Global Chat", sub: "Everyone", target: { type: "global", roomId: GLOBAL_ROOM }, av: { uid: "global", userName: "Global Chat" } },
    ...[...state.groups.values()].filter((g) => !g.announce || isGroupAdmin(g)).map((g) => ({
      key: `g:${g.id}`, label: g.name, sub: `${g.members.length} members`, target: { type: "group", roomId: g.id }, av: { uid: g.id, userName: g.name, userPhoto: g.photo },
    })),
    ...[...state.contacts].map((id) => state.users.get(id)).filter((u) => u && !state.blocked.has(u.uid)).map((u) => ({
      key: `d:${u.uid}`, label: u.userName, sub: handleOf(u), target: { type: "dm", roomId: roomIdFor(state.user.uid, u.uid), partnerId: u.uid }, av: u,
    })),
  ];
  const search = el("input", { class: "input", type: "search", placeholder: "Search chats…", autocomplete: "off", "aria-label": "Search chats" });
  const list = el("div", { class: "check-list" });
  const send = el("button", { class: "btn btn-primary", type: "button", disabled: true, dataset: { act: "forward-send" } }, "Send");
  const count = () => { send.disabled = !chosen.size; send.textContent = chosen.size ? `Send to ${chosen.size}` : "Send"; };
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    list.replaceChildren(...targets.filter((t) => !q || t.label.toLowerCase().includes(q)).map((t) => {
      const cb = el("input", { type: "checkbox", dataset: { key: t.key } }); cb.checked = chosen.has(t.key);
      cb.addEventListener("change", () => { cb.checked ? chosen.set(t.key, t.target) : chosen.delete(t.key); count(); });
      return el("label", { class: "check-row" }, cb, avatar(t.av, "sm"), el("span", { class: "check-name" }, t.label), el("span", { class: "muted small" }, t.sub));
    }));
  };
  search.addEventListener("input", debounce(draw, 100));
  send.addEventListener("click", () => {
    const n = forwardMessage(m, [...chosen.values()]);
    toast(n ? `Forwarded to ${n} chat${n === 1 ? "" : "s"}` : "Nothing was forwarded", n ? "success" : "error", 2200);
    ctrl.close();
  });
  const preview = el("div", { class: "forward-preview" }, el("span", { html: icon("forward", 15) }), el("span", {}, m.text ? m.text.slice(0, 120) : m.sticker ? "🎭 Sticker" : m.gif ? "🎞️ GIF" : m.audio ? "🎤 Voice message" : "📷 Photo"));
  const ctrl = openModal({ title: "Forward to…", body: el("div", { class: "checklist" }, preview, search, list), footer: [el("button", { class: "btn btn-ghost", type: "button", onclick: () => ctrl.close() }, "Cancel"), send] });
  draw(); count();
  return ctrl;
}

/* ---------- Who reacted ---------- */
export function openReactions(m) {
  const entries = Object.entries(m.reactions || {}).filter(([, ids]) => ids?.length);
  if (!entries.length) { toast("No reactions yet.", "info", 1600); return; }
  let tab = "all";
  const tabs = el("div", { class: "react-tabs", role: "tablist" });
  const list = el("div", { class: "member-list" });
  const total = entries.reduce((n, [, ids]) => n + ids.length, 0);

  const draw = () => {
    tabs.replaceChildren(
      el("button", { class: `react-tab${tab === "all" ? " active" : ""}`, type: "button", role: "tab", onclick: () => { tab = "all"; draw(); } }, `All ${total}`),
      ...entries.map(([emo, ids]) => el("button", { class: `react-tab${tab === emo ? " active" : ""}`, type: "button", role: "tab", dataset: { emoji: emo }, onclick: () => { tab = emo; draw(); } }, `${emo} ${ids.length}`)));
    const rows = entries.filter(([emo]) => tab === "all" || tab === emo).flatMap(([emo, ids]) => ids.map((uid) => ({ emo, uid })));
    list.replaceChildren(...rows.map(({ emo, uid }) => {
      const me = uid === state.user.uid;
      const u = state.users.get(uid);
      const row = el("div", { class: "member-row react-row", dataset: { uid } },
        avatar(u || { uid, userName: "?" }, "md"),
        el("div", { class: "member-main" }, el("strong", {}, me ? "You" : u?.userName || "Loading…"), me ? el("span", { class: "muted small" }, "Click to remove") : el("span", { class: "muted small" }, handleOf(u))),
        el("span", { class: "react-emoji" }, emo));
      if (me) { row.classList.add("clickable-row"); row.addEventListener("click", () => { toggleReaction(m.id, emo); ctrl.close(); }); }
      if (!u) fetchProfile(uid).then((p) => { if (p) draw(); });
      return row;
    }));
  };
  const ctrl = openModal({ title: "Reactions", body: el("div", {}, tabs, list) });
  draw();
  return ctrl;
}
