import React from "react";

const safeHref = (h?: string) => (h && /^(https?:\/\/|mailto:|\/)/i.test(h) ? h : undefined);

function renderText(n: any, key: number): React.ReactNode {
  let out: React.ReactNode = n.text;
  for (const m of n.marks ?? []) {
    if (m.type === "bold") out = <strong key={key}>{out}</strong>;
    else if (m.type === "italic") out = <em key={key}>{out}</em>;
    else if (m.type === "code") out = <code key={key}>{out}</code>;
    else if (m.type === "link") {
      const href = safeHref(m.attrs?.href);
      out = href ? <a key={key} href={href} rel="noopener noreferrer nofollow">{out}</a> : out;
    }
  }
  return out;
}

/** Renders TipTap JSON as React elements. No raw HTML is ever injected, so stored content cannot run scripts. */
function node(n: any, i: number): React.ReactNode {
  const kids = (n.content ?? []).map(node);
  switch (n.type) {
    case "text": return <React.Fragment key={i}>{renderText(n, i)}</React.Fragment>;
    case "paragraph": return <p key={i}>{kids}</p>;
    case "heading": return n.attrs?.level === 3 ? <h3 key={i}>{kids}</h3> : <h2 key={i}>{kids}</h2>;
    case "bulletList": return <ul key={i}>{kids}</ul>;
    case "orderedList": return <ol key={i}>{kids}</ol>;
    case "listItem": return <li key={i}>{kids}</li>;
    case "blockquote": return <blockquote key={i}>{kids}</blockquote>;
    case "hardBreak": return <br key={i} />;
    default: return null;
  }
}
export default function RichContent({ doc }: { doc: any }) {
  return <div className="prose" style={{ lineHeight: 1.7, fontSize: 18 }}>{(doc?.content ?? []).map(node)}</div>;
}
