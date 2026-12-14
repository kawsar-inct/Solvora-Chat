import { prefs } from "./store.js";
import { APP_NAME } from "./config.js";

let ctx = null;

export function playSound() {
  if (!prefs.sound) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    [880, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(f, t + i * 0.09);
      o.connect(gain);
      o.start(t + i * 0.09);
      o.stop(t + 0.34);
    });
  } catch { /* audio not available */ }
}

export const notificationsSupported = () => "Notification" in window;

export async function enableDesktopNotifications() {
  if (!notificationsSupported()) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

export function showNotification({ title, body, tag, onClick }) {
  if (!prefs.desktopNotifications || !notificationsSupported() || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible" && document.hasFocus()) return;
  try {
    const n = new Notification(title, { body, tag, icon: "assets/icons/icon-192.png", silent: true });
    n.onclick = () => { window.focus(); onClick?.(); n.close(); };
    setTimeout(() => n.close(), 8000);
  } catch { /* some browsers require a service worker */ }
}

const BASE_TITLE = APP_NAME;
export function setUnreadBadge(n) {
  document.title = n > 0 ? `(${n}) ${BASE_TITLE}` : BASE_TITLE;
}
