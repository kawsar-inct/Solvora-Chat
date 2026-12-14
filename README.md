# CodeEN Chat

Real-time global + private chat built with vanilla ES modules and Firebase (Auth + Firestore). No build step.

## Features
- Google sign-in, automatic profiles (editable name & status)
- Global chat and private DMs (same Firestore layout as the original app)
- Replies, emoji reactions, edit, delete, copy, image sharing (paste / drag-drop / attach)
- Typing indicators, online presence, unread markers, "seen" ticks in DMs
- Message search, date separators, infinite scroll history, mini-markdown (`**bold**`, `*italic*`, `` `code` ``, links)
- **Stickers** (48 built-in, animated, ~10 bytes each in Firestore) and **GIFs** (GIPHY search/trending, or paste a GIPHY/Tenor link) in one Emoji / Stickers / GIF picker
- **Profile**: unique custom `@username`, custom photo (crop + zoom), optional phone number (private by default; opt-in to show)
- **Block contacts** — enforced by Firestore rules, not just hidden in the UI
- **Settings** (6 tabs): text size, spacing, wallpapers, reduce motion, Enter-to-send, GIF autoplay, large emoji, spell check, mute Global Chat, hide previews, hide online status, read receipts, typing indicator, blocked list, reset
- **Sidebar toggle**: collapse to an icon rail on desktop (Ctrl/⌘+B), swipe-able drawer on phones
- Light / dark / system theme, accent colours, sound + desktop notifications, 24h clock
- Responsive: phone / tablet / desktop, bottom-sheet pickers & dialogs, keyboard-aware layout, offline banner + Firestore offline cache, installable PWA

## New in this version — setup notes
1. **Deploy the updated `firestore.rules`** (`firebase deploy --only firestore:rules`). Usernames, blocking, private phone numbers and sticker/GIF messages all rely on them.
2. **GIF search (optional):** get a free key at <https://developers.giphy.com>, then either put it in `GIPHY_API_KEY` in `js/config.js` (everyone gets it) or let each user paste it in *Settings → Chat*. Without a key, users can still paste GIF links.
3. New Firestore collections (created automatically): `usernames`, `blocks`, `user_private`.
4. Custom photos are stored as ~192 px JPEGs (≈10–25 KB) inside the profile document, same approach as chat images. Fine for small/medium communities; move to Firebase Storage if you grow.

## Run locally
ES modules need HTTP (not `file://`):
```bash
cd codeen-chat
python3 -m http.server 8080      # or: npx serve .
# open http://localhost:8080
```
Add `localhost` under Firebase Console → Authentication → Settings → Authorized domains.

## Deploy (important: security rules)
The Firebase web config is public by design; **Firestore rules are your security**.
```bash
npm i -g firebase-tools && firebase login
firebase deploy --only firestore:rules,hosting
```
Then add your hosting domain to Authorized domains and enable the Google provider.

## Structure
```
index.html  manifest.json  sw.js  firestore.rules  firebase.json
css/   base.css  layout.css  messages.css
js/    main, config, firebase, state, store, utils, icons, ui, emoji, stickers, gif, picker,
       auth, users, blocks, rooms, chat, messages, composer, sidebar, header, settings, profile,
       avatar-crop, notifications
tests/ run_ui_tests.py + mock Firebase (headless Chromium smoke tests)
```

## Notes
- Images are compressed client-side and stored in the message document (≤ ~700 KB) so no paid Storage plan is needed. For heavy use, move them to Firebase Storage.
- Presence uses a 45 s Firestore heartbeat; fine for small/medium communities.
- Rules were written carefully but not run in the emulator here — test with `firebase emulators:start` before going live.
- Run UI tests: `pip install playwright && playwright install chromium && python3 tests/run_ui_tests.py`
