import { test } from "node:test";
import assert from "node:assert/strict";
import { sniffImage } from "../src/lib/image-sniff.ts";

const bytes = (...n: number[]) => new Uint8Array(n);
const svg = (s: string) => new TextEncoder().encode(s);

test("recognises real image signatures", () => {
  assert.equal(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime, "image/jpeg");
  assert.equal(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.mime, "image/png");
  assert.equal(sniffImage(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))?.mime, "image/webp");
});
test("a renamed non-image is refused", () => {
  assert.equal(sniffImage(svg("<?php echo 1; ?>")), null);
  assert.equal(sniffImage(svg("MZ executable bytes")), null);
});
test("SVG is refused unless explicitly allowed", () => {
  const ok = svg('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>');
  assert.equal(sniffImage(ok, false), null);
  assert.equal(sniffImage(ok, true)?.mime, "image/svg+xml");
});
test("SVG containing scripts or handlers is refused even when allowed", () => {
  assert.equal(sniffImage(svg('<svg><script>alert(1)</script></svg>'), true), null);
  assert.equal(sniffImage(svg('<svg onload="alert(1)"></svg>'), true), null);
  assert.equal(sniffImage(svg('<svg><a href="javascript:alert(1)"/></svg>'), true), null);
});
