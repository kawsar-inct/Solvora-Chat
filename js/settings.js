import { el } from "./utils.js";
import { state, emit } from "./state.js";
import { prefs, savePrefs } from "./store.js";
import { ACCENTS, LIMITS } from "./config.js";
import { icon } from "./icons.js";
import { avatar, openModal, toast } from "./ui.js";
import { saveProfile } from "./auth.js";
import { enableDesktopNotifications, notificationsSupported, playSound } from "./notifications.js";

function toggle(label, hint, checked, onChange) {
  const input = el("input", { type: "checkbox", role: "switch", class: "switch-input" });
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked, input));
  return el("label", { class: "setting-row" },
    el("span", { class: "setting-text" }, el("strong", {}, label), hint ? el("span", { class: "muted small" }, hint) : null),
    el("span", { class: "switch" }, input, el("span", { class: "switch-track" })));
}

function segmented(options, current, onPick) {
  const wrap = el("div", { class: "segmented", role: "radiogroup" });
  options.forEach(([value, label, ic]) => {
    wrap.append(el("button", {
      type: "button", role: "radio", class: value === current ? "active" : "", "aria-checked": String(value === current),
      onclick: () => {
        onPick(value);
        [...wrap.children].forEach((c) => { c.classList.toggle("active", c === btn); c.setAttribute("aria-checked", String(c === btn)); });
      },
      html: `${ic ? icon(ic, 15) : ""}<span>${label}</span>`,
    }));
    const btn = wrap.lastChild;
  });
  return wrap;
}

export function openSettings() {
  const me = state.users.get(state.user.uid) || state.profile || {};

  const nameInput = el("input", { class: "input", id: "set-name", maxlength: LIMITS.nameLength, value: me.userName || "", autocomplete: "off" });
  const statusInput = el("input", { class: "input", id: "set-status", maxlength: LIMITS.statusLength, value: me.status || "", placeholder: "What's on your mind?", autocomplete: "off" });
  const saveBtn = el("button", { class: "btn btn-primary", type: "button" }, "Save profile");
  saveBtn.addEventListener("click", async () => {
    saveBtn.disabled = true;
    try {
      await saveProfile({ userName: nameInput.value, status: statusInput.value });
      toast("Profile updated", "success", 2200);
    } catch (e) {
      toast(e.message || "Couldn't save profile", "error");
    } finally { saveBtn.disabled = false; }
  });

  const accents = el("div", { class: "swatches", role: "radiogroup", "aria-label": "Accent colour" },
    Object.entries(ACCENTS).map(([key, a]) => el("button", {
      type: "button", class: `swatch${prefs.accent === key ? " active" : ""}`, title: a.label, "aria-label": a.label, "aria-checked": String(prefs.accent === key), role: "radio",
      style: `background:linear-gradient(135deg, ${a.a}, ${a.b})`,
      onclick: (e) => {
        savePrefs({ accent: key });
        accents.querySelectorAll(".swatch").forEach((s) => { s.classList.remove("active"); s.setAttribute("aria-checked", "false"); });
        e.currentTarget.classList.add("active"); e.currentTarget.setAttribute("aria-checked", "true");
      },
    })));

  const notifHint = !notificationsSupported() ? "Not supported in this browser"
    : Notification.permission === "denied" ? "Blocked — allow notifications in your browser settings"
    : "Get alerted when the tab is in the background";

  const body = el("div", { class: "settings" },
    el("section", {},
      el("h3", {}, "Profile"),
      el("div", { class: "profile-edit" },
        avatar({ ...me, uid: state.user.uid }, "xl"),
        el("div", { class: "fields" },
          el("label", { for: "set-name", class: "label" }, "Display name"), nameInput,
          el("label", { for: "set-status", class: "label" }, "Status"), statusInput,
          el("div", { class: "right" }, saveBtn)),
      ),
      el("p", { class: "muted small" }, `Signed in as ${state.user.email || "Google user"}`)),
    el("section", {},
      el("h3", {}, "Appearance"),
      el("div", { class: "setting-block" }, el("strong", {}, "Theme"),
        segmented([["system", "System", null], ["light", "Light", "sun"], ["dark", "Dark", "moon"]], prefs.theme, (v) => savePrefs({ theme: v }))),
      el("div", { class: "setting-block" }, el("strong", {}, "Accent colour"), accents),
      toggle("24-hour clock", "Show times like 14:30", prefs.time24h, (v) => { savePrefs({ time24h: v }); emit("prefs"); emit("messages", { reason: "reaction" }); })),
    el("section", {},
      el("h3", {}, "Notifications"),
      toggle("Sound", "Play a chime for new messages", prefs.sound, (v) => { savePrefs({ sound: v }); if (v) playSound(); }),
      toggle("Desktop notifications", notifHint, prefs.desktopNotifications && notificationsSupported() && Notification.permission === "granted",
        async (v, input) => {
          if (!v) { savePrefs({ desktopNotifications: false }); return; }
          const ok = await enableDesktopNotifications();
          input.checked = ok;
          savePrefs({ desktopNotifications: ok });
          if (!ok) toast("Notifications permission wasn't granted.", "error");
        })),
    el("section", {},
      el("h3", {}, "Shortcuts"),
      el("dl", { class: "shortcuts" },
        ...[["Enter", "Send message"], ["Shift + Enter", "New line"], ["↑ (empty box)", "Edit your last message"], ["Esc", "Cancel reply / edit, close dialogs"], ["Ctrl / ⌘ + K", "Search conversations"]]
          .flatMap(([k, v]) => [el("dt", {}, el("kbd", {}, k)), el("dd", {}, v)]))),
  );

  openModal({ title: "Settings", body });
}
