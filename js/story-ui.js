import { el, compressImage, formatTime, firebaseErrorMessage } from "./utils.js";
import { state } from "./state.js";
import { LIMITS, STORY_BGS } from "./config.js";
import { icon } from "./icons.js";
import { avatar, openModal, toast } from "./ui.js";
<<<<<<< HEAD
import { postStory, deleteStory, markSeen, storiesByUser, noteOf } from "./stories.js";
=======
import { postStory, deleteStory, markSeen, storiesByUser } from "./stories.js";
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
import { fetchProfile, fetchProfiles } from "./users.js";

const STORY_MS = 5000;

/* ---------- Composer: text / photo / note ---------- */
export function openStoryComposer({ mode = "text" } = {}) {
  let bg = 0, image = "", tab = mode;
  const host = el("div", { class: "story-compose" });
  const tabs = el("div", { class: "segmented", role: "tablist" });
  const post = el("button", { class: "btn btn-primary", type: "button", dataset: { act: "post-story" } }, "Share");

  const draw = () => {
    [...tabs.children].forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    if (tab === "text") {
      const ta = el("textarea", { class: "story-input", id: "story-text", maxlength: LIMITS.storyLength, placeholder: "Type a status…", rows: 4, "aria-label": "Story text" });
      ta.style.background = STORY_BGS[bg];
      const dots = el("div", { class: "swatches" }, STORY_BGS.map((g, i) => el("button", { type: "button", class: `swatch${i === bg ? " active" : ""}`, style: `background:${g}`, "aria-label": `Background ${i + 1}`, onclick: () => { bg = i; ta.style.background = g; dots.querySelectorAll(".swatch").forEach((s, j) => s.classList.toggle("active", j === i)); } })));
      host.replaceChildren(ta, dots, el("p", { class: "muted small" }, "Visible to your contacts for 24 hours."));
      host._read = () => ({ kind: "text", text: ta.value, bg });
    } else if (tab === "photo") {
      const file = el("input", { type: "file", accept: "image/*", hidden: true });
      const prev = el("div", { class: "story-photo-prev" }, image ? el("img", { src: image, alt: "Story preview" }) : el("span", { class: "muted" }, "No photo yet"));
      const cap = el("input", { class: "input", id: "story-caption", maxlength: 120, placeholder: "Add a caption…", autocomplete: "off" });
      file.addEventListener("change", async () => {
        const f = file.files?.[0]; file.value = ""; if (!f) return;
        try { image = await compressImage(f, LIMITS.storyImageData); draw(); } catch (e) { toast(e.message || "Couldn't use that image.", "error"); }
      });
      host.replaceChildren(prev, el("div", { class: "row-gap" }, el("button", { class: "btn btn-ghost", type: "button", dataset: { act: "story-pick-photo" }, html: `${icon("image", 16)}<span>${image ? "Change photo" : "Choose photo"}</span>`, onclick: () => file.click() }), file), cap);
      host._read = () => ({ kind: "image", image, text: cap.value });
    } else {
      const note = el("input", { class: "input", id: "story-note", maxlength: LIMITS.noteLength, placeholder: "Share a thought…", autocomplete: "off", "aria-label": "Note" });
<<<<<<< HEAD
      const cur = noteOf(state.user.uid);
      host.replaceChildren(
        el("p", { class: "muted small" }, "Notes are short (60 characters) and show next to your name for 24 hours. A new note replaces the old one."),
        cur ? el("div", { class: "my-note small" }, el("span", { class: "my-note-text" }, `Current: ${cur.text}`),
          el("button", { class: "btn btn-ghost btn-sm", type: "button", dataset: { act: "note-delete-now" }, html: `${icon("trash", 13)}<span>Delete</span>`,
            onclick: async () => { try { await deleteStory(cur.id); toast("Note deleted", "success", 1800); ctrl.close(); } catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); } } })) : null,
        note);
=======
      host.replaceChildren(el("p", { class: "muted small" }, "Notes are short (60 characters) and show next to your name for 24 hours."), note);
>>>>>>> fb296202a64dceeb79a9d7e7cf2a90cdde5171c7
      host._read = () => ({ kind: "note", text: note.value });
    }
  };
  [["text", "Text"], ["photo", "Photo"], ["note", "Note"]].forEach(([id, label]) => tabs.append(el("button", { type: "button", role: "tab", dataset: { tab: id }, onclick: () => { tab = id; draw(); } }, label)));
  post.addEventListener("click", async () => {
    post.disabled = true;
    try { await postStory(host._read()); toast(tab === "note" ? "Note shared" : "Story shared", "success", 2000); ctrl.close(); }
    catch (e) { toast(e.message || firebaseErrorMessage(e), "error"); post.disabled = false; }
  });
  const ctrl = openModal({ title: "New story", body: el("div", { class: "form-stack" }, tabs, host), footer: [el("button", { class: "btn btn-ghost", type: "button", onclick: () => ctrl.close() }, "Cancel"), post] });
  draw();
  return ctrl;
}

/* ---------- Full-screen viewer ---------- */
export async function openStoryViewer(userId) {
  const list = storiesByUser().get(userId);
  if (!list?.length) return;
  const owner = state.users.get(userId) || await fetchProfile(userId) || { uid: userId, userName: list[0].userName };
  const mine = userId === state.user.uid;
  let i = Math.max(0, list.findIndex((s) => mine || !s.seenBy.includes(state.user.uid)));
  let timer = null, closed = false;

  const bars = el("div", { class: "story-bars" });
  const stage = el("div", { class: "story-stage" });
  const head = el("div", { class: "story-head" });
  const foot = el("div", { class: "story-foot" });
  const root = el("div", { class: "story-viewer", role: "dialog", "aria-modal": "true", "aria-label": `${owner.userName}'s story` },
    bars, head, stage, foot,
    el("button", { class: "story-zone left", type: "button", "aria-label": "Previous", onclick: () => go(i - 1) }),
    el("button", { class: "story-zone right", type: "button", "aria-label": "Next", onclick: () => go(i + 1) }));

  const close = () => {
    if (closed) return; closed = true; clearTimeout(timer);
    document.removeEventListener("keydown", onKey, true); root.remove();
    if (--document.__storyOpen <= 0) document.body.classList.remove("modal-open");
  };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } else if (e.key === "ArrowRight") go(i + 1); else if (e.key === "ArrowLeft") go(i - 1); };
  function go(n) { if (n < 0) n = 0; if (n >= list.length) return close(); i = n; show(); }

  function show() {
    clearTimeout(timer);
    const s = list[i];
    markSeen(s);
    bars.replaceChildren(...list.map((_, k) => el("span", { class: `story-bar${k < i ? " done" : ""}` }, k === i ? el("i", { style: `animation-duration:${STORY_MS}ms` }) : null)));
    head.replaceChildren(
      avatar(owner, "md"),
      el("div", { class: "story-who" }, el("strong", {}, mine ? "Your story" : owner.userName), el("span", {}, formatTime(new Date(s.at)))),
      el("button", { class: "icon-btn story-x", type: "button", "aria-label": "Close story", dataset: { act: "story-close" }, html: icon("x", 20), onclick: close }));
    stage.replaceChildren(s.kind === "image"
      ? el("div", { class: "story-slide" }, el("img", { src: s.image, alt: "Story photo" }), s.text ? el("p", { class: "story-caption" }, s.text) : null)
      : el("div", { class: "story-slide story-text-slide", style: `background:${STORY_BGS[s.bg] || STORY_BGS[0]}` }, el("p", {}, s.text)));
    foot.replaceChildren();
    if (mine) {
      foot.append(
        el("button", { class: "story-pill", type: "button", dataset: { act: "story-seen" }, html: `${icon("eye", 15)}<span>${s.seenBy.length}</span>`, onclick: () => showViewers(s) }),
        el("button", { class: "story-pill danger", type: "button", dataset: { act: "story-delete" }, html: `${icon("trash", 15)}<span>Delete</span>`, onclick: async () => {
          try { await deleteStory(s.id); list.splice(i, 1); if (!list.length) return close(); go(Math.min(i, list.length - 1)); } catch (e) { toast(firebaseErrorMessage(e), "error"); }
        } }));
    }
    timer = setTimeout(() => go(i + 1), STORY_MS);
  }
  // hold to pause
  let heldAt = 0, remaining = STORY_MS;
  stage.addEventListener("pointerdown", () => { heldAt = Date.now(); clearTimeout(timer); bars.classList.add("paused"); });
  const release = () => { if (!heldAt) return; remaining = Math.max(800, STORY_MS - (Date.now() - heldAt)); heldAt = 0; bars.classList.remove("paused"); timer = setTimeout(() => go(i + 1), remaining); };
  stage.addEventListener("pointerup", release); stage.addEventListener("pointercancel", release);

  document.__storyOpen = (document.__storyOpen || 0) + 1;
  document.body.classList.add("modal-open");
  document.addEventListener("keydown", onKey, true);
  document.body.append(root);
  show();
  return { close };
}

async function showViewers(s) {
  const ppl = (await fetchProfiles(s.seenBy)).filter(Boolean);
  openModal({
    title: `Seen by ${s.seenBy.length}`,
    body: el("div", { class: "member-list" }, ppl.length ? ppl.map((u) => el("div", { class: "member-row" }, avatar(u, "md"), el("span", { class: "member-main" }, el("strong", {}, u.userName)))) : [el("p", { class: "muted small pad" }, "No views yet.")]),
  });
}
