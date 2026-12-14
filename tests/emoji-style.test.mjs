import { test } from "node:test";
import assert from "node:assert/strict";
import { applyEmojiStyle, formatCaptionOptions, isEmojiStyle, emojiInstruction } from "../utils/emoji-style.ts";
import { captionSummary } from "../utils/caption-prompt.ts";

test("Auto never decorates plain wording", () => {
  const plain = ["no plans today", "out of the office", "a quiet morning"];
  assert.deepEqual(formatCaptionOptions(plain, "Auto"), plain);
  assert.match(emojiInstruction("Auto"), /All three can be plain text/);
});
test("Auto respects the chosen placement and keeps only one relevant emoji per option", () => {
  assert.deepEqual(formatCaptionOptions(["late again", "a little ☕️ break", "weekend 👩🏽‍💻✨"], "Auto"),
    ["late again", "a little ☕️ break", "weekend 👩🏽‍💻"]);
});
test("always leaves a plain option even when all suggestions came with emojis", () => {
  const options = formatCaptionOptions(["cheers ☕️", "window seat 🤍", "early morning 🌅"], "Auto");
  assert.deepEqual(options, ["cheers", "window seat 🤍", "early morning 🌅"]);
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
