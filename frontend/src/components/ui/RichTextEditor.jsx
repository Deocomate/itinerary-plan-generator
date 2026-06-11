import React, { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import { Bold, Italic, Strikethrough, List, ListOrdered, Highlighter, Palette } from 'lucide-react';

const TEXT_COLORS = [
  '#000000',
  '#dc2626',
  '#ea580c',
  '#ca8a04',
  '#16a34a',
  '#2563eb',
  '#7c3aed',
  '#db2777',
];

const HIGHLIGHT_COLORS = [
  '#fef08a',
  '#bbf7d0',
  '#bfdbfe',
  '#fbcfe8',
  '#e9d5ff',
  '#fed7aa',
];

const MenuBar = ({ editor }) => {
  if (!editor) {
    return null;
  }

  const toggleClass = (isActive) =>
    `p-1.5 rounded transition-colors ${isActive ? 'bg-primary-light text-primary' : 'text-gray-700 hover:bg-gray-200'}`;

  return (
    <div className="flex flex-wrap items-center gap-1 bg-gray-50 border-b border-gray-300 p-1">
      <button
        onClick={(e) => { e.preventDefault(); editor.chain().focus().toggleBold().run(); }}
        disabled={!editor.can().chain().focus().toggleBold().run()}
        className={toggleClass(editor.isActive('bold'))}
        title="Bold"
        type="button"
      >
        <Bold size={16} />
      </button>
      <button
        onClick={(e) => { e.preventDefault(); editor.chain().focus().toggleItalic().run(); }}
        disabled={!editor.can().chain().focus().toggleItalic().run()}
        className={toggleClass(editor.isActive('italic'))}
        title="Italic"
        type="button"
      >
        <Italic size={16} />
      </button>
      <button
        onClick={(e) => { e.preventDefault(); editor.chain().focus().toggleStrike().run(); }}
        disabled={!editor.can().chain().focus().toggleStrike().run()}
        className={toggleClass(editor.isActive('strike'))}
        title="Strike-through"
        type="button"
      >
        <Strikethrough size={16} />
      </button>

      <div className="w-px h-4 bg-gray-300 mx-1"></div>

      <div className="flex items-center gap-0.5" title="Text color">
        <Palette size={14} className="text-gray-500 ml-0.5" />
        {TEXT_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              editor.chain().focus().setColor(color).run();
            }}
            className={`w-4 h-4 rounded border border-gray-300 ${editor.isActive('textStyle', { color }) ? 'ring-2 ring-primary' : ''}`}
            style={{ backgroundColor: color }}
            title={`Text color ${color}`}
          />
        ))}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            editor.chain().focus().unsetColor().run();
          }}
          className="px-1 text-[10px] text-gray-500 hover:text-gray-800"
          title="Clear text color"
        >
          Clear
        </button>
      </div>

      <div className="w-px h-4 bg-gray-300 mx-1"></div>

      <div className="flex items-center gap-0.5" title="Highlight">
        <Highlighter size={14} className="text-gray-500 ml-0.5" />
        {HIGHLIGHT_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              editor.chain().focus().toggleHighlight({ color }).run();
            }}
            className={`w-4 h-4 rounded border border-gray-300 ${editor.isActive('highlight', { color }) ? 'ring-2 ring-primary' : ''}`}
            style={{ backgroundColor: color }}
            title={`Highlight ${color}`}
          />
        ))}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            editor.chain().focus().unsetHighlight().run();
          }}
          className="px-1 text-[10px] text-gray-500 hover:text-gray-800"
          title="Clear highlight"
        >
          Clear
        </button>
      </div>

      <div className="w-px h-4 bg-gray-300 mx-1"></div>

      <button
        onClick={(e) => { e.preventDefault(); editor.chain().focus().toggleBulletList().run(); }}
        className={toggleClass(editor.isActive('bulletList'))}
        title="Bullet List"
        type="button"
      >
        <List size={16} />
      </button>
      <button
        onClick={(e) => { e.preventDefault(); editor.chain().focus().toggleOrderedList().run(); }}
        className={toggleClass(editor.isActive('orderedList'))}
        title="Numbered List"
        type="button"
      >
        <ListOrdered size={16} />
      </button>
    </div>
  );
};

export default function RichTextEditor({ value, onChange }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
      }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
    ],
    content: value,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'tiptap focus:outline-none min-h-[150px] max-h-[300px] overflow-y-auto p-3 text-sm bg-white',
      },
    },
  });

  useEffect(() => {
    if (editor && !editor.isDestroyed && value !== editor.getHTML()) {
      editor.commands.setContent(value || "");
    }
  }, [value, editor]);

  return (
    <div className="border border-gray-300 rounded-lg overflow-hidden focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
      <MenuBar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
