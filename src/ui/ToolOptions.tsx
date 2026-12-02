import { MAX_BRUSH } from '../core/brush';
import type { Editor } from '../core/editor';
import { BRUSH_TOOLS } from './CanvasView';
import { paste, TOOLS } from './shortcuts';
import { useUi } from './store';
import { useEditor } from './useEditor';

/** Barra contextual: só mostra o que vale para a ferramenta em uso. */
export function ToolOptions({ editor }: { editor: Editor }) {
  useEditor(editor);
  const locked = !editor.activeLayer.visible;
  const tool = useUi((s) => s.tool);
  const brushSize = useUi((s) => s.brushSize);
  const { setBrushSize } = useUi.getState();

  return (
    <div className="tool-options" role="group" aria-label="Opções da ferramenta">
      <strong>{TOOLS.find((t) => t.id === tool)?.label}</strong>
      {BRUSH_TOOLS.includes(tool) && (
        <div className="stepper">
          <span>Pincel</span>
          <button
            aria-label="Diminuir pincel"
            title="Diminuir pincel ([)"
            disabled={brushSize === 1}
            onClick={() => setBrushSize(brushSize - 1)}
          >
            −
          </button>
          <output aria-label="Tamanho do pincel">{brushSize} px</output>
          <button
            aria-label="Aumentar pincel"
            title="Aumentar pincel (])"
            disabled={brushSize === MAX_BRUSH}
            onClick={() => setBrushSize(brushSize + 1)}
          >
            +
          </button>
        </div>
      )}
      {(editor.selection || editor.hasClipboard) && (
        <div className="row selection-actions">
          {editor.selection && (
            <>
              <button className="button small" title="Ctrl+C" onClick={() => editor.copy()}>
                Copiar
              </button>
              <button
                className="button small"
                title="Ctrl+X"
                disabled={locked}
                onClick={() => editor.cut()}
              >
                Recortar
              </button>
              <button
                className="button small"
                title="Delete"
                disabled={locked}
                onClick={() => editor.deleteSelection()}
              >
                Apagar
              </button>
            </>
          )}
          {editor.hasClipboard && (
            <button className="button small" title="Ctrl+V" onClick={() => paste(editor)}>
              Colar
            </button>
          )}
          {editor.selection && (
            <button className="button small" title="Esc" onClick={() => editor.deselect()}>
              Desselecionar
            </button>
          )}
        </div>
      )}
    </div>
  );
}
