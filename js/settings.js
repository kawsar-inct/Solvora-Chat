import { el, debounce, normalizeHandle, firebaseErrorMessage } from "./utils.js";
import { state, emit, on } from "./state.js";
import { prefs, savePrefs, resetPrefs, store } from "./store.js";
import { ACCENTS, LIMITS, THEMES } from "./config.js";
import { icon } from "./icons.js";
import { avatar, openModal, confirmDialog, toast } from "./ui.js";
import { saveProfile, saveUsername, checkUsername, saveCustomPhoto, loadPrivate, savePhone, savePrivacy, saveFindable } from "./auth.js";
import { syncLookups, releasePhoneLookup } from "./contacts.js";
import { removeContact } from "./userstate.js";
import { handleOf } from "./users.js";
<<<<<<< HEAD
import { copyProfileLink, downloadMyData, openStarred } from "./chat-tools.js";
import { canInstall, promptInstall } from "./pwa.js";
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
import { cropAvatar } from "./avatar-crop.js";
import { unblockUser } from "./blocks.js";
import { enableDesktopNotifications, notificationsSupported, playSound } from "./notifications.js";

/* ---------- small building blocks ---------- */
const set = (patch) => { savePrefs(patch); emit("prefs"); };

function toggle(label, hint, checked, onChange, { id } = {}) {
  const input = el("input", { type: "checkbox", role: "switch", class: "switch-input", id });
  input.checked = !!checked;
  input.addEventListener("change", () => onChange(input.checked, input));
  return el("label", { class: "setting-row" },
    el("span", { class: "setting-text" }, el("strong", {}, label), hint ? el("span", { class: "muted small" }, hint) : null),
    el("span", { class: "switch" }, input, el("span", { class: "switch-track" })));
}

function segmented(options, current, onPick) {
  const wrap = el("div", { class: "segmented", role: "radiogroup" });
  options.forEach(([value, label, ic]) => {
    const btn = el("button", {
      type: "button", role: "radio", class: value === current ? "active" : "", "aria-checked": String(value === current),
      onclick: () => {
        onPick(value);
        [...wrap.children].forEach((c) => { c.classList.toggle("active", c === btn); c.setAttribute("aria-checked", String(c === btn)); });
      },
      html: `${ic ? icon(ic, 15) : ""}<span>${label}</span>`,
    });
    wrap.append(btn);
  });
  return wrap;
}

const block = (title, control, hint) =>
  el("div", { class: `setting-block${control?.matches?.(".theme-grid, .wallpapers, .swatches") ? " col" : ""}` }, el("div", { class: "setting-text" }, el("strong", {}, title), hint ? el("span", { class: "muted small" }, hint) : null), control);

/* ---------- panes ---------- */
function profilePane() {
  const me = state.users.get(state.user.uid) || state.profile || {};
  const pane = el("div", { class: "pane" });

  const avatarHost = el("div", { class: "avatar-host" });
  const drawAvatar = () => {
    const cur = state.users.get(state.user.uid) || state.profile || me;
    avatarHost.replaceChildren(avatar({ ...cur, uid: state.user.uid }, "2xl"));
    removeBtn.classList.toggle("hidden", !cur.customPhoto);
  };
  const fileInput = el("input", { type: "file", accept: "image/*", hidden: true });
  const changeBtn = el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "change-photo" }, html: `${icon("camera", 15)}<span>Change photo</span>`, onclick: () => fileInput.click() });
  const removeBtn = el("button", { class: "btn btn-ghost btn-sm", type: "button", html: `${icon("trash", 15)}<span>Remove</span>`,
    onclick: async () => {
      try { await saveCustomPhoto(null); toast("Photo removed", "success", 1800); drawAvatar(); } catch (e) { toast(firebaseErrorMessage(e), "error"); }
    } });
  fileInput.addEventListener("change", async () => {
    const f = fileInput.files?.[0]; fileInput.value = "";
    if (!f) return;
    try {
      const data = await cropAvatar(f);
      if (!data) return;
      await saveCustomPhoto(data);
      toast("Profile photo updated", "success", 2000);
      drawAvatar();
    } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); }
  });

  const nameInput = el("input", { class: "input", id: "set-name", maxlength: LIMITS.nameLength, value: me.userName || "", autocomplete: "off" });
  const userInput = el("input", { class: "input input-prefixed", id: "set-username", maxlength: 21, value: me.username || "", placeholder: "your_name", autocomplete: "off", autocapitalize: "none", spellcheck: "false" });
  const userHint = el("p", { class: "field-hint muted small" }, "3–20 characters: letters, numbers, dots, underscores. People can find you by it.");
  const aboutInput = el("textarea", { class: "input", id: "set-about", rows: 2, maxlength: LIMITS.aboutLength, placeholder: "A few words about you (shown on your profile)" });
  aboutInput.value = me.about || "";
  const statusInput = el("input", { class: "input", id: "set-status", maxlength: LIMITS.statusLength, value: me.status || "", placeholder: "What's on your mind?", autocomplete: "off" });
  const phoneInput = el("input", { class: "input", id: "set-phone", type: "tel", inputmode: "tel", maxlength: 24, placeholder: "+880 1712 345678", autocomplete: "tel" });
  const phoneShare = toggle("Show on my profile", "Off: only you can see your number", false, () => {}, { id: "set-phone-share" });
  const shareInput = phoneShare.querySelector("input");

  loadPrivate().then((p) => { phoneInput.value = p.phone || ""; shareInput.checked = !!p.shared; });

  let seq = 0;
  const runCheck = debounce(async () => {
    const mine = ++seq;
    const raw = userInput.value;
    if (!raw.trim()) { userHint.className = "field-hint muted small"; userHint.textContent = "3–20 characters: letters, numbers, dots, underscores. People can find you by it."; return; }
    userHint.className = "field-hint muted small"; userHint.textContent = "Checking…";
    const r = await checkUsername(raw);
    if (mine !== seq) return;
    userHint.className = `field-hint small ${r.ok ? "ok" : "bad"}`;
    userHint.textContent = r.ok ? (r.same ? `@${r.handle} is your username` : `@${r.handle} is available`) : r.reason;
  }, 350);
  userInput.addEventListener("input", () => { userInput.value = userInput.value.replace(/\s/g, "").toLowerCase(); runCheck(); });

  const saveBtn = el("button", { class: "btn btn-primary", type: "button", dataset: { act: "save-profile" } }, "Save profile");
  saveBtn.addEventListener("click", async () => {
    saveBtn.disabled = true;
    try {
      const wanted = normalizeHandle(userInput.value);
      const current = state.profile?.username || "";
      if (!wanted && current) throw new Error("A username can be changed but not removed.");
      if (wanted && wanted !== current) await saveUsername(wanted);
      await saveProfile({ userName: nameInput.value, status: statusInput.value, about: aboutInput.value });
      const cur = state.privateProfile || { phone: "", shared: false };
      if (phoneInput.value.trim() !== cur.phone || shareInput.checked !== cur.shared) {
        const old = cur.phone;
        await savePhone({ phone: phoneInput.value, shared: shareInput.checked });
        if (old && old !== state.privateProfile.phone) await releasePhoneLookup(old);
        await syncLookups({ email: state.privateProfile.findEmail !== false, phone: !!state.privateProfile.findPhone && !!state.privateProfile.phone }).catch((e) => toast(e.message, "error"));
      }
      toast("Profile saved", "success", 2200);
      runCheck();
    } catch (e) {
      toast(e.message || firebaseErrorMessage(e), "error", 5000);
    } finally { saveBtn.disabled = false; }
  });

  pane.append(
    el("div", { class: "profile-photo" }, avatarHost, el("div", { class: "pp-actions" }, changeBtn, removeBtn, el("p", { class: "muted small" }, "JPG, PNG or WebP. You can crop it next.")), fileInput),
    el("label", { for: "set-name", class: "label" }, "Display name"), nameInput,
    el("label", { for: "set-username", class: "label" }, "Username"),
    el("div", { class: "prefixed" }, el("span", { class: "prefix" }, "@"), userInput), userHint,
<<<<<<< HEAD
    me.username ? el("button", { class: "btn btn-ghost btn-sm link-btn", type: "button", dataset: { act: "copy-profile-link" }, html: `${icon("link", 14)}<span>Copy my profile link</span>`, onclick: () => copyProfileLink(me.username) }) : null,
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    el("label", { for: "set-status", class: "label" }, "Status"), statusInput,
    el("label", { for: "set-about", class: "label" }, "About"), aboutInput,
    el("label", { for: "set-phone", class: "label" }, "Phone number ", el("span", { class: "optional" }, "(optional)")), phoneInput,
    phoneShare,
    el("div", { class: "right" }, saveBtn),
    el("p", { class: "muted small" }, `Signed in as ${state.user.email || "Google user"}`));
  drawAvatar();
  const off = on("users", drawAvatar);   // follows the live profile (photo saved, renamed…)
  pane._cleanup = off;
  return pane;
}

function themeGrid() {
  const grid = el("div", { class: "theme-grid", role: "radiogroup", "aria-label": "Theme" });
  const opts = [["system", { label: "System", preview: ["#f3f5f9", "#0b0f14", "#7c3aed"] }], ...Object.entries(THEMES)];
  opts.forEach(([key, t]) => {
    const [bg, surface, text] = t.preview;
    const btn = el("button", {
      type: "button", role: "radio", class: `theme-tile${prefs.theme === key ? " active" : ""}`, "aria-checked": String(prefs.theme === key), dataset: { theme: key }, title: t.label,
      onclick: () => {
        set({ theme: key });
        grid.querySelectorAll(".theme-tile").forEach((b) => { b.classList.toggle("active", b === btn); b.setAttribute("aria-checked", String(b === btn)); });
      },
    },
      key === "system"
        ? el("span", { class: "theme-swatch", style: `background:linear-gradient(135deg, ${bg} 50%, ${surface} 50%)` })
        : el("span", { class: "theme-swatch", style: `background:${bg}` }, el("i", { style: `background:${surface};border-color:${text}33` }), el("b", { style: `background:${text}` })),
      el("span", { class: "theme-name" }, t.label));
    grid.append(btn);
  });
  return grid;
}

function appearancePane() {
  const accents = el("div", { class: "swatches", role: "radiogroup", "aria-label": "Accent colour" },
    Object.entries(ACCENTS).map(([key, a]) => el("button", {
      type: "button", class: `swatch${prefs.accent === key ? " active" : ""}`, title: a.label, "aria-label": a.label, "aria-checked": String(prefs.accent === key), role: "radio",
      style: `background:linear-gradient(135deg, ${a.a}, ${a.b})`,
      onclick: (e) => {
        set({ accent: key });
        accents.querySelectorAll(".swatch").forEach((s) => { s.classList.remove("active"); s.setAttribute("aria-checked", "false"); });
        e.currentTarget.classList.add("active"); e.currentTarget.setAttribute("aria-checked", "true");
      },
    })));
  const walls = [["none", "None"], ["dots", "Dots"], ["grid", "Grid"], ["aurora", "Aurora"]];
  const wallpicker = el("div", { class: "wallpapers", role: "radiogroup", "aria-label": "Chat wallpaper" },
    walls.map(([k, label]) => el("button", {
      type: "button", role: "radio", class: `wall-opt wall-${k}${prefs.wallpaper === k ? " active" : ""}`, "aria-checked": String(prefs.wallpaper === k), dataset: { wall: k },
      onclick: (e) => {
        set({ wallpaper: k });
        wallpicker.querySelectorAll(".wall-opt").forEach((s) => { s.classList.remove("active"); s.setAttribute("aria-checked", "false"); });
        e.currentTarget.classList.add("active"); e.currentTarget.setAttribute("aria-checked", "true");
      },
    }, el("span", {}, label))));
  return el("div", { class: "pane" },
    block("Theme", themeGrid()),
    block("Accent colour", accents),
    block("Chat wallpaper", wallpicker),
    block("Text size", segmented([["sm", "Small"], ["md", "Medium"], ["lg", "Large"]], prefs.fontSize, (v) => set({ fontSize: v }))),
    block("Message spacing", segmented([["cozy", "Cozy"], ["compact", "Compact"]], prefs.density, (v) => set({ density: v }))),
    toggle("Collapse the left sidebar", "Shrink it to an icon rail on large screens (Ctrl/⌘ + B)", prefs.sidebarCollapsed, (v) => set({ sidebarCollapsed: v })),
    toggle("Reduce motion", "Turn off sticker animations and transitions", prefs.reduceMotion, (v) => set({ reduceMotion: v })),
    toggle("24-hour clock", "Show times like 14:30", prefs.time24h, (v) => { set({ time24h: v }); emit("messages", { reason: "reaction" }); }));
}

function chatPane() {
  const key = el("input", { class: "input", type: "text", value: prefs.giphyKey || "", placeholder: "Paste your GIPHY API key", autocomplete: "off", spellcheck: "false", "aria-label": "GIPHY API key" });
  key.addEventListener("change", () => { set({ giphyKey: key.value.trim() }); toast(key.value.trim() ? "GIPHY key saved" : "GIPHY key removed", "success", 1800); });
  return el("div", { class: "pane" },
    toggle("Enter sends the message", "Off: Ctrl/⌘ + Enter sends, Enter adds a new line", prefs.enterToSend, (v) => set({ enterToSend: v })),
    toggle("Play GIFs automatically", "Off: GIFs start paused — tap to play", prefs.autoplayGifs, (v) => { set({ autoplayGifs: v }); emit("messages", { reason: "reaction" }); }),
    toggle("Large emoji", "Show messages that are only emoji extra big", prefs.bigEmoji, (v) => { set({ bigEmoji: v }); emit("messages", { reason: "reaction" }); }),
    toggle("Spell check", "Underline misspelled words while typing", prefs.spellcheck, (v) => set({ spellcheck: v })),
    el("div", { class: "setting-block col" },
      el("div", { class: "setting-text" }, el("strong", {}, "GIF search (GIPHY)"),
        el("span", { class: "muted small" }, "Add a free API key to search and browse trending GIFs. Without one you can still paste GIF links.")),
      key,
      el("a", { class: "small", href: "https://developers.giphy.com/dashboard/", target: "_blank", rel: "noopener noreferrer" }, "Get a free GIPHY key →")));
}

function notificationsPane() {
  const hint = !notificationsSupported() ? "Not supported in this browser"
    : Notification.permission === "denied" ? "Blocked — allow notifications in your browser settings"
    : "Get alerted when the tab is in the background";
  return el("div", { class: "pane" },
    toggle("Sound", "Play a chime for new messages", prefs.sound, (v) => { set({ sound: v }); if (v) playSound(); }),
    toggle("Desktop notifications", hint, prefs.desktopNotifications && notificationsSupported() && Notification.permission === "granted",
      async (v, input) => {
        if (!v) { set({ desktopNotifications: false }); return; }
        const ok = await enableDesktopNotifications();
        input.checked = ok;
        set({ desktopNotifications: ok });
        if (!ok) toast("Notifications permission wasn't granted.", "error");
      }),
    toggle("Show message previews", "Off: notifications only say who wrote", prefs.notifyPreview, (v) => set({ notifyPreview: v })),
    toggle("Mute Global Chat", "No sounds or pop-ups for the global room", prefs.muteGlobal, (v) => set({ muteGlobal: v })));
}

function privacyPane() {
  const me = state.users.get(state.user.uid) || state.profile || {};
  const list = el("div", { class: "blocked-list" });
  const drawBlocked = () => {
    const ids = [...state.blocked];
    list.replaceChildren(...(ids.length
      ? ids.map((uid) => {
          const u = state.users.get(uid) || { uid, userName: "Blocked user" };
          return el("div", { class: "blocked-row", dataset: { uid } },
            avatar({ ...u, uid }, "md"),
            el("div", { class: "blocked-main" }, el("strong", {}, u.userName), u.username ? el("span", { class: "muted small" }, `@${u.username}`) : null),
            el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "unblock" }, onclick: () => unblockUser(uid) }, "Unblock"));
        })
      : [el("p", { class: "muted small pad" }, "You haven't blocked anyone.")]));
  };
  drawBlocked();
  const contactsList = el("div", { class: "blocked-list", id: "contacts-list" });
  const drawContacts = () => {
    const people = [...state.contacts].map((id) => state.users.get(id)).filter(Boolean).sort((a, b) => a.userName.localeCompare(b.userName));
    contactsList.replaceChildren(...(people.length ? people.map((u) => el("div", { class: "blocked-row", dataset: { uid: u.uid } },
      avatar(u, "md"), el("div", { class: "blocked-main" }, el("strong", {}, u.userName), u.username ? el("span", { class: "muted small" }, handleOf(u)) : null),
      el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "remove-contact" }, onclick: () => removeContact(u.uid) }, "Remove")))
      : [el("p", { class: "muted small pad" }, "No contacts yet.")]));
  };
  drawContacts();
  const off = [on("blocks", drawBlocked), on("users", () => { drawBlocked(); drawContacts(); }), on("userstate", drawContacts)];
  const pane = el("div", { class: "pane" },
    toggle("Hide my online status", "Others won't see when you're online or your last seen", !!me.hideStatus, async (v, input) => {
      try { await savePrivacy({ hideStatus: v }); } catch (e) { input.checked = !v; toast(firebaseErrorMessage(e), "error"); }
    }),
    toggle("Find me by email", "Let people who know your email address add you", state.privateProfile?.findEmail !== false, async (v, input) => {
      try { await saveFindable({ findEmail: v, findPhone: !!state.privateProfile?.findPhone }); await syncLookups({ email: v, phone: !!state.privateProfile?.findPhone }); }
      catch (e) { input.checked = !v; toast(e.message || firebaseErrorMessage(e), "error"); }
    }),
    toggle("Find me by phone number", state.privateProfile?.phone ? "Let people who know your number add you" : "Add a phone number in Profile first", !!state.privateProfile?.findPhone && !!state.privateProfile?.phone, async (v, input) => {
      if (v && !state.privateProfile?.phone) { input.checked = false; toast("Add a phone number in your Profile first.", "info"); return; }
      try { await saveFindable({ findEmail: state.privateProfile?.findEmail !== false, findPhone: v }); await syncLookups({ email: state.privateProfile?.findEmail !== false, phone: v }); }
      catch (e) { input.checked = !v; await saveFindable({ findEmail: state.privateProfile?.findEmail !== false, findPhone: !v }).catch(() => {}); toast(e.message || firebaseErrorMessage(e), "error"); }
    }),
<<<<<<< HEAD
    toggle("Stories only for people I added", "Off: people who added you can also see your stories and notes", prefs.storiesContactsOnly, (v) => { set({ storiesContactsOnly: v }); import("./stories.js").then((m) => m.syncStoryAudience()); }),
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    toggle("Read receipts", "Off: you won't send or see “seen” ticks in direct messages", prefs.readReceipts, (v) => { set({ readReceipts: v }); emit("rooms"); }),
    toggle("Typing indicator", "Off: others won't see when you're typing", prefs.sendTyping, (v) => set({ sendTyping: v })),
    el("h4", { class: "subhead" }, "Contacts"),
    el("p", { class: "muted small" }, "Only people you add (or who already messaged you) appear in your chat list."),
    contactsList,
    el("h4", { class: "subhead" }, "Blocked contacts"),
    el("p", { class: "muted small" }, "Blocked people can't message you privately, and their Global Chat messages are hidden from you. They aren't notified."),
    list);
  pane._cleanup = () => off.forEach((f) => f());
  return pane;
}

function dataPane() {
  const rows = [["Enter", "Send message"], ["Shift + Enter", "New line"], ["↑ (empty box)", "Edit your last message"], ["Esc", "Cancel reply / edit, close dialogs"], ["Ctrl / ⌘ + K", "Search conversations"], ["Ctrl / ⌘ + B", "Toggle the left sidebar"]];
  return el("div", { class: "pane" },
    el("div", { class: "setting-block" }, el("div", { class: "setting-text" }, el("strong", {}, "Recent emoji, stickers & GIFs"), el("span", { class: "muted small" }, "Clear the quick-access lists on this device")),
      el("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => { ["recentEmoji", "recentStickers", "recentGifs"].forEach((k) => store.remove(k)); toast("Recents cleared", "success", 1800); } }, "Clear")),
    el("div", { class: "setting-block" }, el("div", { class: "setting-text" }, el("strong", {}, "Reset settings"), el("span", { class: "muted small" }, "Restore the defaults on this device. Your profile isn't affected.")),
      el("button", { class: "btn btn-ghost btn-sm danger-text", type: "button", onclick: async () => {
        if (await confirmDialog({ title: "Reset settings?", message: "Appearance, chat and notification preferences go back to their defaults.", confirmText: "Reset", danger: true })) { resetPrefs(); emit("prefs"); toast("Settings reset", "success", 1800); ctrl.close(); }
      } }, "Reset")),
<<<<<<< HEAD
    el("div", { class: "setting-block" }, el("div", { class: "setting-text" }, el("strong", {}, "Starred messages"), el("span", { class: "muted small" }, "Messages you saved for later")),
      el("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => openStarred() }, "Open")),
    el("div", { class: "setting-block" }, el("div", { class: "setting-text" }, el("strong", {}, "Download my data"), el("span", { class: "muted small" }, "Profile, contacts, groups and settings as a JSON file")),
      el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "download-data" }, onclick: () => downloadMyData() }, "Download")),
    canInstall() ? el("div", { class: "setting-block" }, el("div", { class: "setting-text" }, el("strong", {}, "Install app"), el("span", { class: "muted small" }, "Add CodeEN Chat to your home screen / desktop")),
      el("button", { class: "btn btn-primary btn-sm", type: "button", onclick: () => promptInstall() }, "Install")) : null,
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    el("h4", { class: "subhead" }, "Keyboard shortcuts"),
    el("dl", { class: "shortcuts" }, ...rows.flatMap(([k, v]) => [el("dt", {}, el("kbd", {}, k)), el("dd", {}, v)])));
}

const TABS = [
  ["profile", "Profile", "user", profilePane],
  ["appearance", "Appearance", "sun", appearancePane],
  ["chat", "Chat", "chat", chatPane],
  ["notifications", "Notifications", "bell", notificationsPane],
  ["privacy", "Privacy", "shield", privacyPane],
  ["data", "Shortcuts & data", "sliders", dataPane],
];

let ctrl = null;

export function openSettings({ tab = "profile" } = {}) {
  const nav = el("nav", { class: "settings-nav", role: "tablist", "aria-label": "Settings sections" });
  const host = el("div", { class: "settings-pane", role: "tabpanel" });
  let current = null;

  const show = (id) => {
    current?.node?._cleanup?.();
    const def = TABS.find((t) => t[0] === id) || TABS[0];
    const node = def[3]();
    current = { id: def[0], node };
    host.replaceChildren(node);
    host.scrollTop = 0;
    [...nav.children].forEach((b) => { const on = b.dataset.tab === def[0]; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); });
  };
  TABS.forEach(([id, label, ic]) => nav.append(el("button", {
    class: "settings-tab", type: "button", role: "tab", dataset: { tab: id }, onclick: () => show(id),
    html: `${icon(ic, 17)}<span>${label}</span>`,
  })));

  ctrl = openModal({
    title: "Settings",
    body: el("div", { class: "settings-layout" }, nav, host),
    wide: false,
    onClose: () => { current?.node?._cleanup?.(); ctrl = null; },
  });
  ctrl.modal.classList.add("modal-settings");
  show(tab);
  return ctrl;
}
