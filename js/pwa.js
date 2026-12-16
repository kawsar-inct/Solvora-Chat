/** Install prompt + unread badge on the installed app icon. */
let deferred = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event("pwa-installable")); });
window.addEventListener("appinstalled", () => { deferred = null; });

export const canInstall = () => !!deferred;
export async function promptInstall() {
  if (!deferred) return false;
  deferred.prompt();
  const { outcome } = await deferred.userChoice.catch(() => ({}));
  deferred = null;
  return outcome === "accepted";
}
export function setBadge(n) {
  try { if (n > 0) navigator.setAppBadge?.(n); else navigator.clearAppBadge?.(); } catch { /* unsupported */ }
}
