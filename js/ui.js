import { el, initials, hashHue, safeAvatarSrc } from "./utils.js";
import { icon } from "./icons.js";

/* ---------- Toasts ---------- */
export function toast(message, type = "info", ms = 4000) {
  const host = document.getElementById("toasts");
  if (!host) return;
  const iconName = type === "error" ? "alert" : type === "success" ? "check" : "chat";
  const node = el("div", { class: `toast toast-${type}`, role: type === "error" ? "alert" : "status" },
    el("span", { class: "toast-icon", html: icon(iconName, 18) }),
    el("span", { class: "toast-msg" }, message),
    el("button", { class: "icon-btn sm", "aria-label": "Dismiss", html: icon("x", 14), onclick: () => dismiss() }),
  );
  host.append(node);
  requestAnimationFrame(() => node.classList.add("in"));
  const dismiss = () => {
    node.classList.remove("in");
    setTimeout(() => node.remove(), 250);
  };
  if (ms) setTimeout(dismiss, ms);
  while (host.children.length > 4) host.firstChild.remove();
}

/* ---------- Avatars ---------- */
/**
 * Avatar with graceful fallback to coloured initials. Never trusts the photo URL
 * (https only) and drops the <img> if it fails to load.
 */
export function avatar(user = {}, size = "md", { presence = null } = {}) {
  const name = user.userName || "?";
  const node = el("span", {
    class: `avatar avatar-${size}`,
    style: `--h:${hashHue(user.uid || name)}`,
    "aria-hidden": "true",
  }, el("span", { class: "avatar-fallback" }, initials(name)));
  const url = safeAvatarSrc(user.userPhoto || "");
  if (url) {
    const img = el("img", { src: url, alt: "", loading: "lazy", referrerpolicy: "no-referrer", decoding: "async" });
    img.addEventListener("error", () => img.remove());
    node.append(img);
  }
  if (presence) node.append(el("span", { class: `presence presence-${presence}` }));
  return node;
}

/* ---------- Modal ---------- */
let modalCount = 0;
export function openModal({ title, body, footer, wide = false, onClose }) {
  const prevFocus = document.activeElement;
  const backdrop = el("div", { class: "modal-backdrop" });
  const close = () => {
    backdrop.classList.remove("in");
    document.removeEventListener("keydown", onKey, true);
    setTimeout(() => backdrop.remove(), 180);
    if (--modalCount <= 0) document.body.classList.remove("modal-open");
    prevFocus?.focus?.();
    onClose?.();
  };
  const onKey = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); close(); }
    if (e.key === "Tab") {
      const f = [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((n) => !n.disabled);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  const modal = el("div", { class: `modal ${wide ? "modal-wide" : ""}`, role: "dialog", "aria-modal": "true", "aria-label": title },
    el("header", { class: "modal-head" },
      el("h2", {}, title),
      el("button", { class: "icon-btn", "aria-label": "Close", html: icon("x", 18), onclick: close })),
    el("div", { class: "modal-body" }, body),
    footer ? el("footer", { class: "modal-foot" }, footer) : null,
  );
  backdrop.append(modal);
  backdrop.addEventListener("mousedown", (e) => { if (e.target === backdrop) close(); });
  document.body.append(backdrop);
  document.body.classList.add("modal-open");
  modalCount++;
  document.addEventListener("keydown", onKey, true);
  requestAnimationFrame(() => {
    backdrop.classList.add("in");
    (modal.querySelector("[autofocus]") || modal.querySelector("input, button.btn"))?.focus();
  });
  return { close, modal };
}

export function confirmDialog({ title = "Are you sure?", message = "", confirmText = "Confirm", danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    const ctrl = openModal({
      title,
      body: el("p", { class: "muted" }, message),
      footer: [
        el("button", { class: "btn btn-ghost", onclick: () => { done(false); ctrl.close(); } }, "Cancel"),
        el("button", { class: `btn ${danger ? "btn-danger" : "btn-primary"}`, autofocus: true, onclick: () => { done(true); ctrl.close(); } }, confirmText),
      ],
      onClose: () => done(false),
    });
  });
}

/* ---------- Popover (emoji picker, reaction bar, context menus) ---------- */
let popover = null;
<<<<<<< HEAD
export function closePopover({ instant = false } = {}) {
  if (!popover) return;
  const p = popover;
  popover = null;
  document.removeEventListener("mousedown", p.outside, true);
  document.removeEventListener("keydown", p.key, true);
  window.removeEventListener("resize", p.onResize);
  p.onClose?.();
  if (instant) p.node.remove();
  else { p.node.classList.remove("in"); p.node.classList.add("out"); setTimeout(() => p.node.remove(), 140); }   // fade out instead of vanishing
=======
export function closePopover() {
  if (!popover) return;
  popover.node.remove();
  document.removeEventListener("mousedown", popover.outside, true);
  document.removeEventListener("keydown", popover.key, true);
  window.removeEventListener("resize", popover.onResize);
  popover.onClose?.();
  popover = null;
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
}

/** Context menu: items = [{ label, icon, danger, onClick }] (falsy entries are skipped). */
export function showMenu(anchor, items, opts = {}) {
  const menu = el("div", { class: "menu", role: "menu" },
    items.filter(Boolean).map((it) => el("button", {
      class: `menu-item${it.danger ? " danger" : ""}`, type: "button", role: "menuitem",
      onclick: () => { closePopover(); it.onClick?.(); },
      html: `${it.icon ? icon(it.icon, 17) : ""}<span>${it.label}</span>`,
    })));
  return showPopover(anchor, menu, { placement: "bottom", align: "end", ...opts });
}

export function showPopover(anchor, content, { placement = "top", onClose, align = "center", sheet = false } = {}) {
<<<<<<< HEAD
  closePopover({ instant: true });
  document.querySelectorAll(".popover.out").forEach((n) => n.remove());   // a still-fading menu must not overlap the new one
=======
  closePopover();
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  const node = el("div", { class: `popover${sheet ? " sheet" : ""}`, role: "dialog" }, content);
  document.body.append(node);
  const place = () => {
    const r = anchor.getBoundingClientRect();
    const pw = node.offsetWidth, ph = node.offsetHeight;
    const m = 8;
    let left = align === "end" ? r.right - pw : align === "start" ? r.left : r.left + r.width / 2 - pw / 2;
    left = Math.max(m, Math.min(left, window.innerWidth - pw - m));
    let top = placement === "top" ? r.top - ph - m : r.bottom + m;
    if (top < m) top = r.bottom + m;
    if (top + ph > window.innerHeight - m) top = Math.max(m, r.top - ph - m);
    node.style.left = `${left}px`;
    node.style.top = `${top}px`;
  };
  place();
  requestAnimationFrame(() => { place(); node.classList.add("in"); });
  const outside = (e) => { if (!node.contains(e.target) && !anchor.contains(e.target)) closePopover(); };
  const key = (e) => { if (e.key === "Escape") closePopover(); };
  document.addEventListener("mousedown", outside, true);
  document.addEventListener("keydown", key, true);
  // Ignore height-only resizes (the mobile keyboard opening must not dismiss a picker).
  const startW = window.innerWidth;
  const onResize = () => { if (window.innerWidth !== startW) closePopover(); };
  window.addEventListener("resize", onResize);
  popover = { node, outside, key, onClose, onResize };
  return node;
}

/* ---------- Lightbox ---------- */
export function openLightbox(src) {
  const img = el("img", { src, alt: "Full size image", class: "lightbox-img" });
  const ctrl = openModal({ title: "Image", body: img, wide: true });
  ctrl.modal.classList.add("lightbox");
}
