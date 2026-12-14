import { test } from "node:test";
import assert from "node:assert/strict";
import { applyEmojiStyle, formatCaptionOptions, isEmojiStyle, emojiInstruction, responseSchema } from "../utils/emoji-style.ts";
import { captionSummary } from "../utils/caption-prompt.ts";

test("the final response needs an emoji even when every caption is plain", () => {
  const schema = responseSchema(true);
  assert.deepEqual(schema.required, ["captions", "emoji"]);
  assert.equal(schema.properties.captions.minItems, 3);
  assert.equal(schema.properties.captions.maxItems, 3);
  assert.equal(responseSchema(false).type, "ARRAY");
  assert.match(emojiInstruction("Auto"), /first/);
  const plain = ["blue hour on campus", "a long walk home", "one last study break"];
  for (const symbol of schema.properties.emoji.enum) {
    assert.equal([...new Intl.Segmenter().segment(symbol)].length, 1);
    assert.deepEqual(formatCaptionOptions(plain, "Auto", symbol), [plain[0] + " " + symbol, ...plain.slice(1)]);
    assert.deepEqual(formatCaptionOptions(plain, "None", symbol), plain);
  }
});
test("one matched emoji survives even if the writer also added its own", () => {
  const lines = ["campus after dark 💫", "an all nighter 🤍", "the last train 🚊"];
  assert.deepEqual(formatCaptionOptions(lines, "Auto", "🌙"),
    ["campus after dark 🌙", "an all nighter", "the last train"]);
});
test("legacy inline emoji keep their placement and the paired caption appears first", () => {
  assert.deepEqual(formatCaptionOptions(["late again", "a little ☕️ break", "weekend 👩🏽‍💻✨"], "Auto"),
    ["a little ☕️ break", "late again", "weekend"]);
  assert.deepEqual(formatCaptionOptions(["one", "working 👩🏽‍💻✨", "three"], "Auto", "extra text"),
    ["working 👩🏽‍💻", "one", "three"]);
});
test("None strips emoji clusters while keeping punctuation and digits", () => {
  assert.equal(applyEmojiStyle("© 2026, flight #2 ✈ ☀ ☺", "None"), "© 2026, flight #2");
  assert.equal(applyEmojiStyle("week 3 ☕️ 🇺🇸 👩🏽‍💻 #study 2️⃣!", "None"), "week 3 #study!");
  assert.deepEqual(formatCaptionOptions(["one 🤍", "two ❤️", "three"], "None"), ["one","two","three"]);
});

test("admin test copies have no invented length or photo count in recent captions", () => {
  const userPrompt = JSON.stringify({ vibe: "Admin", context: "Balcony test" });
  assert.equal(captionSummary("[Caption Studio] " + JSON.stringify({ version: 1, userPrompt })), "Admin · Balcony test");
});
test("invalid preferences are rejected and existing history is unchanged", () => {
  for (const bad of ["One","Two",true,1,null,{}]) assert.equal(isEmojiStyle(bad), false);
  assert.equal(isEmojiStyle("Auto"), true);
  assert.equal(isEmojiStyle("None"), true);
  const summary = emojiStyle => captionSummary("[Caption Studio] "+JSON.stringify({version:1,userPrompt:JSON.stringify({photoCount:1,vibe:"Chic",length:"Short",emojiStyle})}));
  assert.equal(summary(undefined),"Chic · Short · 1 photo");
  assert.equal(summary("None"),"Chic · Short · 1 photo · No emojis");
});
