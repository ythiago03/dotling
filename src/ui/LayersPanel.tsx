import { useEffect, useRef } from 'react';
import type { Editor } from '../core/editor';
import { SIZE, SLOTS, type Layer, type Slot } from '../core/layer';
import { NameInput } from './NameInput';
import { PixelIcon } from './PixelIcon';
import { useEditor } from './useEditor';

const SLOT_LABELS: Record<Slot, string> = {
  body: 'Corpo',
  hair: 'Cabelo',
  face: 'Rosto',
  outfit: 'Roupa',
  accessory: 'Acessório',
};

function LayerThumb({ layer, revision }: { layer: Layer; revision: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const image = new ImageData(new Uint8ClampedArray(layer.pixels), SIZE, SIZE);
    ref.current!.getContext('2d')!.putImageData(image, 0, 0);
  }, [layer, revision]);
  return <canvas ref={ref} className="layer-thumb" width={SIZE} height={SIZE} aria-hidden="true" />;
}

export function LayersPanel({ editor }: { editor: Editor }) {
  const revision = useEditor(editor);
  const { layers } = editor.doc;
  const active = editor.activeLayer;
  const index = layers.indexOf(active);

  return (
    <section className="panel" aria-labelledby="layers-title">
      <div className="panel-head">
        <h2 id="layers-title">Camadas</h2>
        <button className="button small" onClick={() => editor.addLayer()}>
          Nova camada
        </button>
      </div>

      {/* A lista mostra o topo primeiro, como as camadas se empilham no desenho. */}
      <ul className="layers">
        {[...layers].reverse().map((layer) => (
          <li key={layer.id} className={layer === active ? 'layer active' : 'layer'}>
            <button
              className="icon-button"
              aria-label={`${layer.visible ? 'Ocultar' : 'Mostrar'} ${layer.name}`}
              title={layer.visible ? 'Ocultar' : 'Mostrar'}
              onClick={() => editor.updateLayer(layer.id, { visible: !layer.visible })}
            >
              <PixelIcon name={layer.visible ? 'eye' : 'hidden'} />
            </button>
            <button
              className="layer-select"
              aria-pressed={layer === active}
              onClick={() => editor.setActiveLayer(layer.id)}
            >
              <LayerThumb layer={layer} revision={revision} />
              <span className="layer-name">{layer.name}</span>
              {layer.slot && <span className="layer-slot">{SLOT_LABELS[layer.slot]}</span>}
            </button>
          </li>
        ))}
      </ul>

      <div className="layer-props">
        <label>
          Nome da camada
          <NameInput
            key={active.id}
            value={active.name}
            onCommit={(name) => editor.updateLayer(active.id, { name })}
          />
        </label>
        <label>
          Parte do personagem
          <select
            value={active.slot ?? ''}
            onChange={(e) =>
              editor.updateLayer(active.id, { slot: (e.target.value || undefined) as Slot })
            }
          >
            <option value="">Nenhuma</option>
            {SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {SLOT_LABELS[slot]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Opacidade {Math.round(active.opacity * 100)}%
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(active.opacity * 100)}
            onChange={(e) => editor.previewOpacity(active.id, Number(e.target.value) / 100)}
            onPointerUp={() => editor.commitOpacity()}
            onKeyUp={() => editor.commitOpacity()}
            onBlur={() => editor.commitOpacity()}
          />
        </label>
        <div className="row">
          <button className="button small" onClick={() => editor.duplicateLayer(active.id)}>
            <PixelIcon name="duplicate" />
            Duplicar
          </button>
          <button
            className="button small"
            title="Junta com a camada de baixo (as duas precisam estar visíveis)"
            disabled={!editor.canMergeDown(active.id)}
            onClick={() => editor.mergeDown(active.id)}
          >
            <PixelIcon name="merge" />
            Mesclar abaixo
          </button>
        </div>
        <div className="row">
          <button
            className="button small"
            disabled={index === layers.length - 1}
            onClick={() => editor.moveLayer(active.id, 1)}
          >
            Subir
          </button>
          <button
            className="button small"
            disabled={index === 0}
            onClick={() => editor.moveLayer(active.id, -1)}
          >
            Descer
          </button>
          <button
            className="button small danger"
            disabled={layers.length === 1}
            onClick={() => editor.removeLayer(active.id)}
          >
            Remover
          </button>
        </div>
      </div>
    </section>
  );
}
