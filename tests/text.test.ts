import { test } from "node:test";
import assert from "node:assert/strict";
import { plainText, readingTime } from "../src/lib/text.ts";

const doc = (words: number) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: Array(words).fill("word").join(" ") }] }] });
test("extracts text from a rich-text document", () => {
  assert.equal(plainText(doc(3)).trim(), "word word word");
});
test("reading time is at least one minute and scales with length", () => {
  assert.equal(readingTime(doc(10)), 1);
  assert.equal(readingTime(doc(660)), 3);
  assert.equal(readingTime(null), 1);
});
