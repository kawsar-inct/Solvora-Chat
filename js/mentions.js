import { el } from "./utils.js";
import { state } from "./state.js";
import { LIMITS } from "./config.js";
import { avatar } from "./ui.js";
import { fetchProfiles } from "./users.js";
import { getMessages } from "./chat.js";

/** People you can @mention in the open chat (must have a @username). */
function poolIds() {
  const a = state.active;
  if (a.type === "dm") return [a.partnerId];
  if (a.type === "group") return state.groups.get(a.roomId)?.members || [];
  return [...new Set([...state.contacts, ...getMessages().map((m) => m.userId)])];
}
export function candidates() {
  const me = state.user?.uid;
  return poolIds().filter((id) => id && id !== me).map((id) => state.users.get(id))
    .filter((u) => u?.username && !state.blocked.has(u.uid));
}
async function ensureProfiles() {
  const missing = poolIds().filter((id) => id && !state.users.has(id)).slice(0, 40);
  if (missing.length) await fetchProfiles(missing);
}

/** { handle: uid } for every known @handle in the text (max LIMITS.mentionMax). */
export function extractMentions(text) {
  const out = {};
  const re = /(^|[\s(])@([a-z0-9_.]{3,20})/gi;
  let m;
  while ((m = re.exec(text)) && Object.keys(out).length < LIMITS.mentionMax) {
    const h = m[2].toLowerCase().replace(/\.+$/, "");
    const u = candidates().find((c) => c.username === h);
    if (u) out[h] = u.uid;
  }
  return out;
}

/** Wrap known @handles in already-escaped message HTML (never inside code / links). */
export function mentionize(html, mentions = {}, meUid = null) {
  if (!Object.keys(mentions).length) return html;
  let skip = 0;
  return html.split(/(<[^>]+>)/).map((part) => {
    if (part.startsWith("<")) {
      if (/^<(code|pre|a)\b/i.test(part)) skip++;
      else if (/^<\/(code|pre|a)>/i.test(part)) skip = Math.max(0, skip - 1);
      return part;
    }
    if (skip) return part;
    return part.replace(/@([a-z0-9_.]{3,20})/gi, (all, h) => {
      const uid = mentions[h.toLowerCase()];
      return uid ? `<span class="mention${uid === meUid ? " me" : ""}" data-act="profile" data-uid="${uid}">@${h}</span>` : all;
    });
  }).join("");
}

/** Autocomplete popup attached to the composer textarea. */
export function initMentions(input, host) {
  const box = el("div", { class: "mention-box hidden", role: "listbox", "aria-label": "Mention someone" });
  host.append(box);
  let items = [], idx = 0, range = null;

  const close = () => { box.classList.add("hidden"); box.replaceChildren(); items = []; range = null; };
  const draw = () => {
    box.replaceChildren(...items.map((u, i) => el("button", {
      class: `mention-opt${i === idx ? " active" : ""}`, type: "button", role: "option", "aria-selected": String(i === idx),
      onmousedown: (e) => { e.preventDefault(); pick(u); },
    }, avatar(u, "sm"), el("span", { class: "mo-name" }, u.userName), el("span", { class: "muted small" }, `@${u.username}`))));
    box.classList.toggle("hidden", !items.length);
  };
  function pick(u) {
    if (!range) return;
    input.setRangeText(`@${u.username} `, range.start, range.end, "end");
    close();
    input.dispatchEvent(new Event("input"));
    input.focus();
  }
  async function update() {
    const pos = input.selectionStart;
    const m = input.value.slice(0, pos).match(/(^|\s)@([a-z0-9_.]{0,20})$/i);
    if (!m) return close();
    const q = m[2].toLowerCase();
    range = { start: pos - q.length - 1, end: pos };
    await ensureProfiles();
    if (!range) return;
    items = candidates().filter((u) => !q || u.username.includes(q) || u.userName.toLowerCase().includes(q)).slice(0, 6);
    idx = 0;
    draw();
  }
  /** Returns true when the key was consumed. */
  function onKey(e) {
    if (box.classList.contains("hidden") || !items.length) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { idx = (idx + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; draw(); return true; }
    if (e.key === "Enter" || e.key === "Tab") { pick(items[idx]); return true; }
    if (e.key === "Escape") { close(); return true; }
    return false;
  }
  return { update, onKey, close };
}
