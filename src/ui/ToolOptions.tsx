import { MAX_BRUSH } from '../core/brush';
import { BRUSH_TOOLS } from './CanvasView';
import { TOOLS } from './shortcuts';
import { useUi } from './store';

/** Barra contextual: só mostra o que vale para a ferramenta em uso. */
export function ToolOptions() {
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
    </div>
  );
}
