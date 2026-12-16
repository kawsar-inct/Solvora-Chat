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

<<<<<<< HEAD
## v5 — fixes
- **Stories/notes now reach other people**: audience = people you added + people who added you (turn the second off in Settings → Privacy); active stories are topped up automatically when contacts change; replying to a DM adds the person as a contact. Needs the updated `firestore.rules` (new `added_by` collection).
- **Notes can be deleted** (Stories tab → Delete, or the Note composer); a new note replaces the old one.
- Row "⋯" buttons are visible on touch screens; clearer error when rules are out of date.
- Smoother UI: only new messages animate, unchanged lists aren't rebuilt, chats cross-fade, menus fade out, lighter blur/transitions.

## v4 — everything that fits the free (Spark) plan
Polls, location sharing (map link), starred messages, shared-media gallery, chat export, mute for 1 h / 8 h / 1 week / always, private abuse reports (stored in the `reports` collection — review them in the Firebase console), profile links (`?add=username`), "Download my data", speech-to-text dictation, install prompt and unread badge on the app icon.
Free-plan savers: presence pings every 2.5 min (was 45 s) and the first message load is 30 instead of 50, so the 50K reads / 20K writes per day last longer.
**Not possible on Spark (needs Blaze):** push notifications while the app is closed, scheduled messages, link previews, phone/SMS sign-in, real file storage. Voice/video calls need a relay server for some networks and are not included.

=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
## v3 — contacts, groups, communities, stories, voice
- **People are hidden until you add them.** Profiles can no longer be listed; add someone by exact **username, email or phone number** (＋ → Add contact). Your chat list shows only your contacts and people who already messaged you. Everyone starts with an empty list after upgrading (existing DM partners still appear).
- **@mentions** with username autocomplete, **forwarding**, **pinned messages** (DMs & groups), **voice notes** (≤90 s), **who reacted** (right-click a reaction or use the toolbar), **archive** chats and **ignore** groups.
- **Groups** with custom name, description and photo; admins/roles, add/remove members, announcement-only groups. **Communities** bundle groups (auto-creates Announcements + General).
- **Stories & notes** (24 h) shown only to the contacts you had when you posted. **Rich profiles**: about, joined date, groups in common.
- **8 themes** (Light, Dark, Midnight, Dusk, Forest, Ocean, Sand, Rose) + System.
- Deploy `firestore.rules` and hosting headers again (`firebase.json` now allows the microphone for voice notes).
- Privacy notes: email lookup works for verified Google emails; phone lookup is opt-in and first-come (numbers aren't verified). Global Chat remains public.

## New in v2 — setup notes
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
