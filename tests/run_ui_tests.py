"""Headless smoke/UI test against a mocked Firebase backend.
Run:  python3 tests/run_ui_tests.py   (serves the project on :8765)"""
import http.server, socketserver, threading, os, sys, json, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(os.environ.get("SHOTS", "/tmp/shots")); OUT.mkdir(exist_ok=True, parents=True)
PORT = int(os.environ.get("PORT", "0")) or 0

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(("127.0.0.1", PORT), H); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

SEED = """
window.__mockUsers = {
  me: { uid: 'u_me', displayName: 'Maya Rahman', email: 'maya@example.com', photoURL: '' },
};
window.__seedFn = (inject) => {
  const B = 'artifacts/codeen-chat/public/data';
  const now = Date.now(), min = 60000;
  const prof = (id, name, state, ago, status='') => inject(`${B}/user_profiles/${id}`, { userName: name, userPhoto: '', status, state, lastSeen: { __ts: now - ago } });
  prof('u_alex', 'Alex Chen', 'online', 5000, 'Shipping v2 🚀');
  prof('u_sara', 'Sara Lopez', 'offline', 3*60*min);
  prof('u_dev',  'Dev Patel', 'online', 20000);
  inject(`${B}/user_profiles/u_alex`, { userName: 'Alex Chen', username: 'alex', userPhoto: '', status: 'Shipping v2 🚀', state: 'online', lastSeen: { __ts: now - 5000 }, phone: '+15551234567' });
  inject(`${B}/usernames/alex`, { uid: 'u_alex' });
  inject(`${B}/user_state/u_me`, { contacts: ['u_alex', 'u_dev', 'u_sara'] });
  inject(`${B}/user_profiles/u_zed`, { userName: 'Zed Walker', username: 'zed', about: 'Climber. Coffee. Code.', userPhoto: '', status: 'Out of office', state: 'offline', lastSeen: { __ts: now - 90*min }, createdAt: { __ts: now - 40*24*60*min } });
  inject(`${B}/usernames/zed`, { uid: 'u_zed' });
  inject(`${B}/lookup/e:zed@example.com`, { uid: 'u_zed' });
  inject(`${B}/lookup/p:15557654321`, { uid: 'u_zed' });
  const g = (id, uid, name, text, ago, extra={}) => inject(`${B}/global_messages/${id}`, { text, userId: uid, userName: name, userPhoto: '', timestamp: { __ts: now - ago }, ...extra });
  g('g01','u_alex','Alex Chen','Morning everyone! ☀️', 26*60*min);
  g('g02','u_sara','Sara Lopez','Hey Alex 👋', 25*60*min);
  g('g03','u_alex','Alex Chen','Anyone up for a game tonight? 🎮', 40*min);
  g('g04','u_alex','Alex Chen','I will host. Check **https://example.com/room** for details, use `code123` to join.', 39*min, { reactions: { '🔥': ['u_dev','u_sara'] } });
  g('g05','u_dev','Dev Patel','I\\'m in!', 30*min, { replyTo: { id:'g03', userId:'u_alex', userName:'Alex Chen', text:'Anyone up for a game tonight? 🎮', hasImage:false } });
  g('g06','u_me','Maya Rahman','Count me in too 🙌', 20*min, { reactions: { '👍': ['u_alex'] } });
  g('g07','u_sara','Sara Lopez','😂', 10*min);
  inject(`${B}/private_chats/u_alex_u_me`, { participants: ['u_alex','u_me'], lastMessage: 'See you at 8?', lastMessageAt: { __ts: now - 4*min }, lastSenderId: 'u_alex', reads: { u_me: { __ts: now - 60*min } } });
  inject(`${B}/private_chats/u_alex_u_me/messages/d01`, { text: 'Hey Maya, did you see the build?', userId: 'u_alex', userName: 'Alex Chen', userPhoto:'', timestamp: { __ts: now - 8*min } });
  inject(`${B}/private_chats/u_alex_u_me/messages/d02`, { text: 'Yes, looks great!', userId: 'u_me', userName: 'Maya Rahman', userPhoto:'', timestamp: { __ts: now - 6*min } });
  inject(`${B}/private_chats/u_alex_u_me/messages/d03`, { text: 'See you at 8?', userId: 'u_alex', userName: 'Alex Chen', userPhoto:'', timestamp: { __ts: now - 4*min } });
};
"""

import base64
GIF = base64.b64decode("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")
errors = []
def route(p):
    def h(route):
        u = route.request.url
        if "gstatic.com/firebasejs" in u:
            name = u.split("/")[-1]
            route.fulfill(status=200, content_type="application/javascript", body=(ROOT/"tests/mock"/name).read_text())
        elif "api.giphy.com" in u:
            items = [{"id": f"g{i}", "title": f"gif {i}", "images": {
                "downsized": {"url": f"https://media1.giphy.com/media/g{i}/giphy.gif?cid=x", "width": "240", "height": "180"},
                "fixed_width_small": {"url": f"https://media1.giphy.com/media/g{i}/100w.gif", "width": "100", "height": "75"}}} for i in range(6)]
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"data": items, "pagination": {"total_count": 6}}))
        elif "giphy.com/media" in u:
            route.fulfill(status=200, content_type="image/gif", body=GIF)
        elif "fonts.googleapis.com" in u: route.fulfill(status=200, content_type="text/css", body="")
        elif "fonts.gstatic.com" in u: route.abort()
        else: route.continue_()
    p.route("**/*", h)

def check(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond: errors.append(msg)

with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
    ctx = b.new_context(viewport={"width": 1366, "height": 820}, color_scheme="dark", permissions=["microphone"])
    ctx.add_init_script(SEED)
    page = ctx.new_page()
    logs = []
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error",) else None)
    page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
    route(page)
    page.goto(f"http://127.0.0.1:{PORT}/index.html")
    page.wait_for_selector("#login-view:not(.hidden)")
    page.screenshot(path=str(OUT/"01-login-dark.png"))
    check(page.locator("#google-signin").is_visible(), "login button visible")

    page.click("#google-signin")
    page.wait_for_selector("#app:not(.hidden)")
    page.wait_for_selector(".msg", timeout=5000)
    page.wait_for_timeout(600)
    page.screenshot(path=str(OUT/"02-app-global-dark.png"))
    check(page.locator(".msg").count() == 7, f"7 global messages rendered (got {page.locator('.msg').count()})")
    check(page.locator(".room").count() == 4, f"sidebar rows: global + 3 users (got {page.locator('.room').count()})")
    check(page.locator(".msg.own").count() == 1, "own message aligned right")
    check(page.locator(".msg.jumbo").count() == 1, "emoji-only message jumbo")
    check(page.locator(".reply-quote").count() == 1, "reply quote rendered")
    check(page.locator(".msg-text a").count() == 1, "link auto-detected")
    check(page.locator(".msg-text strong a").count() == 1, "bold wraps link, no leaked asterisks")
    check(page.locator(".msg-text strong a").count() == 1 or page.locator(".msg-text a", has_text="**").count() == 0, "bold wraps link without leaking asterisks")
    check(page.locator(".day-sep").count() >= 2, "date separators rendered")
    check("Public room" in page.inner_text("#chat-sub"), "global header says public room: " + page.inner_text("#chat-sub"))

    # send message
    page.fill("#message-input", "Hello from **tests** <b>x</b>")
    page.keyboard.press("Enter")
    page.wait_for_timeout(300)
    check(page.locator(".msg.own").count() == 2, "sent message appears")
    check(page.locator(".msg.own strong").count() == 1, "bold formatted")
    check(page.locator(".msg.own b").count() == 0, "HTML escaped (no XSS)")
    check(page.input_value("#message-input") == "", "composer cleared")

    # react via hover toolbar
    last_other = page.locator(".msg.other").first
    last_other.hover()
    page.locator(".msg.other").first.locator('[data-act="react"]').click()
    page.wait_for_selector(".reaction-bar")
    page.screenshot(path=str(OUT/"03-react-popover.png"))
    page.locator(".react-opt").first.click()
    page.wait_for_timeout(300)
    check(page.locator(".reaction.mine").count() >= 1, "reaction toggled on")

    # reply
    page.locator(".msg.other").nth(1).hover()
    page.locator(".msg.other").nth(1).locator('[data-act="reply"]').click()
    check(page.locator("#context-bar:not(.hidden)").count() == 1, "reply bar shown")
    page.fill("#message-input", "replying!")
    page.keyboard.press("Enter")
    page.wait_for_timeout(300)
    check(page.locator(".reply-quote").count() == 2, "reply sent with quote")

    # edit via ArrowUp
    page.click("#message-input")
    page.keyboard.press("ArrowUp")
    check(page.input_value("#message-input") == "replying!", "ArrowUp edits last own message")
    page.fill("#message-input", "replying! (edited)")
    page.keyboard.press("Enter")
    page.wait_for_timeout(300)
    check(page.locator(".edited").count() == 1, "edited label shown")

    # delete
    own = page.locator(".msg.own").last
    own.hover(); own.locator('[data-act="delete"]').click()
    page.wait_for_selector(".modal")
    page.screenshot(path=str(OUT/"04-confirm-delete.png"))
    page.click(".modal .btn-danger")
    page.wait_for_timeout(300)
    check(page.locator(".bubble.deleted").count() == 1, "message soft-deleted")

    # emoji picker
    page.click("#emoji-btn")
    page.wait_for_selector(".emoji-picker")
    page.screenshot(path=str(OUT/"05-emoji.png"))
    page.locator(".emoji-btn").first.click()
    check(page.input_value("#message-input") != "", "emoji inserted")
    page.keyboard.press("Escape"); page.fill("#message-input", "")

    # search
    page.click("#btn-search")
    page.fill("#search-input", "game")
    page.wait_for_timeout(300)
    check(page.locator(".msg").count() == 1 and page.locator("mark").count() >= 1, "search filters + highlights")
    page.screenshot(path=str(OUT/"06-search.png"))
    page.click("#search-close")
    page.wait_for_timeout(200)

    # DM
    check(page.locator(".room.unread").count() >= 1, "unread indicator on Alex DM")
    page.locator('.room[data-uid="u_alex"]').click()
    page.wait_for_selector(".msg")
    page.wait_for_timeout(500)
    check(page.locator(".msg").count() == 3, f"DM messages (got {page.locator('.msg').count()})")
    check(page.locator(".msg-author").count() == 0, "no author names in DMs")
    page.screenshot(path=str(OUT/"07-dm.png"))
    page.wait_for_timeout(300)
    check(page.locator('.room[data-uid="u_alex"].unread').count() == 0, "DM marked read after opening")

    # incoming message in other room -> unread + toast
    page.evaluate("""() => window.__inject('artifacts/codeen-chat/public/data/global_messages/zz1', {text:'New global ping', userId:'u_dev', userName:'Dev Patel', userPhoto:'', timestamp:{__sst:true}})""")
    page.wait_for_timeout(500)
    check(page.locator(".room.unread").count() == 1, "global unread dot after incoming")
    check(page.locator(".toast").count() >= 1, "toast for incoming message elsewhere")

    # settings
    page.click('#me-card [aria-label="Settings"]')
    page.wait_for_selector(".settings-nav")
    page.screenshot(path=str(OUT/"08-settings.png"))
    page.locator(".settings-tab", has_text="Appearance").click()
    page.locator('.theme-tile[data-theme="light"]').click()
    check(page.evaluate("document.documentElement.dataset.theme") == "light", "theme switches to light")
    page.locator(".swatch").nth(2).click()
    page.keyboard.press("Escape")
    page.wait_for_timeout(250)
    page.locator(".room").first.click()
    page.wait_for_timeout(600)
    page.screenshot(path=str(OUT/"09-light-violet.png"))

    # sign out
    page.click('#me-card [aria-label="Sign out"]')
    page.wait_for_selector("#login-view:not(.hidden)")
    check(True, "sign out returns to login")

    # ================= NEW FEATURES =================
    B = "artifacts/codeen-chat/public/data"
    def doc(path):
        return page.evaluate("(p) => { const e = window.__fs.docs.get(p); return e ? e.data : null }", path)

    page.click("#google-signin"); page.wait_for_selector("#app:not(.hidden)"); page.wait_for_selector(".msg"); page.wait_for_timeout(500)

    # --- sidebar toggle (desktop rail) ---
    w0 = page.evaluate("document.querySelector('#sidebar').getBoundingClientRect().width")
    page.click("#btn-menu"); page.wait_for_timeout(500)
    w1 = page.evaluate("document.querySelector('#sidebar').getBoundingClientRect().width")
    check(page.locator(".app.sidebar-collapsed").count() == 1 and w1 < 100 < w0, f"sidebar collapses to rail ({w0:.0f}px -> {w1:.0f}px)")
    check(page.locator(".room-main").first.is_hidden(), "rail hides text labels")
    page.screenshot(path=str(OUT/"20-rail.png"))
    page.keyboard.press("Control+b"); page.wait_for_timeout(500)
    check(page.locator(".app.sidebar-collapsed").count() == 0, "Ctrl+B expands the sidebar again")

    # --- stickers ---
    page.click("#emoji-btn"); page.wait_for_selector(".media-picker")
    page.locator(".mp-tab", has_text="Stickers").click()
    page.wait_for_selector(".sticker-btn")
    page.screenshot(path=str(OUT/"21-stickers.png"))
    page.locator(".sticker-btn").first.click(); page.wait_for_timeout(400)
    check(page.locator(".msg.sticker-msg .sticker").count() == 1, "sticker message rendered")
    sent = page.evaluate("[...window.__fs.docs.values()].map(e => e.data).filter(d => d.sticker)")
    check(len(sent) == 1 and sent[0]["sticker"] == "faces:laugh" and sent[0]["text"] == "", f"sticker stored as tiny id: {sent[0]['sticker'] if sent else None}")
    check(page.locator(".popover").count() == 0, "picker closes after sending a sticker")

    # --- GIF: link paste (no API key) ---
    page.click("#emoji-btn"); page.locator(".mp-tab", has_text="GIF").click()
    page.wait_for_selector(".gif-setup")
    page.screenshot(path=str(OUT/"22-gif-setup.png"))
    page.fill(".gif-setup input[type=url]", "https://evil.example.com/x.gif"); page.click(".gif-setup .btn-primary")
    page.wait_for_selector(".toast-error"); check(page.locator(".msg.gif-msg").count() == 0, "non-GIPHY/Tenor link rejected")
    page.fill(".gif-setup input[type=url]", "https://giphy.com/gifs/funny-cat-AbC12345xyz"); page.click(".gif-setup .btn-primary")
    page.wait_for_selector(".msg.gif-msg"); page.wait_for_timeout(300)
    g = page.evaluate("[...window.__fs.docs.values()].map(e => e.data).filter(d => d.gif)")
    check(len(g) == 1 and g[0]["gif"]["url"] == "https://media.giphy.com/media/AbC12345xyz/giphy.gif", "giphy page link normalised to media URL")

    # --- GIF: search with API key ---
    page.evaluate("localStorage.setItem('codeen:prefs', JSON.stringify({...JSON.parse(localStorage.getItem('codeen:prefs')||'{}'), giphyKey:'testkey'}))")
    page.reload(); page.wait_for_selector("#login-view:not(.hidden)"); page.click("#google-signin")
    page.wait_for_selector(".msg"); page.wait_for_timeout(500)   # mock backend re-seeds on reload
    page.click("#emoji-btn"); page.wait_for_selector(".media-picker"); page.locator(".mp-tab", has_text="GIF").click()
    page.wait_for_selector(".gif-tile")
    check(page.locator(".gif-tile").count() == 6, "trending GIFs listed when a key is set")
    page.screenshot(path=str(OUT/"23-gif-search.png"))
    page.locator(".gif-tile").nth(2).click(); page.wait_for_timeout(400)
    check(page.locator(".msg.gif-msg").count() == 1, "GIF from search sent")

    # --- profile card + block ---
    page.locator('.room[data-uid="u_alex"]').click(); page.wait_for_selector(".msg"); page.wait_for_timeout(400)
    check("@alex" in page.inner_text("#chat-sub"), "DM header shows @username: " + page.inner_text("#chat-sub"))
    page.click("#chat-info"); page.wait_for_selector(".profile-card")
    txt = page.inner_text(".profile-card")
    check("@alex" in txt and "+15551234567" in txt, "contact card shows username and shared phone")
    page.screenshot(path=str(OUT/"24-profile-card.png"))
    page.click('[data-act="toggle-block"]'); page.wait_for_selector(".modal .btn-danger"); page.click(".modal .btn-danger"); page.wait_for_timeout(500)
    check(doc(f"{B}/blocks/u_me__u_alex") is not None, "block doc written")
    check(page.locator("#block-bar:not(.hidden)").count() == 1 and page.locator(".composer-row").is_hidden(), "composer replaced by block bar")
    check(page.locator('.room[data-uid="u_alex"]').count() == 0, "blocked contact hidden from sidebar")
    page.screenshot(path=str(OUT/"25-blocked.png"))
    page.locator('.room[data-room="global"]').click(); page.wait_for_timeout(500)
    check(page.locator(".blocked-msg").count() >= 1, "blocked user's global messages collapsed")
    page.locator(".blocked-msg").first.click(); page.wait_for_timeout(300)
    check(page.locator(".blocked-msg").count() == 0 or page.locator(".msg-author", has_text="Alex").count() >= 1, "blocked messages can be revealed")

    # --- settings: tabs, username, phone, photo, blocked list ---
    page.click('#me-card [aria-label="Settings"]'); page.wait_for_selector(".settings-nav")
    check(page.locator(".settings-tab").count() == 6, "settings has 6 tabs")
    page.fill("#set-username", "alex"); page.wait_for_selector(".field-hint.bad"); check("taken" in page.inner_text(".field-hint"), "taken username detected")
    page.fill("#set-username", "ab"); page.wait_for_function("document.querySelector('.field-hint').textContent.includes('3 characters')"); check("3 characters" in page.inner_text(".field-hint"), "too-short username rejected")
    page.fill("#set-username", "Maya_R"); page.wait_for_selector(".field-hint.ok"); check("available" in page.inner_text(".field-hint"), "available username accepted")
    page.fill("#set-phone", "+880 1712-345678")
    page.click("#set-phone-share"); 
    page.click('[data-act="save-profile"]'); page.wait_for_timeout(600)
    check(doc(f"{B}/usernames/maya_r") is not None and doc(f"{B}/user_profiles/u_me")["username"] == "maya_r", "username claimed + saved (lowercased)")
    check(doc(f"{B}/user_private/u_me")["phone"] == "+8801712345678", "phone stored in owner-only doc")
    check(doc(f"{B}/user_profiles/u_me").get("phone") == "+8801712345678", "phone copied to profile only because 'show' was on")
    page.fill("#set-phone", "12"); page.click('[data-act="save-profile"]'); page.wait_for_selector(".toast-error")
    check("valid phone" in page.inner_text(".toast-error"), "invalid phone rejected")
    page.fill("#set-phone", ""); page.click('[data-act="save-profile"]'); page.wait_for_timeout(500)
    check("phone" not in doc(f"{B}/user_profiles/u_me") and doc(f"{B}/user_private/u_me")["phone"] == "", "phone is optional and removable")

    # custom photo via cropper
    import struct, zlib
    def png(w=64, h=48):
        raw = b"".join(b"\x00" + bytes([200, 80, 40]) * w for _ in range(h))
        def ch(t, d): c = struct.pack(">I", len(d)) + t + d; return c + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
        return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")
    pp = OUT/"avatar.png"; pp.write_bytes(png())
    page.set_input_files('.avatar-host ~ input[type=file], .profile-photo input[type=file]', str(pp))
    page.wait_for_selector(".crop-canvas"); page.screenshot(path=str(OUT/"26-cropper.png"))
    page.click('[data-act="crop-save"]'); page.wait_for_timeout(600)
    cp = doc(f"{B}/user_profiles/u_me").get("customPhoto", "")
    check(cp.startswith("data:image/jpeg;base64,") and len(cp) < 38000, f"custom photo saved as small JPEG ({len(cp)} chars)")
    check(page.locator(".avatar-host img").count() == 1 and page.locator("#me-card .avatar img").count() == 1, "new photo shown in settings + sidebar")
    page.screenshot(path=str(OUT/"27-settings-profile.png"))

    for tab, probe in [("Appearance", ".wallpapers"), ("Chat", "text=Enter sends the message"), ("Notifications", "text=Mute Global Chat"), ("Privacy", ".blocked-list"), ("Shortcuts & data", ".shortcuts")]:
        page.locator(".settings-tab", has_text=tab).click(); page.wait_for_timeout(120)
        check(page.locator(probe).count() >= 1, f"settings tab '{tab}' renders")
    # privacy: blocked list + unblock
    page.locator(".settings-tab", has_text="Privacy").click()
    check(page.locator(".blocked-list:not(#contacts-list) .blocked-row").count() == 1 and "Alex" in page.inner_text(".blocked-list:not(#contacts-list) .blocked-row"), "blocked contact listed in Privacy")
    check(page.locator("#contacts-list .blocked-row").count() == 3, "contacts list in Privacy shows 3 contacts")
    page.screenshot(path=str(OUT/"28-settings-privacy.png"))
    page.click('[data-act="unblock"]'); page.wait_for_timeout(400)
    check(doc(f"{B}/blocks/u_me__u_alex") is None, "unblock removes block doc")
    # appearance applies live
    page.locator(".settings-tab", has_text="Appearance").click()
    page.locator('[data-wall="dots"]').click(); page.locator(".segmented button", has_text="Large").click()
    check(page.evaluate("document.documentElement.dataset.wall") == "dots" and page.evaluate("document.documentElement.dataset.font") == "lg", "wallpaper + text size applied live")
    page.locator(".setting-row", has_text="Collapse the left sidebar").click(); page.wait_for_timeout(400)
    check(page.locator(".app.sidebar-collapsed").count() == 1, "settings toggle collapses sidebar")
    page.screenshot(path=str(OUT/"29-settings-appearance.png"))
    page.keyboard.press("Escape"); page.wait_for_timeout(250)
    page.keyboard.press("Control+b"); page.wait_for_timeout(300)
    page.locator('.room[data-uid="u_alex"]').click(); page.wait_for_timeout(400)
    check(page.locator("#block-bar.hidden").count() == 1 and page.locator(".composer-row").is_visible(), "composer restored after unblock")
    # Enter-to-send preference
    page.click('#me-card [aria-label="Settings"]'); page.locator(".settings-tab", has_text="Chat").click()
    page.locator(".setting-row", has_text="Enter sends the message").click(); page.keyboard.press("Escape"); page.wait_for_timeout(250)
    page.fill("#message-input", "needs ctrl"); page.keyboard.press("Enter"); page.wait_for_timeout(250)
    check(page.input_value("#message-input").startswith("needs ctrl"), "Enter no longer sends when disabled")
    page.keyboard.press("Control+Enter"); page.wait_for_timeout(300)
    check(page.input_value("#message-input") == "", "Ctrl+Enter sends instead")

    # ================= V3 FEATURES =================
    NOW = "Date.now()"
    def send_ctrl(text):
        page.fill("#message-input", text); page.keyboard.press("Control+Enter"); page.wait_for_timeout(450)

    # --- people are hidden until added ---
    page.locator('.room[data-room="global"]').click(); page.wait_for_timeout(300)
    names = page.inner_text("#room-list")
    check("Zed Walker" not in names and page.locator('.room[data-room="dm"]').count() == 3, "non-contacts are hidden from the chat list (3 contacts only)")

    # --- add contact by email / phone / username ---
    page.click("#btn-new"); page.locator(".menu-item", has_text="Add contact").click(); page.wait_for_selector("#find-input")
    for q, want in [("nobody_here_x", "No one found"), ("zed@example.com", "Zed Walker"), ("+1 555 765 4321", "Zed Walker"), ("not a thing!", "doesn't look like")]:
        page.fill("#find-input", q); page.click('[data-act="find"]'); page.wait_for_function("() => !document.querySelector('.find-result').textContent.includes('Searching')")
        page.wait_for_timeout(150)
        check(want in page.inner_text(".find-result"), f"lookup '{q}' -> {want}")
    page.fill("#find-input", "@zed"); page.click('[data-act="find"]'); page.wait_for_selector('[data-act="add-and-chat"]')
    page.screenshot(path=str(OUT/"30-add-contact.png"))
    page.click('[data-act="add-and-chat"]'); page.wait_for_timeout(700)
    check("u_zed" in doc(f"{B}/user_state/u_me")["contacts"], "contact saved to owner-only user_state")
    check("Zed Walker" in page.inner_text("#chat-title"), "Add & message opens the DM")
    check(page.locator('.room[data-uid="u_zed"]').count() == 1, "new contact appears in the list")
    page.click("#chat-info"); page.wait_for_selector(".profile-card")
    pc = page.inner_text(".profile-card")
    check("@zed" in pc and "Climber" in pc and "Joined" in pc, "profile shows username, about and joined date")
    page.screenshot(path=str(OUT/"31-profile-rich.png")); page.keyboard.press("Escape"); page.wait_for_timeout(250)

    # --- mentions ---
    page.locator('.room[data-uid="u_alex"]').click(); page.wait_for_timeout(400)
    page.fill("#message-input", "hey @al"); page.wait_for_selector(".mention-opt")
    page.screenshot(path=str(OUT/"32-mention.png"))
    page.keyboard.press("Enter"); page.wait_for_timeout(150)
    check(page.input_value("#message-input") == "hey @alex ", "mention autocomplete inserts @alex")
    page.keyboard.type("look"); page.keyboard.press("Control+Enter"); page.wait_for_timeout(500)
    mm = page.evaluate("[...window.__fs.docs.values()].map(e => e.data).filter(d => d.mentions)")
    check(len(mm) == 1 and mm[0]["mentions"] == {"alex": "u_alex"}, "mentions map stored with the message")
    check(page.locator(".msg .mention").count() == 1, "@alex rendered as a highlighted mention")

    # --- voice note ---
    page.click("#send-btn"); page.wait_for_selector("#rec-bar:not(.hidden)")
    page.wait_for_timeout(1400)
    check(page.locator(".rec-time").inner_text() != "0:00", "recording timer runs")
    page.screenshot(path=str(OUT/"33-recording.png"))
    page.click('[data-act="rec-send"]'); page.wait_for_selector(".voice-player"); page.wait_for_timeout(300)
    va = page.evaluate("[...window.__fs.docs.values()].map(e => e.data).filter(d => d.audio)")
    check(len(va) == 1 and va[0]["audio"]["data"].startswith("data:audio/") and va[0]["audio"]["dur"] > 0.6, f"voice note stored ({len(va[0]['audio']['data'])//1024} KB)")
    page.click(".voice-player .vp-btn"); page.wait_for_timeout(500)
    check(page.locator(".voice-player .vp-btn svg").count() == 1, "voice player toggles")
    page.click(".voice-player .vp-btn")
    page.click("#send-btn"); page.wait_for_selector("#rec-bar:not(.hidden)"); page.click('[data-act="rec-cancel"]'); page.wait_for_timeout(200)
    check(page.locator("#rec-bar.hidden").count() == 1 and page.locator(".voice-player").count() == 1, "recording can be cancelled")

    # --- group create + chat ---
    page.click("#btn-new"); page.locator(".menu-item", has_text="New group").click(); page.wait_for_selector("#grp-name")
    page.fill("#grp-name", "Weekend Hike"); page.fill("#grp-desc", "Trips & plans")
    page.locator('.check-row:has-text("Alex") input').check(); page.locator('.check-row:has-text("Sara") input').check()
    pp = OUT/"group.png"; pp.write_bytes(png())
    page.set_input_files('.profile-photo input[type=file]', str(pp)); page.wait_for_selector(".crop-canvas"); page.click('[data-act="crop-save"]'); page.wait_for_timeout(400)
    page.screenshot(path=str(OUT/"34-new-group.png"))
    page.click('[data-act="create-group"]'); page.wait_for_timeout(900)
    gdocs = page.evaluate("[...window.__fs.docs.entries()].filter(([p]) => /\\/groups\\/[^/]+$/.test(p)).map(([p,e]) => ({p, ...e.data}))")
    check(len(gdocs) == 1 and gdocs[0]["name"] == "Weekend Hike" and sorted(gdocs[0]["members"]) == ["u_alex","u_me","u_sara"] and gdocs[0]["admins"] == ["u_me"] and gdocs[0]["photo"].startswith("data:image/jpeg"), "group created with name, photo, members, creator as admin")
    GID = gdocs[0]["p"].split("/")[-1]
    check("Weekend Hike" in page.inner_text("#chat-title") and "3 members" in page.inner_text("#chat-sub"), "group chat opened")
    send_ctrl("Who's in for Saturday?"); send_ctrl("Meet at 7 am")
    gm = page.evaluate("(g) => [...window.__fs.docs.keys()].filter(p => p.includes('/groups/' + g + '/messages/'))", GID)
    check(len(gm) == 2, "messages written under the group")
    check(page.evaluate(f"window.__fs.docs.get('{B}/groups/{GID}').data.lastMessage") == "Meet at 7 am", "group last-message metadata updated")
    check(page.locator('.room[data-room="group"]').count() == 1, "group listed under Groups")

    # --- pin / forward / reactions in the group ---
    first = page.locator(".msg").first
    first.hover(); first.locator('[data-act="pin"]').click(); page.wait_for_timeout(500)
    check(page.locator("#pin-bar:not(.hidden)").count() == 1 and "Who's in" in page.inner_text("#pin-bar"), "pinned message bar shown")
    page.screenshot(path=str(OUT/"35-group-pin.png"))
    page.click('[data-act="unpin"]'); page.wait_for_timeout(400)
    check(page.locator("#pin-bar.hidden").count() == 1, "unpin removes the bar")
    first.hover(); first.locator('[data-act="react"]').click(); page.locator(".react-opt").first.click(); page.wait_for_timeout(400)
    first.hover(); first.locator('[data-act="who"]').click(); page.wait_for_selector(".react-row")
    check("You" in page.inner_text(".react-row"), "who-reacted dialog lists you")
    page.screenshot(path=str(OUT/"36-who-reacted.png")); page.keyboard.press("Escape"); page.wait_for_timeout(250)
    first.hover(); first.locator('[data-act="forward"]').click(); page.wait_for_selector(".check-row")
    page.locator('.check-row:has-text("Dev Patel") input').check(); page.click('[data-act="forward-send"]'); page.wait_for_timeout(700)
    fw = page.evaluate("[...window.__fs.docs.entries()].filter(([p,e]) => p.includes('/private_chats/') && e.data.forwarded).map(([p,e]) => e.data)")
    check(len(fw) == 1 and fw[0]["forwarded"] is True and "Saturday" in fw[0]["text"], "forwarded copy delivered to Dev's DM")

    # --- group info: rename, admin, ignore, archive ---
    page.click("#chat-info"); page.wait_for_selector(".member-row")
    check(page.locator(".member-row").count() == 3, "group info lists 3 members")
    page.fill("#gi-name", "Weekend Hikers"); page.click('[data-act="save-group"]'); page.wait_for_timeout(500)
    check(page.evaluate(f"window.__fs.docs.get('{B}/groups/{GID}').data.name") == "Weekend Hikers", "admin can rename the group")
    page.screenshot(path=str(OUT/"37-group-info.png"))
    page.locator('.member-row:has-text("Sara") .icon-btn').click(); page.locator(".menu-item", has_text="Make admin").click(); page.wait_for_timeout(400)
    check("u_sara" in page.evaluate(f"window.__fs.docs.get('{B}/groups/{GID}').data.admins"), "member promoted to admin")
    page.click('[data-act="toggle-ignore"]'); page.wait_for_timeout(500)
    check(GID in doc(f"{B}/user_state/u_me")["ignored"], "group ignored")
    page.keyboard.press("Escape"); page.wait_for_timeout(250)
    check(page.locator('.room[data-room="group"]').count() == 0 and "Archived" in page.inner_text("#room-list"), "ignored group moves to 'Archived & ignored'")
    page.click('[data-sb="toggle-archived"]'); page.wait_for_timeout(200)
    check(page.locator('.room[data-room="group"]').count() == 1, "archived/ignored section expands")
    # archive a DM through the row menu
    page.locator('.room[data-uid="u_dev"]').click(); page.wait_for_timeout(300)
    page.locator('.room-wrap:has([data-uid="u_dev"])').hover(); page.locator('.room-wrap:has([data-uid="u_dev"]) .room-more').click()
    page.locator(".menu-item", has_text="Archive").click(); page.wait_for_timeout(500)
    check("u_dev" in " ".join((doc(f"{B}/user_state/u_me")["archived"]).keys()) or len(doc(f"{B}/user_state/u_me")["archived"]) >= 1, "DM archived")
    page.screenshot(path=str(OUT/"38-archived.png"))

    # --- stories + notes ---
    page.evaluate("""() => window.__inject('artifacts/codeen-chat/public/data/stories/s1', { userId:'u_alex', userName:'Alex Chen', kind:'text', text:'Shipping v2 today!', bg:1, at:{__sst:true}, expiresAt: Date.now()+3600000, audience:['u_me','u_alex'], seenBy:[] })""")
    page.locator('.sb-tab[data-tab="stories"]').click(); page.wait_for_timeout(500)
    check("recent updates" in page.inner_text("#room-list").lower() and page.locator(".story-row.unseen").count() == 1, "contact's unseen story listed")
    check(page.locator('.sb-tab.has-dot[data-tab="stories"]').count() == 1, "stories tab shows an unseen dot")
    page.locator(".story-row.unseen").click(); page.wait_for_selector(".story-viewer")
    check("Shipping v2" in page.inner_text(".story-viewer"), "story viewer shows the story")
    page.wait_for_timeout(450); page.screenshot(path=str(OUT/"39-story-viewer.png"))
    page.wait_for_timeout(200); page.click('[data-act="story-close"]'); page.wait_for_timeout(300)
    check("u_me" in page.evaluate(f"window.__fs.docs.get('{B}/stories/s1').data.seenBy"), "viewing marks the story seen")
    page.locator('[data-sb="story-add"]').first.click(); page.wait_for_selector("#story-text")
    page.fill("#story-text", "Hiking this weekend ⛰️"); page.locator(".swatch").nth(2).click(); page.click('[data-act="post-story"]'); page.wait_for_timeout(600)
    st = page.evaluate("[...window.__fs.docs.entries()].filter(([p,e]) => p.includes('/stories/') && e.data.userId === 'u_me').map(([p,e]) => e.data)")
    check(len(st) == 1 and "u_me" in st[0]["audience"] and "u_alex" in st[0]["audience"] and "u_zed" in st[0]["audience"] and st[0]["bg"] == 2 and st[0]["expiresAt"] > 0, "story posted to my contacts (audience) with 24h expiry")
    page.locator('[data-sb="note-add"]').click(); page.wait_for_selector("#story-note"); page.fill("#story-note", "Out for coffee ☕"); page.click('[data-act="post-story"]'); page.wait_for_timeout(500)
    check("Your note" in page.inner_text("#room-list"), "note shown on my story row")
    page.screenshot(path=str(OUT/"40-stories-tab.png"))
    page.locator(".story-row.ringed").first.click(); page.wait_for_selector(".story-viewer")
    check(page.locator('[data-act="story-seen"]').count() == 1, "own story shows viewer count")
    page.click('[data-act="story-delete"]'); page.wait_for_timeout(500)
    check(page.locator(".story-viewer").count() == 0, "deleting my only story closes the viewer")

    # --- communities ---
    page.locator('.sb-tab[data-tab="communities"]').click(); page.wait_for_timeout(300)
    page.click('[data-sb="new-community"]'); page.wait_for_selector("#com-name")
    page.fill("#com-name", "Hiking Club"); page.fill("#com-desc", "All things trails")
    page.locator('.check-row:has-text("Alex") input').check()
    page.click('[data-act="create-community"]'); page.wait_for_selector(".community-group"); page.wait_for_timeout(500)
    cs = page.evaluate("[...window.__fs.docs.entries()].filter(([p]) => /\\/communities\\/[^/]+$/.test(p)).map(([p,e]) => e.data)")
    check(len(cs) == 1 and cs[0]["name"] == "Hiking Club" and len(cs[0]["groupIds"]) == 2 and cs[0]["announceGroupId"], "community created with Announcements + General groups")
    check(page.locator(".community-group").count() == 2 and "Announcements" in page.inner_text(".group-info"), "community page lists its groups")
    page.screenshot(path=str(OUT/"41-community.png"))
    page.locator('.community-group', has_text="Announcements").click(); page.wait_for_timeout(500)
    check("Announcements" in page.inner_text("#chat-title") and page.locator("#block-bar.hidden").count() == 1, "admin can post in the announcements group")
    page.locator('.sb-tab[data-tab="communities"]').click(); page.wait_for_timeout(300)
    check("Hiking Club" in page.inner_text("#room-list"), "community listed in Communities tab")
    page.locator('.sb-tab[data-tab="chats"]').click(); page.wait_for_timeout(200)

    # --- themes ---
    page.click('#me-card [aria-label="Settings"]'); page.locator(".settings-tab", has_text="Appearance").click()
    check(page.locator(".theme-tile").count() == 9, "9 theme options (system + 8)")
    check(page.evaluate("document.querySelector('.settings-pane .pane > .setting-block').getBoundingClientRect().height") < 330, "theme block is compact (no stretched grid)")
    seen_bg = {}
    for th, kind in [("midnight","dark"),("dusk","dark"),("forest","dark"),("ocean","light"),("sand","light"),("rose","light"),("dark","dark"),("light","light")]:
        page.locator(f'.theme-tile[data-theme="{th}"]').click(); page.wait_for_timeout(80)
        got = page.evaluate("[document.documentElement.dataset.theme, document.documentElement.dataset.kind, getComputedStyle(document.body).backgroundColor]")
        seen_bg[th] = got[2]
        check(got[0] == th and got[1] == kind, f"theme {th} applies (kind {kind})")
    check(len(set(seen_bg.values())) == 8, "all 8 themes have distinct backgrounds")
    page.locator('.theme-tile[data-theme="ocean"]').click(); page.wait_for_timeout(120); page.screenshot(path=str(OUT/"42-theme-ocean.png"))
    page.locator('.theme-tile[data-theme="dusk"]').click(); page.wait_for_timeout(120); page.screenshot(path=str(OUT/"43-theme-dusk.png"))
    page.locator(".settings-tab", has_text="Privacy").click()
    check(page.locator("text=Find me by email").count() >= 1 and page.locator("text=Find me by phone number").count() >= 1, "privacy has find-by-email/phone controls")
    page.keyboard.press("Escape"); page.wait_for_timeout(250)

<<<<<<< HEAD
    # ================= V4 FEATURES =================
    page.locator('.room[data-uid="u_alex"]').click(); page.wait_for_timeout(400)

    # --- attach menu: poll ---
    page.click("#attach-btn"); page.wait_for_selector(".menu-item")
    labels = page.inner_text(".menu")
    check("Photo" in labels and "Poll" in labels and "Location" in labels, "attach menu lists Photo, Poll, Location")
    page.locator(".menu-item", has_text="Poll").click(); page.wait_for_selector("#poll-q"); page.wait_for_timeout(200)
    page.fill("#poll-q", "Lunch spot?")
    ins = page.locator(".poll-opt-input"); ins.nth(0).fill("Pizza"); ins.nth(1).fill("Sushi")
    page.click('[data-act="poll-add"]'); page.locator(".poll-opt-input").nth(2).fill("Tacos")
    page.screenshot(path=str(OUT/"44-poll-composer.png"))
    page.click('[data-act="poll-send"]'); page.wait_for_selector(".poll"); page.wait_for_timeout(300)
    pd = page.evaluate("[...window.__fs.docs.values()].map(e => e.data).filter(d => d.poll)")
    check(len(pd) == 1 and pd[0]["poll"]["options"] == ["Pizza", "Sushi", "Tacos"] and pd[0]["votes"] == {}, "poll stored with options and empty votes")
    page.locator('.poll-opt').nth(1).click(); page.wait_for_timeout(400)
    check(page.evaluate("[...window.__fs.docs.values()].map(e => e.data).filter(d => d.poll)[0].votes.u_me") == [1], "voting stores my choice under my uid")
    check(page.locator(".poll-opt.mine").count() == 1 and "1 vote" in page.inner_text(".poll"), "poll shows my vote and total")
    page.locator('.poll-opt').nth(0).click(); page.wait_for_timeout(300)
    check(page.evaluate("[...window.__fs.docs.values()].map(e => e.data).filter(d => d.poll)[0].votes.u_me") == [0], "single-choice poll switches the vote")
    page.locator('.poll-opt').nth(0).click(); page.wait_for_timeout(300)
    check(page.evaluate("'u_me' in [...window.__fs.docs.values()].map(e => e.data).filter(d => d.poll)[0].votes") is False, "tapping again removes the vote")
    page.screenshot(path=str(OUT/"45-poll.png"))

    # --- location (mocked geolocation) ---
    page.evaluate("() => { navigator.geolocation.getCurrentPosition = (ok) => ok({ coords: { latitude: 23.81034, longitude: 90.41249 } }); }")
    page.click("#attach-btn"); page.locator(".menu-item", has_text="Location").click(); page.wait_for_selector(".modal .btn-primary"); page.click(".modal .btn-primary"); page.wait_for_timeout(500)
    lm = page.evaluate("[...window.__fs.docs.values()].map(e => e.data).filter(d => (d.text||'').includes('openstreetmap'))")
    check(len(lm) == 1 and "mlat=23.8103&mlon=90.4125" in lm[0]["text"], "location shared as a rounded map link")

    # --- star a message, open starred list, jump back ---
    msg = page.locator(".msg").filter(has_text="Lunch").first if False else page.locator(".msg").nth(0)
    msg.hover(); msg.locator('[data-act="star"]').click(); page.wait_for_timeout(500)
    check(len(doc(f"{B}/user_state/u_me")["starred"]) == 1, "message starred (saved in user_state)")
    page.locator('.room[data-room="global"]').click(); page.wait_for_timeout(300)
    page.click("#btn-more"); page.locator(".menu-item", has_text="Starred messages").click(); page.wait_for_selector(".starred-row")
    page.screenshot(path=str(OUT/"46-starred.png"))
    page.click(".starred-row"); page.wait_for_timeout(1300)
    check("Alex" in page.inner_text("#chat-title"), "starred entry opens its chat")

    # --- shared media + export ---
    page.click("#btn-more"); page.locator(".menu-item", has_text="Shared media").click(); page.wait_for_selector(".modal")
    check(page.locator(".media-grid").count() == 1, "shared media dialog opens")
    page.keyboard.press("Escape"); page.wait_for_timeout(250)
    page.click("#btn-more")
    with page.expect_download() as dl:
        page.locator(".menu-item", has_text="Export chat").click()
    check(dl.value.suggested_filename.endswith(".txt"), "chat exports as a .txt download")
    txt = open(dl.value.path()).read()
    check("Lunch spot?" in txt and "My location" in txt, "export includes poll and messages")

    # --- mute ---
    page.click("#btn-more"); page.locator(".menu-item", has_text="Mute notifications").click(); page.locator(".menu-item", has_text="For 8 hours").click(); page.wait_for_timeout(500)
    mu = doc(f"{B}/user_state/u_me")["muted"]
    check(len(mu) == 1 and list(mu.values())[0] > 0, "chat muted for a while")
    page.click("#btn-more"); check("Unmute" in page.inner_text(".menu"), "menu offers Unmute while muted"); page.keyboard.press("Escape")
    page.click("#btn-more"); page.locator(".menu-item", has_text="Unmute").click(); page.wait_for_timeout(400)
    check(len(doc(f"{B}/user_state/u_me").get("muted", {})) == 0, "unmute clears it")

    # --- report a message ---
    page.locator('.room[data-room="global"]').click(); page.wait_for_timeout(400)
    other = page.locator(".msg:not(.own)").last; other.hover(); other.locator('[data-act="report"]').click(); page.wait_for_selector("#report-reason")
    page.select_option("#report-reason", "Spam"); page.fill("#report-note", "test"); page.click('[data-act="report-send"]'); page.wait_for_timeout(500)
    rp = page.evaluate("[...window.__fs.docs.entries()].filter(([p]) => p.includes('/reports/')).map(([p,e]) => e.data)")
    check(len(rp) == 1 and rp[0]["reason"] == "Spam" and rp[0]["kind"] == "message" and rp[0]["by"] == "u_me", "report filed privately")

    # --- profile link + deep link + data download ---
    page.click('#me-card .me-who'); page.wait_for_selector('[data-act="copy-profile-link"]')
    page.evaluate("() => { navigator.clipboard.writeText = async (t) => { window.__copied = t; }; }")
    page.click('[data-act="copy-profile-link"]'); page.wait_for_timeout(300)
    check("?add=maya_r" in (page.evaluate("window.__copied") or ""), "profile link contains ?add=<username>")
    page.keyboard.press("Escape"); page.wait_for_timeout(250)
    page.click('#me-card [aria-label="Settings"]'); page.locator(".settings-tab", has_text="Shortcuts").click()
    with page.expect_download() as dl2:
        page.click('[data-act="download-data"]')
    data = __import__("json").load(open(dl2.value.path()))
    check(data["profile"]["username"] == "maya_r" and len(data["contacts"]) >= 3 and "starred" in data, "data download contains profile, contacts, starred")
    page.keyboard.press("Escape"); page.wait_for_timeout(250)
    check(page.evaluate("1") == 1, "v4 section complete")

    # ================= V5: story visibility, notes, dots, smoothness =================
    page.evaluate("""() => { const B='artifacts/codeen-chat/public/data', now = Date.now();
      window.__inject(B+'/user_profiles/u_nina', { userName:'Nina Roy', username:'nina', userPhoto:'', status:'', state:'offline', lastSeen:{__ts: now-600000}, createdAt:{__ts: now-86400000} });
      window.__inject(B+'/user_profiles/u_omar', { userName:'Omar Khan', username:'omar', userPhoto:'', status:'', state:'offline', lastSeen:{__ts: now-600000}, createdAt:{__ts: now-86400000} });
      window.__inject(B+'/usernames/omar', { uid:'u_omar' });
      window.__inject(B+'/added_by/u_me', { by: ['u_nina'] });
      window.__inject(B+'/private_chats/u_me_u_nina', { participants:['u_me','u_nina'], lastMessage:'Hi Maya!', lastMessageAt:{__ts: now-60000}, lastSenderId:'u_nina', reads:{} });
      window.__inject(B+'/private_chats/u_me_u_nina/messages/n1', { text:'Hi Maya!', userId:'u_nina', userName:'Nina Roy', userPhoto:'', timestamp:{__ts: now-60000} });
    }""")
    page.wait_for_timeout(700)

    # --- notes: delete + replace ---
    page.locator('.sb-tab[data-tab="stories"]').click(); page.wait_for_timeout(400)
    check(page.locator('[data-sb="note-delete"]').count() == 1, "my note row has a Delete button")
    page.screenshot(path=str(OUT/"47-note-delete.png"))
    page.click('[data-sb="note-delete"]'); page.wait_for_timeout(600)
    mynotes = lambda: page.evaluate("[...window.__fs.docs.entries()].filter(([p,e]) => p.includes('/stories/') && e.data.userId === 'u_me' && e.data.kind === 'note').map(([p,e]) => e.data.text)")
    check(mynotes() == [] and "your note" not in page.inner_text("#room-list").lower(), "note deleted from Firestore and from the list")
    for txt in ["First note", "Second note"]:
        page.locator('[data-sb="note-add"]').click(); page.wait_for_selector("#story-note"); page.fill("#story-note", txt); page.click('[data-act="post-story"]'); page.wait_for_timeout(600)
    check(mynotes() == ["Second note"], "a new note replaces the old one (only one note exists)")
    page.locator('[data-sb="note-add"]').click(); page.wait_for_selector('[data-act="note-delete-now"]'); page.click('[data-act="note-delete-now"]'); page.wait_for_timeout(500)
    check(mynotes() == [], "note can also be deleted from the composer")

    # --- who sees my story: contacts + people who added me ---
    mystories = lambda: page.evaluate("[...window.__fs.docs.entries()].filter(([p,e]) => p.includes('/stories/') && e.data.userId === 'u_me' && e.data.kind === 'text').map(([p,e]) => ({id: p.split('/').pop(), ...e.data}))")
    page.locator('[data-sb="story-add"]').first.click(); page.wait_for_selector("#story-text"); page.fill("#story-text", "Visible to everyone I know"); page.click('[data-act="post-story"]'); page.wait_for_timeout(700)
    s1 = mystories()[-1]
    check(set(["u_me", "u_alex", "u_dev", "u_sara", "u_zed"]).issubset(set(s1["audience"])), "story audience includes all my contacts")
    check("u_nina" in s1["audience"], "story audience also includes someone who added me (one-way add)")
    # restrict to people I added
    page.click('#me-card [aria-label="Settings"]'); page.locator(".settings-tab", has_text="Privacy").click()
    page.locator(".setting-row", has_text="Stories only for people I added").click(); page.keyboard.press("Escape"); page.wait_for_timeout(300)
    page.locator('[data-sb="story-add"]').first.click(); page.wait_for_selector("#story-text"); page.fill("#story-text", "Contacts only"); page.click('[data-act="post-story"]'); page.wait_for_timeout(700)
    s2 = [s for s in mystories() if s["text"] == "Contacts only"][0]
    check("u_nina" not in s2["audience"] and "u_alex" in s2["audience"], "with 'only people I added' the story skips non-contacts")

    # --- new contacts see stories I already posted (audience stays in sync) ---
    page.click("#btn-new"); page.locator(".menu-item", has_text="Add contact").click(); page.wait_for_selector("#find-input")
    page.fill("#find-input", "@omar"); page.click('[data-act="find"]'); page.wait_for_selector('[data-act="add-and-chat"]'); page.click('[data-act="add-and-chat"]'); page.wait_for_timeout(900)
    s2 = [s for s in mystories() if s["text"] == "Contacts only"][0]
    check("u_omar" in s2["audience"], "adding a contact later gives them access to my active stories")
    check("u_me" in (doc(f"{B}/added_by/u_omar") or {}).get("by", []), "the person I add gets an 'added you' entry")

    # --- replying to a stranger adds them as a contact ---
    page.locator('.sb-tab[data-tab="chats"]').click(); page.wait_for_timeout(300)
    page.locator('.room[data-uid="u_nina"]').click(); page.wait_for_timeout(500)
    check(page.locator("#contact-bar:not(.hidden)").count() == 1, "non-contact DM shows the add/block bar")
    send_ctrl("Hi Nina!")
    check("u_nina" in doc(f"{B}/user_state/u_me")["contacts"], "replying adds the person to my contacts")
    page.wait_for_timeout(700)
    s2 = [s for s in mystories() if s["text"] == "Contacts only"][0]
    check("u_nina" in s2["audience"], "…and my active stories reach her too")

    # --- no needless re-render / re-animation ---
    page.locator('.room[data-room="global"]').click(); page.wait_for_timeout(700)
    check(page.locator(".msg.enter").count() == 0, "initial load: no message plays an entrance animation")
    page.evaluate("document.querySelector('.msg').dataset.keep = '1'")
    page.evaluate("""() => window.__inject('artifacts/codeen-chat/public/data/user_profiles/u_alex', { userName:'Alex Chen', username:'alex', userPhoto:'', status:'Shipping v2 🚀', state:'online', lastSeen:{__ts: Date.now()}, phone:'+15551234567' })""")
    page.wait_for_timeout(500)
    check(page.evaluate("!!document.querySelector('.msg[data-keep=\"1\"]')"), "a presence ping doesn't rebuild the message list")
    first = page.locator(".msg").first; first.hover(); first.locator('[data-act="react"]').click(); page.locator(".react-opt").first.click(); page.wait_for_timeout(300)
    check(page.locator(".msg.enter").count() == 0, "reacting doesn't re-animate old messages")
    page.fill("#message-input", "fresh one"); page.keyboard.press("Control+Enter"); page.wait_for_timeout(120)
    check(page.locator(".msg.enter").count() == 1, "only the new message gets the entrance animation")
    page.wait_for_timeout(400)
    page.locator('.room[data-uid="u_alex"]').click(); page.wait_for_timeout(100)
    check(page.evaluate("document.getElementById('messages') ? document.getElementById('messages').classList.contains('chat-in') : !!document.querySelector('.chat-in')"), "switching chats fades the message pane in")
    # popovers fade out instead of vanishing
    page.click("#btn-more"); page.wait_for_selector(".popover.in"); page.keyboard.press("Escape"); page.wait_for_timeout(40)
    check(page.locator(".popover.out").count() == 1, "menu plays an exit transition")
    page.wait_for_timeout(300)
    check(page.locator(".popover").count() == 0, "…and is removed afterwards")

=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    # mobile
    m = b.new_context(viewport={"width": 390, "height": 800}, color_scheme="dark", has_touch=True, is_mobile=True)
    m.add_init_script(SEED)
    mp = m.new_page(); route(mp)
    mp.on("pageerror", lambda e: logs.append(f"pageerror(m): {e}"))
    mp.goto(f"http://127.0.0.1:{PORT}/index.html")
    mp.wait_for_selector("#login-view:not(.hidden)")
    mp.screenshot(path=str(OUT/"10-mobile-login.png"))
    mp.click("#google-signin"); mp.wait_for_selector(".msg"); mp.wait_for_timeout(500)
    mp.screenshot(path=str(OUT/"11-mobile-chat.png"))
    mp.click("#btn-menu"); mp.wait_for_timeout(450)
    mp.screenshot(path=str(OUT/"12-mobile-sidebar.png"))
    check(mp.locator(".app.sidebar-open").count() == 1, "mobile drawer opens")
    check(mp.evaluate("document.querySelector('#sidebar').inert") is False, "open drawer is interactive")
<<<<<<< HEAD
    check(mp.evaluate("(() => { const b = document.querySelector('.room-more'); if (!b) return false; const r = b.getBoundingClientRect(); return getComputedStyle(b).display !== 'none' && r.width >= 30; })()"), "touch devices show the row ⋯ button")
=======
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
    mp.keyboard.press("Escape"); mp.wait_for_timeout(350)
    check(mp.locator(".app.sidebar-open").count() == 0 and mp.evaluate("document.querySelector('#sidebar').inert") is True, "Escape closes drawer; closed drawer is inert")
    check(mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "no horizontal overflow at 390px")
    # edge swipe opens the drawer
    mp.evaluate("""() => { const f = (t, x) => document.dispatchEvent(new TouchEvent(t, { touches: t==='touchend'?[]:[new Touch({identifier:1,target:document.body,clientX:x,clientY:300})], changedTouches:[new Touch({identifier:1,target:document.body,clientX:x,clientY:300})], bubbles:true })); f('touchstart', 8); f('touchend', 140); }""")
    mp.wait_for_timeout(400)
    check(mp.locator(".app.sidebar-open").count() == 1, "swipe from left edge opens drawer")
    mp.click("#scrim", position={"x": 370, "y": 400}); mp.wait_for_timeout(350)
    # picker is a bottom sheet on phones
    mp.click("#emoji-btn"); mp.wait_for_selector(".popover.sheet.in"); mp.wait_for_timeout(350)
    box = mp.evaluate("(() => { const r = document.querySelector('.popover.sheet').getBoundingClientRect(); return [r.left, r.right, r.bottom, innerWidth, innerHeight]; })()")
    check(box[0] == 0 and box[1] == box[3] and abs(box[2] - box[4]) < 2, f"picker docks as full-width bottom sheet {box}")
    mp.screenshot(path=str(OUT/"13-mobile-picker.png"))
    mp.keyboard.press("Escape"); mp.wait_for_timeout(250)
    # settings is a full-height sheet with horizontal tabs
    mp.click("#btn-menu"); mp.wait_for_timeout(350)
    mp.click('#me-card [aria-label="Settings"]'); mp.wait_for_selector(".settings-nav"); mp.wait_for_timeout(350)
    check(mp.evaluate("document.querySelector('.settings-nav').getBoundingClientRect().height < 80"), "settings tabs are a compact horizontal strip on phones")
    check(mp.evaluate("(() => { const r = document.querySelector('.modal-settings').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; })()"), "settings sheet fits inside the phone screen")
    mp.screenshot(path=str(OUT/"14-mobile-settings.png"))
    mp.keyboard.press("Escape"); mp.wait_for_timeout(250)

    # tablet + small phone
    for (w, h, name) in [(1000, 760, "tablet"), (360, 640, "small-phone")]:
        c2 = b.new_context(viewport={"width": w, "height": h}, color_scheme="dark", has_touch=(w < 800))
        c2.add_init_script(SEED); p2 = c2.new_page(); route(p2)
        p2.goto(f"http://127.0.0.1:{PORT}/index.html"); p2.wait_for_selector("#login-view:not(.hidden)")
        p2.click("#google-signin"); p2.wait_for_selector(".msg"); p2.wait_for_timeout(500)
        check(p2.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), f"{name} ({w}px): no horizontal overflow")
        p2.screenshot(path=str(OUT/f"15-{name}.png")); c2.close()
    b.close()

print("\nCONSOLE ERRORS:", *logs, sep="\n  ") if logs else print("\nno console errors")
srv.shutdown()
sys.exit(1 if errors else 0)
