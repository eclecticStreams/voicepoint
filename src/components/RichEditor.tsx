"use client";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { useState } from "react";

export default function RichEditor({ initial }: { initial?: object }) {
  const [json, setJson] = useState(JSON.stringify(initial ?? { type: "doc", content: [] }));
  const editor = useEditor({
    extensions: [StarterKit, Link.configure({ openOnClick: false })],
    content: initial && Object.keys(initial).length ? initial : "",
    immediatelyRender: false,
    onUpdate: ({ editor }) => setJson(JSON.stringify(editor.getJSON())),
    editorProps: { attributes: { style: "min-height:240px;border:1px solid #ccc;padding:12px" } },
  });
  const btn = (label: string, run: () => void) => (
    <button type="button" onClick={run} style={{ marginRight: 6 }}>{label}</button>
  );
  return (
    <div>
      <div style={{ marginBottom: 8 }}>
        {btn("Bold", () => editor?.chain().focus().toggleBold().run())}
        {btn("Italic", () => editor?.chain().focus().toggleItalic().run())}
        {btn("H2", () => editor?.chain().focus().toggleHeading({ level: 2 }).run())}
        {btn("List", () => editor?.chain().focus().toggleBulletList().run())}
        {btn("Quote", () => editor?.chain().focus().toggleBlockquote().run())}
      </div>
      <EditorContent editor={editor} />
      <input type="hidden" name="body" value={json} />
    </div>
  );
}
