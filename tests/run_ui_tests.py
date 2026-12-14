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

errors = []
def route(p):
    def h(route):
        u = route.request.url
        if "gstatic.com/firebasejs" in u:
            name = u.split("/")[-1]
            route.fulfill(status=200, content_type="application/javascript", body=(ROOT/"tests/mock"/name).read_text())
        elif "fonts.googleapis.com" in u: route.fulfill(status=200, content_type="text/css", body="")
        elif "fonts.gstatic.com" in u: route.abort()
        else: route.continue_()
    p.route("**/*", h)

def check(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond: errors.append(msg)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 1366, "height": 820}, color_scheme="dark")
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
    check("online" in page.inner_text("#chat-sub"), "header shows online count: " + page.inner_text("#chat-sub"))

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
    page.wait_for_selector(".settings")
    page.screenshot(path=str(OUT/"08-settings.png"))
    page.locator(".segmented button", has_text="Light").click()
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
    b.close()

print("\nCONSOLE ERRORS:", *logs, sep="\n  ") if logs else print("\nno console errors")
srv.shutdown()
sys.exit(1 if errors else 0)
