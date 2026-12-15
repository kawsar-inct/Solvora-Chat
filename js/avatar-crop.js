import { el, loadImage } from "./utils.js";
import { LIMITS } from "./config.js";
import { openModal } from "./ui.js";

/**
 * Lets the user position + zoom a picture inside a circle, then returns a small square JPEG data-URL
 * (≈192 px, ~10–25 KB) that fits in the profile document — no paid Storage plan needed.
 * Resolves with the data-URL, or null if cancelled. Rejects with a friendly Error for bad files.
 */
export async function cropAvatar(file) {
  if (!file?.type?.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > LIMITS.maxImageBytes) throw new Error("That image is too large (max 8 MB).");
  const img = await loadImage(file);

  return new Promise((resolve) => {
    const SIZE = 280;
    const base = Math.max(SIZE / img.width, SIZE / img.height);
    let zoom = 1, ox = 0, oy = 0, settled = false;

    const canvas = el("canvas", { class: "crop-canvas", width: SIZE, height: SIZE, tabindex: "0", "aria-label": "Photo preview. Drag to reposition, use arrow keys to nudge, + and - to zoom." });
    const ctx = canvas.getContext("2d");
    const slider = el("input", { type: "range", min: "1", max: "3", step: "0.01", value: "1", class: "crop-zoom", "aria-label": "Zoom" });

    const clamp = () => {
      const mx = Math.max(0, (img.width * base * zoom - SIZE) / 2);
      const my = Math.max(0, (img.height * base * zoom - SIZE) / 2);
      ox = Math.max(-mx, Math.min(mx, ox));
      oy = Math.max(-my, Math.min(my, oy));
    };
    const paint = (c, S, withMask) => {
      const k = S / SIZE;
      const dw = img.width * base * zoom * k, dh = img.height * base * zoom * k;
      c.fillStyle = "#fff"; c.fillRect(0, 0, S, S);
      c.drawImage(img, S / 2 - dw / 2 + ox * k, S / 2 - dh / 2 + oy * k, dw, dh);
      if (withMask) {
        c.save();
        c.fillStyle = "rgba(0,0,0,.55)";
        c.beginPath(); c.rect(0, 0, S, S); c.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
        c.fill("evenodd");
        c.restore();
        c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 2;
        c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); c.stroke();
      }
    };
    const draw = () => { clamp(); paint(ctx, SIZE, true); };

    // drag
    let drag = null;
    canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, ox, oy }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const ratio = SIZE / canvas.getBoundingClientRect().width;
      ox = drag.ox + (e.clientX - drag.x) * ratio;
      oy = drag.oy + (e.clientY - drag.y) * ratio;
      draw();
    });
    const end = () => { drag = null; };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    // zoom
    const setZoom = (z) => { zoom = Math.max(1, Math.min(3, z)); slider.value = String(zoom); draw(); };
    slider.addEventListener("input", () => setZoom(parseFloat(slider.value)));
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); setZoom(zoom - e.deltaY * 0.0015); }, { passive: false });
    canvas.addEventListener("keydown", (e) => {
      const step = 12;
      const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[e.key]) { e.preventDefault(); ox += moves[e.key][0]; oy += moves[e.key][1]; draw(); }
      else if (e.key === "+" || e.key === "=") setZoom(zoom + 0.1);
      else if (e.key === "-") setZoom(zoom - 0.1);
    });

    const finish = (value) => { if (!settled) { settled = true; resolve(value); } };

    const exportJpeg = () => {
      const out = document.createElement("canvas");
      out.width = out.height = LIMITS.avatarSize;
      paint(out.getContext("2d"), LIMITS.avatarSize, false);
      let q = 0.86, data = out.toDataURL("image/jpeg", q);
      while (data.length > LIMITS.avatarMaxDataLength && q > 0.4) { q -= 0.08; data = out.toDataURL("image/jpeg", q); }
      return data;
    };

    const ctrl = openModal({
      title: "Adjust photo",
      body: el("div", { class: "crop-body" },
        canvas,
        el("label", { class: "crop-zoom-row" }, el("span", { class: "muted small" }, "Zoom"), slider),
        el("p", { class: "muted small" }, "Drag to reposition. Everyone will see this photo.")),
      footer: [
        el("button", { class: "btn btn-ghost", type: "button", onclick: () => { finish(null); ctrl.close(); } }, "Cancel"),
        el("button", { class: "btn btn-primary", type: "button", dataset: { act: "crop-save" }, onclick: () => { finish(exportJpeg()); ctrl.close(); } }, "Use photo"),
      ],
      onClose: () => finish(null),
    });
    draw();
  });
}
