import { el } from "./utils.js";
import { store } from "./store.js";

const CATS = [
  { id: "smileys", label: "😀", name: "Smileys", list: "😀 😃 😄 😁 😆 😅 😂 🤣 🥲 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😱 😨 😰 😥 😓 🤗 🤔 🫡 🤭 🫢 🤫 🫠 🤥 😶 😐 😑 😬 🙄 😯 😦 😧 😮 😲 🥱 😴 🤤 😪 😵 🤐 🥴 🤢 🤮 🤧 😷 🤒 🤕 🤑 🤠 😈 👿 👹 👺 🤡 💩 👻 💀 ☠️ 👽 🤖 🎃" },
  { id: "people", label: "👋", name: "People", list: "👋 🤚 🖐️ ✋ 🖖 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦵 🦶 👂 👃 🧠 👀 👁️ 👅 👄 🫦 👶 🧒 👦 👧 🧑 👱 👨 👩 🧔 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 👮 🕵️ 💂 🥷 👷 🤴 👸 🦸 🦹 🧙 🧚 🧛 🧜 🧝 🧞 🧟" },
  { id: "hearts", label: "❤️", name: "Hearts & symbols", list: "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ☮️ ✝️ ☪️ 🕉️ ☸️ ✡️ 🔯 ☯️ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 💯 💢 💥 💫 💦 💨 🕳️ 💬 🗯️ 💭 💤 ✅ ❌ ❓ ❗ ‼️ ⁉️ ⚠️ 🚫 ♻️ ✨ ⭐ 🌟 🔥 ⚡ 🎉 🎊" },
  { id: "nature", label: "🐶", name: "Animals & nature", list: "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐜 🐢 🐍 🦎 🐙 🦑 🦐 🦀 🐠 🐟 🐬 🐳 🦈 🐊 🐘 🦒 🦓 🐪 🐑 🐐 🌵 🎄 🌲 🌳 🌴 🌱 🌿 ☘️ 🍀 🍁 🍂 🍃 🌺 🌻 🌹 🌷 🌼 🌸 💐 🍄 🌎 🌙 ☀️ ⛅ ☁️ 🌧️ ⛈️ ❄️ 🌈 🌊" },
  { id: "food", label: "🍕", name: "Food & drink", list: "🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🍆 🥔 🥕 🌽 🌶️ 🥒 🥬 🥦 🧄 🧅 🍞 🥐 🥖 🧀 🥚 🍳 🥞 🧇 🥓 🍔 🍟 🍕 🌭 🥪 🌮 🌯 🥗 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍤 🍙 🍚 🍘 🍥 🍦 🍧 🍨 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 ☕ 🍵 🧃 🥤 🧋 🍺 🍻 🥂 🍷 🥃 🍸 🍹" },
  { id: "activity", label: "⚽", name: "Activities & travel", list: "⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥊 🥋 ⛳ 🏹 🎣 🎮 🕹️ 🎲 🧩 🎯 🎳 🎸 🎹 🥁 🎷 🎺 🎻 🎤 🎧 🎬 🎨 🎭 🚗 🚕 🚌 🏎️ 🚓 🚑 🚒 🚲 🛵 🏍️ 🚂 ✈️ 🚀 🛸 🚁 ⛵ 🚢 ⚓ 🏠 🏢 🏰 🗼 🗽 ⛰️ 🏔️ 🌋 🏖️ 🏝️ 🎡 🎢 ⛺" },
  { id: "objects", label: "💡", name: "Objects", list: "⌚ 📱 💻 ⌨️ 🖥️ 🖨️ 🖱️ 💾 💿 📷 📹 🎥 📞 ☎️ 📺 📻 ⏰ ⏳ 🔋 🔌 💡 🔦 🕯️ 💸 💵 💰 💳 💎 🔧 🔨 ⚙️ 🧰 🔩 🔗 📎 ✂️ 📌 📍 📝 📁 📅 📈 📉 📊 📚 📖 🔒 🔓 🔑 🗝️ 🛡️ ⚔️ 🔮 🧿 🎁 🎈 🏆 🥇 🥈 🥉 🏅 🚩 🏁" },
];

const RECENT_KEY = "recentEmoji";

function pushRecent(e) {
  const list = [e, ...store.get(RECENT_KEY, []).filter((x) => x !== e)].slice(0, 24);
  store.set(RECENT_KEY, list);
}

/** Emoji picker element; calls onPick(emoji). */
export function createEmojiPicker(onPick) {
  const grid = el("div", { class: "emoji-grid", role: "listbox" });
  const title = el("div", { class: "emoji-title" });
  const tabs = el("div", { class: "emoji-tabs", role: "tablist" });

  const cats = [{ id: "recent", label: "🕘", name: "Recent", list: "" }, ...CATS];

  const render = (id) => {
    const cat = cats.find((c) => c.id === id) || CATS[0];
    const items = id === "recent" ? store.get(RECENT_KEY, []) : cat.list.split(" ");
    title.textContent = cat.name;
    grid.replaceChildren(
      ...(items.length
        ? items.map((e) => el("button", { class: "emoji-btn", type: "button", role: "option", "aria-label": e, onclick: () => { pushRecent(e); onPick(e); } }, e))
        : [el("p", { class: "muted small pad" }, "Emoji you use will show up here.")]),
    );
    grid.scrollTop = 0;
    [...tabs.children].forEach((t) => t.classList.toggle("active", t.dataset.id === id));
  };

  cats.forEach((c) => tabs.append(el("button", { class: "emoji-tab", type: "button", role: "tab", dataset: { id: c.id }, title: c.name, onclick: () => render(c.id) }, c.label)));
  const node = el("div", { class: "emoji-picker" }, tabs, title, grid);
  render(store.get(RECENT_KEY, []).length ? "recent" : "smileys");
  return node;
}

