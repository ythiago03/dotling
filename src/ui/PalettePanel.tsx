import type { Editor } from '../core/editor';
import { useUi } from './store';
import { useEditor } from './useEditor';

export function PalettePanel({ editor }: { editor: Editor }) {
  useEditor(editor);
  const color = useUi((s) => s.color);
  const setColor = useUi((s) => s.setColor);
  const { palette } = editor.doc;

  return (
    <section className="panel" aria-labelledby="palette-title">
      <h2 id="palette-title">Cores</h2>
      <div className="current-color">
        <label className="color-well" title="Escolher outra cor">
          <span className="chip" style={{ background: color }} />
          <input
            type="color"
            aria-label="Escolher outra cor"
            value={color.slice(0, 7)}
            onChange={(e) => setColor(`${e.target.value}ff`)}
          />
        </label>
        <span>{color.endsWith('ff') ? color.slice(0, 7) : color}</span>
        <button
          className="button small"
          disabled={palette.includes(color)}
          onClick={() => editor.addPaletteColor(color)}
        >
          Guardar cor
        </button>
      </div>
      <div className="swatches">
        {palette.map((swatch) => (
          <button
            key={swatch}
            className="swatch"
            style={{ background: swatch }}
            aria-label={`Cor ${swatch}`}
            aria-pressed={swatch === color}
            onClick={() => setColor(swatch)}
          />
        ))}
      </div>
    </section>
  );
}
