import { test } from "node:test";
import assert from "node:assert/strict";
import { choice, orderedCaptions, writeForPhotos } from "../utils/photo-captions.ts";

const day = { id: "day", name: "campus.jpg", data: "day" };
const night = { id: "night", name: "campus.jpg", data: "night" };
function response(name, emoji = true) {
  const start = name === "day" ? 1 : 4;
  return { selected: start, generations: [
    { id: start, generated_text: name + (emoji ? " 🌃" : "") },
    { id: start + 1, generated_text: name + " plain" },
    { id: start + 2, generated_text: name + " pick" },
  ] };
}

test("one isolated request per picture with stable picks even when the second finishes first", async () => {
  const requests = [];
  const { sets } = await writeForPhotos([day, night], {}, async images => {
    requests.push(images);
    if (images[0] === "day") await new Promise(resolve => setTimeout(resolve, 10));
    return response(images[0]);
  }, () => {});
  assert.deepEqual(requests, [["day"], ["night"]]);
  assert.equal(orderedCaptions([day, night], sets), "1. day 🌃\n2. night plain");
  sets.day.selected = 3;
  sets.night.selected = 4;
  assert.equal(orderedCaptions([night, day], sets), "1. night 🌃\n2. day pick");
  assert.equal(choice(sets.day).id, 3);
  assert.equal(orderedCaptions([day], sets), "1. day pick");
});

test("missing images cannot be copied, and retry only sends the missing photo", async () => {
  const { sets, errors } = await writeForPhotos([day, night], {}, async ([name]) => {
    if (name === "day") throw Error("busy");
    return response(name, false);
  }, () => {});
  assert.deepEqual(errors, { day: "busy" });
  assert.equal(orderedCaptions([day, night], sets), "");
  sets.night.selected = 6;
  const retries = [];
  const after = await writeForPhotos([day, night], sets, async ([name]) => {
    retries.push(name);
    return response(name, false);
  }, () => {});
  assert.deepEqual(retries, ["day"]);
  assert.equal(orderedCaptions([day, night], after.sets), "1. day\n2. night pick");
});

test("ten uploads are processed at most two at a time, without adding emoji in plain mode", async () => {
  let active = 0, maximum = 0;
  const photos = Array.from({ length: 10 }, (_, i) => ({ ...day, id: String(i), data: String(i) }));
  const counts = [];
  const { sets } = await writeForPhotos(photos, {}, async ([name]) => {
    maximum = Math.max(maximum, ++active);
    await new Promise(resolve => setTimeout(resolve, 1));
    active--;
    return response(name, false);
  }, n => counts.push(n));
  assert.equal(maximum, 2);
  assert.deepEqual(counts, [1,2,3,4,5,6,7,8,9,10]);
  assert.equal(orderedCaptions(photos, sets), photos.map((p, i) => (i + 1) + ". " + p.data).join("\n"));
});
