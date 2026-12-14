export const emojiStyles = ["Auto", "None"] as const;
export type EmojiStyle = typeof emojiStyles[number];

export function isEmojiStyle(value: unknown): value is EmojiStyle {
  return emojiStyles.some(style => style === value);
}

export function emojiInstruction(style: EmojiStyle) {
  const rule = style === "None"
    ? "Use no emojis in any caption."
    : "Decide separately for each caption. Use at most one emoji only when it adds meaning, humor or tone specific to the photo and wording. Always leave at least one option emoji-free. All three can be plain text. Never add an emoji just for decoration.";
  return "\nFor this post, use this emoji preference over past examples. " + rule +
    " Each caption should be distinct and make sense without any emoji. Never replace a word with an emoji.";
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

export function formatCaptionOptions(captions: string[], style: EmojiStyle) {
  const options = captions.map(text => applyEmojiStyle(text, style));
  // If the model decorated every suggestion, make one plain. Prefer an
  // ending emoji so removing it doesn't interrupt a sentence.
  if (style === "Auto" && options.length && options.every(text => emoji.test(text))) {
    const tail = options.findIndex(text => emoji.test(Array.from(text).pop() ?? ""));
    const index = tail >= 0 ? tail : options.length - 1;
    options[index] = applyEmojiStyle(options[index], "None");
  }
  return options;
}
