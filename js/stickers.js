import { el, hashHue } from "./utils.js";

/**
 * Built-in sticker packs. Stickers are drawn locally (emoji + colour + caption), and a message
 * only stores a tiny id like "faces:laugh" — so they cost ~10 bytes in Firestore, need no
 * hosting and work offline. Add packs freely: ids must match /^[a-z]+:[a-z0-9_]+$/.
 *
 * item = [id, emoji | "", caption, fx]   fx: bounce | wiggle | pulse | float | spin
 */
export const STICKER_PACKS = [
  { id: "faces", name: "Faces", icon: "😎", items: [
    ["laugh", "😂", "LOL", "wiggle"], ["love", "😍", "Love it", "pulse"], ["cool", "😎", "Cool", "float"],
    ["cry", "😭", "Sob", "wiggle"], ["angry", "😡", "Grr", "pulse"], ["think", "🤔", "Hmm", "float"],
    ["party", "🥳", "Party", "bounce"], ["sleepy", "😴", "Zzz", "float"], ["shock", "😱", "OMG", "pulse"],
    ["wink", "😉", "Wink", "wiggle"], ["hug", "🤗", "Hug", "bounce"], ["please", "🥺", "Please", "pulse"],
  ] },
  { id: "react", name: "Reactions", icon: "👍", items: [
    ["nice", "👍", "Nice", "bounce"], ["bravo", "👏", "Bravo", "wiggle"], ["thanks", "🙏", "Thanks", "float"],
    ["fire", "🔥", "Fire", "pulse"], ["hundred", "💯", "100", "bounce"], ["done", "✅", "Done", "pulse"],
    ["eyes", "👀", "Watching", "wiggle"], ["deal", "🤝", "Deal", "bounce"], ["strong", "💪", "Strong", "pulse"],
    ["yay", "🎉", "Yay!", "bounce"], ["heart", "❤️", "Love", "pulse"], ["praise", "🙌", "Praise", "wiggle"],
  ] },
  { id: "words", name: "Words", icon: "💬", items: [
    ["lol", "", "LOL", "wiggle"], ["omg", "", "OMG", "pulse"], ["gg", "", "GG", "bounce"],
    ["brb", "", "BRB", "float"], ["thx", "", "THX", "bounce"], ["wow", "", "WOW", "pulse"],
    ["yes", "", "YES", "bounce"], ["no", "", "NOPE", "wiggle"], ["ok", "", "OK", "float"],
    ["hi", "", "HI!", "wiggle"], ["gm", "", "GM", "float"], ["gn", "", "GN", "float"],
  ] },
  { id: "pets", name: "Animals", icon: "🐶", items: [
    ["dog", "🐶", "Woof", "wiggle"], ["cat", "🐱", "Meow", "float"], ["panda", "🐼", "Panda", "bounce"],
    ["fox", "🦊", "Fox", "wiggle"], ["frog", "🐸", "Ribbit", "bounce"], ["monkey", "🐵", "Ooh", "wiggle"],
    ["unicorn", "🦄", "Magic", "float"], ["penguin", "🐧", "Waddle", "wiggle"], ["tiger", "🐯", "Roar", "pulse"],
    ["octopus", "🐙", "Hi!", "wiggle"], ["owl", "🦉", "Hoot", "float"], ["turtle", "🐢", "Slow", "float"],
  ] },
];

const INDEX = new Map();
STICKER_PACKS.forEach((p) => p.items.forEach(([id, emoji, caption, fx]) => {
  INDEX.set(`${p.id}:${id}`, { key: `${p.id}:${id}`, pack: p.id, emoji, caption, fx });
}));

export const STICKER_KEY_RE = /^[a-z]{2,12}:[a-z0-9_]{1,24}$/;
export const getSticker = (key) => INDEX.get(key) || null;
export const isValidSticker = (key) => typeof key === "string" && STICKER_KEY_RE.test(key) && INDEX.has(key);

/** Draw a sticker. size = px edge length; animate adds the idle animation (messages only). */
export function renderSticker(def, { size = 128, animate = false } = {}) {
  const word = !def.emoji;
  return el("span", {
    class: `sticker${word ? " sticker-word" : ""}${animate ? ` fx-${def.fx}` : ""}`,
    style: `--sz:${size}px;--h:${hashHue(def.key)}`,
    role: "img", "aria-label": `Sticker: ${def.caption}`,
  },
    word
      ? el("span", { class: "st-word" }, def.caption)
      : [el("span", { class: "st-emoji" }, def.emoji), el("span", { class: "st-cap" }, def.caption)]);
}
