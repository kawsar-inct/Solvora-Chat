import { $, firebaseErrorMessage } from "./utils.js";
import { state, on, emit } from "./state.js";
import { savePrefs, applyAppearance, resolvedTheme } from "./store.js";
import { GLOBAL_ROOM, APP_NAME } from "./config.js";
import { icon, GOOGLE_LOGO } from "./icons.js";
import { toast, closePopover } from "./ui.js";
import { watchAuth, signInWithGoogle, ensureProfile, startPresence, stopPresence, logOut } from "./auth.js";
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
const setSidebar = (open) => {
  appEl.classList.toggle("sidebar-open", open);
  $("#scrim").classList.toggle("show", open);
};
const closeSidebar = () => setSidebar(false);

function setupThemeButton() {
  const btn = $("#btn-theme");
  const paint = () => { btn.innerHTML = icon(resolvedTheme() === "dark" ? "sun" : "moon", 18); btn.title = resolvedTheme() === "dark" ? "Switch to light theme" : "Switch to dark theme"; };
  btn.addEventListener("click", () => { savePrefs({ theme: resolvedTheme() === "dark" ? "light" : "dark" }); paint(); });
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
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && state.user) {
      e.preventDefault();
      setSidebar(true);
      $("#sidebar-search").focus();
      $("#sidebar-search").select();
    }
  });
}

function setupNotifications() {
  const nameOf = (id, fallback) => state.users.get(id)?.userName || fallback || "New message";

  // message arrived in the open chat
  on("incoming-active", (m) => {
    if (document.visibilityState === "visible" && document.hasFocus()) return;
    playSound();
    showNotification({
      title: nameOf(m.userId, m.userName),
      body: m.deleted ? "" : m.text || (m.image ? "📷 Photo" : ""),
      tag: state.active.roomId,
    });
  });

  // message arrived in a different conversation
  on("incoming", ({ roomId, userId, userName, text }) => {
    if (roomId === state.active.roomId) return;
    playSound();
    const isGlobal = roomId === GLOBAL_ROOM;
    const sender = nameOf(userId, userName);
    showNotification({
      title: isGlobal ? `${sender} · Global Chat` : sender,
      body: text,
      tag: roomId,
      onClick: () => (isGlobal ? openChat({ type: "global" }) : openChat({ type: "dm", partnerId: userId })),
    });
    if (document.visibilityState === "visible") toast(`${isGlobal ? `${sender} in Global Chat` : sender}: ${text}`.slice(0, 120), "info", 3500);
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
  listenUsers();
  startRoomListeners(user.uid);
  openChat({ type: "global" });
  emit("users");
}

function endSession() {
  sessionUid = null;
  stopPresence(); stopUsers(); stopRoomListeners(); teardownChat();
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

  initMessages();
  initComposer();
  initHeader({ onMenu: () => setSidebar(!appEl.classList.contains("sidebar-open")) });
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
