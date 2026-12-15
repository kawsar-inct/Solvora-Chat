import { el, fmtDuration } from "./utils.js";
import { LIMITS } from "./config.js";
import { icon } from "./icons.js";

export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

const toDataUrl = (blob) => new Promise((res, rej) => {
  const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error("Couldn't read the recording.")); r.readAsDataURL(blob);
});

/**
 * Records a low-bitrate voice note. Returns a controller:
 *   stop()   -> Promise<{ data, dur } | null>      cancel()
 * onTick(seconds) fires while recording; onLimit() fires when the max length is reached.
 */
export async function startRecorder({ onTick, onLimit } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
  const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: LIMITS.voiceBitrate });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
  const t0 = Date.now();
  let cancelled = false, limited = false;
  const timer = setInterval(() => {
    const s = (Date.now() - t0) / 1000;
    onTick?.(s);
    if (s >= LIMITS.voiceMaxSec && !limited) { limited = true; onLimit?.(); }
  }, 150);
  const release = () => { clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); };
  rec.start(250);
  return {
    stop: () => new Promise((resolve) => {
      rec.onstop = async () => {
        release();
        if (cancelled || !chunks.length) return resolve(null);
        const dur = Math.min(LIMITS.voiceMaxSec, (Date.now() - t0) / 1000);
        try { resolve({ data: await toDataUrl(new Blob(chunks, { type: rec.mimeType || mime || "audio/webm" })), dur }); } catch { resolve(null); }
      };
      if (rec.state !== "inactive") rec.stop(); else rec.onstop();
    }),
    cancel() { cancelled = true; try { if (rec.state !== "inactive") rec.stop(); } catch { /* already stopped */ } release(); },
  };
}

/* ---------- Player ---------- */
let current = null;
export function createVoicePlayer({ data, dur }) {
  const au = new Audio();
  au.preload = "metadata"; au.src = data;
  const playBtn = el("button", { class: "vp-btn", type: "button", "aria-label": "Play voice message", html: icon("play", 18) });
  const fill = el("div", { class: "vp-fill" });
  const bar = el("div", { class: "vp-bar", role: "slider", "aria-label": "Seek", "aria-valuemin": "0", "aria-valuemax": "100", tabindex: "0" }, fill);
  const time = el("span", { class: "vp-time" }, fmtDuration(dur));
  const rates = [1, 1.5, 2]; let ri = 0;
  const speed = el("button", { class: "vp-speed", type: "button", title: "Playback speed" }, "1×");
  const total = () => dur || (Number.isFinite(au.duration) ? au.duration : 0);

  const paint = () => {
    const t = total();
    fill.style.width = t ? `${Math.min(100, (au.currentTime / t) * 100)}%` : "0%";
    time.textContent = fmtDuration(au.paused && au.currentTime === 0 ? t : au.currentTime);
  };
  playBtn.addEventListener("click", () => {
    if (au.paused) { if (current && current !== au) current.pause(); current = au; au.play().catch(() => {}); } else au.pause();
  });
  au.addEventListener("play", () => { playBtn.innerHTML = icon("pause", 18); playBtn.setAttribute("aria-label", "Pause"); });
  au.addEventListener("pause", () => { playBtn.innerHTML = icon("play", 18); playBtn.setAttribute("aria-label", "Play voice message"); });
  au.addEventListener("ended", () => { au.currentTime = 0; paint(); });
  au.addEventListener("timeupdate", paint);
  bar.addEventListener("click", (e) => {
    const r = bar.getBoundingClientRect();
    if (total()) { au.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * total(); paint(); }
  });
  speed.addEventListener("click", () => { ri = (ri + 1) % rates.length; au.playbackRate = rates[ri]; speed.textContent = `${rates[ri]}×`; });
  const node = el("div", { class: "voice-player" }, playBtn, el("div", { class: "vp-main" }, bar, time), speed);
  node.addEventListener("click", (e) => e.stopPropagation());
  return node;
}
