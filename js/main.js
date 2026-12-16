import { $, firebaseErrorMessage, previewText } from "./utils.js";
import { state, on, emit } from "./state.js";
import { savePrefs, applyAppearance, themeKind, prefs } from "./store.js";
import { GLOBAL_ROOM, APP_NAME } from "./config.js";
import { icon, GOOGLE_LOGO } from "./icons.js";
import { toast, closePopover } from "./ui.js";
import { watchAuth, signInWithGoogle, ensureProfile, startPresence, stopPresence, logOut, loadPrivate } from "./auth.js";
import { listenBlocks, stopBlocks, isBlocked } from "./blocks.js";
<<<<<<< HEAD
import { listenUserState, stopUserState, isIgnored, isMuted } from "./userstate.js";
import { setBadge } from "./pwa.js";
import { openAddContact } from "./contacts-ui.js";
=======
import { listenUserState, stopUserState, isIgnored } from "./userstate.js";
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
import { startGroupListeners, stopGroupListeners } from "./groups.js";
import { startCommunityListeners, stopCommunityListeners } from "./communities.js";
import { startStoryListeners, stopStoryListeners, refreshStories } from "./stories.js";
import { syncLookups } from "./contacts.js";
import { listenUsers, stopUsers } from "./users.js";
import { startRoomListeners, stopRoomListeners, markActiveRead, totalUnread } from "./rooms.js";
import { openChat, teardownChat } from "./chat.js";
import { initMessages } from "./messages.js";
import { initComposer } from "./composer.js";
import { initSidebar, renderMeCard } from "./sidebar.js";
import { initHeader } from "./header.js";
import { openSettings } from "./settings.js";
import { playSound, showNotification, setUnreadBadge } from "./notifications.js";

const views = { boot: $("#boot"), login: $("#login-view"), app: $("#app") };
function show(name) {
  Object.entries(views).forEach(([k, v]) => v.classList.toggle("hidden", k !== name));
}

/* ---------- Static UI wiring ---------- */
const appEl = $("#app");
const NARROW = matchMedia("(max-width: 820px)");   // phones & small tablets: sidebar is a drawer
const isNarrow = () => NARROW.matches;

/** Reflect drawer / collapsed-rail state in the DOM (classes, aria, inert). */
function applySidebar() {
  const narrow = isNarrow();
  const drawerOpen = appEl.classList.contains("sidebar-open");
  appEl.classList.toggle("sidebar-collapsed", !narrow && !!prefs.sidebarCollapsed);
  const sb = $("#sidebar");
  sb.inert = narrow && !drawerOpen;                 // keep off-screen drawer out of the tab order
  const expanded = narrow ? drawerOpen : !prefs.sidebarCollapsed;
  $("#btn-menu").setAttribute("aria-expanded", String(expanded));
  const c = $("#btn-collapse");
  c.setAttribute("aria-pressed", String(!expanded));
  const label = prefs.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar";
  c.setAttribute("aria-label", label);
  c.title = `${label} (Ctrl+B)`;
}
const setSidebar = (open) => {
  appEl.classList.toggle("sidebar-open", open);
  $("#scrim").classList.toggle("show", open && isNarrow());
  applySidebar();
};
const closeSidebar = () => setSidebar(false);
/** Hamburger / Ctrl+B: drawer on small screens, icon-rail collapse on large ones. */
function toggleSidebar() {
  if (isNarrow()) setSidebar(!appEl.classList.contains("sidebar-open"));
<<<<<<< HEAD
  else {
    appEl.classList.add("sb-anim"); setTimeout(() => appEl.classList.remove("sb-anim"), 260);
    savePrefs({ sidebarCollapsed: !prefs.sidebarCollapsed }); emit("prefs");
  }
=======
  else { savePrefs({ sidebarCollapsed: !prefs.sidebarCollapsed }); emit("prefs"); }
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
}
function expandSidebarAndSearch() {
  if (isNarrow()) setSidebar(true);
  else if (prefs.sidebarCollapsed) { savePrefs({ sidebarCollapsed: false }); emit("prefs"); }
  setTimeout(() => { const s = $("#sidebar-search"); s.focus(); s.select(); }, 60);
}

function setupSidebarControls() {
  $("#btn-collapse").innerHTML = icon("panel", 18);
  $("#rail-search").innerHTML = icon("search", 18);
  $("#btn-collapse").addEventListener("click", toggleSidebar);
  $("#rail-search").addEventListener("click", expandSidebarAndSearch);
  on("prefs", applySidebar);
  NARROW.addEventListener?.("change", () => { if (!isNarrow()) { appEl.classList.remove("sidebar-open"); $("#scrim").classList.remove("show"); } applySidebar(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isNarrow() && appEl.classList.contains("sidebar-open") && !document.body.classList.contains("modal-open")) closeSidebar();
  });
  applySidebar();
}

/** Swipe in from the left edge to open the drawer, swipe left on it to close. */
function setupGestures() {
  let sx = 0, sy = 0, mode = null;
  document.addEventListener("touchstart", (e) => {
    mode = null;
    if (!isNarrow() || !state.user || document.body.classList.contains("modal-open") || e.touches.length !== 1) return;
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY;
    mode = appEl.classList.contains("sidebar-open") ? "close" : (sx < 28 ? "open" : null);
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!mode) return;
    const t = e.changedTouches[0]; const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (mode === "open" && dx > 0) setSidebar(true);
      if (mode === "close" && dx < 0) setSidebar(false);
    }
    mode = null;
  }, { passive: true });
}

/** Keep the app exactly as tall as the *visible* viewport (mobile keyboards, URL bars). */
function setupViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  const apply = () => {
    root.style.setProperty("--app-h", `${Math.round(vv.height)}px`);
    root.style.setProperty("--app-top", `${Math.round(vv.offsetTop)}px`);
  };
  vv.addEventListener("resize", apply);
  vv.addEventListener("scroll", apply);
  apply();
}

function setupThemeButton() {
  const btn = $("#btn-theme");
  const paint = () => { const d = themeKind() === "dark"; btn.innerHTML = icon(d ? "sun" : "moon", 18); btn.title = d ? "Switch to light theme" : "Switch to dark theme"; };
  btn.addEventListener("click", () => { savePrefs({ theme: themeKind() === "dark" ? "light" : "dark" }); paint(); });
  on("prefs", paint);
  paint();
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", paint);
  return paint;
}

function setupLogin() {
  const btn = $("#google-signin");
  btn.innerHTML = `${GOOGLE_LOGO}<span>Continue with Google</span>`;
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    btn.classList.add("loading");
    try {
      await signInWithGoogle();
    } catch (err) {
      if (!["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(err.code)) {
        toast(`Sign-in failed: ${firebaseErrorMessage(err)}`, "error", 7000);
      }
    } finally {
      btn.disabled = false;
      btn.classList.remove("loading");
    }
  });
}

function setupConnectivity() {
  const banner = $("#offline-banner");
  const update = () => {
    state.online = navigator.onLine;
    banner.classList.toggle("hidden", state.online);
  };
  window.addEventListener("online", () => { update(); toast("Back online", "success", 2000); });
  window.addEventListener("offline", update);
  update();
}

function setupShortcuts() {
  document.addEventListener("keydown", (e) => {
    if (!state.user || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "k") { e.preventDefault(); expandSidebarAndSearch(); }
    else if (k === "b") { e.preventDefault(); toggleSidebar(); }
  });
}

function setupNotifications() {
  const nameOf = (id, fallback) => state.users.get(id)?.userName || fallback || "New message";

  // message arrived in the open chat
  const bodyOf = (text) => (prefs.notifyPreview ? text : "New message");
  on("incoming-active", (m) => {
    if (isBlocked(m.userId)) return;
    if (state.active.type === "global" && prefs.muteGlobal) return;
    if (document.visibilityState === "visible" && document.hasFocus()) return;
    playSound();
    showNotification({
      title: nameOf(m.userId, m.userName),
      body: bodyOf(m.deleted ? "" : previewText(m)),
      tag: state.active.roomId,
    });
  });

  // message arrived in a different conversation
  on("incoming", ({ roomId, userId, userName, text }) => {
    if (roomId === state.active.roomId || isBlocked(userId)) return;
<<<<<<< HEAD
    if (isIgnored(roomId) || isMuted(roomId)) return;
=======
    if (isIgnored(roomId)) return;
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    const grp = state.groups.get(roomId);
    const isGlobal = roomId === GLOBAL_ROOM;
    if (isGlobal && prefs.muteGlobal) return;
    playSound();
    const sender = nameOf(userId, userName);
    text = bodyOf(text);
    showNotification({
      title: isGlobal ? `${sender} · Global Chat` : grp ? `${sender} · ${grp.name}` : sender,
      body: text,
      tag: roomId,
      onClick: () => (isGlobal ? openChat({ type: "global" }) : grp ? openChat({ type: "group", groupId: roomId }) : openChat({ type: "dm", partnerId: userId })),
    });
    const where = isGlobal ? `${sender} in Global Chat` : grp ? `${sender} in ${grp.name}` : sender;
    if (document.visibilityState === "visible") toast(`${where}: ${text}`.slice(0, 120), "info", 3500);
  });

  const sync = () => { markActiveRead(); setUnreadBadge(totalUnread()); };
  ["rooms", "chat-changed"].forEach((e) => on(e, sync));
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("focus", sync);
}

/* ---------- Session lifecycle ---------- */
let sessionUid = null;
let usersErrorShown = false;

async function startSession(user) {
  sessionUid = user.uid;
  try {
    await ensureProfile(user);
  } catch (err) {
    console.error("ensureProfile", err);
    toast(`Couldn't save your profile: ${firebaseErrorMessage(err)}`, "error", 8000);
  }
  if (sessionUid !== user.uid) return; // signed out while loading
  startPresence();
  listenUserState(user.uid);
  listenUsers();
  listenBlocks(user.uid);
  startGroupListeners(user.uid);
  startCommunityListeners(user.uid);
  startStoryListeners(user.uid);
  loadPrivate().then((p) => syncLookups({ email: p.findEmail !== false, phone: !!p.findPhone && !!p.phone }).catch(() => {}));
  startRoomListeners(user.uid);
  openChat({ type: "global" });
  emit("users");
<<<<<<< HEAD
  // Profile link: https://…/?add=username opens "Add contact" with that person
  const want = new URLSearchParams(location.search).get("add");
  if (want) {
    history.replaceState(null, "", location.pathname);
    setTimeout(() => { if (state.user) openAddContact({ prefill: `@${want.replace(/^@/, "")}` }); }, 900);
  }
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
}

function endSession() {
  sessionUid = null;
  stopPresence(); stopUsers(); stopRoomListeners(); stopBlocks(); stopUserState(); stopGroupListeners(); stopCommunityListeners(); stopStoryListeners(); teardownChat();
  state.privateProfile = null;
  closePopover();
  state.users = new Map(); state.profile = null;
  state.active = { type: "global", roomId: GLOBAL_ROOM, partnerId: null };
  setSidebar(false);
  setUnreadBadge(0);
  usersErrorShown = false;
}

on("error", ({ scope, err }) => {
  if (usersErrorShown) return;
  usersErrorShown = true;
  const denied = err?.code === "permission-denied";
  toast(denied
    ? "Firestore denied access. Deploy firestore.rules from this project (see README) and make sure you're signed in."
    : `Couldn't load ${scope}: ${firebaseErrorMessage(err)}`, "error", 10000);
});

/* ---------- Boot ---------- */
function boot() {
  applyAppearance();
  document.title = APP_NAME;
  setupThemeButton();
  setupLogin();
  setupConnectivity();
  setupShortcuts();
  setupNotifications();
  setupSidebarControls();
  setInterval(() => { if (state.user) refreshStories(); }, 60_000);
<<<<<<< HEAD
  ["rooms", "groups", "blocks", "userstate"].forEach((e) => on(e, () => { if (state.user) setBadge(totalUnread()); }));
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
  setupGestures();
  setupViewport();

  initMessages();
  initComposer();
  initHeader({ onMenu: toggleSidebar });
  initSidebar({ onNavigate: closeSidebar });
  renderMeCard({
    onSettings: openSettings,
    onLogout: async () => { try { await logOut(); } catch (e) { toast(firebaseErrorMessage(e), "error"); } },
  });
  $("#scrim").addEventListener("click", closeSidebar);
  document.querySelectorAll(".brand-mark").forEach((n) => { n.innerHTML = icon("chat", 20); });
  $("#sb-search-icon").innerHTML = icon("search", 16);

  watchAuth((user) => {
    state.user = user;
    if (user) { show("app"); startSession(user); }
    else { endSession(); show("login"); }
  });

  // Offline-capable shell (only on https / localhost)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("SW registration failed", e));
  }
}

boot();
