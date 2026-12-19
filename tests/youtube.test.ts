import { test } from "node:test";
import assert from "node:assert/strict";
import { parseYouTubeId } from "../src/lib/youtube.ts";

const ID = "dQw4w9WgXcQ";
test("accepts common YouTube URL shapes", () => {
  for (const u of [`https://www.youtube.com/watch?v=${ID}`, `https://youtu.be/${ID}?t=5`, `https://m.youtube.com/watch?v=${ID}&x=1`,
    `https://www.youtube.com/embed/${ID}`, `https://www.youtube.com/shorts/${ID}`, ID]) assert.equal(parseYouTubeId(u), ID, u);
});
test("rejects other sites, bad IDs and non-web schemes", () => {
  for (const u of ["https://evil.com/watch?v=" + ID, "https://youtube.com.evil.com/watch?v=" + ID, "javascript:alert(1)", "https://youtu.be/short", "", "not a url"])
    assert.equal(parseYouTubeId(u), null, u);
});
