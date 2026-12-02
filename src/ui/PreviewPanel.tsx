import { useEffect, useRef } from 'react';
import { compositeLayers } from '../core/composite';
import type { Editor } from '../core/editor';
import { SIZE } from '../core/layer';
import { useEditor } from './useEditor';

const SCALES = [1, 2];

/** O personagem no tamanho em que aparece no jogo, sem grade nem xadrez. */
export function PreviewPanel({ editor }: { editor: Editor }) {
  const revision = useEditor(editor);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);

  useEffect(() => {
    const image = new ImageData(SIZE, SIZE);
    compositeLayers(editor.doc.layers, image.data);
    for (const canvas of canvases.current) canvas?.getContext('2d')!.putImageData(image, 0, 0);
  }, [editor, revision]);

  return (
    <section className="panel" aria-labelledby="preview-title">
      <h2 id="preview-title">Tamanho real</h2>
      <div className="preview">
        {SCALES.map((scale, i) => (
          <canvas
            key={scale}
            ref={(canvas) => void (canvases.current[i] = canvas)}
            width={SIZE}
            height={SIZE}
            style={{ width: SIZE * scale, height: SIZE * scale }}
            role="img"
            aria-label={`Prévia em ${scale}×`}
          />
        ))}
      </div>
    </section>
  );
}
