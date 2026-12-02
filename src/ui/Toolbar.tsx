import type { Editor } from '../core/editor';
import { PixelIcon } from './PixelIcon';
import { TOOLS } from './shortcuts';
import { useUi } from './store';
import { useEditor } from './useEditor';

export function Toolbar({ editor }: { editor: Editor }) {
  useEditor(editor);
  const tool = useUi((s) => s.tool);
  const setTool = useUi((s) => s.setTool);
  return (
    <nav className="toolbar" aria-label="Ferramentas">
      {TOOLS.map(({ id, label, key }) => (
        <button
          key={id}
          className="tool"
          aria-label={label}
          aria-pressed={tool === id}
          title={`${label} (${key})`}
          onClick={() => setTool(id)}
        >
          <PixelIcon name={id} />
        </button>
      ))}
      <span className="toolbar-gap" />
      <button
        className="tool"
        aria-label="Desfazer"
        title="Desfazer (Ctrl+Z)"
        disabled={!editor.canUndo}
        onClick={() => editor.undo()}
      >
        <PixelIcon name="undo" />
      </button>
      <button
        className="tool"
        aria-label="Refazer"
        title="Refazer (Ctrl+Y)"
        disabled={!editor.canRedo}
        onClick={() => editor.redo()}
      >
        <PixelIcon name="redo" />
      </button>
    </nav>
  );
}
