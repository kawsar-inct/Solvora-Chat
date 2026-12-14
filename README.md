# CodeEN Chat

Real-time global + private chat built with vanilla ES modules and Firebase (Auth + Firestore). No build step.

## Features
- Google sign-in, automatic profiles (editable name & status)
- Global chat and private DMs (same Firestore layout as the original app)
- Replies, emoji reactions, edit, delete, copy, image sharing (paste / drag-drop / attach)
- Typing indicators, online presence, unread markers, "seen" ticks in DMs
- Message search, date separators, infinite scroll history, mini-markdown (`**bold**`, `*italic*`, `` `code` ``, links)
- Light / dark / system theme, accent colours, sound + desktop notifications, 24h clock
- Responsive (mobile drawer), offline banner + Firestore offline cache, installable PWA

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
js/    main, config, firebase, state, store, utils, icons, ui, emoji,
       auth, users, rooms, chat, messages, composer, sidebar, header, settings, notifications
tests/ run_ui_tests.py + mock Firebase (headless Chromium smoke tests)
```

## Notes
- Images are compressed client-side and stored in the message document (≤ ~700 KB) so no paid Storage plan is needed. For heavy use, move them to Firebase Storage.
- Presence uses a 45 s Firestore heartbeat; fine for small/medium communities.
- Rules were written carefully but not run in the emulator here — test with `firebase emulators:start` before going live.
- Run UI tests: `pip install playwright && playwright install chromium && python3 tests/run_ui_tests.py`
