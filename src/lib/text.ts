export function plainText(node: any): string {
  if (!node) return "";
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(plainText).join(" ");
}
export const readingTime = (body: any) => Math.max(1, Math.round(plainText(body).split(/\s+/).filter(Boolean).length / 220));
