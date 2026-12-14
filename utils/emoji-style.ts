export const emojiStyles = ["Auto", "None"] as const;
export type EmojiStyle = typeof emojiStyles[number];

export function isEmojiStyle(value: unknown): value is EmojiStyle {
  return emojiStyles.some(style => style === value);
}

// Only the last step chooses the pairing. Keeping the emoji in its own
// required field lets the model write three complete, independent captions.
const captions = { type: "ARRAY", items: { type: "STRING" }, minItems: 3, maxItems: 3 };
const photoEmojis = (
  "☕ 🍵 🧋 🍷 🥂 🍹 🍽️ 🍜 🍣 🥟 🍝 🍕 🍔 🍟 🍞 🥐 🥞 🧇 🍰 🎂 🍪 🍦 🍫 🍓 🍒 🍑 🍋 🍊 🥑 🍉 🥭 " +
  "🌅 🌇 🌃 🏙️ 🌉 🌆 🏛️ 🏠 🏡 🏰 🗽 🎡 🚕 🚇 🚆 🚲 🚗 ✈️ 🧳 ⛵ 🚤 🏝️ 🏖️ 🐚 🌊 🏔️ ⛺ " +
  "☀️ 🌤️ ☁️ 🌧️ ☔ ❄️ ⛄ 🌈 🌙 🌌 ⭐ 🪐 🌸 🌷 🌹 🌻 💐 🪴 🌿 🌱 🌴 🌲 🍂 🍁 🦋 🐝 🐾 🐶 🐱 🐦 🦆 🐠 🐢 " +
  "📚 📖 🎓 ✏️ 💻 📝 🎨 🖼️ 🎥 🎬 🎧 🎶 🎤 🎸 🎹 🎭 🎮 ⚽ 🏀 🎾 🏃 🏋️ 🧘 🩰 👟 👗 👠 👜 🕶️ 💄 🪩 " +
  "🎉 🎈 🎁 🎄 🕯️ 💍 🧸 🛋️ 🛌 🪞 📸 🎞️ 💌 🫶 🤍 ❤️ 🩷 💙 💚 💛 🧡 💜 🖤 💫 ✨ 💭 💤 😂 😅 😎 🙃 🫠 🤭 🥹 😌 🤫"
).split(" ");

export function responseSchema(withPairing: boolean) {
  if (!withPairing) return captions;
  return {
    type: "OBJECT",
    properties: {
      captions,
      emoji: { type: "STRING", enum: photoEmojis },
    },
    required: ["captions", "emoji"],
  };
}

export function emojiInstruction(style: EmojiStyle) {
  const rule = style === "None"
    ? "Return three plain captions in a JSON array, with no emojis."
    : "Return a JSON object with captions and emoji. Write three different plain-text captions. Put the line that pairs best with one emoji first. Pick that emoji separately in the emoji field. Match a specific detail in the photo and first line, or the punchline. Avoid generic decoration. Do not put emojis inside the captions.";
  return "\nFinal output rules override earlier formatting instructions and example emoji habits. " +
    rule + " Each caption must stand on its own.";
}

// Segment full emoji sequences (families, flags, skin tones and keycaps).
// Digits, #hashtags, copyright signs and other ordinary text stay intact.
const emoji = /\p{Emoji_Presentation}|\p{Emoji_Modifier}|\u20e3|\uFE0F|(?![©®™])\p{Extended_Pictographic}/u;

export function applyEmojiStyle(text: string, style: EmojiStyle) {
  let kept = false;
  let result = "";
  for (const { segment } of new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)) {
    if (emoji.test(segment)) {
      if (style === "None" || kept) continue;
      kept = true;
    }
    result += segment;
  }
  return result.replace(/[ \t]+/g, " ").replace(/ +([,.!?:;])/g, "$1").trim();
}

export function formatCaptionOptions(lines: string[], style: EmojiStyle, pairing?: unknown) {
  const options = lines.map(text => applyEmojiStyle(text, "None"));
  if (style === "None" || !options.length) return options;

  // Do not concatenate arbitrary model text or split multi-codepoint emoji.
  if (typeof pairing === "string" && photoEmojis.includes(pairing) && options[0]) {
    options[0] += " " + pairing;
  } else {
    // Accommodate older workflows that put their emoji directly in a line.
    const index = lines.findIndex(line => emoji.test(line));
    if (index >= 0 && options[index]) {
      options[index] = applyEmojiStyle(lines[index], "Auto");
      options.unshift(...options.splice(index, 1));
    }
  }
  return options;
}
