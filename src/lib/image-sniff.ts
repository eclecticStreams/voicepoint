// Identifies images by their real bytes. Extensions and browser-reported types are never trusted.
export type ImgType = { mime: string; ext: string };

export const UNSAFE_SVG = /<script|<foreignObject|<iframe|<embed|<object|\son\w+\s*=|javascript:|data:text\/html/i;

export function sniffImage(b: Uint8Array, allowSvg = false): ImgType | null {
  const is = (...sig: number[]) => sig.every((v, i) => b[i] === v);
  if (is(0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
  if (is(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", ext: "png" };
  if (is(0x47, 0x49, 0x46, 0x38)) return { mime: "image/gif", ext: "gif" };
  if (is(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { mime: "image/webp", ext: "webp" };
  if (allowSvg && b.length <= 500_000) {
    const text = new TextDecoder().decode(b);
    if (/<svg[\s>]/i.test(text) && !UNSAFE_SVG.test(text)) return { mime: "image/svg+xml", ext: "svg" };
  }
  return null;
}
