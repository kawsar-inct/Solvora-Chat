import { el, debounce } from "./utils.js";
import { store } from "./store.js";
import { icon } from "./icons.js";
import { createEmojiPicker } from "./emoji.js";
import { STICKER_PACKS, getSticker, isValidSticker, renderSticker } from "./stickers.js";
import { fetchGifs, gifKey, normalizeGifLink, recentGifs, pushRecentGif } from "./gif.js";
import { toast } from "./ui.js";
import { savePrefs } from "./store.js";

const TAB_KEY = "pickerTab";
const RECENT_STICKERS = "recentStickers";

const recentStickerKeys = () => (store.get(RECENT_STICKERS, []) || []).filter(isValidSticker);
function pushRecentSticker(key) {
  store.set(RECENT_STICKERS, [key, ...recentStickerKeys().filter((k) => k !== key)].slice(0, 12));
}

/* ======================= Stickers ======================= */
function stickersPanel(onSticker) {
  const tabs = el("div", { class: "sticker-tabs", role: "tablist" });
  const grid = el("div", { class: "sticker-grid", role: "listbox" });
  const packs = [{ id: "recent", name: "Recent", icon: "🕘" }, ...STICKER_PACKS];

  const show = (id) => {
    const keys = id === "recent"
      ? recentStickerKeys()
      : STICKER_PACKS.find((p) => p.id === id).items.map(([k]) => `${id}:${k}`);
    grid.replaceChildren(...(keys.length
      ? keys.map((k) => {
          const def = getSticker(k);
          return el("button", {
            class: "sticker-btn", type: "button", role: "option", title: def.caption, "aria-label": def.caption,
            onclick: () => { pushRecentSticker(k); onSticker(k); },
          }, renderSticker(def, { size: 76 }));
        })
      : [el("p", { class: "muted small pad grid-note" }, "Stickers you send will show up here.")]));
    grid.scrollTop = 0;
    [...tabs.children].forEach((t) => t.classList.toggle("active", t.dataset.id === id));
  };
  packs.forEach((p) => tabs.append(el("button", {
    class: "sticker-tab", type: "button", role: "tab", dataset: { id: p.id }, title: p.name, "aria-label": p.name,
    onclick: () => show(p.id),
  }, p.icon)));
  const node = el("div", { class: "sticker-panel" }, tabs, grid);
  show(recentStickerKeys().length ? "recent" : "faces");
  return node;
}

/* ======================= GIFs ======================= */
function gifPanel(onGif) {
  const search = el("input", {
    class: "input", type: "search", placeholder: "Search GIFs…", autocomplete: "off", "aria-label": "Search GIFs",
  });
  const grid = el("div", { class: "gif-grid" });
  const note = el("p", { class: "gif-note muted small" });
  const body = el("div", { class: "gif-body" }, grid, note);
  const node = el("div", { class: "gif-panel" });

  let offset = 0, total = 0, loading = false, query = "", ctrl = null;

  const tile = (g, recent = false) => el("button", {
    class: "gif-tile", type: "button", title: g.title || "GIF", "aria-label": g.title || "Send GIF",
    onclick: () => { pushRecentGif(g); onGif({ url: g.url, w: g.w, h: g.h }); },
  }, el("img", { src: g.preview || g.url, alt: "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" }));

  /* --- no key: link paste + recents --- */
  const setupView = () => {
    const link = el("input", { class: "input", type: "url", placeholder: "Paste a GIPHY or Tenor GIF link…", autocomplete: "off", "aria-label": "GIF link" });
    const send = el("button", { class: "btn btn-primary btn-sm", type: "button" }, "Send");
    const submit = () => {
      const url = normalizeGifLink(link.value);
      if (!url) { toast("Paste a link from giphy.com or tenor.com (or a direct media.giphy.com / media.tenor.com URL).", "error", 5000); return; }
      const g = { url, w: 220, h: 220 };
      pushRecentGif(g); onGif(g);
    };
    send.addEventListener("click", submit);
    link.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } });

    const key = el("input", { class: "input", type: "text", placeholder: "GIPHY API key (optional)", autocomplete: "off", spellcheck: "false", "aria-label": "GIPHY API key" });
    const saveKey = el("button", { class: "btn btn-ghost btn-sm", type: "button" }, "Save key");
    saveKey.addEventListener("click", () => {
      if (!key.value.trim()) return;
      savePrefs({ giphyKey: key.value.trim() });
      toast("Key saved — search is on.", "success", 2200);
      render();
    });

    const recents = recentGifs();
    node.replaceChildren(
      el("div", { class: "gif-setup" },
        el("div", { class: "gif-setup-art", html: icon("image", 22) }),
        el("strong", {}, "Send a GIF"),
        el("p", { class: "muted small" }, "Paste a GIF link, or add a free GIPHY API key to search and browse trending GIFs right here."),
        el("div", { class: "row-gap" }, link, send),
        el("div", { class: "row-gap" }, key, saveKey),
        el("a", { class: "small", href: "https://developers.giphy.com/dashboard/", target: "_blank", rel: "noopener noreferrer" }, "Get a free key →")),
      recents.length ? el("div", { class: "gif-recents" }, el("div", { class: "emoji-title" }, "Recent"), el("div", { class: "gif-grid" }, recents.map((g) => tile(g)))) : null,
    );
  };

  /* --- with key --- */
  const load = async (reset = false) => {
    if (loading) return;
    if (reset) { ctrl?.abort(); offset = 0; total = 0; grid.replaceChildren(); body.scrollTop = 0; }
    else if (total && offset >= total) return;
    loading = true;
    note.textContent = "Loading…";
    ctrl = new AbortController();
    try {
      const { items, total: t } = await fetchGifs({ q: query, offset, signal: ctrl.signal });
      total = t; offset += items.length;
      items.forEach((g) => grid.append(tile(g)));
      note.textContent = !grid.children.length ? "No GIFs found." : "";
      if (!items.length) total = offset; // stop paging
    } catch (err) {
      if (err.name === "AbortError") return;
      note.textContent = err.code === "bad-key" ? "GIPHY rejected this API key. Check it in Settings → Chat."
        : err.code === "rate-limit" ? "GIPHY rate limit reached — try again in a bit."
        : "Couldn't load GIFs. Check your connection.";
    } finally { loading = false; }
  };

  const keyedView = () => {
    node.replaceChildren(
      el("div", { class: "gif-search" }, search),
      body,
      el("div", { class: "gif-foot muted small" }, "Powered by GIPHY"),
    );
    body.addEventListener("scroll", () => {
      if (body.scrollTop + body.clientHeight > body.scrollHeight - 160) load(false);
    }, { passive: true });
    search.addEventListener("input", debounce(() => { query = search.value.trim(); load(true); }, 350));
    load(true);
  };

  function render() { gifKey() ? keyedView() : setupView(); }
  render();
  return node;
}

/* ======================= Combined picker ======================= */
/**
 * Emoji / Stickers / GIF panel (like WhatsApp). Callbacks:
 *   onEmoji(e)   onSticker(key)   onGif({url,w,h})
 */
export function createMediaPicker({ onEmoji, onSticker, onGif }) {
  const tabsEl = el("div", { class: "mp-tabs", role: "tablist" });
  const body = el("div", { class: "mp-body" });
  const defs = [["emoji", "Emoji", "smile"], ["stickers", "Stickers", "sticker"], ["gif", "GIF", null]];
  const panels = {
    emoji: () => createEmojiPicker(onEmoji),
    stickers: () => stickersPanel(onSticker),
    gif: () => gifPanel(onGif),
  };

  const open = (id) => {
    store.set(TAB_KEY, id);
    body.replaceChildren(panels[id]());
    [...tabsEl.children].forEach((t) => {
      const on = t.dataset.id === id;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", String(on));
    });
  };
  defs.forEach(([id, label, ic]) => tabsEl.append(el("button", {
    class: "mp-tab", type: "button", role: "tab", dataset: { id }, onclick: () => open(id),
    html: `${ic ? icon(ic, 16) : '<span class="gif-chip">GIF</span>'}${ic ? `<span>${label}</span>` : ""}`,
  })));
  const node = el("div", { class: "media-picker" }, tabsEl, body);
  const saved = store.get(TAB_KEY, "emoji");
  open(panels[saved] ? saved : "emoji");
  return node;
}
