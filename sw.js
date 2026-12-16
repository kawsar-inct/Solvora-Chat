/* Network-first service worker: always fresh when online, app shell available offline. */
<<<<<<< HEAD
const CACHE = "codeen-shell-v4";
=======
const CACHE = "codeen-shell-v3";
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
const SHELL = [
  "./", "index.html", "manifest.json", "favicon.ico",
  "css/base.css", "css/layout.css", "css/messages.css", "css/features.css", "css/themes.css",
  "js/main.js", "js/config.js", "js/firebase.js", "js/state.js", "js/store.js", "js/utils.js", "js/icons.js",
  "js/ui.js", "js/emoji.js", "js/auth.js", "js/users.js", "js/rooms.js", "js/chat.js", "js/messages.js",
  "js/composer.js", "js/sidebar.js", "js/header.js", "js/settings.js", "js/notifications.js",
<<<<<<< HEAD
  "js/stickers.js", "js/gif.js", "js/picker.js", "js/blocks.js", "js/profile.js", "js/avatar-crop.js", "js/userstate.js", "js/contacts.js", "js/contacts-ui.js", "js/groups.js", "js/group-ui.js", "js/communities.js", "js/community-ui.js", "js/stories.js", "js/story-ui.js", "js/mentions.js", "js/voice.js", "js/message-tools.js", "js/chat-tools.js", "js/pwa.js",
=======
  "js/stickers.js", "js/gif.js", "js/picker.js", "js/blocks.js", "js/profile.js", "js/avatar-crop.js", "js/userstate.js", "js/contacts.js", "js/contacts-ui.js", "js/groups.js", "js/group-ui.js", "js/communities.js", "js/community-ui.js", "js/stories.js", "js/story-ui.js", "js/mentions.js", "js/voice.js", "js/message-tools.js",
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // never touch Firebase / Google traffic
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error()))),
  );
});
