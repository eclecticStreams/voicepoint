import { test } from "node:test";
import assert from "node:assert/strict";
import { theme } from "../src/lib/theme.ts";

test("valid brand settings reach the CSS", () => {
  const { css } = theme({ "brand.primary_color": "#112233", "appearance.border_radius": 8 });
  assert.match(css, /--brand:#112233/);
  assert.match(css, /--radius:8px/);
});
test("CSS injection through a colour is ignored", () => {
  const { css } = theme({ "brand.primary_color": "red;} body{display:none" });
  assert.doesNotMatch(css, /display:none/);
  assert.match(css, /--brand:#1F3A5F/);
});
test("CSS injection through a font name is ignored", () => {
  const { css, fontsHref } = theme({ "brand.heading_font": "x';} *{display:none;}/*" });
  assert.doesNotMatch(css, /display:none/);
  assert.match(fontsHref, /Source\+Serif\+4/);
});
test("out-of-range numbers fall back to defaults", () => {
  const { css } = theme({ "appearance.border_radius": 9999, "appearance.reading_width": 5 });
  assert.match(css, /--radius:4px/);
  assert.match(css, /--reading-width:700px/);
});
