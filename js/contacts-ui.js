import { el } from "./utils.js";
import { state } from "./state.js";
import { icon } from "./icons.js";
import { avatar, openModal, toast } from "./ui.js";
import { findPerson } from "./contacts.js";
import { addContact, isContact } from "./userstate.js";
import { handleOf } from "./users.js";
import { openChat } from "./chat.js";
import { openProfile } from "./profile.js";

/** "Add contact": find someone by exact username, email address or phone number. */
export function openAddContact({ prefill = "" } = {}) {
  const input = el("input", {
    class: "input", id: "find-input", value: prefill, placeholder: "@username, email or phone number",
    autocomplete: "off", autocapitalize: "none", spellcheck: "false", "aria-label": "Username, email or phone number",
  });
  const go = el("button", { class: "btn btn-primary", type: "button", dataset: { act: "find" } }, "Find");
  const result = el("div", { class: "find-result", "aria-live": "polite" });

  const show = (node) => result.replaceChildren(node);
  const run = async () => {
    show(el("p", { class: "muted small" }, "Searching…"));
    const r = await findPerson(input.value);
    if (r.error) return show(el("p", { class: "find-error" }, r.error));
    const u = r.profile;
    const known = isContact(u.uid);
    show(el("div", { class: "find-card" },
      avatar(u, "lg"),
      el("div", { class: "find-main" }, el("strong", {}, u.userName), el("span", { class: "muted small" }, handleOf(u) || "No username"), u.status ? el("span", { class: "muted small" }, u.status) : null),
      el("div", { class: "find-actions" },
        el("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => openProfile(u.uid) }, "Profile"),
        el("button", {
          class: "btn btn-primary btn-sm", type: "button", dataset: { act: "add-and-chat" },
          onclick: async () => {
            if (!known) await addContact(u.uid);
            ctrl.close(); openChat({ type: "dm", partnerId: u.uid });
            if (!known) toast(`${u.userName} added to your contacts`, "success", 2200);
          },
        }, known ? "Message" : "Add & message"))));
  };
  go.addEventListener("click", run);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); run(); } });

  const ctrl = openModal({
    title: "Add contact",
    body: el("div", { class: "find-body" },
      el("p", { class: "muted small" }, "Nobody is listed publicly. Find a person by their exact username, email address or phone number (with country code)."),
      el("div", { class: "row-gap" }, input, go),
      result,
      el("p", { class: "muted small" }, state.contacts.size ? `You have ${state.contacts.size} contact${state.contacts.size === 1 ? "" : "s"}.` : "Your chat list stays empty until you add someone.")),
  });
  setTimeout(() => { input.focus(); if (prefill) run(); }, 80);
  return ctrl;
}
